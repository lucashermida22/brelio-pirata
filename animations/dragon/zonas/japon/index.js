// Zona japonesa: un pueblo de templos en la ladera, a la hora azul. Escalinata, casas con luz, pagoda, cerezos y una poza al pie.
//   import { japon } from './zonas/japon/index.js';   motor({ zona: japon() })      // o japon(base, { plano }) con otro plano
// Origen y medidas, en tools/sitio.py. Se rehace con tools/ (orden y ficheros, en LEEME.md).
import { crea as creaAire } from '../../../../motor/webgpu/ambiente/index.js';
import { dragon } from '../../motor/carga.js';
import { creaDragon } from '../../motor/dragon.js';
import { abre, creaPueblo } from './pueblo.js';
import { COMUN, DENSIDAD, AMBIENTE, FONDO, CIELO } from './pueblo.wgsl.js';
import { creaPoza, salpica } from './agua.js';

const POZA = { x: 0, z: -515, r: 8, y: 61.68 };
const PETALOS = [{ tipo: 'petalos', n: 9000, color: [0.34, 0.20, 0.17], color2: [0.40, 0.27, 0.23], luz: 0.4 }];

export const japon = (base = new URL('./assets/', import.meta.url).href, { plano } = {}) => ({
  id: 'japon', base,
  async carga({ url, baja, foto }) {
    plano ??= await fetch(url('plano.json')).then((r) => r.json());
    const [pack, dr, ...fotos] = await Promise.all([baja(url('japon.pack')).then(abre), dragon(url('../../../assets/dragon.glb'), plano, baja.cuenta), ...['japon-c', 'japon-n', 'hojas-c', 'hojas-n'].map((f) => foto(url(`${f}.webp`)))]);
    // el aire es la receta de la hora azul, con el cielo y la luz de aquí; la niebla que baja por la escalera va en DENSIDAD
    plano.ambiente ??= { de: 'hora-azul', sol: null, esol: null, exposicion: 1, cielo: 0, indirecta: [0.62, 0.92, 1.35], aire: 0.00022, niebla: 0.005, techo: 60.6, deshace: 4 };
    plano.faroles ??= pack.J.farolillo.sitios.map(([x, y, z, e]) => [x, y - 0.85 * e, z, 7 + 8 * e, 9 * e, 4 * e, 1.25 * e]);
    // no hay sol: la sombra fija tapa todo y la luz viene cocida en el volumen y en los vértices
    return { plano, dr, pack, fotos, solar: { X: [1, 0, 0], Y: [0, 0, 1], L: [0, 1, 0], x: [-400, 400], y: [-1000, -200], z: [-200, 400] }, esol: [0.02, 0.02, 0.03], lejos: 1100, comun: COMUN(pack.J), densidad: DENSIDAD(pack.J.termal), diafragma: [[0, 2.1], [4.6, 2.1], [6, 2.3], [7, 2.3]] };
  },
  async monta(k) {
    const { G, L0, HDR, PRO, tex, capa, pinta, una, niveles, datos: { dr } } = k, X = GPUTextureUsage;
    { const e = G.createCommandEncoder(); e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: k.tSol.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } }).end(); G.queue.submit([e.finish()]); }
    const tCie = tex(512, 256, HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { niveles: 7 }); una(CIELO, [tCie.createView({ mipLevelCount: 1 })], 64, 32); niveles(tCie, HDR, 7); k.pon('cielo', tCie);
    const [pueblo, poza, termal, aire, criatura, pFon] = await Promise.all([creaPueblo(k), creaPoza(k, POZA, plano.corte?.desde), creaPoza(k, k.datos.pack.J.termal), creaAire(k, { estela: (t) => k.enT(plano.dragon.pos, t), suelo: 61 }), creaDragon(k, dr, { ambiente: AMBIENTE }), pinta(FONDO, capa(L0), { n: 'cielo del pueblo', pro: 'mira' })]);
    const particulas = await import('../../motor/particulas.js').then((m) => { m.mezcla(k.ajustes.sinPetalos ? [] : [...PETALOS, ...(plano.corte ? salpica(POZA, plano.corte.desde) : []), ...m.estelaBalon(plano)], { base: [0.7, -0.05, 0.4], turbulencia: 0.8 }); return m.crea({ ...k, dr, va: {} }); });
    return [criatura, pueblo, poza, termal, aire, particulas, { opaco(q) { q.setPipeline(pFon); q.draw(3); }, fuera: () => tCie.destroy() }];
  },
});
