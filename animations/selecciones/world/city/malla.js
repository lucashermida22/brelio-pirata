// Constructor de mallas de la ciudad: acumula cuadriláteros, cajas, tubos y revoluciones en una sola geometría
export class Malla {
  constructor() { this.p = []; this.n = []; this.uv = []; this.uv2 = []; this.c = []; this.i = []; this.m = null; this.col = [255, 255, 255, 255]; this.e = [0, .7]; this.nv = 0; }
  // color (0..1 sRGB aprox.) y material: brillo propio, patrón (entero) + aspereza (fracción)
  tinta(hex, brillo = 0, patron = 0, aspereza = .7) {
    const v = parseInt(hex.slice(1), 16);
    this.col = [v >> 16, v >> 8 & 255, v & 255, 255]; this.e = [brillo, patron + Math.min(.99, aspereza)]; return this;
  }
  metal(on = 1) { this.col = [this.col[0], this.col[1], this.col[2], on ? 0 : 255]; return this; }
  // transformación actual: giro en Y + traslación (y opcionalmente una matriz completa)
  en(x = 0, y = 0, z = 0, ry = 0, s = 1) { const c = Math.cos(ry) * s, k = Math.sin(ry) * s; this.m = [c, 0, -k, 0, s, 0, k, 0, c, x, y, z]; return this; }
  matriz(m) { this.m = m; return this; }
  v(x, y, z, nx, ny, nz, u = 0, w = 0, a, b) {
    const m = this.m;
    if (m) {
      const X = m[0] * x + m[3] * y + m[6] * z + m[9], Y = m[1] * x + m[4] * y + m[7] * z + m[10], Z = m[2] * x + m[5] * y + m[8] * z + m[11];
      const A = m[0] * nx + m[3] * ny + m[6] * nz, B = m[1] * nx + m[4] * ny + m[7] * nz, C = m[2] * nx + m[5] * ny + m[8] * nz, l = Math.hypot(A, B, C) || 1;
      this.p.push(X, Y, Z); this.n.push(A / l, B / l, C / l);
    } else { this.p.push(x, y, z); this.n.push(nx, ny, nz); }
    this.uv.push(u, w); this.uv2.push(a ?? this.e[0], b ?? this.e[1]); this.c.push(this.col[0], this.col[1], this.col[2], this.col[3]);
    return this.nv++;
  }
  // cuadrilátero a,b,c,d en sentido antihorario visto desde fuera; r = [u0,v0,u1,v1]
  quad(a, b, c, d, r = [0, 0, 1, 1], nn) {
    let n = nn;
    if (!n) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
    }
    const o = this.nv;
    this.v(a[0], a[1], a[2], n[0], n[1], n[2], r[0], r[1]); this.v(b[0], b[1], b[2], n[0], n[1], n[2], r[2], r[1]);
    this.v(c[0], c[1], c[2], n[0], n[1], n[2], r[2], r[3]); this.v(d[0], d[1], d[2], n[0], n[1], n[2], r[0], r[3]);
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return this;
  }
  // caja centrada en x,z y apoyada en y; caras: sin = letras que se omiten (b = base)
  caja(x, y, z, w, h, d, sin = 'b', r) {
    const a = x - w / 2, b = x + w / 2, c = y, e = y + h, f = z - d / 2, g = z + d / 2;
    if (!sin.includes('f')) this.quad([a, c, g], [b, c, g], [b, e, g], [a, e, g], r || [0, 0, w, h]);
    if (!sin.includes('t')) this.quad([b, c, f], [a, c, f], [a, e, f], [b, e, f], r || [0, 0, w, h]);
    if (!sin.includes('d')) this.quad([b, c, g], [b, c, f], [b, e, f], [b, e, g], r || [0, 0, d, h]);
    if (!sin.includes('i')) this.quad([a, c, f], [a, c, g], [a, e, g], [a, e, f], r || [0, 0, d, h]);
    if (!sin.includes('a')) this.quad([a, e, g], [b, e, g], [b, e, f], [a, e, f], r || [0, 0, w, d]);
    if (!sin.includes('b')) this.quad([a, c, f], [b, c, f], [b, c, g], [a, c, g], r || [0, 0, w, d]);
    return this;
  }
  // barra entre dos puntos; u = metros a lo largo (sirve de fase a las luces)
  barra(a, b, r = .05, k = 4, u0 = 0, r2 = r) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, t = d.map(v => v / L);
    const q = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    let s = [t[1] * q[2] - t[2] * q[1], t[2] * q[0] - t[0] * q[2], t[0] * q[1] - t[1] * q[0]]; const l = Math.hypot(...s); s = s.map(v => v / l);
    const w = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]], o = this.nv;
    for (let j = 0; j <= k; j++) {
      const g = j / k * Math.PI * 2 + Math.PI / k, c = Math.cos(g), e = Math.sin(g), nx = s[0] * c + w[0] * e, ny = s[1] * c + w[1] * e, nz = s[2] * c + w[2] * e;
      this.v(a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, nx, ny, nz, u0, j / k); this.v(b[0] + nx * r2, b[1] + ny * r2, b[2] + nz * r2, nx, ny, nz, u0 + L, j / k);
    }
    for (let j = 0; j < k; j++) { const e = o + j * 2; this.i.push(e, e + 2, e + 1, e + 1, e + 2, e + 3); }
    return this;
  }
  // revolución alrededor de Y: puntos [radio, y]
  torno(x, y, z, pts, k = 16, uk = 1) {
    const o = this.nv, m = pts.length;
    for (let i = 0; i < m; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m - 1, i + 1)]; let nr = b[1] - a[1], ny = a[0] - b[0]; const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
      for (let j = 0; j <= k; j++) { const g = j / k * Math.PI * 2, c = Math.cos(g), s = Math.sin(g); this.v(x + c * pts[i][0], y + pts[i][1], z + s * pts[i][0], c * nr, ny, s * nr, j / k * uk, pts[i][1]); }
    }
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < k; j++) { const a = o + i * (k + 1) + j, b = a + k + 1; this.i.push(a, b, a + 1, a + 1, b, b + 1); }
    return this;
  }
  bola(x, y, z, r, k = 6, f = 4) { const p = []; for (let i = 0; i <= f; i++) { const a = -Math.PI / 2 + i / f * Math.PI; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return this.torno(x, y, z, p, k); }
  // cuadradito que el shader gira hacia la cámara: los cuatro vértices en el mismo punto y la esquina en uv
  cartel(x, y, z) { const o = this.nv; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.v(x, y, z, 0, 0, 1, u, v); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return this; }
  // rejilla de puntos fila×columna -> superficie; g(i,j) devuelve [x,y,z,u,v]
  rejilla(nf, nc, g) {
    const o = this.nv;
    for (let i = 0; i < nf; i++) for (let j = 0; j < nc; j++) { const q = g(i, j); this.v(q[0], q[1], q[2], 0, 1, 0, q[3] || 0, q[4] || 0); }
    for (let i = 0; i < nf - 1; i++) for (let j = 0; j < nc - 1; j++) { const a = o + i * nc + j, b = a + nc; this.i.push(a, a + 1, b, a + 1, b + 1, b); }
    return this;
  }
  get tris() { return this.i.length / 3; }
  datos() {
    return { position: new Float32Array(this.p), normal: new Float32Array(this.n), uv: new Float32Array(this.uv), uv2: new Float32Array(this.uv2),
      color: new Uint8Array(this.c), index: this.nv > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i) };
  }
}

// normales con aristas: promedia solo las caras vecinas que forman menos de `grados`
export function aristas(d, grados = 38) {
  const { position: P, index: I } = d, nt = I.length / 3, fn = new Float32Array(nt * 3), por = new Map(), cl = Math.cos(grados * Math.PI / 180);
  const key = v => Math.round(P[v * 3] * 500) + '_' + Math.round(P[v * 3 + 1] * 500) + '_' + Math.round(P[v * 3 + 2] * 500);
  for (let t = 0; t < nt; t++) {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    fn[t * 3] = uy * vz - uz * vy; fn[t * 3 + 1] = uz * vx - ux * vz; fn[t * 3 + 2] = ux * vy - uy * vx;
    for (let k = 0; k < 3; k++) { const q = key(I[t * 3 + k]); let l = por.get(q); if (!l) por.set(q, l = []); l.push(t); }
  }
  const out = { position: new Float32Array(nt * 9), normal: new Float32Array(nt * 9), uv: new Float32Array(nt * 6), uv2: new Float32Array(nt * 6), color: new Uint8Array(nt * 12) };
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
    const v = I[t * 3 + k], o = t * 3 + k, ax = fn[t * 3], ay = fn[t * 3 + 1], az = fn[t * 3 + 2], al = Math.hypot(ax, ay, az) || 1; let x = 0, y = 0, z = 0;
    for (const q of por.get(key(v))) { const bx = fn[q * 3], by = fn[q * 3 + 1], bz = fn[q * 3 + 2], bl = Math.hypot(bx, by, bz) || 1; if ((ax * bx + ay * by + az * bz) / (al * bl) >= cl) { x += bx; y += by; z += bz; } }
    const l = Math.hypot(x, y, z) || 1;
    out.position.set([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], o * 3); out.normal.set([x / l, y / l, z / l], o * 3);
    out.uv.set([d.uv[v * 2], d.uv[v * 2 + 1]], o * 2); out.uv2.set([d.uv2[v * 2], d.uv2[v * 2 + 1]], o * 2);
    for (let c = 0; c < 4; c++) out.color[o * 4 + c] = d.color[v * 4 + c];
  }
  return out;
}

// azar repetible
export const azar = s => { let a = s >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
// matriz por columnas: giro en Y, escala y posición
export function pon(out, i, x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) {
  const c = Math.cos(ry), s = Math.sin(ry), o = i * 16;
  out[o] = c * sx; out[o + 1] = 0; out[o + 2] = -s * sx; out[o + 3] = 0; out[o + 4] = 0; out[o + 5] = sy; out[o + 6] = 0; out[o + 7] = 0;
  out[o + 8] = s * sz; out[o + 9] = 0; out[o + 10] = c * sz; out[o + 11] = 0; out[o + 12] = x; out[o + 13] = y; out[o + 14] = z; out[o + 15] = 1;
}
// lista de instancias que crece y se convierte en arrays
export class Copias {
  constructor() { this.m = []; this.d = []; this.n = 0; this.r = [1e9, -1e9, 1e9, -1e9]; }
  add(x, y, z, ry, s, a = 0, b = 0, c = 0, d = 0) {
    const t = new Array(16); if (Array.isArray(s)) pon(t, 0, x, y, z, ry, s[0], s[1], s[2]); else pon(t, 0, x, y, z, ry, s);
    for (const v of t) this.m.push(v); this.d.push(a, b, c, d); this.n++;
    const r = this.r; if (x < r[0]) r[0] = x; if (x > r[1]) r[1] = x; if (z < r[2]) r[2] = z; if (z > r[3]) r[3] = z;
  }
  get inst() { return new Float32Array(this.m); }
  get data() { return new Float32Array(this.d); }
  // esfera que envuelve todas las copias, en el espacio del objeto padre
  esfera(margen, y = 0) { const r = this.r; return [(r[0] + r[1]) / 2, y, (r[2] + r[3]) / 2, Math.hypot(r[1] - r[0], r[3] - r[2]) / 2 + margen]; }
}

// una sola copia en su sitio: así lo suelto usa el mismo programa que lo instanciado (menos shaders que compilar)
export const una = (a = 0, b = 0, c = 0, d = 0) => ({ instances: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), inst: new Float32Array([a, b, c, d]), count: 1 });
