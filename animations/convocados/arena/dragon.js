// El dragón sentado, con las cuatro garras en la arena. dragonSentado sirve para ver el escenario solo; apoya, para quien ponga la actuación.
import { dragon as abre } from '../../dragon/motor/carga.js';
import { creaDragon } from '../../dragon/motor/dragon.js';
import { DRAGON } from './sitios.js';
import { AMBIENTE } from './arena.wgsl.js';
import url from '../../dragon/assets/dragon.glb?url';

const GARRAS = ['pataTpI', 'pataTpD', 'pataBpI', 'pataBpD'];
/** Agranda el dragón leído desde su sitio y lo baja o sube hasta que pisa. Devuelve dónde tiene cada garra en el fotograma f, para las pisadas de la zona. */
export function apoya(d, pos, talla = 1, f = 0) {
  const U = new Uint32Array(d.vb), de = GARRAS.map((n) => d.nombres.indexOf(n)), pies = de.map(() => []);
  for (let i = 0; i < d.nv; i++) { const j = U[i * 16 + 12] & 65535, k = de.indexOf(j); if (k >= 0) pies[k].push(d.pose(i, f)); }
  const suelos = pies.map((l) => l.map((p) => p[1]).sort((a, b) => a - b)[Math.floor(l.length * 0.03)]), bajo = suelos.reduce((a, b) => a + b) / 4;
  for (let i = 0; i < d.H.length; i++) { const r = (i >> 2) % 3, c = i & 3; d.H[i] = d.H[i] * talla + (c === 3 ? pos[r] * (1 - talla) + (r === 1 ? -0.06 * talla - (bajo - pos[1]) * talla : 0) : 0); }
  return { suelos, huellas: pies.map((l) => { const m = [0, 2].map((c) => l.reduce((a, p) => a + p[c], 0) / l.length); return [pos[0] + (m[0] - pos[0]) * talla, pos[2] + (m[1] - pos[2]) * talla, 0.62 * talla, 1]; }) };
}
export async function dragonSentado(k, { dur = 9, pos = DRAGON.pos, giro = DRAGON.giro, talla = DRAGON.talla } = {}) {
  const n = Math.ceil(dur * 30) + 2, plano = { fps: 30, clip: 'sentado', dragon: { pos: Array(n).fill(pos), quat: Array(n).fill([0, Math.sin(giro / 2), 0, Math.cos(giro / 2)]) } }, d = await abre(url, plano, k.baja.cuenta), p = apoya(d, pos, talla);
  return Object.assign(await creaDragon({ ...k, plano: { ...k.plano, ...plano } }, d, { ambiente: AMBIENTE }), { apoyo: p });
}
