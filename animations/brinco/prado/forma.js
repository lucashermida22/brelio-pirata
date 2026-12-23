// El prado en números: una carrera cuesta abajo con la madeja gigante detrás, hasta la boca del cencerro. Lo que se cruza va en metros de carrera (d) y metros a la derecha del centro (lado).
import { conRampas } from '../carrera.js';
const suave = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export const LARGO = 600, BAJA = 62, ANCHO = 8, DESDE = -60;      // z de punta a punta, metros que baja y media anchura de lo que se pisa
// ---- la senda vista desde arriba y de perfil ----
export const camino = (z) => (15 * Math.sin(z / 47) + 6 * Math.sin(z / 23 + 1)) * suave(20, 90, z) * (1 - suave(LARGO - 110, LARGO - 50, z));
export const senda = (z) => -BAJA * suave(-40, LARGO + 40, z) + (2.2 * Math.sin(z / 31 + 0.6) + 0.8 * Math.sin(z / 13)) * suave(0, 40, z) * (1 - suave(LARGO - 70, LARGO - 30, z));
// ---- metros de carrera: la tabla une d con z ----
const T = []; { let d = DESDE; for (let z = DESDE; z <= LARGO + 60; z += 0.5) { if (z > DESDE) d += Math.hypot(camino(z) - camino(z - 0.5), senda(z) - senda(z - 0.5), 0.5); T.push(d); } const cero = T[-DESDE * 2]; for (let i = 0; i < T.length; i++) T[i] -= cero; }
export const zDe = (d) => { let a = 0, b = T.length - 1; if (d <= T[0]) return DESDE + (d - T[0]); if (d >= T[b]) return DESDE + b / 2 + d - T[b]; while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= d) a = m; else b = m; } return DESDE + (a + (d - T[a]) / (T[b] - T[a])) / 2; };
export const dDe = (z) => { const i = Math.min(T.length - 1.001, Math.max(0, (z - DESDE) * 2)), a = Math.floor(i); return T[a] + (T[a + 1] - T[a]) * (i - a); };
const norma = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
/** n mira al cielo: los saltos son verticales. t va en llano, con la cuesta aparte, para que «lado» sea horizontal */
export function curva(d) { const z = zDe(d), e = 0.5, t = norma([camino(z + e) - camino(z - e), senda(z + e) - senda(z - e), 2 * e]), l = Math.hypot(t[0], t[2]), n = norma([-t[1] * t[0] / l, l, -t[1] * t[2] / l]); return { p: [camino(z), senda(z), z], t, n }; }
export const punto = (d, lado = 0, alto = 0) => { const { p, t, n } = curva(d), r = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]]; return [0, 1, 2].map((i) => p[i] + r[i] * lado + n[i] * alto); };

// ---- lo que se cruza ----
const FIN = dDe(LARGO - 12), HOYO = [338, 354]; export const BARRANCO = HOYO.map(zDe);
const rampas = [
  { que: 'rampa', d0: 58, d1: 72, lado: 0, medio: 3.2, h1: 4.4 },
  { que: 'rampa', d0: 206, d1: 219, lado: 4.6, medio: 2, h1: 3.4 }, { que: 'tejado', d0: 222, d1: 246, lado: 4.6, medio: 2.4, h0: 3.2, h1: 3.2 }, { que: 'tejado', d0: 254, d1: 274, lado: 4.6, medio: 2.4, h0: 3.6, h1: 3.6 }, { que: 'rampa', d0: 274, d1: 282, lado: 4.6, medio: 2.4, h0: 3.6, h1: 5.4 },
  { que: 'rampa', d0: 325, d1: 338, lado: 0, medio: 2.8, h1: 3.6 }, { que: 'puente', d0: 336, d1: 356, lado: -5.6, medio: 0.9, h0: 0.12, h1: 0.12 },
  { que: 'rampa', d0: 538, d1: 554, lado: 0, medio: 3.6, h1: 5 },
];
const cosas = [], pon = (que, d, lado, mas) => cosas.push({ que, d, lado, ...{ muro: { medio: 2, largo: 0.45, alto: 1.1 }, oveja: { medio: 0.75, largo: 0.8, alto: 1.35 }, bota: { medio: 1.5, largo: 1.4, alto: 2 }, turbo: { medio: 1.5, largo: 2.2, alto: 0.1 }, aro: { medio: 2.1, alto: 5 } }[que], ...mas });
const muro = (d, a, b, alto = 1.1) => { for (let l = a; l < b; l += 2) pon('muro', d, l + 1, { medio: 1, alto }); };
pon('aro', 88, 0, { alto: 7, medio: 2.6 }); pon('turbo', 112, -4); pon('turbo', 112, 4);
for (const [d, l] of [[124, 0], [131, -3], [131, 3.2], [139, 0.6], [147, -2.4], [147, 4.4], [155, 1.6], [163, -4], [163, -0.6]]) pon('oveja', d, l);
muro(190, -8, 4); pon('turbo', 199, 5.8); pon('turbo', 236, 4.6, { medio: 2 }); pon('turbo', 264, 4.6, { medio: 2 });
pon('bota', 228, -3); pon('oveja', 244, -5); pon('oveja', 250, -1); pon('bota', 262, -4); pon('oveja', 276, -1.5);
for (const [d, f, v] of [[298, 0, 1.5], [306, 2.2, -1.7], [314, 4, 1.9]]) pon('oveja', d, 0, { mueve: (s) => 5.5 * Math.sin(s * v + f) });
pon('aro', 350, 0, { alto: 6.2, medio: 2.4 });
for (const [d, l] of [[376, 4.6], [392, -4.6], [408, 4.6], [424, -4.6], [440, 0]]) pon('turbo', d, l);
for (const [d, l] of [[384, 1.5], [400, -1.5], [416, 1.5], [432, -2]]) pon('oveja', d, l);
muro(462, -8, 8); muro(484, -8, 8); muro(506, -8, 8, 1.4);
pon('bota', 522, -4); pon('bota', 522, 4); pon('turbo', 530, 0); pon('aro', 574, 0, { alto: 8, medio: 2.8 });

const base = (d, lado) => { if (d > HOYO[0] && d < HOYO[1]) return -Infinity; const [x, , z] = punto(d, lado), h = alto(x, z) - punto(d, lado)[1]; return h; };
const piso = conRampas(rampas, base);
// ---- madejas: marcan por dónde merece la pena ir ----
const madejas = [], ovillo = (d, lado, y, color) => madejas.push({ d, lado, alto: y, color, pos: punto(d, lado, y + 1.1) });
const fila = (d, n, paso, l0, l1, color, y = 0) => { for (let i = 0; i < n; i++) ovillo(d + i * paso, l0 + (l1 - l0) * (n > 1 ? i / (n - 1) : 0), y, color); };
const arco = (d0, d1, n, y0, sube, lado, color) => { for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; ovillo(d0 + (d1 - d0) * k, lado, y0 * (1 - k) + 4 * sube * k * (1 - k), color); } };
fila(34, 5, 5, 0, 0, 0); arco(74, 100, 5, 4.4, 2.6, 0, 1); fila(120, 5, 6, -6, -6, 2); fila(166, 4, 4, 0, 6, 3); arco(183, 197, 4, 0, 1.6, -2, 4); fila(226, 5, 4, 4.6, 4.6, 5, 3.3); fila(256, 5, 4, 4.6, 4.6, 5, 3.7);
fila(224, 4, 9, -5, -2, 2); arco(338, 362, 5, 3.6, 2.4, 0, 0); for (let i = 0; i < 9; i++) ovillo(372 + i * 8, 4.6 * Math.cos((i * 8 - 4) / 16 * Math.PI), 0, i % 6); for (const [i, d] of [462, 484, 506].entries()) arco(d - 6, d + 6, 3, 0, 1.7, 0, i + 1); arco(556, 582, 6, 5, 2.6, 0, 5);

/** El terreno entero, para dibujarlo. A menos de 12 m de la senda se pisa; más allá es paisaje */
export function alto(x, z) {
  const l = Math.abs(x - camino(z)), lejos = suave(11, 46, l), h = senda(z) + 0.18 * Math.sin(x / 3.1 + 1) * Math.sin(z / 3.7) * suave(3, 7, l);
  const loma = lejos * (9 + 6 * Math.sin(x / 21 + z / 33) + 4 * Math.sin(z / 14 - x / 18)) + 26 * suave(40, 100, l), borde = 0.6 * Math.sin(x / 5) + 0.35 * Math.sin(x / 2.3);
  const corte = suave(BARRANCO[0] - 0.4 + borde, BARRANCO[0] + 1.4 + borde, z) * (1 - suave(BARRANCO[1] - 1.4 + borde, BARRANCO[1] + 0.4 + borde, z));
  return h + loma + 22 * suave(-26, -56, z) + 40 * suave(LARGO + 12, LARGO + 60, z) - corte * (34 + loma);
}
export const cencerro = { pos: [0, senda(LARGO - 16), LARGO - 16], radio: 5, largo: 13 };
export const partes = { muros: [], almiares: [], casetas: [] };      // lo que antes estorbaba en el sitio; ahora todo va en forma.cosas y forma.rampas
export const forma = {
  id: 'prado', largo: FIN, punta: 18, curva, piso, rampas, cosas, madejas, madeja: true, sustos: [[72, 104], [281, 300], [338, 364], [553, 578]], cajas: [], trae: ['cosas', 'rampas', 'gigante'],
  ancho: (d) => (d > FIN - 26 ? ANCHO - 4 * suave(FIN - 26, FIN - 8, d) : ANCHO),
};
