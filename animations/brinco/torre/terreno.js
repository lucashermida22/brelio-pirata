// El valle de la torre: una fórmula, no el mundo del servidor. Un cerro con la torre y la puerta, el río alrededor y colinas de cerezos.
import { cresta, fbm, paso } from '../casa/ruido.js';
import { CRUZ, TORRE, pista } from './camino.js';
export const AGUA = -27;      // alto del río
export function campo(x, z) {
  const zt = z - TORRE[2], r = Math.hypot(x + 6, (zt + 24) / 1.12), b = (fbm(x / 34 + 9, z / 34 + 2) - 0.5) * 26, cerro = 1 - paso(50, 76, r + b), fuera = paso(88, 140, r + b);
  let y = -34 + 33 * cerro - 4 * paso(26, 48, -zt) * cerro + (fbm(x / 26, z / 26) - 0.5) * 7 * paso(24, 50, r);
  y += fuera * (34 + 34 * fbm(x / 130 + 3, z / 130 + 8)); const c = Math.hypot((x - CRUZ[0]) / 1.15, z - CRUZ[2]); y = Math.max(y, CRUZ[1] - 1 - 46 * paso(9, 56, c) + (fbm(x / 9, z / 9) - 0.5) * 3 * paso(6, 20, c));
  const m = Math.max(paso(300, 760, z), paso(330, 800, Math.abs(x)), paso(420, 900, -z)); return y + m * 210 * cresta(x / 270 + 3.3, z / 270 + 1.2);
}
// bajo la carretera el suelo no asoma: a menos de cinco metros queda por debajo
export const alto = (x, z) => { const y = Math.floor(campo(x + 0.5, z + 0.5)), [d, a] = pista.cerca(x + 0.5, z + 0.5); return d < 9 && a < y + 2 ? Math.min(y, Math.floor(a - 1.3 + Math.max(0, d - 4.5) * 0.8)) : y; };
export const altoLejos = (x, z, s) => Math.floor(campo(x + s / 2, z + s / 2) / s);
export function capaDe(x, z, y, p) {
  const n = fbm(x / 19 + 90, z / 19, 3);
  if (y <= AGUA + 1) return y < AGUA - 4 ? 'grava' : 'arena';
  if (y > 78 + (n - 0.5) * 46 + p * 9 && p < 3.4) return 'nieve';
  if (p > 1.7 + n || y > 62 + n * 30) return n > 0.6 ? 'clara' : 'piedra';
  return 'hierba';
}
