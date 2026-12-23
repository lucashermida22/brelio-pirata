// El dragón sentado al fondo, esperando. Provisional: la actuación la trae amigos/.
import { dragon as abre } from '../../dragon/motor/carga.js';
import { creaDragon } from '../../dragon/motor/dragon.js';
import { DRAGON } from './sitios.js';
import { AMBIENTE } from './arena.wgsl.js';
import url from '../../dragon/assets/dragon.glb?url';

export async function dragonSentado(k, { dur = 9, pos = DRAGON.pos, giro = DRAGON.giro, talla = DRAGON.talla } = {}) {
  const n = Math.ceil(dur * 30) + 2, plano = { fps: 30, clip: 'sentado', dragon: { pos: Array(n).fill(pos), quat: Array(n).fill([0, Math.sin(giro / 2), 0, Math.cos(giro / 2)]) } }, d = await abre(url, plano, k.baja.cuenta);
  // el clip tiene el origen en el cuerpo: se sube hasta que lo más bajo toca la arena
  let bajo = 9; for (let i = 0; i < d.nv; i += 7) bajo = Math.min(bajo, d.pose(i, 0)[1]); for (let i = 0; i < d.H.length; i++) { const r = (i >> 2) % 3, c = i & 3; d.H[i] = d.H[i] * talla + (c === 3 ? pos[r] * (1 - talla) + (r === 1 ? 0.05 - (bajo - pos[1]) * talla : 0) : 0); }      // y se agranda desde su sitio
  return creaDragon({ ...k, plano: { ...k.plano, ...plano } }, d, { ambiente: AMBIENTE });
}
