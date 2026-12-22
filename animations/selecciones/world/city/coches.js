// Coches: carrocerías por secciones, aparcamiento, tráfico en la GPU y la carrera de la avenida (Fast & Furious)
import { Malla, aristas, azar, Copias } from './malla.js';
import { GLSL, GLSL_PLAZA, U_PLAZA, AVENIDAS, RONDA, RONDA2, nivel, costa } from './plano.js';

// z, semiancho, bajos, cintura, techo, semiancho del techo, cristal en el tramo siguiente
const PERFIL = {
  utilitario: { r: .32, ejes: [-1.28, 1.3], s: [[-2.05, .72, .38, .72, .74, .6], [-1.97, .84, .25, .92, .96, .66], [-1.78, .87, .22, .95, 1.17, .63, 1], [-1.32, .88, .2, .95, 1.46, .57], [-.2, .89, .2, .94, 1.5, .6], [.35, .89, .2, .93, 1.43, .6, 1], [1.05, .88, .2, .92, .97, .72], [1.6, .86, .2, .85, .88, .7], [1.98, .79, .22, .72, .74, .62], [2.08, .66, .32, .55, .56, .5]] },
  berlina: { r: .33, ejes: [-1.38, 1.42], s: [[-2.35, .72, .4, .78, .8, .6], [-2.25, .84, .27, .97, 1.0, .68], [-1.55, .89, .22, .97, 1.04, .7, 1], [-.85, .9, .2, .95, 1.41, .57], [.05, .9, .2, .94, 1.44, .59], [.45, .9, .2, .93, 1.38, .59, 1], [1.2, .9, .2, .92, .96, .74], [1.8, .87, .2, .84, .87, .72], [2.22, .79, .22, .7, .72, .62], [2.34, .64, .32, .54, .55, .5]] },
  todoterreno: { r: .37, ejes: [-1.35, 1.4], s: [[-2.25, .76, .45, .85, .87, .66], [-2.18, .88, .32, 1.05, 1.1, .7], [-2.02, .91, .28, 1.08, 1.4, .68, 1], [-1.75, .92, .27, 1.08, 1.68, .64], [-.2, .93, .27, 1.07, 1.72, .66], [.4, .93, .27, 1.06, 1.64, .66, 1], [1.05, .92, .27, 1.05, 1.12, .78], [1.75, .9, .27, 1.0, 1.03, .76], [2.15, .82, .3, .86, .88, .68], [2.26, .68, .4, .66, .67, .54]] },
  furgon: { r: .35, ejes: [-1.6, 1.75], s: [[-2.6, .9, .4, 1.1, 2.2, .84], [-2.55, .97, .3, 1.12, 2.36, .87], [-1, .98, .28, 1.12, 2.4, .88], [1.1, .98, .28, 1.12, 2.38, .87], [1.45, .98, .28, 1.12, 2.25, .85, 1], [2.05, .96, .28, 1.12, 1.3, .84], [2.5, .9, .3, 1.0, 1.05, .78], [2.66, .78, .4, .75, .77, .62]] },
  muscle: { r: .36, ejes: [-1.42, 1.5], s: [[-2.5, .8, .42, .82, .84, .7], [-2.44, .93, .28, .95, .98, .8], [-1.7, .97, .2, .97, 1.0, .82, 1], [-.95, .97, .18, .93, 1.27, .6], [-.2, .96, .18, .9, 1.3, .61], [.15, .96, .18, .9, 1.25, .61, 1], [.75, .96, .18, .9, .94, .78], [1.3, .95, .18, .9, .99, .5], [1.9, .95, .18, .87, .95, .48], [2.38, .92, .2, .82, .84, .76], [2.52, .84, .3, .74, .75, .7]] },
  tuneado: { r: .34, ejes: [-1.28, 1.3], s: [[-2.24, .78, .34, .82, .84, .62], [-2.16, .92, .2, .96, .99, .7], [-1.75, .95, .15, .97, 1.02, .7, 1], [-.75, .94, .14, .88, 1.23, .55], [-.15, .93, .14, .86, 1.25, .56], [.12, .93, .14, .85, 1.2, .56, 1], [.85, .93, .14, .82, .86, .7], [1.45, .92, .14, .74, .78, .68], [2.0, .87, .14, .6, .63, .58], [2.24, .7, .16, .46, .47, .5]] },
};
// zonas: 0 chapa · 1 cristal · 2 faro · 3 piloto · 4 plástico · 5 goma · 6 llanta · 7 rejilla
export function coche(tipo, fino = 1, extra) {
  const P = PERFIL[tipo], m = new Malla(), zona = z => { m.col = [z, 0, 0, 255]; }, R = [];
  const anillo = ([z, w, y0, b, t, rw]) => { const a = t - b > .09, l = [[0, y0], [w * .86, y0], [w, y0 + .1], [w * 1.0, y0 + (b - y0) * .55], [w * .955, b], [a ? rw + .035 : rw + .06, a ? t - .075 : b + (t - b) * .6], [rw * .84, t], [0, t + .018]]; return (fino ? l : [l[0], l[2], l[4], l[5], l[7]]).map(p => [p[0], p[1], z]); };
  for (const s of P.s) { const h = anillo(s); R.push([...h, ...h.slice(1, -1).reverse().map(p => [-p[0], p[1], p[2]])]); }
  const n = R[0].length, mitad = fino ? 8 : 5, cint = fino ? 4 : 2;
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < n; j++) {
    const k = (j + 1) % n, q = j < mitad - 1 ? j : n - 1 - j, A = P.s[i], B = P.s[i + 1], cab = A[4] - A[3] > .3 && B[4] - B[3] > .3;
    zona(q === 0 ? 4 : A[6] && q >= cint ? 1 : tipo === 'furgon' ? (cab && q === cint && i > 2 ? 1 : 0) : cab && q === cint ? 1 : 0);
    m.quad(R[i][j], R[i][k], R[i + 1][k], R[i + 1][j], [0, 0, 1, 1]);
  }
  for (const [i, s] of [[0, -1], [R.length - 1, 1]]) { zona(4); const o = m.nv; for (const p of R[i]) m.v(p[0], p[1], p[2], 0, 0, s); for (let j = 1; j < n - 1; j++) s < 0 ? m.i.push(o, o + j + 1, o + j) : m.i.push(o, o + j, o + j + 1); }
  // faros y pilotos: placas ligeramente despegadas
  const F = P.s[P.s.length - 2], T = P.s[1], alto = tipo === 'furgon' ? .28 : .15;
  for (const s of [-1, 1]) {
    zona(2); let x0 = s * F[1] * .5, x1 = s * F[1] * .97; if (x0 > x1) [x0, x1] = [x1, x0]; const y = F[3] - .06; m.quad([x0, y - alto, F[0] + .1], [x1, y - alto, F[0] + .06], [x1, y, F[0] - .02], [x0, y, F[0] + .03], [0, 0, 1, 1]);
    zona(3); x0 = s * T[1] * (tipo === 'muscle' ? .08 : .5); x1 = s * T[1] * .97; if (x0 > x1) [x0, x1] = [x1, x0]; const w = T[3] - .1, Z = P.s[0][0] - .015; m.quad([x1, w - .13, Z], [x0, w - .13, Z], [x0, w + .03, Z + .05], [x1, w + .03, Z + .05], [0, 0, 1, 1]);
  }
  zona(7); const gz = P.s[P.s.length - 1][0]; m.quad([-.42, F[2] + .12, gz + .02], [.42, F[2] + .12, gz + .02], [.4, F[3] - .12, gz + .012], [-.4, F[3] - .12, gz + .012]);
  // ruedas
  const K = fino ? 16 : 7; for (const z of P.ejes) for (const s of [-1, 1]) { const x = s * (P.s[3][1] - .09), r = P.r; zona(5); m.barra([x - .11, r, z], [x + .11, r, z], r, K); zona(6); const o = m.nv, X = x + s * .112; m.v(X, r, z, s, 0, 0, 0, 0); for (let k = 0; k <= K; k++) { const a = k / K * 6.2832; m.v(X, r + Math.sin(a) * r * .74, z + Math.cos(a) * r * .74, s, 0, 0, Math.cos(a), Math.sin(a)); } for (let k = 0; k < K; k++) s > 0 ? m.i.push(o, o + k + 2, o + k + 1) : m.i.push(o, o + k + 1, o + k + 2); }
  if (fino && tipo !== 'furgon') for (const s of [-1, 1]) { zona(0); m.caja(s * (P.s[5][1] + .07), P.s[5][3] - .02, P.s[5][0] + .32, .17, .12, .1, ''); }
  if (extra) extra(m, zona);
  return aristas(m.datos(), 42);
}

const CHAPA = `
uniform float uLuces; uniform vec3 uPintura; uniform float uFija;
vec3 cPintura(float h){ return h<.24?vec3(.55,.56,.57):h<.40?vec3(.012):h<.56?vec3(.09,.10,.11):h<.68?vec3(.28,.30,.32):h<.79?vec3(.30,.012,.012):h<.89?vec3(.012,.05,.22):h<.94?vec3(.02,.09,.06):h<.97?vec3(.5,.22,.01):vec3(.30,.26,.19); }
`;
const SURF_COCHE = `void surf(inout Surface s){ s.ao=1.; float z=floor(vCol.r*255.+.5); float luces=max(uLuces,step(.5,vInst.w)); vec3 pin=uFija>.5?uPintura:cPintura(vInst.x);
  vec3 P=vOP; float t=uTime;
  if(z<.5){ s.albedo=pin; s.metal=.35; s.rough=.34; s.clear=1.; float lin=max(cBox(abs(P.z+.12),0.,.006,.006),cBox(abs(P.z-.78),0.,.006,.006))*step(.45,abs(P.x))*step(P.y,.95); s.albedo*=1.-.7*lin; RAYAS }
  else if(z<1.5){ s.albedo=vec3(.006,.008,.01); s.rough=.05; s.clear=1.; }
  else if(z<2.5){ s.albedo=vec3(.35); s.rough=.08; s.metal=.6; s.emissive=vec3(1.,.93,.82)*luces*18.*smoothstep(.55,.1,length(vUV-.5)); }
  else if(z<3.5){ s.albedo=vec3(.10,.003,.003); s.rough=.1; s.clear=1.; s.emissive=vec3(1.,.025,.012)*(luces*7.+.02)*(.4+.6*step(.3,abs(vUV.y-.5))+.3); }
  else if(z<4.5){ s.albedo=vec3(.012); s.rough=.6; } else if(z<5.5){ s.albedo=vec3(.010); s.rough=.8; }
  else if(z<6.5){ float r=length(vUV), a=atan(vUV.y,vUV.x)+GIRO; float ra=step(.25,abs(fract(a/6.2832*5.)-.5))*step(.25,r)*step(r,.86); s.albedo=mix(vec3(.45),vec3(.01),ra); s.metal=1.-ra; s.rough=.28; }
  else { s.albedo=vec3(.01)+.04*step(.5,fract(vUV.y*7.)); s.rough=.3; }
  s.emissive+=s.albedo*(1.-s.metal*.5)*LUZ; s.emissive*=1.; }`;
const matCoche = (E, { luz = 'cLuzVol(vWP,s.normal)', giro = '0.', rayas = '', uniforms = {}, vert, defines, nombre = 'coche' } = {}) => E.mat({ name: nombre, roughness: .3, cast: false, defines, uniforms: { ...U_PLAZA(), uLuces: 0, uPintura: [1, 1, 1], uFija: 0, ...uniforms }, glsl: GLSL + GLSL_PLAZA + CHAPA, vert, surf: SURF_COCHE.replace('LUZ', luz).replace('GIRO', giro).replace('RAYAS', rayas) });

export function aparcamiento(E) {
  const R = azar(31), g = E.group(), tipos = ['utilitario', 'berlina', 'todoterreno'], C = tipos.map(() => new Copias()), mat = matCoche(E); let n = 0;
  for (let f = 0; f < 6; f++) for (const [d, giro] of [[5.4, 0], [10.6, Math.PI]]) { const r0 = 181 + 16 * f, r = r0 + d, paso = 2.6 / (r0 + 8);
    for (let j = Math.ceil(-.70 / paso); j < .90 / paso - 1; j++) { const lleno = .72 - f * .1; if (R() > lleno) continue; const a = (j + .5) * paso, k = R(), t = k < .42 ? 0 : k < .74 ? 1 : 2, x = Math.cos(a) * (r + (R() - .5) * .3), z = Math.sin(a) * (r + (R() - .5) * .3);
      C[t].add(x, .0, z, Math.atan2(Math.cos(a), Math.sin(a)) + (R() < .8 ? giro : giro + Math.PI) + (R() - .5) * .04, 1, R(), 0, 0, R() < .03 ? 1 : 0); n++; } }
  const todos = new Copias(); for (const c of C) { todos.m = todos.m.concat(c.m); todos.d = todos.d.concat(c.d); todos.n += c.n; for (const k of [0, 2]) { todos.r[k] = Math.min(todos.r[k], c.r[k]); todos.r[k + 1] = Math.max(todos.r[k + 1], c.r[k + 1]); } }
  const cerca = E.group(), lejos = E.obj({ geo: E.geo(cajaTrafico()), mat, instances: todos.inst, inst: todos.data, count: todos.n, static: true, bounds: todos.esfera(8) });
  tipos.forEach((t, i) => cerca.add(E.obj({ geo: E.geo(coche(t, 0)), mat, instances: C[i].inst, inst: C[i].data, count: C[i].n, static: true, bounds: C[i].esfera(8) })));
  g.add(cerca, lejos); g.n = n; return { g, mats: [mat], detalle(alto) { cerca.visible = !alto; lejos.visible = alto; } };
}

// ---- tráfico: cada coche recorre su carril en el vertex shader ----
const RUTA = `
#ifdef ANILLO
  { float R=iData.x, a=iData.y*6.28318+uTime*iData.z/R; float rr=R-P.x; float b=a-P.z/R*0.; vec2 e=vec2(cos(b),sin(b)); vec3 f=vec3(-e.y,0.,e.x)*sign(iData.w); vec3 o=vec3(e.x*R,0.,e.y*R); vec3 der=vec3(-f.z,0.,f.x); vec3 Q=o+f*P.z-der*P.x; Q.y=P.y+cNivel(R)+.02; P=Q; N=f; cFrente=f; }
#else
  { float k=fract(iData.y+uTime*iData.z/iData.x); P.z+=k*iData.x; vec2 w=(iMat*vec4(P,1.)).xz; P.y+=cNivel(length(w))+iMat[3].y*0.+BASE; cFrente=vec3(0.,0.,1.); N=cFrente; float bor=min(k,1.-k)*iData.x; if(bor<3.) P.y-=30.; }
#endif
`;
function lucesTrafico() { // charco de faros, resplandor rojo y 4 puntos de luz que siempre miran a cámara
  const m = new Malla(), z = (k, l) => { m.col = [k, l, 0, 255]; };
  z(1, 0); m.quad([-3.2, .05, 19], [3.2, .05, 19], [1.3, .05, 2.2], [-1.3, .05, 2.2], [-1, 1, 1, 0]); z(2, 0); m.quad([-1.6, .05, -2.1], [1.6, .05, -2.1], [2.2, .05, -7.5], [-2.2, .05, -7.5], [-1, 0, 1, 1]);
  for (const [t, x, y, Z] of [[3, .62, .66, 2.15], [3, -.62, .66, 2.15], [4, .66, .8, -2.2], [4, -.66, .8, -2.2]]) { z(t, 0); const o = m.nv; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.v(x, y, Z, 0, 0, 1, u, v); m.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  return m.datos();
}
function cajaTrafico() { const m = new Malla(); const z = k => { m.col = [k, 0, 0, 255]; }; z(0); m.caja(0, .28, 0, 1.76, .62, 4.2); z(1); const a = .74, b = .6; const q = (A, B, C, D) => m.quad(A, B, C, D);
  q([-a, .9, .9], [a, .9, .9], [b, 1.42, .3], [-b, 1.42, .3]); q([a, .9, -1.6], [-a, .9, -1.6], [-b, 1.42, -1.1], [b, 1.42, -1.1]); q([a, .9, .9], [a, .9, -1.6], [b, 1.42, -1.1], [b, 1.42, .3]); q([-a, .9, -1.6], [-a, .9, .9], [-b, 1.42, .3], [-b, 1.42, -1.1]); z(0); q([-b, 1.42, .3], [b, 1.42, .3], [b, 1.42, -1.1], [-b, 1.42, -1.1]); return m.datos(); }

export function trafico(E, plano) {
  const R = azar(5), g = E.group(), rad = new Copias(), ani = new Copias(), cal = new Copias(), mats = [];
  AVENIDAS.forEach((a, i) => { let L = 0; for (let r = 320; r < 3300; r += 40) { if (a.x * r > costa(a.z * r) - 70) break; L = r; } L -= 312; if (L < 80) return;
    const carriles = i === 0 ? [10.1, 13.5, 16.6] : [4.0, 7.4, 10.8]; for (const s of [1, -1]) for (const c of carriles) { const n = Math.round(L / (s > 0 ? 62 : 40)); const v = (13 + R() * 6) * (c > 13 ? .8 : 1);
      const ry = Math.atan2(a.x * s, a.z * s), ox = s > 0 ? a.x * 312 : a.x * (312 + L), oz = s > 0 ? a.z * 312 : a.z * (312 + L), fx = Math.sin(ry), fz = Math.cos(ry); const px = -fz * c, pz = fx * c;
      for (let k = 0; k < n; k++) rad.add(ox + px, 0, oz + pz, ry, 1, L, (k + (R() - .5) * .8) / n, v, R()); } });
  for (const [r0, cs, paso] of [[RONDA, [4.8, 7.7], 27], [RONDA2, [4.2, 7.6, 11], 44]]) for (const s of [1, -1]) for (const c of cs) { const r = r0 - s * -c, n = Math.round(6.283 * r / paso), v = (s) * (11 + R() * 5); for (let k = 0; k < n; k++) { const a = (k + R() * .7) / n; if (r0 > 1000) { const ca = Math.cos(a * 6.283) * r, sa = Math.sin(a * 6.283) * r; if (ca > costa(sa) - 400) continue; } ani.add(0, 0, 0, 0, 1, r, a, v, s * (.05 + R() * .9)); } }
  for (const [x0, z0, x1, z1] of plano.calles) { const L = Math.hypot(x1 - x0, z1 - z0), s = R() < .5, ry = Math.atan2((x1 - x0) * (s ? 1 : -1), (z1 - z0) * (s ? 1 : -1)), fx = Math.sin(ry), fz = Math.cos(ry), n = 1 + (R() * 2.4 | 0), ox = s ? x0 : x1, oz = s ? z0 : z1; for (let k = 0; k < n; k++) cal.add(ox - fz * 1.7, 0, oz + fx * 1.7, ry, 1, L, R(), 6 + R() * 5, R()); }
  const luz = E.geo(lucesTrafico()), caja = E.geo(cajaTrafico());
  for (const [C, def, base, b] of [[rad, { RADIAL: 1 }, '.02', [0, 0, 0, 3600]], [ani, { ANILLO: 1 }, '.02', [0, 0, 0, 1600]], [cal, {}, '.32', [0, 0, 0, 2800]]]) {
    const mL = E.mat({ name: 'faros', unlit: true, blend: 'add', depthWrite: false, side: 'double', cast: false, defines: def, uniforms: { uBrillo: 1 }, glsl: GLSL + 'uniform float uBrillo;', vert: `void vert(inout vec3 P, inout vec3 N, inout vec2 uv){ vec3 cFrente; float tipo=floor(aCol.r*255.+.5); ${RUTA.replace('BASE', base)}
      if(tipo>2.5){ vec3 C=transpose(mat3(iMat))*(uCam-iMat[3].xyz)-P; float d=length(C); C/=d; vec3 a=normalize(cross(vec3(0.,1.,0.),C)), b=cross(C,a); float r=max(tipo<3.5?.30:.24,d*(tipo<3.5?.00125:.0010)); P+=(a*uv.x+b*uv.y)*r+C*.5; } }`,
      surf: `void surf(inout Surface s){ float k=floor(vCol.r*255.+.5); vec2 q=vUV; vec3 V=normalize(uCam-vWP); float f=dot(V,normalize(vN)); float dist=length(uCam-vWP); s.alpha=1.; vec3 c;
        if(k<1.5){ float m=exp(-q.x*q.x*3.)*smoothstep(0.,.12,q.y)*pow(1.-q.y,1.6); c=vec3(1.,.90,.74)*.20*m; } else if(k<2.5) c=vec3(1.,.03,.01)*.075*exp(-q.x*q.x*3.)*(1.-q.y);
        else { float m=exp(-dot(q,q)*3.6)-.027; float apa=1./(1.+pow(dist*.0016,2.)); if(k<3.5) c=vec3(1.,.92,.80)*(9.*pow(max(f,0.),2.)+.22)*max(m,0.)*apa*(vInst.w>.0?1.:1.); else c=vec3(1.,.035,.015)*(3.6*max(-f,0.)+.14)*max(m,0.)*apa; }
        s.albedo=c*uBrillo; s.emissive=vec3(0.); }` });
    const mC = E.mat({ name: 'trafico', roughness: .3, cast: false, defines: def, uniforms: { uBrillo: 1 }, glsl: GLSL + 'uniform float uBrillo;' + CHAPA.split('\n')[2], vert: `void vert(inout vec3 P, inout vec3 N, inout vec2 uv){ vec3 cFrente, n0=N; ${RUTA.replace('BASE', base)} 
      #ifdef ANILLO
      vec3 der=vec3(-cFrente.z,0.,cFrente.x); N=cFrente*n0.z-der*n0.x+vec3(0.,n0.y,0.);
      #else
      N=n0;
      #endif
      if(length((iMat*vec4(P,1.)).xyz-uCam)>1300.) P=vec3(0.,-50.,0.); }`,
      surf: `void surf(inout Surface s){ s.ao=1.; float k=vCol.r*255.; float h=fract(abs(vInst.w)*7.3+vInst.y*13.); s.albedo=k<.5?cPintura(h):vec3(.008); if(h>.955&&k<.5) s.albedo=vec3(.6); s.rough=k<.5?.3:.06; s.clear=1.; s.emissive=s.albedo*cSodio*.55*(.3+.7*max(vN.y,0.)); }` });
    const inst = C.inst, data = C.data; mats.push(mL, mC);
    g.add(E.obj({ geo: caja, mat: mC, instances: inst, inst: data, count: C.n, static: true, bounds: b }), E.obj({ geo: luz, mat: mL, instances: inst, inst: data, count: C.n, static: true, bounds: b, order: 5 }));
  }
  g.n = rad.n + ani.n + cal.n; return { g, mats };
}

// ---- la carrera: un muscle negro y un deportivo naranja, morro con morro por el centro de la ronda (Fast & Furious) ----
export function carrera(E, { a0 = 195, t0 = 1.9, v = 84 } = {}) {
  const g = E.group(), mats = [], autos = [], luz = 'cSodio*(.30+.70*max(s.normal.y,0.))*(.8+2.2*pow(.5+.5*cos(atan(vWP.z,vWP.x)*292.*.2244),3.))';
  const alaMuscle = (m, z) => { z(4); m.caja(0, .98, 1.35, .5, .16, .55, 'b'); }, alaTuning = (m, z) => { z(0); m.caja(0, 1.27, -2.02, 1.66, .045, .34, ''); for (const s of [-1, 1]) m.caja(s * .62, .97, -1.98, .05, .31, .22, 'b'); };
  for (const [tipo, x, col, extra, rayas, d, neon] of [['muscle', -1.75, [.008, .008, .01], alaMuscle, '', 0, [1, .08, .75]], ['tuneado', 1.75, [.85, .20, .008], alaTuning, 's.albedo=mix(s.albedo,vec3(.02,.10,.35),step(abs(P.y-.52-.05*sin(P.z*3.)),.045)*step(.6,abs(P.x))*step(P.z,1.1));', 1.7, [.06, .75, 1]]]) {
    const n = E.group({}), mat = matCoche(E, { luz, giro: '-uTime*60.', rayas, nombre: 'bolido', uniforms: { uLuces: 1, uPintura: col, uFija: 1 } }); mats.push(mat);
    n.add(E.obj({ geo: E.geo(coche(tipo, 1, extra)), mat, static: false }));
    const m = new Malla(), z = k => { m.col = [k, 0, 0, 255]; }; // estelas de los pilotos, llamas del nitro, faros en el asfalto
    for (const s of [-1, 1]) { z(1); m.quad([s * .7 - .11, .82, -2.3], [s * .7 + .11, .82, -2.3], [s * .7 + .05, .7, -74], [s * .7 - .05, .7, -74], [-1, 0, 1, 1]); m.quad([s * .7, .92, -2.3], [s * .7, .72, -2.3], [s * .7, .64, -74], [s * .7, .76, -74], [-1, 0, 1, 1]); z(2); m.quad([s * .45 - .13, .32, -2.45], [s * .45 + .13, .32, -2.45], [s * .45 + .03, .34, -4.1], [s * .45 - .03, .34, -4.1], [-1, 0, 1, 1]); m.quad([s * .45, .45, -2.45], [s * .45, .19, -2.45], [s * .45, .31, -4.1], [s * .45, .37, -4.1], [-1, 0, 1, 1]); }
    z(5); m.quad([-3.4, .06, -4.6], [3.4, .06, -4.6], [3.4, .06, 4.4], [-3.4, .06, 4.4], [-1, -1, 1, 1]);      // neón de los bajos
    z(3); m.quad([-1.5, .05, 2.4], [1.5, .05, 2.4], [5.2, .05, 34], [-5.2, .05, 34], [-1, 0, 1, 1]); z(4); m.quad([-2, .05, -36], [2, .05, -36], [1.2, .05, -2.4], [-1.2, .05, -2.4], [-1, 1, 1, 0]);
    const me = E.mat({ name: 'estela', unlit: true, blend: 'add', depthWrite: false, side: 'double', cast: false, uniforms: { uBrillo: 1, uNeon: neon }, glsl: GLSL + 'uniform float uBrillo;uniform vec3 uNeon;', vert: `void vert(inout vec3 P, inout vec3 N, inout vec2 uv){ float k=floor(aCol.r*255.+.5), d=length(uCam-iMat[3].xyz-uModel[3].xyz); if(k==1.) P.x=sign(P.x)*.7+uv.x*max(.1,d*.0032); if(k==4.) P.x*=max(1.,d*.004); P.x+=P.z*P.z/584.; }`, surf: `void surf(inout Surface s){ float k=floor(vCol.r*255.+.5), e=exp(-vUV.x*vUV.x*4.), v=vUV.y; s.alpha=1.; s.albedo=(k>4.5?uNeon*7.*exp(-dot(vUV,vUV)*3.2):k<1.5?mix(vec3(1.,.05,.03),uNeon,smoothstep(0.,.12,v))*13.*e*pow(1.-v,1.3):k<2.5?mix(vec3(.25,.5,1.),vec3(1.,.35,.9),v)*9.*e*(1.-v)*(.6+.4*sin(uTime*90.+v*9.)):k<3.5?vec3(1.,.93,.8)*.55*e*pow(1.-v,2.)*smoothstep(0.,.08,v):uNeon*2.6*e*pow(1.-v,1.4))*uBrillo; }` });
    n.add(E.obj({ geo: E.geo(m.datos()), mat: me, order: 6, static: false })); g.add(n); autos.push({ n, d, x });
  }
  return { g, mats, autos, update(t) {
    for (const c of autos) { const R = RONDA - c.x, s = (t - t0) * v + Math.sin(t * 1.15 + c.d) * 2.4, a = a0 * Math.PI / 180 - s / RONDA; c.n.pos[0] = Math.cos(a) * R; c.n.pos[1] = nivel(RONDA) + .02; c.n.pos[2] = Math.sin(a) * R; c.n.rot[1] = Math.atan2(Math.sin(a), -Math.cos(a)) + Math.sin(t * 1.7 + c.d * 2) * .035; c.n.dirty = true; }
  } };
}
export { matCoche };
