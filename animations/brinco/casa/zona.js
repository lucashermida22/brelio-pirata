// Zona: la llegada en cubos y la casa de Ana y Joan. La carretera de lana sale del túnel, el mundo se monta bloque a bloque por delante y acaba en la puerta.
//   import { zona } from './casa/zona.js';   crea({ zona: zona(juego, base) })      Pruebas: ver.html
// No descarga nada: el terreno, los dibujos y la casa salen de números de esta carpeta. Los bloques de la casa son los de su servidor; los dibujos, nuestros.
import { v } from '../../../motor/webgpu/mates.js';
import { PINTADO } from '../../../motor/webgpu/comun.wgsl.js';
import { HORA as h, COMUN, DENSIDAD, AMBIENTE, PANORAMA, FONDO } from './cubos.wgsl.js';
import { creaMundo, levanta, mapaDeNubes } from './mundo.js';
import { creaVivos } from './vivos.js';
import { creaCubea } from './cubea.js';
import { BOCA } from './camino.js';
import { forma } from './forma.js';
import { HEBRAS } from './hebras.js';

export const zona = (juego, base = './') => ({
  id: 'casa', base, ficheros: {},
  async carga() {
    const mundo = await levanta(), L = v.norma(h.sol), X = v.norma(v.cruz([0, 1, 0], L)), Y = v.cruz(L, X), c = [0, 2, -22], en = [X, Y].map((e) => v.punto(e, c)), R = 112;
    const plano = { fps: 1 / 3600, dur: 3600, camara: { pos: [0, 1].map(() => [-14, 9, -30]), target: [0, 1].map(() => [0, 6, 0]), fov: [55, 55] } };
    return { plano, mundo, solar: { X, Y, L, x: [en[0] - R, en[0] + R], y: [en[1] - R, en[1] + R], z: [v.punto(L, c) - 190, v.punto(L, c) + 190] }, esol: h.luz, lejos: 1300, comun: COMUN(h, 1280, BOCA, HEBRAS, mundo.capas.punto), densidad: DENSIDAD(h), diafragma: [[0, h.exposicion], [1, h.exposicion]] };
  },
  async monta(k) {
    const { L0, HDR, tex, capa, pinta, una, niveles, datos: { mundo } } = k, X = GPUTextureUsage; k.pintado = PINTADO; k.ambiente = AMBIENTE;
    const tCie = tex(512, 256, HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { niveles: 7 }); una(PANORAMA(h), [tCie.createView({ mipLevelCount: 1 })], 64, 32); niveles(tCie, HDR, 7); k.pon('cielo', tCie); k.pon(14, mapaDeNubes(k));
    const [suelo, pFon] = await Promise.all([creaMundo(k, mundo, h.sol), pinta(FONDO, capa(L0), { n: 'cielo de la casa', pro: 'mira' })]);
    mundo.caras = mundo.vuelan = null;
    const [vivos, brinco] = await Promise.all([creaVivos(k, juego, suelo, mundo.capas), juego.brinco?.(k)]), cubitos = brinco?.malla && await creaCubea(k, juego, suelo, mundo.capas, brinco);
    // cuánto se ha vuelto de cubos sale de por dónde va
    const [c0, c1] = forma.cubos, cubos = { prepara() { juego.ve.cubos = Math.min(1, Math.max(0, (juego.ve.pos[2] - c0) / (c1 - c0))); } };
    return [cubos, brinco, cubitos, vivos, suelo, { opaco(q) { q.setPipeline(pFon); q.draw(3); } }];
  },
});
