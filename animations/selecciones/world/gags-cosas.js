// Atrezo de los espontáneos: flotador, sofá, pato gigante, cortacésped, oca, parapente… Todo generado, sin archivos.
// El color va en el vértice (lineal) y su alfa dice de qué está hecho: 1 tela o pintura mate · .8 goma o plástico brillante · .6 metal · .4 luz
import { sphere, cylinder, torus, tube, box, lathe, grid, merge, paint, transform, extrude, smoothNormals } from '../engine/shapes.js';
import { m4, trs, hex, lerp, smooth } from '../engine/math.js';

const TAU = Math.PI * 2;
export const MATE = 1, GOMA = .8, METAL = .6, LUZ = .4;
/** Pieza pintada y colocada: geometría, color '#rrggbb', material, posición, giro y escala. */
export const pieza = (g, c, m = MATE, p = [0, 0, 0], r = [0, 0, 0], s = 1) => transform(paint(g, hex(c).map((x) => Math.min(1, x)), m), trs(m4(), p, r, s));
const bola = (r, c, p, m = GOMA, s = 1, n = 20) => pieza(sphere(r, n, n * .6 | 0), c, m, p, [0, 0, 0], s);
const barra = (a, b, r, c, m = METAL, n = 8) => pieza(tube([a, b], r, n), c, m);

export function flotador() {                                    // flamenco: aro en la cintura, cuello en S y pico; origen en la cadera, mira a +Z
  const rosa = '#ff5fa2', cu = [[0, .02, .34], [0, .16, .47], [0, .32, .50], [0, .46, .43], [0, .57, .36], [0, .68, .37], [0, .75, .44]], L = [];
  L.push(pieza(torus(.335, .125, 40, 14), rosa, GOMA, [0, 0, 0], [0, 0, 0], [1, .92, 1.08]), pieza(tube(cu, .062, 12), rosa, GOMA), bola(.088, rosa, [0, .76, .47], GOMA, [.9, .95, 1.1]));
  L.push(pieza(cylinder(.052, .03, .085, 14), '#fff4ee', GOMA, [0, .745, .575], [Math.PI / 2 + .25, 0, 0]), pieza(cylinder(.032, .008, .075, 12), '#17131a', GOMA, [0, .708, .640], [Math.PI / 2 + 1.0, 0, 0]));
  for (const s of [-1, 1]) { L.push(bola(.024, '#ffffff', [s * .068, .79, .50]), bola(.013, '#0a0a0c', [s * .086, .792, .509])); L.push(pieza(sphere(.17, 18, 10), '#ff86ba', GOMA, [s * .38, .10, -.06], [.25, 0, s * -.35], [.32, .62, 1.15])); }
  L.push(pieza(sphere(.12, 16, 10), '#ff86ba', GOMA, [0, .13, -.44], [-.7, 0, 0], [.9, .5, 1.3]));
  return merge(L);
}
export function gafasNadar() {                                  // sobre la cabeza en postura de reposo
  const L = [barra([-.012, 1.686, .128], [.012, 1.686, .128], .004, '#0b2f66', GOMA)]; for (const s of [-1, 1]) L.push(pieza(sphere(.026, 14, 8), '#0a2a55', GOMA, [s * .034, 1.684, .118], [0, s * .25, 0], [1.05, .8, .5])); return merge(L);
}
export function sofa() {                                        // el sofá de quien siempre sabe más que el seleccionador: frente a +Z, largo en X, por debajo a y = 0
  const c = '#8a2f24', o = '#6f241b', L = [], mull = (x, y, z, w, h, d, col = c, rx = 0) => pieza(sphere(.5, 18, 12), col, MATE, [x, y, z], [rx, 0, 0], [w, h, d]);
  L.push(pieza(box(1.86, .24, .78), o, MATE, [0, .14, 0]), pieza(box(1.86, .60, .16), c, MATE, [0, .52, -.36], [-.14, 0, 0]));
  for (const s of [-1, 1]) { L.push(pieza(box(.17, .42, .80), c, MATE, [s * .93, .30, .02]), pieza(cylinder(.11, .11, .82, 18), c, MATE, [s * .93, .51, .02], [Math.PI / 2, 0, 0]), pieza(cylinder(.078, .078, .012, 14), '#c89b4a', METAL, [s * .93, .51, .436], [Math.PI / 2, 0, 0])); L.push(mull(s * .41, .33, .06, .92, .24, .84), mull(s * .41, .62, -.24, .90, .62, .30, c, -.14)); for (const z of [-.3, .32]) L.push(pieza(cylinder(.022, .03, .12, 8), '#3a2416', MATE, [s * .86, -.04, z])); }
  L.push(pieza(grid(8, 10, (u, v) => { const x = -.93 + (u - .5) * .42, a = v * Math.PI * 1.15 - .25; return [x + Math.sin(v * 9) * .01 - Math.cos(a) * .145, .50 + Math.sin(a) * .145 - Math.max(0, v - .85) * .3, .02 + (u - .5) * .30 + Math.cos(u * 14) * .01]; }), '#d9c9a0')); return merge(L);
}
export function pizza() { const L = [pieza(box(.34, .035, .34), '#c9a873'), pieza(box(.34, .34, .02), '#d8bb88', MATE, [0, .165, .175], [.25, 0, 0]), pieza(cylinder(.148, .148, .014, 28), '#e0a03a', GOMA, [0, .024, 0]), pieza(torus(.148, .012, 28, 8), '#b06a26', MATE, [0, .027, 0])]; for (let i = 0; i < 7; i++) { const a = i * 2.4, r = .03 + .012 * i; L.push(pieza(cylinder(.022, .022, .006, 12), '#a3160f', GOMA, [Math.cos(a) * r * 1.1, .033, Math.sin(a) * r * 1.1])); } return merge(L); }
export const PATO = { cuerpo: 1.5, cabeza: [0, 1.78, .72], rc: .92 };
export function pato() {                                        // 3,9 m de pato hinchable; origen en el centro del cuerpo, mira a +Z
  const am = '#ffc60a', L = [];
  const cuerpo = grid(44, 24, (u, v) => { const a = u * TAU, b = v * Math.PI, x = Math.sin(b) * Math.sin(a), y = Math.cos(b), z = Math.sin(b) * Math.cos(a), cola = smooth(.25, 1, -z) * smooth(-.6, .5, y + .3); return [x * 1.52 * (1 - .28 * cola), y * (1.28 + .10 * Math.max(0, z)) + cola * cola * .95 - .1, z * 1.72 - cola * .35]; }, { flip: true, closeU: true });
  L.push(pieza(cuerpo, am, GOMA), pieza(sphere(PATO.rc, 36, 20), am, GOMA, PATO.cabeza), pieza(torus(.74, .10, 36, 8), '#f0b400', GOMA, [0, 1.10, .60], [.12, 0, 0]));
  for (const s of [-1, 1]) { L.push(pieza(sphere(1, 24, 14), '#ffd23a', GOMA, [s * 1.40, .02, -.22], [.35, s * -.12, s * -.18], [.24, .62, .98]), bola(.17, '#ffffff', [s * .42, 2.10, 1.43], GOMA, [1, 1.15, .6]), bola(.10, '#0b0b0e', [s * .44, 2.09, 1.53], GOMA, [1, 1.2, .6])); }
  const pico = (y, k, r) => pieza(sphere(.5, 26, 14), '#ff6a13', GOMA, [0, y, 1.66], [r, 0, 0], [.98 * k, .26, .86 * k]); L.push(pico(1.72, 1, -.16), pico(1.56, .84, .10));
  L.push(pieza(cylinder(.09, .07, .10, 14), '#fff1b0', GOMA, [.55, -.85, -1.22], [2.2, 0, 0])); return merge(L);
}
export function cortacesped() {                                 // tractorcito; origen en el suelo, mira a +Z; asiento a .62
  const rojo = '#c8161d', neg = '#15171b', L = [], rueda = (r, w, x, z) => { L.push(pieza(cylinder(r, r, w, 26), neg, MATE, [x, r, z], [0, 0, Math.PI / 2]), pieza(cylinder(r * .56, r * .56, w * 1.06, 20), '#e8e3d2', GOMA, [x, r, z], [0, 0, Math.PI / 2]), pieza(torus(r * .88, r * .13, 26, 8), '#0e0f12', MATE, [x, r, z], [0, 0, Math.PI / 2])); };
  for (const s of [-1, 1]) { rueda(.26, .20, s * .42, -.42); rueda(.18, .14, s * .36, .72); L.push(pieza(box(.20, .05, .62), rojo, GOMA, [s * .40, .55, -.42], [0, 0, s * -.10]), pieza(cylinder(.055, .05, .03, 16), '#fff6d8', LUZ, [s * .15, .58, 1.055], [Math.PI / 2, 0, 0])); }
  const perfil = [[-.30, .30], [-.30, .66], [.02, .78], [.62, .72], [.80, .60], [.82, .30]].map(([z, y]) => [z, y]); L.push(pieza(smoothNormals(extrude(perfil, .46), 30), rojo, GOMA, [0, 0, .24], [0, -Math.PI / 2, 0]));
  L.push(pieza(box(.72, .10, 1.25), '#23262c', METAL, [0, .30, .05]), pieza(box(1.02, .12, .60), rojo, GOMA, [0, .19, .16]), pieza(box(.44, .10, .40), neg, GOMA, [0, .60, -.42]), pieza(box(.42, .36, .09), neg, GOMA, [0, .82, -.62], [-.14, 0, 0]));
  L.push(barra([0, .70, .28], [0, .97, .10], .017, neg), pieza(torus(.165, .017, 28, 8), neg, GOMA, [0, .985, .09], [.62, 0, 0]), barra([.27, .60, .62], [.27, .98, .62], .02, '#9a9ea6'), pieza(box(.30, .16, .02), '#2b2e33', METAL, [0, .50, 1.05]));
  L.push(pieza(box(.70, .56, .52), '#1f5f2c', MATE, [0, .62, -1.02]), pieza(box(.60, .05, .42), '#6fae3a', MATE, [0, .90, -1.02])); return merge(L);
}
/** Oca: cuerpo, cuello curvado hacia delante y pico abierto. color.a normal; uv.x = 1 en las alas y uv.y = 1 en las patas (las mueve el shader). */
export function oca() {
  const bl = '#eeeae2', na = '#ff8a1e', L = [], zona = (g, u, v) => ({ ...g, uv: new Float32Array(g.position.length / 3 * 2).map((_, i) => (i % 2 ? v : u)) });
  L.push(zona(pieza(grid(26, 16, (u, v) => { const a = u * TAU, b = v * Math.PI, z = Math.cos(b), k = Math.sin(b) ** .8; return [Math.sin(a) * k * .155, .40 + Math.cos(a) * k * .15 + Math.max(0, -z) ** 2 * .10, z * .33]; }, { closeU: true }), bl), 0, 0));
  const cu = [[0, .44, .24], [0, .53, .36], [0, .58, .50], [0, .575, .64], [0, .57, .76]]; L.push(zona(pieza(tube(cu, .042, 10), bl), 0, 0), zona(bola(.06, bl, [0, .575, .80], MATE, [.85, .9, 1.2], 14), 0, 0));
  L.push(zona(pieza(cylinder(.032, .012, .10, 10), na, GOMA, [0, .592, .90], [Math.PI / 2 - .22, 0, 0]), 0, 0), zona(pieza(cylinder(.028, .010, .09, 10), na, GOMA, [0, .548, .885], [Math.PI / 2 + .32, 0, 0]), 0, 0), zona(bola(.03, na, [0, .628, .855], GOMA, 1, 10), 0, 0));
  for (const s of [-1, 1]) {
    L.push(zona(bola(.011, '#0b0b0b', [s * .046, .60, .83], GOMA, 1, 8), 0, 0)); const ala = (y) => (u, v) => { const c = (1 - .62 * u * u) * (1 + .07 * Math.sin(u * 28) * v); return [s * (.10 + u * .52), y - u * .02 + .02 * Math.sin(v * Math.PI), .16 - .06 * u - v * .40 * c - u * u * .10]; };
    L.push(zona(pieza(grid(16, 6, ala(.50), { flip: s > 0 }), '#f7f4ee'), s, 0), zona(pieza(grid(16, 6, ala(.488), { flip: s < 0 }), '#ded9ce'), s, 0));
    L.push(zona(pieza(tube([[s * .07, .30, -.02], [s * .075, .02, .0]], .013, 6), na, GOMA), 0, s), zona(pieza(box(.085, .012, .12), na, GOMA, [s * .075, .008, .04]), 0, s));
  }
  return merge(L);
}
export function parapente() {                                   // vela, cordinos y silla; origen en la cadera del piloto, mira a +Z
  const L = [], C = ['#ff4b2b', '#ffd23a', '#14a7e0'], arco = (u, y0 = 5.6) => { const a = (u - .5) * 1.9; return [Math.sin(a) * 4.4, y0 + Math.cos(a) * 1.9 - 1.9]; };
  for (let c = 0; c < 18; c++) { const f = (lo) => (u, v) => { const q = (c + u) / 18, [x, y] = arco(q), h = 2.05 * Math.sqrt(Math.max(.03, 1 - (2 * q - 1) ** 2 * .96)), al = lo ? 0 : .30 * Math.sqrt(v) * (1 - v) * 2.4, pan = .06 * Math.sin(u * Math.PI); return [x, y + al + (lo ? -pan : pan), (.5 - v) * h + .2]; };
    const col = C[(c / 3 | 0) % 3]; L.push(pieza(grid(3, 8, f(0), { flip: false }), col, MATE), pieza(grid(3, 8, f(1), { flip: true }), col, MATE)); }
  for (let c = 0; c <= 18; c += 2) { const [x, y] = arco(c / 18); for (const z of [.55, -.35]) L.push(pieza(tube([[Math.sign(x || 1) * .20, .62, 0], [x, y, z]], .009, 3), '#e8e8ee')); }
  L.push(pieza(sphere(.30, 18, 12), '#1b1e26', MATE, [0, -.04, -.10], [.3, 0, 0], [.85, .75, 1.0])); return merge(L);
}
export function croqueta() {                                    // la mascota: una croqueta con cara, brazos y piernas del que va dentro; en postura de reposo
  const r = .42, y0 = .72, y1 = 2.16, rug = (a, y) => 1 + .022 * Math.sin(a * 9 + y * 13) * Math.sin(y * 21 - a * 5) + .014 * Math.sin(a * 23 + y * 37), L = [];
  L.push(pieza(grid(56, 40, (u, v) => { const a = u * TAU, y = lerp(y0, y1, v), k = Math.min(1, (y - y0) / (r * .82), (y1 - y) / (r * .82)), R = r * Math.max(.003, Math.sqrt(Math.max(0, 1 - (1 - k) ** 2))) * rug(a, y); return [Math.sin(a) * R, y, Math.cos(a) * R]; }, { closeU: true }), '#b5651a', MATE));
  for (const s of [-1, 1]) L.push(bola(.092, '#ffffff', [s * .125, 1.78, r * .93], GOMA, [1, 1.25, .5]), bola(.048, '#0c0d12', [s * .115, 1.77, r * 1.04], GOMA, [1, 1.3, .5]), bola(.055, '#e2542e', [s * .235, 1.62, r * .82], MATE, [1, .7, .4]));
  L.push(pieza(tube(Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - .5) * 1.0; return [Math.sin(a) * .30, 1.565 + a * a * .24, Math.cos(a) * r * 1.03]; }), .015, 6), '#2a0d05', GOMA)); return merge(L);
}
export function oso() {                                         // cabeza de oso de disfraz, sobre la cabeza en postura de reposo, y cartel al pecho
  const pa = '#4a2a16', L = [bola(.215, pa, [0, 1.735, .03], MATE, [1, .98, .96], 26), bola(.105, '#a77a4d', [0, 1.675, .215], MATE, [1.1, .82, .8], 18), bola(.034, '#0c0908', [0, 1.722, .295], GOMA, [1.2, .85, .8], 12)];
  for (const s of [-1, 1]) L.push(bola(.075, pa, [s * .16, 1.915, .02], MATE, [1, 1, .5], 14), bola(.045, '#a77a4d', [s * .16, 1.915, .045], MATE, [1, 1, .5], 12), bola(.022, '#0b0b0d', [s * .078, 1.775, .222], GOMA, 1, 10));
  return merge(L);
}
export function gorroWally() { const r = '#d3122a'; return merge([pieza(lathe([[.104, 1.735], [.109, 1.755], [.108, 1.775]], 24), r), pieza(lathe([[.107, 1.775], [.100, 1.81], [.072, 1.85], [.03, 1.868], [.002, 1.872]], 24), '#f4f1ea'), bola(.032, r, [0, 1.895, 0], MATE, 1, 12), ...[-1, 1].map((s) => pieza(torus(.026, .0035, 18, 6), '#15120f', GOMA, [s * .034, 1.684, .128], [Math.PI / 2, 0, 0]))]); }
export const sombreroPaja = () => pieza(lathe([[.20, 1.712], [.215, 1.718], [.120, 1.732], [.112, 1.75], [.104, 1.825], [.074, 1.852], [.002, 1.858]], 28), '#d8b565');
export const tarjeta = (c = '#e0101c') => pieza(box(.075, .105, .003), c, MATE);
export function movil() { return merge([pieza(box(.075, .152, .008), '#111318', GOMA), pieza(box(.069, .143, .001), '#cfe2ff', LUZ, [0, 0, -.0048])]); }
/** Paso de peatones, estela segada y briznas: planos y papelillos que el gag mueve con uniforms */
export function briznas(n = 900) {                              // n briznas de césped: esquina en position, semillas en uv
  const p = [], u = [], N = [], I = [], sem = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < n; i++) { const l = .012 + .02 * sem(i, 3), w = .0025 + .002 * sem(i, 4), b = i * 4; for (const [x, y] of [[-w, -l], [w, -l], [w, l], [-w, l]]) { p.push(x, y, 0); N.push(0, .7, .7); u.push(sem(i, 1), sem(i, 2)); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  return { position: new Float32Array(p), normal: new Float32Array(N), uv: new Float32Array(u), index: new Uint32Array(I) };
}
