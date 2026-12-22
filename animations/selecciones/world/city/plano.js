// Plano de la ciudad: avenidas, rondas, costa, barrios y manzanas. Lo comparten la geometría (JS) y el suelo (GLSL).
import { azar, Copias } from './malla.js';

const G = Math.PI / 180;
export const RONDA = 292, RONDA2 = 1500, ANCHO_RONDA = 26, CENTRO = 312;
// avenidas radiales: grados (90 = sur, hacia la cámara principal) y ancho
export const AVENIDAS = [[90, 46], [150, 34], [206, 34], [262, 36], [318, 34], [22, 34]].map(([g, w]) => ({ a: g * G, w, x: Math.cos(g * G), z: Math.sin(g * G) }));
export const costa = z => 1080 - .2 * z + 70 * Math.sin(z * .0031) + 25 * Math.sin(z * .011 + 1);
export const nivel = r => -.35 - 3.6 * Math.min(1, Math.max(0, (r - 700) / 1900)) ** 2;
// donde empiezan las montañas (al norte y al oeste, más cerca)
export const falda = a => 3050 + 900 * Math.max(0, Math.sin(a)) + 260 * Math.sin(a * 3 + 1);

// recorrido de la cámara en los planos aéreos: [x, z, hacia dónde mira]. Decide el detalle de cada manzana y qué coches llevan carrocería
const VUELO = [[-435, 599, -.78, .63], [-400, 558, -.97, .24], [-376, 532, -.4, -.92], [-341, 488, .48, -.87], [-300, 420, .6, -.8], [-251, 377, .55, -.84], [-215, 343, .53, -.85], [-202, 332, .52, -.85]];
export const delVuelo = (x, z) => Math.min(...VUELO.map(v => Math.hypot(x - v[0], z - v[1])));
export const enVuelo = (x, z, R) => VUELO.some(v => { const a = x - v[0], b = z - v[1], d = Math.hypot(a, b); return d < R && (d < 95 || (a * v[2] + b * v[3]) / d > .5); });

const f = n => { const s = String(+n.toFixed(5)); return /[.e]/.test(s) ? s : s + '.'; };
export const GLSL = `
float cH(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 cH3(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
float cBox(float x,float a,float b,float w){ return clamp((x-a)/w+.5,0.,1.)-clamp((x-b)/w+.5,0.,1.); }
float cN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(cH(i),cH(i+vec2(1.,0.)),f.x),mix(cH(i+vec2(0.,1.)),cH(i+vec2(1.,1.)),f.x),f.y); }
float cF(vec2 p){ return cN(p)*.5+cN(p*2.03+7.1)*.27+cN(p*4.1+3.7)*.15+cN(p*8.3+1.3)*.08; }
float cCosta(float z){ return 1080.-.2*z+70.*sin(z*.0031)+25.*sin(z*.011+1.); }
float cNivel(float r){ float k=clamp((r-700.)/1900.,0.,1.); return -.35-3.6*k*k; }
// charco de luz de una farola a distancia² d2 en planta, a h metros de altura
float cPozo(float d2,float h){ float k=h*h/(h*h+d2); return k*k; }
const vec3 cSodio=vec3(1.,.47,.13), cLed=vec3(1.,.83,.62);
`;
export const GLSL_AVENIDAS = `
const int cNA=${AVENIDAS.length};
const vec3 cAv[${AVENIDAS.length}]=vec3[${AVENIDAS.length}](${AVENIDAS.map(a => `vec3(${f(a.x)},${f(a.z)},${f(a.w)})`).join(',')});
`;

// luz que cae en la explanada (farolas en coronas, resplandor del estadio con los colores de los equipos y la feria)
export const U_PLAZA = () => ({ uBrillo: 1, uEstadio: 1, uTinte: [1, .3, .15], uTinte2: [.1, .4, 1], uPal: [1, .3, .15, 1, 1, .8, .2, 1, .1, .4, 1, 1, .9, .9, .9, 1] });
export const GLSL_PLAZA = `
uniform float uBrillo,uEstadio; uniform vec3 uTinte,uTinte2; uniform vec4 uPal[4];
// color de la fachada LED del estadio en la dirección a (la misma cuenta que stadium-mats.js, sin el mordisco de cada cojín)
vec3 cPal(float i){ return uPal[int(mod(i,4.))].rgb; }
vec3 cFachada(float a,float bo){ float ph=(.25-a/6.28318)*8.+uTime*.045,i=floor(ph),f=ph-i; return mix(cPal(i),cPal(i+1.),smoothstep(.96-bo,.97,f)); }
float cPie(vec2 p){ return max((pow(pow(abs(p.x)/145.,2.3)+pow(abs(p.y)/122.,2.3),1./2.3)-1.)*130.,0.); }
vec3 cEstadio(vec2 p){ return (cFachada(atan(p.y,p.x),.9)*1.15+vec3(1.,.93,.82)*.75)*(exp(-cPie(p)/15.)+.30*exp(-cPie(p)/60.))*uEstadio; }
vec3 cFeria(vec2 p){ vec2 w=p-vec2(-190.,130.); return mix(vec3(1.,.66,.36),.5+.5*cos(vec3(0.,2.1,4.2)+dot(p,vec2(.06,.09))+uTime*.8),.22)*1.7*exp(-dot(w,w)/1500.); }
// farolas de la explanada: dos paseos en corona y 24 caminos radiales hacia las puertas
vec3 cFarolas(vec2 p){ float r=length(p),ang=atan(p.y,p.x),l=0.; for(int i=0;i<2;i++){ float R=i==0?178.:260., n=i==0?72.:104.; float a=(fract(ang/6.28318*n+.5)-.5)*6.28318/n*r; l+=cPozo(a*a+(r-R)*(r-R),7.); }
  float d=(fract(ang/6.28318*24.+.5)-.5)*6.28318/24.*r, q=clamp(floor((r-178.)/16.4+.5),1.,4.)*16.4+178.; l+=cPozo(d*d+(r-q)*(r-q),7.); return mix(cLed,cSodio,.28)*(l*1.15+.045); }
vec3 cLuzPlaza(vec2 p){ return cFarolas(p)+cEstadio(p)+cFeria(p); }
// lo mismo para cosas con volumen: farolas desde arriba, estadio desde el centro, feria desde el oeste
vec3 cLuzVol(vec3 w,vec3 n){ vec2 p=w.xz; return (cFarolas(p)+.05)*(.25+.75*max(n.y,0.))+cEstadio(p)*2.2*max(dot(n.xz,-normalize(p)),0.)+cFeria(p)*1.4*max(dot(n,normalize(vec3(-196.-p.x,16.,124.-p.y))),0.); }
`;

// Barrios: sector entre avenidas -> tipo de tejido, giro de la trama y altura media
const BARRIOS = [
  { de: 22, a: 90, tipo: 'viejo', giro: 57, pisos: 4.6, var: 2.4 },
  { de: 90, a: 150, tipo: 'ensanche', giro: 0, pisos: 6.2, var: 3 },
  { de: 150, a: 206, tipo: 'moderno', giro: 28, pisos: 9, var: 7 },
  { de: 206, a: 262, tipo: 'ensanche', giro: -8, pisos: 6.4, var: 3.4 },
  { de: 262, a: 318, tipo: 'ensanche', giro: 48, pisos: 7, var: 4 },
  { de: 318, a: 382, tipo: 'moderno', giro: 22, pisos: 8, var: 6 },
];
const barrioDe = (x, z) => { let g = Math.atan2(z, x) / G; if (g < 22) g += 360; return BARRIOS.find(b => g >= b.de && g < b.a) || BARRIOS[5]; };

export const PASO = { ensanche: [118, 118], viejo: [72, 58], moderno: [112, 92], suelto: [38, 38] };
// Zonas reservadas: [x, z, radio]
export const RESERVAS = [[-255, -330, 84], [236, -905, 150], [-640, -560, 60]];

function libre(x, z, m = 0) {
  const r = Math.hypot(x, z); if (r < CENTRO + m) return false;
  if (Math.abs(r - RONDA2) < 17 + m) return false;
  if (x > costa(z) - 62 - m) return false;
  if (r > falda(Math.atan2(z, x)) - 60) return false;
  for (const a of AVENIDAS) { if (x * a.x + z * a.z > 0 && Math.abs(x * a.z - z * a.x) < a.w / 2 + 4 + m) return false; }
  for (const [X, Z, R] of RESERVAS) if (Math.hypot(x - X, z - Z) < R + m) return false;
  return true;
}
const esquinas = (x, z, hx, hz, c, s) => [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz], [0, 0], [hx, 0], [-hx, 0], [0, hz], [0, -hz]].map(([a, b]) => [x + c * a + s * b, z - s * a + c * b]);

// Reparte las manzanas. Devuelve { ensanche:{cerca,lejos}, viejo:{…}, moderno:{…}, suelto, verdes, calles }
export function trazar(seed = 7) {
  const R = azar(seed), out = { suelto: [], verdes: [], calles: [] };
  for (const t of ['ensanche', 'viejo', 'moderno']) out[t] = [];
  BARRIOS.forEach((b, bi) => {
    const [px, pz] = PASO[b.tipo], g = b.giro * G, c = Math.cos(g), s = Math.sin(g), max = b.tipo === 'viejo' ? 4300 : 4300;
    // el casco viejo solo llega hasta 1100 m: más allá, ensanche con el mismo giro
    const capas = b.tipo === 'viejo' ? [['viejo', 0, 1050], ['ensanche', 1050, max]] : [[b.tipo, 0, max]];
    for (const [tipo, r0, r1] of capas) {
      const [qx, qz] = PASO[tipo] || [px, pz], nx = Math.ceil(max / qx), nz = Math.ceil(max / qz);
      const dentro = (x, z) => { const r = Math.hypot(x, z); return r >= r0 && r < r1 && barrioDe(x, z) === b; };
      for (let i = -nx; i <= nx; i++) for (let j = -nz; j <= nz; j++) {
        const u = (i + .5) * qx, w = (j + .5) * qz, x = c * u + s * w, z = -s * u + c * w, r = Math.hypot(x, z);
        if (r > r1 + 90 || r < CENTRO - 60 || r < r0 - 90) continue;
        const es = esquinas(x, z, qx / 2 - 5, qz / 2 - 5, c, s), n = es.reduce((k, [X, Z]) => k + (dentro(X, Z) && libre(X, Z)), 0);
        if (!n) continue;
        const lejos = Math.min(1, r / 3600), pisos = Math.max(2.5, b.pisos * (1.08 - lejos * .45) + (R() - .5) * 1.6), v = b.var * (1 - lejos * .4);
        if (n === 9) {
          if (R() < .035 && r > 500) { out.verdes.push([x, z, g, qx, qz]); continue; }
          out[tipo].push({ x, z, r, g: g + (R() * 4 | 0) * (tipo === 'ensanche' ? Math.PI / 2 : Math.PI), seed: R(), pisos, v, luz: R(), barrio: bi });
          if (r < 2300 && R() < .42) { // calles con tráfico: borde de la manzana
            const l = R() < .5; out.calles.push(l ? [x + c * qx / 2 - s * qz / 2, z - s * qx / 2 - c * qz / 2, x + c * qx / 2 + s * qz / 2, z - s * qx / 2 + c * qz / 2] : [x + s * qz / 2 - c * qx / 2, z + c * qz / 2 + s * qx / 2, x + s * qz / 2 + c * qx / 2, z + c * qz / 2 - s * qx / 2]);
          }
        } else if (r < 2900) { // manzana cortada por una avenida: se rellena con edificios sueltos
          const [sx, sz] = PASO.suelto, mx = Math.max(1, Math.round(qx / sx)), mz = Math.max(1, Math.round(qz / sz));
          for (let a = 0; a < mx; a++) for (let e = 0; e < mz; e++) {
            const U = u + ((a + .5) / mx - .5) * qx, W = w + ((e + .5) / mz - .5) * qz, X = c * U + s * W, Z = -s * U + c * W;
            if (esquinas(X, Z, 14, 14, c, s).every(([A, B]) => dentro(A, B) && libre(A, B))) out.suelto.push({ x: X, z: Z, r: Math.hypot(X, Z), g: g + (R() * 4 | 0) * Math.PI / 2, seed: R(), pisos: pisos + R() * 1.5, v, luz: R(), barrio: bi });
          }
        }
      }
    }
  });
  return out;
}
// reparte una lista en sectores de círculo para que el motor descarte lo que no se ve
export function sectores(lista, k = 8) {
  const g = Array.from({ length: k }, () => []);
  for (const b of lista) g[Math.floor((Math.atan2(b.z, b.x) / (2 * Math.PI) + 1) * k) % k].push(b);
  return g.filter(l => l.length).map(l => { const c = new Copias(); for (const b of l) c.add(b.x, nivel(b.r) + .25, b.z, b.g, 1, b.seed, b.pisos, b.v, b.estilo + Math.min(.98, b.luz)); return c; });
}
