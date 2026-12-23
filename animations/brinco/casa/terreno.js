// El terreno alrededor de la casa: una fórmula, no el mundo del servidor. Solo el jardín, a unos metros de las paredes, sigue el alto de verdad (casa.js).
// Todo en bloques enteros alrededor de (0, 0, 0): la puerta queda en z = 0, el valle hacia -z y la montaña hacia +z.
import { de, lado, suelo } from './casa.js';
export const AGUA = -31;      // alto del lago
const h2 = (x, y) => { let q = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; };
/** Azar de un bloque, de 0 a 1; n separa usos */
export const azar = (x, z, n = 0) => h2(x * 3 + n * 7919, z * 5 - n * 104729);
const ruido = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = h2(i, j), b = h2(i, j + 1); return a + (h2(i + 1, j) - a) * u + (b - a + (h2(i + 1, j + 1) - h2(i + 1, j) - b + a) * u) * v; };
export const fbm = (x, z, n = 4) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * ruido(x, z); [x, z] = [x * 1.62 + z * 1.18 + 13.7, z * 1.62 - x * 1.18 + 41.3]; a *= 0.5; } return s / (1 - 0.5 ** n); };
const paso = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// Con pendientes al azar en vez de alturas: sin él, las crestas salen en cuadrícula
const giros = Float64Array.from({ length: 128 }, (_, i) => (i & 1 ? Math.sin : Math.cos)(((i >> 1) / 64) * 6.2832 + 0.05));
const pendientes = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10), e = (a, b) => { const q = Math.floor(h2(i + a, j + b) * 64) * 2; return giros[q] * (f - a) + giros[q + 1] * (g - b); }, a = e(0, 0), b = e(0, 1); return a + (e(1, 0) - a) * u + (b - a + (e(1, 1) - e(1, 0) - b + a) * u) * v; };
// Crestas de montaña: aristas afiladas
const cresta = (x, z) => { let s = 0, a = 0.55, w = 1; for (let i = 0; i < 4; i++) { const n = Math.max(0, 1 - Math.abs(pendientes(x, z)) * 2.1), q = n * n * w; s += q * a; w = Math.min(1, q * 1.7); [x, z] = [x * 1.75 + z * 1.05 + 5.1, z * 1.75 - x * 1.05 + 9.2]; a *= 0.5; } return s; };

// sin redondear, en metros
function campo(x, z) {
  const r = Math.hypot(x, z), llano = fbm(x / 46 + 3, z / 46 + 7);
  let y = -1 + (llano - 0.5) * 10 * paso(12, 60, r);
  // ladera: baja hacia el valle y sube hacia la montaña
  y -= 33 * paso(24, 128, -z + (fbm(x / 70, 9.1) - 0.5) * 46) + 8 * paso(30, 120, Math.abs(x)) * paso(80, -30, z);
  y += 0.32 * Math.min(210, Math.max(0, z - 22)) * paso(20, 70, z);
  // montañas: detrás, a los lados y, lejos, cerrando el valle
  const m = Math.max(paso(48, 300, z), paso(110, 420, Math.abs(x + 0.18 * z) - 0.12 * Math.min(0, z)) * 0.92, paso(430, 900, -z) * 0.9);
  y += m * (18 + 235 * cresta(x / 250 + 1.7, z / 250 + 4.4) * (0.5 + 0.9 * fbm(x / 420, z / 420, 2)));
  // lago, con islas
  const l = paso(1, 0.55, Math.hypot((x - 34) / 118, (z + 188) / 92) + (fbm(x / 30, z / 30, 3) - 0.5) * 0.5); y -= l * 11 * (1 - 1.5 * paso(0.62, 0.72, fbm(x / 24 + 50, z / 24, 2)));
  return y;
}
const [W, , D] = lado, X0 = de[0], Z0 = de[2];
/** Número del bloque de arriba del suelo: se pisa en alto + 1 */
export function alto(x, z) {
  const u = Math.min(W - 1, Math.max(0, x - X0)), v = Math.min(D - 1, Math.max(0, z - Z0)), dentro = Math.max(Math.abs(x - X0 - u), Math.abs(z - Z0 - v));
  if (!dentro) return suelo[v * W + u];
  const k = paso(0, 26, dentro); return Math.floor((k < 1 ? (suelo[v * W + u] + 0.5) * (1 - k) : 0) + (k ? campo(x + 0.5, z + 0.5) * k : 0));
}
/** Lo mismo para bloques de s metros, para lejos */
export const altoLejos = (x, z, s) => Math.floor(campo(x + s / 2, z + s / 2) / s);
/** De qué está hecho: 'hierba', 'nieve', 'piedra', 'clara', 'parda', 'arena', 'grava'. p: desnivel con los vecinos, en metros por metro */
export function capaDe(x, z, y, p) {
  const n = fbm(x / 19 + 90, z / 19, 3), nieve = 62 + (n - 0.5) * 46 + p * 9;
  if (y <= AGUA + 1) return y < AGUA - 3 ? 'grava' : 'arena';
  if (y > nieve && p < 3.4) return 'nieve';
  if (p > 1.75 + n || y > 44 + n * 30) return n > 0.6 ? 'clara' : n < 0.36 ? 'parda' : 'piedra';
  return 'hierba';
}
