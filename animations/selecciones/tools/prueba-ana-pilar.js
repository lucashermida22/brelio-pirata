// Banco de pruebas del Pilar de Ana. --opts '{"pos":[x,y,z],"mira":[x,y,z],"fov":30}' pone la cámara a mano
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-ana-pilar.js --fn pilar --t 0,1,2.1 --size 960x540 --n 3 --out /tmp/p.jpg
import { buildPilar } from '../ana/pilar.js';
export async function pilar(E, o = {}) {
  const M = await buildPilar(E), L = M.look; E.scene.add(M.root); E.lights = L.lights; E.points = L.points; E.halos = L.halos; E.ambient = L.ambient; E.envSpec = L.envSpec; E.envDiff = L.envDiff; Object.assign(E.fog, L.fog); E.clear = L.clear; Object.assign(E.post, L.post); E.shadowFocus = L.shadowFocus;
  let foto = false; const still = E.still, frame = E.frame, pon = (t) => { Object.assign(E.cam, M.cams.rio(t, Math.min(1, t / 2.1))); if (!foto) { foto = true; E.setEnv('studio'); E.captureEnv(L.capture, 'pilar'); E.setEnv('pilar'); } if (o.pos) { E.cam.pos = o.pos; E.cam.target = o.mira; E.cam.fov = o.fov || 40; } };
  E.still = (t, n) => { pon(t); still(t, n); }; E.frame = (t) => { pon(t); frame(t); }; return { root: M.root, update() {} };
}
