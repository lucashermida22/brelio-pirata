// Matemáticas del motor: vectores, matrices (columna-mayor), cuaterniones, curvas y azar con semilla.
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const seg = (t, a, d) => clamp((t - a) / d);
export const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const easeIn = (x) => Math.pow(clamp(x), 3);
export const easeInOut = (x) => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

export const v3 = (x = 0, y = 0, z = 0) => [x, y, z];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---- matrices 4×4 (Float32Array, columna-mayor) ----
export const m4 = () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
export const identity = (m) => { m.fill(0); m[0] = m[5] = m[10] = m[15] = 1; return m; };
export function mulM(o, a, b) {          // o = a·b (o puede ser a o b)
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3], a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7], a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11], a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
  for (let i = 0; i < 16; i += 4) {
    const x = b[i], y = b[i + 1], z = b[i + 2], w = b[i + 3];
    o[i] = a00 * x + a10 * y + a20 * z + a30 * w; o[i + 1] = a01 * x + a11 * y + a21 * z + a31 * w;
    o[i + 2] = a02 * x + a12 * y + a22 * z + a32 * w; o[i + 3] = a03 * x + a13 * y + a23 * z + a33 * w;
  }
  return o;
}
// traslación · rotación (Euler XYZ, R = Rx·Ry·Rz) · escala
export function trs(o, p, r, s) {
  const sx = typeof s === 'number' ? s : s[0], sy = typeof s === 'number' ? s : s[1], sz = typeof s === 'number' ? s : s[2];
  const a = Math.cos(r[0]), b = Math.sin(r[0]), c = Math.cos(r[1]), d = Math.sin(r[1]), e = Math.cos(r[2]), f = Math.sin(r[2]);
  o[0] = c * e * sx; o[1] = (a * f + b * e * d) * sx; o[2] = (b * f - a * e * d) * sx; o[3] = 0;
  o[4] = -c * f * sy; o[5] = (a * e - b * f * d) * sy; o[6] = (b * e + a * f * d) * sy; o[7] = 0;
  o[8] = d * sz; o[9] = -b * c * sz; o[10] = a * c * sz; o[11] = 0;
  o[12] = p[0]; o[13] = p[1]; o[14] = p[2]; o[15] = 1;
  return o;
}
export function fromQT(o, x, y, z, w, tx, ty, tz, s = 1) {
  const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  o[0] = (1 - yy - zz) * s; o[1] = (xy + wz) * s; o[2] = (xz - wy) * s; o[3] = 0;
  o[4] = (xy - wz) * s; o[5] = (1 - xx - zz) * s; o[6] = (yz + wx) * s; o[7] = 0;
  o[8] = (xz + wy) * s; o[9] = (yz - wx) * s; o[10] = (1 - xx - yy) * s; o[11] = 0;
  o[12] = tx; o[13] = ty; o[14] = tz; o[15] = 1;
  return o;
}
export function invert(o, m) {
  const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3], a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7], a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11], a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * d; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * d; o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * d; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * d;
  o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * d; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * d; o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * d; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * d;
  o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * d; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * d; o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * d; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * d;
  o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * d; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * d; o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * d; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * d;
  return o;
}
export function lookAt(o, eye, target, roll = 0, up = [0, 1, 0]) {      // matriz de VISTA
  const z = norm(sub(eye, target)); let x = cross(up, z); if (len(x) < 1e-5) x = [1, 0, 0]; x = norm(x); let y = cross(z, x);
  if (roll) { const c = Math.cos(roll), s = Math.sin(roll), x2 = add(mul(x, c), mul(y, s)); y = add(mul(y, c), mul(x, -s)); x = x2; }
  o[0] = x[0]; o[1] = y[0]; o[2] = z[0]; o[3] = 0; o[4] = x[1]; o[5] = y[1]; o[6] = z[1]; o[7] = 0; o[8] = x[2]; o[9] = y[2]; o[10] = z[2]; o[11] = 0;
  o[12] = -dot(x, eye); o[13] = -dot(y, eye); o[14] = -dot(z, eye); o[15] = 1; return o;
}
export function persp(o, fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2); o.fill(0); o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1; o[14] = 2 * far * near / (near - far); return o;
}
export const xform = (m, p, w = 1) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12] * w, m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13] * w, m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14] * w];

// ---- cuaterniones [x,y,z,w] ----
export const qAxis = (a, r) => { const s = Math.sin(r / 2), n = norm(a); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(r / 2)]; };
export const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qRot = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, mul(t, q[3])), cross(q, t)); };
export const qSlerp = (a, b, k) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } let u = 1 - k, w = k; if (d < .9995) { const o = Math.acos(d), n = Math.sin(o); u = Math.sin(u * o) / n; w = Math.sin(k * o) / n; } const r = [0, 1, 2, 3].map((i) => a[i] * u + b[i] * w * s), l = Math.hypot(...r); return r.map((x) => x / l); };
export const quatM = (o, q, p = [0, 0, 0], s = 1) => fromQT(o, q[0], q[1], q[2], q[3], p[0], p[1], p[2], s);

// ---- curvas ----
// curve(x0, y0, x1, y1, …): suave y monótona por tramos (y puede ser número o [x,y,z])
export function curve(...K) {
  const n = K.length / 2, X = [], Y = []; for (let i = 0; i < n; i++) { X.push(K[i * 2]); Y.push(K[i * 2 + 1]); }
  if (Array.isArray(Y[0])) { const c = Y[0].map((_, j) => curve(...X.flatMap((x, i) => [x, Y[i][j]]))); return (x) => c.map((f) => f(x)); }
  const d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  for (let i = 0; i < n; i++) m.push(n === 1 ? 0 : i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (x) => { if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; let i = 0; while (x > X[i + 1]) i++; const h = X[i + 1] - X[i], t = (x - X[i]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * Y[i] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * Y[i + 1] + (b - a) * h * m[i + 1]; };
}
// spline Catmull-Rom centrípeta por puntos, u en 0..1
export function spline(pts) {
  const n = pts.length - 1;
  return (u) => { const f = clamp(u) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i, g = (k) => pts[clamp(k, 0, n)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    return b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)); };
}

// ---- azar ----
export function rng(seed = 1) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// ruido suave 1D para el pulso de la cámara
export const wobble = (t, s = 0) => { const n = (x) => { const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return lerp(hash(i + s * 17.3), hash(i + 1 + s * 17.3), k) * 2 - 1; }; return n(t) * .6 + n(t * 2.3 + 5) * .28 + n(t * 5.1 + 9) * .12; };

// ---- color ----
export const s2l = (c) => (c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4));
export const hex = (h, k = 1) => { const s = h.replace('#', ''), f = s.length === 3 ? [...s].map((c) => c + c).join('') : s; return [0, 2, 4].map((i) => s2l(parseInt(f.slice(i, i + 2), 16) / 255) * k); };
