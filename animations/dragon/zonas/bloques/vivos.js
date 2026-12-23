// Lo que se mueve en el mundo de cubos: caras sueltas con el mismo formato que las del mundo (tools/malla.mjs), rehechas en cada fotograma.
// Pasan por las mismas sombras, luz y agua que los bloques. Guarda las del fotograma anterior para el antialias en el tiempo.
const ANCHO = 2048
export class Vivos {
  /** max: caras; claro: van en la pasada de cristales */
  constructor(gl, max, { claro = false, x = 0, z = 0 } = {}) {
    this.gl = gl; this.max = max; this.claro = claro; this.b = new ArrayBuffer(Math.ceil(max / ANCHO) * ANCHO * 32); this.v = new DataView(this.b); this.u = new Uint32Array(this.b); this.n = 0; this.antes = 0
    this.t = [0, 1].map(() => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, ANCHO * 2, Math.ceil(max / ANCHO)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t })
    this.g = { x, z, y0: 0, y1: 320, n: 0, nt: 0, nd: [0, 0, 0, 0, 0, 0, 0, 0, 0], o: 0, vivo: true, b: this.t[0], b0: this.t[1] }
  }
  empieza() { this.n = 0 }
  /** p: esquina, u y v: lados (en bloques), uv: [u0, v0, u1, v1] en dieciseisavos, col: [r, g, b] de 0 a 255 */
  cara(p, u, v, capa, uv = [0, 0, 16, 16], col = [255, 255, 255], fl = 0, luz = 240) {
    if (this.n >= this.max) return; const o = this.n++ * 32, d = this.v, c = q => Math.max(-127, Math.min(127, Math.round(q * 64)))
    d.setInt16(o, Math.round((p[0] - this.g.x) * 64), true); d.setInt16(o + 2, Math.round(p[1] * 64), true); d.setInt16(o + 4, Math.round((p[2] - this.g.z) * 64), true)
    for (let i = 0; i < 3; i++) { d.setInt8(o + 6 + i, c(u[i])); d.setInt8(o + 9 + i, c(v[i])); d.setUint8(o + 18 + i, col[i]) }
    for (let i = 0; i < 4; i++) { d.setUint8(o + 12 + i, Math.round(uv[i] * 8)); d.setUint8(o + 22 + i, luz); d.setUint8(o + 26 + i, 255) }
    d.setUint16(o + 16, capa, true); d.setUint8(o + 21, fl); d.setUint16(o + 30, 0xfe8c, true)
  }
  /** Cubo de centro c y ejes X, Y, Z (cada uno con el largo del lado). capas: una, o [abajo, arriba, lados]. */
  cubo(c, X, Y, Z, capas, col, fl, luz, solo = 63) {
    const [a, b, l] = Array.isArray(capas) ? capas : [capas, capas, capas], e = (x, y, z) => [0, 1, 2].map(i => c[i] + X[i] * x + Y[i] * y + Z[i] * z), m = q => q.map(k => -k), U = [0, 0, 16, 16], k = .5
    if (solo & 1) this.cara(e(-k, -k, k), X, m(Z), a, U, col, fl, luz); if (solo & 2) this.cara(e(-k, k, -k), X, Z, b, U, col, fl, luz)
    if (solo & 4) this.cara(e(k, k, -k), m(X), m(Y), l, U, col, fl, luz); if (solo & 8) this.cara(e(-k, k, k), X, m(Y), l, U, col, fl, luz)
    if (solo & 16) this.cara(e(-k, k, -k), Z, m(Y), l, U, col, fl, luz); if (solo & 32) this.cara(e(k, k, k), m(Z), m(Y), l, U, col, fl, luz)
  }
  nada(n) { while (this.n < n) this.cara([0, -400, 0], [0, 0, 0], [0, 0, 0], 0) }      // rellena para que cada cara conserve su número
  /** otro: Vivos con estas mismas caras donde estaban en el fotograma anterior */
  acaba(otro) {
    const { gl, g } = this, f = Math.ceil(Math.max(this.n, 1) / ANCHO);[g.b, g.b0] = [g.b0, g.b]; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, g.b); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ANCHO * 2, f, gl.RGBA_INTEGER, gl.UNSIGNED_INT, this.u, 0)
    if (otro) { gl.bindTexture(gl.TEXTURE_2D, g.b0); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ANCHO * 2, f, gl.RGBA_INTEGER, gl.UNSIGNED_INT, otro.u, 0); this.antes = this.n }
    g.nuevo = this.antes !== this.n; this.antes = this.n; if (this.claro) g.nt = this.n; else { g.n = this.n; g.nd[6] = this.n }
  }
}

// ---------- figuras de cajas, como las del juego ----------
export const giro = (x, y, z) => { const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)]; return [c * e, c * f, -d, b * d * e - a * f, b * d * f + a * e, b * c, a * d * e + b * f, a * d * f - b * e, a * c] }      // en columnas: Rz · Ry · Rx
export const por3 = (A, B) => { const r = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) r.push(A[i] * B[j * 3] + A[3 + i] * B[j * 3 + 1] + A[6 + i] * B[j * 3 + 2]); return r }
export const ap = (A, v) => [0, 1, 2].map(i => A[i] * v[0] + A[3 + i] * v[1] + A[6 + i] * v[2])
/** Corta de una lámina las seis caras de una caja del juego: tex (u, v), tamaño [w, h, d]. */
export function recorta(img, [u, v], [w, h, d], capaNueva) {
  const saca = (x0, y0, a, b) => { const r = new Uint8Array(1024); for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) { const o = ((y0 + y) * img.w + x0 + x) * 4; r.set(img.d.subarray(o, o + 4), (y * 16 + x) * 4) } return [capaNueva(r), a, b] }
  return { der: saca(u, v + d, d, h), frente: saca(u + d, v + d, w, h), izq: saca(u + d + w, v + d, d, h), atras: saca(u + 2 * d + w, v + d, w, h), arriba: saca(u + d, v, w, d), abajo: saca(u + d + w, v, w, d) }
}
/** Pinta una figura. partes: [{ eje, giro: [x, y, z], cajas: [{ min, tam, infla, caras }] }] en dieciseisavos con la y hacia abajo y el suelo en 24, mirando a −z. */
export function figura(vivos, partes, { p, R, luz = 240, col, escala = 1 }) {
  const pon = (A, o, q) => { const m = [0, 1, 2].map(i => o[i]), r = ap(A, q).map((v, i) => v + m[i]); return ap(R, [-r[0], 24 - r[1], r[2]].map(v => v * escala / 16)).map((v, i) => v + p[i]) }
  for (const q of partes) { const A = giro(...(q.giro || [0, 0, 0])); for (const c of q.cajas) {
    const f = c.infla || 0, a = c.min.map(v => v - f), b = c.min.map((v, i) => v + c.tam[i] + f), [x0, y0, z0] = a, [x1, y1, z1] = b
    for (const [n, p0, p1, p2] of [['frente', [x0, y0, z0], [x1, y0, z0], [x0, y1, z0]], ['der', [x0, y0, z1], [x0, y0, z0], [x0, y1, z1]], ['izq', [x1, y0, z0], [x1, y0, z1], [x1, y1, z0]], ['atras', [x1, y0, z1], [x0, y0, z1], [x1, y1, z1]], ['arriba', [x0, y0, z1], [x1, y0, z1], [x0, y0, z0]], ['abajo', [x0, y1, z0], [x1, y1, z0], [x0, y1, z1]]]) {
      const P = pon(A, q.eje, p0), U = pon(A, q.eje, p1).map((v, i) => v - P[i]), V = pon(A, q.eje, p2).map((v, i) => v - P[i]), [capa, w, h] = c.caras[n]; vivos.cara(P, U, V, capa, [0, 0, w, h], col, 32, luz) }
  } }
}
