// Los tiempos del cambio. c: segundos de la escena. s: segundos del plano de la catarata (plano 03).
// Consolas: 0, 8 bits · 1, 32 bits · 2, 128 bits · 3, última generación · 4, la imagen de verdad.
export const EPOCAS = [8, 15, 30, 30];                     // imágenes por segundo de cada consola; lo real va a las que dé la pantalla

// Cada golpe es un rugido, y cada uno pega más que el anterior. a: consola que deja; D: lo que tarda la onda en cruzar la pantalla; an: grosor del frente; dobla: cuánto deforma; ecos; tiembla: la cámara; luz; traga: cuánto se encoge todo justo antes
const SUBE = [
  { a: 1, D: .75, an: .034, dobla: .045, ecos: 0, tiembla: .35, luz: .5, traga: .12 },
  { a: 2, D: .85, an: .042, dobla: .065, ecos: 1, tiembla: .6, luz: .8, traga: .2 },
  { a: 3, D: .95, an: .052, dobla: .09, ecos: 2, tiembla: 1, luz: 1.1, traga: .3 },
  { a: 4, D: 1.35, an: .075, dobla: .14, ecos: 3, tiembla: 1.9, luz: 2, traga: 1 },
];
const BAJA = { D: .5, an: .036, dobla: .06, ecos: 0, tiembla: .5, luz: .35, traga: .08 };
const en = (g, ...t) => g.map((x, i) => ({ ...x, t: t[i] }));

// escala: a qué parte de su tamaño pinta el motor bueno; el suavizado lo amplía. Va fija porque cambiarla a media escena da un tirón, y mientras cruza una onda la gráfica tiene que pintar dos mundos
// base: consola del principio. calla: desde aquí todo se encoge hacia el pecho, hasta el último golpe. bandas: cuándo se cierran las de cine. reloj: pares [c, s]; entre golpes, a cámara lenta
export const GUIONES = {
  // la llamada de la Arenita: en-vivo/arenita/guion.js, tramo «cambio»
  arenita: { dura: 18.4, escala: .8, base: 0, golpes: en(SUBE, 7.5, 9.3, 11.1, 14.4), cuelga: [5.5, 7.5], calla: 13.4, bandas: 14.4, reloj: [[0, 3.1], [5.5, 5.42], [7.5, 5.45], [9.3, 5.9], [11.1, 6.4], [12.9, 6.86], [14.4, 6.92], [14.7, 7.12], [18.4, 10.235]] },
  // el mismo guion, tramo «desconectado»: baja de consola en tres saltos y el dragón malo se estampa contra la pantalla, sale el cartel y se apaga como una tele vieja
  desconectado: { dura: 8.5, escala: .72, base: 4, golpes: en([2, 1, 0].map((a) => ({ ...BAJA, a })), .4, 1.1, 1.8), porrazo: 3.4, cartel: 4.6, apaga: 7.7, reloj: [[0, 6], [1.8, 6.2], [4.3, 6.35], [8.5, 6.4]] },
  corto: { dura: 11.2, escala: .8, base: 0, golpes: en(SUBE, 1.7, 3.2, 5, 7.8), calla: 6.8, bandas: 7.8, reloj: [[0, 3.75], [1.7, 5.45], [3.2, 5.9], [5, 6.4], [6.8, 6.86], [7.8, 6.92], [8.1, 7.12], [11.2, 10.22]] },
};
/** Qué segundo del plano toca en el segundo c. */
export function plano({ reloj }, c) { let i = 0; while (i < reloj.length - 2 && c > reloj[i + 1][0]) i++; const [a, x] = reloj[i], [b, y] = reloj[i + 1]; return x + (y - x) * Math.max(0, (c - a) / (b - a)); }
/** Radio de la onda del golpe g en el segundo c (1 = el ancho de la imagen); negativo si aún no ha salido. */
export const radio = (g, c) => (c < g.t ? -1 : .02 + 1.25 * ((c - g.t) / g.D) ** .8);
/** Qué consolas se ven en el segundo c, de la más vieja en salir a la última: las que cruza una onda. */
export const vistas = ({ base, golpes }, c) => { let v = [base]; for (const g of golpes) { const r = radio(g, c); if (r > 1.25) v = [g.a]; else if (r > 0) v.push(g.a); } return v; };
