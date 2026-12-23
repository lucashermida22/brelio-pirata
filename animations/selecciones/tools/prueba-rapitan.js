// Banco del fuerte de Rapitán, sin el partido. --t va en segundos de la escena (0 a 52)
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-rapitan.js --fn rapitan --t 4,12,20 --size 960x540 --n 4 --out /tmp/r.jpg
// --opts '{"pos":[x,y,z],"rumbo":[rumbo, altura],"fov":50}' pone la cámara a mano (rumbo de cuadrícula, en grados) · {"sin":["cerca.2","lejos"]} esconde piezas
import { buildRapitan } from '../galletas/rapitan.js';
export async function rapitan(E, o = {}) {
  const R = await buildRapitan(E, { q: o.q ?? 1, ...o }); E.scene.add(R.root); R.entra(); await R.prepara?.(); for (const k of o.sin || []) { const [g, i] = k.split('.'), n = R.fuerte[g]; (i ? n.children[+i] : n).visible = false; }
  const still = E.still, frame = E.frame, pon = (t) => { Object.assign(E.cam, R.paso(t)); if (o.pos) { const [a, h] = o.rumbo.map((v) => v * Math.PI / 180); E.cam.pos = o.pos; E.cam.target = [o.pos[0] + Math.sin(a) * Math.cos(h), o.pos[1] + Math.sin(h), o.pos[2] - Math.cos(a) * Math.cos(h)]; E.cam.fov = o.fov || 50; E.cam.focus = E.cam.aperture = 0; E.cam.roll = 0; R.mira?.(E.cam, t); if (o.foco) E.shadowFocus = o.foco; if (o.expo) E.post.exposure = o.expo; } };
  E.still = (t, n) => { pon(t); still(t, n); }; E.frame = (t) => { pon(t); frame(t); }; return { root: null, R, update() {} };
}
