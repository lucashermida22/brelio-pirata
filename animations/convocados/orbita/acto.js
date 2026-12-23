// El guion de Lucas en «La llamada de la Arenita»: segundos, cámara y lo que marca cada golpe. Todo en función de s, sin motor.
//   Sujeta el cohete con cinta · corte: en España pone ARENITA · corte: mira la cinta, la Tierra y a cámara · suelta el rollo y el cohete se desarma detrás · la carta · salta de cabeza y queda el depósito girando
import { SOL } from './orbita.wgsl.js';
export { SOL };
/** Lo que dura cada plano, en segundos: los del guion de la película. Para estirar o acortar uno: ritmo({ casco: 2.5 }). Lo demás se recoloca solo. */
export const RITMO = { orbita: 4, lee: 3, casco: 1.8, suelta: 2.8, carta: 2.8, salta: 2 };
//   orbita: sujeta el cohete con cinta · lee: corte a ARENITA en España · casco: corte, mira la cinta, la Tierra y a cámara · suelta: la cinta, y el cohete se desarma detrás · carta: casi parado, sitio libre a la derecha · salta: de cabeza, y la cámara se queda con el depósito que gira
/** En qué segundo pasa cada cosa. Sale de RITMO. lee y casco son los dos cortes; sello, cuándo cae el 7/8. */
export const MARCA = {};
export let DURA = 0;
export function ritmo(r = {}) {
  Object.assign(RITMO, r); const R = RITMO, M = MARCA; M.lee = R.orbita; M.casco = M.lee + R.lee; const c = M.casco + R.casco, k = R.casco / 1.8;
  M.escribe = M.lee; M.escrito = M.lee + Math.min(1.3, R.lee * .45); M.tierra = M.casco + .55 * k; M.cara = M.casco + 1.05 * k; M.suelta = c + .5; M.sello = c + 1.6; M.carta = c + R.suelta; M.fin = M.carta + R.carta; M.salta = M.fin + R.salta * .3; M.gira = M.salta - .75; return DURA = M.fin + R.salta;
}
ritmo();
const { exp, sin, min, max, PI } = Math; export const suave = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mez = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const escrito = (s) => { const k = min(1, max(0, (s - MARCA.escribe) / (MARCA.escrito - MARCA.escribe))); return k * 1.02; };
export const brillo = (s) => .8 + .9 * exp(-max(0, s - MARCA.escrito) * 3) * (s > MARCA.escrito ? 1 : 0);
/** Segundos que lleva desarmándose el cohete: despacio, casi parado mientras está la carta y más deprisa al saltar. */
export function rompe(s) { const M = MARCA, a = max(0, min(s, M.carta) - M.suelta), b = max(0, min(s, M.fin) - M.carta), c = max(0, s - M.fin); return a + .22 * b + .9 * c + .25 * c * c; }
// dónde está la cámara en cada punto: [segundo, posición, hacia dónde mira, milímetros]
const PUNTOS = () => { const M = MARCA; return [
  [[0, [.12, .05, 3.6], [-.03, 0, -1], 35], [M.lee, [.04, .10, 3.35], [.0, -.01, -1], 35]],
  [[M.lee, [.56, .66, 1.05], [.29, -.115, -1], 36], [M.casco, [.62, .64, .85], [.30, -.115, -1], 38]],
  [[M.casco, [.40, .36, 1.95], [-.04, -.03, -1], 38], [M.casco + RITMO.casco, [.40, .355, 1.90], [-.04, -.03, -1], 38], [M.suelta + .8, [.42, .27, 3.25], [-.13, -.035, -1], 35], [M.fin - .1, [.42, .27, 3.20], [-.13, -.035, -1], 35], [DURA - .15, [-1.16, .24, 3.25], [-.083, -.012, -1], 35]],
]; };
/** { pos, mira, fov }: fov vertical a 16:9 */
export function camara(s, asp = 16 / 9) {
  const M = MARCA, P = PUNTOS()[s < M.lee ? 0 : s < M.casco ? 1 : 2]; let i = 0; while (i < P.length - 2 && s >= P[i + 1][0]) i++;
  const [a, b] = [P[i], P[i + 1]], x = min(1, max(0, (s - a[0]) / (b[0] - a[0]))), k = P.length === 2 ? x : x * x * (3 - 2 * x), pos = mez(a[1], b[1], k), dir = mez(a[2], b[2], k), mm = a[3] + (b[3] - a[3]) * k, t = s - M.salta, g = t > 0 ? .02 * exp(-t * 6) : 0;
  return { pos, mira: pos.map((v, i) => v + dir[i] + (i === 0 ? g * sin(t * 70) : i === 1 ? g * sin(t * 57 + 1) : 0)), fov: 2 * Math.atan(18 / 1.7778 / mm * max(1, (16 / 9) / asp)) * 180 / PI };
}
