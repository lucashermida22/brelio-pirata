// Cuenco del «Lerelio Arena»: solo números, sin motor. Lo usan stadium.js (gradas) y crowd.js (público).
// Todo el estadio son curvas paralelas a una superelipse: un punto se da con
//   u ∈ [0,1)  posición alrededor (0 = centro del lado +Z, el del túnel; crece hacia +X)
//   d          metros hacia fuera desde la primera fila (d=0 → |x|=61, |z|=42)
// Así cada fila mide siempre lo mismo de fondo y las piezas radiales se pueden instanciar.

const A = 61, B = 42, EXP = 7, N = 4096, DREF = 40;

const X0 = new Float64Array(N + 1), Z0 = new Float64Array(N + 1), PH = new Float64Array(N + 1), S0 = new Float64Array(N + 1);
for (let i = 0, prev = 0; i <= N; i++) {
  const t = (i / N) * Math.PI * 2, sx = Math.sin(t), cz = Math.cos(t);
  const r = (Math.abs(sx / A) ** EXP + Math.abs(cz / B) ** EXP) ** (-1 / EXP);
  const x = r * sx, z = r * cz;
  let ph = Math.atan2(Math.sign(x) * (Math.abs(x) / A) ** (EXP - 1) / A, Math.sign(z) * (Math.abs(z) / B) ** (EXP - 1) / B);
  while (ph < prev - 1e-3) ph += Math.PI * 2;
  if (i === 0) ph = 0; else if (i === N) ph = Math.PI * 2;
  X0[i] = x; Z0[i] = z; PH[i] = prev = ph;
  S0[i] = i ? S0[i - 1] + Math.hypot(x - X0[i - 1], z - Z0[i - 1]) : 0;
}
const LEN0 = S0[N], TAU = Math.PI * 2;

/** Longitud de la curva a distancia d. */
export const lenAt = d => LEN0 + d * TAU;

const out = { x: 0, z: 0, phi: 0, nx: 0, nz: 1, s: 0 };
function find(s, d) { // índice (con decimales) del punto que está a s metros sobre la curva d
  let lo = 0, hi = N;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S0[m] + d * PH[m] <= s) lo = m; else hi = m; }
  const a = S0[lo] + d * PH[lo], b = S0[hi] + d * PH[hi];
  return lo + (b > a ? (s - a) / (b - a) : 0);
}
function sample(k, d, o) {
  const i = Math.min(N - 1, k | 0), f = k - i, j = i + 1;
  const ph = PH[i] + (PH[j] - PH[i]) * f;
  o.nx = Math.sin(ph); o.nz = Math.cos(ph); o.phi = ph;
  o.x = X0[i] + (X0[j] - X0[i]) * f + o.nx * d;
  o.z = Z0[i] + (Z0[j] - Z0[i]) * f + o.nz * d;
  o.s = S0[i] + (S0[j] - S0[i]) * f + d * ph;
  return o;
}
const wrap = u => u - Math.floor(u);

/** Punto (u, d) → { x, z, phi (ángulo de la normal hacia fuera; giro Y), nx, nz, s (metros a lo largo) }. Reutiliza `o` si se le pasa. */
export function at(u, d, o = { ...out }) { return sample(find(wrap(u) * lenAt(DREF), DREF), d, o); }
/** Igual, pero avanzando s metros sobre la curva d (vale negativo o más de una vuelta). */
export function atS(s, d, o = { ...out }) { const L = lenAt(d); return sample(find(((s % L) + L) % L, d), d, o); }
/** u del punto que está a s metros sobre la curva d. */
export function uOfS(s, d) { const L = lenAt(d), k = find(((s % L) + L) % L, d), i = Math.min(N - 1, k | 0), f = k - i; return (S0[i] + (S0[i + 1] - S0[i]) * f + DREF * (PH[i] + (PH[i + 1] - PH[i]) * f)) / lenAt(DREF); }

// ── Gradas ───────────────────────────────────────────────────
export const ROW = 0.8, SEAT = 0.5, SECTIONS = 44, AISLE = 0.62; // fondo de fila, ancho de asiento, sectores, medio pasillo
/** d0: borde delantero; y0: altura del suelo de la 1ª fila; rise/acc: contrahuella y cuánto crece por fila. */
export const TIERS = [
  { id: 0, d0: 0.9, y0: 1.1, rows: 28, rise: 0.27, acc: 0.006 },
  { id: 1, d0: 19.6, y0: 14.6, rows: 15, rise: 0.5, acc: 0 },
  { id: 2, d0: 30.4, y0: 25.4, rows: 22, rise: 0.57, acc: 0 },
];
export const rowY = (t, k) => t.y0 + k * t.rise + t.acc * k * (k - 1) / 2;
export const rowD = (t, k) => t.d0 + k * ROW;
export const aisleU = k => (k + 0.5) / SECTIONS;

const sm = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Luz que llega a cada sitio (0..1): cae bajo los voladizos, hacia las filas de atrás y en las gradas altas. Para oscurecer también al público. */
export const seatShade = (tier, d) => {
  const id = typeof tier === 'object' ? tier.id : tier;
  return id === 0 ? 1 - 0.74 * sm(9, 22.5, d) : id === 1 ? 0.86 - 0.62 * sm(22.5, 31, d) : 0.72 - 0.46 * sm(33, 47, d);
};

// Huecos en la grada: { tier, r0, r1 (sin incluir), u, half (m), kind }
export const HOLES = [{ tier: 0, r0: 0, r1: 10, u: 0, half: 4.3, kind: 'tunnel' }];
for (const s of [-1, 1]) HOLES.push({ tier: 0, r0: 0, r1: 5, u: wrap(uOfS(s * 15, 0)), half: 6.2, kind: 'dugout' });
for (let k = 0; k < SECTIONS; k++) {
  if (k % 2) HOLES.push({ tier: 0, r0: 13, r1: 20, u: aisleU(k), half: 1.48, kind: 'vom' });
  else HOLES.push({ tier: 2, r0: 3, r1: 8, u: aisleU(k), half: 1.48, kind: 'vom' });
}

/** Tramos de una fila: [{ s0, s1, kind:'seats'|'aisle'|'hole' }] en metros sobre la curva d, en orden y sin solaparse. */
export function rowSpans(t, k) {
  const d = rowD(t, k), L = lenAt(d), q = [];
  for (const h of HOLES) if (h.tier === t.id && k >= h.r0 && k < h.r1) { const s = at(h.u, d).s; q.push([s - h.half, s + h.half, 'hole']); }
  for (let i = 0; i < SECTIONS; i++) {
    const s = at(aisleU(i), d).s;
    if (!q.some(h => h[2] === 'hole' && (Math.abs((h[0] + h[1]) / 2 - s) < 0.7 + (h[1] - h[0]) / 2))) q.push([s - AISLE, s + AISLE, 'aisle']);
  }
  q.sort((a, b) => a[0] - b[0]);
  const r = [];
  for (let i = 0; i < q.length; i++) {
    const n = q[(i + 1) % q.length], end = i + 1 < q.length ? n[0] : n[0] + L;
    r.push({ s0: q[i][0], s1: q[i][1], kind: q[i][2] });
    if (end - q[i][1] > SEAT) r.push({ s0: q[i][1], s1: end, kind: 'seats' });
  }
  return r;
}
/** Cuántos asientos caben en un tramo (se reparten a partes iguales). */
export const seatsIn = sp => Math.max(1, Math.floor((sp.s1 - sp.s0) / SEAT));

export function rand(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * Plazas ocupadas: Float32Array [x, y (pies), z, yaw, …], con yaw mirando al campo (un muñeco que mira a +Z girado yaw en Y).
 * Va barajada: cualquier prefijo es una muestra uniforme de todo el estadio.
 */
export function seatPlan({ fill = 0.9, seed = 7 } = {}) {
  const R = rand(seed), v = [], o = { ...out };
  for (const t of TIERS) for (let k = 0; k < t.rows; k++) {
    const y = rowY(t, k);
    for (const sp of rowSpans(t, k)) {
      if (sp.kind !== 'seats') continue;
      const n = seatsIn(sp), w = (sp.s1 - sp.s0) / n;
      for (let i = 0; i < n; i++) {
        if (R() > fill) continue;
        const s = sp.s0 + (i + 0.5) * w;
        atS(s, rowD(t, k), o);
        v.push(o.x + o.nx * 0.34, y, o.z + o.nz * 0.34, o.phi + Math.PI);
      }
    }
  }
  const n = v.length / 4, a = new Float32Array(v);
  for (let i = n - 1; i > 0; i--) {
    const j = (R() * (i + 1)) | 0;
    for (let c = 0; c < 4; c++) { const x = a[i * 4 + c]; a[i * 4 + c] = a[j * 4 + c]; a[j * 4 + c] = x; }
  }
  return a;
}
