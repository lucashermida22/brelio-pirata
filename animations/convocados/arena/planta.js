// El recinto de la partida: muro redondo con garras que sostienen cristales, gradas llenas, estandartes y el portal del fondo. Todo con fórmulas.
// Vértices como los de modelo.js (36 bytes). materia: 0 sillares, 1 piedra, 2 hueco, 3 tela, 4 hierro, 5 latón, 6 cristal, 7 línea de luz, 8 portal, 9 carne, 10 toldo a rayas, 11 resistencia, 12 cartel, 13 letras
import { PLANTA, CRISTALES, BRASEROS, KEBAB } from './sitios.js';

const TAU = Math.PI * 2, azar = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const { muro: R, centro, borde, hondo, peldanos, portal } = PLANTA;
export const alza = (a) => { const g = Math.abs(a) * 180 / Math.PI; return g < 40 ? 1.2 : g < 80 ? 2.2 : g < 120 ? 5.4 : 7.8; };      // el muro sube hacia el fondo: por delante no tapa
export const GRADA = { r0: R + 2.1, fondo: 1.15, sube: 0.62, filas: 9 };
export const pieGrada = (a) => Math.min(alza(a), 4.2) - 0.5;

export function recinto(conPuesto = false) {
  let n = 0, cap = 1 << 16, F = new Float32Array(cap * 9), B = new Uint8Array(F.buffer), H = new Uint16Array(F.buffer); const idx = [];
  let mueve = null;      // lo que se dibuja a su tamaño y luego se coloca
  const cara = (P, m, { ao = 0.95, r = 0, cantos = 1, uv } = {}) => {
    if (mueve) P = P.map(mueve); const s = (a, b) => a.map((x, i) => x - b[i]), l = (a) => Math.hypot(...a), e = s(P[1], P[0]), g = s(P[3], P[0]), d = l(e) > 1e-5 && l(g) > 1e-5 ? [e, g] : [s(P[2], P[1]), s(P[3], P[1])], c = [d[0][1] * d[1][2] - d[0][2] * d[1][1], d[0][2] * d[1][0] - d[0][0] * d[1][2], d[0][0] * d[1][1] - d[0][1] * d[1][0]], q = l(c) || 1, W = Math.max(l(e), l(s(P[2], P[3]))), Y = Math.max(l(g), l(s(P[2], P[1])));
    if (n + 4 > cap) { cap *= 2; const Q = new Float32Array(cap * 9); Q.set(F); F = Q; B = new Uint8Array(F.buffer); H = new Uint16Array(F.buffer); }
    P.forEach((p, i) => { const o = (n + i) * 9, x = i === 1 || i === 2, y = i > 1; F.set(p, o); for (let k = 0; k < 3; k++) B[o * 4 + 12 + k] = Math.round((c[k] / q) * 127) & 255; const t = uv ? uv[i] : [x ? W : 0, y ? Y : 0]; F[o + 4] = t[0]; F[o + 5] = t[1]; B.set([m, Math.round((Array.isArray(ao) ? ao[i] : ao) * 255), Math.floor(r * 255), 0], o * 4 + 24); if (cantos) H.set([x ? W * 1000 : 0, y ? Y * 1000 : 0, W * 1000, Y * 1000], o * 2 + 14); });
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
  };
  const pol = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
  // trozo de corona entre dos ángulos y dos radios, de y0 a y1
  const tramo = (a0, a1, r0, r1, y0, y1, m, o = {}, tapas = true) => { const w = (a) => a * r0; cara([pol(a0, r0, y0), pol(a1, r0, y0), pol(a1, r0, y1), pol(a0, r0, y1)], m, { ...o, uv: [[w(a0), y0], [w(a1), y0], [w(a1), y1], [w(a0), y1]] }); cara([pol(a0, r0, y1), pol(a1, r0, y1), pol(a1, r1, y1), pol(a0, r1, y1)], m === 0 ? 1 : m, o); cara([pol(a0, r1, y0), pol(a1, r1, y0), pol(a1, r1, y1), pol(a0, r1, y1)], m, o); if (tapas) for (const a of [a0, a1]) cara([pol(a, r0, y0), pol(a, r1, y0), pol(a, r1, y1), pol(a, r0, y1)], m, o); };
  const torno = (en, perfil, lados, m, r = 0) => { for (let i = 0; i + 1 < perfil.length; i++) for (let j = 0; j < lados; j++) { const a = (j / lados) * TAU, b = ((j + 1) / lados) * TAU, p = (q, [ra, y]) => [en[0] + Math.sin(q) * ra, en[1] + y, en[2] + Math.cos(q) * ra]; cara([p(a, perfil[i]), p(b, perfil[i]), p(b, perfil[i + 1]), p(a, perfil[i + 1])], typeof m === 'function' ? m(i) : m, { r, uv: m === 9 ? [[a, perfil[i][1]], [b, perfil[i][1]], [b, perfil[i + 1][1]], [a, perfil[i + 1][1]]] : undefined, cantos: m !== 9 }); } };
  const caja = (x0, x1, y0, y1, z0, z1, m, r = 0) => { const p = (x, y, z) => [x ? x1 : x0, y ? y1 : y0, z ? z1 : z0]; for (const q of [[0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], [0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1], [0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0], [1, 0, 0, 1, 0, 1, 1, 1, 1, 1, 1, 0], [0, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1]]) cara([0, 3, 6, 9].map((i) => p(...q.slice(i, i + 3))), m, { r }); };
  // tubo que se afila por una curva: garras y cuernos
  const garra = (pts, ra, m, r) => { const L = 6, s = (a, b) => a.map((x, i) => x - b[i]), un = (a) => a.map((x) => x / (Math.hypot(...a) || 1)), cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const aros = pts.map((p, i) => { const t = un(s(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])), u = un(cr(t, Math.abs(t[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), v = cr(t, u); return Array.from({ length: L }, (_, j) => { const q = (j / L) * TAU; return p.map((x, k) => x + (u[k] * Math.cos(q) + v[k] * Math.sin(q)) * ra[i]); }); }); for (let i = 0; i + 1 < aros.length; i++) for (let j = 0; j < L; j++) cara([aros[i][j], aros[i][(j + 1) % L], aros[i + 1][(j + 1) % L], aros[i + 1][j]], m, { r }); };

  const hueco = (portal.ancho / 2 + 2.6) / R;
  // ---- muro por paños, con cornisa y zócalo
  for (let i = 0; i < 64; i++) {
    const a0 = (i / 64) * TAU - Math.PI, a1 = a0 + TAU / 64, a = (a0 + a1) / 2; if (Math.PI - Math.abs(a) < hueco) continue; const h = alza(a), r = azar(i);
    tramo(a0, a1, R, R + 1.5, -0.1, h, 0, { ao: [0.55, 0.55, 1, 1], r, cantos: 0 }, false); tramo(a0, a1, R - 0.22, R + 1.75, h, h + 0.42, 1, { r }, false); if (h > 4) { tramo(a0, a1, R - 0.3, R, -0.1, 0.55, 1, { r }, false); tramo(a0, a1, R - 0.14, R, h * 0.72, h * 0.72 + 0.28, 1, { r }, false); }
    if (i % 2 === 0) tramo(a0 + 0.02, a1 - 0.02, R + 0.55, R + 1.45, h + 0.42, h + 1.0, 1, { r });
    // gradas
    const pie = pieGrada(a); for (let f = 0; f < GRADA.filas; f++) { const r0 = GRADA.r0 + f * GRADA.fondo, y = pie + f * GRADA.sube; cara([pol(a0, r0, y - 1.2), pol(a1, r0, y - 1.2), pol(a1, r0, y), pol(a0, r0, y)], 1, { r, ao: [0.4, 0.4, 0.9, 0.9] }); cara([pol(a0, r0, y), pol(a1, r0, y), pol(a1, r0 + GRADA.fondo, y), pol(a0, r0 + GRADA.fondo, y)], 1, { r: azar(i * 9 + f), ao: 0.9 }); }
    const rf = GRADA.r0 + GRADA.filas * GRADA.fondo, yf = pie + GRADA.filas * GRADA.sube; tramo(a0, a1, rf, rf + 1.4, pie, yf + 1.6, 0, { r, cantos: 0 }, false);
  }
  // ---- contrafuertes entre cuñas, con la garra de dragón y su cristal; la línea de luz trepa por delante
  for (const a of CRISTALES) {
    const h = Math.max(alza(a - 0.02), alza(a + 0.02)), w = 1.25 / R, top = h + 0.9; tramo(a - w, a + w, R - 0.75, R + 2.1, -0.1, top, 0, { r: azar(a), cantos: 0 }); tramo(a - w * 1.18, a + w * 1.18, R - 1.0, R + 2.3, top, top + 0.45, 1, { r: azar(a + 1) }); tramo(a - w * 1.18, a + w * 1.18, R - 1.0, R - 0.6, -0.1, 0.7, 1, { r: 0.4 });
    cara([pol(a - 0.007, R - 1.02, 0.02), pol(a + 0.007, R - 1.02, 0.02), pol(a + 0.007, R - 0.78, top), pol(a - 0.007, R - 0.78, top)], 7, { cantos: 0, uv: [[0, 0], [1, 0], [1, top], [0, top]] });
    const c = pol(a, R + 0.6, top + 0.45); for (let k = 0; k < 4; k++) { const q = a + k * TAU / 4 + 0.4, p = (r, y) => [c[0] + Math.sin(q) * r, c[1] + y, c[2] + Math.cos(q) * r]; garra([p(0.35, -0.1), p(1.0, 0.45), p(1.2, 1.1), p(0.95, 1.75), p(0.45, 2.15)], [0.42, 0.40, 0.31, 0.21, 0.03], 1, azar(k + a)); }
    torno([c[0], c[1] + 0.35, c[2]], [[0, 0], [0.62, 0.75], [0.52, 1.45], [0, 2.3]], 6, 6, azar(a * 2));
  }
  // ---- estandartes en el muro alto
  for (const c of [-140, -100, 100, 140]) for (const s of [-10.5, 0, 10.5]) { const a = (c + s) * Math.PI / 180, w = 0.62 / R, h = alza(a); if (Math.PI - Math.abs(a) < hueco + 0.06) continue; for (let q = 0; q < 6; q++) { const y = (k) => h - 0.35 - k * (h * 0.66) / 6; cara([pol(a - w, R - 0.36, y(q)), pol(a + w, R - 0.36, y(q)), pol(a + w, R - 0.36, y(q + 1)), pol(a - w, R - 0.36, y(q + 1))], 3, { r: azar(a), cantos: 0, uv: [[0, q / 6], [1, q / 6], [1, (q + 1) / 6], [0, (q + 1) / 6]] }); } }
  // ---- portal: dos torres, arco apuntado con cuernos y el velo de luz
  { const x = portal.ancho / 2, z = portal.z, H = portal.alto; for (const s of [-1, 1]) { const u = (p, q) => [Math.min(s * p, s * q), Math.max(s * p, s * q)]; caja(...u(x, x + 2.4), -0.1, H + 0.6, z - 1.4, z + 0.9, 0, 0.3); caja(...u(x - 0.15, x + 2.6), H + 0.6, H + 1.2, z - 1.6, z + 1.1, 1, 0.6); caja(...u(x - 0.12, x + 2.6), -0.1, 0.9, z - 1.5, z + 1.15, 1, 0.5); garra([[s * (x + 1.2), H + 1.1, z], [s * (x + 2.0), H + 2.6, z + 0.2], [s * (x + 2.0), H + 4.2, z + 0.5], [s * (x + 1.0), H + 5.6, z + 0.9]], [0.95, 0.78, 0.5, 0.04], 1, 0.7); }
    const N = 10, b = (k) => { const t = (k / N) * 2 - 1; return [t * x, H * 0.66 + H * 0.34 * (1 - Math.abs(t) ** 1.7)]; }; for (let k = 0; k < N; k++) { const [xa, ya] = b(k), [xb, yb] = b(k + 1), T = H + 1.7; for (const d of [0.7, -1.2]) cara([[xa, ya, z + d], [xb, yb, z + d], [xb, T, z + d], [xa, T, z + d]], 0, { r: 0.4, cantos: 0, uv: [[xa, ya], [xb, yb], [xb, T], [xa, T]] }); cara([[xa, ya, z + 0.7], [xb, yb, z + 0.7], [xb, yb, z - 1.2], [xa, ya, z - 1.2]], 1, { ao: 0.6 }); cara([[xa, T, z + 0.7], [xb, T, z + 0.7], [xb, T, z - 1.2], [xa, T, z - 1.2]], 1); cara([[xa, 0, z], [xb, 0, z], [xb, yb, z], [xa, ya, z]], 8, { cantos: 0, uv: [[xa, 0], [xb, 0], [xb, yb], [xa, ya]] }); }
    torno([0, H + 0.95, z + 0.95], [[0, -0.75], [0.62, 0], [0, 0.95]], 4, 6, 0.5);
    // pretiles del camino
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const z0 = -12.4 - k * 1.75, u = [s * 2.75, s * 3.35].sort((p, q) => p - q); caja(...u, -0.1, 0.72 + 0.06 * (k % 2), z0 - 1.7, z0, 1, azar(k + s)); } }
  for (const [x, z] of BRASEROS) { torno([x, 0, z], [[1.0, 0], [1.0, 0.4], [0.72, 0.5], [0.58, 1.5], [0.8, 1.7], [0.8, 1.95], [0, 1.95]], 8, 1, azar(x)); torno([x, 0, z], [[0.4, 1.95], [0.95, 2.35], [1.02, 2.6], [0.84, 2.6], [0.74, 2.35], [0, 2.35]], 12, (i) => (i > 3 ? 2 : 5), 0.5); }
  // ---- el puesto de kebab, abierto por arriba y por delante para que se vea a Jordi
  { const { pos, giro, talla } = KEBAB, co = Math.cos(giro) * talla, si = Math.sin(giro) * talla; mueve = ([x, y, z]) => [pos[0] + x * co + z * si, pos[1] + y * talla, pos[2] + z * co - x * si];
    const cx = conPuesto ? 0.35 : 0, alza = conPuesto ? 2.95 : 2.35; caja(-1.75, 2.45, -0.18, 0, -0.95, 1.65, 1, 0.3); for (const s of [-1.42, 1.32]) caja(cx + s, cx + s + 0.1, 0, alza, -0.9, -0.74, 5, 0.4);
    if (!conPuesto) {      // el de verdad lo pone puesto.js
    caja(-1.35, 1.35, 0, 0.9, 0.62, 1.0, 10, 0.2); for (const s of [-1.35, 1.17]) caja(s, s + 0.18, 0, 0.9, -0.7, 0.62, 10, 0.5); caja(-1.45, 1.45, 0.9, 0.98, 0.52, 1.12, 5, 0.3); for (const s of [-1.45, 1.07]) caja(s, s + 0.38, 0.9, 0.98, -0.75, 0.52, 5, 0.6); caja(-1.4, 1.4, 0, 0.1, 1.0, 1.06, 1, 0.4);
    caja(-1.4, 1.4, 0, 2.3, -0.86, -0.78, 12, 0.3);
    // asador: base, resistencia, varilla y el cono de carne
    caja(-1.06, -0.36, 0.98, 1.05, 0.55, 1.05, 4, 0.2); caja(-1.14, -1.06, 1.05, 2.1, 0.5, 1.06, 11, 0.5); caja(-1.14, -0.4, 2.1, 2.16, 0.62, 1.0, 5, 0.7); torno([-0.7, 1.05, 0.82], [[0.0, 0], [0.26, 0], [0.26, 0.03], [0.13, 0.05], [0.19, 0.12], [0.25, 0.34], [0.30, 0.62], [0.32, 0.82], [0.25, 0.94], [0, 0.97]], 36, 9, 0.4);
    // lo del mostrador: panes, lechuga, tomate, salsas y platos
    for (let i = 0; i < 4; i++) torno([-0.18 + i * 0.05, 0.98 + i * 0.045, 0.84], [[0.0, 0], [0.17, 0.005], [0.17, 0.04], [0, 0.055]], 9, 5, 0.3); [[0.28, 14], [0.56, 15], [0.84, 16]].forEach(([x, m]) => { caja(x - 0.12, x + 0.12, 0.98, 1.05, 0.68, 1.0, 1, 0.4); torno([x, 1.03, 0.84], [[0.13, 0], [0.11, 0.07], [0.05, 0.11], [0, 0.12]], 7, m, 0.5); }); [[1.12, 15], [1.26, 5], [1.19, 14]].forEach(([x, m], i) => torno([x, 0.98, 0.76 + (i === 2) * 0.14], [[0.05, 0], [0.05, 0.19], [0.015, 0.23], [0.01, 0.3], [0, 0.3]], 7, m, 0.5));
    }
    // cartel echado hacia atrás, con las letras de bulto, y el toldo por detrás
    const antes = mueve, echa = ([x, y, z]) => antes([cx + x, alza + y * 0.8, -0.72 - y * 0.6 + z]); mueve = echa; caja(-1.55, 1.55, 0, 0.92, -0.08, 0, 12, 0.5); for (const [a, b, c, d] of [[-1.6, 1.6, -0.05, 0.03], [-1.6, 1.6, 0.89, 0.97], [-1.6, -1.52, 0, 0.92], [1.52, 1.6, 0, 0.92]]) caja(a, b, c, d, -0.1, 0.06, 5, 0.4);
    const L = { K: '1001101011001010' + '1001', E: '1110100011001000' + '1110', B: '1110100111101001' + '1110', A: '0110100111111001' + '1001' }, u = 0.128; let x0 = -1.44; for (const l of 'KEBAB') { [...L[l]].forEach((c, k) => { if (c === '1') { const x = x0 + (k % 4) * u, y = 0.78 - (k >> 2) * u; caja(x, x + u, y - u * 0.9, y + u * 0.1, 0, 0.09, 13, 0.5); } }); x0 += (l === 'E' ? 4 : 5) * u; } mueve = null; }
  return { vb: F.slice(0, n * 9), ib: new Uint32Array(idx), nv: n };
}

// El suelo, con los peldaños del centro de verdad
export function plaza(k = 192) {
  const aros = [[centro, -hondo]]; for (let i = 0; i < peldanos; i++) { const r = centro + ((borde - centro) * (i + 0) / peldanos), y = -hondo * (1 - (i + 1) / peldanos); aros.push([r + 0.002, y], [centro + ((borde - centro) * (i + 1)) / peldanos, y]); } aros.push([R + 0.4, 0]);
  const p = [0, -hondo, 0], i = []; aros.forEach(([r, y], f) => { for (let j = 0; j < k; j++) { const a = (j / k) * TAU; p.push(Math.sin(a) * r, y, Math.cos(a) * r); const x = 1 + f * k + j, z = 1 + f * k + ((j + 1) % k); if (!f) i.push(0, x, z); else i.push(x - k, x, z, x - k, z, z - k); } });
  return { vb: new Float32Array(p), ib: new Uint32Array(i) };
}

// El público: cuánta gente y dónde. [x, y, z, azar] por persona
export function publico() {
  const l = []; for (let f = 0; f < GRADA.filas; f++) { const r = GRADA.r0 + (f + 0.5) * GRADA.fondo, n = Math.floor((TAU * r) / 1.05); for (let i = 0; i < n; i++) { const q = azar(f * 91 + i * 3.7), a = ((i + 0.6 * (azar(q * 77) - 0.5)) / n) * TAU - Math.PI; if (q < 0.34 || Math.PI - Math.abs(a) < 0.42) continue; l.push(Math.sin(a) * r, pieGrada(a) + f * GRADA.sube, Math.cos(a) * r, azar(q * 991)); } } return new Float32Array(l);
}

// Los dibujos del suelo, uno por equipo: 4 × 2 en una lámina. Trazo gordo y plano, como tallado. Rojo, relleno oscuro; verde, relleno claro; alfa, dónde hay dibujo
export function dibujos() {
  const L = 512, c = document.createElement('canvas'); c.width = L * 4; c.height = L * 2; const x = c.getContext('2d'); x.lineJoin = x.lineCap = 'round';
  const O = '#f00', C = '#0f0', M = '#7f7f00', T = 15; let col = C;
  const forma = (f, k = col, g = T) => { x.beginPath(); f(x); x.fillStyle = k; x.fill(); if (g) { x.lineWidth = g; x.strokeStyle = O; x.stroke(); } }, poli = (...p) => (q) => { p.forEach(([a, b], i) => q[i ? 'lineTo' : 'moveTo'](a, b)); q.closePath(); }, raya = (g, ...p) => { x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.lineWidth = g; x.strokeStyle = O; x.stroke(); }, red = (a, b, w, h, r) => (q) => q.roundRect(a, b, w, h, r), bola = (a, b, r, s = r) => (q) => q.ellipse(a, b, r, s, 0, 0, TAU);
  const en = (i, f) => { x.save(); x.translate((i % 4) * L, (i >> 2) * L); f(); x.restore(); }, gira = (a, b, g, f) => { x.save(); x.translate(a, b); x.rotate(g); f(); x.restore(); };
  en(0, () => {      // taza humeante y bloque
    forma(poli([285, 235], [390, 190], [470, 235], [470, 350], [375, 400], [285, 350]), M); forma(poli([285, 235], [390, 190], [470, 235], [375, 282]), C); raya(T, [375, 282], [375, 400]); raya(8, [310, 300], [345, 317]); raya(8, [410, 315], [440, 300]);
    x.lineWidth = 40; x.strokeStyle = O; x.beginPath(); x.ellipse(78, 300, 42, 50, 0, 0, TAU); x.stroke(); x.lineWidth = 14; x.strokeStyle = C; x.stroke(); forma((q) => { q.moveTo(90, 225); q.lineTo(300, 225); q.quadraticCurveTo(300, 400, 235, 420); q.lineTo(155, 420); q.quadraticCurveTo(90, 400, 90, 225); q.closePath(); }); forma(bola(195, 225, 105, 30), M); for (const a of [150, 195, 240]) { x.beginPath(); x.moveTo(a, 175); x.bezierCurveTo(a - 38, 140, a + 38, 115, a, 75); x.lineWidth = 20; x.strokeStyle = C; x.stroke(); }
  });
  en(1, () => {      // pico y galleta
    gira(215, 270, 0.72, () => { forma(red(-20, -150, 40, 340, 16), M); forma((q) => { q.moveTo(-175, -70); q.quadraticCurveTo(0, -245, 175, -70); q.quadraticCurveTo(0, -150, -175, -70); q.closePath(); }); }); forma(bola(345, 345, 105)); for (const [a, b, r] of [[310, 305, 17], [375, 300, 20], [400, 365, 16], [330, 375, 21], [290, 350, 11], [365, 415, 13]]) forma(bola(a, b, r), O, 0); forma(bola(442, 262, 34), O, 0);
  });
  en(2, () => {      // manillar y careta
    x.lineWidth = 48; x.strokeStyle = O; const man = () => { x.beginPath(); x.moveTo(60, 120); x.quadraticCurveTo(170, 95, 210, 190); x.lineTo(302, 190); x.quadraticCurveTo(342, 95, 452, 120); x.stroke(); }; man(); x.lineWidth = 20; x.strokeStyle = C; man(); for (const s of [[40, 100], [392, 100]]) forma(red(s[0], s[1], 80, 40, 18), O); forma(bola(256, 195, 56)); forma(bola(256, 195, 28), M, 8);
    forma((q) => { q.moveTo(130, 270); q.quadraticCurveTo(256, 235, 382, 270); q.quadraticCurveTo(385, 400, 256, 470); q.quadraticCurveTo(127, 400, 130, 270); q.closePath(); }); for (const s of [-1, 1]) forma((q) => { q.moveTo(256 + s * 28, 335); q.quadraticCurveTo(256 + s * 65, 280, 256 + s * 102, 318); q.quadraticCurveTo(256 + s * 65, 350, 256 + s * 28, 335); q.closePath(); }, O, 0); raya(13, [215, 405], [256, 418], [297, 405]); raya(10, [256, 345], [246, 378], [262, 380]);
  });
  en(3, () => {      // cohete y rollo de kebab
    gira(180, 250, 0.32, () => { forma(poli([-58, 60], [-112, 150], [-48, 122]), M); forma(poli([58, 60], [112, 150], [48, 122]), M); forma(poli([-34, 128], [0, 215], [34, 128]), M); forma((q) => { q.moveTo(0, -195); q.quadraticCurveTo(95, -60, 52, 128); q.lineTo(-52, 128); q.quadraticCurveTo(-95, -60, 0, -195); q.closePath(); }); forma(bola(0, -38, 30), O, 0); forma(bola(0, -38, 15), C, 0); });
    gira(372, 300, 0.2, () => { for (const [a, b] of [[-46, -98], [0, -118], [46, -98]]) forma(bola(a, b, 38, 32), M); forma(poli([-86, -78], [86, -78], [34, 150], [-34, 150])); raya(11, [-70, -10], [64, -48]); raya(11, [-52, 66], [52, 30]); });
  });
  en(4, () => {      // cubo de playa, pala y montón de arena: la Arenita
    forma((q) => { q.moveTo(40, 440); q.quadraticCurveTo(120, 330, 205, 372); q.quadraticCurveTo(300, 300, 380, 372); q.quadraticCurveTo(450, 380, 474, 440); q.closePath(); }, M); x.lineWidth = 16; x.strokeStyle = O; x.beginPath(); x.arc(200, 180, 98, Math.PI, TAU); x.stroke(); forma(poli([88, 180], [312, 180], [278, 385], [122, 385])); forma(red(76, 160, 248, 42, 14), M); raya(12, [108, 280], [292, 280]); forma(bola(200, 330, 20), O, 0);
    gira(392, 235, 0.22, () => { forma(red(-13, -150, 26, 190, 10), M); forma(red(-46, -178, 92, 36, 16)); forma((q) => { q.moveTo(-52, 30); q.lineTo(52, 30); q.lineTo(46, 110); q.quadraticCurveTo(0, 185, -46, 110); q.closePath(); }); });
  });
  en(5, () => { forma(poli([60, 410], [205, 130], [275, 265], [330, 190], [455, 410])); forma(poli([160, 215], [205, 130], [250, 215], [222, 238], [204, 212], [184, 240]), M); raya(9, [330, 190], [350, 270], [330, 320]); });      // la sierra
  en(6, () => { forma(poli([90, 380], [70, 170], [165, 260], [256, 120], [347, 260], [442, 170], [422, 380])); forma(red(85, 375, 342, 52, 12), M); for (const a of [165, 256, 347]) forma(bola(a, 330, 18), O, 0); });      // corona
  en(7, () => { x.lineWidth = 46; x.strokeStyle = O; const t = () => { x.beginPath(); x.moveTo(190, 370); x.lineTo(190, 130); x.lineTo(380, 95); x.lineTo(380, 335); x.stroke(); }; t(); x.lineWidth = 22; x.strokeStyle = C; t(); for (const [a, b] of [[148, 378], [338, 343]]) gira(a, b, -0.35, () => forma(bola(0, 0, 62, 46))); });      // música
  return c;
}
