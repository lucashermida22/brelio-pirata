// Banco de pruebas de la nave de la Sagrada Familia. --t va de 0 a 1 dentro del encuadre (opts.plano: silencio, puerta, color, bovedas); feria y abre, de 0 a 1
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-sagrada-dentro.js --fn nave --opts '{"plano":"silencio"}' --t 0,1 --size 960x540 --n 4 --out /tmp/n.jpg
// --opts '{"pos":[x,y,z],"mira":[x,y,z],"fov":50,"feria":1,"abre":0.4}' pone la cámara a mano
import { buildDentro } from '../sagrada/dentro.js';
export async function nave(E, o = {}) {
  const N = await buildDentro(E, { q: E.hi ? 1 : .45 }); await N.listo; const L = N.look; E.scene.add(N.root); Object.assign(E, { lights: L.lights, points: L.points, halos: L.halos, ambient: L.ambient, envSpec: L.envSpec, envDiff: L.envDiff, clear: L.clear, shadowFocus: L.shadowFocus }); E.fog = L.fog; Object.assign(E.post, L.post, o.post || {});
  const planos = o.planos || [o.plano || 'silencio'], still = E.still; let foto = false;
  E.still = (t, n) => { const p = planos[Math.min(planos.length - 1, Math.floor(t))], u = t - Math.floor(t); N.feria(o.feria || 0); N.abre(o.abre || 0); N.calma(o.calma ?? .5); N.update(o.reloj ?? t); E.post.exposure = o.post?.exposure ?? L.post.exposure; if (!foto) { foto = true; E.setEnv('studio'); E.captureEnv(N.captura, 'nave'); E.setEnv('nave'); } Object.assign(E.cam, { roll: 0, focus: 0, aperture: 0, up: [0, 1, 0] }, o.pos ? { pos: o.pos, target: o.mira, fov: o.fov || 50, near: .1, far: 400 } : N.camaras[p](u)); still(o.reloj ?? t, n); };
  return { root: N.root, update() {} };
}
