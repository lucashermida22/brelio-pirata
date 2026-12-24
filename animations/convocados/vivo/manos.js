// Cómo coge cada uno su carta. Llega dando vueltas desde el dragón, la mano se cierra justo cuando su sí sube el marcador, y de esa mano crece hacia la cámara para que se lea.
//   enMano(E, x, forma) → { x, y, alto, giro, ve, tapa, … } para encima.js, o null si aún no toca. x: segundo de la escena; forma: alto entre ancho de la imagen
// x, y: el centro de la carta en fracciones de la imagen; alto: lo que mide, en altos de la imagen; tapa: lo que va por delante de ella (el pulgar), como polígonos convexos en fracciones de la imagen
// El gesto del brazo lo pone cada escena; aquí se mira con su cámara dónde le queda la mano. Todo depende solo del segundo.
import { TRAMOS } from './tramos.js';
import { momento } from '../../dragon/zonas/cubos/momentos-guion.js';
import { cogeAlex } from '../../dragon/zonas/japon/arena.js';
import { camara as camaraLucas } from '../orbita/acto.js';
import { cogeLucas } from '../orbita/movimiento.js';

const { sin, cos, exp, min, max, hypot, tan, PI } = Math;
const sua = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, mez = (a, b, k) => a.map((q, i) => q + (b[i] - q) * k);
const menos = (a, b) => a.map((q, i) => q - b[i]), punto = (a, b) => a.reduce((s, q, i) => s + q * b[i], 0), uno = (a) => { const l = hypot(...a) || 1; return a.map((q) => q / l); };
/** De un punto del mundo a fracciones de la imagen, con la cámara { pos, target, fov } (fov de alto, en grados) */
const lente = ({ pos, target, fov }, forma) => {
  const f = uno(menos(target, pos)), r = uno([-f[2], 0, f[0]]), u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], k = 0.5 / tan(fov * PI / 360);
  return (p) => { const d = menos(p, pos), w = max(0.05, punto(d, f)); return [0.5 + k * punto(d, r) * forma / w, 0.5 - k * punto(d, u) / w]; };
};
/** El contorno de unos puntos: el polígono convexo que los rodea */
const contorno = (P) => { const L = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), gira = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), media = (Q) => { const o = []; for (const p of Q) { while (o.length > 1 && gira(o[o.length - 2], o[o.length - 1], p) <= 0) o.pop(); o.push(p); } o.pop(); return o; }; return [...media(L), ...media(L.reverse())]; };

const MOMENTO = Object.fromEntries(['pol', 'joan', 'ana'].map((q) => [q, momento(q)]));
const cubos = (quien) => (s, forma) => { const M = MOMENTO[quien], [pos, target, fov] = M.camara(s), c = M.coge(s), pon = lente({ pos, target, fov }, forma); return { mano: pon(c.mano), dragon: pon(c.dragon), tapa: (c.tapa || []).map((l) => contorno(l.map(pon))) }; };
const PULGAR = [[-0.0375, -0.021], [-0.029, -0.027], [-0.0075, 0.04], [-0.014, 0.09], [-0.024, 0.069]];      // el de Alex, desde el centro de la palma: su cámara casi no se mueve
// chica: lo que mide en la mano, y por dónde la agarra (en anchos de carta desde su centro; la carta mide 1 x 1,5); grande: lo mismo cuando crece; giro: cómo la tiene
const COMO = {
  alex: { sitio: (s, forma, x) => { const c = cogeAlex(x), pon = lente(c.camara, forma); const m = pon(c.mano); return { mano: m, dragon: pon(c.dragon), tapa: [PULGAR.map(([a, b]) => [m[0] + a, m[1] + b])] }; }, arco: 0.4, chica: 0.34, por: [-0.16, -0.36], grande: 0.8, queda: [-0.37, -0.06], giro: [0.05, -0.35, -0.1] },
  pol: { sitio: cubos('pol'), chica: 0.34, por: [-0.28, -0.55], grande: 0.66, queda: [-0.42, -0.2], giro: [0.05, 0.3, -0.12] },
  joan: { sitio: cubos('joan'), chica: 0.27, por: [0.2, -0.7], grande: 0.62, queda: [0.42, -0.5], giro: [0.05, 0.35, 0.12] },
  ana: { sitio: cubos('ana'), chica: 0.16, por: [0.1, -0.7], grande: 0.56, queda: [0.36, -0.32], giro: [0.05, 0.3, 0.1] },
  lucas: { sitio: (s, forma) => { const c = camaraLucas(s, 1 / forma), l = cogeLucas(s), pon = lente({ pos: c.pos, target: c.mira, fov: c.fov }, forma); return { mano: pon(l.mano), dragon: pon(l.dragon), tapa: [] }; }, chica: 0.26, por: [0, -0.5], grande: 0.68, queda: [-0.47, -0.04], giro: [0.05, -0.3, -0.12] },
  // estos dos ya la cazan en su escena: la grande sale de esa. mano: dónde se ve en la imagen, medido en ella
  alvaro: { sitio: (s, forma, x) => ({ mano: [0.609 + 0.036 * (x - 11.2), 0.129 - 0.025 * (x - 11.2)], tapa: [] }), ya: true, chica: 0.06, por: [0, 0], grande: 0.7, queda: [-0.7, 0.83], giro: [0, 0.2, -0.2] },
  mati: { sitio: () => ({ mano: [0.585, 0.53], tapa: [] }), ya: true, chica: 0.36, por: [0, 0], grande: 0.7, queda: [-0.88, -0.05], giro: [0.05, -0.75, 0.08] },
};
const VUELO = 0.7, CRECE = 0.55, SUELTA = 0.3;
const TRAMO = Object.fromEntries(Object.keys(COMO).map((q) => [q, TRAMOS.filter((T) => T.E.id === q)]));

/** Desde qué segundo de la escena se ve su carta */
export const empieza = (E) => (COMO[E.id] && !COMO[E.id].ya ? E.marca[1][0] - VUELO : E.carta.de);
export function enMano(E, x, forma) {
  const C = COMO[E.id]; if (!C) return null; const coge = C.ya ? E.carta.de - 9 : E.marca[1][0], k = x - coge, T = TRAMO[E.id].findLast((q) => E.de + x >= q.de - 1e-6) || TRAMO[E.id][0], S = C.sitio(T.s(max(0, E.de + x - T.de)), forma, x);
  const u = min(1, max(0, (k + VUELO) / VUELO)), llega = u * (2 - u), c = x - E.carta.de, g = sua(0, CRECE, c), q = E.carta.a - x, s = 1 - sua(0, SUELTA, q), n = g * (1 - s), pasa = 0.07 * exp(-(((c - 0.42) / 0.16) ** 2)), bote = exp(-max(0, k) * 6) * sin(max(0, k) * 17);
  const alto = (C.chica * (0.3 + 0.7 * llega) + (C.grande - C.chica) * n) * (1 + pasa + (C.ya ? 0 : 0.12 * exp(-(((k - 0.05) / 0.06) ** 2)))), giro = mez(C.giro, [-0.045 + 0.03 * sin(c * 1.3), 0.17 * cos(c * 1.05 + 0.3), 0], n);
  giro[1] += -(1 - llega) * 3 * PI + 0.35 * bote * (1 - n); giro[2] += (1 - u) * 1.5; giro[0] += 0.25 * bote * (1 - n);
  // por dónde la agarra, girado con ella; mientras vuela, por el centro
  const A = mez(C.por, C.queda, n).map((v) => v * (alto / 1.5) * u ** 3), a = giro[2], ax = (A[0] * cos(a) - A[1] * sin(a)) * forma, ay = -(A[0] * sin(a) + A[1] * cos(a));
  const p = u < 1 ? mez(S.dragon, S.mano, llega) : S.mano, arco = -(C.arco || 0.1) * sin(u * PI), b = min(1, max(0, (c - 0.45) / 1.1));
  return { x: p[0] - ax, y: p[1] - ay + arco, alto, giro, t: k + VUELO, tapa: u < 1 ? [] : S.tapa, chispas: g > 0 ? c - 0.3 : C.ya ? -1 : k, halo: 0.25 + 0.55 * n, brillo: (C.ya ? 0 : exp(-(((k - 0.03) / 0.1) ** 2)) * 1.3) + exp(-(((c - 0.36) / 0.14) ** 2)) * 1.1, barre: b > 0 && b < 1 ? -1.5 + 3 * b * b * (3 - 2 * b) : -3, ve: min(1, C.ya ? c / 0.12 : u / 0.12) * sua(0, C.ya ? 0.03 : 0.16, q) };
}
