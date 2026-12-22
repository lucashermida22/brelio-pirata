// Banco de pruebas de Jaca: el tiempo de --t es el segundo del vuelo (0–3,2). Con --opts '{"pos":[x,y,z],"mira":[x,y,z],"fov":40}' la cámara va donde se diga
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-ana-jaca.js --fn jaca --t 0,1.6,3.2 --size 960x540 --n 4 --out /tmp/j.jpg
import { buildJaca } from '../ana/jaca.js';
export async function jaca(E, o = {}) {
  const t0 = performance.now(), M = await buildJaca(E, { q: o.q ?? 1 }), L = M.look; console.log('montaje', Math.round(performance.now() - t0), 'ms'); E.scene.add(M.root);
  E.lights = L.lights; E.points = L.points; E.halos = L.halos; E.ambient = L.ambient; E.envSpec = L.envSpec; E.envDiff = L.envDiff; Object.assign(E.fog, L.fog); E.clear = L.clear; Object.assign(E.post, L.post); E.shadowFocus = L.shadowFocus;
  const still = E.still, frame = E.frame, cam = (t) => { if (o.cabeza !== undefined) M.ciervo.set({ cabeza: o.cabeza, t }); if (o.huye !== undefined) M.ciervos.huye(o.huye); if (o.pos) { Object.assign(E.cam, { pos: o.pos }); M.update(t); } if (o.pos) Object.assign(E.cam, { pos: o.pos, target: o.mira, fov: o.fov || 40, near: .1, far: 60000, focus: 0, roll: 0 }); else Object.assign(E.cam, M.cams.vuelo(t, Math.min(1, t / 3.2))); };
  E.still = (t, n) => { cam(t); still(t, n); }; E.frame = (t) => { cam(t); frame(t); }; return { root: M.root, update: () => {} };
}
