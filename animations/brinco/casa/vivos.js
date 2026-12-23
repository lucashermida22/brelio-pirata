// Lo que se mueve en los tramos de cubos: la carretera de lana que se teje por delante, los muros, muelles, aros y madejas, la madeja gigante, los portales, la boca del túnel, la puerta y Joan picando.
// Todo son cubos sueltos y sale del segundo, de por dónde va Brinco y de cuándo se ha roto cada cosa.
import { SUELTOS } from './cubos.wgsl.js';
import { HEBRAS } from './hebras.js';

export const TOPE = 3600, NUM = 24;
const suave = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const azar = (a, b = 0, c = 0) => { let q = Math.imul(a + 71, 374761393) ^ Math.imul(b + 13, 668265263) ^ Math.imul(c + 5, 2147483647); q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; };
const eje = (a, b, c) => { const l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; }, cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const giro = ([a, b, c], w) => { const s = Math.sin(w / 2); return [a * s, b * s, c * s, Math.cos(w / 2)]; };
const por = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
// el giro que lleva los ejes x, y, z a i, j, k
const marco = (i, j, k) => { const t = i[0] + j[1] + k[2]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(j[2] - k[1]) / s, (k[0] - i[2]) / s, (i[1] - j[0]) / s, s / 4]; } else if (i[0] > j[1] && i[0] > k[2]) { const s = Math.sqrt(1 + i[0] - j[1] - k[2]) * 2; q = [s / 4, (j[0] + i[1]) / s, (k[0] + i[2]) / s, (j[2] - k[1]) / s]; } else if (j[1] > k[2]) { const s = Math.sqrt(1 + j[1] - i[0] - k[2]) * 2; q = [(j[0] + i[1]) / s, s / 4, (k[1] + j[2]) / s, (k[0] - i[2]) / s]; } else { const s = Math.sqrt(1 + k[2] - i[0] - j[1]) * 2; q = [(k[0] + i[2]) / s, (k[1] + j[2]) / s, s / 4, (i[1] - j[0]) / s]; } return q; };

/** Montón de cubos sueltos: pon() los apunta en cada fotograma y se pintan todos de una vez */
export async function creaMonton(k, { T, s }, tope = TOPE) {
  const { G, L0, forma, grupo, bufer, capa, pinta } = k, L = forma('r a s', 3), d = new Float32Array(tope * NUM), b = bufer(d, GPUBufferUsage.STORAGE), g = grupo(L, [b, T.createView({ dimension: '2d-array' }), s]);
  const [p, pS] = await Promise.all([pinta(SUELTOS, capa(L0, L), { n: 'cubos sueltos', pro: 'si' }), pinta(SUELTOS, capa(L0, L), { n: 'cubos sueltos sombra', vs: 'vsDra', sin: 1, pro: 'si' })]); let n = 0, cerca = 0;
  return {
    vacia() { n = 0; cerca = 0; }, yaCerca() { cerca = n; },
    pon(p1, q, p0, t, lana, cuanta, arr, lad = arr, { luz = 0, tinte = [1, 1, 1], trozo = 0 } = {}) { if (n < tope) d.set([...p1, arr, ...q, ...p0, lad, ...t, luz, ...lana, cuanta, ...tinte, trozo], n++ * NUM); },
    sube() { G.queue.writeBuffer(b, 0, d, 0, n * NUM); },
    sombra(q) { if (cerca) { q.setPipeline(pS); q.setBindGroup(1, g); q.draw(36, cerca); } },
    opaco(q, f) { if (n) { q.setPipeline(p); q.setBindGroup(1, g); q.draw(36, n); f.cuenta(n * 12); } },
  };
}

/** adornos: { carretera, teje, tapas, boca, portales: [{ d, pos, giro, ancho, alto }], puerta, joan } */
export async function creaVivos(k, juego, suelo, C, forma, adornos) {
  const m = await creaMonton(k, suelo), UNO = [1, 1, 1], RECTO = [0, 0, 0, 1], W = Math.round(forma.ancho(0)), rotas = new Map(); let abierta = null, dA = null, cazaA = null;
  juego.oye?.((a) => { if (a.que === 'puerta' && a.tramo === 'casa') abierta = -1; if (a.que === 'entra') { abierta = null; rotas.clear(); dA = cazaA = null; } });
  const marcoEn = (d) => { const { p, t, n } = forma.curva(d), r = cruz(t, n); return { p, t, n, r, q: marco(r.map((x) => -x), n, t) }; }, en = (c, lado, alto, largo = 0) => c.p.map((x, i) => x + c.r[i] * lado + c.n[i] * alto + c.t[i] * largo);
  // la carretera, a metro por loseta, con sus rampas y su piso alto; cada una sabe qué color de punto le toca
  const CRUDA = [0.86, 0.78, 0.62], CENEFA = ['3210123', '1111111', '0101010', '0010100', '0111110', '1101011', '0111110', '0010100', '0101010', '1111111'], TAPAS = [[C.hierba, C['hierba-lado']], [C.tabla, C.tabla], [C.ladrillo, C.ladrillo], [C.piedra, C.piedra]], filas = [];
  if (adornos.carretera) for (let j = 0; j < forma.largo; j++) {
    const c = marcoEn(j + 0.5), fila = []; for (let i = -W; i <= W; i++) { const h = forma.piso(j + 0.5, i, 0); if (h < -9 || Math.abs(i) > forma.ancho(j) + 0.5) continue; const f = CENEFA[j % 10][Math.min(6, Math.max(0, i + 3))], g = Math.floor(j / 10) * 2, color = f === '0' ? CRUDA : HEBRAS[(g + (f === '1' ? 0 : +f)) % 6]; fila.push({ p: en(c, i, h - 0.5), c, color, i, tapa: TAPAS[Math.floor(azar(Math.floor((i + 9) / 2), Math.floor(j / 3), 7) * 3.99)], lana: adornos.tapas ? 1 - suave(...adornos.tapas, j / forma.largo + (azar(i, j, 6) - 0.5) * 0.35) : 1 }); }
    for (const a of forma.altas) if (j >= a.d0 && j < a.d1) for (let l = Math.round(a.lado - a.medio + 0.5); l <= a.lado + a.medio; l++) fila.push({ p: en(c, l, a.h0 - 0.3), c, color: HEBRAS[(j >> 2) % 6], i: l + 20, lana: 1, fina: 0.6 }); filas.push(fila);
  }
  const loseta = (e, j, dB, ruido) => { const a = azar(e.i, j), b = azar(e.i, j, 3), T = adornos.teje || 60, llega = suave(T - a * 14, T - 26 - a * 14, j - dB), va = Math.max(0, dB - j - 20 - a * 4) * 0.12, k1 = 1 - llega; if (llega < 0.001 || va > 2) return null; const mueve = k1 + va; return { p: mueve < 1e-4 ? e.p : [e.p[0] + (b - 0.5) * (k1 * 22 + va * 6), e.p[1] + k1 * (5 + a * 12) - va * va * 12, e.p[2] + (azar(e.i, j, 4) - 0.5) * (k1 * 18 + va * 5)], q: mueve < 1e-4 ? e.c.q : por(giro(eje(a - 0.5, b - 0.5, ruido - 0.5), k1 * 5 + va * 6), e.c.q), t: suave(0, 0.3, llega) * (1 - suave(1.1, 2, va)) }; };
  const enVista = (d) => (forma.vistas || []).reduce((s, v) => Math.max(s, (v.de <= 0 ? 1 : suave(v.de, v.de + v.funde, d)) * (1 - suave(v.a - v.funde, v.a, d))), 0);      // cuánto manda ahora una vista de la cámara
  // un cubo que sale despedido s segundos después de romperse
  const trozo = (p, q, s, i, j, t, ...mas) => { if (s === null) return m.pon(p, q, p, t, ...mas); if (s > 1.6) return; const a = azar(i, j, 11), b = azar(i, j, 12), v = [(a - 0.5) * 16, 6 + b * 9, 14 + azar(i, j, 13) * 12], c = adornosDir, r = [0, 1, 2].map((n) => p[n] + (c.r[n] * v[0] + c.n[n] * v[1] + c.t[n] * v[2]) * s - (n === 1 ? 13 * s * s : 0)), e = 1 - suave(0.8, 1.6, s); m.pon(r, por(giro(eje(a - 0.5, b - 0.5, 0.3), s * 9), q), r, t.map((x) => x * e), ...mas); }; let adornosDir = null;
  const COSA = {
    muro(c, cosa, s, i, f) { const roca = cosa.roca, n = Math.round(cosa.medio * 2), h = cosa.luz ? 1 : cosa.alto; for (let a = 0; a < n; a++) for (let b = 0; b < h; b++) trozo(en(c, cosa.lado + a - (n - 1) / 2, b + 0.5), c.q, s, i * 31 + a, b, UNO, UNO, 0, cosa.luz ? C.luminosa : roca ? C.infierno : (a + b) & 1 ? C['ladrillo-musgo'] : C.ladrillo, undefined, { luz: cosa.luz ? 1.5 : 0, tinte: cosa.luz ? [1, 0.93, 0.72] : UNO }); },
    bota(c, cosa, s, i, f) { const e = 1 + 0.1 * Math.sin(f.t * 6) + (s === null ? 0 : Math.sin(s * 22) * Math.exp(-s * 5) * 0.8), a = cosa.medio * 2; m.pon(en(c, cosa.lado, 0.3 * e), c.q, en(c, cosa.lado, 0.3 * e), [a, 0.6 * e, a], UNO, 0, C['luz-verde'], undefined, { tinte: [0.32, 0.95, 0.30], luz: 0.35 }); m.pon(en(c, cosa.lado, 0.62 * e), c.q, en(c, cosa.lado, 0.62 * e), [a * 0.6, 0.14, a * 0.6], UNO, 0, C['luz-verde'], undefined, { tinte: [0.6, 1, 0.45], luz: 0.6 }); },
    turbo(c, cosa, s, i, f) { for (let j = 0; j < 4; j++) for (const l of [-1, 0, 1]) { const o = (j - 1.5) - Math.abs(l) * 0.55, br = 0.6 + 1.7 * Math.max(0, Math.sin(f.t * 9 - j * 1.4)), p = en(c, cosa.lado + l * 0.72, 0.06, o + 0.3); m.pon(p, c.q, p, [0.7, 0.12, 0.62], UNO, 0, C.luminosa, undefined, { luz: br, tinte: [1, 0.55, 0.12] }); } },
    aro(c, cosa, s, i, f) { const N = 20; for (let a = 0; a < N; a++) { const w = (a / N) * 6.2832 + f.t * 0.8, e = s === null ? 1 : 1 + s * 2.2, R = cosa.medio * e, t = 0.46 * (s === null ? 1 : 1 - suave(0.1, 0.7, s)); if (t < 0.02) continue; const p = en(c, cosa.lado + Math.cos(w) * R, cosa.alto + Math.sin(w) * R); m.pon(p, por(c.q, giro([0, 0, 1], -w)), p, [t, t, t], UNO, 0, a & 1 ? C.luminosa : C.amatista, undefined, { luz: a & 1 ? 1.8 : 0.9, tinte: a & 1 ? [1, 0.86, 0.5] : UNO }); } },
    oveja(c, cosa, s, i, f) { const l = cosa.mueve ? cosa.mueve(juego.ve.s) : cosa.lado, bo = 0.06 * Math.abs(Math.sin(f.t * 7 + i)), P = (x, y, z, t, col, lana, d = C['lana-blanca']) => { const p = en(c, l + x, y + bo, z); m.pon(p, c.q, p, t, col, lana, d); }; P(0, 0.85, 0, [1, 0.85, 1.3], [0.92, 0.9, 0.85], 1); P(0, 1.2, -0.8, [0.55, 0.55, 0.5], UNO, 0, C.tallo); P(0, 1.42, -0.72, [0.62, 0.25, 0.5], [0.92, 0.9, 0.85], 1); for (const x of [-0.3, 0.3]) for (const z of [-0.42, 0.42]) P(x, 0.22, z, [0.22, 0.45, 0.22], UNO, 0, C.tallo); for (const x of [-0.16, 0.16]) P(x, 1.26, -1.06, [0.12, 0.1, 0.03], UNO, 0, C.obsidiana); },
  };
  const bola = []; for (let i = 0; i < 190; i++) { const y = 1 - (2 * (i + 0.5)) / 190, r = Math.sqrt(1 - y * y), w = i * 2.39996; bola.push([Math.cos(w) * r, y, Math.sin(w) * r]); }
  const portal = (P, f) => { const { pos, w, h, q, i, j, k } = P, on = (x, y, z = 0) => pos.map((v, n) => v + i[n] * x + j[n] * y + k[n] * z); if (P.marco !== false) for (let y = 0; y < h + 2; y++) for (let x = 0; x < w + 2; x++) if (!x || !y || x === w + 1 || y === h + 1) { const p = on(x - (w + 1) / 2, y - 0.5); m.pon(p, q, p, UNO, UNO, 0, C.obsidiana, undefined, { tinte: [1.5, 1.4, 1.7] }); } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const br = 1.1 + 0.5 * Math.sin(f.t * 2.3 + x * 1.7 + y * 2.1), p = on(x - (w - 1) / 2, y + 0.5); m.pon(p, q, p, [1, 1, 0.22], UNO, 0, C.portal, undefined, { luz: br }); } for (let n = 0; n < 26; n++) { const u = (f.t * 0.35 + azar(n, 3)) % 1, p = on((azar(n, 4) - 0.5) * w * 1.3, azar(n, 5) * h, (1 - u) * 3 * (P.sale || -1)); m.pon(p, giro([0, 1, 0], u * 6 + n), p, UNO.map(() => 0.12 * Math.sin(u * 3.14)), UNO, 0, C.portal, undefined, { luz: 4 }); } };
  const portales = (adornos.portales || []).map((P) => { const c = marcoEn(P.d), k0 = eje(c.t[0], 0, c.t[2]), j = [0, 1, 0], i = cruz(j, k0); return { w: 3, h: 4, ...P, pos: P.pos || c.p, i, j, k: k0, q: marco(i, j, k0) }; });
  // Joan, de bloques, picando el pasillo: siempre por delante, nunca acaba
  const joan = (f, dB) => {
    const { frentes, eje: X, de } = adornos.joan, cual = frentes.findIndex((d) => d - dB > 6); frentes.forEach((d, n) => { const s = Math.max(0, (24 - (d - dB)) / 18); if (d - dB > 70 || s > 1.6) return; for (let x = -6; x <= 7; x++) for (let y = 0; y < 8; y++) { if (Math.hypot(x - 0.5, (y - 1) * 0.9) < 2.2 && s === 0) continue; adornosDir = marcoEn(d); const t = [1, 1, 1], p = [x + 0.5, y + 0.5, de + d], a = azar(x, y, n); trozo(p, RECTO, s === 0 ? null : Math.max(0, s - a * 0.12), n * 97 + x, y, t, UNO, 0, a < 0.14 ? C.nilio : C.infierno); } });
    if (cual < 0) return; const d = frentes[cual], corre = suave(26, 12, d - dB), z = de + d - 1.6 + corre * 14, w = f.t * (corre > 0 && corre < 1 ? 14 : 9), g = Math.sin(w), P = (x, y, zz, t, dib, tinte = UNO, q = RECTO) => { const p = [X + x, y, z + zz]; m.pon(p, q, p, t, UNO, 0, dib, dib, { tinte }); };
    for (const s of [-1, 1]) { const a = s * g * 0.5 * (corre > 0 ? 1 : 0.25); P(s * 0.24, 0.72 - Math.abs(a) * 0.1, Math.sin(a) * 0.6, [0.46, 1.44, 0.46], C['lana-gris'], [0.16, 0.2, 0.42], giro([1, 0, 0], -a)); }
    P(0, 2.1, 0, [0.96, 1.4, 0.5], C['lana-blanca'], [0.85, 0.12, 0.12]); P(0, 3.25, 0, [0.95, 0.95, 0.95], C.tallo, [0.95, 0.72, 0.55]); P(0, 3.6, -0.04, [1.02, 0.42, 1.02], C['lana-marron'], [0.42, 0.3, 0.24]); P(0, 3.3, -0.3, [1.02, 0.62, 0.42], C['lana-marron'], [0.42, 0.3, 0.24]);      // de espaldas: pelo y camiseta
    const b = 1.3 + g * 0.95; for (const s of [-1, 1]) P(s * 0.7, 2.62 + Math.sin(b - 1.57) * 0.55, Math.cos(b - 1.57) * 0.62, [0.42, 1.4, 0.42], C.tallo, [0.95, 0.72, 0.55], giro([1, 0, 0], -b + 3.14)); const h = [2.62 + Math.sin(b - 1.57) * 1.25, Math.cos(b - 1.57) * 1.3]; P(0.5, h[0] + Math.sin(b) * 0.7, h[1] + Math.cos(b) * 0.7, [0.16, 0.16, 1.9], C.tabla, UNO, giro([1, 0, 0], -b)); P(0.5, h[0] + Math.sin(b) * 1.6, h[1] + Math.cos(b) * 1.6, [0.2, 1.7, 0.26], C.prisma, [0.6, 1.25, 1.3], giro([1, 0, 0], -b));
    if (corre === 0 && g < -0.4) for (let n = 0; n < 8; n++) { const u = azar(n, Math.floor(w / 6.28)), p = [X + (u - 0.5) * 3, 1.4 + azar(n, 9) * 1.4, de + d - 0.8 - (-0.4 - g) * 2 * u]; m.pon(p, giro([1, 0, 0], w + n), p, [0.2, 0.2, 0.2], UNO, 0, C.infierno); }
  };
  return {
    prepara(f) {
      const ve = juego.ve, dB = ve.d ?? 0, d0 = dA !== null && Math.abs(dA - dB) < 4 ? dA : dB; m.vacia();
      const pinta = (a, b) => { for (let j = Math.max(0, a); j < Math.min(filas.length, b); j++) for (const e of filas[j]) { const u = azar(e.i, j, 2), q = loseta(e, j, dB, u); if (!q) continue; const o = q.p === e.p ? q : loseta(e, j, d0, u) || q, [x, y] = e.lana < 1 ? e.tapa : [C.punto, C.punto]; m.pon(q.p, q.q, o.p, [q.t, q.t * (e.fina || 1), q.t], e.color, e.lana, x, y, { tinte: x === C.hierba ? [0.80, 0.80, 0.62] : UNO }); } }, i0 = Math.floor(dB) - 38;
      pinta(i0, i0 + 76);
      const cosas = (a, b) => forma.cosas.forEach((cosa, i) => { const l = cosa.d - dB; if (l < a || l >= b || l > (adornos.teje || 60) - 14) return; if (juego.gastada?.(i)) { if (!rotas.has(i)) rotas.set(i, f.t); } else rotas.delete(i); adornosDir = cosa.c ??= marcoEn(cosa.d); COSA[cosa.que === 'duro' ? 'muro' : cosa.que](adornosDir, cosa, rotas.has(i) ? f.t - rotas.get(i) : null, i, f); });
      cosas(-30, 34); forma.madejas.forEach((q, i) => { const l = q.d - dB; if (l < -6 || l > 46 || juego.cogida?.(i)) return; const c = (q.c ??= marcoEn(q.d)), p = en(c, q.lado, q.alto + 0.12 * Math.sin(f.t * 3 + i)), w = giro([0, 1, 0], f.t * 2 + i); for (const [t, g] of [[0.62, w], [0.56, por(w, giro(eje(1, 0, 1), 0.8))], [0.56, por(w, giro(eje(1, 1, 0), 0.8))]]) m.pon(p, g, p, [t, t, t], HEBRAS[q.color], 1, C.punto, C.punto, { luz: 0.25 }); });
      // con la cámara abierta, la madeja gigante se pinta más atrás que ella, salvo si ya está encima de Brinco
      if (ve.caza && forma.madeja && Math.abs(ve.caza.d - dB) < 60) { const R = Math.min(ve.caza.radio || 4, adornos.techo || 9), cede = enVista(dB) * suave(1, 5, dB - ve.caza.d - R), c = marcoEn(Math.max(0, ve.caza.d - cede * Math.max(0, ve.caza.d - (dB - 22 - R)))), p0 = en(c, 0, R), a = giro(c.r.map((x) => -x), ve.caza.giro), q = por(a, c.q), gira = (v, q) => { const [x, y, z, w] = q, t = cruz([x, y, z], v).map((n) => n * 2), u = cruz([x, y, z], t); return v.map((n, i) => n + w * t[i] + u[i]); }; bola.forEach((b, i) => { const p = gira(b, q).map((x, n) => p0[n] + x * (R - 0.5)); m.pon(p, por(q, giro(eje(b[1], b[2], b[0]), i)), p, [1.25, 1.25, 1.25].map((x) => (x * R) / 4), HEBRAS[Math.floor((b[1] + 1) * 4.5 + b[0] * 1.5 + 6) % 6], 1, C.punto); }); }
      if (adornos.joan) joan(f, dB);
      m.yaCerca(); pinta(i0 + 76, i0 + 38 + (adornos.teje || 60)); cosas(34, 1e3);
      if (adornos.boca) {      // la boca del túnel: aros de punto que se deshacen cuando Brinco ya está lejos, y al fondo la espiral de luz
        const B = adornos.boca, ido = Math.max(0, (dB - 22) / 20);
        if (ido < 2.4) for (let j = 0; j < 4; j++) for (let i = 0; i < 40; i++) { const a = azar(i, j, 8), w = (i / 40) * 6.2832 + j * 0.08, va = Math.max(0, ido - a * 0.9), R = 7.2 + j * 0.35 + 0.12 * Math.sin(f.t * 1.4 + i) + va * va * 16, p = [B[0] + Math.cos(w) * R, B[1] + Math.sin(w) * R - va * va * 10, B[2] - j * 1.1 - va * 6]; m.pon(p, giro([0, 0, 1], w + va * 4), p, [1.15, 1.15, 1.15].map((x) => x * (1 - suave(0.9, 1.5, va))), HEBRAS[(i >> 1) % 6], 1, C.punto); }
        if (ido < 1.4) for (let j = 0; j < 7; j++) for (let i = 0, nn = 6 + j * 6; i < nn; i++) { const w = (i / nn) * 6.2832 - f.t * 0.9 + j * 0.5, r = 0.6 + j, e = 1.02 * (1 - suave(0.3, 1.3, ido + azar(i, j, 9) * 0.4)), p = [B[0] + Math.cos(w) * r, B[1] + Math.sin(w) * r, B[2] - 5 - (7 - j) * 0.9]; m.pon(p, giro([0, 0, 1], w), p, [e, e, e], HEBRAS[Math.floor((i * 6) / nn + j) % 6], 1, C.punto, C.punto, { luz: 1.6 }); }
      }
      for (const P of portales) portal(P, f);
      if (adornos.puerta) {      // la puerta, con la luz de dentro
        if (abierta === -1) abierta = f.t; const t = abierta === null ? 0 : Math.max(0, f.t - abierta), ab = suave(0.25, 1.2, t) * 1.75 + 0.05 * Math.sin(t * 7) * Math.exp(-t * 1.5) * (t > 1.2 ? 1 : 0);
        for (let y = 0; y < 2; y++) { const c = Math.cos(ab), s1 = Math.sin(ab), p = [4 + 0.5 * c + 0.094 * s1, y + 0.5, 0.094 * c - 0.5 * s1], dib = C['puerta-' + (y ? 'arriba' : 'abajo')]; m.pon(p, giro([0, 1, 0], ab), p, [1, 1, 0.1875], HEBRAS[1], 0, dib, dib); }
        if (ab > 0.02) m.pon([4.5, 1, 0.9], RECTO, [4.5, 1, 0.9], [1, 2, 0.05], HEBRAS[1], 0, C.calcita, C.calcita, { luz: 7 * suave(0, 0.6, ab), tinte: [1, 0.72, 0.36] });
      }
      m.sube(); dA = dB;
    },
    sombra: m.sombra, opaco: m.opaco,
  };
}
