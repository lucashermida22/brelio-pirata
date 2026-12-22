// Planos de ana/camaras.js sin el partido ni el resto del especial: solo el Pirineo y el rey. --t es el segundo del reloj nuevo
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-ana-rodaje.js --fn rodaje --t 9.5 --size 960x540 --n 4 --out /tmp/r.jpg
// en vídeo: node animations/selecciones/tools/rodar.mjs --mod tools/prueba-ana-rodaje.js --fn rodaje --de 14.1 --a 24.3 --out /tmp/r
import { m4, trs, mulM } from '../engine/math.js';
import { buildPaisaje } from '../ana/paisaje.js';
import { buildJinete } from '../ana/jinete.js';
import { buildCaballo } from '../ana/caballo.js';
import { T, entrada, reyHierba } from '../ana/camaras.js';

export async function rodaje(E) {
  const [P, J, C] = await Promise.all([buildPaisaje(E, { q: 1 }), buildJinete(E), buildCaballo(E)]), root = E.group(), rey = E.group(), L = P.look; rey.add(C.root, J.root); root.add(P.root, rey); E.scene.add(root); P.siembra ||= (x, z, lx, lz, h) => P.siembraVieja?.(x, z, lx, lz, h);
  for (const k of ['lights', 'points', 'halos', 'ambient', 'envSpec', 'envDiff', 'clear', 'shadowFocus']) E[k] = L[k]; Object.assign(E.fog, L.fog); Object.assign(E.post, L.post);
  const mR = m4(), mP = m4(), CERO = [0, 0, 0], o = { pos: [0, 0, 0], yaw: 0, pitch: 0, t: 0 }; let foto = false;
  const pon = (u) => {
    if (!foto) { foto = true; rey.visible = false; P.cams.cresta(0, 0); E.setEnv('studio'); E.captureEnv(L.capture, 'ana-monte'); E.setEnv('ana-monte'); rey.visible = true; }
    reyHierba(u, P, o); trs(mR, o.pos, [0, o.yaw, 0], .94); mulM(C.root.matrix, mR, trs(mP, CERO, [-o.pitch, 0, 0], 1)); C.set({ clip: 'galope', t: o.t }); J.set({ clip: 'galope', t: o.t + C.fase * .5 }); C.monta(J, 1); C.root.dirty = J.root.dirty = true;
    P.cams.aerea(0, 0); const c = entrada(u, P), f = P.sol.focus; if (u < T.hierba + 3) { P.apunta?.(o.pos[0], o.pos[1] + 1, o.pos[2], 9); } void f; Object.assign(E.cam, c); P.update(u, 1 / 30);
  };
  const still = E.still, frame = E.frame; E.still = (t, n) => { pon(t); still(t, n); }; E.frame = (t) => { pon(t); frame(t); }; return { root, T };
}
