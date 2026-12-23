// Banco de pruebas del paisaje de Ana. Una foto por cámara: --t es el tiempo y el plano va en --opts
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-ana-paisaje.js --fn paisaje --opts '{"cam":"cresta"}' --t 0,2.5,5 --size 960x540 --n 4 --out /tmp/p.jpg
import { buildPaisaje } from '../ana/paisaje.js';
import { box, merge, at } from '../engine/shapes.js';
const DUR = { aerea: 5, castillo: 4, cresta: 5, galope: 7, primer: 6 };

export async function paisaje(E, o = {}) {
  const t0 = performance.now(), M = await buildPaisaje(E, { q: o.q ?? 1 }), L = M.look, S = o.S; console.log('montaje', Math.round(performance.now() - t0), 'ms'); E.scene.add(M.root);
  // maniquí: caballo de 2,6 m y jinete de 2,9 m
  const g = merge([at(box(.5, .75, 1.7), 0, 1.25, 0), at(box(.3, .75, .5), 0, 1.75, .95), at(box(.22, .3, .6), 0, 2.05, 1.25), ...[[-.17, .7], [.17, .7], [-.17, -.7], [.17, -.7]].map(([x, z]) => at(box(.13, .95, .14), x, .47, z)), at(box(.42, .72, .28), 0, 2.0, -.05), at(box(.2, .27, .22), 0, 2.65, -.05)]), h = E.obj({ geo: E.geo(g), mat: E.mat({ color: [.05, .035, .025], roughness: .5 }), static: false }), gr = E.group(); gr.add(h); if (!o.sin) M.root.add(gr);
  E.lights = L.lights; E.points = L.points; E.halos = L.halos; E.ambient = L.ambient; E.envSpec = L.envSpec; E.envDiff = L.envDiff; Object.assign(E.fog, L.fog); E.clear = L.clear; Object.assign(E.post, L.post); E.shadowFocus = L.shadowFocus; const nc = o.cam || 'aerea', c = M.cams[nc], out = { pos: [0, 0, 0], yaw: 0, pitch: 0 }; let foto = false;
  const pon = (t) => { const p = nc === 'primer' ? M.spots.primer : M.spots.cresta; if (nc === 'galope') { M.spots.galope(t, out); gr.pos = [...out.pos]; gr.rot = [0, out.yaw, 0]; h.rot = [-out.pitch, 0, 0]; } else { gr.pos = [...p.pos]; gr.rot = [0, p.yaw, 0]; if (nc === 'cresta') { h.rot = [-.6, 0, 0]; h.pos = [0, .55, 0]; } } h.dirty = gr.dirty = true; };
  const still = E.still, frame = E.frame, cam = (t) => { const r = c(t, Math.min(1, t / DUR[nc])); if (o.pos) { E.cam.pos = o.suelo ? [o.pos[0], o.pos[1] + M.height(o.pos[0], o.pos[2]), o.pos[2]] : o.pos; E.cam.target = o.suelo ? [o.mira[0], o.mira[1] + E.cam.pos[1], o.mira[2]] : o.mira; E.cam.fov = o.fov || 40; E.cam.near = .02; E.cam.far = 60000; E.cam.focus = o.foco || 0; E.cam.aperture = o.abertura || 0; if (o.siembra) M.siembra(...o.siembra); } else Object.assign(E.cam, r); };
  const env = () => { if (foto) return; foto = true; M.cams.cresta(0, 0); E.setEnv('studio'); E.captureEnv(L.capture, 'ana'); E.setEnv('ana'); };
  E.still = (t, n) => { pon(t); env(); cam(t); still(t, n); }; E.frame = (t) => { pon(t); env(); cam(t); frame(t); };
  if (o.tabla) console.log(JSON.stringify(M.spots)); return { root: M.root, update: (t, dt) => M.update(t, dt, S) };
}
