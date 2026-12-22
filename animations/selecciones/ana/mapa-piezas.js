// Piezas pequeñas del mapa de Aragón: chincheta con la señera, galera y pez. uv2.x = tipo de material (ver mapa.js), uv2.y = dato para el movimiento.
import { curve, trs, m4, clamp } from '../engine/math.js';
import { box, lathe, cylinder, sphere, grid, merge, transform, paint, tube } from '../engine/shapes.js';

const ORO = [.98, .68, .28], tipo = (g, k, c = [1, 1, 1], fn = null) => { const n = g.position.length / 3; g = paint(g, c); if (!g.uv) g.uv = new Float32Array(n * 2); g.uv2 = new Float32Array(n * 2); for (let i = 0; i < n; i++) { g.uv2[i * 2] = k; if (fn) g.uv2[i * 2 + 1] = fn(i, g); } return g; };
const pon = (g, p = [0, 0, 0], r = [0, 0, 0], s = 1) => transform(g, trs(m4(), p, r, s));
const uvs = (g, fn) => { for (let i = 0; i < g.uv.length / 2; i++) { const [a, b] = fn(g.uv[i * 2], g.uv[i * 2 + 1], g.position[i * 3], g.position[i * 3 + 1], g.position[i * 3 + 2]); g.uv[i * 2] = a; g.uv[i * 2 + 1] = b; } return g; };
const palo = (a, b, r0, r1, s = 8) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), g = cylinder(r0, r1, l, s), y = d.map((v) => v / l), x = Math.abs(y[1]) > .99 ? [1, 0, 0] : [y[2], 0, -y[0]].map((v, _, q) => v / Math.hypot(q[0], q[2])), z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  return transform(g, new Float32Array([...x, 0, ...y, 0, ...z, 0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1])); };

export function geoPin() {
  const pie = lathe([[0, -.02], [.052, -.02], [.052, .006], [.044, .012], [.030, .014], [.026, .022], [.014, .030], [.011, .05], [.0075, .06], [.0075, .70], [.013, .705], [.014, .712], [.008, .72], [.010, .728], [.020, .742], [.022, .757], [.016, .772], [.006, .782], [.004, .800], [.0, .806]], 20);
  const tela = uvs(grid(34, 14, (u, v) => [.008 + u * .40, .675 - v * .265, 0]), (u, v) => [u, v]);
  return merge([tipo(pie, 1, ORO), tipo(tela, 2, [1, 1, 1], (i, g) => g.uv[i * 2]), tipo(pon(cylinder(.004, .004, .30, 6), [.012, .545, 0]), 1, ORO)]);
}

export function geoGalera() {
  const L = [], MAD = [.30, .155, .075], OSC = [.14, .065, .03], ancho = (u) => .072 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - .94), 2.7) * 1.02), .8), borda = (u) => .056 + .075 * Math.pow(1 - u, 5) + .030 * Math.pow(u, 6), quilla = (u) => -.03 + .07 * Math.pow(Math.abs(u * 2 - 1), 8);
  L.push(tipo(grid(48, 14, (u, v) => { const a = (v - .5) * Math.PI, w = ancho(u), k = Math.pow(Math.abs(Math.cos(a)), .7); return [-.5 + u * .95, borda(u) + (quilla(u) - borda(u)) * k, w * Math.sign(a) * Math.pow(Math.abs(Math.sin(a)), .8)]; }), 0, MAD));
  L.push(tipo(grid(40, 2, (u, v) => [-.49 + u * .92, borda(u) - .010, (v - .5) * 2 * ancho(u) * .97], { flip: true }), 0, [.42, .25, .13]));
  for (const s of [-1, 1]) {
    L.push(tipo(tube(Array.from({ length: 25 }, (_, i) => { const u = .01 + i / 24 * .97; return [-.5 + u * .95, borda(u) + .003, s * ancho(u)]; }), .005, 6), 1, ORO));        // regala dorada
    L.push(tipo(pon(box(.62, .010, .012), [-.02, .070, s * .082]), 0, OSC));                                                                                       // postiza de los remos
    for (let i = 0; i < 15; i++) { const x = -.30 + i * .0417, g = tipo(palo([x, .075, s * .075], [x - .012, .006, s * .205], .0024, .0020, 5), 0, [.52, .34, .19], () => 1), p = tipo(pon(box(.014, .003, .040), [x - .014, .001, s * .215], [s * -.45, 0, 0]), 0, [.55, .10, .06], () => 1); L.push(g, p); }
    for (let i = 0; i < 8; i++) L.push(tipo(pon(cylinder(.018, .018, .005, 14), [-.27 + i * .072, .083, s * .090], [Math.PI / 2, 0, 0]), i % 2 ? 1 : 0, i % 2 ? ORO : [.50, .015, .02]));   // paveses
  }
  L.push(tipo(palo([.40, .070, 0], [.60, .052, 0], .013, .002, 8), 1, ORO));                                                                                     // espolón
  L.push(tipo(tube(Array.from({ length: 14 }, (_, i) => { const a = i / 13 * 2.3; return [-.49 - .055 * Math.sin(a), .115 + .10 * (1 - Math.cos(a)) * .75, 0]; }), .007, 7), 1, ORO));
  L.push(tipo(uvs(grid(24, 8, (u, v) => { const a = (u - .5) * Math.PI; return [-.455 + v * .15, .125 + .062 * Math.cos(a) + .01 * Math.sin(v * 3.1), .062 * Math.sin(a)]; }), (u, v) => [v, u]), 2));            // carroza de popa con barras
  L.push(tipo(palo([.07, .04, 0], [.10, .60, 0], .0095, .0055, 10), 0, MAD), tipo(pon(sphere(.013, 12, 8), [.10, .608, 0]), 1, ORO));
  const y0 = [.40, .235, .012], y1 = [-.27, .775, .012]; L.push(tipo(palo(y0, y1, .0065, .0045, 8), 0, MAD));
  // vela latina hinchada, con las barras verticales
  L.push(tipo(uvs(grid(30, 18, (u, v) => { const a = [y0[0] + (y1[0] - y0[0]) * u, y0[1] + (y1[1] - y0[1]) * u], c = [-.25, .165], b = [y0[0] + (c[0] - y0[0]) * Math.pow(u, .9), y0[1] + (c[1] - y0[1]) * Math.pow(u, .9)], w = Math.sin(Math.PI * clamp(v)) * Math.sin(Math.PI * Math.pow(u, .7)); return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v, .014 + .105 * w + .012 * Math.sin(v * 5)]; }), (u, v, x) => [v, clamp((x + .275) / .675)]), 2));
  L.push(tipo(uvs(grid(16, 5, (u, v) => [.098 - u * .17, .60 - (v - .5) * .055 * (1 - u * .7) + .010 * Math.sin(u * 8), .014 * Math.sin(u * 9)]), (u, v) => [u, v]), 2));                                                    // gallardete
  for (const [x, z] of [[-.24, -.07], [-.24, .07], [.30, .055], [.30, -.055]]) L.push(tipo(palo([.10, .585, 0], [x, .075, z], .0014, .0014, 4), 0, [.30, .22, .14]));
  return merge(L);
}

export function geoPez() {
  const ht = curve(0, .012, .03, .046, .10, .094, .20, .132, .38, .152, .6, .118, .85, .050, 1, .030), hb = curve(0, .016, .04, .040, .12, .078, .24, .112, .40, .128, .6, .104, .85, .044, 1, .030), an = curve(0, .010, .08, .036, .28, .066, .5, .062, .8, .028, 1, .010), X = (v) => .5 - v * .87;
  const L = [], N = 44, cu = grid(N, 60, (u, v) => { const a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = Math.pow(v, 1.12); return [X(p), c * (c > 0 ? ht(p) : hb(p)), Math.sign(s) * Math.pow(Math.abs(s), .85) * an(p)]; }, { closeU: true, flip: true });
  L.push(tipo(cu, 0, [1, 1, 1], (i, g) => Math.cos(g.uv[i * 2] * Math.PI * 2)));
  const al = (fn, a, b) => { const g = grid(a, b, fn); L.push(tipo(g, 1, [1, 1, 1], (i, q) => q.uv[i * 2])); };
  const y0 = (x) => ht((.5 - x) / .87), y1 = (x) => hb((.5 - x) / .87);
  al((u, v) => { const x = .24 - u * .52; return [x - v * .05, y0(x) - .006 + v * (.080 * Math.pow(Math.sin(Math.PI * Math.pow(u, .55)), .7) * (.80 + .2 * Math.abs(Math.sin(u * 36))) + .004), 0]; }, 72, 6);
  al((u, v) => { const x = -.03 - u * .26; return [x - v * .045, -y1(x) + .006 - v * (.062 * Math.pow(Math.sin(Math.PI * Math.pow(u, .5)), .7) + .003), 0]; }, 30, 5);
  al((u, v) => { const k = u * 2 - 1, b = Math.pow(Math.abs(k), 1.5); return [-.350 - v * (.075 + .150 * b), k * (.030 + v * (.150 + .02 * v)), .004 * Math.sin(k * 9) * v]; }, 40, 10);
  for (const s of [-1, 1]) { al((u, v) => { const k = u - .5; return [.215 - v * (.150 - .16 * k * k), -.040 - k * (.018 + v * .085) - v * .035, s * (.058 + v * .055)]; }, 14, 8); al((u, v) => [.13 - v * .085 - u * .03, -.112 - v * .06 + u * .012, s * (.018 + v * .035)], 8, 6); }
  for (const s of [-1, 1]) { const o = pon(sphere(.0270, 20, 14), [.392, .034, s * .0370], [0, 0, 0], [1, 1, .55]); uvs(o, (u, v, x, y) => [(x - .392) / .054 + .5, (y - .034) / .054 + .5]); L.push(tipo(o, 2)); }
  return merge(L);
}
