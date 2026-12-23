// Azar y ruido repetibles, para el terreno y las plantas de los tres sitios
const h2 = (x, y) => { let q = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; };
/** Azar de un bloque, de 0 a 1; n separa usos */
export const azar = (x, z, n = 0) => h2(x * 3 + n * 7919, z * 5 - n * 104729);
const ruido = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = h2(i, j), b = h2(i, j + 1); return a + (h2(i + 1, j) - a) * u + (b - a + (h2(i + 1, j + 1) - h2(i + 1, j) - b + a) * u) * v; };
export const fbm = (x, z, n = 4) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * ruido(x, z); [x, z] = [x * 1.62 + z * 1.18 + 13.7, z * 1.62 - x * 1.18 + 41.3]; a *= 0.5; } return s / (1 - 0.5 ** n); };
export const paso = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// Con pendientes al azar en vez de alturas: sin él, las crestas salen en cuadrícula
const giros = Float64Array.from({ length: 128 }, (_, i) => (i & 1 ? Math.sin : Math.cos)(((i >> 1) / 64) * 6.2832 + 0.05));
const pendientes = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10), e = (a, b) => { const q = Math.floor(h2(i + a, j + b) * 64) * 2; return giros[q] * (f - a) + giros[q + 1] * (g - b); }, a = e(0, 0), b = e(0, 1); return a + (e(1, 0) - a) * u + (b - a + (e(1, 1) - e(1, 0) - b + a) * u) * v; };
// Crestas de montaña: aristas afiladas
export const cresta = (x, z) => { let s = 0, a = 0.55, w = 1; for (let i = 0; i < 4; i++) { const n = Math.max(0, 1 - Math.abs(pendientes(x, z)) * 2.1), q = n * n * w; s += q * a; w = Math.min(1, q * 1.7); [x, z] = [x * 1.75 + z * 1.05 + 5.1, z * 1.75 - x * 1.05 + 9.2]; a *= 0.5; } return s; };
