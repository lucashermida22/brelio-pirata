// La madeja gigante que persigue a Brinco. Rueda de verdad (gira lo que avanza), suelta un cabo que se queda en el suelo, da latigazos con los hilos sueltos y lleva clavadas dos agujas de punto y lo que ha ido arrollando.
//   const p = await creaGiganta(k, juego, { suelo });      suelo(x, z): altura, para apoyar el cabo.  Lee juego.ve.caza { pos, radio, … }, con pos el centro de la bola; sin él no pinta nada
// Su sombra no va en ningún mapa: pone f.boca = [centro, radio] y la calcula quien use SOL_BOLA (index.js).
import { v } from '../../../motor/webgpu/mates.js';
import { LANA } from '../lana.js';
import { creaCosas, creaHilos, ponla } from './index.js';

const N = 24, RASTRO = 44, LATIGOS = 7, PELUSAS = 16, azar = (n) => { const x = Math.sin(n * 91.7 + 47.3) * 43758.5453; return x - Math.floor(x); };
const por = (a, b) => { const m = new Array(16); for (let c = 0; c < 4; c++) for (let f = 0; f < 4; f++) m[c * 4 + f] = a[f] * b[c * 4] + a[4 + f] * b[c * 4 + 1] + a[8 + f] * b[c * 4 + 2] + a[12 + f] * b[c * 4 + 3]; return m; };
const rueda = (e, a) => ponla([0, 0, 0], 0, 1, [e, a]), lleva = (m, p) => [0, 1, 2].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]), dirige = (m, p) => [0, 1, 2].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2]);
// clavado en la bola: de pie sobre su superficie, en la dirección n. Medidas para radio 1
const clava = (n, hondo, tam, giro) => { const u = v.norma(n), e = v.cruz([0, 1, 0], u), l = Math.hypot(...e); return por(ponla(u.map((x) => x * hondo), 0, 1, [l > 1e-4 ? e.map((x) => x / l) : [1, 0, 0], Math.acos(Math.max(-1, Math.min(1, u[1])))]), ponla([0, 0, 0], giro, tam)); };
const CLAVADO = [
  ['aguja', clava([0.75, 0.55, 0.3], 0.78, [0.62, 0.55, 0.62], 0), LANA[1]], ['aguja', clava([-0.55, 0.7, 0.45], 0.74, [0.62, 0.55, 0.62], 1), LANA[3]],
  ['pino2', clava([0.35, -0.5, 0.8], 0.93, 0.105, 0), [0.055, 0.17, 0.06]], ['mata', clava([-0.8, -0.3, 0.55], 0.97, 0.28, 1), [0.12, 0.27, 0.04]], ['mata', clava([0.2, 0.55, -0.85], 0.97, 0.24, 2), [0.62, 0.30, 0.03]], ['marga', clava([-0.3, 0.2, -0.95], 0.99, 0.85, 0), [0.92, 0.88, 0.80]], ['marga', clava([-0.42, 0.28, -0.88], 0.99, 0.7, 2), [0.90, 0.88, 0.84]], ['seta', clava([-0.9, 0.35, -0.2], 0.98, 1.0, 0), [1, 1, 1]],
];

export async function creaGiganta(k, juego, { suelo } = {}) {
  const [bola, hilos] = await Promise.all([creaCosas(k, { tope: 1 + CLAVADO.length }), creaHilos(k, { tope: 2 + LATIGOS + PELUSAS, nudos: N, trozos: 72, lados: 8 })]);
  let giro = null, ant = null, antes = [], rastro = [], t = 0, hay = false;
  const limpia = () => { giro = null; ant = null; antes = []; rastro = []; };
  return {
    nombre: 'giganta', bola, hilos,
    prepara(f) {
      const c = juego.ve.caza; hay = !!c?.pos && c.radio > 0.05; if (!hay) { limpia(); bola.pon([]); hilos.pon([]); bola.prepara(f); return; }
      const R = c.radio, P = c.pos, dt = Math.min(f.dt, 0.05); t += dt; f.boca = [...P, R]; let d = ant ? P.map((x, i) => x - ant[i]) : [0, 0, 0], l = Math.hypot(...d); if (l > 6) { limpia(); d = [0, 0, 0]; l = 0; }
      const dir = l > 1e-4 ? d.map((x) => x / l) : null, corre = l / Math.max(dt, 1e-3); if (!giro) giro = rueda([0, 0, 1], 0.4); if (dir) { const e = v.cruz([0, 1, 0], dir), m = Math.hypot(...e); if (m > 1e-4) giro = por(rueda(e.map((x) => x / m), l / R), giro); } ant = [...P];
      // lo que sobresale de la bola se encoge al pasar entre la cámara y Brinco: dirección hacia fuera y hasta cuántos radios llega → de 0,02 a 1
      const ojo = f.cam.pos, B = juego.ve.pos.map((x, i) => x + (juego.ve.arriba?.[i] ?? 0) * 1.4), va = B.map((x, i) => x - ojo[i]), va2 = va[0] ** 2 + va[1] ** 2 + va[2] ** 2 || 1;
      const aparta = (n, hasta) => { let m = 1e9; for (let q = 1; q <= hasta + 0.01; q += 0.15) { const w = [0, 1, 2].map((i) => P[i] + n[i] * R * q - ojo[i]), a = Math.min(1, Math.max(0, (w[0] * va[0] + w[1] * va[1] + w[2] * va[2]) / va2)); m = Math.min(m, Math.hypot(w[0] - va[0] * a, w[1] - va[1] * a, w[2] - va[2] * a)); } const x = Math.min(1, Math.max(0, (m - 2) / 1.6)); return 0.02 + 0.98 * x * x * (3 - 2 * x); };
      // se aplasta un poco contra el suelo al compás de la vuelta
      const bota = Math.min(1, corre / 14), ap = 1 - 0.025 * bota * (0.5 + 0.5 * Math.sin(t * 9)), M = por([1.012, 0, 0, 0, 0, ap, 0, 0, 0, 0, 1.012, 0, P[0], P[1] - R * (1 - ap), P[2], 1], giro), S = por(M, [R, 0, 0, 0, 0, R, 0, 0, 0, 0, R, 0, 0, 0, 0, 1]), lista = [{ que: 'giganta', m: por(S, [2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1]), color: LANA[0], azar: 0.3, capa: 1 }]; CLAVADO.forEach(([que, m, color], i) => { const e = aparta(v.norma(dirige(M, v.norma([m[12], m[13], m[14]]))), que === 'aguja' ? 2.2 : 1.5); lista.push({ que, m: por(por(S, m), [e, 0, 0, 0, 0, e, 0, 0, 0, 0, e, 0, 0, 0, 0, 1]), color, azar: azar(i), capa: 1 }); });
      lista.forEach((x, i) => { x.antes = (!f.corte && antes[i]) || x.m; }); antes = lista.map((x) => x.m); bola.pon(lista); bola.prepara(f);
      const h = [], r = R * 0.0175, pie = [P[0], P[1] - R, P[2]], en = (x, z, y) => (suelo ? suelo(x, z) : y) + r * 0.8;
      // el cabo que va dejando por el suelo, con sus ondas
      const u = rastro[rastro.length - 1]; if (!u || Math.hypot(pie[0] - u[0], pie[2] - u[2]) > 0.9) { rastro.push([...pie, dir || [0, 0, 1], rastro.n = (rastro.n || 0) + 1]); if (rastro.length > RASTRO) rastro.shift(); }
      if (rastro.length > 6) for (let q = 0; q < 2; q++) { const p = [], T = rastro.length - 1; for (let i = 0; i < N; i++) { const g = (i / (N - 1)) * T * (q ? 0.8 : 1), j = Math.min(T - 1, Math.floor(g)), w = g - j, a = rastro[T - j], b = rastro[T - j - 1], o = a[4] - w, D = a[3], s = Math.min(1, g / 3) * R * 0.26 * (Math.sin(o * 0.55 + q * 2.4) + 0.5 * Math.sin(o * 0.23 + q)) + (q ? R * 0.35 : 0), x = a[0] + (b[0] - a[0]) * w + D[2] * s, z = a[2] + (b[2] - a[2]) * w - D[0] * s; p.push([x, en(x, z, a[1] + (b[1] - a[1]) * w), z]); } h.push({ p, r, color: LANA[q ? 1 : 0], de: -rastro[T][4] * 0.9, clave: `r${q}` }); }
      // hilos sueltos: salen de la bola y restallan hacia fuera con la vuelta
      const wz = dir ? v.cruz([0, 1, 0], dir) : [1, 0, 0]; for (let i = 0; i < LATIGOS; i++) { const n = v.norma([azar(i) - 0.5, azar(i + 20) - 0.5, azar(i + 40) - 0.5]), o = lleva(S, n.map((x) => x * 1.0)), s = v.norma(dirige(M, n)), at = v.cruz(s, wz), L = R * (0.35 + 0.4 * azar(i + 7)) * aparta(s, 1.8), p = []; for (let q = 0; q < N; q++) { const e = q / (N - 1), sa = Math.sin(e * 2.0) * 0.55, tr = e * e * 0.75 * (0.3 + bota), on = Math.sin(t * 13 + i * 2 - e * 7) * 0.10 * e; const y = [0, 1, 2].map((j) => o[j] + (s[j] * (sa + on) + at[j] * tr) * L - (j === 1 ? e * e * L * 0.35 * (1 - bota * 0.6) : 0)); y[1] = Math.max(y[1], en(y[0], y[2], pie[1])); p.push(y); } h.push({ p, r, color: LANA[i % 6], clave: `l${i}` }); }
      // pelusas que levanta por delante
      if (dir && corre > 2) for (let i = 0; i < PELUSAS; i++) { const vi = 0.55 + 0.3 * azar(i), x = (t / vi + azar(i + 3)) % 1, nu = Math.floor(t / vi + azar(i + 3)), g = (azar(i * 7 + nu) - 0.5) * 1.5 * R, T = x * vi, sx = pie[0] + wz[0] * g + dir[0] * (R * 0.45 + T * corre * 0.55), sz = pie[2] + wz[2] * g + dir[2] * (R * 0.45 + T * corre * 0.55), y = en(sx, sz, pie[1]) + T * (3 + 4 * azar(i + nu)) - 6 * T * T, p = [], ta = 0.16 + 0.2 * azar(i + 9), gi = t * 9 + i; for (let q = 0; q < N; q++) { const e = q / (N - 1) - 0.5, w = e * 9 + gi; p.push([sx + (Math.cos(w) * 0.35 + e * Math.cos(gi)) * ta, y + (Math.sin(w) * 0.35 + e * Math.sin(gi)) * ta, sz + Math.sin(w + 1) * 0.3 * ta]); } h.push({ p, r: 0.026 * Math.sin(3.1416 * Math.min(1, 0.15 + x)), color: LANA[(i + nu) % 6], clave: `p${i}.${nu}` }); }
      hilos.pon(h);
    },
    opaco(q, f) { if (!hay) return; bola.opaco(q, f); hilos.opaco(q, f); },
  };
}
