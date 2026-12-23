// Lo que se mueve, en función del segundo s. Sin motor y sin azar: el mismo s da siempre lo mismo. Metros, Y arriba, cuaterniones xyzw.
//   nodos(s) → { Chapa, Caja, Tuerca1… : { p, q } }, con los nombres de assets/cohete.glb. El rollo no: lo lleva la mano hasta que la suelta (rollo)
//   lucas(s) → { clip, cuerpo: { p, q }, cabeza, tronco, ladea, alza, huesos: [[hueso, hijo, hacia dónde, cuánto]] }  hacia dónde: en los ejes de Lucas (Y su cabeza, Z su frente)
//   luces(s) → { foco, queda, oro, cara }   deposito(s) → { p, q }   cinta(s, rollo) → vértices de la tira
import { DURA, MARCA, rompe, suave } from './acto.js';
import { HACIA } from './palabra.js';
const { sin, cos, exp, min, max, hypot, acos, PI } = Math;
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const eje = (x, y, z, a) => { const l = hypot(x, y, z) || 1, k = sin(a / 2) / l; return [x * k, y * k, z * k, cos(a / 2)]; }, YO = [0, 0, 0, 1];
const gv = (q, v) => { const [x, y, z] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + q[3] * t[0] + y * t[2] - z * t[1], v[1] + q[3] * t[1] + z * t[0] - x * t[2], v[2] + q[3] * t[2] + x * t[1] - y * t[0]]; };
const va = (p, v, s) => p.map((x, i) => x + v[i] * s), mez = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const entre = (a, b, k) => { let d = a.reduce((t, x, i) => t + x * b[i], 0); const c = d < 0 ? b.map((x) => -x) : b; d = min(1, Math.abs(d)); const w = acos(d); if (w < 1e-4) return c; return a.map((x, i) => (x * sin((1 - k) * w) + c[i] * sin(k * w)) / sin(w)); };
export const ROLLO = [.58, .1, .42], CHAPA = [-.791, .14, .176];
// tuercas, tornillos y llave: cada uno con su deriva y su giro, constantes, como en ingravidez de verdad
const SUELTOS = { Tuerca1: [[-.42, -.52, .95], [.021, .012, -.01], [1, .3, .2], .9, 0], Tuerca2: [[.86, 1.0, .35], [-.018, -.009, .02], [.2, 1, .5], -.6, 1], Tuerca3: [[-.25, .82, .2], [.012, -.014, .01], [.6, .1, 1], .7, 2], Tornillo1: [[-.12, -.66, 1.35], [.03, .02, .012], [.4, .2, 1], 1.1, .6], Tornillo2: [[1.12, -.42, .1], [-.02, .016, .01], [1, .5, .1], -.8, 2.1], Tornillo3: [[-.52, .62, .72], [.008, -.018, .014], [.1, .6, 1], .9, 1.4], Llave: [[.95, -.62, .85], [-.03, .022, .008], [.25, .15, 1], .42, .9] };

// las partes del cohete: centro, cuándo se suelta (segundos de rompe), hacia dónde se va y cómo gira
const PARTES = { Morro: [[-1.55, 1.6, -.1], .45, [-.05, .26, -.10], [.3, .1, 1], .16], Cuerpo1: [[-1.02, .2, .49], .85, [-.75, -.18, .10], [.15, 1, .1], -.30], Cuerpo2: [[-2.33, .2, -.1], 1.2, [-.34, .10, -.16], [.1, 1, -.2], .2], Cuerpo3: [[-1.41, .2, -.89], 1.05, [.22, .48, -.50], [.4, 1, .2], .22], Cola: [[-1.55, -1.3, -.1], .7, [.03, -.27, .03], [.6, .1, 1], .13] };
export const GIRO = 1.25; // radianes por segundo del depósito, sobre su eje. El kebab de Jordi tiene que girar igual
const DEP = [-1.55, .2, -.1];
/** Dónde está el depósito, que es el trozo redondo que se queda la cámara. */
export const deposito = (s) => { const b = max(0, rompe(s) - .8); return { p: va(DEP, [.02, .0, .02], b), q: mul(eje(0, 0, 1, .05 * suave(0, 2, b) * (1 - suave(MARCA.fin, DURA - .3, s))), eje(0, 1, 0, GIRO * (s - DURA))) }; };

export function nodos(s) {
  const o = {}, a = s - MARCA.salta, sopla = max(0, a), r = rompe(s);      // al saltar, lo suelto sale despedido
  for (const [k, [p, v, e, w, f]] of Object.entries(SUELTOS)) o[k] = { p: va(va(p, v, s * .5), [p[0] * .5 + .1, p[1] * .7, .25], sopla), q: eje(...e, f + w * s * .6 + w * 2 * sopla) };
  o.Caja = { p: [-1.16 + .012 * sin(s * .8) - .05 * r, -.70 + .015 * sin(s * .6 + 1) - .06 * r, 1.02], q: mul(eje(0, 1, 0, .62 + .05 * sin(s * .5)), mul(eje(1, 0, 0, .22 + .04 * sin(s * .7 + 2)), eje(0, 0, 1, -.14 + .012 * s))) };
  for (const [k, [c, t0, v, e, w]] of Object.entries(PARTES)) { const b = max(0, r - t0), d = b * b / (b + .5), q = eje(...e, w * d); o[k] = { p: va(va(c, v, d), gv(q, c), -1), q }; }      // arranca poco a poco
  o.Deposito = deposito(s);
  // la chapa que estaba sujetando: en cuanto suelta la cinta, se va
  const b = max(0, r - .12), n = [.94, 0, .342], d = .045 * (1 - exp(-b * 9)) + .10 * b;
  o.Chapa = { p: [CHAPA[0] + n[0] * d * .3 - .03 * b, CHAPA[1] + .20 * b, CHAPA[2] + n[2] * d + .05 * b], q: mul(eje(.35, .2, 1, -.42 * b - .16 * (1 - exp(-b * 9))), eje(0, 1, 0, .3 * b)) };
  return o;
}

// Lucas. En el salto, su cabeza apunta a la palabra y su frente a la Tierra: desde la nave se le ve la espalda
const D = HACIA, F = (() => { const abajo = [-.15, -1, -.1], d = abajo.reduce((t, x, i) => t + x * D[i], 0), f = abajo.map((x, i) => x - d * D[i]), l = hypot(...f); return f.map((x) => x / l); })();
const deEjes = (x, y, z) => { const w = Math.sqrt(max(0, 1 + x[0] + y[1] + z[2])) / 2; if (w > .01) return [(y[2] - z[1]) / (4 * w), (z[0] - x[2]) / (4 * w), (x[1] - y[0]) / (4 * w), w]; const a = Math.sqrt(max(0, 1 + x[0] - y[1] - z[2])) / 2; return a > .01 ? [a, (y[0] + x[1]) / (4 * a), (z[0] + x[2]) / (4 * a), (y[2] - z[1]) / (4 * a)] : [0, 1, 0, 0]; };
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], VUELA = deEjes(cruz(D, F), D, F);
// hacia dónde mira: [segundo en que llega, giro de cabeza, arriba, ladeo, tronco]. Giro 0 es a cámara; positivo, hacia la palabra
const MIRADAS = () => { const M = MARCA; return [[0, -.42, -.10, 0, -.06], [M.lee + .1, -.42, -.10, 0, -.06], [M.lee + .55, .95, -.12, 0, .30], [M.casco - .01, .95, -.12, 0, .30], [M.casco, .42, -.40, .05, .04], [M.tierra - .1, .42, -.40, .05, .04], [M.tierra + .18, .92, -.10, 0, .08], [M.cara - .22, .92, -.10, 0, .08], [M.cara, .24, .03, .16, .10], [M.gira - .15, .16, .03, .12, .08], [M.gira + .2, .6, 0, 0, .1], [M.salta, 0, 0, 0, 0]]; };
const mirada = (s) => { const P = MIRADAS(); let i = 0; while (i < P.length - 2 && s >= P[i + 1][0]) i++; const [a, b] = [P[i], P[i + 1]]; return mez(a, b, suave(a[0], b[0], s)); };
export function lucas(s) {
  const M = MARCA, [, cabeza, sube, ladea, tronco] = mirada(s), g = suave(M.gira, M.salta, s), a = max(0, s - M.salta) * 1.7 / (DURA - M.salta), sale = suave(MARCA.salta - .12, MARCA.salta + .16, s), enc = suave(MARCA.gira + .1, MARCA.salta - .08, s) * (1 - sale), libre = suave(M.suelta + .15, M.suelta + 1.1, s);
  // primero gira sobre sí mismo hacia la palabra, luego se tumba
  const vuelta = eje(0, 1, 0, 2.55 * g), tumba = suave(MARCA.gira + .3, MARCA.salta + .22, s), q0 = entre(vuelta, VUELA, tumba);
  const d = 1.15 * a + 1.5 * a * a, ini = [.05 * libre + .10 * g + .015 * sin(s * .9), .06 * g - .10 * enc, -.12 * g], p = va(ini, D, d);
  return { clip: .72 * (1 - cos(s * 1.7)), cuerpo: { p, q: mul(eje(...D, .35 * a * a * .5), q0) }, cabeza, tronco, ladea, alza: sube + .55 * suave(MARCA.salta, MARCA.salta + .4, s),
    huesos: [
      ['UpperArm_L', 'Forearm_L', mez([.8, -.45, .35], [.30, 1, .22], sale), max(libre * .8, sale)], ['Forearm_L', 'Hand_L', mez([.35, -.2, .9], [.02, 1, .16], sale), max(libre * .8, sale)],
      ['UpperArm_R', 'Forearm_R', mez([-.85, -.4, .3], [-.62, -.75, -.25], sale), libre], ['Forearm_R', 'Hand_R', mez([-.4, -.3, .85], [-.25, -.95, .1], sale), libre],
      ['Thigh_L', 'Calf_L', mez(mez([.32, -.95, .1], [.35, -.35, .88], enc), [.10, -1, .04], sale), g], ['Calf_L', 'Foot_L', mez(mez([.1, -1, -.15], [.05, -.75, -.65], enc), [.08, -1, -.10], sale), g],
      ['Thigh_R', 'Calf_R', mez(mez([-.32, -.95, .1], [-.35, -.4, .85], enc), [-.14, -.96, .22], sale), g], ['Calf_R', 'Foot_R', mez(mez([-.1, -1, -.15], [-.05, -.75, -.65], enc), [-.06, -.9, -.42], sale), g],
    ] };
}
/** Dónde está el rollo cuando ya no lo lleva: p es donde estaba la mano al soltarlo. */
export function rollo(s, p) { const a = max(0, s - MARCA.suelta), b = max(0, s - MARCA.salta); return { p: [p[0] + .07 * a + .1 * b, p[1] - .035 * a + .15 * b, p[2] + .05 * a + .25 * b], q: eje(.3, .4, 1, .7 * a) }; }
export const luces = (s) => ({ foco: 1 - .4 * suave(.8, 2.6, rompe(s)), queda: suave(MARCA.fin, DURA - .5, s), cara: suave(MARCA.tierra, MARCA.cara, s) * (1 - suave(MARCA.gira, MARCA.salta, s)), oro: suave(MARCA.escribe, MARCA.escrito, s) });

// La cinta que va del rollo al parche: tensa mientras la pega; al soltarla se encoge hacia el rollo rizándose
export const PASOS = 40, PEGADA = [-.735, .13, .12];
/** Vértices de la tira en el segundo s: dos por paso (canto de arriba y de abajo), seguidos. rollo: centro del rollo. */
export function cinta(s, rollo = ROLLO) {
  const v = [], a = s - MARCA.suelta, c = a < 0 ? 1 : .16 + .84 * exp(-a * 7), sale = [rollo[0] - .02, rollo[1] + .01, rollo[2] + .052], tira = a < 0 ? .035 + .02 * sin(s * 11) * (1 - suave(MARCA.lee - .4, MARCA.lee, s)) : 0;
  for (let i = 0; i < PASOS; i++) {
    const k = i / (PASOS - 1), r = suave(0, .5, a); let p = sale.map((x, j) => x + (PEGADA[j] - x) * k * c); const z = sin(k * PI);
    p[2] += z * (.20 * c + tira); p[1] -= z * (.05 + .02 * sin(s * 2.1)) * c;
    if (a > 0) { const t = k * 5.2 * r + .5 * sin(a * 6 + k * 2) * exp(-a * 1.2); p[0] += .05 * r * sin(t); p[1] += .05 * r * (1 - cos(t)) + .01 * sin(a * 3 + k * 4); }
    const g = 1.15 * sin(k * PI) * (a < 0 ? .35 : .6) + (a > 0 ? k * .8 * r : 0), w = .024; v.push(p[0], p[1] + w * cos(g), p[2] + w * sin(g), p[0], p[1] - w * cos(g), p[2] - w * sin(g));
  }
  return v;
}
