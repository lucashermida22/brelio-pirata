// Reloj del cambio: qué segundo del plano de la catarata se ve en cada segundo del clip, y cuándo cae cada golpe.
export const FPS = 30, DURA = 8.9;
export const CUELGUE = 1.85, LATIDO = 2.35;
export const ESCAMAS = 2.85, AGUA = 3.65, RUGIDO = 4.35, FALSO = 5.1, CIELO = 5.95;
// [segundo del clip, segundo del plano]: entre dos puntos, línea recta
const RELOJ = [[0, 3.9], [CUELGUE, 5.75], [ESCAMAS, 5.75], [AGUA, 5.91], [RUGIDO, 6.155], [FALSO, 6.68], [5.6, 7.18], [CIELO, 7.285], [DURA, 10.235]];
export const plano = (c) => { let i = 0; while (i < RELOJ.length - 2 && c >= RELOJ[i + 1][0]) i++; const [a, b] = [RELOJ[i], RELOJ[i + 1]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (c - a[0]) / (b[0] - a[0]))); };
// Clases: 0 dragón, 1 agua, 2 roca y bosque, 3 cielo. Cada una cambia con su onda: sale del pecho en `t0`, empieza a `d0` metros,
// recorre `R` metros en `D` segundos y acelera si q < 1. En el cielo se mide en vueltas, no en metros.
export const ONDAS = [
  { t0: ESCAMAS, d0: 0, R: 11, D: .42, q: .9, ruido: .5 },
  { t0: AGUA, d0: 9, R: 62, D: .42, q: .75, ruido: 3 },
  { t0: RUGIDO, d0: 6, R: 330, D: .62, q: .55, ruido: 7 },
  { t0: CIELO, d0: 0, R: .5, D: .75, q: .8, ruido: .035 },
];
