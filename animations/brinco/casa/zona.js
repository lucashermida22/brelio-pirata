// Los tres tramos de cubos: la torre de Pol, el pasillo del Nether y la vuelta a casa. creaZona hace cualquiera de los tres; zona es el último, la casa de Ana y Joan.
//   import { zona } from './casa/zona.js';   crea({ zona: zona(juego, base) })      Pruebas: ver.html?tramo=torre|nether|casa
// Si está en esta máquina el relieve de su servidor (relieve.js), el terreno es el de verdad; si no, una fórmula.
// No descarga nada: el terreno, los dibujos y las construcciones salen de números de estas carpetas. Los bloques son los de su servidor; los dibujos, nuestros.
import { v } from '../../../motor/webgpu/mates.js';
import { PINTADO } from '../../../motor/webgpu/comun.wgsl.js';
import { HORAS, COMUN, DENSIDAD, AMBIENTE, PANORAMA, FONDO } from './cubos.wgsl.js';
import { creaMundo, levanta, mapaDeNubes } from './mundo.js';
import { creaVivos } from './vivos.js';
import { creaCubea } from './cubea.js';
import { forma } from './forma.js';
import { ARCO_EN } from './sitio.js';
import { HEBRAS } from './hebras.js';

/** hora: nombre de HORAS; obrero: () => Worker; sol: { c, R, H } caja de la sombra fija; puesto: en qué segundo queda cada bloque (WGSL); ola: [primera, última]; cubos: metros en los que Brinco se vuelve de cubos */
export const creaZona = ({ id, forma, obrero, hora, sol: caja, puesto = 'return -99.;', ola = [0, 0], boca = [0, 0, 0], cubos, adornos }) => (juego, base = './') => {
  const h = HORAS[hora];
  return {
    id, base, ficheros: {},
    async carga() {
      const mundo = await levanta(obrero()), L = v.norma(h.sol), X = v.norma(v.cruz([0, 1, 0], L)), Y = v.cruz(L, X), { c, R, H = 190 } = caja, en = [X, Y].map((e) => v.punto(e, c));
      const plano = { fps: 1 / 3600, dur: 3600, camara: { pos: [0, 1].map(() => [-14, 9, -30]), target: [0, 1].map(() => [0, 6, 0]), fov: [55, 55] } };
      return { plano, mundo, solar: { X, Y, L, x: [en[0] - R, en[0] + R], y: [en[1] - R, en[1] + R], z: [v.punto(L, c) - H, v.punto(L, c) + H] }, esol: h.luz, lejos: mundo.lejos + 20, comun: COMUN(h, mundo.lejos, boca, HEBRAS, mundo.capas.punto, puesto, adornos.boca), densidad: DENSIDAD(h), diafragma: [[0, h.exposicion], [1, h.exposicion]] };
    },
    async monta(k) {
      const { L0, HDR, tex, capa, pinta, una, niveles, datos: { mundo } } = k, U = GPUTextureUsage; k.pintado = PINTADO; k.ambiente = AMBIENTE;
      const tCie = tex(512, 256, HDR, U.TEXTURE_BINDING | U.STORAGE_BINDING | U.RENDER_ATTACHMENT, { niveles: 7 }); una(PANORAMA(h), [tCie.createView({ mipLevelCount: 1 })], 64, 32); niveles(tCie, HDR, 7); k.pon('cielo', tCie); k.pon(14, mapaDeNubes(k));
      const [suelo, pFon] = await Promise.all([creaMundo(k, mundo, h.sol, ola), pinta(FONDO, capa(L0), { n: 'cielo de cubos', pro: 'mira' })]);
      mundo.caras = mundo.vuelan = null;
      const [vivos, brinco] = await Promise.all([creaVivos(k, juego, suelo, mundo.capas, forma, adornos), juego.brinco?.(k)]), cubitos = brinco?.malla && await creaCubea(k, juego, suelo, mundo.capas, brinco);
      const vuelto = { prepara() { juego.ve.cubos = cubos ? Math.min(1, Math.max(0, (juego.ve.d - cubos[0]) / (cubos[1] - cubos[0]))) : 1; } };      // cuánto se ha vuelto de cubos sale de por dónde va
      return [vuelto, brinco, cubitos, vivos, suelo, { opaco(q) { q.setPipeline(pFon); q.draw(3); } }];
    },
  };
};
export const zona = creaZona({
  id: 'casa', forma, hora: 'tarde', obrero: () => new Worker(new URL('./obrero.js', import.meta.url), { type: 'module' }), sol: { c: [6, 0, -42], R: 122 },
  adornos: { carretera: true, teje: 75, tapas: [0.72, 1.02], puerta: true, portales: [{ d: 0, pos: [ARCO_EN[0] + 1.5, ARCO_EN[1], ARCO_EN[2] + 4.5], marco: false, sale: 1 }] },
});
