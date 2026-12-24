// Matrices en columnas (como WGSL). Profundidad al revés: 1 cerca, 0 lejos.
export const v = {
  mas: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  menos: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  por: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  punto: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cruz: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norma: (a) => v.por(a, 1 / (Math.hypot(...a) || 1)),
  mezcla: (a, b, k) => a.map((x, i) => x + (b[i] - x) * k),
};

export function mult(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}

/** Cámara: ejes, y las matrices con y sin el temblor del suavizado. giro: alabeo en radianes. */
export function camara({ pos, target, fov, near, far, giro: al = 0 }, aspecto, tiembla = [0, 0]) {
  const f = v.norma(v.menos(target, pos)), r = v.norma(v.cruz(f, [Math.sin(al), Math.cos(al), 0])), u = v.cruz(r, f);
  const ty = Math.tan((fov * Math.PI) / 360), tx = ty * aspecto;
  const vista = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -v.punto(r, pos), -v.punto(u, pos), v.punto(f, pos), 1]);
  const proy = (jx, jy) => new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, -jx, -jy, near / (far - near), -1, 0, 0, (far * near) / (far - near), 0]);
  return { pos, f, r, u, tx, ty, vp: mult(proy(...tiembla), vista), vpN: mult(proy(0, 0), vista) };
}

/** Proyección plana mirando desde el sol: ejes X, Y, L y sus topes. */
export function plana(X, Y, L, x, y, z) {
  const sx = 2 / (x[1] - x[0]), sy = 2 / (y[1] - y[0]), sz = 1 / (z[1] - z[0]);
  return new Float32Array([X[0] * sx, Y[0] * sy, L[0] * sz, 0, X[1] * sx, Y[1] * sy, L[1] * sz, 0, X[2] * sx, Y[2] * sy, L[2] * sz, 0,
    -(x[0] + x[1]) / 2 * sx, -(y[0] + y[1]) / 2 * sy, -z[0] * sz, 1]);
}

/** Matriz de un hueso a partir de posición, giro y tamaño. */
export function trs(t, q, s) {
  const [x, y, z, w] = q;
  return new Float32Array([
    (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
    2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
    t[0], t[1], t[2], 1]);
}

export function giro(a, b, k) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = d < 0 ? -1 : 1; d *= s;
  let ka = 1 - k, kb = k;
  if (d < 0.9995) { const o = Math.acos(d), n = Math.sin(o); ka = Math.sin(ka * o) / n; kb = Math.sin(k * o) / n; }
  kb *= s; const x = a[0] * ka + b[0] * kb, y = a[1] * ka + b[1] * kb, z = a[2] * ka + b[2] * kb, w = a[3] * ka + b[3] * kb, l = Math.sqrt(x * x + y * y + z * z + w * w);
  return [x / l, y / l, z / l, w / l];
}
