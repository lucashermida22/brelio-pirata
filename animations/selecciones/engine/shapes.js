// Geometría procedural: todo devuelve { position, normal, uv, index, color? } listo para E.geo().
import { xform, norm, sub, cross, add, mul, dot } from './math.js';
const out = (p, n, u, i, c) => ({ position: new Float32Array(p), normal: n ? new Float32Array(n) : undefined, uv: u ? new Float32Array(u) : undefined, index: new Uint32Array(i), color: c });

export function grid(nu, nv, fn, { flip = false, closeU = false } = {}) {     // fn(u,v) → [x,y,z] · normales por diferencias
  const p = [], uv = [], ix = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...fn(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; flip ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c); }
  const g = out(p, null, uv, ix); g.normal = normals(g.position, g.index);
  if (closeU) for (let j = 0; j <= nv; j++) { const a = (j * (nu + 1)) * 3, b = a + nu * 3; for (let k = 0; k < 3; k++) { const s = g.normal[a + k] + g.normal[b + k]; g.normal[a + k] = g.normal[b + k] = s; } }
  return g;
}
export function normals(P, I) {
  const N = new Float32Array(P.length);
  for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; } }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return N;
}
export function plane(w = 1, d = 1, nx = 1, nz = 1) {      // en XZ, mirando a +Y
  const p = [], n = [], u = [], ix = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { p.push((i / nx - .5) * w, 0, (j / nz - .5) * d); n.push(0, 1, 0); u.push(i / nx, j / nz); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1; ix.push(a, c, b, b, c, c + 1); }
  return out(p, n, u, ix);
}
export function card(w = 1, h = 1, nx = 1, ny = 1) {       // en XY, mirando a +Z, uv con v hacia abajo
  const p = [], n = [], u = [], ix = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { p.push((i / nx - .5) * w, (.5 - j / ny) * h, 0); n.push(0, 0, 1); u.push(i / nx, j / ny); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1; ix.push(a, c, b, b, c, c + 1); }
  return out(p, n, u, ix);
}
export function box(w = 1, h = 1, d = 1) {
  const f = [[[1, 0, 0], [0, 0, -1], d, h, w], [[-1, 0, 0], [0, 0, 1], d, h, w], [[0, 0, 1], [1, 0, 0], w, h, d], [[0, 0, -1], [-1, 0, 0], w, h, d], [[0, 1, 0], [1, 0, 0], w, d, h], [[0, -1, 0], [1, 0, 0], w, d, h]];
  const p = [], n = [], u = [], ix = [];
  f.forEach(([N, U, a, b, c], k) => { const V = cross(N, U); [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([x, y], q) => { for (let i = 0; i < 3; i++) p.push(N[i] * c / 2 + U[i] * x * a / 2 + V[i] * y * b / 2); n.push(...N); u.push((x + 1) / 2, (1 - y) / 2); }); const o = k * 4; ix.push(o, o + 2, o + 1, o, o + 3, o + 2); });
  return out(p, n, u, ix);
}
export function lathe(pts, s = 32, arc = Math.PI * 2) {    // pts [[r,y],…] de abajo arriba
  const g = grid(s, pts.length - 1, (u, v) => { const [r, y] = pts[Math.round(v * (pts.length - 1))], a = u * arc; return [Math.sin(a) * r, y, Math.cos(a) * r]; }, { closeU: arc > 6.28 });
  for (let i = 0; i < g.normal.length; i += 3) { const l = Math.hypot(g.normal[i], g.normal[i + 1], g.normal[i + 2]) || 1; g.normal[i] /= l; g.normal[i + 1] /= l; g.normal[i + 2] /= l; }
  return g;
}
export function cylinder(r0 = .5, r1 = r0, h = 1, s = 24, caps = true) {      // r0 abajo, r1 arriba, centrado en y=0
  const side = lathe([[r0, -h / 2], [r1, h / 2]], s); if (!caps) return side;
  const cap = (r, y, up) => { const p = [0, y, 0], n = [0, up, 0], u = [.5, .5], ix = []; for (let i = 0; i <= s; i++) { const a = i / s * Math.PI * 2; p.push(Math.sin(a) * r, y, Math.cos(a) * r); n.push(0, up, 0); u.push(.5 + Math.sin(a) / 2, .5 + Math.cos(a) / 2); if (i < s) up > 0 ? ix.push(0, i + 1, i + 2) : ix.push(0, i + 2, i + 1); } return out(p, n, u, ix); };
  return merge([side, r1 > 0 && cap(r1, h / 2, 1), r0 > 0 && cap(r0, -h / 2, -1)].filter(Boolean));
}
export function sphere(r = .5, s = 32, t = 16) {
  const p = [], n = [], u = [], ix = [];
  for (let j = 0; j <= t; j++) for (let i = 0; i <= s; i++) { const a = i / s * Math.PI * 2, b = j / t * Math.PI, x = Math.sin(b) * Math.sin(a), y = Math.cos(b), z = Math.sin(b) * Math.cos(a); p.push(x * r, y * r, z * r); n.push(x, y, z); u.push(i / s, j / t); }
  for (let j = 0; j < t; j++) for (let i = 0; i < s; i++) { const a = j * (s + 1) + i, b = a + 1, c = a + s + 1; ix.push(a, c, b, b, c, c + 1); }
  return out(p, n, u, ix);
}
export function torus(R = 1, r = .2, s = 48, t = 12) {     // tumbado en XZ
  const g = grid(s, t, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2; return [Math.sin(a) * (R + r * Math.cos(b)), r * Math.sin(b), Math.cos(a) * (R + r * Math.cos(b))]; });
  for (let j = 0; j <= t; j++) for (let i = 0; i <= s; i++) { const a = i / s * Math.PI * 2, b = j / t * Math.PI * 2, k = (j * (s + 1) + i) * 3; g.normal[k] = Math.sin(a) * Math.cos(b); g.normal[k + 1] = Math.sin(b); g.normal[k + 2] = Math.cos(a) * Math.cos(b); }
  return g;
}
// perfil 2D ([[x,y],…]) barrido por un camino 3D ([[x,y,z],…]), con marco de transporte paralelo
export function sweep(profile, path, { closed = false, scale = null, up = [0, 1, 0] } = {}) {
  const n = path.length, m = profile.length, p = [], u = [], ix = []; let L = 0;
  let T0 = norm(sub(path[1], path[0])), B = norm(cross(Math.abs(dot(T0, up)) > .99 ? [1, 0, 0] : up, T0)), N = cross(T0, B);
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], T = norm(sub(b, a)); B = norm(sub(B, mul(T, dot(B, T)))); N = cross(T, B);
    if (i) L += Math.hypot(...sub(path[i], path[i - 1])); const s = scale ? scale(i / (n - 1)) : 1;
    for (let j = 0; j <= m - (closed ? 0 : 1); j++) { const q = profile[j % m]; p.push(...add(path[i], add(mul(B, q[0] * s), mul(N, q[1] * s)))); u.push(j / m, L); }
  }
  const w = closed ? m + 1 : m; for (let i = 0; i < n - 1; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + 1, c = a + w; ix.push(a, b, c, b, c + 1, c); }
  const g = out(p, null, u, ix); g.normal = normals(g.position, g.index); return g;
}
export const tube = (path, r = .05, s = 8) => {
  const g = sweep(Array.from({ length: s }, (_, i) => [Math.cos(i / s * 2 * Math.PI) * r, Math.sin(i / s * 2 * Math.PI) * r]), path, { closed: true });
  const w = s + 1; for (let i = 0; i < path.length; i++) for (let k = 0; k < 3; k++) { const a = (i * w) * 3 + k, b = a + s * 3, m = g.normal[a] + g.normal[b]; g.normal[a] = g.normal[b] = m; }   // costura
  for (let i = 0; i < g.normal.length; i += 3) { const l = Math.hypot(g.normal[i], g.normal[i + 1], g.normal[i + 2]) || 1; g.normal[i] /= l; g.normal[i + 1] /= l; g.normal[i + 2] /= l; }
  return g;
};
// triangulación por orejas de un polígono simple [[x,y],…]
export function triangulate(P) {
  let I = P.map((_, i) => i); const A = P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0); if (A < 0) I.reverse();
  const T = [], cr = (a, b, c) => (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]); let guard = 0;
  while (I.length > 3 && guard++ < 9999) { let ok = false; for (let i = 0; i < I.length; i++) { const a = I[(i + I.length - 1) % I.length], b = I[i], c = I[(i + 1) % I.length]; if (cr(a, b, c) <= 0) continue; if (I.some((k) => k !== a && k !== b && k !== c && cr(a, b, k) >= 0 && cr(b, c, k) >= 0 && cr(c, a, k) >= 0)) continue; T.push(a, b, c); I.splice(i, 1); ok = true; break; } if (!ok) break; }
  if (I.length === 3) T.push(...I); return T;
}
export function extrude(P, depth = 1) {      // polígono XY → sólido centrado en z
  const p = [], n = [], u = [], ix = [], m = P.length, T = triangulate(P), z = depth / 2, ccw = P.reduce((s, q, i) => { const r = P[(i + 1) % m]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) > 0;
  P.forEach((q) => { p.push(q[0], q[1], z); n.push(0, 0, 1); u.push(q[0], q[1]); }); P.forEach((q) => { p.push(q[0], q[1], -z); n.push(0, 0, -1); u.push(q[0], q[1]); });
  for (let i = 0; i < T.length; i += 3) ix.push(T[i], T[i + 1], T[i + 2], T[i] + m, T[i + 2] + m, T[i + 1] + m);
  for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % m], d = norm([(b[1] - a[1]) * (ccw ? 1 : -1), (a[0] - b[0]) * (ccw ? 1 : -1), 0]), o = p.length / 3; p.push(a[0], a[1], z, b[0], b[1], z, b[0], b[1], -z, a[0], a[1], -z); for (let k = 0; k < 4; k++) n.push(...d); u.push(0, 0, 1, 0, 1, 1, 0, 1); ccw ? ix.push(o, o + 2, o + 1, o, o + 3, o + 2) : ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  return out(p, n, u, ix);
}
export function transform(g, m) {      // copia transformada (m4)
  const P = new Float32Array(g.position.length), N = g.normal && new Float32Array(g.normal.length);
  const s = [0, 4, 8].map((c) => m[c] * m[c] + m[c + 1] * m[c + 1] + m[c + 2] * m[c + 2]);
  for (let i = 0; i < P.length; i += 3) { const x = g.position[i], y = g.position[i + 1], z = g.position[i + 2]; P[i] = m[0] * x + m[4] * y + m[8] * z + m[12]; P[i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; P[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    if (N) { const a = g.normal[i] / s[0], b = g.normal[i + 1] / s[1], c = g.normal[i + 2] / s[2], X = m[0] * a + m[4] * b + m[8] * c, Y = m[1] * a + m[5] * b + m[9] * c, Z = m[2] * a + m[6] * b + m[10] * c, l = Math.hypot(X, Y, Z) || 1; N[i] = X / l; N[i + 1] = Y / l; N[i + 2] = Z / l; } }
  const det = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]); let I = g.index;
  if (det < 0) { I = I.slice(); for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } }
  return { ...g, position: P, normal: N, index: I };
}
export function paint(g, c, a = 1) { const n = g.position.length / 3, C = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { C[i * 4] = c[0] * 255; C[i * 4 + 1] = c[1] * 255; C[i * 4 + 2] = c[2] * 255; C[i * 4 + 3] = a * 255; } return { ...g, color: C }; }
export function merge(L) {
  const nv = L.reduce((s, g) => s + g.position.length / 3, 0), ni = L.reduce((s, g) => s + g.index.length, 0), hc = L.some((g) => g.color), hu = L.some((g) => g.uv), h2 = L.some((g) => g.uv2);
  const r = { position: new Float32Array(nv * 3), normal: new Float32Array(nv * 3), index: new Uint32Array(ni) }; if (hu) r.uv = new Float32Array(nv * 2); if (h2) r.uv2 = new Float32Array(nv * 2); if (hc) r.color = new Uint8Array(nv * 4).fill(255);
  let v = 0, i = 0; for (const g of L) { r.position.set(g.position, v * 3); r.normal.set(g.normal || normals(g.position, g.index), v * 3); if (g.uv) r.uv.set(g.uv, v * 2); if (g.uv2) r.uv2.set(g.uv2, v * 2); if (g.color) r.color.set(g.color, v * 4); for (let k = 0; k < g.index.length; k++) r.index[i + k] = g.index[k] + v; v += g.position.length / 3; i += g.index.length; }
  return r;
}
// normales suaves uniendo vértices en la misma posición (ángulo máximo en grados)
export function smoothNormals(g, deg = 180) {
  const P = g.position, F = normals(P, g.index), map = new Map(), n = P.length / 3, N = new Float32Array(P.length), c = Math.cos(deg * Math.PI / 180);
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 1e4)},${Math.round(P[i * 3 + 1] * 1e4)},${Math.round(P[i * 3 + 2] * 1e4)}`; (map.get(k) || map.set(k, []).get(k)).push(i); }
  for (const L of map.values()) for (const i of L) { let x = 0, y = 0, z = 0; for (const j of L) if (F[i * 3] * F[j * 3] + F[i * 3 + 1] * F[j * 3 + 1] + F[i * 3 + 2] * F[j * 3 + 2] >= c - 1e-4) { x += F[j * 3]; y += F[j * 3 + 1]; z += F[j * 3 + 2]; } const l = Math.hypot(x, y, z) || 1; N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l; }
  return { ...g, normal: N };
}
export const at = (g, x, y, z) => { const m = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); return transform(g, m); };
export { xform };
