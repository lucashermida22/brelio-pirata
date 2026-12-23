// Lo que se cruza en la carrera, en feo: muros, ovejas, almiares, tiras de turbo, aros, rampas, la madeja gigante y el fantasma. Sale de los números de forma.js, así que vale en cualquier tramo.
// Si un tramo dibuja ya lo suyo, lo dice en su forma:  trae: ['cosas', 'rampas', 'gigante']
import { mult, trs } from '../../motor/webgpu/mates.js';
import { creaFormas } from './formas.js';
import { cuerpo } from './provisional.js';
import { sitio } from './carrera.js';
import { LANA } from './lana.js';
const SIN = [0, 0, 0, 1], muev = (t, q = SIN, s = [1, 1, 1]) => trs(t, q, s), gX = (a) => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)], gY = (a) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)], gZ = (a) => [0, 0, Math.sin(a / 2), Math.cos(a / 2)];
const LANOSA = [0.74, 0.70, 0.60], CARA = [0.05, 0.035, 0.03], PIEDRA = [0.27, 0.24, 0.21], PAJA = [0.64, 0.40, 0.10], TABLA = [0.34, 0.19, 0.08], ORO = [0.9, 0.55, 0.12], ROSA = [0.9, 0.12, 0.42];
const norma = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
/** Ejes de la pista en un punto: X a la izquierda, Y arriba, Z adelante */
export function marco(forma, d, lado = 0, alto = 0) { const { t, n } = forma.curva(d), x = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]]; return new Float32Array([...x, 0, ...n, 0, ...t, 0, ...sitio(forma, d, lado, alto), 1]); }

function dibuja(l, c, i, m, s, d) {
  const pon = (que, t, q, tam, color, tipo = 'lana') => l.push({ que, m: mult(m, muev(t, q, tam)), color, tipo });
  if (c.dibujo === 'aguja') { pon('cilindro', [0, -0.6, 0], SIN, [0.34, c.alto + 0.6, 0.34], [0.55, 0.62, 0.72], 'metal'); pon('bola', [0, c.alto, 0], SIN, [1, 1, 1], LANA[i % 6]); pon('cilindro', [0, 0.02, 0], SIN, [1.3, 0.1, 1.3], LANA[i % 6]); return; }
  if (c.dibujo === 'boton') { const g = gZ(-(c.mueve ? c.mueve(s) : 0) / c.medio), C = LANA[i % 6]; const o = mult(m, muev([0, c.medio, 0], g)), p = (que, t, q, tam, color) => l.push({ que, m: mult(o, muev(t, q, tam)), color, tipo: 'lana' }); p('cilindro', [0, 0, -0.2], gX(Math.PI / 2), [c.medio * 2, 0.4, c.medio * 2], C); for (const z of [-0.24, 0.24]) { p('cilindro', [0, 0, z - 0.03], gX(Math.PI / 2), [c.medio * 1.45, 0.06, c.medio * 1.45], C.map((x) => x * 0.55)); for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) p('guija', [x * 0.2, y * 0.2, z * 1.15], SIN, [0.24, 0.24, 0.1], [0.02, 0.02, 0.03]); } return; }
  if (c.que === 'muro' || c.que === 'duro') { const n = Math.max(1, Math.round(c.medio)), f = Math.max(2, Math.round(c.alto / 0.4)); for (let y = 0; y < f; y++) for (let k = 0; k < n; k++) { const a = Math.sin(i * 7.1 + y * 3.3 + k * 5.7); pon('caja', [(k + 0.5) * (2 * c.medio / n) - c.medio + a * 0.06, (y + 0.5) * (c.alto / f), a * 0.05], gY(a * 0.08), [2 * c.medio / n - 0.06, c.alto / f - 0.04, 2 * c.largo], PIEDRA.map((x) => x * (1 + a * 0.3)), 'piedra'); } }
  if (c.que === 'oveja') {
    const v = c.mueve ? Math.sign(c.mueve(s + 0.05) - c.mueve(s)) : 0, g = mult(m, muev([0, 0, 0], gY(v ? -v * Math.PI / 2 : Math.sin(i * 9) * 1.2 + 3.1))), mira = Math.abs(d) < 26 ? 0.25 * Math.abs(Math.sin(s * 9 + i)) : 0; const p = (que, t, q, tam, color) => l.push({ que, m: mult(g, muev(t, q, tam)), color, tipo: 'lana' });
    p('bola', [0, 0.85 + mira * 0.4, 0], SIN, [1.35, 1.15, 1.6], LANOSA); p('bola', [0, 1.25 + mira * 0.4, -0.2], SIN, [0.9, 0.7, 0.9], LANOSA); p('bola', [0, 1.2 + mira * 0.7, 0.92], gX(0.3), [0.42, 0.5, 0.62], CARA); p('bola', [0, 1.48 + mira * 0.7, 0.75], SIN, [0.46, 0.3, 0.4], LANOSA);
    for (const x of [-1, 1]) { p('guija', [x * 0.13, 1.3 + mira * 0.7, 1.12], SIN, [0.12, 0.14, 0.1], [0.9, 0.9, 0.86]); p('cilindro', [x * 0.32, 0, 0.42], SIN, [0.17, 0.5, 0.17], CARA); p('cilindro', [x * 0.32, 0, -0.42], SIN, [0.17, 0.5, 0.17], CARA); }
  }
  if (c.que === 'bota') { pon('cilindro', [0, 0, 0], SIN, [c.medio * 2, c.alto * 0.62, c.medio * 2], PAJA, 'paja'); pon('bola', [0, c.alto * 0.6, 0], SIN, [c.medio * 2.1, c.alto * 0.8, c.medio * 2.1], PAJA, 'paja'); pon('cilindro', [0, c.alto * 0.3, 0], SIN, [c.medio * 2.08, 0.16, c.medio * 2.08], ROSA); }
  if (c.que === 'turbo') for (let k = 0; k < 4; k++) for (const x of [-1, 1]) pon('caja', [x * c.medio * 0.46, 0.09, (k - 1.5) * 1.05], gY(x * 0.75), [c.medio * 1.15, 0.1, 0.34], [ORO, ROSA][(k + Math.floor(s * 8)) & 1].map((x) => x * 0.34), 'luz');
  if (c.que === 'aro') for (let k = 0; k < 20; k++) { const a = (k / 20) * 2 * Math.PI + s; pon('guija', [Math.cos(a) * c.medio, Math.sin(a) * c.medio, 0], SIN, [0.5, 0.5, 0.5], LANA[k % 6], 'lana'); }
}
function gigante(l, c) {
  const m = mult(muev(c.pos), muev([0, 0, 0], c.rumbo)), g = mult(m, muev([0, 0, 0], gX(c.giro)));
  l.push({ que: 'bola', m: mult(g, muev([0, 0, 0], SIN, [7.7, 7.7, 7.7])), color: [0.62, 0.05, 0.10], tipo: 'lana' });
  for (let i = 0; i < 26; i++) { const q = mult(g, mult(muev([0, 0, 0], gY(i * 2.4)), muev([0, 0, 0], gZ(0.35 + i * 0.52)))), y = 1.5 * Math.sin(i * 1.9), r = 2 * Math.sqrt(16.4 - y * y); l.push({ que: 'cilindro', m: mult(q, muev([0, y, 0], SIN, [r, 0.34, r])), color: [[0.70, 0.06, 0.12], [0.50, 0.03, 0.08], [0.80, 0.14, 0.16]][i % 3], tipo: 'lana' }); }
}

export async function creaPiezas(k, juego, forma) {
  const trae = new Set(forma.trae || []), fijas = [], cosas = trae.has('cosas') ? [] : forma.cosas || [];
  if (!trae.has('rampas')) for (const r of forma.rampas || []) for (let d = r.d0; d < r.d1; d += 0.5) {
    const y = (q) => (r.h0 || 0) + (r.h1 - (r.h0 || 0)) * ((q - r.d0) / (r.d1 - r.d0)) ** 1.6, a = y(d), b = y(Math.min(r.d1, d + 0.5)), m = marco(forma, d + 0.25, r.lado, (a + b) / 2), c = TABLA.map((x) => x * (0.75 + 0.5 * Math.abs(Math.sin(d * 37))));
    fijas.push({ que: 'caja', m: mult(m, muev([0, -0.07, 0], gX(-Math.atan2(b - a, 0.5)), [r.medio * 2, 0.14, 0.47])), color: c, tipo: 'paja' });
    if (r.que === 'tejado') fijas.push({ que: 'caja', m: mult(m, muev([0, -(a + 2) / 2 - 0.15, 0], SIN, [r.medio * 2 - 0.5, a + 2, 0.5])), color: PIEDRA, tipo: 'piedra' }); else if (r.que === 'rampa' && a > 0.4) for (const x of [-1, 1]) fijas.push({ que: 'caja', m: mult(m, muev([x * (r.medio - 0.15), -a / 2 - 0.4, 0], SIN, [0.18, a + 0.8, 0.5])), color: c, tipo: 'paja' });
  }
  const f = await creaFormas(k, { fijas, tope: 1100 }); let antes = null;
  return { ...f, prepara(q) {
    const ve = juego.ve, l = []; if (ve.d === undefined) return;
    cosas.forEach((c, i) => { const x = c.d - ve.d; if (x < -14 || x > 150 || juego.gastada?.(i)) return; const lado = c.mueve ? c.mueve(ve.s) : c.lado; dibuja(l, c, i, marco(forma, c.d, lado, c.que === 'aro' ? c.alto : c.base || 0), ve.s, x); });
    if (ve.caza && !trae.has('gigante')) { const t = forma.curva(ve.caza.d).t; gigante(l, { ...ve.caza, rumbo: gY(Math.atan2(t[0], t[2])) }); }
    // el derrape echa chispas de lana por las pezuñas de fuera: ámbar al empezar, rosa con el primer premio cargado, azul con el grande
    if (ve.derrapa) { const m = marco(forma, ve.d, ve.lado, ve.alto), n = [5, 9, 13][ve.chispa || 0], c = [ORO, ROSA, [0.12, 0.5, 1]][ve.chispa || 0]; for (let i = 0; i < 13; i++) { const u = (ve.s * 3.7 + i * 0.381) % 1, a = Math.sin(i * 12.99) * 0.5, z = 0.16 * (1 - u) * (i < n ? 1 : 0); l.push({ que: 'guija', m: mult(m, muev([ve.derrapa * (0.5 + u * (1.1 + a)), 0.08 + 1.7 * u * (1 - u) * (1 + a), -0.7 - u * 2.6 + a * 0.5], SIN, [z, z, z * 2.4])), color: c.map((x) => x * 0.5), tipo: 'luz' }); } }
    const g = ve.fantasma; if (g && Math.abs(g.d - ve.d) > 2.5 && Math.abs(g.d - ve.d) < 90) { const c = forma.curva(g.d); for (const x of cuerpo({ ...ve, pos: sitio(forma, g.d, g.lado, g.alto), arriba: c.n, adelante: norma(c.t), voltereta: g.voltereta, suelo: g.alto < 0.4, estado: 'corre', muelle: 0, salto: 0, ladea: 0, rapidez: 9, madejas: [0, 0, 0, 0, 0, 0] })) l.push({ ...x, color: x.color.map((y) => 0.02 + y * 0.12), tipo: 'luz' }); }
    if (antes && !q.corte && antes.length === l.length) l.forEach((x, i) => { if (antes[i].que === x.que) x.antes = antes[i].m; }); f.pon(l); antes = l;
  } };
}
/** Mete las piezas del juego en la de Brinco, que es la única que piden todos los tramos */
export function conPiezas(brinco, piezas) { const o = Object.create(brinco); for (const q of ['prepara', 'sombra', 'opaco']) o[q] = (...a) => { brinco[q]?.(...a); piezas[q]?.(...a); }; o.fuera = () => { brinco.fuera?.(); piezas.fuera?.(); }; return o; }
