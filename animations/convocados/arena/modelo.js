// El anfiteatro entero, hecho con fórmulas: podio, dos graderíos, arquería en ruinas, puerta grande, estandartes y escombros.
// Se construye en coordenadas de elipse: u (arco, de 0 a ARCOS), d (metros hacia fuera desde el borde del ruedo) e y.
// Cada vértice: sitio (3 f32), normal (snorm8x4), foto en metros (2 f32), [materia, luz que le llega, azar, 0] (unorm8x4) y [x, y, ancho, alto] en la cara, en milímetros (uint16x4), para gastar los cantos; ancho 0, sin cantos. 36 bytes.
// materia: 0 bloques, 1 piedra gastada, 2 hueco oscuro, 3 tela, 4 hierro
import { RUEDO, SOL, BRASEROS } from './sitios.js';

export const ARCOS = 64;
const [A, B] = RUEDO, TAU = Math.PI * 2, PASOS = 4096;
const azar = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// arcos de igual anchura a media grada
const tabla = (() => { const l = [0]; for (let i = 1; i <= PASOS; i++) { const a = ((i - 0.5) / PASOS) * TAU; l.push(l[i - 1] + Math.hypot((A + 12) * Math.sin(a), (B + 12) * Math.cos(a))); } const L = l[PASOS], t = []; let i = 0; for (let k = 0; k <= PASOS; k++) { const q = (k / PASOS) * L; while (i < PASOS - 1 && l[i + 1] < q) i++; t.push(((i + (q - l[i]) / (l[i + 1] - l[i])) / PASOS) * TAU); } return t; })();
export const angulo = (u) => { const x = ((((u / ARCOS) % 1) + 1) % 1) * PASOS, i = Math.floor(x), k = x - i; return tabla[i] + (tabla[Math.min(i + 1, PASOS)] - tabla[i]) * k; };
export const punto = (u, d, y) => { const a = angulo(u); return [(A + d) * Math.cos(a), y, (B + d) * Math.sin(a)]; };
const ancho = (d) => { const p = punto(0.5, d, 0), q = punto(1.5, d, 0); return Math.hypot(p[0] - q[0], p[2] - q[2]); };

// Por el lado del sol la arquería se ha caído: por ahí entra la luz
const uSol = (() => { let m = 9, r = 0; const a = Math.atan2(SOL[2], SOL[0]); for (let u = 0; u < ARCOS; u += 0.05) { const p = punto(u, 24, 0), b = Math.atan2(p[2], p[0]), e = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); if (e < m) { m = e; r = u; } } return r; })();
const lejosSol = (u) => { const e = Math.abs(u - uSol) % ARCOS; return Math.min(e, ARCOS - e); };

export const CORTE = { podio: 3.1, filas1: 12, alza: 0.4, huella: 0.82, muro: 2.7, filas2: 8 };
export function anfiteatro(adornos = false) {
  let cap = 1 << 18, n = 0, F = new Float32Array(cap * 9), Bt = new Uint8Array(F.buffer), Me = new Uint16Array(F.buffer), idx = [], cantos = 0;
  const vert = (p, no, uv, m, ao, r, me) => { if (n >= cap) { cap *= 2; const G = new Float32Array(cap * 9); G.set(F); F = G; Bt = new Uint8Array(F.buffer); Me = new Uint16Array(F.buffer); } const o = n * 9, b = o * 4; F[o] = p[0]; F[o + 1] = p[1]; F[o + 2] = p[2]; for (let i = 0; i < 3; i++) Bt[b + 12 + i] = Math.round(no[i] * 127) & 255; F[o + 4] = uv[0]; F[o + 5] = uv[1]; Bt[b + 24] = m; Bt[b + 25] = Math.round(Math.min(1, ao) * 255); Bt[b + 26] = Math.floor(r * 255); for (let i = 0; i < 4; i++) Me[o * 2 + 14 + i] = Math.min(65535, Math.round(me[i] * 1000)); return n++; };
  const cara = (P, U, m, ao, r = 0) => { const a = [0, 1, 2].map((i) => P[1][i] - P[0][i]), b = [0, 1, 2].map((i) => P[3][i] - P[0][i]), c = [0, 1, 2].map((i) => P[2][i] - P[0][i]), q = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; let no = q(a, b); if (Math.hypot(...no) < 1e-7) no = q(a, c); if (Math.hypot(...no) < 1e-7) no = q(c, b); const l = Math.hypot(...no) || 1; no = no.map((x) => x / l); const k = typeof ao === 'number' ? [ao, ao, ao, ao] : ao, W = Math.hypot(...a), Hh = Math.hypot(...b), i = P.map((p, j) => vert(onda(p), no, U[j], m, k[j], r, cantos ? [j === 1 || j === 2 ? W : 0, j > 1 ? Hh : 0, W, Hh] : [0, 0, 0, 0]))[0]; idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const onda = ([x, y, z]) => { if (y < 0.05) return [x, y, z]; const a = Math.sin(x * 1.31 + z * 0.77 + y * 0.6), b = Math.sin(z * 1.53 - x * 0.62 + y * 0.9 + 1.7), c = Math.sin(x * 0.83 + z * 1.17 + 4.1); return [x + a * 0.022, y + (c + a * b) * 0.024, z + b * 0.022]; };      // nada está ya del todo recto
  // cara en vertical a distancia d, o tumbada a altura y, o de perfil en u
  const frente = (u0, u1, d, y0, y1, m, ao, r) => { const w = ancho(d); cara([punto(u0, d, y0), punto(u1, d, y0), punto(u1, d, y1), punto(u0, d, y1)], [[u0 * w, y0], [u1 * w, y0], [u1 * w, y1], [u0 * w, y1]], m, ao, r); };
  const suelo = (u0, u1, d0, d1, y, m, ao, r) => { const w = ancho(d0); cara([punto(u0, d0, y), punto(u1, d0, y), punto(u1, d1, y), punto(u0, d1, y)], [[u0 * w, d0], [u1 * w, d0], [u1 * w, d1], [u0 * w, d1]], m, ao, r); };
  const perfil = (u, d0, d1, y0, y1, m, ao, r) => cara([punto(u, d0, y0), punto(u, d1, y0), punto(u, d1, y1), punto(u, d0, y1)], [[d0, y0], [d1, y0], [d1, y1], [d0, y1]], m, ao, r);
  const caja = (u0, u1, d0, d1, y0, y1, m, ao = 0.9, r = 0) => { cantos = 1; frente(u0, u1, d0, y0, y1, m, [ao * 0.75, ao * 0.75, ao, ao], r); frente(u0, u1, d1, y0, y1, m, ao * 0.8, r); perfil(u0, d0, d1, y0, y1, m, ao * 0.8, r); perfil(u1, d0, d1, y0, y1, m, ao * 0.8, r); suelo(u0, u1, d0, d1, y1, m, ao, r); suelo(u0, u1, d0, d1, y0, m, ao * 0.5, r); cantos = 0; };
  // muro con un arco. techo(x) da la altura del muro en cada sitio: así salen las ruinas
  const arco = (u0, u1, d0, d1, y0, techo, hueco, imposta, m, r, fondo) => {
    const w = ancho(d0), L = (u1 - u0) * w, uc = (u0 + u1) / 2, X = []; for (const k of [0, 0.35, 0.7, 1]) X.push([-L / 2 + (L / 2 - hueco) * k, y0]);
    const S = 10; for (let i = 1; i < S; i++) { const a = Math.PI * (1 - i / S); X.push([Math.cos(a) * hueco, imposta + Math.sin(a) * hueco]); } for (const k of [1, 0.7, 0.35, 0]) X.push([L / 2 - (L / 2 - hueco) * k, y0]);
    const U = (x) => uc + x / w; let antes = null;
    for (let i = 0; i + 1 < X.length; i++) {
      const [x0, a0] = X[i], [x1, a1] = X[i + 1], pie = i < 3 || i >= X.length - 4, xm = (x0 + x1) / 2, clave = imposta + hueco + 0.5, cae = !pie && Math.min(techo(U(-hueco * 1.12)), techo(U(hueco * 1.12))) < clave && (Math.abs(xm) < hueco * 0.62 || techo(U(Math.sign(xm) * hueco * 1.12)) < imposta + hueco * 0.8), b0 = pie ? y0 : i === 3 ? imposta : a0, b1 = pie ? y0 : i === X.length - 5 ? imposta : a1, t = cae ? 0 : techo(U(xm));
      if (t <= Math.max(b0, b1) + 0.12) { if (antes) perfil(U(x0), d0, d1, Math.min(b0, antes), antes, m, 0.7, r); antes = null; if (!pie) continue; }
      if (t <= y0 + 0.05) continue;
      for (const [d, k] of [[d0, 1], [d1, 0.85]]) cara([punto(U(x0), d, b0), punto(U(x1), d, b1), punto(U(x1), d, t), punto(U(x0), d, t)], [[U(x0) * w, b0], [U(x1) * w, b1], [U(x1) * w, t], [U(x0) * w, t]], m, [0.62 * k, 0.62 * k, 0.95 * k, 0.95 * k].map((q) => (pie ? q : 0.8 * k)), r);
      suelo(U(x0), U(x1), d0, d1, t, m, 1, r);
      if (antes !== null && Math.abs(antes - t) > 0.04) perfil(U(x0), d0, d1, Math.min(antes, t), Math.max(antes, t), m, 0.8, r); if (antes === null) perfil(U(x0), d0, d1, b0, t, m, 0.7, r); antes = t;
      if (!pie) cara([punto(U(x0), d0, b0), punto(U(x1), d0, b1), punto(U(x1), d1, b1), punto(U(x0), d1, b0)], [[x0, d0], [x1, d0], [x1, d1], [x0, d1]], 1, [0.6, 0.6, 0.35, 0.35], r);
    }
    for (const s of [-1, 1]) perfil(U(s * hueco), d0, d1, y0, Math.min(imposta, techo(U(s * hueco * 1.1))), m, [0.55, 0.35, 0.45, 0.7], r);
    if (fondo) frente(U(-hueco), U(hueco), d1 - 0.02, y0, imposta + hueco, 2, 0.1, r);
  };
  const columna = (u, d, y0, y1, ra, m, r) => { const w = ancho(d), K = 10; for (let i = 0; i < K; i++) { const a = (i / K) * TAU, b = ((i + 1) / K) * TAU, p = (q, y, k) => punto(u + (Math.cos(q) * ra * k) / w, d + Math.sin(q) * ra * k, y); cara([p(a, y0, 1), p(b, y0, 1), p(b, y1, 0.86), p(a, y1, 0.86)], [[a * ra, y0], [b * ra, y0], [b * ra, y1], [a * ra, y1]], m, [0.6, 0.6, 0.9, 0.9], r); } const q = ra * 1.35 / w; caja(u - q, u + q, d - ra * 1.35, d + ra * 1.35, y0 - 0.02, y0 + ra * 0.7, 1, 0.8, r); caja(u - q, u + q, d - ra * 1.35, d + ra * 1.35, y1, y1 + ra * 0.8, 1, 0.85, r); };

  const { podio, filas1, alza, huella, muro, filas2 } = CORTE, y1 = podio + filas1 * alza, dMuro = 1.6 + filas1 * huella, y2 = y1 + muro, dSube = dMuro + 1.4, y3 = y2 + filas2 * alza, dTop = dSube + filas2 * huella + 1.5;
  const uPuerta = 48 + 4.5, puertas = [uPuerta, 16.5, 0.5, 32.5], enPuerta = (u, m) => puertas.some((p, i) => { const e = Math.abs(((u - p + ARCOS * 1.5) % ARCOS) - ARCOS / 2); return e < (i ? 0.5 : m); });
  for (let i = 0; i < ARCOS; i++) {
    const r = azar(i), u = i, puerta = enPuerta(i + 0.5, 1.01);
    // ---- podio, con su cornisa y sus pilastras
    if (puerta) { arco(u, u + 1, 0, 2.6, 0, () => podio, 1.35, 1.5, 0, r, true); for (let j = -4; j <= 4; j++) caja(u + 0.5 + (j * 0.3) / 6 - 0.006, u + 0.5 + (j * 0.3) / 6 + 0.006, 1.2, 1.27, 0, 2.8, 4, 0.7, r); for (let j = 0; j < 5; j++) caja(u + 0.28, u + 0.72, 1.18, 1.24, 0.4 + j * 0.55, 0.47 + j * 0.55, 4, 0.7, r); }
    else for (let j = 0; j < 2; j++) { frente(u + j / 2, u + (j + 1) / 2, 0, 0, podio, 0, [0.5, 0.5, 0.92, 0.92], r); caja(u + j / 2 - 0.045, u + j / 2 + 0.045, -0.16, 0.1, 0, podio - 0.1, 1, 0.9, azar(i + j * 0.5)); }
    caja(u, u + 1, -0.12, 0.25, 0, 0.35, 1, 0.75, r); caja(u, u + 1, -0.3, 0.55, podio - 0.12, podio + 0.12, 1, 1, r); caja(u, u + 1, -0.18, 0.1, podio + 0.12, podio + 0.85, 0, 0.95, r); caja(u, u + 1, -0.26, 0.18, podio + 0.85, podio + 0.98, 1, 1, r);
    suelo(u, u + 1, 0.1, 1.6, podio + 0.12, 1, 0.6, r);
    // ---- graderíos: cada piedra un poco a su aire, y alguna que falta
    for (const [filas, dd, yy, s] of [[filas1, 1.6, podio, 0], [filas2, dSube, y2, 50]]) {
      const w = ancho(dd); cara([punto(u, dd + 0.5, yy - 0.3), punto(u + 1, dd + 0.5, yy - 0.3), punto(u + 1, dd + filas * huella + 0.5, yy + filas * alza - 0.3), punto(u, dd + filas * huella + 0.5, yy + filas * alza - 0.3)], [[u * w, 0], [(u + 1) * w, 0], [(u + 1) * w, filas], [u * w, filas]], 1, 0.35, r);
      for (let f = 0; f < filas; f++) {
        const d = dd + f * huella, y = yy + (f + 1) * alza, esc = 0.62 / ancho(d), cor = i % 2 === 0 ? [esc, 0.36, 0.7, 1] : [0, 0.3, 0.64, 1 - esc];
        for (let j = 0; j < 3; j++) { const q = azar(i * 97 + f * 13 + j * 5 + s), falta = q > 0.965, dy = falta ? -alza * 0.7 : (azar(q * 71) - 0.5) * 0.05, dx = (azar(q * 33) - 0.5) * 0.06, a = cor[j] + 0.0015, b = cor[j + 1] - 0.0015; cantos = 1; frente(u + a, u + b, d + dx, y - alza - 0.2, y + dy, 1, [0.3, 0.3, 0.9, 0.9], q); suelo(u + a, u + b, d + dx, d + huella + 0.12, y + dy, 1, [1, 1, 0.5, 0.5], q); cantos = 0; }
        if (i % 2 === 0) for (let j = 0; j < 2; j++) { const yy2 = y - alza * (j ? 0 : 0.5), d2 = d + (j * huella) / 2; frente(u - esc, u + esc, d2, yy2 - alza * 0.5 - 0.02, yy2, 0, [0.45, 0.45, 0.8, 0.8], r); suelo(u - esc, u + esc, d2, d2 + huella / 2 + 0.03, yy2, 0, [0.9, 0.9, 0.55, 0.55], r); perfil(u - esc, d2, d2 + huella / 2, yy2 - alza, yy2, 0, 0.5, r); perfil(u + esc, d2, d2 + huella / 2, yy2 - alza, yy2, 0, 0.5, r); }
      }
    }
    // ---- muro entre graderíos, con bocas
    suelo(u, u + 1, dMuro - 0.1, dMuro + 0.6, y1, 1, [0.9, 0.9, 0.5, 0.5], r);
    if (i % 2) arco(u, u + 1, dMuro + 0.5, dMuro + 2.4, y1, () => y2, 1.05, y1 + 1.15, 0, r, true); else { frente(u, u + 1, dMuro + 0.5, y1, y2, 0, [0.5, 0.5, 0.9, 0.9], r); }
    caja(u, u + 1, dMuro + 0.25, dMuro + 0.8, y2 - 0.1, y2 + 0.14, 1, 1, r); for (let j = 0; j < 9; j++) caja(u + (j + 0.38) / 9, u + (j + 0.62) / 9, dMuro + 0.38, dMuro + 0.56, y2 + 0.14, y2 + 0.72, 1, 0.85, r); caja(u, u + 1, dMuro + 0.32, dMuro + 0.64, y2 + 0.72, y2 + 0.88, 1, 1, r); suelo(u, u + 1, dMuro + 0.5, dSube + 0.1, y2, 1, 0.7, r);
    // ---- por fuera, cerrado: que el sol no se cuele por debajo de las gradas
    frente(u, u + 1, dTop + 1.75, -0.5, y3, 0, 0.8, r);
    // ---- arquería de arriba
    suelo(u, u + 1, dTop - 1.6, dTop + 3, y3, 1, 0.75, r);
    const e = lejosSol(u + 0.5), alto = 8.6 + (azar(i * 3.3) > 0.42 ? 3.2 : 0), sano = Math.min(1, Math.max(0, (e - 5.5) / 5)), falla = azar(i * 7.7) < 0.12 ? 0.55 : 1;
    const techo = (x) => { const f = Math.floor(x * 9), k = lejosSol(x), s = Math.min(1, Math.max(0, (k - 4.6 + (azar(f) - 0.5) * 2.2) / 6)); const h = alto * (falla < 1 ? 0.45 + 0.4 * azar(f * 1.7) : 1) * (0.12 * azar(f * 2.1) + 0.88 * s + 0.12 * s * azar(f * 0.7)); return y3 + Math.floor(h / 0.38) * 0.38 + (sano >= 1 && falla === 1 ? 0.1 : (azar(f * 5.1) - 0.5) * 0.2); };
    arco(u, u + 1, dTop, dTop + 1.7, y3, techo, 1.85, y3 + 3.9, 0, r, false);
    if (alto > 9 && sano >= 1 && falla === 1) { frente(u + 0.36, u + 0.64, dTop - 0.03, y3 + 9.1, y3 + 11, 2, 0.12, r); caja(u + 0.32, u + 0.68, dTop - 0.2, dTop + 0.2, y3 + 8.95, y3 + 9.12, 1, 0.9, r); }
    if (sano >= 1 && falla === 1) { caja(u, u + 1, dTop - 0.32, dTop + 1.9, y3 + 7.4, y3 + 7.75, 1, 1, r); caja(u, u + 1, dTop - 0.25, dTop + 1.85, y3 + alto - 0.3, y3 + alto + 0.25, 1, 1, r); }
    const col = e > 7.5 ? 6.6 : [0, 2.1, 5.4, 1.2, 3.8][Math.floor(azar(i * 9.1) * 5)]; if (col) columna(u, dTop - 0.35, y3, y3 + col, 0.42, 1, r);
    if (sano >= 1 && azar(i * 4.9) > 0.72) { caja(u - 0.13, u + 0.13, dTop + 0.2, dTop + 1.5, y3 + alto, y3 + alto + 2.6, 0, 0.95, r); caja(u - 0.17, u + 0.17, dTop, dTop + 1.7, y3 + alto + 2.6, y3 + alto + 2.95, 1, 1, r); }
    // ---- estandartes
    if (!puerta && (i % 4 === 1 || i % 4 === 3) && e > 5) { const d = dMuro + 0.34, w = 0.75 / ancho(d), yb = y2 + 0.6, H = 5.2; for (let q = 0; q < 8; q++) for (let x = 0; x < 3; x++) { const X = (k) => u + (i % 4 === 1 ? 0 : 1) - w + (2 * w * k) / 3, Y = (k) => yb - (H * k) / 8, D = (k) => d - 0.15 - Math.max(0, k) * 0.12; const P = [[x, q], [x + 1, q], [x + 1, q + 1], [x, q + 1]]; cara(P.map(([a, b]) => punto(X(a), D(b), Y(b))), P.map(([a, b]) => [a / 3, b / 8]), 3, 1, r); } }
  }
  // ---- puerta grande, bajo el sol: dos torres, un arco alto y su remate
  { const u = uPuerta, w = ancho(0), k = (m) => m / w; arco(u - k(5), u + k(5), -1.6, 1.7, 0, () => 9.4, 2.3, 4.2, 0, 0.3, true); caja(u - k(5.3), u + k(5.3), -1.95, 1.9, 9.4, 9.9, 1, 1, 0.2); caja(u - k(3), u + k(3), -1.4, 1.5, 9.9, 13, 0, 1, 0.6); caja(u - k(4.6), u + k(4.6), -0.9, 0.1, 9.8, 11.4, 0, 1, 0.35); frente(u - k(0.9), u + k(0.9), -1.43, 10.4, 12.4, 2, 0.12, 0); caja(u - k(3.4), u + k(3.4), -1.7, 1.7, 13, 13.45, 1, 1, 0.4); caja(u - k(1.6), u + k(1.6), -1.2, 1.2, 13.45, 14.3, 1, 1, 0.7);
    for (const s of [-4.2, -3, 3, 4.2]) { columna(u + k(s), -2.15, 0, 6.6, 0.4, 1, 0.5); caja(u + k(s) - k(0.55), u + k(s) + k(0.55), -2.75, -1.6, 6.95, 7.4, 1, 1, 0.3); } caja(u - k(5.2), u + k(5.2), -2.8, -1.5, 7.4, 7.8, 1, 1, 0.1); for (const s of [-4.4, 4.4]) { caja(u + k(s) - k(0.5), u + k(s) + k(0.5), -1.2, 0.2, 9.9, 12, 0, 1, 0.4); caja(u + k(s) - k(0.65), u + k(s) + k(0.65), -1.4, 0.4, 12, 12.3, 1, 1, 0.4); }
    for (let j = -7; j <= 7; j++) caja(u + k(j * 0.3) - k(0.035), u + k(j * 0.3) + k(0.035), -0.2, -0.13, 0, 6.4, 4, 0.8, 0); for (let j = 0; j < 11; j++) caja(u - k(2.3), u + k(2.3), -0.22, -0.16, 0.3 + j * 0.58, 0.37 + j * 0.58, 4, 0.8, 0); }
  // ---- escombros al pie de lo caído
  for (let i = 0; i < 420; i++) { const a = azar(i * 1.3), b = azar(i * 2.9), c = azar(i * 4.7), fuera = i % 3 === 0, u = fuera ? a * ARCOS : uSol + (a - 0.5) * 17, d = fuera ? 0.4 - 1.6 * c * c - 0.4 : 1.6 + c * (dTop - 2), y = d < 0.2 ? 0 : d < dMuro ? podio + Math.floor((d - 1.6) / huella + 1) * alza : d < dSube ? y2 : y2 + Math.floor((d - dSube) / huella + 1) * alza, t = (0.12 + 0.55 * b * b) * (fuera ? 0.6 : 1), o = punto(u, d, Math.min(y, y3));
    const e = [azar(i * 5.1) * 6, (azar(i * 6.1) - 0.5) * 0.9, (azar(i * 7.3) - 0.5) * 0.9], g = (p) => { let [x, y4, z] = p; [y4, z] = [y4 * Math.cos(e[1]) - z * Math.sin(e[1]), y4 * Math.sin(e[1]) + z * Math.cos(e[1])]; [x, y4] = [x * Math.cos(e[2]) - y4 * Math.sin(e[2]), x * Math.sin(e[2]) + y4 * Math.cos(e[2])]; return [o[0] + x * Math.cos(e[0]) + z * Math.sin(e[0]), o[1] + y4 + t * 0.35, o[2] - x * Math.sin(e[0]) + z * Math.cos(e[0])]; };
    const V = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => g([(q & 1 ? 1 : -1) * t * (0.75 + 0.35 * azar(i + q)), (q & 2 ? 1 : -1) * t * 0.55 * (0.7 + 0.4 * azar(i * 3 + q)), (q & 4 ? 1 : -1) * t * (0.7 + 0.4 * azar(i * 5 + q))])); cantos = 1; for (const q of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) cara(q.map((x) => V[x]), [[i, 0], [i + 2 * t, 0], [i + 2 * t, 2 * t], [i, 2 * t]], 0, q.map((x) => (x & 2 ? 0.95 : 0.55)), azar(i)); cantos = 0; }
  // ---- solo en la partida: braseros, columnas rotas y pedruscos gordos, que llenan el ruedo visto desde arriba
  if (adornos) {
    const torno = (x, z, perfilR, lados, m, r, tumba) => { const pon = (a, [ra, y]) => { const p = [Math.cos(a) * ra, y, Math.sin(a) * ra]; if (!tumba) return [x + p[0], p[1], z + p[2]]; const [g, h] = tumba; return [x + p[1] * Math.cos(g) - p[2] * Math.sin(g), h + p[0], z + p[1] * Math.sin(g) + p[2] * Math.cos(g)]; }; cantos = 1; for (let i = 0; i + 1 < perfilR.length; i++) for (let j = 0; j < lados; j++) { const a = (j / lados) * TAU, b = ((j + 1) / lados) * TAU, [A0, B0] = [perfilR[i], perfilR[i + 1]], w = (TAU / lados) * Math.max(A0[0], B0[0], 0.2), l = Math.hypot(A0[0] - B0[0], A0[1] - B0[1]); cara([pon(a, A0), pon(b, A0), pon(b, B0), pon(a, B0)], [[j * w, 0], [(j + 1) * w, 0], [(j + 1) * w, l], [j * w, l]], m(i), 0.95, r); } cantos = 0; };
    for (const [x, z] of BRASEROS) { torno(x, z, [[1.25, 0], [1.25, 0.4], [0.9, 0.5], [0.72, 1.5], [1.0, 1.7], [1.0, 1.95], [0, 1.95]], 8, () => 1, azar(x)); torno(x, z, [[0.5, 1.95], [1.15, 2.35], [1.22, 2.6], [1.0, 2.6], [0.9, 2.35], [0, 2.35]], 12, (i) => (i > 3 ? 2 : 5), 0.5); }
    for (const [x, z, h] of [[-15.9, 4.2, 3.4], [15.4, -1.4, 2.2], [-9.6, -11.5, 4.6], [10.6, -12, 3.2], [-13.4, 13.6, 1.5]]) torno(x, z, [[1.3, 0], [1.3, 0.45], [0.95, 0.55], [0.88, h * 0.5], [0.84, h], [0.5, h + 0.12], [0, h - 0.1]], 10, () => 1, azar(x * 3));
    for (const [x, z, g, l] of [[13.2, 1.3, 0.6, 2.6], [-17.4, 0.6, 2.2, 3.1], [12.6, 14.2, 2.7, 2.4]]) torno(x, z, [[0, 0], [0.82, 0], [0.86, l * 0.5], [0.82, l], [0, l]], 10, () => 1, azar(x * 5), [g, 0.8]);
  }
  return { vb: F.slice(0, n * 9), ib: new Uint32Array(idx), nv: n };
}
// El suelo: llano, y al llegar al podio la arena que ha ido amontonando el viento, más en unos sitios que en otros
export function ruedo(k = 256) {
  const p = [0, 0, 0], i = [], F = [-9, -1.7, -1.1, -0.6, -0.2, 0.5]; const sube = [0, 0, 0.10, 0.42, 0.85, 1.05];
  F.forEach((d, f) => { for (let j = 0; j < k; j++) { const a = (j / k) * TAU, m = 0.30 * (0.55 + 0.45 * Math.sin(a * 7 + 1)) * (0.6 + 0.4 * Math.sin(a * 23 + 2)) + 0.05 * Math.sin(a * 61); p.push((A + d) * Math.cos(a), sube[f] * Math.max(0.03, m), (B + d) * Math.sin(a)); const x = 1 + f * k + j, y = 1 + f * k + ((j + 1) % k); if (!f) i.push(0, x, y); else i.push(x - k, x, y, x - k, y, y - k); } });
  return { vb: new Float32Array(p), ib: new Uint32Array(i) };
}
