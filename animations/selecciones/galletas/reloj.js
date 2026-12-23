// El reloj de «No vendemos galletas» (tiempos.json) y las curvas de moverse que usan todas las piezas
import RELOJ from './tiempos.json';
import { clamp } from '../engine/math.js';
export const G = RELOJ.golpes, ES = RELOJ.escenas, C = RELOJ.cancion, FIN = RELOJ.fin, FIN_JACA = RELOJ.finJaca;
export const rebota = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2);      // se pasa un poco y vuelve
export const muelle = (v, f = 14, a = 5) => (v <= 0 ? 0 : 1 - Math.exp(-v * a) * Math.cos(v * f));           // tarda en quedarse quieto, como un flan
export const golpe = (v, k = 1, a = 7, f = 52) => (v < 0 ? 0 : k * Math.exp(-v * a) * Math.sin(v * f));
export const entre = (u, a, b) => clamp((u - a) / (b - a));
// galletas que lleva comidas el ciervo en el segundo u, y desde cuándo la última
export const comidas = (u) => { if (u < G.muerde1) return [0, 0]; let n = 1, t = G.muerde1; for (const c of G.comidas) if (u >= c) { n++; t = c; } return [n, u - t]; };
