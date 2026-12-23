// Lo que se mueve en la escena 8, en función del segundo s. Sin motor y sin azar: el mismo s da siempre lo mismo. Metros, Y arriba, cuaterniones xyzw.
//   nodos(s) → { Chapa, Caja, Rollo, Tuerca1… : { p, q } }, con los nombres de assets/cohete.glb
//   carta(s) → { p, q, dobla, tuerce, luz } para carta.glb
//   luces(s) → { foco, pulso }
import { MARCA } from './acto.js';
const { sin, cos, exp, min, max, hypot } = Math, cl = (x) => min(1, max(0, x));
export const suave = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const eje = (x, y, z, a) => { const l = hypot(x, y, z) || 1, k = sin(a / 2) / l; return [x * k, y * k, z * k, cos(a / 2)]; }, YO = [0, 0, 0, 1];
const va = (p, v, s) => p.map((x, i) => x + v[i] * s);
export const ROLLO = [.58, .1, .42], CHAPA = [-.791, .14, .176], VISERA = [0.029, 0.381, 0.405];
// tuercas, tornillos y llave: cada uno con su deriva y su giro, constantes, como en ingravidez de verdad
const SUELTOS = { Tuerca1: [[-.42, -.52, .95], [.021, .012, -.01], [1, .3, .2], .9, 0], Tuerca2: [[.86, .62, .35], [-.018, -.009, .02], [.2, 1, .5], -.6, 1], Tuerca3: [[-.25, .82, .2], [.012, -.014, .01], [.6, .1, 1], .7, 2], Tornillo1: [[-.12, -.66, 1.35], [.03, .02, .012], [.4, .2, 1], 1.1, .6], Tornillo2: [[1.12, -.42, .1], [-.02, .016, .01], [1, .5, .1], -.8, 2.1], Tornillo3: [[-.52, .62, .72], [.008, -.018, .014], [.1, .6, 1], .9, 1.4], Llave: [[.95, -.62, .85], [-.03, .022, .008], [.25, .15, 1], .42, .9] };

export function nodos(s) {
  const o = {};
  for (const [k, [p, v, e, w, f]] of Object.entries(SUELTOS)) o[k] = { p: va(p, v, s), q: eje(...e, f + w * s) };
  // la caja cuelga de su correa: se mece
  o.Caja = { p: [-1.16 + .012 * sin(s * .8), -.70 + .015 * sin(s * .6 + 1), 1.02], q: mul(eje(0, 1, 0, .62 + .05 * sin(s * .5)), mul(eje(1, 0, 0, .22 + .04 * sin(s * .7 + 2)), eje(0, 0, 1, -.14 + .03 * s * .4))) };
  o.Rollo = { p: [ROLLO[0] + .01 * sin(s * 1.3), ROLLO[1] + .012 * sin(s * 1.1 + 1), ROLLO[2]], q: eje(1, 0, 0, s * .2) }; // sin Lucas; con él, cuelga de palma_L
  // la chapa: tiembla un pelín antes, salta y se va girando despacio, sin frenar
  const a = s - MARCA.salta, n = [.94, 0, .342];
  if (a < 0) { const t = suave(3.45, 3.9, s) * .0018 * sin(s * 95); o.Chapa = { p: va(CHAPA, n, max(0, t)), q: YO }; }
  else { const d = .05 * (1 - exp(-a * 16)) + .42 * a; o.Chapa = { p: [CHAPA[0] + n[0] * d * .55, CHAPA[1] + .05 * a + .50 * a * (1 - .25 * a), CHAPA[2] + n[2] * d - .05 * a], q: mul(eje(.35, .2, 1, -1.5 * a - .22 * (1 - exp(-a * 12))), eje(0, 1, 0, .9 * a)) }; }
  return o;
}

// La carta entra por la derecha dando vueltas, le da en la visera de canto y se queda flotando delante, torcida
const LLEGA = [VISERA[0] + .05, VISERA[1] + .03, VISERA[2] + .06];
export function carta(s) {
  const T = MARCA.toc, a = s - T, u = s - MARCA.entra; let p, giro, dobla, tuerce;
  if (a < 0) { const k = cl(u / (T - MARCA.entra)), r = 1 - k; p = [LLEGA[0] + 1.95 * r + .10 * sin(k * 3.14), LLEGA[1] + .34 * r - .06 * sin(k * 3.14), LLEGA[2] + .75 * r]; giro = mul(eje(0, 0, 1, .3 - 6.2 * r), mul(eje(0, 1, 0, .9 + 2.6 * r), eje(1, 0, 0, .3 * r))); dobla = .22 * sin(s * 13); tuerce = .2 * sin(s * 9); }
  else { const f = 1 - exp(-a * 5.5), g = exp(-a * 6) * sin(a * 55); p = [LLEGA[0] + .33 * f + .022 * a, LLEGA[1] - .165 * f - .012 * a, LLEGA[2] + .185 * f + .02 * a]; giro = mul(eje(0, 0, 1, .3 + .16 * f - .10 * a), mul(eje(0, 1, 0, .9 - 1.30 * f + .12 * sin(a * 1.1)), eje(1, 0, 0, .5 * (1 - f) * f * 4 * .5 - .12 * f))); dobla = .75 * g + .05 * sin(s * 2); tuerce = .5 * g + .10; }
  return { v: s > MARCA.entra - .05 ? 1 : 0, p, q: giro, dobla, tuerce, luz: .55 + .45 * exp(-Math.abs(a) * 7) };
}
export const luces = (s) => ({ foco: s < .1 ? 1 : 1 - .75 * (exp(-(((s - MARCA.toc - .05) / .025) ** 2)) + .6 * exp(-(((s - MARCA.salta - .03) / .03) ** 2)) + .5 * exp(-(((s - MARCA.salta - .16) / .02) ** 2))) });

// La cinta que va del rollo al parche: tensa mientras la pega y, cuando corta (1,5), se encoge hacia el rollo rizándose
export const PASOS = 40, PEGADA = [-.735, .13, .12], CORTE = 1.5;
/** Vértices de la tira en el segundo s: dos por paso (canto de arriba y de abajo), seguidos. rollo: centro del rollo, por si lo lleva la mano. */
export function cinta(s, rollo = ROLLO) {
  const v = [], a = s - CORTE, c = a < 0 ? 1 : .16 + .84 * exp(-a * 9), sale = [rollo[0] - .02, rollo[1] + .01, rollo[2] + .052], tira = a < 0 ? .035 + .02 * sin(s * 11) * (1 - suave(.9, 1.4, s)) : 0;
  for (let i = 0; i < PASOS; i++) {
    const k = i / (PASOS - 1), r = suave(0, .5, a); let p = sale.map((x, j) => x + (PEGADA[j] - x) * k * c); const z = sin(k * 3.1416);
    p[2] += z * (.20 * c + tira) ; p[1] -= z * (.05 + .02 * sin(s * 2.1)) * c;
    if (a > 0) { const t = k * 5.2 * r + .5 * sin(a * 6 + k * 2) * exp(-a * 1.2); p[0] += .05 * r * sin(t) ; p[1] += .05 * r * (1 - cos(t)) + .01 * sin(a * 3 + k * 4); }
    const g = 1.15 * sin(k * 3.1416) * (a < 0 ? .35 : .6) + (a > 0 ? k * .8 * r : 0), w = .024; v.push(p[0], p[1] + w * cos(g), p[2] + w * sin(g), p[0], p[1] - w * cos(g), p[2] - w * sin(g));
  }
  return v;
}
