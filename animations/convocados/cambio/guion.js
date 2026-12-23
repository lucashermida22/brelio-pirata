// Los tiempos del cambio. c: segundos del clip. s: segundos del plano de la catarata (plano 03).
export const DURA = 11.2;
/** Cada golpe es un rugido: cuándo, lo que tarda en cruzar la pantalla, el grosor del frente, cuánto dobla la imagen, cuántos ecos deja y cuánto tiembla la cámara. */
export const GOLPES = [
  { t: 1.7, D: .75, an: .034, dobla: .045, ecos: 0, tiembla: .35, luz: .5, traga: .12 },
  { t: 3.2, D: .85, an: .042, dobla: .065, ecos: 1, tiembla: .6, luz: .8, traga: .2 },
  { t: 5.0, D: .95, an: .052, dobla: .09, ecos: 2, tiembla: 1, luz: 1.1, traga: .3 },
  { t: 7.8, D: 1.35, an: .075, dobla: .14, ecos: 3, tiembla: 1.9, luz: 2, traga: 1 },
];
export const CALLA = 6.8;                                  // desde aquí, silencio y todo encogiéndose hacia el pecho, hasta el último golpe
export const EPOCAS = [8, 15, 30, 30];                     // imágenes por segundo de cada consola; lo real va a las que dé la pantalla
export const ENTRA = 3.9;                                  // el motor bueno empieza a pintar aquí, tapado todavía, para llegar al tercer golpe con el agua ya en marcha
const RELOJ = [[0, 3.75], [1.7, 5.45], [3.2, 5.9], [5, 6.4], [6.8, 6.86], [7.8, 6.92], [8.1, 7.12], [DURA, 10.22]];
/** Qué segundo del plano toca en el segundo c del clip: entre golpes, a cámara lenta. */
export function plano(c) { let i = 0; while (i < RELOJ.length - 2 && c > RELOJ[i + 1][0]) i++; const [a, x] = RELOJ[i], [b, y] = RELOJ[i + 1]; return x + (y - x) * Math.max(0, (c - a) / (b - a)); }
/** Radio de la onda del golpe g en el segundo c (1 = el ancho de la imagen); negativo si aún no ha salido. */
export const radio = (g, c) => (c < g.t ? -1 : .02 + 1.25 * ((c - g.t) / g.D) ** .8);
