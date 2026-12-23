// Brinco provisional: bolas, cilindros y muelles, con el mismo contrato que tendrá el de verdad (brinco/index.js).
import { mult, trs } from '../../motor/webgpu/mates.js';
import { creaFormas } from './formas.js';
import { LANA } from './lana.js';
const NARANJA = [0.66, 0.21, 0.045], CREMA = [0.80, 0.66, 0.46], CIRUELA = [0.075, 0.022, 0.035], LATON = [0.80, 0.50, 0.18], AZUL = [0.03, 0.09, 0.24], MOSTAZA = [0.62, 0.34, 0.03], PIEL = [0.72, 0.42, 0.29], PELO = [0.06, 0.025, 0.012], VERDE = [0.07, 0.11, 0.035];
const gX = (a) => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)], gZ = (a) => [0, 0, Math.sin(a / 2), Math.cos(a / 2)], SIN = [0, 0, 0, 1], UNO = [1, 1, 1], muev = (t, q = SIN, s = UNO) => trs(t, q, s);
const suave = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const norma = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function cuerpo(ve) {
  const l = [], pon = (que, m, color, tipo = 'lana') => l.push({ que, m, color, tipo, cria: true });
  const X = norma(cruz(ve.arriba, ve.adelante)), Z = cruz(X, ve.arriba), Y = ve.arriba, sitio = new Float32Array([...X, 0, ...Y, 0, ...Z, 0, ...ve.pos, 1]);
  const v = Math.min(1, ve.rapidez / 9), w = (ve.zancada / 2.6) * 2 * Math.PI, vuela = !ve.suelo, m = ve.muelle, posa = ve.estado === 'posa' ? 1 - suave(0, 0.18, ve.sEstado) : 0;
  const bota = vuela ? 0 : 0.13 * v * Math.sin(w), cabeceo = vuela ? -0.12 : 0.13 * v * Math.cos(w), chafa = 1 - 0.42 * m - 0.25 * posa + (vuela ? 0.1 * ve.salto * (1 - suave(0, 0.3, ve.sEstado)) : 0), ancho = 1 / Math.sqrt(chafa);
  let raiz = mult(sitio, muev([0, 0, 0], gZ(-ve.ladea * 0.28))); raiz = mult(raiz, mult(muev([0, 1.15, 0], gX(ve.voltereta)), muev([0, -1.15, 0])));
  const tronco = mult(raiz, mult(muev([0, bota, 0], gX(cabeceo)), muev([0, 0, 0], SIN, [ancho, chafa, ancho]))), en = (t, q, s) => mult(tronco, muev(t, q, s));
  pon('bola', en([0, 1.02, -0.42], SIN, [1.32, 1.2, 1.35]), NARANJA); pon('bola', en([0, 1.04, 0.32], SIN, [1.24, 1.16, 1.3]), NARANJA); pon('bola', en([0, 0.86, 0.72], SIN, [0.86, 0.9, 0.72]), CREMA);
  // patas: galope por parejas; en el aire se estiran
  [[-0.36, 0.58, 0], [0.36, 0.58, 0.12], [-0.36, -0.72, 0.5], [0.36, -0.72, 0.62]].forEach(([x, z, fa]) => { const a = vuela ? (z > 0 ? -0.7 : 0.8) : Math.sin(w + fa * 2 * Math.PI) * 0.85 * v, sube = vuela ? 0 : Math.max(0, Math.cos(w + fa * 2 * Math.PI)) * 0.2 * v, p = mult(raiz, muev([x, 0.62 * chafa + sube + bota * 0.5, z], gX(a))); pon('cilindro', mult(p, muev([0, -0.5 * chafa - 0.02, 0], SIN, [0.25, 0.55 * chafa, 0.25])), CREMA); pon('bola', mult(p, muev([0, -0.51 * chafa, 0.03], SIN, [0.3, 0.22, 0.34])), CIRUELA); });
  // cabeza, orejas y cuernos: dos muelles de verdad, que se encogen y se estiran
  const cab = mult(tronco, mult(muev([0, 1.52, 0.98], gX(0.1 - cabeceo * 0.8 + m * 0.7)), muev([0, 0, 0]))), c = (t, q, s) => mult(cab, muev(t, q, s));
  pon('bola', c([0, 0, 0], SIN, [0.7, 0.66, 0.72]), NARANJA); pon('bola', c([0, -0.1, 0.3], SIN, [0.46, 0.4, 0.52]), CREMA); pon('bola', c([0, -0.04, 0.55], SIN, [0.18, 0.13, 0.12]), CIRUELA);
  for (const s of [-1, 1]) {
    pon('bola', c([s * 0.2, 0.1, 0.22], SIN, [0.26, 0.2, 0.24]), CIRUELA); pon('bola', c([s * 0.23, 0.11, 0.3], SIN, [0.13, 0.15, 0.1]), [0.9, 0.88, 0.8], 'liso'); pon('bola', c([s * 0.235, 0.11, 0.335], SIN, [0.075, 0.095, 0.06]), [0.01, 0.006, 0.004], 'liso');
    pon('bola', c([s * 0.46, 0.0 + bota * 0.6, -0.04], gZ(s * (-0.65 + bota * 2)), [0.44, 0.13, 0.22]), CIRUELA);
    const N = 13, estira = 1 - 0.5 * m + (vuela ? 0.9 * ve.salto * (1 - suave(0.05, 0.5, ve.sEstado)) : 0) - posa * 0.3; for (let i = 0; i < N; i++) { const k = i / (N - 1), a = -0.25 + k * 3.3 / Math.max(0.8, estira), r = 0.42 * estira; pon('cilindro', c([s * (0.17 + k * 0.16), 0.24 + Math.sin(Math.min(a + 0.25, 3)) * r * 1.35, -0.02 - (1 - Math.cos(a + 0.25)) * r * 0.85], gX(-a - 0.2), [0.27 - k * 0.14, 0.055, 0.27 - k * 0.14]), LATON, 'metal'); }
  }
  // manta, Ana y mochila
  pon('bola', en([0, 1.12, -0.12], SIN, [1.36, 1.14, 0.8]), AZUL);
  const grita = vuela ? ve.salto : 0, ana = mult(tronco, muev([0, 1.55 - bota * 0.5, -0.15], gX(-0.1 - cabeceo - m * 0.25))), n = (t, q, s) => mult(ana, muev(t, q, s));
  pon('bola', n([0, 0.27, 0], SIN, [0.42, 0.6, 0.36]), MOSTAZA); pon('bola', n([0, 0.56, 0.02], SIN, [0.34, 0.14, 0.32]), [0.85, 0.6, 0.1]); pon('bola', n([0, 0.76, 0.03], SIN, [0.36, 0.4, 0.36]), PIEL); pon('bola', n([0, 0.82, -0.05], SIN, [0.41, 0.4, 0.38]), PELO); pon('bola', n([0, 0.33, -0.32], SIN, [0.46, 0.56, 0.36]), VERDE); pon('cilindro', n([-0.24, 0.62, -0.32], gZ(-Math.PI / 2), [0.17, 0.48, 0.17]), VERDE);
  for (const s of [-1, 1]) { pon('bola', n([s * 0.08, 0.78, 0.195], SIN, [0.05, 0.06, 0.03]), [0.01, 0.006, 0.004], 'liso'); pon('cilindro', n([s * 0.2, 0.42, 0.02], gX(grita > 0.3 ? 2.9 - Math.sin(ve.s * 30) * 0.2 : 1.15), [0.12, 0.36, 0.12]).map((x) => x), MOSTAZA); pon('cilindro', n([s * 0.27, 0.06, 0.1], gX(2.5), [0.17, 0.42, 0.17]), VERDE); }
  for (let i = 0; i < 4; i++) pon('bola', n([0.03 * Math.sin(ve.s * 9 + i), 0.72 - i * 0.1 + v * i * 0.05, -0.24 - i * (0.05 + 0.07 * v)], SIN, [0.13, 0.13, 0.13]), PELO);
  // cola: una hebra por color cogido
  LANA.forEach((q, i) => { const hay = Math.min(1, ve.madejas[i] / 2); if (!hay) return; const t = Math.min(6, 2 + ve.madejas[i]); for (let j = 0; j < t; j++) pon('bola', en([(i - 2.5) * 0.07 + Math.sin(ve.s * 7 + j * 0.7 + i) * 0.05 * j, 1.0 - j * 0.07 * (1 - v) + Math.sin(ve.s * 9 - j + i) * 0.03 * j, -1.1 - j * 0.15], SIN, [0.09, 0.09, 0.21]), q); });
  return l;
}

export async function creaBrinco(k, juego) {
  const f = await creaFormas(k, { tope: 160 }); let antes = null;
  return { ...f, prepara(q) { const l = cuerpo(juego.ve); if (antes && !q.corte && antes.length === l.length) l.forEach((x, i) => { x.antes = antes[i].m; }); f.pon(l); antes = l; const p = juego.ve.pos; q.foco = { pos: [p[0], p[1] + 1, p[2]], radio: 4, fondo: 14 }; } };
}
