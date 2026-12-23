// ARENITA escrito con arena en la Tierra: dónde está y con qué trazos. Sin motor.
//   dibuja() → { ancho, alto, datos } RGBA8: R distancia al trazo más cercano (0 en el centro, 1 lejos), G cuándo se escribe ese punto (0 a 1), A 255
//   SITIO: centro (vector unidad desde el centro de la Tierra), ejes en el suelo y medio tamaño en kilómetros
import { ARRIBA, VISTA } from './orbita.wgsl.js';
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norma = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
export const HACIA = norma([.36, -.10, -1]);      // hacia dónde se ve la palabra desde la nave
export const SITIO = (() => {
  const R = VISTA.radio, H = R + VISTA.alto, o = ARRIBA.map((v) => v * H), b = dot(o, HACIA), t = -b - Math.sqrt(b * b - H * H + R * R), c = norma(o.map((v, i) => v + HACIA[i] * t));
  const x = norma(cruz([.045, .999, 0], c)), y = cruz(c, x), roza = -dot(HACIA, c);      // x hacia la derecha de quien mira; y se aleja. Se estira a lo lejos para que se lea de frente
  const medio = t * Math.tan(12.5 * Math.PI / 180); return { c, x, y, lejos: t, ancho: medio, alto: medio * .25 / Math.max(roza, .12) };
})();
const arco = (x, y, rx, ry, a, b, n = 7) => Array.from({ length: n + 1 }, (_, i) => { const k = (a + (b - a) * i / n) * Math.PI / 180; return [x + rx * Math.cos(k), y + ry * Math.sin(k)]; });
const LETRAS = { A: [.86, [[0, 0], [.4, 1], [.8, 0]], [[.16, .36], [.64, .36]]], R: [.8, [[.04, 0], [.04, 1], [.34, 1], ...arco(.36, .74, .3, .26, 90, -90), [.04, .48]], [[.32, .48], [.70, 0]]], E: [.74, [[.62, 1], [.04, 1], [.04, 0], [.64, 0]], [[.04, .52], [.54, .52]]], N: [.86, [[.04, 0], [.04, 1], [.72, 0], [.72, 1]]], I: [.3, [[.06, 1], [.06, 0]]], T: [.84, [[0, 1], [.76, 1]], [[.38, 1], [.38, 0]]] };
export const ANCHO = 1024, ALTO = 256, LEJOS = .20;      // LEJOS: a qué distancia (en alturas de letra) la distancia ya vale 1
export function dibuja() {
  const seg = []; let x = 0, l = 0; for (const c of 'ARENITA') { const [an, ...tr] = LETRAS[c]; for (const p of tr) for (let i = 1; i < p.length; i++) { const a = [p[i - 1][0] + x, p[i - 1][1]], b = [p[i][0] + x, p[i][1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push([...a, ...b, l, d]); l += d; } x += an + .13; }
  const W = x - .13 - .06, m = .22, datos = new Uint8Array(ANCHO * ALTO * 4);
  for (let j = 0; j < ALTO; j++) for (let i = 0; i < ANCHO; i++) {
    let px = (i + .5) / ANCHO * (W + 2 * m) - m, py = (j + .5) / ALTO * (1 + 2 * m) - m; px += .012 * Math.sin(py * 13 + px * 5); py += .012 * Math.sin(px * 9);      // pulso de dragón
    let mejor = 9, cu = 0; for (const [ax, ay, bx, by, o, d] of seg) { const k = Math.min(1, Math.max(0, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / (d * d))), r = Math.hypot(px - ax - k * (bx - ax), py - ay - k * (by - ay)); if (r < mejor) { mejor = r; cu = (o + k * d) / l; } }
    datos.set([Math.min(1, mejor / LEJOS) * 255, cu * 255, 0, 255], (j * ANCHO + i) * 4);
  }
  return { ancho: ANCHO, alto: ALTO, datos };
}
