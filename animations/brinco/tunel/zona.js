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

// el mapa de sombra fija abarca la pista entera, aunque aquí esté vacío: fuera de él, el motor da por hecho que no llega el sol, y Brinco saldría negro
const abarca = (e) => { let a = 1e9, b = -1e9; for (let i = 0; i < TABLA.length; i += 9) { const x = e[0] * TABLA[i] + e[1] * TABLA[i + 1] + e[2] * TABLA[i + 2]; a = Math.min(a, x); b = Math.max(b, x); } return [a - 40, b + 40]; };

export const zona = (juego, base = '') => ({
  id: 'tunel', base, forma,
  async carga() {
    const L = v.norma([0.50, 0.62, 0.60]), X = v.norma(v.cruz([0, 1, 0], L)), Y = v.cruz(L, X), quieta = (x) => [x, x];
    return {
      plano: { fps: 1 / 3600, dur: 3600, camara: { pos: quieta([0, 4, -10]), target: quieta([0, 2, 10]), fov: quieta(62) }, ritmo: [1, 1] },
      solar: { X, Y, L, x: abarca(X), y: abarca(Y), z: abarca(L) }, esol: [2.5, 1.9, 1.45], lejos: 900, datos: TABLA, diafragma: [[0, EXPO], [3600, EXPO]],
    };
  },
  async monta(k) {
    const cielo = await creaCielo(k), tunel = await creaEstado(k, juego, LANA);
    const piezas = await Promise.all([creaCarretera(k, tunel), creaGarganta(k, tunel), creaHebras(k, tunel), creaEnseres(k, tunel, juego), creaLunas(k, EXPO), creaBallena(k, tunel), creaChispas(k, tunel, juego), juego.brinco(k)]);
    return [tunel, ...piezas, cielo];
  },
});
