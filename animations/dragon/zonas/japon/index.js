// Zona japonesa: un pueblo de templos en la ladera, a la hora azul. Escalinata, casas con luz, pagoda, cerezos y una poza al pie.
//   import { japon } from './zonas/japon/index.js';   motor({ zona: japon() })      // o japon(base, { plano }) con otro plano
// Origen y medidas, en tools/sitio.py. Se rehace con tools/ (orden y ficheros, en LEEME.md).
import { FICHEROS } from './ficheros.js';
import { crea as creaAire } from '../../../../motor/webgpu/ambiente/index.js';
import { crea as creaParticulas, estelaBalon } from '../../../../motor/webgpu/particulas/index.js';
import { creaArboles } from '../../../../motor/webgpu/arboles/index.js';
import { dragon } from '../../motor/carga.js';
import { leePersona, creaPersona } from '../../motor/persona.js';
import { creaDragon } from '../../motor/dragon.js';
import { abre, creaPueblo, delMonte, esArbol } from './pueblo.js';
import { COMUN, DENSIDAD, AMBIENTE, LUZ_ARBOL, FONDO, CIELO } from './pueblo.wgsl.js';
import { creaPoza, salpica } from './agua.js';
import { alarga, enSitio, SITIO, ONDAS, SALPICA, sueltas, horaDeAlex, mueveAlex, sitioDeAlex, mojado, pantallaDe, mueveArena } from './arena.js';

const POZA = { x: 0, z: -515, r: 8, y: 61.68 };
// segundo en que el morro toca el agua: cuelga unos 4 m por debajo del centro del dragón
const golpeDe = ({ dragon: { pos }, fps }) => { const i = pos.findIndex(([x, y, z]) => y < POZA.y + 4 && Math.hypot(x - POZA.x, z - POZA.z) < POZA.r); return i < 0 ? null : i / fps; };
const PETALOS = [{ tipo: 'petalos', n: 9000, color: [0.34, 0.20, 0.17], color2: [0.40, 0.27, 0.23], luz: 0.4 }];

export const japon = (base, { plano, gente = [], retoca = (p) => p, cae = () => [], ondas = [], golpes = [] } = {}) => ({
  id: 'japon', base: base || import.meta.url.replace(/[^/]*$/, 'assets/'), ficheros: base ? null : FICHEROS,
  async carga({ url, baja, foto }) {
    plano = typeof plano === 'object' ? plano : await fetch(url(plano || 'plano.json')).then((r) => r.json()).then((p) => retoca(p, url));
    const [pack, dr, ...fotos] = await Promise.all([baja(url('japon.pack')).then(abre), dragon(url('../../../assets/dragon.glb'), plano, baja.cuenta), ...['japon-c', 'japon-n', 'hojas-c', 'hojas-n'].map((f) => foto(url(`${f}.webp`)))]);
    // el aire es la receta de la hora azul, con el cielo y la luz de aquí; la niebla que baja por la escalera va en DENSIDAD
    plano.ambiente ??= { de: 'hora-azul', sol: null, esol: null, exposicion: 1, cielo: 0, indirecta: [0.62, 0.92, 1.35], aire: 0.00016, niebla: 0.0022, techo: 60.6, deshace: 4 };
    plano.faroles ??= pack.J.farolillo.sitios.map(([x, y, z, e]) => [x, y - 0.85 * e, z, 5 + 6 * e, 5 * e, 2.2 * e, 0.7 * e]);
    const personas = await Promise.all(gente.map((g) => leePersona(url(g.glb), { ...g, dur: plano.dur }, baja.cuenta)));
    // no hay sol: la sombra fija tapa todo y la luz viene cocida en el volumen y en los vértices
    return { plano, dr, pack, fotos, personas, sinSol: true, solar: { X: [1, 0, 0], Y: [0, 0, 1], L: [0, 1, 0], x: [-400, 400], y: [-1000, -200], z: [-200, 400] }, esol: [0.02, 0.02, 0.03], lejos: 1100, comun: COMUN(pack.J), densidad: DENSIDAD(pack.J.termal, POZA), diafragma: plano.diafragma || [[0, 2.1], [4.6, 2.1], [6, 2.3], [7, 2.3]] };
  },
  async monta(k) {
    const { G, L0, HDR, PRO, tex, capa, pinta, una, niveles, datos: { dr } } = k, X = GPUTextureUsage;
    { const e = G.createCommandEncoder(); e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: k.tSol.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } }).end(); G.queue.submit([e.finish()]); }
    const tCie = tex(512, 256, HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { niveles: 7 }); una(CIELO, [tCie.createView({ mipLevelCount: 1 })], 64, 32); niveles(tCie, HDR, 7); k.pon('cielo', tCie);
    const golpe = golpeDe(plano), bosque = k.datos.pack.J.plantas.filter(delMonte).map(([, x, y, z, giro, e], i) => { const azar = (i * 0.618034) % 1, joven = azar > 0.72; return { especie: joven ? 'abeto-joven' : 'abeto', cual: i % 3, p: [x, y - 0.5, z], alto: (joven ? 6 + 9 * (azar - 0.72) : 11 + 9 * azar) * e, giro, azar }; });
    const jardin = k.datos.pack.J.plantas.filter((p) => esArbol(p) && !delMonte(p)).map(([m, x, y, z, giro, e], i) => { const azar = (i * 0.618034) % 1, cerezo = m.startsWith('cerezo'); return { especie: cerezo ? 'cerezo' : 'pino-negro', cual: i % 3, p: [x, y - 0.15, z], alto: (cerezo ? 6.6 : 5.4) * e, giro, azar }; });
    const [pueblo, poza, termal, abetos, cerezos, aire, criatura, pFon] = await Promise.all([creaPueblo(k), creaPoza(k, POZA, [...(golpe === null ? [] : [[POZA.x, POZA.z, golpe, 1]]), ...ondas]), creaPoza(k, k.datos.pack.J.termal), creaArboles(k, { especies: ['abeto', 'abeto-joven'], sitios: bosque, luz: LUZ_ARBOL, sombra: false }), creaArboles(k, { especies: ['cerezo', 'pino-negro'], sitios: jardin, luz: LUZ_ARBOL, cerca: k.ajustes.cerca ?? 24, sombra: false }), creaAire(k, { estela: (t) => k.enT(plano.dragon.pos, t), suelo: 61 }), creaDragon(k, dr, { ambiente: AMBIENTE, ojos: [0.6, 0.54, 0.42] }), pinta(FONDO, capa(L0), { n: 'cielo del pueblo', pro: 'mira' })]);
    const particulas = await creaParticulas({ ...k, dr }, { lista: k.ajustes.sinPetalos ? [] : [...PETALOS, ...(golpe === null ? [] : salpica(POZA, golpe)), ...golpes.flatMap((x) => salpica({ ...POZA, x: -1.2 }, x, 0.35)), ...estelaBalon(plano), ...cae(plano)] });
    const LU = k.datos.pack.J.luces, vivos = await Promise.all(k.datos.personas.map((p, i) => creaPersona(k, p, { ambiente: AMBIENTE, luces: { color: [3.4, 1.6, 0.54], sitios: LU }, pantalla: gente[i].pantalla })));
    return [criatura, ...vivos, pueblo, abetos, cerezos, poza, termal, aire, particulas, { opaco(q) { q.setPipeline(pFon); q.draw(3); }, fuera: () => tCie.destroy() }];
  },
});

// Alex en la poza termal, trabajando, mientras el dragón cruza por detrás: segundos 0 a 5. Detrás, su escena en «La llamada de la Arenita», en la poza grande: arena.js
const ALEX = [16.95, 61.62, -481.7], GIRO = 0.12, deAlex = enSitio({ pos: ALEX, giro: GIRO });
export const pozaDeAlex = (base) => japon(base, { plano: 'plano-poza.json', retoca: async (p, url) => alarga(p, await fetch(url('plano.json')).then((r) => r.json())), cae: sueltas, ondas: ONDAS, golpes: [SALPICA], gente: [
  { glb: '../../../../convocados/personajes/glb/alex-poza.glb', pos: ALEX, giro: GIRO, sitio: sitioDeAlex, hora: horaDeAlex, mueve: mueveAlex, mojado, pantalla: (t) => (t < 5.5 ? { p: deAlex([0.285, 0.15, 0.62]), n: [-Math.sin(GIRO), 0.25, -Math.cos(GIRO)], color: [0.10, 0.13, 0.17] } : pantallaDe(t)) },
  { glb: 'arena.glb', pos: [0, 0, 0], cerca: SITIO.pos, mueve: mueveArena },
] });
export { segundoDeLlegada, segundoDeAlex } from './arena.js';
