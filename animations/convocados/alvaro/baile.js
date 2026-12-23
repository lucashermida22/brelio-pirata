// El baile de Álvaro: posturas sueltas y en qué pulso llega a cada una. Solo números: con el pulso sale la postura.
// Mano: dónde va la muñeca desde el hombro, en largos de brazo [hacia fuera, arriba, delante]. Pie: [hacia fuera, delante, talón levantado (radianes), giro, alto]. Lo demás, en grados y metros.
//   cad: cadera [x, y, z]; gira: hacia dónde mira el cuerpo entero; cadG y pecho: [giro, cabeceo, ladeo]; cab: cabeza [giro, cabeceo, ladeo], contando desde la cámara; pu: puño (0 abierto, 1 cerrado) de L y R; la L lleva la carta y no se cierra. L es su izquierda, +X
import { LARGA, compas } from './tiempos.js';
const base = { cad: [0, -.05, 0], gira: 0, cadG: [0, 0, 0], pecho: [0, 2, 0], cab: [0, 0, 0], mL: [.35, -.75, .25], mR: [.35, -.75, .25], pL: [.17, .02, 0, .25, 0], pR: [.17, -.02, 0, .25, 0], pu: [0.12, .5] };
const p = (o) => ({ ...base, ...o });
export const POSES = {
  arriba: p({ mL: [.40, .88, .10], mR: [.40, .88, .10], pecho: [0, -5, 0], cab: [0, -6, 0], pL: [.24, 0, 0, .3, 0], pR: [.24, 0, 0, .3, 0], pu: [0.12, .1] }),
  // brazo estirado a un lado y la otra mano en la cadera
  flecha: p({ gira: 14, cad: [-.09, -.10, 0], cadG: [0, 0, 7], pecho: [-10, 0, -10], cab: [-10, 4, -8], mL: [.96, .30, .06], mR: [.42, -.42, -.08], pL: [.40, .06, .1, .6, 0], pR: [.16, -.05, 0, .2, 0], pu: [0, .7] }),
  // al revés, con el codo doblado y la mano por encima
  gancho: p({ gira: -16, cad: [.10, -.12, 0], cadG: [0, 0, -8], pecho: [14, 0, 10], cab: [6, 2, 8], mL: [.38, -.45, -.05], mR: [.62, .62, .20], pL: [.15, -.03, 0, .2, 0], pR: [.42, .08, .1, .6, 0], pu: [0.12, .3] }),
  // los dos brazos cruzando por delante
  barre: p({ gira: 6, cad: [.05, -.10, 0], cadG: [8, 4, -4], pecho: [24, 8, 5], cab: [-8, 6, -4], mL: [.60, .02, .62], mR: [-.62, .02, .62], pL: [.26, .04, 0, .4, 0], pR: [.26, -.06, .3, .3, 0], pu: [0, 0] }),
  barreR: p({ gira: -6, cad: [-.05, -.10, 0], cadG: [-8, 4, 4], pecho: [-24, 8, -5], cab: [8, 6, 4], mL: [-.62, .02, .62], mR: [.60, .02, .62], pL: [.26, -.06, .3, .3, 0], pR: [.26, .04, 0, .4, 0], pu: [0, 0] }),
  // dando gas: los dos puños en un manillar que no está
  gas: p({ cad: [0, -.22, -.06], cadG: [0, 12, 0], pecho: [0, 20, 0], cab: [0, -4, 0], mL: [.34, -.12, .78], mR: [.34, -.02, .78], pL: [.34, .03, 0, .5, 0], pR: [.34, .03, 0, .5, 0], pu: [0.12, 1] }),
  gas2: p({ cad: [.05, -.27, -.06], cadG: [0, 12, -6], pecho: [10, 22, 7], cab: [-6, -4, -6], mL: [.34, -.20, .74], mR: [.36, .16, .76], pL: [.34, .03, 0, .5, 0], pR: [.34, .03, .25, .5, 0], pu: [0.12, 1] }),
  // sin manos: las suelta y las enseña
  suelta: p({ cad: [0, -.14, 0], pecho: [0, -6, 0], cab: [0, -4, 6], mL: [.78, .30, .38], mR: [.78, .30, .38], pL: [.32, .03, 0, .5, 0], pR: [.32, .03, 0, .5, 0], pu: [0, 0] }),
  // una mano en la nuca y la rodilla arriba
  nuca: p({ gira: 24, cad: [-.10, -.07, 0], cadG: [0, -2, 9], pecho: [6, -4, -12], cab: [-8, 4, 6], mL: [.50, .56, -.10], mR: [.62, -.38, .20], pL: [.14, .22, .35, .1, .30], pR: [.10, -.02, 0, .3, 0], pu: [0.12, .6] }),
  puno: p({ gira: -10, cad: [.06, -.16, .04], cadG: [-10, 6, -6], pecho: [-16, 8, 8], cab: [12, -8, 4], mL: [.36, -.30, .40], mR: [.26, .94, .12], pL: [.20, .14, 0, .3, 0], pR: [.34, -.16, .35, .5, 0], pu: [0.12, 1] }),
};
// [pulso, postura]. Llega justo en el pulso y se clava. El pulso 0 es el primero de la canción (tiempos.js)
export const PASOS = !LARGA ? [
  [8, 'suelta'], [9, 'gas'], [9.5, 'gas2'], [10, 'flecha'], [10.5, 'flecha'], [11, 'gancho'], [11.5, 'gancho'], [12, 'flecha'], [12.5, 'flecha'], [13, 'nuca'], [13.5, 'nuca'], [14, 'arriba'],
] : [
  [14, 'suelta'], [16, 'flecha'], [16.5, 'flecha'], [17, 'barre'], [17.5, 'barreR'], [18, 'gancho'], [18.5, 'gancho'], [19, 'gas'], [19.5, 'gas2'], [20, 'gas'], [20.5, 'suelta'], [21, 'nuca'], [21.5, 'nuca'], [22, 'barreR'], [22.5, 'barre'], [23, 'puno'], [23.5, 'suelta'],
  [24, 'gas'], [24.5, 'gas2'], [25, 'flecha'], [25.5, 'barre'], [26, 'gancho'], [26.5, 'barreR'], [27, 'puno'], [27.5, 'suelta'], [28, 'arriba'],
];
const mez = (a, b, k) => (Array.isArray(a) ? a.map((x, i) => mez(x, b[i], k)) : a + (b - a) * k);
const clava = (x) => { const k = Math.min(1, Math.max(0, (x - .25) / .75)); return k <= 0 ? 0 : k * k * (3 - 2 * k) + .10 * Math.sin(Math.PI * k) * k * k; };      // espera, arranca y llega con ganas
export function postura(b) {
  let i = 0; while (i < PASOS.length - 1 && b >= PASOS[i + 1][0]) i++; const A = POSES[PASOS[i][1]], N = PASOS[i + 1], B = N ? POSES[N[1]] : A, k = N ? clava((b - PASOS[i][0]) / (N[0] - PASOS[i][0])) : 0, q = Object.fromEntries(Object.keys(A).map((c) => [c, mez(A[c], B[c], k)]));
  const f = b - Math.floor(b), da = Math.exp(-f * 5) * Math.sin(Math.min(1, f * 7) * Math.PI / 2), quieto = b >= PASOS.at(-1)[0] ? .35 : 1; q.cad = [q.cad[0], q.cad[1] - .045 * da * quieto, q.cad[2]]; q.cab = [q.cab[0], q.cab[1] + 5 * da * quieto, q.cab[2]]; return q;
}
// dónde tiene la cabeza, más o menos, bailando en el centro del club: por ahí se engancha el paso a Mati
export function dondeCabeza(s) { const q = postura(compas(s)), G = Math.PI / 180, l = (q.cadG[2] + q.pecho[2] * .6) * G, c = (q.cadG[1] + q.pecho[1] * .6) * G, g = q.gira * G, x = q.cad[0] - .85 * Math.sin(l) - .03, z = q.cad[2] + .72 * Math.sin(c) + .15; return [x * Math.cos(g) + z * Math.sin(g), 1.765 + q.cad[1] - .72 * (2 - Math.cos(l) - Math.cos(c)), z * Math.cos(g) - x * Math.sin(g)]; }
