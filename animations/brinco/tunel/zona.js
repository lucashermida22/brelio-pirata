// Zona: el túnel de Brinco. Se entra por el cencerro, la carretera se teje delante y cada curva es otro dibujo.
// Contrato en animations/brinco/CONTRATO.md; la forma de la pista, en forma.js.
import { TABLA, forma } from './forma.js';
import { creaEstado } from './estado.js';
import { creaCielo } from './cielo.js';
import { creaCarretera } from './carretera.js';
import { creaHebras } from './hebras.js';
import { creaEnseres } from './enseres.js';
import { creaBallena } from './ballena.js';
import { creaChispas } from './chispas.js';
import { creaLunas } from './lunas.js';
import { creaGarganta } from './garganta.js';
import { LANA } from '../lana.js';
import { v } from '../../../motor/webgpu/mates.js';

const EXPO = 0.95;

export const zona = (juego, base = '') => ({
  id: 'tunel', base, forma,
  async carga() {
    const L = v.norma([0.50, 0.62, 0.60]), X = v.norma(v.cruz([0, 1, 0], L)), quieta = (x) => [x, x];
    return {
      plano: { fps: 1 / 3600, dur: 3600, camara: { pos: quieta([0, 4, -10]), target: quieta([0, 2, 10]), fov: quieta(62) }, ritmo: [1, 1] },
      solar: { X, Y: v.cruz(L, X), L, x: [-1, 1], y: [-1, 1], z: [-1, 1] }, esol: [2.5, 1.9, 1.45], lejos: 900, datos: TABLA, diafragma: [[0, EXPO], [3600, EXPO]],
    };
  },
  async monta(k) {
    const cielo = await creaCielo(k), tunel = await creaEstado(k, juego, LANA);
    const piezas = await Promise.all([creaCarretera(k, tunel), creaGarganta(k, tunel), creaHebras(k, tunel), creaEnseres(k, tunel), creaLunas(k, EXPO), creaBallena(k, tunel), creaChispas(k, tunel, juego), juego.brinco(k)]);
    return [tunel, ...piezas, cielo];
  },
});
