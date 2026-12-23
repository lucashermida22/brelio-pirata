// Quién es cada uno, antes de que echen a correr: la noticia de Jaca va de boca en boca por Aragón y a cada parada pierde palabras, hasta que solo queda «galletas».
//   const Pr = buildPresentan(E, { P, C, J, L }) → { root, limpia(), foto(), escenas: { presentan(u, v, R) → cámara } }      v: segundos desde que empieza
// El Cabezón, Loarre y el rey salen con los planos del documental (ana/camaras.js y ana/locuras.js), que van con su propio reloj: H dice en qué segundo de aquel está cada plano de este.
import { clamp, lerp, smooth, easeOut, rng, m4, trs, mulM } from '../engine/math.js';
import * as Cam from '../ana/camaras.js';
import { viajero } from './viajero.js';

const PI = Math.PI, ESC = .94, NS = 11, ALTO = .42;      // escala del caballo · sillas detrás del gnomo · lo que mide el gnomo, en metros
// [desde (v), plano, segundo del documental en que entra]
export const PLANOS = [[0, 'cabezon', 20.3], [4, 'loarre', 24.55], [7.15, 'cresta', 43.45], [8.45, 'jaime', 46.35], [10.15, 'ojos', 45.6], [11.15, 'gnomo', 0]], DURA = 13.6, OYE = [.1, .5, 0, 0, .15, 1.15];      // y a qué altura de cada plano le llega la noticia
const busca = (g, n) => { let r = null; const ve = (o) => { if (r) return; if (o.mat?.name === n) r = o; else o.children.forEach(ve); }; ve(g); return r; };

export function buildPresentan(E, { P, C, J, L }) {
  let X0 = -40, Z0 = 21; const root = E.group(), S = busca(L.monte, 'loc-silla'), en = busca(L.sala, 'loc-enano'), dyn = { static: false };
  const gnomo = E.obj({ geo: en.geo, mat: en.mat, ...dyn }), MS = new Float32Array(NS * 16), DS = new Float32Array(NS * 4), sillas = E.obj({ geo: S.geo, mat: S.mat, instances: MS, inst: DS, cull: false, bounds: [0, 0, 0, 1e5], ...dyn }), VS = viajero([sillas]); root.add(gnomo, sillas); P.root.add(root); root.visible = false;
  const R = rng(17), CORRO = Array.from({ length: NS }, (_, i) => ({ x: (i % 4 - 1.5) * 1.35 + (R() - .5) * .5 + (Math.floor(i / 4) % 2) * .6, z: -2.6 - Math.floor(i / 4) * 1.5 - R() * .5, y: PI + (R() - .5) * 1.5, r: R() * .16, tono: R() }));
  const c = { pos: [0, 0, 0], target: [0, 0, 0], fov: 35, roll: 0, focus: 0, aperture: 0, near: .1, far: 60000, up: [0, 1, 0] }, copia = (k) => { for (let i = 0; i < 3; i++) { c.pos[i] = k.pos[i]; c.target[i] = k.target[i]; } c.fov = k.fov; c.roll = k.roll || 0; c.focus = k.focus || 0; c.aperture = k.aperture || 0; c.near = k.near || .1; c.far = 60000; return c; };
  // el rey a caballo, como en ana/ana.js
  const mR = m4(), mP = m4(), v3 = [0, 0, 0], r3 = [0, 0, 0], CERO = [0, 0, 0], pose = {}, poseJ = {}, oR = { pos: [0, 0, 0], yaw: 0, pitch: 0, t: 0 }, cab = [0, 0, 0], ojos = [0, 0, 0], dato = { rey: oR.pos, cabeza: cab, ojos, yaw: 0 }, mH = new Float32Array(16);
  function cabalga(o, a, clipJ) {
    r3[0] = r3[2] = 0; r3[1] = o.yaw; trs(mR, o.pos, r3, ESC); r3[0] = -o.pitch; r3[1] = 0; mulM(C.root.matrix, mR, trs(mP, CERO, r3, 1)); pose.clip = a.clip; pose.t = a.t; pose.clip2 = a.clip2 || null; pose.t2 = a.t2 || 0; pose.blend = a.blend || 0; C.set(pose); const f = C.fase * .5;
    poseJ.clip = clipJ?.clip || a.clip; poseJ.t = clipJ ? clipJ.t : a.clip === 'galope' ? a.t + f : a.t; poseJ.clip2 = clipJ?.clip2 || pose.clip2; poseJ.t2 = clipJ?.clip2 ? clipJ.t2 : pose.t2; poseJ.blend = clipJ?.clip2 ? clipJ.blend : pose.blend; J.set(poseJ); C.monta(J, 1); C.root.dirty = J.root.dirty = true; C.root.visible = J.root.visible = true; const h = J.jointW('Head', mH); for (let i = 0; i < 3; i++) ojos[i] = (cab[i] = h[12 + i]) + (i === 1 ? .1 : 0);
  }
  const alza = (h, t0) => { const w = h - t0; return w < 0 || w > 3.2 ? { clip: 'quieto', t: h } : { clip: 'encabritado', t: w, clip2: 'quieto', t2: h, blend: Math.max(1 - smooth(0, .18, w), smooth(2.85, 3.2, w)) }; };
  const guion = (h) => h - 11.3;      // el reloj de las locuras, entre 19,2 y 46,6 del documental

  const HACE = {
    cabezon(w, h) { P.cams.aerea(0, 0); return L.paso(guion(h), copia(Cam.entrada(h, P))); },
    loarre(w, h) { return L.paso(guion(h), copia(Cam.castillo(h, P))); },
    cresta(w, h) { Cam.reyCresta(h, P, oR); cabalga(oR, { clip: oR.clip, t: oR.t }); return copia(Cam.cresta(h, P, dato)); },
    jaime(w, h) { Cam.reyCresta(h, P, oR); cabalga(oR, alza(h, oR.encabrita)); return copia(Cam.cresta(h, P, dato)); },
    // el rey se queda de piedra; al oírlo, sonríe (la misma cara con la que se quita la flecha)
    ojos(w) { const h = 45.6 + w * .5; Cam.reyCresta(h, P, oR); cabalga(oR, { clip: 'quieto', t: h }, { clip: 'quieto', t: h, clip2: 'flecha', t2: 4.2, blend: smooth(.42, .62, w) }); return copia(Cam.cresta(h, P, dato)); },
    gnomo(w) {
      const y = P.height(X0, Z0), oye = OYE[5], g = w - oye; root.visible = true; v3[0] = X0; v3[1] = y - .015; v3[2] = Z0; r3[0] = r3[2] = 0; r3[1] = .06; gnomo.pos = [...v3]; gnomo.rot = [...r3]; gnomo.scale = 1; gnomo.dirty = true;
      CORRO.forEach((s, i) => { const k = clamp((g - .10 - s.r) / .22), x = X0 + s.x, z = Z0 + s.z, a = k * k * (3 - 2 * k); v3[0] = x; v3[2] = z; v3[1] = P.height(x, z) - .02 + .22 * Math.sin(PI * k); r3[0] = -.12 * Math.sin(PI * k); r3[1] = lerp(s.y, Math.atan2(-s.x, -s.z + 1.4) * .6, a); r3[2] = 0; trs(MS.subarray(i * 16, i * 16 + 16), v3, r3, 1); DS[i * 4] = 0; DS[i * 4 + 1] = 0; DS[i * 4 + 2] = s.tono; DS[i * 4 + 3] = 0; }); sillas.setInstances(MS, NS, DS);
      P.apunta(X0, y + .4, Z0 - 2, 6, 1); P.siembra(X0, Z0 - 2, 14, 12, .30, false); const d = lerp(1.75, 1.45, w / (DURA - PLANOS[5][0])), s = c; s.pos[0] = X0 + .12; s.pos[1] = y + .27; s.pos[2] = Z0 + d; s.target[0] = X0 + .13; s.target[1] = y + .32; s.target[2] = Z0; s.fov = 27; s.roll = 0; s.focus = g > .1 ? lerp(d, d + 3.4, smooth(.1, .4, g) * (1 - smooth(.75, .95, g))) : d; s.aperture = .012; s.near = .05; P.revela(s); return s;
    },
  };
  function presentan(u, v) { L.monte.visible = true; let i = PLANOS.length - 1; while (i > 0 && v < PLANOS[i][0]) i--; const [a, id, h] = PLANOS[i]; return HACE[id](v - a, h + v - a, u); }
  function limpia() { root.visible = L.monte.visible = false; C.root.visible = J.root.visible = false; L.paso(0, c); }
  return { root, limpia, sitio(x, z) { X0 = x; Z0 = z; }, foto: VS.foto, escenas: { presentan }, ALTO };
}
