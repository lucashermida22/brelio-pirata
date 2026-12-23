// El guion de Lucas en «La llamada de la Arenita»: segundos, cámara y lo que marca cada golpe. Todo en función de s, sin motor.
//   Pega cinta en el cohete · en la Tierra se escribe ARENITA · se gira y lo lee · suelta el rollo · se da la vuelta y salta de cabeza · el cohete se desarma
import { SOL } from './orbita.wgsl.js';
export { SOL };
export const DURA = 5;
export const MARCA = { escribe: .35, escrito: 1.75, mira: 1.3, lee: 1.9, suelta: 2.15, gira: 2.4, salta: 3.05 };
export const MM = 35; // 32,3 grados en vertical a 16:9
const { exp, sin, min, max, PI } = Math; export const suave = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mez = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const escrito = (s) => { const k = min(1, max(0, (s - MARCA.escribe) / (MARCA.escrito - MARCA.escribe))); return k * 1.02; };
export const brillo = (s) => .8 + .9 * exp(-max(0, s - MARCA.escrito) * 3) * (s > MARCA.escrito ? 1 : 0) + .5 * suave(3.2, 5, s);
/** { pos, mira, fov }: fov vertical a 16:9 */
export function camara(s, asp = 16 / 9) {
  const a = suave(.5, 2.1, s), b = suave(3.05, 4.9, s), t = s - MARCA.salta, g = t > 0 ? .035 * exp(-t * 5) : 0;
  const pos = mez(mez([.1, .05, 3.6], [.02, .16, 3.35], a), [.62, .30, 1.1], b), dir = mez(mez([0, 0, -1], [.17, -.045, -1], a), [.36, -.10, -1], b);
  const mm = MM * (1 + .75 * b); return { pos, mira: pos.map((v, i) => v + dir[i] + (i === 0 ? g * sin(t * 70) : i === 1 ? g * sin(t * 57 + 1) : 0)), fov: 2 * Math.atan(18 / 1.7778 / mm * Math.max(1, (16 / 9) / asp)) * 180 / PI };
}
