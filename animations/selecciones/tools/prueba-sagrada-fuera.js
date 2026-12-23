// Banco de pruebas de la Sagrada Familia por fuera. La cámara la pone shot.mjs; opts: hueco, enciende, crac, puerta, luz (0–1), alto (m que ha subido), foco [x,y,z,r]
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-sagrada-fuera.js --fn fuera --cam "150,30,120>0,60,0@50" --t 1 --size 960x540 --n 3 --out /tmp/s.jpg
import { buildFuera } from '../sagrada/fuera.js';
export async function fuera(E, o = {}) {
  const M = await buildFuera(E), L = M.look; Object.assign(E, { lights: L.lights, points: L.points, halos: L.halos, ambient: L.ambient, envSpec: L.envSpec, envDiff: L.envDiff, clear: L.clear, shadowFocus: L.shadowFocus }); Object.assign(E.fog, L.fog); Object.assign(E.post, L.post); E.cam.far = 60000;
  E.envSetup = () => { M.update(0, 0); E.setEnv('studio'); E.captureEnv(L.capture, 'sagrada'); E.setEnv('sagrada'); for (const k of ['hueco', 'enciende', 'crac', 'puerta', 'luz']) if (o[k] !== undefined) M[k](o[k]); if (o.foco) M.apunta(...o.foco); M.entera.pos[1] = o.alto || 0; M.entera.dirty = true; if (o.noche) M.zona.visible = false; };
  return M;
}
