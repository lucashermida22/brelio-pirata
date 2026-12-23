// De una fórmula de distancia a una malla lisa (surface nets): así salen la ballena, las galletas y los cascabeles, sin ficheros.
//   malla(fn(x, y, z) → metros hasta la superficie, negativo dentro, { lo, hi, paso, color }) → { datos, indices }
//   datos: diez números por vértice: sitio, normal, color lineal y material.  color(x, y, z, normal) → [r, g, b, material]
export const suaveMin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const largo = Math.hypot;
export const bola = (x, y, z, r) => largo(x, y, z) - r;
export const elipse = (x, y, z, a, b, c) => { const k = largo(x / a, y / b, z / c), q = largo(x / (a * a), y / (b * b), z / (c * c)) || 1e-6; return (k * (k - 1)) / q; };
/** Palo de a a b, con un radio en cada punta. */
export const palo = (x, y, z, a, b, r, s = r) => { const px = x - a[0], py = y - a[1], pz = z - a[2], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))); return largo(px - bx * h, py - by * h, pz - bz * h) - r - (s - r) * h; };
const azar = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** Ruido suave de 0 a 1. */
export function ruido(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = (t) => t * t * (3 - 2 * t), a = s(x - X), b = s(y - Y), c = s(z - Z); let r = 0;
  for (let i = 0; i < 8; i++) { const o = i & 1, p = (i >> 1) & 1, q = i >> 2; r += azar(X + o, Y + p, Z + q) * (o ? a : 1 - a) * (p ? b : 1 - b) * (q ? c : 1 - c); } return r;
}
/** Generador de números siempre iguales, para sembrar. */
export const dados = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function malla(fn, { lo, hi, paso, color }) {
  const n = lo.map((a, i) => Math.ceil((hi[i] - a) / paso) + 1), [A, B, C] = n, F = new Float32Array(A * B * C), en = (i, j, k) => i + A * (j + B * k);
  // primero a saltos de cuatro: lo que está lejos de la superficie no se calcula fino
  const S = 4, tope = paso * S * 2.2;
  for (let k = 0; k < C; k += S) for (let j = 0; j < B; j += S) for (let i = 0; i < A; i += S) {
    const m = fn(lo[0] + (i + 1.5) * paso, lo[1] + (j + 1.5) * paso, lo[2] + (k + 1.5) * paso), lejos = Math.abs(m) > tope;
    for (let c = k; c < Math.min(C, k + S); c++) for (let b = j; b < Math.min(B, j + S); b++) for (let a = i; a < Math.min(A, i + S); a++) F[en(a, b, c)] = lejos ? m : fn(lo[0] + a * paso, lo[1] + b * paso, lo[2] + c * paso);
  }
  const cual = new Int32Array(F.length).fill(-1), D = [], I = [], e = paso * 0.5;
  for (let k = 0; k < C - 1; k++) for (let j = 0; j < B - 1; j++) for (let i = 0; i < A - 1; i++) {
    let dentro = 0; const q = []; for (let c = 0; c < 8; c++) { const x = F[en(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; q.push(x); if (x < 0) dentro++; }
    if (!dentro || dentro === 8) continue;
    let x = 0, y = 0, z = 0, w = 0; for (let c = 0; c < 8; c++) for (const b of [1, 2, 4]) { if (c & b) continue; const u = q[c], o = q[c | b]; if (u < 0 === o < 0) continue; const h = u / (u - o); x += (c & 1) + (b === 1 ? h : 0); y += ((c >> 1) & 1) + (b === 2 ? h : 0); z += (c >> 2) + (b === 4 ? h : 0); w++; }
    x = lo[0] + (i + x / w) * paso; y = lo[1] + (j + y / w) * paso; z = lo[2] + (k + z / w) * paso;
    let a = fn(x + e, y, z) - fn(x - e, y, z), b = fn(x, y + e, z) - fn(x, y - e, z), c = fn(x, y, z + e) - fn(x, y, z - e); const l = largo(a, b, c) || 1; a /= l; b /= l; c /= l;
    cual[en(i, j, k)] = D.length / 10; D.push(x, y, z, a, b, c, ...color(x, y, z, [a, b, c]));
  }
  for (let k = 1; k < C - 1; k++) for (let j = 1; j < B - 1; j++) for (let i = 1; i < A - 1; i++) {
    const f = F[en(i, j, k)] < 0;
    for (const [p, a, b] of [[en(i + 1, j, k), [0, 1, 0], [0, 0, 1]], [en(i, j + 1, k), [0, 0, 1], [1, 0, 0]], [en(i, j, k + 1), [1, 0, 0], [0, 1, 0]]]) {
      if (F[p] < 0 === f) continue; const g = (s, t) => cual[en(i - s * a[0] - t * b[0], j - s * a[1] - t * b[1], k - s * a[2] - t * b[2])], q = [g(0, 0), g(1, 0), g(1, 1), g(0, 1)]; if (q.some((x) => x < 0)) continue;
      I.push(...(f ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]]));
    }
  }
  return { datos: new Float32Array(D), indices: new Uint32Array(I) };
}
/** Junta varias mallas en una. */
export function junta(...l) { let v = 0; const d = [], i = []; for (const m of l) { d.push(m.datos); i.push(m.indices.map((x) => x + v)); v += m.datos.length / 10; } const D = new Float32Array(v * 10), I = new Uint32Array(i.reduce((a, x) => a + x.length, 0)); let a = 0, b = 0; for (const x of d) { D.set(x, a); a += x.length; } for (const x of i) { I.set(x, b); b += x.length; } return { datos: D, indices: I }; }
