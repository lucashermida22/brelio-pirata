// Piezas de geometría que faltan en engine/shapes.js. Solo cuentas: valen para cualquier motor y para Node.
import { box, cylinder, sphere, lathe, tube, torus, extrude, grid, merge, transform, normals } from '../../selecciones/engine/shapes.js';
import { m4, trs, fromQT, norm, sub, cross, spline } from '../../selecciones/engine/math.js';
export { box, cylinder, sphere, lathe, tube, torus, extrude, grid, merge, transform, spline };

export const pon = (g, p = [0, 0, 0], r = [0, 0, 0], s = 1) => transform(g, trs(m4(), p, r, s));
export const espejo = (g) => transform(g, trs(m4(), [0, 0, 0], [0, 0, 0], [-1, 1, 1]));
export const dos = (g) => merge([g, espejo(g)]);
// gira +Y hacia d y lleva el origen a p
export function apunta(g, p, d) {
  d = norm(d); const c = d[1], a = cross([0, 1, 0], d), w = Math.sqrt(Math.max(0, (1 + c) / 2)); let q;
  if (w < 1e-4) q = [1, 0, 0, 0]; else q = [a[0] / (2 * w), a[1] / (2 * w), a[2] / (2 * w), w];
  return transform(g, fromQT(m4(), ...q, ...p));
}
export const palo = (a, b, r0, r1 = r0, s = 16) => { const d = sub(b, a); return apunta(cylinder(r0, r1, Math.hypot(...d), s), a.map((v, i) => (v + b[i]) / 2), d); };
export const curva = (pts, r, s = 12, n = pts.length * 8) => { const c = spline(pts); return tube(Array.from({ length: n + 1 }, (_, i) => c(i / n)), r, s); };
// caja de cantos redondos
export function bloque(w, h, d, r = .01, n = 6) {
  const g = sphere(1, n * 4, n * 2), P = g.position, N = g.normal, H = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < P.length; i++) { const v = Math.abs(N[i]) < 1e-6 ? 0 : N[i]; P[i] = Math.sign(v) * H[i % 3] + v * r; }
  return g;
}
// carcasa: f(v) → { c:[x,y,z], w, up, down, e } a lo largo de Z; sección de superelipse
export function carcasa(nv, nu, f) {
  return cierra(grid(nu, nv, (u, v) => { const s = f(v), a = u * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), k = 2 / (s.e || 2), p = (x) => Math.sign(x) * Math.abs(x) ** k; return [s.c[0] + s.w * p(C), s.c[1] + (S > 0 ? s.up : s.down) * p(S), s.c[2]]; }, { closeU: true }));
}
// deja las caras hacia fuera: mira el signo del volumen y que las normales vayan con él
export function cierra(g) {
  const P = g.position, I = g.index; let V = 0; const c = [0, 0, 0]; for (let i = 0; i < P.length; i++) c[i % 3] += P[i] / (P.length / 3);
  for (let t = 0; t < I.length; t += 3) { const [a, b, d] = [0, 1, 2].map((k) => [0, 1, 2].map((j) => P[I[t + k] * 3 + j] - c[j])), x = cross(b, d); V += a[0] * x[0] + a[1] * x[1] + a[2] * x[2]; }
  let ix = I; if (V < 0) { ix = I.slice(); for (let t = 0; t < ix.length; t += 3) { const k = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = k; } }
  const F = normals(P, ix), N = g.normal ? g.normal.slice() : F; let s = 0; for (let i = 0; i < N.length; i++) s += N[i] * F[i]; if (s < 0) for (let i = 0; i < N.length; i++) N[i] = -N[i];
  return { ...g, index: ix, normal: N };
}
