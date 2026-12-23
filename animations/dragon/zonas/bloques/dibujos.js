// Dibujos propios de 16 × 16 para los bloques de un mundo de verdad. Van en gris con media 1: el color lo pone cada bloque
// (tools/bloques.py). Los que ya llevan color (hierba) salen de texturas.js. El alfa es el hueco: 0 no se ve, 1 se ve.
import { CAPAS, L, pinta } from './texturas.js'

const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const manchas = (r, n) => { const g = Array.from({ length: n * n }, r), s = t => t * t * (3 - 2 * t); return (x, y) => { const u = x / L * n, v = y / L * n, i = Math.floor(u), j = Math.floor(v), a = s(u - i), b = s(v - j), q = (p, o) => g[p % n + o % n * n]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b } }
const borde = (x, y) => Math.min(x, y, 15 - x, 15 - y)
// hiladas de piezas: alto y ancho de cada una, y cuánto se corre cada hilada
const hilada = (x, y, al, an, corre) => { const f = Math.floor(y / al), u = (x + (f & 1) * corre) % L, v = y % al; return { pieza: f * 7 + Math.floor(u / an), junta: v === al - 1 || u % an === an - 1, luz: v === 0 || u % an === 0 } }

// cada dibujo: (x, y, azar, r) => gris o [gris, alfa]
const D = {
  piedra: (x, y, a, r, k) => 0.9 + k.m4(x, y * 2 % 16) * 0.16 + (a - 0.5) * 0.1,
  tierra: (x, y, a, r, k) => 0.72 + k.m8(x, y) * 0.34 + (a - 0.5) * 0.36 + (r() > 0.95 ? 0.25 : 0),
  arena: (x, y, a, r, k) => 0.93 + k.m8(x, y) * 0.08 + (a - 0.5) * 0.09,
  arena2: (x, y, a) => 0.94 + a * 0.12,
  hierba2: (x, y, a, r, k) => 0.7 + k.m4(x, y) * 0.3 + a * 0.35,
  losa: (x, y, a, r, k) => (borde(x, y) === 0 ? (x === 0 || y === 0 ? 1.1 : 0.8) : 0.97 + k.m4(x, y) * 0.06) + (a - 0.5) * 0.05,
  adoquin: (x, y, a, r, k) => { let d1 = 99, d2 = 99, t = 0; for (const [cx, cy, ct] of k.celda) { const ex = Math.abs(x + 0.5 - cx), ey = Math.abs(y + 0.5 - cy), e = Math.max(Math.min(ex, L - ex), Math.min(ey, L - ey)); if (e < d1) { d2 = d1; d1 = e; t = ct } else if (e < d2) d2 = e } return d2 - d1 < 0.9 ? 0.62 + a * 0.1 : 0.9 + t * 0.32 + (a - 0.5) * 0.12 },
  sillar: (x, y, a, r, k) => { const h = hilada(x, y, 8, 16, 8); return (h.junta ? 0.66 : h.luz ? 1.14 : 0.98 + k.m4(x, y) * 0.1) + (a - 0.5) * 0.08 },
  sillarLiso: (x, y, a, r, k) => (y < 3 ? 1.03 : y === 3 ? 0.88 : y === 10 || y === 15 ? 0.9 : 0.98) + k.m8(x, y) * 0.06 + (a - 0.5) * 0.05,
  ladrillo: (x, y, a, r, k) => { const h = hilada(x, y, 4, 8, 4); return h.junta ? 1.3 : 0.82 + k.v[h.pieza % 16] * 0.24 + (a - 0.5) * 0.1 },
  columna: (x, y, a, r, k) => 0.84 + k.v[x] * 0.3 + (a - 0.5) * 0.05,
  mena: (x, y, a, r, k) => k.m8(x, y) > 0.62 ? 1.45 + a * 0.3 : 0.85 + a * 0.12,
  metal: (x, y, a) => (x === 0 || y === 0 ? 1.12 : x === 15 || y === 15 ? 0.82 : (x + y) % 9 === 0 ? 1.05 : 1) + (a - 0.5) * 0.02,
  hielo: (x, y, a, r, k) => ((x * 2 + y) % 13 < 2 && k.m4(x, y) > 0.4 ? 1.14 : 0.98) + (a - 0.5) * 0.04,
  liso: (x, y, a) => 0.985 + a * 0.03,
  tabla: (x, y, a, r, k) => { const f = y >> 2, u = (x + [0, 8, 3, 11][f]) % 16; return y % 4 === 3 || u === 15 ? 0.7 : 0.94 + k.v[f * 3] * 0.1 + (k.m4(x >> 1, y * 5 % 16) - 0.5) * 0.18 + (a - 0.5) * 0.05 },
  tablaRecta: (x, y, a, r, k) => 0.9 + k.v[x] * 0.2 + (a - 0.5) * 0.06 - (x === 0 || x === 15 ? 0.1 : 0),
  corteza: (x, y, a, r, k) => ((y + Math.floor(k.v[(x * 7) % 16] * 16)) % 7 === 0 ? 0.6 : 0.7 + k.v[x] * 0.6) + (a - 0.5) * 0.14,
  troncoCorte: (x, y, a) => { const e = 7 - borde(x, y); return e === 7 ? 0.6 + a * 0.15 : [1.12, 0.92][e & 1] + (a - 0.5) * 0.08 },
  hojaGris: (x, y, a, r, k) => [0.6 + a * 0.75, k.m8(x, y) * 0.5 + r() * 0.6 < 0.33 ? 0 : 1],
  lanaGris: (x, y, a, r, k) => 0.88 + (((x >> 1) + (y >> 1) * 3 + Math.floor(k.m8(x, y) * 4)) % 4) * 0.06 + a * 0.07,
  azulejo: (x, y, a) => { const u = Math.abs(x - 7.5), v = Math.abs(y - 7.5), e = Math.floor(u + v); return [1.25, 0.75, 1.05, 0.9, 1.3][e % 5] + (a - 0.5) * 0.03 },
  cristal: (x, y) => { const m = borde(x, y) === 0, d = x + y; return [m ? 1.05 : 1.2, m || (d === 7 || d === 8) && x > 1 && y > 1 && x < 6 ? 1 : 0] },
  ranaluz: (x, y, a, r, k) => 0.9 + k.m4(x, y) * 0.2 - (borde(x, y) === 0 ? 0.08 : 0) + (a - 0.5) * 0.04,
  libros: (x, y, a, r, k) => { const v = y % 8; return v === 7 || v === 0 ? 1.35 : v === 1 && k.v[x] > 0.5 ? 0.5 : 0.55 + k.v[(x >> 1) + (y >> 3) * 8] * 0.9 },
  mueble: (x, y, a, r, k) => (borde(x, y) < 1 ? 0.7 : borde(x, y) === 1 ? 1.12 : 1 + (k.m4(x, y) - 0.5) * 0.16) + (a - 0.5) * 0.05,
  escalerilla: (x, y, a) => [0.9 + a * 0.2, x >= 1 && x <= 3 || x >= 12 && x <= 14 || y % 4 === 1 || y % 4 === 2 && x > 3 && x < 12 && y % 8 > 9 ? 1 : 0],
  reja: (x, y, a) => [0.9 + a * 0.2, x % 4 < 1 || y % 4 < 1 || borde(x, y) === 0 ? 1 : 0],
  brizna: (x, y, a, r, k) => [0.7 + (15 - y) / 15 * 0.5 + a * 0.15, 15 - y < 4 + k.v[x] * 12 && k.v[(x * 5) % 16] > 0.28 ? 1 : 0],
  flor: (x, y, a) => { const c = Math.hypot(x - 7.5, y - 5) < 3.3; return [c ? 1.1 + a * 0.2 : 0.001, c ? 1 : (x === 7 || x === 8 && y > 11 || y === 11 && x > 4 && x < 8) && y > 7 ? 0.5 : 0] },
}

export const DIBUJOS = ['hierba', 'hierbaLado', ...Object.keys(D)]
/** Un Uint8 RGBA de 16 × 16 por dibujo. En los grises, 128 es «el color del bloque tal cual». */
export function dibuja() {
  const { fotos } = pinta()
  return DIBUJOS.map((nom, i) => {
    if (!D[nom]) { const d = fotos[CAPAS[nom]].slice(); for (let q = 3; q < d.length; q += 4) d[q] = 255; return d }
    const r = rng(i * 977 + 41), k = { m4: manchas(r, 4), m8: manchas(r, 8), v: Array.from({ length: 16 }, r), celda: Array.from({ length: 10 }, () => [r() * L, r() * L, r()]) }, g = [], al = []
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const v = D[nom](x, y, r(), r, k); g.push(Array.isArray(v) ? v[0] : v); al.push(Array.isArray(v) ? v[1] : 1) }
    let s = 0, n = 0; g.forEach((v, q) => { if (al[q] === 1) { s += v; n++ } }); const m = s / n, d = new Uint8ClampedArray(L * L * 4)
    g.forEach((v, q) => d.set([v / m * 128, v / m * 128, v / m * 128, al[q] * 255], q * 4)); return d
  })
}
