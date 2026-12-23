// La azotea de la escena 5 sin librerías, para el motor propio: las mismas cajas y tubos de azotea.js.
// malla() → { v: Float32Array de 8 por vértice (posición, normal, material, tinta en metros), idx }.  material: 0 pared, 1 metal, 2 suelo, 3 ciudad.   gotas() → [x, y, z, tamaño] de cada gota
import { azar } from './acto.js';
export function malla() {
  const V = [], I = []; let mat = 0, e = 0;
  const cara = (p, n) => { const b = V.length / 8; p.forEach((q, i) => V.push(...q, ...(Array.isArray(n[0]) ? n[i] : n), mat, e)); for (let i = 2; i < p.length; i++) I.push(b, b + i - 1, b + i); };
  const caja = (w, h, d, x, y, z, m, t = .02) => { mat = m; e = t; const [a, b, c] = [w / 2, h / 2, d / 2]; for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) cara([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + (n[0] + u[0] * i + v[0] * j) * a, y + (n[1] + u[1] * i + v[1] * j) * b, z + (n[2] + u[2] * i + v[2] * j) * c]), n); };
  const tubo = (r0, r1, h, k, x, y, z, m, t = .02, tumba = false) => { mat = m; e = t; const g = ([a, b, c]) => (tumba ? [a, -c, b] : [a, b, c]), P = (q) => { const o = g(q); return [x + o[0], y + o[1], z + o[2]]; }, s = (r0 - r1) / h, l = Math.hypot(1, s); for (let i = 0; i < k; i++) { const [a, b] = [i, i + 1].map((j) => j / k * Math.PI * 2), A = [Math.sin(a), Math.cos(a)], B = [Math.sin(b), Math.cos(b)], N = (q) => g([q[0] / l, s / l, q[1] / l]); cara([P([A[0] * r0, -h / 2, A[1] * r0]), P([B[0] * r0, -h / 2, B[1] * r0]), P([B[0] * r1, h / 2, B[1] * r1]), P([A[0] * r1, h / 2, A[1] * r1])], [N(A), N(B), N(B), N(A)]); if (r1) cara([P([0, h / 2, 0]), P([A[0] * r1, h / 2, A[1] * r1]), P([B[0] * r1, h / 2, B[1] * r1])], g([0, 1, 0])); cara([P([0, -h / 2, 0]), P([B[0] * r0, -h / 2, B[1] * r0]), P([A[0] * r0, -h / 2, A[1] * r0])], g([0, -1, 0])); } };
  mat = 2; cara([[-12, 0, 7], [12, 0, 7], [12, 0, -11], [-12, 0, -11]], [0, 1, 0]);
  for (const [w, d, x, z] of [[24, .35, 0, -11], [.35, 18, -12, -2], [.35, 18, 12, -2]]) { caja(w, 1, d, x, .5, z, 0); caja(w + .16, .1, d + .16, x, 1.05, z, 1); }
  tubo(1.5, 1.5, 2.5, 28, -6.2, 3.6, -7.6, 0, .03); tubo(1.7, 0, .9, 28, -6.2, 5.3, -7.6, 1, .03); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tubo(.08, .08, 2.4, 8, -6.2 + x, 1.2, -7.6 + z, 1, .015);
  caja(4, 3, 3.4, 6.4, 1.5, -7.8, 0, .03); caja(4.5, .2, 3.9, 6.4, 3.1, -7.8, 1); caja(1.1, 2.1, .1, 6, 1.05, -6.06, 1, .015);
  for (const x of [-3, -1.4]) { caja(1.2, .9, .8, x, .55, -9.8, 1); tubo(.32, .32, .06, 18, x, .58, -9.38, 0, .012, true); }
  tubo(.05, .05, 5.4, 8, 3.1, 2.7, -9.4, 1, .012); for (let i = 0; i < 5; i++) caja(1.5 - i * .24, .05, .05, 3.1, 5.2 - i * .36, -9.4, 1, .01);
  for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2 + azar(i) * .08, d = 34 + 60 * azar(i + 100), al = 14 + 44 * azar(i + 200) ** 2, b = 7 + 9 * azar(i + 300); caja(b, al, b, Math.sin(a) * d, al / 2 - 22 + 8 * azar(i + 400), Math.cos(a) * d, 3, d < 60 ? .1 : 0); }
  return { v: Float32Array.from(V), idx: Uint32Array.from(I) };
}
export function gotas(n = 2600) { const o = []; for (let i = 0; o.length < n * 4; i++) { const x = (azar(i * 4 + 1) - .5) * 15, y = azar(i * 4 + 2) * 6.5, z = -8 + azar(i * 4 + 3) * 15.5; if (Math.hypot(x, z) < .75 && y < 2.4) continue; o.push(x, y, z, .6 + azar(i * 4 + 4) * 1.1); } return Float32Array.from(o); }
