// Lo que se mueve, en función del segundo s. Sin motor y sin azar: el mismo s da siempre lo mismo. Metros, Y arriba, cuaterniones xyzw.
//   nodos(s) → { Chapa, Caja, Tuerca1… : { p, q } }, con los nombres de assets/cohete.glb. El rollo no: lo lleva la mano hasta que la suelta (rollo)
//   lucas(s) → { clip, cuerpo: { p, q }, cabeza, tronco, huesos: [[hueso, hijo, hacia dónde, cuánto]] }  hacia dónde: en los ejes de Lucas (Y su cabeza, Z su frente)
//   luces(s) → { foco, oro }   cinta(s, rollo) → vértices de la tira
import { MARCA, suave } from './acto.js';
import { HACIA } from './palabra.js';
const { sin, cos, exp, min, max, hypot, acos, PI } = Math;
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const eje = (x, y, z, a) => { const l = hypot(x, y, z) || 1, k = sin(a / 2) / l; return [x * k, y * k, z * k, cos(a / 2)]; }, YO = [0, 0, 0, 1];
const va = (p, v, s) => p.map((x, i) => x + v[i] * s), mez = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const entre = (a, b, k) => { let d = a.reduce((t, x, i) => t + x * b[i], 0); const c = d < 0 ? b.map((x) => -x) : b; d = min(1, Math.abs(d)); const w = acos(d); if (w < 1e-4) return c; return a.map((x, i) => (x * sin((1 - k) * w) + c[i] * sin(k * w)) / sin(w)); };
export const ROLLO = [.58, .1, .42], CHAPA = [-.791, .14, .176];
// tuercas, tornillos y llave: cada uno con su deriva y su giro, constantes, como en ingravidez de verdad
const SUELTOS = { Tuerca1: [[-.42, -.52, .95], [.021, .012, -.01], [1, .3, .2], .9, 0], Tuerca2: [[.86, .62, .35], [-.018, -.009, .02], [.2, 1, .5], -.6, 1], Tuerca3: [[-.25, .82, .2], [.012, -.014, .01], [.6, .1, 1], .7, 2], Tornillo1: [[-.12, -.66, 1.35], [.03, .02, .012], [.4, .2, 1], 1.1, .6], Tornillo2: [[1.12, -.42, .1], [-.02, .016, .01], [1, .5, .1], -.8, 2.1], Tornillo3: [[-.52, .62, .72], [.008, -.018, .014], [.1, .6, 1], .9, 1.4], Llave: [[.95, -.62, .85], [-.03, .022, .008], [.25, .15, 1], .42, .9] };

export function nodos(s) {
  const o = {}, a = s - MARCA.salta, sopla = max(0, a);      // al saltar, lo suelto sale despedido
  for (const [k, [p, v, e, w, f]] of Object.entries(SUELTOS)) o[k] = { p: va(va(p, v, s), [p[0] * .5 + .1, p[1] * .7, .25], sopla), q: eje(...e, f + w * s + w * 2 * sopla) };
  o.Caja = { p: [-1.16 + .012 * sin(s * .8), -.70 + .015 * sin(s * .6 + 1), 1.02], q: mul(eje(0, 1, 0, .62 + .05 * sin(s * .5)), mul(eje(1, 0, 0, .22 + .04 * sin(s * .7 + 2)), eje(0, 0, 1, -.14 + .012 * s))) };
  // la chapa que estaba pegando: en cuanto salta, se va detrás
  const b = a - .06, n = [.94, 0, .342];
  if (b < 0) { const t = suave(2.3, 3.05, s) * .0018 * sin(s * 95); o.Chapa = { p: va(CHAPA, n, max(0, t)), q: YO }; }
  else { const d = .05 * (1 - exp(-b * 16)) + .42 * b; o.Chapa = { p: [CHAPA[0] + n[0] * d * .55, CHAPA[1] + .05 * b + .50 * b * (1 - .25 * b), CHAPA[2] + n[2] * d - .05 * b], q: mul(eje(.35, .2, 1, -1.5 * b - .22 * (1 - exp(-b * 12))), eje(0, 1, 0, .9 * b)) }; }
  return o;
}

// Lucas. En el salto, su cabeza apunta a la palabra y su frente a la Tierra: desde la nave se le ve la espalda
const D = HACIA, F = (() => { const abajo = [-.15, -1, -.1], d = abajo.reduce((t, x, i) => t + x * D[i], 0), f = abajo.map((x, i) => x - d * D[i]), l = hypot(...f); return f.map((x) => x / l); })();
const deEjes = (x, y, z) => { const w = Math.sqrt(max(0, 1 + x[0] + y[1] + z[2])) / 2; if (w > .01) return [(y[2] - z[1]) / (4 * w), (z[0] - x[2]) / (4 * w), (x[1] - y[0]) / (4 * w), w]; const a = Math.sqrt(max(0, 1 + x[0] - y[1] - z[2])) / 2; return a > .01 ? [a, (y[0] + x[1]) / (4 * a), (z[0] + x[2]) / (4 * a), (y[2] - z[1]) / (4 * a)] : [0, 1, 0, 0]; };
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], VUELA = deEjes(cruz(D, F), D, F);
export function lucas(s) {
  const mira = suave(MARCA.mira, MARCA.mira + .4, s), g = suave(MARCA.gira, MARCA.salta, s), a = max(0, s - MARCA.salta), sale = suave(MARCA.salta - .12, MARCA.salta + .16, s), enc = suave(MARCA.gira + .1, MARCA.salta - .08, s) * (1 - sale);
  // primero gira sobre sí mismo hacia la palabra, luego se tumba
  const vuelta = eje(0, 1, 0, 2.55 * g), tumba = suave(MARCA.gira + .3, MARCA.salta + .22, s), q0 = entre(vuelta, VUELA, tumba);
  const d = 1.15 * a + 1.5 * a * a, ini = [.10 * g + .06 * sin(s), .06 * g - .10 * enc, -.12 * g], p = va(ini, D, d);
  return { clip: min(s, 1.45), cuerpo: { p, q: mul(eje(...D, .35 * a * a * .5), q0) }, cabeza: 1.0 * mira * (1 - g), tronco: .42 * mira * (1 - g), alza: .55 * suave(MARCA.salta, MARCA.salta + .4, s), abre: suave(MARCA.suelta - .08, MARCA.suelta + .1, s),
    huesos: [
      ['UpperArm_L', 'Forearm_L', mez([.8, -.45, .35], [.30, 1, .22], sale), max(suave(2.35, 2.7, s) * .8, sale)], ['Forearm_L', 'Hand_L', mez([.35, -.2, .9], [.02, 1, .16], sale), max(suave(2.35, 2.7, s) * .8, sale)],
      ['UpperArm_R', 'Forearm_R', mez([-.85, -.4, .3], [-.62, -.75, -.25], sale), suave(2.35, 2.75, s)], ['Forearm_R', 'Hand_R', mez([-.4, -.3, .85], [-.25, -.95, .1], sale), suave(2.35, 2.75, s)],
      ['Thigh_L', 'Calf_L', mez(mez([.32, -.95, .1], [.35, -.35, .88], enc), [.10, -1, .04], sale), g], ['Calf_L', 'Foot_L', mez(mez([.1, -1, -.15], [.05, -.75, -.65], enc), [.08, -1, -.10], sale), g],
      ['Thigh_R', 'Calf_R', mez(mez([-.32, -.95, .1], [-.35, -.4, .85], enc), [-.14, -.96, .22], sale), g], ['Calf_R', 'Foot_R', mez(mez([-.1, -1, -.15], [-.05, -.75, -.65], enc), [-.06, -.9, -.42], sale), g],
    ] };
}
/** Dónde está el rollo cuando ya no lo lleva: p es donde estaba la mano al soltarlo. */
export function rollo(s, p) { const a = max(0, s - MARCA.suelta), b = max(0, s - MARCA.salta); return { p: [p[0] + .10 * a + .1 * b, p[1] + .07 * a + .15 * b, p[2] + .13 * a + .25 * b], q: eje(.3, .4, 1, 1.5 * a) }; }
export const luces = (s) => ({ foco: s < .1 ? 1 : 1 - .75 * (exp(-(((s - MARCA.salta - .03) / .03) ** 2)) + .6 * exp(-(((s - MARCA.salta - .16) / .02) ** 2))), oro: suave(.6, 1.75, s) * (1 + .5 * exp(-(((s - MARCA.escrito) / .15) ** 2))) });

// La cinta que va del rollo al parche: tensa mientras la pega; al soltarla se encoge hacia el rollo rizándose
export const PASOS = 40, PEGADA = [-.735, .13, .12];
/** Vértices de la tira en el segundo s: dos por paso (canto de arriba y de abajo), seguidos. rollo: centro del rollo. */
export function cinta(s, rollo = ROLLO) {
  const v = [], a = s - MARCA.suelta, c = a < 0 ? 1 : .16 + .84 * exp(-a * 7), sale = [rollo[0] - .02, rollo[1] + .01, rollo[2] + .052], tira = a < 0 ? .035 + .02 * sin(s * 11) * (1 - suave(.9, 1.4, s)) : 0;
  for (let i = 0; i < PASOS; i++) {
    const k = i / (PASOS - 1), r = suave(0, .5, a); let p = sale.map((x, j) => x + (PEGADA[j] - x) * k * c); const z = sin(k * PI);
    p[2] += z * (.20 * c + tira); p[1] -= z * (.05 + .02 * sin(s * 2.1)) * c;
    if (a > 0) { const t = k * 5.2 * r + .5 * sin(a * 6 + k * 2) * exp(-a * 1.2); p[0] += .05 * r * sin(t); p[1] += .05 * r * (1 - cos(t)) + .01 * sin(a * 3 + k * 4); }
    const g = 1.15 * sin(k * PI) * (a < 0 ? .35 : .6) + (a > 0 ? k * .8 * r : 0), w = .024; v.push(p[0], p[1] + w * cos(g), p[2] + w * sin(g), p[0], p[1] - w * cos(g), p[2] - w * sin(g));
  }
  return v;
}
