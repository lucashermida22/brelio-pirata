// Puntos de luz de las farolas de toda la ciudad (un cartelito aditivo cada una) y postes de verdad en las avenidas cercanas
import { Malla, Copias } from './malla.js';
import { GLSL, AVENIDAS, RONDA, RONDA2, PASO, nivel, costa, falda } from './plano.js';

const MANZANA = { ensanche: [49, 49, 3.6, 15], moderno: [47, 38, 3.6, 0], viejo: [32, 25, 1.6, 0] };
export function farolas(E, plano) {
  const C = [], add = (x, y, z, k) => C.push(x, y, z, k), L = new Copias();
  for (const t in MANZANA) { const [bx, bz, ac, ch] = MANZANA[t]; for (const q of plano[t]) { const c = Math.cos(q.g), s = Math.sin(q.g), y = nivel(q.r) + 6.6, k = q.luz > .45 ? 1 : 0, salto = q.r > 2300 ? 48 : 24;
    for (const [hx, hz, ej] of [[bx, bz, 0], [bz, bx, 1]]) for (const lado of [-1, 1]) for (let a = -Math.floor((hz - ch) / salto) * salto; a <= hz - ch; a += salto) { const l = lado * (hx + ac), u = ej ? a : l, w = ej ? l : a; add(q.x + c * u + s * w, y, q.z - s * u + c * w, k); } } }
  for (const [i, a] of AVENIDAS.entries()) for (let k = 11; k * 28 < 3300; k++) { const r = k * 28, x = a.x * r, z = a.z * r; if (x > costa(z) - 60 || r > falda(Math.atan2(z, x))) break; const ac = a.w / 2 - 4.5; for (const l of [-ac, 0, ac]) { const X = x + a.z * l, Z = z - a.x * l; add(X, nivel(r) + 9, Z, .3); if (r < (i < 2 ? 900 : 600)) L.add(X, nivel(r), Z, Math.atan2(a.z, -a.x) + (l > 0 ? Math.PI : 0), 1, l ? 0 : 1); } }
  for (const [R, w] of [[RONDA, 26], [RONDA2, 32]]) { const n = Math.floor(Math.PI * R / 28); for (let k = -n; k <= n; k++) { const a = k * 28 / R; for (const l of [-(w / 2 - 4.5), w / 2 - 4.5]) { const r = R + l, x = Math.cos(a) * r, z = Math.sin(a) * r; if (x > costa(z) - 60) continue; add(x, nivel(R) + 9, z, .3); if (R < 1000) L.add(x, nivel(R), z, Math.atan2(-Math.cos(a), -Math.sin(a)) + (l < 0 ? Math.PI : 0), 1); } } }
  for (let k = -70; k < 90; k++) { const z = k * 22 + 11, x = costa(z) - 9; add(x, nivel(Math.hypot(x, z)) + 7.4, z, 1); }
  const n = C.length / 4, m = new Float32Array(n * 16), d = new Float32Array(C); for (let i = 0; i < n; i++) { const o = i * 16; m[o] = m[o + 5] = m[o + 10] = m[o + 15] = 1; m[o + 12] = C[i * 4]; m[o + 13] = C[i * 4 + 1]; m[o + 14] = C[i * 4 + 2]; d[i * 4 + 0] = C[i * 4 + 3]; }
  const q = new Malla(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) q.v(0, 0, 0, 0, 0, 1, a, b); q.i.push(0, 1, 2, 0, 2, 3);
  const punto = E.mat({ name: 'farolas', unlit: true, blend: 'add', depthWrite: false, side: 'double', cast: false, uniforms: { uBrillo: 1 }, glsl: GLSL + 'uniform float uBrillo;', vert: `void vert(inout vec3 P, inout vec3 N, inout vec2 uv){ vec3 C=uCam-iMat[3].xyz; float d=length(C); C/=d; vec3 a=normalize(cross(vec3(0.,1.,0.),C)), b=cross(C,a); P=(a*uv.x+b*uv.y)*max(.55,d*.00135)+C*.6; }`,
    surf: `void surf(inout Surface s){ float r=dot(vUV,vUV), d=length(vWP-uCam); s.alpha=1.; s.albedo=mix(cSodio*1.15,cLed,vInst.x)*max(exp(-r*4.2)-.015,0.)*5.5/(1.+pow(d*.0011,2.))*uBrillo; }` });
  const g = E.group(); g.add(E.obj({ geo: E.geo(q.datos()), mat: punto, instances: m, inst: d, count: n, static: true, bounds: [0, 0, 0, 4600], order: 4 }));
  // poste con báculo
  const p = new Malla(); p.barra([0, 0, 0], [0, 9, 0], .11, 5, 0, .06).barra([0, 8.9, 0], [0, 9.3, 2], .045, 3).caja(0, 9.2, 2.1, .3, .09, .8, 't');
  const poste = E.mat({ name: 'postes', color: [.10, .105, .11], roughness: .45, metalness: .6, cast: false, surf: `void surf(inout Surface s){ s.ao=1.; s.albedo=vec3(.09,.095,.10); s.emissive=vec3(.9,.5,.2)*.018*smoothstep(9.,0.,vWP.y); }` });
  const post = E.obj({ geo: E.geo(p.datos()), mat: poste, instances: L.inst, inst: L.data, count: L.n, static: true, bounds: L.esfera(12, 4) }); g.add(post);
  return { g, mats: [punto], n };
}
