// Geometría del estadio (números, sin motor). Convenio de los ejes locales: x = metros a lo largo de la curva,
// y = altura, z = d (metros hacia fuera). En u=0 coincide con el mundo (x, y, z-42).
// Colores: rgb guardado como raíz del valor lineal; alfa = oclusión ambiental.
import { at, atS, uOfS, lenAt, rand, seatShade, TIERS, ROW, SECTIONS, AISLE, HOLES, rowY, rowD, rowSpans, seatsIn, aisleU } from './seats.js';

// Tipos de superficie del material «estructura» (van en uv2.x; uv2.y es su parámetro)
export const K = { CONC: 0, METAL: 1, PANEL: 2, GLOW: 3, TEAM: 4, TREAD: 5, VINYL: 6, PAVE: 7, STEP: 8, CREST: 9, RUBBER: 10 };

export class Mesh {
  constructor() { this.p = []; this.n = []; this.t = []; this.t2 = []; this.c = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(x, y, z, nx, ny, nz, u, v, a, b, c, ao) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.t.push(u, v); this.t2.push(a, b);
    this.c.push(Math.sqrt(c[0]) * 255, Math.sqrt(c[1]) * 255, Math.sqrt(c[2]) * 255, ao * 255);
    return this.p.length / 3 - 1;
  }
  /** Cuadrilátero a,b,c,d en sentido antihorario visto de frente. uv: [u0,v0,u1,v1] de a hacia c. */
  quad(a, b, c, d, { id = 0, k = 0, col = GREY, ao = 1, uv = null, aos = null } = {}) {
    let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    if (ux * ux + uy * uy + uz * uz < 1e-10) { ux = c[0] - a[0]; uy = c[1] - a[1]; uz = c[2] - a[2]; }
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const w = Math.hypot(ux, uy, uz), h = Math.hypot(vx, vy, vz);
    const [u0, v0, u1, v1] = uv || [0, 0, w, h], A = aos || [ao, ao, ao, ao];
    const i = this.vert(...a, nx, ny, nz, u0, v0, id, k, col, A[0]);
    this.vert(...b, nx, ny, nz, u1, v0, id, k, col, A[1]);
    this.vert(...c, nx, ny, nz, u1, v1, id, k, col, A[2]);
    this.vert(...d, nx, ny, nz, u0, v1, id, k, col, A[3]);
    this.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
    return this;
  }
  /** Caja con esquina mínima y máxima; `skip` quita caras ('x-','x+','y-','y+','z-','z+'). */
  box(x0, y0, z0, x1, y1, z1, o = {}, skip = '') {
    const f = (n, a, b, c, d, w, h, uo = 0, vo = 0) => { if (!skip.includes(n)) this.quad(a, b, c, d, { ...o, uv: o.uv || [uo, vo, uo + w, vo + h] }); };
    const X = x1 - x0, Y = y1 - y0, Z = z1 - z0;
    f('z+', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], X, Y, x0, y0);
    f('z-', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], X, Y, -x1, y0);
    f('x+', [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], Z, Y, -z1, y0);
    f('x-', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], Z, Y, z0, y0);
    f('y+', [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], X, Z, x0, -z1);
    f('y-', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], X, Z, x0, z0);
    return this;
  }
  /** Tubo recto de a a b. */
  bar(a, b, r, seg = 6, o = {}, r1 = r) {
    const { id = K.METAL, k = 0.6, col = STEEL, ao = 1 } = o;
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
    let ux = Math.abs(dy) > 0.9 ? 1 : 0, uy = ux ? 0 : 1, uz = 0;
    let ax = uy * dz - uz * dy, ay = uz * dx - ux * dz, az = ux * dy - uy * dx; const l = Math.hypot(ax, ay, az); ax /= l; ay /= l; az /= l;
    const bx = dy * az - dz * ay, by = dz * ax - dx * az, bz = dx * ay - dy * ax, s = this.count;
    for (let j = 0; j <= seg; j++) {
      const t = (j / seg) * Math.PI * 2, c = Math.cos(t), q = Math.sin(t), nx = ax * c + bx * q, ny = ay * c + by * q, nz = az * c + bz * q;
      this.vert(a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, nx, ny, nz, j / seg, 0, id, k, col, ao);
      this.vert(b[0] + nx * r1, b[1] + ny * r1, b[2] + nz * r1, nx, ny, nz, j / seg, L, id, k, col, ao);
    }
    for (let j = 0; j < seg; j++) { const q = s + j * 2; this.i.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    return this;
  }
  path(pts, r, seg, o) { for (let i = 0; i + 1 < pts.length; i++) this.bar(pts[i], pts[i + 1], r, seg, o); return this; }
  /** Disco mirando a la dirección n. */
  disc(c, n, r, seg, o = {}) {
    const { id = K.METAL, k = 0, col = STEEL, ao = 1 } = o, L = Math.hypot(...n), d = n.map(v => v / L);
    const up = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    let a = [up[1] * d[2] - up[2] * d[1], up[2] * d[0] - up[0] * d[2], up[0] * d[1] - up[1] * d[0]]; const l = Math.hypot(...a); a = a.map(v => v / l);
    const b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]];
    const s = this.vert(...c, ...d, 0.5, 0.5, id, k, col, ao);
    for (let j = 0; j <= seg; j++) {
      const t = (j / seg) * Math.PI * 2, x = Math.cos(t), y = Math.sin(t);
      this.vert(c[0] + (a[0] * x + b[0] * y) * r, c[1] + (a[1] * x + b[1] * y) * r, c[2] + (a[2] * x + b[2] * y) * r, ...d, 0.5 + x / 2, 0.5 - y / 2, id, k, col, ao);
      if (j) this.i.push(s, s + j, s + j + 1);
    }
    return this;
  }
  /** Tubo suave por una lista de puntos con radios [rx, rz]; cierra los extremos en punta redondeada. */
  limb(pts, seg, o = {}) {
    const { id = K.METAL, k = 0.6, col = STEEL, ao = 1 } = o, s = this.count, n = pts.length, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], un = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
    pts.forEach(([p, r, rz = r], i) => {
      const t = un(sub(pts[Math.min(n - 1, i + 1)][0], pts[Math.max(0, i - 1)][0])), a = un([t[1], -t[0], 0]), b = [0, 0, 1];
      const slope = (pts[Math.min(n - 1, i + 1)][1] - pts[Math.max(0, i - 1)][1]) / (Math.hypot(...sub(pts[Math.min(n - 1, i + 1)][0], pts[Math.max(0, i - 1)][0])) || 1);
      for (let j = 0; j <= seg; j++) { const g = j / seg * Math.PI * 2, c = Math.cos(g), q = Math.sin(g), N = un([a[0] * c - t[0] * slope, a[1] * c - t[1] * slope, q * r / rz]); this.vert(p[0] + a[0] * c * r, p[1] + a[1] * c * r, p[2] + b[2] * q * rz, ...N, j / seg, i, id, k, col, ao); }
      if (i) for (let j = 0; j < seg; j++) { const u = s + (i - 1) * (seg + 1) + j, v = u + seg + 1; this.i.push(u, v, v + 1, u, v + 1, u + 1); }
    });
    return this;
  }
  /** Barre un perfil [[d,y,ao?],…] por el anillo: la cara queda a la derecha del sentido del perfil (hacia dentro/abajo = cara interior/superior). */
  sweep(prof, us, { id = 0, k = 0, col = GREY, smooth = false, side = 1, uvy = null, kf = null } = {}) {
    const m = prof.length, n = us.length, P = { x: 0, z: 0, phi: 0, nx: 0, nz: 1, s: 0 };
    const len = [0]; for (let j = 1; j < m; j++) len.push(len[j - 1] + Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1]));
    const nor = []; for (let j = 0; j + 1 < m; j++) { const a = prof[j], b = prof[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; nor.push([(b[1] - a[1]) / l * side, -(b[0] - a[0]) / l * side]); }
    const row = (j, N) => {
      const s = this.count, [d, y, ao = 1] = prof[j];
      for (let i = 0; i < n; i++) {
        const o = at(us[i], d, P), sx = us[i] >= 1 ? o.s + lenAt(d) * Math.floor(us[i]) : us[i] < 0 ? o.s - lenAt(d) : o.s;
        this.vert(o.x, y, o.z, o.nx * N[0], N[1], o.nz * N[0], sx, uvy ? uvy[j] : len[j], id, kf ? kf(us[i]) : k, col, ao);
      }
      return s;
    };
    for (let j = 0; j + 1 < m; j++) {
      const avg = (a, b) => { const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
      const a = row(j, smooth && j ? avg(nor[j - 1], nor[j]) : nor[j]), b = row(j + 1, smooth && j + 2 < m ? avg(nor[j], nor[j + 1]) : nor[j]);
      for (let i = 0; i + 1 < n; i++) side > 0 ? this.i.push(a + i, a + i + 1, b + i + 1, a + i, b + i + 1, b + i) : this.i.push(a + i, b + i + 1, a + i + 1, a + i, b + i, b + i + 1);
    }
    return this;
  }
  /** Copia otra malla con una transformación columna-mayor. */
  add(o, M) {
    const s = this.count, { p, n } = o;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2], a = n[i], b = n[i + 1], c = n[i + 2];
      this.p.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]);
      this.n.push(M[0] * a + M[4] * b + M[8] * c, M[1] * a + M[5] * b + M[9] * c, M[2] * a + M[6] * b + M[10] * c);
    }
    for (const v of o.t) this.t.push(v); for (const v of o.t2) this.t2.push(v); for (const v of o.c) this.c.push(v);
    for (const v of o.i) this.i.push(v + s);
    return this;
  }
  data() {
    const n = this.count;
    return {
      position: new Float32Array(this.p), normal: new Float32Array(this.n), uv: new Float32Array(this.t), uv2: new Float32Array(this.t2),
      color: Uint8Array.from(this.c, v => (v < 0 ? 0 : v > 255 ? 255 : v)), index: n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i),
    };
  }
}

export const GREY = [0.34, 0.335, 0.32], STEEL = [0.62, 0.64, 0.67], DARK = [0.03, 0.033, 0.04], WHITE = [0.8, 0.8, 0.8], BLACK = [0.012, 0.012, 0.014];
const NAVY = [0.012, 0.02, 0.06];

/** Matriz (columna-mayor) del marco local en u: x a lo largo, y arriba, z hacia fuera. */
export function frame(u, d = 0, y = 0, extraYaw = 0, scale = 1, out = new Float32Array(16), o = 0) {
  const p = at(u, d), a = p.phi + extraYaw, c = Math.cos(a) * scale, s = Math.sin(a) * scale;
  out[o] = c; out[o + 1] = 0; out[o + 2] = -s; out[o + 3] = 0; out[o + 4] = 0; out[o + 5] = scale; out[o + 6] = 0; out[o + 7] = 0;
  out[o + 8] = s; out[o + 9] = 0; out[o + 10] = c; out[o + 11] = 0; out[o + 12] = p.x; out[o + 13] = y; out[o + 14] = p.z; out[o + 15] = 1;
  return out;
}
export function frames(us, d = 0, y = 0, yaw = 0, scale = 1) { const a = new Float32Array(us.length * 16); us.forEach((u, i) => frame(u, d, y, typeof yaw === 'function' ? yaw(i) : yaw, scale, a, i * 16)); return a; }
export const every = (n, off = 0) => Array.from({ length: n }, (_, i) => (i + off) / n);

/** Cortes alrededor entre u0 y u1: finos en las curvas, largos en las rectas. */
export function stations(u0 = 0, u1 = 1, dphi = 0.06, dmax = 0.02) {
  const r = [u0], phi = u => at(u, 0).phi + Math.floor(u) * Math.PI * 2;
  let u = u0, ph = phi(u0);
  while (u < u1 - 1e-6) {
    let h = dmax; while (h > 1e-4 && phi(Math.min(u1, u + h)) - ph > dphi) h *= 0.8;
    u = Math.min(u1, u + h); if (u1 - u < 1e-4) u = u1; ph = phi(u); r.push(u);
  }
  return r;
}

// ── Gradas ───────────────────────────────────────────────────
export function terraces() {
  const m = new Mesh(), seats = new Mesh(), R = rand(5), o1 = { x: 0, z: 0, nx: 0, nz: 1, s: 0, phi: 0 };
  const strip = (mesh, s0, s1, ref, pts, opt) => { // pts: [d,y,ao] de arriba-atrás a abajo-delante; s medida sobre la curva ref
    const a = atS(s0, ref, o1).phi, b = atS(s1, ref, o1).phi, dp = Math.abs(b - a) > 4 ? 0.2 : Math.abs(b - a), n = Math.max(1, Math.ceil(dp / 0.09));
    for (let j = 0; j + 1 < pts.length; j++) {
      const p = pts[j], q = pts[j + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, N = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l], base = mesh.count;
      for (let i = 0; i <= n; i++) {
        const s = s0 + (s1 - s0) * i / n; atS(s, ref, o1);
        const ux = opt.ux ? opt.ux(i / n) : s, x = o1.nx, z = o1.nz;
        mesh.vert(o1.x + x * (p[0] - ref), p[1], o1.z + z * (p[0] - ref), x * N[0], N[1], z * N[0], ux, p[3] ?? 0, opt.id ?? 0, opt.k ?? 0, opt.col ?? GREY, p[2]);
        mesh.vert(o1.x + x * (q[0] - ref), q[1], o1.z + z * (q[0] - ref), x * N[0], N[1], z * N[0], ux, q[4] ?? q[3] ?? l, opt.id ?? 0, opt.k ?? 0, opt.col ?? GREY, q[2]);
        if (i) { const e = base + i * 2; mesh.i.push(e - 2, e, e + 1, e - 2, e + 1, e - 1); }
      }
    }
  };
  for (const t of TIERS) for (let k = 0; k < t.rows; k++) {
    const d = rowD(t, k), y = rowY(t, k), yp = k ? rowY(t, k - 1) : y;
    for (const sp of rowSpans(t, k)) {
      if (sp.kind === 'hole') continue;
      const ais = sp.kind === 'aisle', id = ais ? K.STEP : K.TREAD, sh = seatShade(t.id, d) * 0.399;
      strip(m, sp.s0, sp.s1, d, [[d + ROW, y, 0.42, ROW], [d, y, 0.95, 0]], { id, k: sh });
      if (k) strip(m, sp.s0, sp.s1, d, [[d, y, 0.8, 0], [d, yp, 0.38, y - yp]], { id: K.TREAD, k: 1 + sh });
      if (ais) {
        if (k) { // medio peldaño y sus cantos
          const h = (y + yp) / 2;
          strip(m, sp.s0, sp.s1, d, [[d, h, 0.6, 0.4], [d - 0.4, h, 1, 0]], { id: K.STEP, k: sh });
          strip(m, sp.s0, sp.s1, d, [[d - 0.4, h, 0.8, 0], [d - 0.4, yp, 0.5, h - yp]], { id: K.TREAD, k: 1 + sh });
        }
        continue;
      }
      const n = seatsIn(sp), i0 = (R() * 900) | 0;
      strip(seats, sp.s0, sp.s1, d, [[d + 0.79, y + 0.86, 1, 0], [d + 0.68, y + 0.46, 0.7, 1]], { ux: f => i0 + f * n, k: sh / 0.399 });
      strip(seats, sp.s0, sp.s1, d, [[d + 0.68, y + 0.46, 0.6, 1], [d + 0.37, y + 0.43, 0.9, 2]], { ux: f => i0 + f * n, k: sh / 0.399 });
    }
    // contrahuella que cierra por detrás los huecos del túnel y los banquillos
    for (const h of HOLES) if (h.tier === t.id && h.r1 === k && h.kind !== 'vom') {
      const s = at(h.u, d).s; strip(m, s - h.half, s + h.half, d, [[d, y, 0.7, 0], [d, h.kind === 'tunnel' ? 3.4 : 0, 0.2, 2]], { id: K.CONC });
    }
  }
  return { m, seats };
}

/** Boca de grada: suelo, muretes y puerta iluminada. Coordenadas locales con d real en z. */
export function vomitory(tier, r0, r1) {
  const t = TIERS[tier], m = new Mesh(), w = 1.34, z0 = rowD(t, r0), z1 = rowD(t, r1), y0 = rowY(t, r0 - 1);
  const g = { col: GREY };
  m.quad([-w, y0, z1 + 5], [w, y0, z1 + 5], [w, y0, z0], [-w, y0, z0], { id: K.TREAD, k: 0.3, col: GREY, ao: 0.75 });
  for (const s of [-1, 1]) {
    for (let k = r0; k < r1; k++) { // murete escalonado liso, con pasamanos encima
      const a = rowD(t, k), b = a + ROW, ya = rowY(t, k) + 0.95, yb = rowY(t, k + 1) + 0.95, x0 = s * w, x1 = s * (w + 0.14);
      const q = (x, flip) => { const p = [[x, y0, a], [x, y0, b], [x, yb, b], [x, ya, a]]; if (flip) p.reverse(); m.quad(...p, { ...g, id: K.CONC, uv: [a, 0, b, 2], aos: flip ? [1, 1, 0.5, 0.5] : [0.5, 0.5, 1, 1] }); };
      q(x0, s > 0); q(x1, s < 0);
      const e = [[Math.min(x0, x1), ya, a], [Math.min(x0, x1), yb, b], [Math.max(x0, x1), yb, b], [Math.max(x0, x1), ya, a]]; m.quad(...e, { ...g, id: K.CONC });
    }
    m.path([[s * (w + 0.07), rowY(t, r0) + 1.1, z0], [s * (w + 0.07), rowY(t, r1) + 1.1, z1]], 0.025, 5, { col: STEEL });
    const c = [[s * w, y0, z1], [s * w, y0, z1 + 5], [s * w, y0 + 2.6, z1 + 5], [s * w, y0 + 2.6, z1]]; m.quad(...(s < 0 ? [c[1], c[0], c[3], c[2]] : c), { id: K.PANEL, col: [0.5, 0.48, 0.44], ao: 0.8 });
  }
  const lint = Math.min(y0 + 2.35, rowY(t, r1) - 0.05);
  m.quad([w, lint, z1], [-w, lint, z1], [-w, rowY(t, r1) + 0.95, z1], [w, rowY(t, r1) + 0.95, z1], { ...g, id: K.CONC, ao: 0.8 });
  m.quad([-w, rowY(t, r1) + 0.95, z1 + 0.14], [w, rowY(t, r1) + 0.95, z1 + 0.14], [w, rowY(t, r1) + 0.95, z1], [-w, rowY(t, r1) + 0.95, z1], { ...g, id: K.CONC });
  m.quad([-w, lint, z1], [w, lint, z1], [w, lint, z1 + 5], [-w, lint, z1 + 5], { id: K.PANEL, col: WHITE, ao: 0.7 });
  m.quad([-0.25, lint - 0.02, z1 + 0.6], [0.25, lint - 0.02, z1 + 0.6], [0.25, lint - 0.02, z1 + 4.6], [-0.25, lint - 0.02, z1 + 4.6], { id: K.GLOW, k: 9, col: [1, 0.82, 0.6] });
  m.quad([w, y0, z1 + 5], [-w, y0, z1 + 5], [-w, lint, z1 + 5], [w, lint, z1 + 5], { id: K.GLOW, k: 1.1, col: [1, 0.74, 0.48] });
  m.box(-0.45, lint + 0.08, z1 - 0.06, 0.45, lint + 0.33, z1 - 0.01, { id: K.GLOW, k: 2.2, col: [0.05, 0.9, 0.3] });
  return m;
}

/** Barandilla central de los pasillos de una grada (se instancia en cada pasillo). */
export function aisleRail(tier) {
  const t = TIERS[tier], m = new Mesh(), o = { col: [0.75, 0.76, 0.78], k: 0.8 };
  for (let k = 1; k + 2 < t.rows; k += 5) {
    const a = [0, rowY(t, k), rowD(t, k) + 0.1], b = [0, rowY(t, k + 2), rowD(t, k + 2) + 0.1];
    m.path([a, [0, a[1] + 1, a[2]], [0, b[1] + 1, b[2]], b], 0.024, 5, o);
    m.bar([0, a[1] + 0.55, a[2]], [0, b[1] + 0.55, b[2]], 0.018, 4, o);
  }
  return m;
}

/** Anillos interiores: muro de primera fila, petos, forjados, palcos y pasarelas. `led` y `glass` van a otros materiales. */
export function innerRings() {
  const m = new Mesh(), led = new Mesh(), glass = new Mesh(), clear = new Mesh();
  const all = stations(), cut = half => uOfS(half, 0);
  // primera fila: muro con paneles, abierto en túnel y banquillos
  const uT = cut(4.3), uD0 = uOfS(15 - 6.2, 0), uD1 = uOfS(15 + 6.2, 0);
  for (const [a, b] of [[uT, uD0], [1 - uD0, 1 - uT], [uD1, 1 - uD1]]) {
    const us = stations(a, b);
    m.sweep([[0.14, 1.95, 0.9], [0, 1.95, 1], [0, 0, 0.35]], us, { id: K.PANEL, col: NAVY, uvy: [0, 1.95, 0] });
    m.sweep([[0.9, 1.1, 0.6], [0.14, 1.1, 0.5]], us, { id: K.TREAD, k: 0.3 });
    m.sweep([[0.14, 1.1, 0.5], [0.14, 1.95, 0.9]], us, { id: K.PANEL, col: NAVY });
    m.sweep([[0.09, 2.12], [0.05, 2.12], [0.05, 2.07], [0.09, 2.07], [0.09, 2.12]], us, { id: K.METAL, k: 0.8, col: STEEL });
  }
  for (const [ti, y1] of [[1, 13.3], [2, 24.1]]) {
    const t = TIERS[ti], d = t.d0, yb = t.y0, ltop = yb + 0.15, lbot = ltop - 0.95;
    m.sweep([[d, yb, 0.5], [d, yb + 0.55, 0.8], [d - 0.12, yb + 0.55, 1], [d - 0.12, ltop, 1]], all, { id: K.PANEL, col: [0.55, 0.56, 0.58] });
    led.sweep([[d - 0.16, ltop - 0.02], [d - 0.16, lbot + 0.02]], all, { k: 1, uvy: [0, 1] });
    m.sweep([[d - 0.12, ltop], [d - 0.2, ltop], [d - 0.2, ltop - 0.03]], all, { id: K.METAL, k: 0.7, col: DARK });
    m.sweep([[d - 0.2, lbot + 0.03], [d - 0.2, lbot], [d - 0.1, y1, 0.9], [d + 0.4, y1 - 0.15, 0.7], [d + 5.5, y1 - 0.15, 0.25]], all, { id: K.CONC, col: [0.4, 0.4, 0.39] });
    clear.sweep([[d - 0.05, yb + 1.1], [d - 0.05, yb + 0.55]], all, { uvy: [0, 0.55] });
    m.sweep([[d - 0.02, yb + 1.13], [d - 0.08, yb + 1.13], [d - 0.08, yb + 1.08], [d - 0.02, yb + 1.08], [d - 0.02, yb + 1.13]], all, { id: K.METAL, k: 0.8, col: STEEL });
    // tira de luz bajo el voladizo
    m.sweep([[d + 0.7, y1 - 0.17], [d + 0.85, y1 - 0.17]], all, { id: K.GLOW, k: 6, col: [1, 0.86, 0.68] });
  }
  // palcos (banda acristalada con luz cálida) sobre la grada baja y sobre la media
  const box = (d, y0, y1, k) => {
    m.sweep([[d, y0, 0.5], [d - 1, y0, 0.8]], all, { id: K.TREAD, k: 0.3 });
    m.sweep([[d, y0 + 0.25, 0.9], [d, y0, 0.4]], all, { id: K.CONC });
    glass.sweep([[d, y1], [d, y0 + 0.25]], all, { k, uvy: [y1 - y0 - 0.25, 0] });
    m.sweep([[d + 0.1, y1 + 0.3, 0.4], [d - 0.02, y1 + 0.3, 0.4], [d - 0.02, y1, 0.6]], all, { id: K.CONC });
  };
  box(24.3, 10.5, 12.95, 0); box(32.6, 21.6, 23.85, 1);
  // corona: pasillo tras la última fila y celosía hasta el techo
  m.sweep([[49.6, 37.4, 0.35], [48, 37.4, 0.6]], all, { id: K.TREAD, k: 0.3 });
  m.sweep([[49.7, 44.6, 0.2], [49.7, 40.4, 0.35]], all, { id: K.PANEL, col: [0.05, 0.055, 0.07] });
  glass.sweep([[49.6, 40.4], [49.6, 37.4]], all, { k: 2, uvy: [3, 0] });
  return { m, led, glass, clear };
}

/** Vallas de publicidad a pie de campo: LED por delante, chapa y pies por detrás. */
export function pitchBoards() {
  const led = new Mesh(), m = new Mesh(), D = -3, u0 = uOfS(23.2, D), us = stations(u0, 1 - u0, 0.03);
  led.sweep([[D + 0.12, 0.95], [D, 0.05]], us, { k: 0, uvy: [0, 1] });
  m.sweep([[D + 0.02, 0], [D + 0.34, 0.02, 0.3], [D + 0.3, 0.1], [D + 0.24, 0.97], [D + 0.1, 0.97], [D + 0.1, 0.94]], us, { id: K.METAL, k: 0.3, col: [0.03, 0.03, 0.035] });
  m.sweep([[D, 0.06], [D - 0.01, 0]], us, { id: K.METAL, k: 0.3, col: [0.02, 0.02, 0.02] });
  for (const s of [-1, 1]) { const p = at(s > 0 ? u0 : 1 - u0, D); m.box(p.x - 0.03, 0, p.z - 0.02, p.x + 0.03, 0.97, p.z + 0.3, { id: K.METAL, k: 0.3, col: [0.03, 0.03, 0.035] }); }
  return { led, m };
}

// ── Fachada ──────────────────────────────────────────────────
const PROF = [[76.7, 7.35], [79.4, 12.2], [81.3, 19.5], [81.2, 28], [78.2, 36], [71.5, 42], [62, 45.4]];
const curve = (() => { // Catmull-Rom por PROF, tabulada por longitud
  const P = PROF, pts = [], g = (i, k) => P[Math.max(0, Math.min(P.length - 1, i))][k];
  for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j < 24; j++) {
    const t = j / 24, c = k => 0.5 * (2 * g(i, k) + (g(i + 1, k) - g(i - 1, k)) * t + (2 * g(i - 1, k) - 5 * g(i, k) + 4 * g(i + 1, k) - g(i + 2, k)) * t * t + (3 * g(i, k) - g(i - 1, k) - 3 * g(i + 1, k) + g(i + 2, k)) * t * t * t);
    pts.push([c(0), c(1)]);
  }
  pts.push(P[P.length - 1]);
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, L, len: L[L.length - 1] };
})();
export const facadeLen = curve.len;
/** Punto del perfil de la fachada a v∈[0,1] (abajo→cubierta): [d, y, nd, ny]. */
export function facadeAt(v, o = []) {
  const s = Math.max(0, Math.min(1, v)) * curve.len, { pts, L } = curve; let i = 1; while (i < L.length - 1 && L[i] < s) i++;
  const f = (s - L[i - 1]) / (L[i] - L[i - 1] || 1), a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  o[0] = a[0] + (b[0] - a[0]) * f; o[1] = a[1] + (b[1] - a[1]) * f; o[2] = (b[1] - a[1]) / l; o[3] = -(b[0] - a[0]) / l; return o;
}
export const CELLS = 112, HALF = 18; // rombos por vuelta y medias filas en altura
/** Cojines de ETFE: rombos inflados. uv = coordenadas dentro del rombo, uv2 = (u·CELLS, v), color = azar por cojín. */
export function cushions(q = 1) {
  const n = q < 0.6 ? 3 : 5, m = new Mesh(), R = rand(11), P = { x: 0, z: 0, phi: 0, nx: 0, nz: 1, s: 0 }, f = [];
  for (let r = -1; r < HALF; r++) for (let c = 0; c < CELLS; c++) {
    const cu = c + ((r & 1) ? 0.5 : 0), s = m.count, rnd = [R(), R(), R()];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const p = i / n, w = j / n, uu = cu + (p - w) * 0.5, vv = (r + p + w) / HALF, v = Math.max(0, Math.min(1, vv));
      facadeAt(v, f); const o = at(uu / CELLS, f[0], P), puff = 0.62 * Math.pow(Math.max(0, 16 * p * (1 - p) * w * (1 - w)), 0.6);
      const N0 = f[2], N1 = f[3];
      m.vert(o.x + o.nx * N0 * puff, f[1] + N1 * puff, o.z + o.nz * N0 * puff, o.nx * N0, N1, o.nz * N0, p, w, uu, v, [rnd[0] ** 2, rnd[1] ** 2, rnd[2] ** 2], Math.min(1, 0.45 + v * 5));
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = s + j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1; m.i.push(a, b, e, a, e, d); }
  }
  // quita triángulos degenerados de los bordes recortados
  const I = [], p = m.p; for (let t = 0; t < m.i.length; t += 3) { const [a, b, c] = [m.i[t] * 3, m.i[t + 1] * 3, m.i[t + 2] * 3]; const e = (i, j) => Math.abs(p[i] - p[j]) + Math.abs(p[i + 1] - p[j + 1]) + Math.abs(p[i + 2] - p[j + 2]); if (Math.min(e(a, b), e(b, c), e(a, c)) > 1e-3 && !(Math.max(p[a + 1], p[b + 1], p[c + 1]) < PROF[0][1] + 1e-3)) I.push(m.i[t], m.i[t + 1], m.i[t + 2]); }
  m.i = I; return m;
}

// ── Cubierta ─────────────────────────────────────────────────
const ROOF = [[62, 45.5], [55, 46.6], [47, 46.7], [38, 45.8], [30, 44.6], [23, 43.4], [16.6, 42.3]];
export const roofY = d => { for (let i = 0; i + 1 < ROOF.length; i++) { const a = ROOF[i], b = ROOF[i + 1]; if (d <= a[0] && d >= b[0]) return a[1] + (b[1] - a[1]) * (a[0] - d) / (a[0] - b[0]); } return ROOF[0][1]; };
export const BAYS = 88;
export function membrane() { // lona tensada: pliegues radiales entre cables
  const m = new Mesh(), per = 6, n = BAYS * per, P = { x: 0, z: 0, phi: 0, nx: 0, nz: 1, s: 0 }, W = n + 1;
  ROOF.forEach(([d, y], j) => {
    for (let i = 0; i <= n; i++) {
      const u = i / n, o = at(u % 1, d, P), f = i / per % 1, sag = -0.95 * Math.sin(Math.PI * f) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, (62 - d) / 46)));
      m.vert(o.x, y + sag, o.z, 0, 1, 0, i / per, (62 - d) / 45.4, d, 0, WHITE, 1);
      if (j && i) { const a = (j - 1) * W + i, b = j * W + i; m.i.push(a - 1, a, b, a - 1, b, b - 1); }
    }
  });
  // normales suaves
  const N = m.n, p = m.p; N.fill(0);
  for (let t = 0; t < m.i.length; t += 3) {
    const [a, b, c] = [m.i[t] * 3, m.i[t + 1] * 3, m.i[t + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const i of [a, b, c]) { N[i] += x; N[i + 1] += y; N[i + 2] += z; }
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1, s = N[i + 1] < 0 ? -1 : 1; N[i] *= s / l; N[i + 1] *= s / l; N[i + 2] *= s / l; }
  return m;
}
/** Cercha radial de acero, de la corona al borde interior. */
export function truss() {
  const m = new Mesh(), o = { col: [0.7, 0.71, 0.73], k: 0.35 }, n = 9, D = i => 50 - (50 - 17.2) * i / n, w = 1.15;
  const T = (i, s) => [s * w * (1 - 0.35 * i / n), roofY(D(i)) - 0.42, D(i)], B = i => [0, roofY(D(i)) - 0.42 - (3.4 - 1.5 * i / n), D(i)];
  for (let i = 0; i < n; i++) {
    for (const s of [-1, 1]) { m.bar(T(i, s), T(i + 1, s), 0.11, 6, o); m.bar(i % 2 ? T(i, s) : B(i), i % 2 ? B(i + 1) : T(i + 1, s), 0.06, 5, o); }
    m.bar(B(i), B(i + 1), 0.15, 6, o); m.bar(T(i, -1), T(i, 1), 0.05, 4, o); m.bar(T(i, 1), B(i), 0.05, 4, o); m.bar(T(i, -1), B(i), 0.05, 4, o);
  }
  m.bar(T(n, -1), T(n, 1), 0.07, 5, o); m.bar(T(n, 1), B(n), 0.07, 5, o); m.bar(T(n, -1), B(n), 0.07, 5, o);
  m.bar(B(0), [0, 37.4, 49.4], 0.16, 6, o); m.bar(T(0, -1), [0, 37.4, 49.4], 0.1, 5, o); m.bar(T(0, 1), [0, 37.4, 49.4], 0.1, 5, o);
  return m;
}
export function roofRings() {
  const m = new Mesh(), all = stations(0, 1, 0.05), tube = (d, y, r, o = {}) => m.sweep([[d + r, y + r], [d - r, y + r], [d - r, y - r], [d + r, y - r], [d + r, y + r]], all, { id: K.METAL, k: 0.35, col: [0.66, 0.67, 0.7], ...o });
  // borde interior y canalón exterior
  m.sweep([[16.9, 42.5], [16.2, 42.5], [16.2, 41.3], [16.9, 41.3]], all, { id: K.METAL, k: 0.4, col: [0.5, 0.52, 0.56] });
  m.sweep([[62.6, 45.6], [61.4, 45.7], [61.4, 45.3]], all, { id: K.METAL, k: 0.6, col: STEEL });
  m.sweep([[62.9, 45.0], [62.6, 45.6]], all, { id: K.METAL, k: 0.6, col: STEEL });
  tube(17.3, 38.9, 0.16); tube(30, 41.7, 0.12); tube(30, 44.1, 0.09); tube(42, 42.6, 0.1); tube(17.3, 41.6, 0.12);
  // pasarela de focos: rejilla, rodapié y barandillas
  m.sweep([[20.1, 38.75], [18.7, 38.75]], all, { id: K.METAL, k: 0.5, col: [0.16, 0.17, 0.18] });
  m.sweep([[18.7, 38.7], [20.1, 38.7]], all, { id: K.METAL, k: 0.5, col: [0.12, 0.125, 0.13] });
  for (const d of [18.7, 20.1]) for (const h of [0.55, 1.1]) tube(d, 38.75 + h, 0.022);
  // tira LED de color en el labio del techo
  m.sweep([[16.18, 41.75], [16.18, 41.55]], all, { id: K.TEAM, k: 7 });
  return m;
}
/** Panel de focos (3 × 6). `lens` son las lentes (material propio); `m`, carcasas y marco. */
export function lampBank() {
  const m = new Mesh(), lens = new Mesh(), a = 0.92, ca = Math.cos(a), sa = Math.sin(a), o = { col: [0.09, 0.095, 0.1], k: 0.5 };
  const L = (x, h, f) => [x, h * ca - f * sa, -(f * ca) - h * sa]; // plano inclinado mirando al campo: h a lo alto del panel, f hacia delante
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
    const x = (c - 2.5) * 0.78, h = (r - 1) * 0.8, p = L(x, h, 0.05), b = L(x, h, -0.3);
    m.bar(b, p, 0.2, 8, o, 0.35); m.disc(b, [0, sa, ca], 0.2, 8, o);
    lens.disc(p, [0, -sa, -ca], 0.33, 14, { id: r * 6 + c, col: WHITE });
  }
  for (const h of [-1.3, 1.3]) m.bar(L(-2.5, h, -0.25), L(2.5, h, -0.25), 0.05, 5, { col: STEEL, k: 0.5 });
  for (const x of [-2.5, 0, 2.5]) m.bar(L(x, -1.3, -0.25), L(x, 1.3, -0.25), 0.05, 5, { col: STEEL, k: 0.5 });
  m.bar(L(-2, 1.3, -0.25), [-2, 1.9, 0.6], 0.04, 4, { col: STEEL, k: 0.5 }); m.bar(L(2, 1.3, -0.25), [2, 1.9, 0.6], 0.04, 4, { col: STEEL, k: 0.5 });
  return { m, lens };
}
/** Altavoces en racimo que cuelgan del techo. */
export function speakers() {
  const m = new Mesh(), o = { id: K.METAL, k: 0.1, col: [0.02, 0.02, 0.022] };
  for (let i = 0; i < 9; i++) { const a = 0.1 + i * 0.075, y = -i * 0.36, z = -i * i * -0.02; m.add(new Mesh().box(-0.6, -0.17, -0.35, 0.6, 0.17, 0.35, o), [1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, y, z, 1]); }
  m.bar([-0.4, 0.2, 0], [-0.4, 3, 0], 0.02, 4); m.bar([0.4, 0.2, 0], [0.4, 3, 0], 0.02, 4);
  return m;
}
export const SCREEN = { w: 21, h: 11.8 };
/** Marco del videomarcador, centrado, con la imagen mirando a -z (al campo). */
export function screenFrame() {
  const m = new Mesh(), { w, h } = SCREEN, a = w / 2, b = h / 2, o = { id: K.METAL, k: 0.4, col: [0.025, 0.026, 0.03] };
  m.box(-a - 0.35, b, -0.25, a + 0.35, b + 0.35, 0.9, o); m.box(-a - 0.35, -b - 0.35, -0.25, a + 0.35, -b, 0.9, o);
  m.box(-a - 0.35, -b, -0.25, -a, b, 0.9, o); m.box(a, -b, -0.25, a + 0.35, b, 0.9, o);
  m.quad([-a, -b, 0.9], [a, -b, 0.9], [a, b, 0.9], [-a, b, 0.9], { id: K.PANEL, col: [0.05, 0.05, 0.055] });
  const s = { col: [0.6, 0.61, 0.64], k: 0.4 };
  for (let i = 0; i <= 8; i++) { const x = -a + w * i / 8; m.bar([x, -b, 1.7], [x, b, 1.7], 0.07, 5, s); m.bar([x, -b, 0.9], [x, -b, 1.7], 0.05, 4, s); m.bar([x, b, 0.9], [x, b, 1.7], 0.05, 4, s); if (i < 8) m.bar([x, -b, 1.7], [x + w / 8, b, 1.7], 0.045, 4, s); }
  for (const y of [-b, 0, b]) m.bar([-a, y, 1.7], [a, y, 1.7], 0.07, 5, s);
  for (const x of [-a * 0.8, -a * 0.27, a * 0.27, a * 0.8]) { m.bar([x, b, 0.4], [x, b + 3.4, 2.4], 0.05, 5, s); m.bar([x, b, 1.7], [x, b + 3.4, 2.4], 0.05, 5, s); }
  return m;
}

// ── Exterior ─────────────────────────────────────────────────
export const POD = 1.2; // altura del podio
export function outerRings() {
  const m = new Mesh(), led = new Mesh(), glass = new Mesh(), all = stations(0, 1, 0.05);
  // remate inferior de la fachada, techo del pórtico con luces y dintel
  m.sweep([[75.9, 6.2, 0.8], [76.9, 6.25]], all, { id: K.METAL, k: 0.6, col: STEEL });
  m.sweep([[69.8, 6.2, 0.45], [75.9, 6.2, 0.8]], all, { id: K.PANEL, col: [0.5, 0.49, 0.47] });
  for (const d of [71.6, 74.2]) m.sweep([[d, 6.18], [d + 0.14, 6.18]], all, { id: K.GLOW, k: 9, col: [1, 0.8, 0.56] });
  led.sweep([[77.62, 6.12], [77.62, 7.06]], all, { k: 2, uvy: [1, 0] });
  m.sweep([[76.6, 6.05], [77.7, 6.05], [77.7, 6.12]], all, { id: K.METAL, k: 0.4, col: DARK }); m.sweep([[77.7, 7.06], [77.7, 7.14], [76.5, 7.2]], all, { id: K.METAL, k: 0.4, col: DARK });
  // vestíbulo acristalado
  glass.sweep([[70, POD + 0.12], [70, 5.5]], all, { k: 3, uvy: [0, 4.2] });
  m.sweep([[70.05, POD, 0.4], [70.05, POD + 0.12, 0.6], [70, POD + 0.12]], all, { id: K.METAL, k: 0.5, col: DARK });
  m.sweep([[70, 5.5], [70.06, 5.5], [70.06, 6.2, 0.6]], all, { id: K.PANEL, col: [0.04, 0.045, 0.06] });
  // podio y escalinata
  m.sweep([[87, POD, 1], [77, POD, 0.75], [70, POD, 0.4]], all, { id: K.PAVE, col: [0.3, 0.29, 0.275] });
  const st = []; for (let i = 7; i >= 0; i--) { const d = 87 + (7 - i) * 0.36, y = POD * (i + 1) / 8; st.unshift([d, y, 0.9]); st.unshift([d, y - POD / 8, 0.5]); if (i) st.unshift([d + 0.36, y - POD / 8, 0.95]); }
  m.sweep(st, all, { id: K.PAVE, k: 1, col: [0.33, 0.32, 0.3] });
  // luz rasante en la contrahuella de arriba
  m.sweep([[87.01, POD - 0.1], [87.01, POD - 0.06]], all, { id: K.GLOW, k: 5, col: [1, 0.78, 0.52] });
  return { m, led, glass };
}
/** Pilares en V del pórtico. */
export function vColumn() {
  const m = new Mesh(), c = { id: K.CONC, col: [0.42, 0.41, 0.39] };
  for (const s of [-1, 1]) m.bar([s * 0.25, POD, 75], [s * 2.6, 6.25, 75.9], 0.34, 9, c, 0.26);
  m.box(-0.75, POD, 74.45, 0.75, POD + 0.14, 75.55, { ...c, ao: 0.7 }, 'y-');
  m.disc([0, POD + 0.05, 76.3], [0, 1, 0], 0.13, 10, { id: K.GLOW, k: 14, col: [1, 0.86, 0.66] });
  return m;
}
/** Batería de cuatro tornos con sus cristales. */
export function turnstiles() {
  const m = new Mesh();
  for (let i = -2; i <= 2; i++) {
    const x = i * 1.05;
    m.box(x - 0.14, POD, 71.2, x + 0.14, POD + 1, 72.7, { id: K.METAL, k: 0.85, col: [0.55, 0.56, 0.58] }, 'y-');
    m.box(x - 0.145, POD + 1, 71.15, x + 0.145, POD + 1.03, 72.75, { id: K.METAL, k: 0.1, col: BLACK }, 'y-');
    m.box(x - 0.06, POD + 1.031, 72.45, x + 0.06, POD + 1.034, 72.6, { id: K.GLOW, k: 5, col: i % 2 ? [0.05, 1, 0.25] : [0.05, 0.9, 0.3] }, 'y-');
    if (i < 2) for (const s of [0.16, 0.89]) m.box(x + s, POD + 0.35, 71.9, x + s + 0.02 + (s < 0.5 ? 0.3 : -0.3), POD + 0.95, 71.93, { id: K.METAL, k: 0, col: [0.2, 0.32, 0.36] });
  }
  return m;
}
/** Barandilla de la escalinata. */
export function stairRail() {
  const m = new Mesh(), o = { col: STEEL, k: 0.85 };
  m.path([[0, POD, 86.8], [0, POD + 0.95, 86.8], [0, 0.95, 89.8], [0, 0, 89.8]], 0.028, 6, o); m.bar([0, POD + 0.5, 86.8], [0, 0.5, 89.8], 0.018, 5, o);
  return m;
}
/** Mástil de iluminación con tirantes a la cubierta. */
export function mast() {
  const m = new Mesh(), o = { col: [0.78, 0.79, 0.8], k: 0.3 }, top = [0, 63, 77];
  m.bar([0, 0, 85.5], [0, 34, 83.6], 0.75, 12, o, 0.62); m.bar([0, 34, 83.6], top, 0.62, 12, o, 0.22);
  m.box(-1.6, 0, 84, 1.6, 1.7, 87, { id: K.CONC, col: GREY }, 'y-');
  const c = { col: [0.3, 0.31, 0.33], k: 0.5 };
  for (const x of [-9, 0, 9]) { m.bar(top, [x, roofY(50), 50], 0.05, 4, c); m.bar([0, 56, 79.3], [x * 0.8, 45.8, 60], 0.05, 4, c); }
  m.bar([0, 60, 78], [0, 2, 97], 0.05, 4, c); m.box(-0.8, 0, 96.3, 0.8, 0.9, 97.8, { id: K.CONC, col: GREY }, 'y-');
  m.box(-0.16, 63, 76.84, 0.16, 63.35, 77.16, { id: K.GLOW, k: 24, col: [1, 0.04, 0.02] });
  for (let i = 0; i < 6; i++) { const y = 14 + i * 7, z = 85.5 - y * 0.075; m.bar([0, y, z], [0, y, z + 1], 0.05, 4, c); }
  return m;
}
/** Asta de bandera; la tela va aparte. */
export function flagPole() { const m = new Mesh(); m.bar([0, POD, 0], [0, 10.2, 0], 0.06, 7, { col: WHITE, k: 0.3 }, 0.035); m.bar([0, 10.2, 0], [0, 10.3, 0], 0.07, 7, { col: [0.9, 0.7, 0.2], k: 0.9 }); return m; }
export function flagCloth(nx = 14, ny = 5) { const m = new Mesh(); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { m.vert(i / nx * 2.7, 10 - j / ny * 1.75, 0, 0, 0, 1, i / nx, j / ny, 0, 0, WHITE, 1); if (i && j) { const a = (j - 1) * (nx + 1) + i, b = j * (nx + 1) + i; m.i.push(a - 1, b - 1, b, a - 1, b, a); } } return m; }
/** Marquesina de la entrada principal, sobre u=0. */
export function mainGate() {
  const m = new Mesh();
  m.box(-25, 8.1, 77, 25, 8.9, 91, { id: K.PANEL, col: [0.55, 0.56, 0.58] }, 'y-');
  m.quad([-25, 8.1, 77], [25, 8.1, 77], [25, 8.1, 91], [-25, 8.1, 91], { id: K.PANEL, col: [0.45, 0.36, 0.26], ao: 0.85 });
  for (let x = -23; x <= 23; x += 2) for (const z of [80, 83.5, 87, 90]) m.disc([x, 8.085, z], [0, -1, 0], 0.13, 8, { id: K.GLOW, k: 26, col: [1, 0.82, 0.6] });
  for (const x of [-21, -7, 7, 21]) { m.bar([x, POD, 86], [x, 8.1, 86], 0.32, 14, { id: K.METAL, k: 0.75, col: STEEL }); m.bar([x, POD, 86], [x, POD + 0.12, 86], 0.5, 14, { id: K.METAL, k: 0.75, col: STEEL }); }
  m.box(-25.02, 8.42, 90.98, 25.02, 8.56, 91.03, { id: K.TEAM, k: 8 });
  for (let i = -11; i <= 11; i++) m.bar([i * 1.9, 8.9, 89.6], [i * 1.9, 9.5, 89.6], 0.04, 4, { col: DARK, k: 0.4 });
  m.bar([-21.5, 9.45, 89.6], [21.5, 9.45, 89.6], 0.06, 5, { col: DARK, k: 0.4 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = s * (4.5 + i * 0.0) + s * i * 6; m.path([[x, POD, 79], [x, POD + 1, 79], [x, POD + 1, 84], [x, POD, 84]], 0.03, 6, { col: STEEL, k: 0.85 }); }
  return m;
}

/** Monumento al Gol de Espinilla: bota y espinillera de bronce, y el balón pegado donde no tocaba. */
export function statue() {
  const m = new Mesh(), br = { id: K.METAL, k: 0.62, col: [0.62, 0.36, 0.13] }, dk = { id: K.METAL, k: 0.5, col: [0.16, 0.085, 0.03] }, Y = 2.3;
  m.box(-1.9, 0, -1.3, 1.9, 0.35, 1.3, { id: K.CONC, col: [0.2, 0.2, 0.2] }, 'y-'); m.box(-1.6, 0.35, -1, 1.6, Y, 1, { id: K.PANEL, col: [0.05, 0.05, 0.055] }, 'y-');
  const P = (x, y, r, rz) => [[x, Y + y, 0], r, rz];
  // media: del tobillo a la vuelta de arriba, hueca
  m.limb([P(-0.78, 0.4, 0.02), P(-0.78, 0.42, 0.3, 0.27), P(-0.76, 0.75, 0.29, 0.26), P(-0.7, 1.15, 0.33, 0.3), P(-0.6, 1.65, 0.45, 0.4), P(-0.5, 2.15, 0.52, 0.47), P(-0.42, 2.6, 0.49, 0.46), P(-0.37, 2.9, 0.47, 0.45), P(-0.36, 2.94, 0.55, 0.53), P(-0.31, 3.2, 0.56, 0.54), P(-0.3, 3.24, 0.5, 0.48)], 26, br);
  m.disc([-0.302, Y + 3.225, 0], [0.12, 1, 0], 0.49, 26, dk); for (const y of [2.72, 2.8]) m.limb([P(-0.43 + (y - 2.6) * 0.17, y - 0.02, 0.47), P(-0.43 + (y - 2.6) * 0.17, y, 0.5, 0.48), P(-0.42 + (y - 2.6) * 0.17, y + 0.03, 0.47)], 26, dk);
  // bota: empeine, puntera, suela, tacos y cordones
  m.limb([P(-1.22, 0.34, 0.02), P(-1.2, 0.35, 0.2, 0.2), P(-1.02, 0.4, 0.3, 0.3), P(-0.7, 0.43, 0.33, 0.32), P(-0.3, 0.38, 0.28, 0.33), P(0.15, 0.31, 0.21, 0.36), P(0.55, 0.27, 0.17, 0.35), P(0.85, 0.25, 0.14, 0.26), P(0.98, 0.24, 0.02)], 22, br);
  m.limb([P(-1.24, 0.14, 0.02), P(-1.22, 0.14, 0.05, 0.2), P(-0.95, 0.14, 0.06, 0.29), P(-0.4, 0.14, 0.06, 0.27), P(0.2, 0.14, 0.06, 0.37), P(0.65, 0.14, 0.06, 0.34), P(1.0, 0.15, 0.05, 0.2), P(1.03, 0.15, 0.01)], 16, dk);
  for (const [x, z] of [[-1.05, 0.15], [-1.05, -0.15], [-0.7, 0.17], [-0.7, -0.17], [0.1, 0.24], [0.1, -0.24], [0.45, 0.25], [0.45, -0.25], [0.8, 0]]) m.bar([x, Y, z], [x, Y + 0.13, z], 0.045, 8, dk, 0.07);
  for (let i = 0; i < 5; i++) { const x = -0.36 + i * 0.12, y = Y + 0.7 - i * 0.045; m.path([[x - 0.03, y - 0.06, -0.2], [x, y + 0.005, -0.07], [x + 0.02, y + 0.01, 0.07], [x + 0.05, y - 0.05, 0.2]], 0.022, 6, dk); }
  // balón de veinte paneles sostenido por tres estelas
  const c = [0.5, Y + 1.95, 0], R = 0.56, ball = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; ball.push([[c[0], c[1] - Math.cos(a) * R, 0], Math.max(0.01, Math.sin(a) * R)]); } m.limb(ball, 26, br);
  const g = (1 + Math.sqrt(5)) / 2; for (const a of [-1, 1]) for (const b of [-g, g]) for (const v of [[0, a, b], [a, b, 0], [b, 0, a]]) { const l = Math.hypot(...v), n = v.map(q => q / l); m.disc(c.map((q, k) => q + n[k] * R * 0.965), n, 0.19, 5, dk); }
  for (const [z, x1] of [[-0.3, 1.5], [0, 1.62], [0.3, 1.5]]) { const p = []; for (let i = 0; i <= 12; i++) { const t = i / 12; p.push([c[0] + 0.3 + (x1 - 0.8) * Math.sin(t * 1.9) * 1.06 + t * t * 0.1, c[1] - 0.1 - t * t * 1.85, z * (1 + t * 0.9)]); } m.path(p, 0.05, 7, br); }
  for (const [x, z] of [[-1.75, 1.15], [1.75, 1.15], [-1.75, -1.15], [1.75, -1.15]]) m.disc([x, 0.36, z], [0, 1, 0], 0.1, 8, { id: K.GLOW, k: 18, col: [1, 0.8, 0.52] });
  return m;
}

// ── Túnel y banquillos ───────────────────────────────────────
const Z0 = 42; // en mundo
export function tunnelMesh() {
  const m = new Mesh(), out = new Mesh(), W = 3.5, H = 3.4, A = Z0, B = 72, x = W, up = 2.86;
  // suelo: vinilo negro con pasillo central de césped artificial
  m.quad([-W, 0.012, B], [W, 0.012, B], [W, 0.012, A - 1.2], [-W, 0.012, A - 1.2], { id: K.VINYL, uv: [-W, B, W, A - 1.2] });
  // paredes: zócalo, tira de equipo, paneles retroiluminados con costillas
  for (const s of [-1, 1]) {
    const f = (y0, y1, dx0, dx1, o) => { const a = [s * (x - dx0), y0, A], b = [s * (x - dx0), y0, B], c = [s * (x - dx1), y1, B], d = [s * (x - dx1), y1, A]; s > 0 ? m.quad(a, b, c, d, { ...o, uv: [A, y0, B, y1] }) : m.quad(b, a, d, c, { ...o, uv: [B, y0, A, y1] }); };
    f(0, 0.22, 0, 0, { id: K.METAL, k: 0.6, col: [0.06, 0.06, 0.07], ao: 0.6 }); f(0.22, 0.29, 0.02, 0.02, { id: K.TEAM, k: 9 });
    f(0.29, 0.75, 0.0, 0.0, { id: K.PANEL, col: [0.02, 0.022, 0.03] }); f(0.75, 2.55, 0.0, 0.0, { id: K.CREST, k: s }); f(2.55, up, 0, 0, { id: K.PANEL, col: [0.02, 0.022, 0.03] }); f(up, H, 0, 0.75, { id: K.CONC, col: [0.2, 0.2, 0.2], ao: 0.7 });
    for (let z = A + 0.4; z < B; z += 3.2) { m.box(Math.min(s * x, s * (x - 0.16)), 0, z - 0.13, Math.max(s * x, s * (x - 0.16)), up, z + 0.13, { id: K.PANEL, col: [0.025, 0.027, 0.034] }); m.box(Math.min(s * (x - 0.162), s * (x - 0.166)), 0.3, z - 0.015, Math.max(s * (x - 0.162), s * (x - 0.166)), up, z + 0.015, { id: K.TEAM, k: 10 }); }
  }
  // techo: forjado oscuro, instalaciones y tubos LED en flecha hacia el campo
  m.quad([-W, H, A], [W, H, A], [W, H, B], [-W, H, B], { id: K.CONC, col: [0.07, 0.07, 0.075], ao: 0.7 });
  for (let z = A + 1.6; z < B - 1; z += 3.2) for (const s of [-1, 1]) { m.bar([0, 3.2, z - 0.9], [s * 2.6, 3.2, z + 0.7], 0.034, 6, { id: K.GLOW, k: 30, col: [0.9, 0.95, 1] }); m.bar([0, 3.24, z - 0.9], [s * 2.6, 3.24, z + 0.7], 0.06, 4, { col: DARK, k: 0.5 }); }
  for (const [cx, r, c] of [[-1.9, 0.09, [0.35, 0.02, 0.02]], [-1.6, 0.05, STEEL], [1.85, 0.13, [0.5, 0.51, 0.52]]]) m.bar([cx, 3.3 - r * 0.4, A + 0.2], [cx, 3.3 - r * 0.4, B], r, 7, { col: c, k: 0.6 });
  // fondo: puerta doble de vestuarios
  m.quad([W, 0, B], [-W, 0, B], [-W, H, B], [W, H, B], { id: K.PANEL, col: [0.05, 0.055, 0.07] });
  for (const s of [-1, 1]) { m.box(s > 0 ? 0.03 : -1.3, 0, B - 0.07, s > 0 ? 1.3 : -0.03, 2.35, B - 0.01, { id: K.METAL, k: 0.15, col: [0.3, 0.31, 0.33] }, 'z+'); m.box(s > 0 ? 0.3 : -1, 1.1, B - 0.08, s > 0 ? 1 : -0.3, 2, B - 0.07, { id: K.GLOW, k: 1.6, col: [1, 0.88, 0.72] }, 'z+'); }
  // caja que asoma en la grada: losa, frente con rótulo y muretes laterales
  out.box(-4.3, H, A, 4.3, 3.9, 51, { id: K.CONC, col: [0.4, 0.4, 0.39] }, 'y- z+');
  for (const s of [-1, 1]) { out.box(Math.min(s * W, s * 4.3), 0, A - 0.02, Math.max(s * W, s * 4.3), H, A + 0.35, { id: K.PANEL, col: [0.012, 0.02, 0.06] }, 'y-'); }
  out.box(-4.3, H - 0.02, A - 0.12, 4.3, H + 0.86, A, { id: K.PANEL, col: [0.012, 0.02, 0.06] }, 'z+');
  out.box(-4.32, H - 0.05, A - 0.14, 4.32, H, A, { id: K.TEAM, k: 9 }, 'z+');
  const T = TIERS[0];
  for (const s of [-1, 1]) for (let k = -1; k < 10; k++) {
    const a = k < 0 ? 0 : 0.9 + k * ROW, b = 0.9 + (k + 1) * ROW, ya = (k < 0 ? 1.1 : rowY(T, k)) + 0.95, yb = rowY(T, k + 1) + 0.95, xi = s * 4.14, xo = s * 4.28, y0 = k < 0 ? 0 : 0.5;
    const q = (px, flip) => { const p = [[px, y0, A + a], [px, y0, A + b], [px, yb, A + b], [px, ya, A + a]]; if (flip) p.reverse(); out.quad(...p, { id: K.CONC, uv: [a, 0, b, 2] }); };
    q(xi, s > 0); q(xo, s < 0); out.quad([Math.min(xi, xo), ya, A + a], [Math.min(xi, xo), yb, A + b], [Math.max(xi, xo), yb, A + b], [Math.max(xi, xo), ya, A + a], { id: K.CONC });
  }
  // rótulos (material de carteles; uv = trozo del atlas, lo rellena stadium.js)
  const slots = [
    { name: 'tunnel', a: [4.2, H + 0.05, A - 0.125], b: [-4.2, H + 0.05, A - 0.125], h: 0.78, k: 3 },
    { name: 'zawarudo', a: [1.28, 2.12, 49.16], b: [3.18, 2.12, 49.16], h: 0.7, k: 1.9, back: true },
    { name: 'vestuarios', a: [1.5, 2.5, B - 0.02], b: [-1.5, 2.5, B - 0.02], h: 0.5, k: 2.4 },
    { name: 'ataque', a: [3.32, 1.05, 46.9], b: [3.32, 1.05, 48.3], h: 1.05, k: 1 },
    { name: 'norma', a: [-3.32, 1.05, 54.7], b: [-3.32, 1.05, 53.3], h: 1.05, k: 1 },
    { name: 'opones', a: [3.32, 1.05, 59.7], b: [3.32, 1.05, 61.1], h: 1.05, k: 1 },
    { name: 'foto', a: [-3.32, 1.05, 64.3], b: [-3.32, 1.05, 62.9], h: 1.05, k: 1 },
  ];
  m.box(1.23, 2.08, 49.06, 3.23, 2.86, 49.14, { id: K.METAL, k: 0.4, col: DARK }); for (const s of [1.5, 2.95]) m.bar([s, 2.86, 49.1], [s, 3.4, 49.1], 0.02, 5, {});
  // trastos: coche de choque aparcado, cajas de material, extintor, cables, balones y bidones
  const T4 = (x, y, z, a = 0) => { const c = Math.cos(a), q = Math.sin(a); return [c, 0, -q, 0, 0, 1, 0, 0, q, 0, c, 0, x, y, z, 1]; };
  m.add(bumperCar(), T4(2.78, 0.012, 46.3, Math.PI / 2 + 0.05));
  const flight = (x, y, z, w, h, d, a) => { const b = new Mesh(), e = { id: K.METAL, k: 0.8, col: [0.55, 0.56, 0.58] }; b.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, { id: K.RUBBER, col: [0.02, 0.022, 0.028] }); for (const p of [-1, 1]) for (const r of [-1, 1]) { b.bar([p * w / 2, 0, r * d / 2], [p * w / 2, h, r * d / 2], 0.016, 5, e); b.bar([-w / 2, r > 0 ? h : 0, p * d / 2], [w / 2, r > 0 ? h : 0, p * d / 2], 0.016, 5, e); b.bar([p * w / 2, r > 0 ? h : 0, -d / 2], [p * w / 2, r > 0 ? h : 0, d / 2], 0.016, 5, e); } m.add(b, T4(x, y, z, a)); };
  flight(-3.02, 0.012, 51.2, 0.7, 0.62, 1.1, 0.03); flight(-3.05, 0.64, 51.05, 0.6, 0.4, 0.8, -0.08); flight(-3.05, 0.012, 60.6, 0.7, 0.8, 1.2, 0.02);
  for (const [x, z] of [[3.22, 51.7], [-3.22, 45.1]]) { m.bar([x, 0.5, z], [x, 0.98, z], 0.085, 12, { id: K.RUBBER, col: [0.55, 0.012, 0.01] }); m.bar([x, 0.98, z], [x, 1.1, z], 0.03, 8, { col: DARK, k: 0.4 }, 0.02); m.path([[x, 1.06, z], [x, 0.98, z - 0.13], [x, 0.62, z - 0.12]], 0.014, 5, { id: K.RUBBER, col: BLACK }); }
  const cab = (x0, seed) => { const p = []; for (let i = 0; i <= 42; i++) p.push([x0 + Math.sin(i * 0.7 + seed) * 0.05 + Math.sin(i * 0.23 + seed * 2) * 0.07, 0.026, A + 0.3 + i * 0.66]); m.path(p, 0.013, 5, { id: K.RUBBER, col: BLACK }); }; cab(2.42, 1); cab(2.5, 4); cab(-2.55, 2.2);
  for (let i = 0; i < 9; i++) { const r = 0.11, c = [-2.95 + (i % 3) * 0.2 - 0.2, 0.012 + r + (i > 5 ? 0.18 : 0), 48.3 + Math.floor(i % 6 / 3) * 0.21], b = []; for (let j = 0; j <= 7; j++) { const a = j / 7 * Math.PI; b.push([[c[0], c[1] - Math.cos(a) * r, c[2]], Math.max(0.004, Math.sin(a) * r)]); } m.limb(b, 10, { id: K.RUBBER, col: i % 4 ? [0.7, 0.7, 0.68] : [0.8, 0.45, 0.02] }); }
  return { m, out, slots };
}
/** Asiento tipo coche de competición (mira a -z). */
function bucket(col) {
  const m = new Mesh(), L = { id: K.RUBBER, col }, D = { id: K.RUBBER, col: [0.02, 0.02, 0.022] };
  m.box(-0.23, 0.38, -0.28, 0.23, 0.5, 0.2, D); m.box(-0.28, 0.36, -0.3, -0.21, 0.6, 0.2, L); m.box(0.21, 0.36, -0.3, 0.28, 0.6, 0.2, L);
  const b = new Mesh(); b.box(-0.22, 0, 0, 0.22, 0.72, 0.09, D); b.box(-0.28, 0, -0.08, -0.2, 0.62, 0.1, L); b.box(0.2, 0, -0.08, 0.28, 0.62, 0.1, L); b.box(-0.15, 0.72, -0.01, 0.15, 0.95, 0.08, L); b.box(-0.06, 0.05, -0.012, 0.06, 0.7, 0, L);
  const a = 0.22; m.add(b, [1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0.45, 0.14, 1]);
  m.box(-0.16, 0, -0.1, 0.16, 0.36, 0.14, { id: K.METAL, k: 0.4, col: DARK }, 'y-');
  return m;
}
export function dugout() { // centrado en x=0; z = d; se mete en la grada
  const m = new Mesh(), clear = new Mesh(), w = 6.05, back = 3.6, tr = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  m.quad([-w, 0.02, back], [w, 0.02, back], [w, 0.02, -0.6], [-w, 0.02, -0.6], { id: K.RUBBER, col: [0.008, 0.009, 0.011], ao: 0.6 });
  m.box(-w, 0.02, 1.9, w, 0.3, back, { id: K.PANEL, col: [0.05, 0.052, 0.06] }, 'y- z+');
  m.quad([w, 0, back], [-w, 0, back], [-w, 2.3, back], [w, 2.3, back], { id: K.PANEL, col: [0.02, 0.03, 0.08], ao: 0.7 });
  const S = bucket([0.03, 0.09, 0.4]); for (let i = 0; i < 14; i++) m.add(S, tr((i - 6.5) * 0.8, 0.3, 2.75)); for (let i = 0; i < 10; i++) m.add(S, tr((i - 4.5) * 0.8, 0.02, 1.25));
  // cubierta curva transparente con costillas
  const arc = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * 1.45; arc.push([back - 3.9 * Math.sin(a), 1.35 + 1.15 * Math.cos(a) ** 0.8]); }
  for (let i = 0; i < 8; i++) { const [z0, y0] = arc[i], [z1, y1] = arc[i + 1]; clear.quad([-w, y0, z0], [w, y0, z0], [w, y1, z1], [-w, y1, z1], { uv: [0, i, 12, i + 1] }); for (let r = 0; r <= 6; r++) { const x = -w + 2 * w * r / 6; m.bar([x, y0, z0], [x, y1, z1], 0.035, 5, { col: STEEL, k: 0.6 }); } }
  const e = arc[8]; m.bar([-w, e[1], e[0]], [w, e[1], e[0]], 0.05, 6, { col: STEEL, k: 0.6 });
  m.box(-w, 2.3, 0.6, w, 2.36, 0.72, { id: K.GLOW, k: 5, col: [0.92, 0.96, 1] });
  for (const s of [-1, 1]) { const x = s * w; for (let i = 0; i < 8; i++) { const [z0, y0] = arc[i], [z1, y1] = arc[i + 1]; clear.quad([x, 0, z0], [x, 0, z1], [x, y1, z1], [x, y0, z0], { uv: [z0, 0, z1, 2] }); } m.bar([x, 0, e[0]], [x, e[1], e[0]], 0.04, 6, { col: STEEL, k: 0.6 }); }
  // nevera, balones y botellero
  m.box(-w + 0.3, 0.02, -0.25, -w + 0.95, 0.45, 0.2, { id: K.RUBBER, col: [0.5, 0.02, 0.02] }); m.box(-w + 0.28, 0.45, -0.27, -w + 0.97, 0.52, 0.22, { id: K.RUBBER, col: WHITE });
  for (let i = 0; i < 8; i++) m.bar([w - 1 + (i % 4) * 0.12, 0.02, -0.2 + (i >> 2) * 0.12], [w - 1 + (i % 4) * 0.12, 0.24, -0.2 + (i >> 2) * 0.12], 0.036, 7, { col: [0.1, 0.35, 0.75], k: 0 });
  return { m, clear };
}
/** Une anillos de puntos (mismo número en cada uno) con normales suaves. */
function loft(m, rings, { id = K.RUBBER, k = 0, col = GREY, ao = 1 } = {}) {
  const R = rings.length, N = rings[0].length, s = m.count, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  for (let r = 0; r < R; r++) for (let i = 0; i <= N; i++) {
    const p = rings[r][i % N], t = sub(rings[r][(i + 1) % N], rings[r][(i + N - 1) % N]), v = sub(rings[Math.min(R - 1, r + 1)][i % N], rings[Math.max(0, r - 1)][i % N]);
    const n = [v[1] * t[2] - v[2] * t[1], v[2] * t[0] - v[0] * t[2], v[0] * t[1] - v[1] * t[0]], l = Math.hypot(...n) || 1; m.vert(...p, n[0] / l, n[1] / l, n[2] / l, i / N, r / R, id, k, col, ao);
  }
  for (let r = 0; r + 1 < R; r++) for (let i = 0; i < N; i++) { const a = s + r * (N + 1) + i, b = a + N + 1; m.i.push(a, b + 1, a + 1, a, b, b + 1); }
}
/** Coche de choque de La Feria, el carrito de las asistencias (morro hacia +x). */
export function bumperCar() {
  const m = new Mesh(), N = 36, paint = { id: K.RUBBER, col: [0.72, 0.012, 0.02] }, black = { id: K.RUBBER, col: [0.016, 0.016, 0.018] }, chrome = { id: K.METAL, k: 0.95, col: [0.75, 0.76, 0.78] };
  const sp = (c, e) => Math.sign(c) * Math.abs(c) ** e, ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // borde de arriba: morro alto, costados bajos y respaldo
  const top = x => 0.13 * ss(0.05, 0.5, x) - 0.1 * ss(0.72, 0.95, x) + 0.3 * ss(-0.35, -0.68, x);
  const ring = (y, a, b, up = 0, cx = 0) => Array.from({ length: N }, (_, i) => { const t = i / N * Math.PI * 2, x = cx + a * sp(Math.cos(t), 0.72), z = b * sp(Math.sin(t), 0.72); return [x, y + up * top(x), z]; });
  loft(m, [ring(0.05, 0.84, 0.44), ring(0.14, 0.9, 0.5), ring(0.34, 0.9, 0.5, 0.2), ring(0.48, 0.85, 0.47, 0.7), ring(0.55, 0.78, 0.43, 1), ring(0.57, 0.72, 0.39, 1)], paint);
  loft(m, [ring(0.57, 0.72, 0.39, 1), ring(0.52, 0.66, 0.355, 0.9), ring(0.3, 0.62, 0.33), ring(0.29, 0.02, 0.02)], black);
  const hood = []; for (let j = 0; j <= 6; j++) { const x = 0.16 + j * 0.09, w = 0.37 * Math.sqrt(Math.max(0.05, 1 - ((x - 0.1) / 0.66) ** 4)); hood.push([x, w]); } // capó
  for (let j = 0; j < 6; j++) { const [x0, w0] = hood[j], [x1, w1] = hood[j + 1], y = x => 0.57 + top(x) + 0.004; for (const s of [-1, 1]) { const a = [x0, y(x0) + 0.05, 0], b = [x0, y(x0), s * w0], c = [x1, y(x1), s * w1], d = [x1, y(x1) + 0.05, 0]; s > 0 ? m.quad(a, b, c, d, paint) : m.quad(a, d, c, b, paint); } }
  for (const z of [-0.075, 0.075]) for (let j = 0; j < 6; j++) { const [x0] = hood[j], [x1] = hood[j + 1], h = x => 0.57 + top(x) + 0.047; m.quad([x0, h(x0), z + 0.03], [x1, h(x1), z + 0.03], [x1, h(x1), z - 0.03], [x0, h(x0), z - 0.03], { id: K.RUBBER, col: [0.9, 0.62, 0.02] }); }
  // goma de los golpes, cromado y tira de neón
  const loop = (y, a, b, r, o, seg = 8) => { const p = ring(y, a, b); p.push(p[0]); m.path(p, r, seg, o); };
  loft(m, Array.from({ length: 13 }, (_, i) => { const q = i / 12 * Math.PI * 2 - Math.PI / 2; return ring(0.23 + Math.sin(q) * 0.095, 0.95 + Math.cos(q) * 0.095, 0.55 + Math.cos(q) * 0.095); }), black); loop(0.345, 0.905, 0.505, 0.014, chrome, 6); loop(0.1, 0.9, 0.5, 0.014, { id: K.TEAM, k: 7 }, 5);
  // asiento, volante, faros, número y barra de la corriente con su banderín
  m.box(-0.56, 0.29, -0.31, -0.12, 0.42, 0.31, { id: K.RUBBER, col: [0.75, 0.74, 0.7] }); m.box(-0.64, 0.4, -0.3, -0.55, 0.8, 0.3, { id: K.RUBBER, col: [0.75, 0.74, 0.7] });
  m.bar([0.2, 0.56, 0], [-0.02, 0.72, 0], 0.018, 6, chrome); const w = []; for (let i = 0; i <= 14; i++) { const t = i / 14 * Math.PI * 2; w.push([-0.03 + Math.sin(t) * 0.075, 0.73 + Math.sin(t) * 0.1, Math.cos(t) * 0.14]); } m.path(w, 0.016, 6, black); m.bar([-0.03, 0.73, -0.13], [-0.03, 0.73, 0.13], 0.012, 5, chrome);
  for (const s of [-1, 1]) { m.bar([0.72, 0.5, s * 0.24], [0.85, 0.5, s * 0.24], 0.075, 12, chrome); m.disc([0.853, 0.5, s * 0.24], [1, 0, 0], 0.066, 12, { id: K.GLOW, k: 5, col: [1, 0.93, 0.75] }); }
  m.bar([-0.78, 0.45, 0], [-0.8, 2.55, 0], 0.018, 7, chrome); m.path([[-0.8, 2.55, 0], [-0.84, 2.66, 0], [-0.95, 2.7, 0], [-1.05, 2.66, 0]], 0.014, 6, chrome);
  for (const s of [0, 1]) { const a = [-0.81, 2.4, 0], b = [-0.81, 2.12, 0], c = [-1.2, 2.26, 0.05]; s ? m.quad(a, b, c, c, { id: K.TEAM, k: 1.2 }) : m.quad(b, a, c, c, { id: K.TEAM, k: 1.2 }); }
  return m;
}
export { SECTIONS, AISLE, HOLES, aisleU };
