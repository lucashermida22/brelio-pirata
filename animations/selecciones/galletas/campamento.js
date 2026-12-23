// El campamento junto a la Ciudadela de Jaca: portada de troncos atados que dice ANA, con la muralla y el Pirineo detrás, y la mochila sin fondo en la senda. Escenas «campamento» y «mochila» de tiempos.json (y vale de decorado para los hilos y la ronda).
//   const C = await buildCampamento(E, { Jc, scout })     Jc: buildJaca(E) · scout: cargaScout(E)
//   C.root                       añadir a la escena junto a Jc.root
//   C.look                       luz, revelado y niebla de aquí, con la forma de Jc.look. Con esta luz no se llama a Jc.revela
//   C.pon(t)                     t en segundos del especial (tiempos.json): mueve la portada, las telas, el fuego y lo que sale de la mochila. Se puede rebobinar
//   C.camara(t)                  la cámara de ese instante, ya en el mundo; de paso lleva la sombra a donde mira
//   C.luces                      luces puntuales para E.points (el fuego y la boca de la mochila)
//   C.sitios                     dónde poner a la gente: { pos, yaw } en el mundo · C.sitios.ronda: ocho puestos alrededor del fuego · C.mundo([a, y, b]) pasa de metros del campamento a mundo · C.suelo(a, b) altura de la hierba
// Metros del campamento: a hacia la derecha de quien lee ANA, b hacia quien lo lee; la portada está en b = 0.
import { box, card, grid, lathe, merge, paint, sphere, torus, transform, tube } from '../engine/shapes.js';
import { add, clamp, lerp, lerp3, m4, rng, smooth, sub, trs, wobble } from '../engine/math.js';
import { matMadero, matSoga, obra, tocon, BULTO } from './amarres.js';
import { buildTienda } from './tienda.js';
import { buildTrastos, polvos } from './trastos.js';
import { buildPradera } from './pradera.js';
import { lienzo, PANOLETA } from './scout.js';
import TIEMPOS from './tiempos.json';

const G = TIEMPOS.golpes, S = TIEMPOS.escenas, TAU = Math.PI * 2, GORDA = 'Anton,Impact,"Arial Black",sans-serif', en = (g, p, r = [0, 0, 0], s = 1) => transform(g, trs(m4(), p, r, s));
export const MOCHILA = [.3, 18.5], FUEGO = [4.6, 8.2];

// ── tablones pintados ── uv: metros sobre la tabla · uv2: sitio en la lámina de letras, o −1
const LETREROS = ['NO VENDEMOS GALLETAS', 'SIEMPRE LISTA', 'COCINA', 'CANFRANC (HAY TREN)', 'OROEL: DAR LA VUELTA', 'GALLETAS: NO', 'LETRINAS', 'JACA 1998 · 2002 · 2010 · 2014'];
const letras = () => lienzo(1024, 1024, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.fillStyle = '#fff'; LETREROS.forEach((t, i) => { const R = rng(i + 3); let px = 100; g.font = `400 ${px}px ${GORDA}`; const w = g.measureText(t).width * 1.06, k = Math.min(1, 930 / w); let x = 512 - w * k / 2; for (const c of t) { const a = g.measureText(c).width * 1.06 * k; g.save(); g.translate(x + a / 2, i * 128 + 66 + (R() - .5) * 7); g.rotate((R() - .5) * .07); g.scale(k, 1); g.fillText(c, 0, 0); g.restore(); x += a; } }); });
function tabla(w, h, fila, sd = 0, punta = 0) { const g = box(w, h, .026), n = g.position.length / 3, a = new Float32Array(n * 2).fill(-1), u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = g.position[i * 3], y = g.position[i * 3 + 1]; u[i * 2] = x + sd * 3.7; u[i * 2 + 1] = y + g.position[i * 3 + 2]; if (g.normal[i * 3 + 2] > .5 && fila >= 0) { a[i * 2] = x / w + .5; a[i * 2 + 1] = (fila + .5 - y / h) / 8; } if (punta && x * punta > 0) g.position[i * 3 + 1] *= .35; } return { ...paint(g, [sd % 1, 0, 0]), uv: u, uv2: a }; }
const TABLA_S = `void surf(inout Surface s){ vec2 q=vUV; float v=noise(vec2(q.x*2.2,q.y*46.)+vCol.r*40.),f=noise(vec2(q.x*9.,q.y*230.)),m=fbm(q*4.+vCol.r*9.); vec3 c=mix(vec3(.235,.155,.085),vec3(.46,.335,.20),v*.7+m*.4)*(.8+.35*f); c*=1.-.6*smoothstep(.72,.80,noise(vec2(q.x*1.2,q.y*70.)+3.)); float h=v*.0012+f*.0006; if(vUV2.x>=0.){ float l=smoothstep(.12,.45,texture(uLetras,vUV2).r)*smoothstep(.10,.34,noise(q*60.)*.55+f*.6); c=mix(c,vec3(.045,.012,.010)*(.85+.3*m),l*.95); h+=l*.0004; } s.albedo=c; s.rough=.82; s.ao=1.; s.normal=bulto(s.normal,vWP,h); }`;

// ── cacharros ── vCol.r: 0 piedra · 1 hierro tiznado · 2 esmalte · 3 acero · 4 ceniza y brasas · 5 plástico azul del bidón
const COSAS_S = `void surf(inout Surface s){ int k=int(vCol.r*8.+.5); vec3 q=vOP; float n=noise(q*23.),m=fbm(q*6.); s.ao=vCol.a; if(k==0){ s.albedo=mix(vec3(.17,.155,.135),vec3(.42,.385,.33),m)*(.72+.5*n)*(.75+.5*vCol.g); s.rough=.93; s.albedo*=mix(1.,.28,vCol.b); s.normal=bulto(s.normal,vWP,m*.03+n*.006); }
 else if(k==1){ s.albedo=vec3(.030,.028,.027)*(.6+.8*n); s.rough=.55+.3*m; s.metal=.6; } else if(k==2){ float d=smoothstep(.74,.78,noise(q*17.)); s.albedo=mix(mix(vec3(.62,.65,.66),vec3(.06,.17,.36),vCol.g),vec3(.03,.025,.03),d*.8); s.rough=.22; s.clear=.7; } else if(k==3){ s.albedo=vec3(.42,.43,.44)*(.6+.6*n); s.metal=1.; s.rough=.34+.3*m; }
 else if(k==4){ float g=noise(q*31.+uTime*.12); s.albedo=mix(vec3(.028,.024,.022),vec3(.30,.285,.27),smoothstep(.35,.7,m)); s.rough=1.; s.emissive=vec3(3.6,.75,.09)*pow(g,5.)*smoothstep(.55,.0,vCol.g)*uFuego*(.7+.3*sin(uTime*3.+q.x*20.)); s.normal=bulto(s.normal,vWP,n*.02); } else { s.albedo=vec3(.022,.12,.33)*(.8+.3*n); s.rough=.42; s.clear=.2; s.sss=.3; } }`;
const piedra = (R, r) => { const g = sphere(1, 14, 9), f = [R() * 9, R() * 9, R() * 9]; for (let i = 0; i < g.position.length; i += 3) { const [x, y, z] = [0, 1, 2].map((k) => g.position[i + k]), q = 1 + .16 * Math.sin(x * 2.6 + f[0]) * Math.sin(y * 3.1 + f[1]) + .12 * Math.sin(z * 4.2 + f[2] + x * 2); g.position[i] *= q * r * 1.2; g.position[i + 1] *= q * r * .72; g.position[i + 2] *= q * r; g.normal[i + 1] *= 1.3; } return g; };

const SENDA_S = `void surf(inout Surface s){ vec2 q=vOP.xz,e=vUV-.5; float m=fbm(q*2.1),f=noise(q*85.),g=noise(q*210.),h=m*.02+f*.0016+g*.001; vec3 c=vec3(.235,.195,.145)*(.72+.36*m+.16*f+.14*g); for(int i=0;i<3;i++){ float z=i==0?17.:i==1?31.:58.; vec2 u=q*z,p=floor(u),r=vec2(hash21(p+3.1),hash21(p+7.7)); float w=.16+.20*r.y,d=length((u-p-.25-.5*r)*vec2(1.,.8+.5*r.x)); if(hash21(p+1.9)>.80){ float k=smoothstep(w,w*.72,d); vec3 a=mix(vec3(.15,.13,.105),vec3(.36,.32,.27),r.x); c=mix(c*(1.-.18*smoothstep(w*1.4,w,d)),a*(.8+.3*g),k); h+=k*sqrt(max(1.-d*d/(w*w),0.))*.045/z; } } s.albedo=c; s.rough=.95; s.ao=1.; s.normal=bulto(s.normal,vWP,h); s.alpha=smoothstep(.5,.30,length(e)+(m-.5)*.12); }`;

// ── telas al viento ── vCol: color · uv: (del mástil a la punta, a lo ancho) · uv2: (cuánto se mueve, fase)
const TELA_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float a=aUV2.x,f=aUV2.y,t=uTime; if(a>0.){ float x=aUV.x,w=a*x; P.z+=w*(.30*sin(x*7.-t*7.3+f)+.15*sin(x*13.-t*11.7+f*2.+aUV.y*2.)); P.y-=w*(.16*x+.05*sin(t*5.+x*6.+f)); N=normalize(vec3(-a*x*2.*cos(x*7.-t*7.3+f),.1,1.)); } else { float h=aUV.y; float e=sin(t*3.1+f)*.55+sin(t*7.7+f*2.3)*.3+uSacude*sin(t*31.+f*3.); P.z+=-a*h*(e+.35); P.x+=-a*h*.35*sin(t*4.3+f*1.7+aUV.x*2.); N=normalize(vec3(.3*sin(aUV.x*3.+f+t*2.),.2,1.)); } }`;
const TELA_S = `void surf(inout Surface s){ vec2 q=vOP.xy; float t=.5+.25*sin(q.x*1900.)+.25*sin(q.y*1900.),m=fbm(vOP*9.); vec3 c=vCol.rgb*vCol.rgb; if(vCol.a<.5){ float b=fract(vUV.y*4.5); c=mix(vec3(.80,.47,.012),vec3(.56,.012,.016),step(.5,b)); } s.albedo=c*(.82+.22*m)*(.9+.12*t); s.rough=.9; s.sheen=.35; s.sss=.6; s.ao=1.; }`;
function tela(g, col, mueve, fase, barras = false) { const n = g.position.length / 3, C = new Uint8Array(n * 4), w = new Float32Array(n * 2); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) C[i * 4 + k] = Math.sqrt(col[k]) * 255; C[i * 4 + 3] = barras ? 0 : 255; w[i * 2] = mueve; w[i * 2 + 1] = fase; } return { ...g, color: C, uv2: w }; }

const LLAMA_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ vec3 b=vec3(iData.x,0.,iData.y),c=transpose(mat3(uModel))*(uCam-(uModel*vec4(0.,0.,0.,1.)).xyz); vec3 X=normalize(vec3(c.z,0.,-c.x)); float h=aPos.y+.5; P=b+X*aPos.x*iData.z+vec3(0.,h*iData.z*1.9,0.)+X*sin(uTime*7.+iData.w*9.+h*5.)*.05*h; N=normalize(vec3(c.x,0.,c.z)); uv=vec2(aPos.x*2.,h); }`;
const LLAMA_S = `void surf(inout Surface s){ vec2 p=vUV; float t=uTime*1.9+vInst.w*17.,n=fbm(vec2(p.x*1.7+vInst.w*9.,p.y*2.1-t)),k=1.-abs(p.x)/(.75*(1.-p.y*.8)+.02); float f=smoothstep(.25,1.05,k*.75+n*.95-p.y*.75)*smoothstep(0.,.07,p.y); s.albedo=vec3(0.); s.emissive=mix(vec3(2.6,.42,.03),vec3(4.2,2.2,.55),f)*f*uFuego*1.2; s.alpha=1.; }`;
const HUMO_V = `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ float k=fract(uTime*.085+iData.x),r=(.16+1.05*k)*(.7+.6*iData.y); vec3 b=vec3(.55*k*k*2.4+.18*sin(k*7.+iData.x*20.)*k,.55+3.9*k,-.5*k+.15*sin(k*5.+iData.y*30.)*k),c=normalize(transpose(mat3(uModel))*(uCam-(uModel*vec4(b,1.)).xyz)),X=normalize(cross(vec3(0.,1.,0.),c)); P=b+(X*aPos.x+cross(c,X)*aPos.y)*r*2.; N=c; uv=vec2(aPos.x*2.,aPos.y*2.); }`;
const HUMO_S = `void surf(inout Surface s){ float k=fract(uTime*.085+vInst.x),n=fbm(vUV*1.5+vInst.y*20.+vec2(0.,-uTime*.12)); float a=smoothstep(1.,.1,length(vUV)+(n-.5)*.9)*smoothstep(0.,.15,k)*pow(1.-k,1.4); s.albedo=vec3(0.); s.emissive=mix(vec3(.42,.40,.42),vec3(.95,.80,.62),clamp(.5+.5*vUV.x+n-.5,0.,1.)); s.alpha=a*.20*uFuego*soft(.4); }`;

export async function buildCampamento(E, { Jc, scout }) {
  const oro = buildPradera(E, Jc, { calvas: [[...MOCHILA, 2.3], [...FUEGO, 1.5]] }), root = E.group(), W = [0, 0, 0], mundo = oro.mundo, suelo = oro.alto, s0 = (a, b, h = 0) => [a, suelo(a, b) + h, b]; root.pos = [...oro.pos]; root.rot = [0, oro.yaw, 0]; const todo = E.group(); todo.add(oro.root, root);
  const mM = matMadero(E), mS = matSoga(E), mT = E.mat({ name: 'tablones', uniforms: { uLetras: E.tex(letras(), { wrap: 'clamp', srgb: false }) }, glsl: BULTO, surf: TABLA_S }), mC = E.mat({ name: 'cacharros', uniforms: { uFuego: 1 }, glsl: BULTO, surf: COSAS_S }), mL = E.mat({ name: 'telas del campamento', side: 'double', uniforms: { uSacude: 0 }, vert: TELA_V, surf: TELA_S }), de = (gs, mat, o) => E.obj({ geo: E.geo(Array.isArray(gs) ? merge(gs) : gs), mat, ...o });

  // ── la portada: A, N y A. Gira por su pie: los tirantes de atrás van con ella
  const puerta = E.group(), y0 = suelo(0, 0); puerta.pos = [0, y0, 0]; root.add(puerta);
  { const O = obra(7), T = [], Q = [], H = 4.45;
    for (const [i, x] of [-2.72, 2.72].entries()) {
      const pata = (s, z) => { const a = [x + s * 1.30, -.10, z * .31], b = [x, H - .30, z * .122], k = 1 + .42 / H; return O.palo(a, a.map((v, j) => v + (b[j] - v) * k), .150, .112); }, l = pata(-1, 1), r = pata(1, -1), Y = 1.86, ex = 1.30 * (1 - (Y + .10) / (H - .20)), tr = O.palo([x - ex - .30, Y - .02, .012], [x + ex + .30, Y + .02, -.012], .088, .080, { corteza: .45 });
      O.ata(l, r, { vueltas: 5 }); O.ata(tr, l); O.ata(tr, r);
      for (const [q, e] of [[l, -1], [r, 1]]) { const c = O.pto(q, .76), t = O.palo([x + e * 1.22, -.05, -2.3], [c[0] + e * .02, c[1] + .25, c[2] - .10], .060, .046, { corteza: .5 }); O.ata(t, q, { vueltas: 3 }); }
      T.push(en(tabla(1.50, .30, i, .3 + i * .4), [x, 1.30, .03], [0, 0, i ? -.018 : .022])); for (const s of [-.52, .52]) { const c = []; for (let j = 0; j <= 40; j++) { const g = j / 40 * TAU * 2; c.push([x + s + .012 * (j / 20 - 1), Y + Math.sin(g) * .094, .012 + Math.cos(g) * .094]); } c.push([x + s, 1.62, .06], [x + s, 1.44, .032]); O.cuerda(c, .006); }
    }
    const p = [-.86, .86].map((x, i) => O.palo([x, -.10, 0], [x + (i ? .02 : -.02), H + .16 - i * .08, 0], .145, .115)), d = O.palo([-1.02, 4.33, .245], [1.02, .24, .270], .105, .125, { corteza: .2 }); O.ata(p[0], d, { vueltas: 4 }); O.ata(p[1], d, { vueltas: 4 });
    p.forEach((q, i) => { const e = i ? 1 : -1, t = O.palo([e * .90, -.05, -2.4], [e * .87, 3.55, -.10], .060, .046, { corteza: .5 }); O.ata(t, q, { vueltas: 3 }); });
    // banderines de punta a punta
    const cima = [[-2.72, 4.10, .22], [-.86, 4.30, .12], [.86, 4.22, .12], [2.72, 4.10, .22]], R = rng(5), COL = [PANOLETA.pano, PANOLETA.cenefa, [.045, .12, .33], [.70, .66, .56], [.04, .20, .07]]; let n = 0;
    for (let i = 0; i < 3; i++) { const a = cima[i], b = cima[i + 1], f = (k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k) - Math.sin(k * Math.PI) * .30, lerp(a[2], b[2], k) + Math.sin(k * Math.PI) * .10]; O.cuerda(Array.from({ length: 15 }, (_, j) => f(j / 14)), .0045); for (let j = 0; j < 6; j++) { const c = f((j + .75) / 6.5), g = grid(3, 4, (u, v) => [(u - .5) * .19 * (1 - v), -v * .25, 0], { flip: true }); Q.push(tela(en(g, c), COL[n++ % 5], -.16, n * 1.7)); } }
    puerta.add(...O.objetos(E, mM, mS), de(T, mT), de(Q, mL, { cull: false })); }

  // ── el campamento
  const O = obra(21), T = [], K = [], Q = [], R = rng(12), cosa = (g, k, b = .5, tizne = 0, ao = 1) => paint(g, [k / 8, b, tizne], ao), tr = trs;
  { // fuego: piedras, leña en pirámide, trípode con el puchero y dos troncos para sentarse
    const [a, b] = FUEGO, y = suelo(a, b); for (let i = 0; i < 13; i++) { const g = i / 13 * TAU; K.push(cosa(en(piedra(R, .13 + R() * .05), [a + Math.cos(g) * .62, y + .06, b + Math.sin(g) * .62], [0, R() * 6, 0]), 0, R(), .55)); } { const g = grid(20, 8, (u, v) => [Math.cos(u * TAU) * v * .60, .085 * (1 - v * v), Math.sin(u * TAU) * v * .60], { closeU: true, flip: true }), n = g.position.length / 3; g.color = new Uint8Array(n * 4); for (let i = 0; i < n; i++) g.color.set([4 / 8 * 255, Math.hypot(g.position[i * 3], g.position[i * 3 + 2]) / .6 * 255, 0, 255], i * 4); K.push(en(g, [a, y + .02, b])); }
    for (let i = 0; i < 9; i++) { const g = i / 9 * TAU + R() * .3; O.palo([a + Math.cos(g) * .40, y + .04, b + Math.sin(g) * .40], [a - Math.cos(g) * .05, y + .40 + R() * .1, b - Math.sin(g) * .05], .034 + R() * .014, .028, { corteza: 1, lados: 9 }); }
    const c = [a, y + 1.92, b], P = [0, 1, 2].map((i) => { const g = i / 3 * TAU + .35, f = [a + Math.cos(g) * 1.02, y - .05, b + Math.sin(g) * 1.02], z = [Math.cos(g + 1.6) * .045, 0, Math.sin(g + 1.6) * .045]; return O.palo(f, add(add(f, sub(c, f).map((v) => v * 1.14)), z), .040, .032, { lados: 12, corteza: .4 }); }); O.ata(P[0], P[1], { vueltas: 3, r: .007 }); O.ata(P[1], P[2], { vueltas: 3, r: .007 }); O.cuerda([[a, y + 1.90, b], [a + .01, y + 1.5, b], [a, y + 1.14, b]], .006);
    K.push(cosa(en(lathe([[0, 0], [.13, .01], [.20, .07], [.225, .17], [.205, .27], [.185, .30], [.20, .315], [.19, .32], [.175, .30], [.19, .2], [0, .2]], 34), [a, y + .62, b]), 1), cosa(en(tube(Array.from({ length: 17 }, (_, i) => { const g = i / 16 * Math.PI; return [Math.cos(g) * .20, .29 + Math.sin(g) * .23, 0]; }), .008, 7), [a, y + .62, b], [0, .5, 0]), 1));
    for (const [x, z, g] of [[-1.75, .5, 1.35], [.5, 1.75, .12], [1.75, -.5, 1.75]]) { const d = [Math.cos(g) * .95, 0, Math.sin(g) * .95], q = [a + x, suelo(a + x, b + z) + .19, b + z]; O.palo(sub(q, d), add(q, d), .185, .165, { corteza: 1, lados: 22 }); } }
  { // mesa de troncos atados con la vajilla, y una barra detrás
    const a = -5.6, b = 7.6, y = suelo(a, b), V = [], L = 1.0, A = .42; for (const s of [-1, 1]) { const p = O.palo([a + s * L, y - .08, b - A], [a + s * L, y + 1.02, b + A * .72], .042, .036), q = O.palo([a + s * L + .09, y - .08, b + A], [a + s * L + .09, y + 1.02, b - A * .72], .042, .036), t = O.palo([a + s * L + .045 - s * .0, y + .70, b - A * 1.0], [a + s * L + .045, y + .70, b + A * 1.0], .034, .034); O.ata(p, q, { vueltas: 3, r: .007 }); O.ata(p, t, { vueltas: 3, r: .007 }); O.ata(q, t, { vueltas: 3, r: .007 }); V.push(t); }
    for (let i = 0; i < 10; i++) { const z = b - .36 + i * .08, p = O.palo([a - L - .18 + R() * .08, y + .775, z], [a + L + .25 + R() * .08, y + .775, z], .040, .036, { lados: 12, corteza: .3 + R() * .4, curva: .004 }); if (i % 9 === 0) V.forEach((t) => O.ata(t, p, { vueltas: 2, r: .006 })); }
    const m = y + .812, taza = (x, z, k) => { K.push(cosa(en(lathe([[0, .004], [.036, 0], [.041, .01], [.043, .085], [.045, .088], [.040, .084], [.037, .012], [0, .01]], 20), [a + x, m, b + z]), 2, k), cosa(en(torus(.024, .005, 14, 7), [a + x + .048, m + .045, b + z], [Math.PI / 2, 0, 0]), 2, k)); }; taza(-.6, .1, 1); taza(-.42, -.05, 0); taza(-.15, .15, 1); taza(.72, .12, 0);
    K.push(cosa(en(lathe([[0, 0], [.15, .0], [.16, .02], [.16, .20], [.168, .205], [.16, .21], [.10, .235], [.02, .245], [.018, .27], [0, .275]], 32), [a + .32, m, b - .05]), 2, 1), cosa(en(lathe([[0, .0], [.09, .0], [.13, .025], [.132, .028], [.09, .008], [0, .008]], 28), [a - .78, m, b + .2]), 2, 0), cosa(en(lathe([[0, 0], [.14, 0], [.15, .02], [.15, .36], [.10, .44], [.05, .45], [.05, .50], [0, .50]], 26), [a + 1.45, y, b + .3]), 5)); }
  { // mástil con la bandera de Aragón, tres vientos y sus piquetas
    const a = 6.3, b = .7, y = suelo(a, b), p = O.palo([a, y - .1, b], [a, y + 6.6, b], .062, .036, { corteza: .1, curva: .02 }); O.anuda(p, .82, .006); for (let i = 0; i < 3; i++) { const g = i / 3 * TAU + .5, f = s0(a + Math.cos(g) * 2.1, b + Math.sin(g) * 2.1); O.viento([a, y + 5.4, b], add(f, [0, .06, 0]), .06); O.piqueta(f, [a, y + 5.4, b]); } O.cuerda([[a + .05, y + 6.42, b + .02], [a + .06, y + 4, b + .05], [a + .055, y + 1.2, b + .02]], .004); O.anuda(p, .195, .004, 5); K.push(cosa(en(sphere(.055, 16, 10), [a, y + 6.63, b]), 3));
    Q.push(tela(en(grid(26, 14, (u, v) => [u * 1.65, -v * 1.05, 0], { flip: true }), [a + .05, y + 6.38, b]), [1, 1, 1], 1, 1.3, true)); }
  { // tendedero con pañoletas
    const a = -7.6, b = 11.2, y = suelo(a, b), p = [[a, b], [a + 2.7, b - 1.5]].map(([x, z], i) => O.palo([x, suelo(x, z) - .1, z], [x, suelo(x, z) + 1.85, z], .042, .034, { corteza: .8 })), A = O.anuda(p[0], .93, .006), B = O.anuda(p[1], .93, .006); O.viento(A, B, .13, .0045); for (const [q, s] of [[A, -1], [B, 1]]) { const f = s0(q[0] + s * .95, q[2] - s * .5); O.viento(q, add(f, [0, .06, 0]), .02); O.piqueta(f, q); }
    const COL = [[PANOLETA.pano, PANOLETA.cenefa], [[.045, .12, .33], [.7, .66, .56]], [PANOLETA.pano, PANOLETA.cenefa], [[.04, .20, .07], PANOLETA.pano], [[.225, .385, .56], [.225, .385, .56]]], g = Math.atan2(-(B[2] - A[2]), B[0] - A[0]); COL.forEach(([c, d], i) => { const k = .12 + i * .19, q = lerp3(A, B, k); q[1] -= Math.sin(k * Math.PI) * .13 - .004; const f = (e, z) => en(grid(10, 12, (u, v) => [(u - .5) * .50 * (i === 4 ? 1 - .1 * v : 1 - v * .94) * e, -v * (i === 4 ? .55 : .36) * e, z + .012 * Math.sin(((u - .5) * e + .5) * 15 + i) * v * e], { flip: true }), q, [0, g, 0]); if (i === 4) { for (const s of [-1, 1]) Q.push(tela(en(grid(5, 8, (u, v) => [s * (.22 + v * .20) + (u - .5) * .17, -.10 - v * .20, .003 * s], { flip: true }), q, [0, g, 0]), d, -.05, i * 2.1)); } Q.push(tela(f(1, 0), d, -.12, i * 2.1), tela(f(.86, .014), c, -.12 * .86, i * 2.1), tela(f(.86, -.014), c, -.12 * .86, i * 2.1)); }); }
  { // leña, tocón con el hacha y poste de direcciones
    const a = 8.0, b = 12.2, y = suelo(a, b); for (let f = 0; f < 4; f++) for (let i = 0; i < 7 - f; i++) { const x = a + (i + f * .5 - 3) * .19 + R() * .02, z = b - .9 + R() * .08; O.palo([x, y + .08 + f * .165, z - .42], [x, y + .08 + f * .165, z + .42], .088 + R() * .012, .084 + R() * .01, { corteza: .9, lados: 13 }); } for (const s of [-1, 1]) O.palo([a + s * .78, y - .1, b - .9], [a + s * .82, y + .85, b - .9], .032, .028, { lados: 9 });
    tocon(O, a - 1.35, y, b + .2, .24, .42); O.palo([a - 1.39, y + .50, b + .22], [a - 1.92, y + .92, b + .38], .017, .015, { lados: 10, corteza: 0 }); K.push(cosa(en(merge([en(box(.045, .085, .10), [0, 0, 0]), en(box(.020, .13, .11), [0, -.01, .08])]), [a - 1.38, y + .475, b + .22], [1.25, -1.28, 0]), 3));
    const c = -3.9, d = 14.1, z = suelo(c, d), p = O.palo([c, z - .1, d], [c, z + 2.05, d], .050, .042, { corteza: .3 }); [[3, 1.82, .22, 1], [4, 1.52, -.16, -1], [5, 1.22, .10, 1], [6, .92, -.20, -1]].forEach(([f, h, g, s], i) => { T.push(en(tabla(.86, .19, f, i * .23), [c + s * .16, z + h, d + .062], [0, g, (R() - .5) * .08])); O.anuda(p, (h + .1) / 2.15, .005, 2); }); T.push(en(tabla(.62, .20, 2, .77), [-5.6, suelo(-5.6, 8) + .56, 8.06], [-.06, .03, .02])); }
  { // el tablón de las candidaturas olímpicas de Jaca, las cuatro perdidas
    const a = 7.5, b = 4.5, y = suelo(a, b), g = -.28, u = [Math.cos(g), 0, -Math.sin(g)], P = [-.78, .78].map((k) => { const q = [a + u[0] * k, 0, b + u[2] * k]; return O.palo([q[0], y - .1, q[2]], [q[0], y + 1.72, q[2]], .050, .044, { corteza: .5 }); }); [[7, 1.38, .30], [1, 1.02, .34]].forEach(([f, h, w], i) => { T.push(en(tabla(1.9, w, f, .41 + i * .3), [a + Math.sin(g) * .062, y + h, b + Math.cos(g) * .062], [0, g, i ? .012 : -.02])); P.forEach((q) => O.anuda(q, (h + .1) / 1.82, .005, 2)); }); }
  root.add(...O.objetos(E, mM, mS), de(T, mT), de(K, mC), de(Q, mL, { cull: false }));

  // tiendas: la misma, repetida
  const Ti = buildTienda(E), TI = [[-7.9, 1.0, .55], [-11.0, 6.6, 1.05], [9.4, 1.6, -.45], [11.6, 7.2, -1.05]]; { const M = new Float32Array(TI.length * 16); TI.forEach(([a, b, g], i) => M.set(trs(m4(), s0(a, b), [0, g, 0], [1.45, 1.4, 1.45]), i * 16)); Ti.root.children.forEach((c) => c.setInstances(M)); } root.add(Ti.root);
  // llamas y humo
  const cartas = (n, f) => { const M = new Float32Array(n * 16), D = new Float32Array(n * 4); for (let i = 0; i < n; i++) { M[i * 16] = M[i * 16 + 5] = M[i * 16 + 10] = M[i * 16 + 15] = 1; D.set(f(i), i * 4); } return { instances: M, inst: D }; }, fg = E.group(); fg.pos = s0(FUEGO[0], FUEGO[1], .06); root.add(fg);
  const lla = E.obj({ geo: E.geo(card(1, 1)), mat: E.mat({ name: 'llamas del campamento', blend: 'add', unlit: true, side: 'double', cast: false, uniforms: { uFuego: 1 }, vert: LLAMA_V, surf: LLAMA_S }), ...cartas(9, () => [(R() - .5) * .42, (R() - .5) * .42, .28 + R() * .20, R()]), cull: false, order: 6, bounds: [0, 0, 0, 1e4] }), hum = E.obj({ geo: E.geo(card(1, 1)), mat: E.mat({ name: 'humo del campamento', blend: 'alpha', unlit: true, side: 'double', cast: false, uniforms: { uFuego: 1 }, vert: HUMO_V, surf: HUMO_S }), ...cartas(14, (i) => [i / 14, R(), 0, 0]), cull: false, order: 4, bounds: [0, 0, 0, 1e4] }); fg.add(lla, hum);

  // ── la mochila sin fondo
  const [ma, mb] = MOCHILA, pos = s0(ma, mb, -.01), X = await buildTrastos(E, { T: scout, pos, boca: [ma, pos[1] + .435, mb + .10], suelo, mundo, yaw: oro.yaw }); root.add(X.root); todo.add(X.enMundo);
  // la senda, vista de cerca: arena, grava y pisadas alrededor de la mochila
  root.add(E.obj({ geo: E.geo(grid(24, 24, (u, v) => { const a = ma + (u - .5) * 5.6, b = mb + (v - .5) * 5.6; return [a, suelo(a, b) + .010, b]; }, { flip: true })), order: 1, mat: E.mat({ name: 'arena de la senda', blend: 'alpha', cast: false, glsl: BULTO, surf: SENDA_S }) }));
  const golpe = polvos(E, [-4, -2.7, -1.4, -.86, .86, 1.4, 2.7, 4].flatMap((x, i) => [0, 1, 2].map((j) => [x + (R() - .5) * .8, y0 + .05, .3 + j * .35, G.portada + R() * .06, R(), .5 + R() * .5, 1.0 + R() * .8])).concat([-2.9, 0, 2.9].flatMap((x) => [0, 1, 2].map(() => [x + (R() - .5) * .5, y0 + .05, -2.3, G.portada + R() * .04, R(), .5, 1.1])))); root.add(golpe);
  const lf = { pos: mundo([FUEGO[0], fg.pos[1] + .45, FUEGO[1]]), color: [0, 0, 0], radius: 7, on: 1 }, lm = X.luz; lm.pos = mundo(lm.pos); const luces = [lf, lm];

  // ── cámaras, en metros del campamento: [segundo, posición, mira, lente]
  const plano = (...k) => (t) => { let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++; const a = k[i], b = k[i + 1], q = smooth(0, 1, clamp((t - a[0]) / (b[0] - a[0]))); return [lerp3(a[1], b[1], q), lerp3(a[2], b[2], q), lerp(a[3], b[3], q)]; };
  const c0 = S.campamento[0], m0 = S.mochila[0], h0 = S.hilos[0], [q1, , q3, , q5, q6] = G.saca, cae = q6 + 1.65, PL = [      // desde · cámara · centro y radio de la sombra · enfoque [punto, apertura]
    { t: c0, f: plano([c0, [-2.4, .62, 11.2], [.1, 2.75, 0], 48], [G.portada + .1, [-2.3, .65, 11.4], [.1, 2.75, 0], 48], [m0, [1.3, 2.3, 16.6], [.1, 2.65, 0], 48]), c: [0, 5], r: 13 },
    { t: m0, f: plano([m0, [-.42, .62, 20.1], [ma, .34, mb], 34], [q1 - .1, [-.30, .56, 19.85], [ma, .38, mb], 34]), c: [ma, mb - 2], r: 6, e: [ma, .35, mb, .012] },
    { t: q1 - .1, f: plano([q1 - .1, [-.12, .34, 20.45], [ma - .02, .98, mb - .5], 58], [q3 - .06, [.02, .38, 21.0], [ma, 1.10, mb - .7], 60]), c: [ma, mb - 4], r: 9 },
    { t: q3 - .06, f: plano([q3 - .06, [.75, .40, 21.3], [ma + .15, 1.05, mb - .8], 54], [q5 - .04, [-.10, .44, 21.0], [ma - .05, .95, mb - 1.0], 52]), c: [ma, mb - 4], r: 9 },
    { t: q5 - .04, f: plano([q5 - .04, [1.25, .42, 21.6], [ma - .5, 1.35, mb - .8], 62], [q5 + .42, [1.45, .42, 21.9], [-1.5, 2.3, 15.5], 64], [q6 - .06, [1.5, .42, 22.0], [-2.3, 2.9, 14.5], 64]), c: [-1, 12], r: 13 },
    { t: q6 - .06, f: plano([q6 - .06, [.75, .50, 21.4], [ma - 1.05, 1.15, mb - 1.6], 54], [cae, [.60, .56, 21.1], [ma - 1.45, 1.15, mb - 2.0], 50]), c: [-.8, mb - 3.5], r: 9 },
    { t: cae, f: plano([cae, [ma + .35, 1.38, mb + 1.05], [ma, .50, mb + .09], 38], [h0, [ma + .03, 1.02, mb + .30], [ma, .40, mb + .095], 34], [h0 + .2, [ma + .02, .98, mb + .27], [ma, .40, mb + .095], 34]), c: [ma, mb], r: 3 },
  ];
  const cam = { pos: [0, 0, 0], target: [0, 0, 0], fov: 40, roll: 0, focus: 0, aperture: 0, near: .05, far: 60000 }, suma = [y0, 0];
  function camara(t) {
    let p = PL[0]; for (const q of PL) if (t >= q.t) p = q; const [a, b, f] = p.f(t), y = suelo(p.c[0], p.c[1]); a[1] += y; b[1] += y; const g = t - G.portada, k = p === PL[0] && g > 0 ? Math.exp(-g * 6) * .07 : 0; a[1] += k * Math.sin(g * 55); b[1] += k * 1.5 * Math.sin(g * 47 + 1); a[0] += wobble(t * .9, 4) * .012; a[1] += wobble(t * .8, 9) * .010; mundo(a, cam.pos); mundo(b, cam.target); cam.fov = f; cam.roll = k * .1 * Math.sin(g * 40); cam.focus = cam.aperture = 0; if (p.e) { const e = mundo([p.e[0], y + p.e[1], p.e[2]]); cam.focus = Math.hypot(...sub(e, cam.pos)); cam.aperture = p.e[3]; }
    mundo([p.c[0], y + 1, p.c[1]], W); oro.apunta(W[0], W[1], W[2], p.r); return cam;
  }
  const sitio = (a, b, yaw, h = 0) => ({ pos: mundo(s0(a, b, h)), yaw: oro.yaw + yaw });
  const sitios = {      // yaw 0: de cara a quien lee la portada
    portada: { ana: sitio(1.15, 2.3, -.05), ciervos: [sitio(-4.6, 2.6, .95), sitio(5.0, 2.8, -.95)], pequenos: [sitio(-.55, 2.7, .3), sitio(-1.15, 2.2, .7), sitio(-.05, 3.3, -.2)], rey: sitio(-3.0, 3.6, .35) },
    mochila: { rey: sitio(ma - 1.15, mb - .15, .95), ana: sitio(ma + 1.05, mb - .25, -.75) }, fuego: sitio(...FUEGO, 0),
    ronda: Array.from({ length: 8 }, (_, i) => { const g = (118 + i * 43.5) * Math.PI / 180, a = Math.cos(g), b = Math.sin(g); return sitio(FUEGO[0] + a * 2.6, FUEGO[1] + b * 2.6, Math.atan2(-a, -b)); }),      // ocho alrededor del fuego, de cara a él y con hueco para la cámara
    tiendas: TI.map(([a, b, g]) => sitio(a, b, g)),
  };
  return {
    root: todo, look: oro.look, luces, sitios, mundo, suelo, trastos: X, puerta, PLANOS: PL.map((p) => p.t), camara, /** sombra nítida alrededor de [a, b], con radio r, para cámaras de fuera */ apunta: (a, b, r) => oro.apunta(...mundo([a, suelo(a, b) + 1, b]), r), fuego: (v) => { for (const m of [mC, lla.mat, hum.mat]) m.u.uFuego = v; suma[1] = v - 1; },
    pon(t) {
      // la portada entra por delante, cae a plomo sobre sus tirantes y rebota una vez
      const g = t - G.portada, k = clamp((t - G.portada + .62) / .62), a = g < 0 ? .95 * (1 - k * k) : .055 * Math.exp(-g * 7) * Math.abs(Math.sin(g * 15)); puerta.rot[0] = a; puerta.dirty = true; mL.u.uSacude = g > 0 ? 2.2 * Math.exp(-g * 2.6) : .4; golpe.mat.u.uU = t; golpe.visible = g > -.1 && g < 2.2;
      const f = (1 + suma[1]) * (1 + .22 * wobble(t * 9, 2)); lf.color[0] = 3.4 * f; lf.color[1] = 1.5 * f; lf.color[2] = .42 * f; Ti.pon(t, { viento: .13 }); X.pon(t, G, S.hilos[0]);
    },
  };
}
