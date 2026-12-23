// Banco de pruebas del dominio de Álvaro sin gente. --t es el segundo de la rave (ver sagrada/rave-tiempos.js)
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-sagrada-dominio.js --fn dominio --t 9,12.4,24 --size 960x540 --n 4 --out /tmp/d.jpg    --opts '{"pos":[0,2,38],"mira":[0,7,12],"fov":56}'
import { buildDentro } from '../sagrada/dentro.js';
import { buildDominio } from '../sagrada/rave-escenario.js';
export async function dominio(E, o = {}) {
  const q = E.hi ? 1 : .45, N = await buildDentro(E, { q }), D = await buildDominio(E, { q, nave: N }), L = D.look, still = E.still; let foto = false; E.scene.add(D.root); Object.assign(E, { lights: L.lights, points: L.points, halos: L.halos, ambient: L.ambient, envSpec: L.envSpec, envDiff: L.envDiff, clear: L.clear, shadowFocus: L.shadowFocus, fog: L.fog });
  E.still = (t, n) => { if (!foto) { foto = true; D.pon(14); E.setEnv('studio'); E.captureEnv(D.captura, 'dominio'); E.setEnv('dominio'); } D.pon(t, { mando: o.mando || 0 }); Object.assign(E.post, L.post, o.post || {}); Object.assign(E.cam, { pos: o.pos || [0, 2.1, 38], target: o.mira || [0, 7.2, 12], fov: o.fov || 58, near: .1, far: 400, roll: 0, focus: 0, aperture: 0 }); const t1 = performance.now(); still(t, n); console.log(`[dominio] ${t} s: ${Math.round((performance.now() - t1) / n)} ms por muestra`); };
  return { root: null, update() {} };
}
