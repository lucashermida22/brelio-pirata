// Zona: el dragón solo, sobre las nubes. Sin terreno ni foto de cielo: todo lo pone la pieza de aire. Sirve también de ejemplo mínimo de zona.
import { v } from '../../../../motor/webgpu/mates.js';
import { crea as creaAire, creaFondo } from '../../../../motor/webgpu/ambiente/index.js';
import { receta } from '../../../../motor/webgpu/ambiente/recetas.js';
import { dragon } from '../../motor/carga.js';
import { creaDragon } from '../../motor/dragon.js';
import { vuelo, amanecer } from './vuelo.js';

export const nubes = (base, aire = 'mar-de-nubes', plan = null) => ({
  id: 'nubes', base,
  async carga({ url, baja }) {
    const plano = typeof aire === 'string' && aire.startsWith('plano-') ? amanecer(aire) : vuelo(aire, 16, 30, plan), a = plano.ambiente, r = receta(Array.isArray(a) ? a[0][1] : a), L = v.norma(r.sol), X = v.norma(v.cruz([0, 1, 0], L));
    return { plano, dr: await dragon(url('dragon.glb'), plano, baja.cuenta), solar: { X, Y: v.cruz(L, X), L, x: [-1, 1], y: [-1, 1], z: [-1, 1] }, esol: r.esol };
  },
  async monta(k) {
    if (k.ajustes.nubeFoto) for (const p of k.datos.dr.partes) if (p.ala) { p.color = p.color.map((x, i) => x * [0.36, 0.6, 0.85, 1][i]); p.opaca = 0.68; }      // a contraluz, membrana de cuero y no de farolillo
    const [bicho, aire, fondo] = await Promise.all([creaDragon(k, k.datos.dr), creaAire(k, { estela: (t) => { const p = [...k.enT(k.plano.dragon.pos, t)]; p[1] -= k.plano.hunde || 0; return p; }, suelo: -140, disco: true }), creaFondo(k, { disco: true })]);
    return [bicho, aire, fondo];
  },
});
