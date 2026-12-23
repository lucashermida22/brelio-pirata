// Zona japonesa: un pueblo de templos en la ladera, a la hora azul. Escalinata, casas con luz, pagoda, cerezos y una poza al pie.
//   import { japon } from './zonas/japon/index.js';   motor({ zona: japon() })
// Origen y medidas, en tools/sitio.py. Se rehace con tools/ (orden y ficheros, en LEEME.md).
import { dragon } from '../../motor/carga.js';
import { creaDragon } from '../../motor/dragon.js';
import { abre, creaPueblo } from './pueblo.js';
import { COMUN, DENSIDAD, AMBIENTE, FONDO, CIELO } from './pueblo.wgsl.js';
import { plano as provisional } from './plano.js';

const PETALOS = [{ tipo: 'petalos', n: 15000, color: [0.20, 0.155, 0.17], color2: [0.26, 0.21, 0.21], luz: 0.4 }];

export const japon = (base = new URL('./assets/', import.meta.url).href, { plano = provisional() } = {}) => ({
  id: 'japon', base,
  async carga({ url, baja, foto }) {
    const [pack, dr, ...fotos] = await Promise.all([baja(url('japon.pack')).then(abre), dragon(url('../../../assets/dragon.glb'), plano, baja.cuenta), ...['japon-c', 'japon-n', 'hojas-c', 'hojas-n'].map((f) => foto(url(`${f}.webp`)))]);
    // no hay sol: la sombra fija tapa todo y la luz viene cocida en el volumen y en los vértices
    return { plano, dr, pack, fotos, solar: { X: [1, 0, 0], Y: [0, 0, 1], L: [0, 1, 0], x: [-400, 400], y: [-1000, -200], z: [-200, 400] }, esol: [0.02, 0.02, 0.03], lejos: 1100, comun: COMUN(pack.J), densidad: DENSIDAD, diafragma: [[0, 1.5], [4.6, 1.5], [6, 1.7], [7, 1.7]] };
  },
  async monta(k) {
    const { G, L0, HDR, PRO, tex, capa, pinta, una, niveles, datos: { dr } } = k, X = GPUTextureUsage;
    { const e = G.createCommandEncoder(); e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: k.tSol.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } }).end(); G.queue.submit([e.finish()]); }
    const tCie = tex(512, 256, HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { niveles: 7 }); una(CIELO, [tCie.createView({ mipLevelCount: 1 })], 64, 32); niveles(tCie, HDR, 7); k.pon('cielo', tCie);
    const [pueblo, criatura, pFon] = await Promise.all([creaPueblo(k), creaDragon(k, dr, { ambiente: AMBIENTE }), pinta(FONDO, capa(L0), { n: 'cielo del pueblo', pro: 'mira' })]);
    const particulas = await import('../../motor/particulas.js').then((m) => { m.mezcla(k.ajustes.sinPetalos ? [] : [...PETALOS, ...m.estelaBalon(plano)], { base: [0.7, -0.05, 0.4], turbulencia: 0.8 }); return m.crea({ ...k, dr, va: {} }); });
    return [criatura, pueblo, particulas, { opaco(q) { q.setPipeline(pFon); q.draw(3); }, fuera: () => tCie.destroy() }];
  },
});
