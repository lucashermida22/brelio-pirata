// Banco de pruebas de Jaca: el tiempo de --t es el segundo del vuelo (0–3,2). Con --opts '{"pos":[x,y,z],"mira":[x,y,z],"fov":40}' la cámara va donde se diga
// Con --opts '{"entrada":1}' hace la entrada entera: 0–5,2 el ciervo, 5,2–9,4 la subida y desde 9,4 la manada que huye. En tiempo real: tools/jaca.html
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-ana-jaca.js --fn jaca --t 0,1.6,3.2 --size 960x540 --n 4 --out /tmp/j.jpg
import { buildJaca } from '../ana/jaca.js';
export const DURA = 13;      // segundos de la entrada
export async function jaca(E, o = {}) {
  const t0 = performance.now(), M = await buildJaca(E, { q: o.q ?? 1 }), L = M.look; console.log('montaje', Math.round(performance.now() - t0), 'ms'); E.scene.add(M.root);
  E.lights = L.lights; E.points = L.points; E.halos = L.halos; E.ambient = L.ambient; E.envSpec = L.envSpec; E.envDiff = L.envDiff; Object.assign(E.fog, L.fog); E.clear = L.clear; Object.assign(E.post, L.post); E.shadowFocus = L.shadowFocus;
  let plano = -1; const still = E.still, frame = E.frame, S = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); }, mez = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), LENTE = [-155.8, -1.85, -205],
    entrada = (t) => { const pl = t < 5.2 ? 0 : t < 9.4 ? 1 : 2; if (pl !== plano) { if (pl !== 1) E.cut(); plano = pl; } const s = S(3, 3.9, t), z = S(4.1, 5.3, t); M.ciervos.huye(t - 9.6); M.ciervo.set({ cabeza: s * (1 - S(8, 9, t)), t }); if (t >= 5.2 && t < 9.4) return Object.assign(E.cam, M.cams.vuelo(t, (t - 5.2) / 4.2));
      Object.assign(E.cam, { pos: LENTE }); M.update(t); Object.assign(E.cam, t < 5.2 ? { pos: LENTE, target: mez(mez([-153, -1.80, -205.25], [-153.2, -.72, -205.2], s), [-150, -1.2, -204.2], z), fov: 15 + 21 * z, near: .1, far: 60000, focus: 0, roll: 0 } : { pos: LENTE, target: [-147, -1.2, -203.2], fov: 42, near: .1, far: 60000, focus: 0, roll: 0 }); },
    cam = (t) => { if (o.entrada) return entrada(t); if (o.cabeza !== undefined) M.ciervo.set({ cabeza: o.cabeza, t }); if (o.huye !== undefined) M.ciervos.huye(o.huye); if (o.pos) { Object.assign(E.cam, { pos: o.pos }); M.update(t); } if (o.pos) Object.assign(E.cam, { pos: o.pos, target: o.mira, fov: o.fov || 40, near: .1, far: 60000, focus: 0, roll: 0 }); else Object.assign(E.cam, M.cams.vuelo(t, Math.min(1, t / 3.2))); };
  E.still = (t, n) => { cam(t); still(t, n); }; E.frame = (t) => { cam(t); frame(t); }; return { root: M.root, update: () => {} };
}
