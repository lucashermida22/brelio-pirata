// Qué pasa y cuándo en el mundo de cubos (plano 3, 9 s). Segundos de la zona, metros, Y arriba.
import { azar } from './mundo.js';
export const DUR = 9, SALE = 0.35, HUNDE = 8.4;
export const OVEJA = { pos: [9, 1, 6], mira: [1, 5, 13] };
/** Capas de suelo que se ven caer; las de debajo solo dejan el pozo. */
export const VISTOS = 4;
/** Donde apoya la garra (x, z): desde ahí se propaga la rotura. */
export const GARRA = [1.6, 13.2];
/** El suelo que cede: [x, y, z, segundo] en celdas, contando desde la hierba (y = -1) hacia abajo. */
export const ROTURAS = (() => {
  const r = [];
  for (let z = 6; z < 24; z++) for (let x = -11; x < 12; x++) {
    const d = Math.hypot((x + 0.5) / 1.05, (z + 0.5 - 14.5) * 1.1) + (azar(x, z, 7) - 0.5) * 2.2;
    if (d > 8.4 || (z < 9 && x > -10 && x < 9)) continue;      // la pared de la poza aguanta
    const t = HUNDE + Math.hypot(x + 0.5 - GARRA[0], z + 0.5 - GARRA[1]) * 0.028 + azar(x, z, 8) * 0.07;
    for (let y = -1; y >= -14; y--) r.push([x, y, z, t]);
  }
  return r;
})();
/** Cámaras de los tres cortes. */
export const CAMARAS = [
  { t: 0, pos: [13, 2.6, 23], target: [0.5, 6.4, 1], fov: 38 },
  { t: 3, pos: [13, 3.4, 27], target: [4.2, 5.0, 8], fov: 30 },
  { t: 6, pos: [3, 1.6, 16], target: [1.2, 1.9, 12], fov: 35 },
];
