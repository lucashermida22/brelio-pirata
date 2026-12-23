// Cuentas de huesos: matrices de 3 filas x 4 (por filas, como las lee el sombreador) y giros en grados.
export const M = Float64Array, G = Math.PI / 180;
export const de = (t = [0, 0, 0], r = [0, 0, 0], e = 1, o = new M(12)) => {      // giro: primero z, luego x, luego y
  const [sx, cx, sy, cy, sz, cz] = [Math.sin(r[0] * G), Math.cos(r[0] * G), Math.sin(r[1] * G), Math.cos(r[1] * G), Math.sin(r[2] * G), Math.cos(r[2] * G)], [a, b, c] = typeof e === 'number' ? [e, e, e] : e;
  o[0] = (cy * cz + sy * sx * sz) * a; o[1] = (-cy * sz + sy * sx * cz) * b; o[2] = sy * cx * c; o[3] = t[0];
  o[4] = cx * sz * a; o[5] = cx * cz * b; o[6] = -sx * c; o[7] = t[1];
  o[8] = (-sy * cz + cy * sx * sz) * a; o[9] = (sy * sz + cy * sx * cz) * b; o[10] = cy * cx * c; o[11] = t[2]; return o;
};
export const por = (a, b, o = new M(12)) => { for (let i = 0; i < 12; i += 4) { const x = a[i], y = a[i + 1], z = a[i + 2]; o[i] = x * b[0] + y * b[4] + z * b[8]; o[i + 1] = x * b[1] + y * b[5] + z * b[9]; o[i + 2] = x * b[2] + y * b[6] + z * b[10]; o[i + 3] = x * b[3] + y * b[7] + z * b[11] + a[i + 3]; } return o; };
export const punto = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
export const rumbo = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[4] * p[0] + m[5] * p[1] + m[6] * p[2], m[8] * p[0] + m[9] * p[1] + m[10] * p[2]];
export const vuelta = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]];      // del mundo a sus ejes (sin tamaño)
export const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mez = (a, b, k) => a + (b - a) * k;
/** Un muelle amortiguado: persigue un valor y se pasa de largo. f: vueltas por segundo; a: 1 no rebota, 0,2 rebota mucho. */
export const muelle = (f = 3, a = 0.35, x = 0) => ({ x, v: 0, va(meta, dt) { const w = 2 * Math.PI * f; this.v += (w * w * (meta - this.x) - 2 * a * w * this.v) * dt; this.x += this.v * dt; return this.x; }, salta(q) { this.x = q; this.v = 0; } });
