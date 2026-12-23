// El terreno alrededor de la casa: una fórmula, no el mundo del servidor. Solo el jardín, a unos metros de las paredes, sigue el alto de verdad (casa.js).
// Todo en bloques enteros alrededor de (0, 0, 0): la puerta queda en z = 0, el valle hacia -z y la montaña hacia +z.
import { de, lado, suelo } from './casa.js';
import { cresta, fbm, paso } from './ruido.js';
export const AGUA = -31;      // alto del lago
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
