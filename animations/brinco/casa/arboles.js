// Árboles de bloques, con las proporciones de los del juego. pon(x, y, z, estado); libre(x, y, z): si ahí no hay nada
import { azar } from './ruido.js';
export const roble = (pon, libre, x, y, z, a, hojas = 'oak_leaves', tronco = 'oak_log') => {
  const h = 4 + ((a * 97) % 3 | 0), r = a > 0.7 ? 3 : 2; for (let k = 1; k <= h; k++) pon(x, y + k, z, tronco);
  for (let dy = -2; dy <= r - 1; dy++) { const rr = dy < 0 ? r + 0.45 : r - dy * 0.95; for (let dx = -r - 1; dx <= r + 1; dx++) for (let dz = -r - 1; dz <= r + 1; dz++) if (dx * dx + dz * dz <= rr * rr + azar(x + dx, z + dz, dy + 9) * 1.6 && libre(x + dx, y + h + dy + 1, z + dz)) pon(x + dx, y + h + dy + 1, z + dz, hojas); }
};
export const abeto = (pon, libre, x, y, z, a) => {
  const h = 8 + ((a * 131) % 7 | 0); for (let k = 1; k <= h; k++) pon(x, y + k, z, 'spruce_log');
  for (let k = 2; k <= h + 1; k++) { const u = 1 - (k - 2) / h, rr = k === h + 1 ? 0 : (k & 1 ? 0.6 : 1) * u * 3.6 + 0.6; for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) if (dx * dx + dz * dz <= rr * rr && (dx || dz || k > h)) pon(x + dx, y + k, z + dz, 'spruce_leaves'); }
  pon(x, y + h + 2, z, 'spruce_leaves');
};
// copa ancha y plana, de lado a lado, con flecos que cuelgan
export const cerezo = (pon, libre, x, y, z, a) => {
  const h = 5 + ((a * 89) % 3 | 0), g = a * 6.28, ox = Math.round(Math.cos(g) * 1.6), oz = Math.round(Math.sin(g) * 1.6); for (let k = 1; k <= h; k++) pon(x + (k > h - 2 ? ox : 0), y + k, z + (k > h - 2 ? oz : 0), 'cherry_log');
  for (let dy = 0; dy < 4; dy++) { const R = [4.2, 4.6, 3.7, 2.1][dy] + (a > 0.6 ? 0.7 : 0); for (let dx = -5; dx <= 5; dx++) for (let dz = -5; dz <= 5; dz++) if (dx * dx + dz * dz <= R * R + (azar(x + dx, z + dz, 31) - 0.5) * 6 && libre(x + ox + dx, y + h + dy, z + oz + dz)) { pon(x + ox + dx, y + h + dy, z + oz + dz, 'cherry_leaves'); if (!dy && azar(x + dx, z + dz, 32) < 0.25 && libre(x + ox + dx, y + h - 1, z + oz + dz)) pon(x + ox + dx, y + h - 1, z + oz + dz, 'cherry_leaves'); } }
};
// alto, con zancos de raíces y copa espesa
export const mangle = (pon, libre, x, y, z, a) => {
  const h = 10 + ((a * 113) % 8 | 0); for (let k = 3; k <= h; k++) pon(x, y + k, z, 'mangrove_log'); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 1; k <= 3; k++) pon(x + dx * (k < 3 ? 1 : 0), y + k, z + dz * (k < 3 ? 1 : 0), 'mangrove_log');
  for (let dy = -4; dy < 3; dy++) { const R = [2, 3.1, 3.7, 3.7, 3.3, 2.6, 1.5][dy + 4]; for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) if (dx * dx + dz * dz <= R * R + (azar(x + dx, z + dz, dy + 40) - 0.5) * 5 && libre(x + dx, y + h + dy, z + dz)) pon(x + dx, y + h + dy, z + dz, 'mangrove_leaves'); }
};
const FLORES = ['cornflower', 'dandelion', 'poppy', 'oxeye_daisy', 'allium', 'wildflowers', 'cornflower'];
/** Hierba y flores; cama: 0 a 1, cuánta mata hay ahí; q: azar; f: qué flor toca */
export const mata = (pon, x, y, z, cama, q, f) => { if (q < 0.11 + 0.22 * cama) pon(x, y + 1, z, azar(x, z, 4) < 0.12 ? 'fern' : 'short_grass'); else if (cama > 0.56 && q > 0.80) pon(x, y + 1, z, FLORES[Math.floor(f * 6.99)]); };
