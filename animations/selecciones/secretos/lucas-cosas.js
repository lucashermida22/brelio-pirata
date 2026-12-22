// Atrezo de la escena «lucas»: consola, casco, careta, el túnel del acelerador con su vaca, el silueta de cartón y los carteles.
import { box, card, cylinder, grid, lathe, merge, sphere, torus, transform, tube } from '../engine/shapes.js';
import { trs, m4 } from '../engine/math.js';
import { pieza, MATE, GOMA, METAL, LUZ } from '../world/gags-cosas.js';

const FUENTE = '"Plus Jakarta Sans", Inter, "Arial Black", Arial, sans-serif', EMOJI = '"Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif';
const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; f(g, w, h); return c; };
const letra = (g, t, x, y, px, col, ancho, peso = 800) => { g.font = `${peso} ${px}px ${FUENTE}`; g.fillStyle = col; g.fillText(t, x, y, ancho); };
const mueve = (g, p, r = [0, 0, 0], s = 1) => transform(g, trs(m4(), p, r, s));
export const corazon2D = (g, x, y, r) => { g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2, X = 16 * Math.sin(a) ** 3, Y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); g[i ? 'lineTo' : 'moveTo'](x + X / 17 * r, y - Y / 17 * r); } g.closePath(); g.fill(); };
// La foto se pinta tal cual, recortada al cuadrado; el óvalo o el círculo los hace el troquel. Sin foto, un emoji a lo grande
// zona: [centro x, centro y, lado] del trozo de foto que se enseña, de 0 a 1
export function cara(g, im, emoji, x, y, S, fondo = '#ffd23f', zona = null) {
  const w = im && (im.naturalWidth || im.width), h = im && (im.naturalHeight || im.height);
  if (w && zona) { const k = zona[2] * Math.min(w, h); g.imageSmoothingQuality = 'high'; g.drawImage(im, zona[0] * w - k / 2, zona[1] * h - k / 2, k, k, x, y, S, S); return; }
  if (w) { const k = Math.min(w, h); g.imageSmoothingQuality = 'high'; g.drawImage(im, (w - k) / 2, (h - k) * .35, k, k, x, y, S, S); return; }
  g.fillStyle = fondo; g.fillRect(x, y, S, S); g.font = `${Math.round(S * .62)}px ${EMOJI}`; g.fillStyle = '#222'; g.fillText(emoji, x + S / 2, y + S * .53);
}

// ---- lo que lleva Lucas: casco y careta, modelados sobre la cabeza en reposo ----
export function casco() {
  const L = [pieza(lathe([[.150, 0], [.151, .012], [.146, .03], [.136, .062], [.112, .098], [.072, .124], [.03, .134], [.001, .136]], 40), '#f3f4f2', GOMA)];
  L.push(pieza(cylinder(.176, .172, .008, 40), '#f3f4f2', GOMA, [0, .004, .022])); for (const x of [-.034, 0, .034]) L.push(pieza(tube(Array.from({ length: 15 }, (_, i) => { const a = -1.15 + i / 14 * 2.3; return [x, .138 * Math.cos(a) - x * x * 3, .146 * Math.sin(a)]; }), .008, 6), '#f3f4f2', GOMA));
  return mueve(merge(L), [0, 1.768, .012], [-.13, 0, 0], [1, 1, 1.1]);
}
export function careta() {
  const HX = .128, HY = .158, C = [0, 1.628, .178], R = .27, n = 52, m = 8, L = [];
  for (const dorso of [0, 1]) { const g = grid(n, m, (u, v) => { const a = u * Math.PI * 2, e = 2 / 2.35, x = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e * HX * v, y = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e * HY * v, b = x / R, r = R - dorso * .003; return [Math.sin(b) * r, y + C[1], C[2] - R + Math.cos(b) * r - y * y * .2]; }, { flip: !!dorso });
    const color = new Uint8Array(g.uv.length * 2).fill(dorso ? 0 : 255);      // rojo: cara impresa; verde: del centro al borde, para el filo blanco del recorte
    for (let i = 0; i < g.uv.length / 2; i++) { const a = g.uv[i * 2] * Math.PI * 2, v = g.uv[i * 2 + 1], e = 2 / 2.35, S = HY * 2.02; color[i * 4 + 1] = Math.round(v * 255); g.uv[i * 2] = .5 + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e * HX * v / S; g.uv[i * 2 + 1] = .5 - Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e * HY * v / S; }
    const z = g.normal; let s = 0; for (let i = 2; i < z.length; i += 3) s += z[i]; if (dorso ? s > 0 : s < 0) { for (let i = 0; i < z.length; i++) z[i] *= -1; for (let i = 0; i < g.index.length; i += 3) { const t = g.index[i + 1]; g.index[i + 1] = g.index[i + 2]; g.index[i + 2] = t; } }
    L.push({ ...g, color }); }
  return merge(L);
}
// pega una pieza rígida a un hueso para que la mueva el mismo esqueleto
export function alHueso(g, P, hueso) { const n = g.position.length / 3, h = P.skel.index[hueso]; g.joints = new Uint8Array(n * 4); g.weights = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { g.joints[i * 4] = h; g.weights[i * 4] = 255; } return g; }

// ---- la consola: Lucas detrás (origen a sus pies, mirando a +Z) y el botón rojo a su derecha ----
export const BOTON = [-.17, 1.02, .50];
export function consola() {
  const L = [pieza(box(1.9, .96, .46), '#20262f', MATE, [0, .49, .64]), pieza(box(2.0, .05, .62), '#39424f', METAL, [0, .985, .61]), pieza(box(1.96, .07, .5), '#0c0f14', MATE, [0, .035, .64])];
  L.push(pieza(box(.27, .022, .24), '#f2c40c', MATE, [BOTON[0], 1.02, BOTON[2]]), pieza(cylinder(.088, .088, .03, 32), '#15171b', METAL, [BOTON[0], 1.03, BOTON[2]]));
  for (let i = 0; i < 9; i++) L.push(pieza(box(.028, .016, .028), ['#25d366', '#ffb300', '#2aa7ff'][i % 3], LUZ, [.08 + (i % 5) * .055, 1.016, .43 + Math.floor(i / 5) * .06]));
  for (const x of [.10, .19, .28]) L.push(pieza(box(.012, .004, .16), '#050608', MATE, [x, 1.012, .64]), pieza(box(.034, .03, .02), '#d7dbe2', GOMA, [x, 1.026, .6 + x * .25]));
  for (const x of [-.86, .86]) L.push(pieza(cylinder(.055, .062, .05, 20), '#15171b', MATE, [x, 1.035, .74]));                                  // pie de los rotativos
  // jarrón de Delft con tulipanes: es de Ámsterdam, no podía faltar
  L.push(pieza(lathe([[.04, 0], [.062, .05], [.055, .11], [.03, .145], [.038, .165]], 24), '#dfe8f7', GOMA, [.62, 1.01, .62]), pieza(torus(.061, .006, 28, 6), '#1f4fa8', GOMA, [.62, 1.062, .62]), pieza(torus(.05, .005, 28, 6), '#1f4fa8', GOMA, [.62, 1.125, .62]));
  [['#e2231a', -.05, .36, .02], ['#ff8a00', .05, .40, -.01], ['#e2231a', .015, .33, .06], ['#f5c400', -.02, .43, -.04], ['#ff4f8b', .085, .31, .03]].forEach(([c, x, y, z]) => { L.push(pieza(tube([[.62, 1.15, .62], [.62 + x * .5, 1.15 + y * .5, .62 + z * .5], [.62 + x, 1.0 + y, .62 + z]], .0045, 5), '#3f7d2c'), pieza(sphere(.026, 14, 10), c, GOMA, [.62 + x, 1.02 + y, .62 + z], [0, 0, 0], [1, 1.45, 1])); });
  return merge(L);
}
export const boton = () => merge([pieza(cylinder(.062, .062, .05, 32), '#d40a12', GOMA, [0, -.012, 0]), pieza(sphere(.066, 32, 12), '#e30d16', GOMA, [0, .012, 0], [0, 0, 0], [1, .38, 1])]);
export const frontal = () => lienzo(1536, 768, (g, w, h) => {
  const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#0d2f7a'); f.addColorStop(1, '#071a45'); g.fillStyle = f; g.fillRect(0, 0, w, h); g.fillStyle = '#f2c40c'; g.fillRect(0, h - 74, w, 74); g.fillStyle = '#111'; for (let x = -80; x < w; x += 110) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 55, h); g.lineTo(x + 129, h - 74); g.lineTo(x + 74, h - 74); g.fill(); }
  g.lineWidth = 13; for (const [x, y, r, c] of [[210, 250, 116, '#5fb0ff'], [276, 286, 92, '#ff5fa2']]) { g.strokeStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); } g.fillStyle = '#ff3f7f'; corazon2D(g, 246, 268, 42);
  g.textAlign = 'left'; letra(g, 'LERELIO', 440, 148, 128, '#ffffff', 1000); letra(g, 'ACELERADOR DE BALONES', 444, 252, 64, '#8fd0ff', 1000); letra(g, 'HECHO EN GALICIA · AFINADO EN ÁMSTERDAM', 446, 324, 34, '#d5e6ff', 1000, 600);
  g.fillStyle = '#e30d16'; g.beginPath(); g.roundRect(440, 384, 700, 118, 18); g.fill(); g.textAlign = 'center'; letra(g, 'PULSAR SOLO POR AMOR', 790, 446, 54, '#fff', 650);
  g.save(); g.translate(1310, 540); g.rotate(.07); g.fillStyle = '#ffe66b'; g.fillRect(-125, -112, 250, 224); letra(g, 'NO TOCAR', 0, -58, 42, '#222', 220); letra(g, '(va por ti,', 0, 0, 32, '#222', 220, 600); letra(g, 'Lucas)', 0, 46, 32, '#222', 220, 600); g.restore();
  g.textAlign = 'left'; letra(g, 'Último accidente: hace 0 días', 60, 560, 40, '#ffd98a', 700, 600); letra(g, 'Motivo: Paul', 60, 618, 40, '#ffd98a', 700, 600); });

// ---- silueta de cartón de Paul, a tamaño real ----
export const SILUETA = [.86, 1.86];
export const silueta = (foto, emoji = '😎', zona = null) => lienzo(592, 1280, (g, w, h) => {
  g.clearRect(0, 0, w, h); const cx = w / 2, cuerpo = (d, col) => { g.fillStyle = g.strokeStyle = col; g.lineJoin = g.lineCap = 'round'; g.lineWidth = d;
    const p = (P) => { g.beginPath(); P.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](cx + q[0], q[1])); g.closePath(); g.fill(); if (d) g.stroke(); };
    p([[-150, 360], [-60, 330], [60, 330], [150, 360], [240, 560], [176, 596], [136, 510], [128, 770], [-128, 770], [-136, 510], [-176, 596], [-240, 560]]); p([[-128, 760], [128, 760], [140, 950], [22, 950], [0, 860], [-22, 950], [-140, 950]]); p([[-122, 950], [-34, 950], [-44, 1232], [-108, 1232]]); p([[122, 950], [34, 950], [44, 1232], [108, 1232]]); g.beginPath(); g.ellipse(cx, 178, 142, 170, 0, 0, 7); g.fill(); if (d) g.stroke(); };
  cuerpo(34, '#ffffff'); g.save(); const p = (P, c) => { g.fillStyle = c; g.beginPath(); P.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](cx + q[0], q[1])); g.closePath(); g.fill(); };
  p([[-48, 320], [48, 320], [56, 380], [-56, 380]], '#c98d66'); p([[-240, 560], [-176, 596], [-162, 566], [-222, 524]], '#c98d66'); p([[240, 560], [176, 596], [162, 566], [222, 524]], '#c98d66');
  p([[-150, 360], [-60, 338], [0, 372], [60, 338], [150, 360], [224, 526], [162, 566], [136, 510], [128, 770], [-128, 770], [-136, 510], [-162, 566], [-224, 526]], '#e8306d'); p([[-150, 360], [-122, 352], [-190, 548], [-224, 526]], '#ffffff'); p([[150, 360], [122, 352], [190, 548], [224, 526]], '#ffffff');
  p([[-128, 768], [128, 768], [140, 950], [22, 950], [0, 860], [-22, 950], [-140, 950]], '#1b2440'); for (const s of [-1, 1]) { p([[s * 122, 950], [s * 34, 950], [s * 38, 1010], [s * 118, 1010]], '#c98d66'); p([[s * 118, 1010], [s * 38, 1010], [s * 46, 1190], [s * 106, 1190]], '#ffffff'); p([[s * 108, 1186], [s * 40, 1186], [s * 40, 1232], [s * 124, 1232]], '#15171c'); }
  letra(g, 'PAUL', cx, 468, 84, '#fff', 210); letra(g, '♥', cx, 610, 170, '#fff', 210); g.beginPath(); g.ellipse(cx, 178, 134, 162, 0, 0, 7); g.clip(); cara(g, foto, emoji, cx - 164, 14, 328, '#ffc6da', zona); g.restore(); });

// ---- el túnel: un arco de radio R a cota Y0; distancia por el arco, lado y altura sobre el suelo ----
export const R = 150, Y0 = -80, LARGO = 215;
export const enTunel = (d, lado, alto, o = [0, 0, 0]) => { const a = d / R; o[0] = (R + lado) * Math.sin(a); o[1] = Y0 + alto; o[2] = (R + lado) * Math.cos(a); return o; };
const curva = (g, d0 = 0) => { const P = new Float32Array(g.position.length), N = new Float32Array(g.normal.length); for (let i = 0; i < P.length; i += 3) { const a = (g.position[i + 2] + d0) / R, r = R + g.position[i], s = Math.sin(a), c = Math.cos(a), x = g.normal[i], z = g.normal[i + 2]; P[i] = r * s; P[i + 1] = g.position[i + 1] + Y0; P[i + 2] = r * c; N[i] = x * s + z * c; N[i + 1] = g.normal[i + 1]; N[i + 2] = x * c - z * s; } return { ...g, position: P, normal: N }; };      // x = lado, y = alto, z = avance
const largo = (perfil, cierra = false) => { const n = perfil.length - 1, nz = 150; return curva(grid(nz, n, (u, v) => { const p = perfil[Math.round(v * n)]; return [p[0], p[1], u * LARGO]; }, { flip: cierra })); };
const aro = (cx, cy, r, n = 28, a0 = 0, a1 = Math.PI * 2) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.sin(a) * r, cy + Math.cos(a) * r]; });
const orienta = (g, cx, cy, fuera) => { let s = 0; for (let i = 0; i < g.position.length; i += 3) { const x = g.position[i], y = g.position[i + 1] - Y0, z = g.position[i + 2], l = Math.hypot(x, z), q = l - R - cx, w = y - cy; s += (g.normal[i] * x / l + g.normal[i + 2] * z / l) * q + g.normal[i + 1] * w; } if ((s > 0) !== fuera) { for (let i = 0; i < g.normal.length; i++) g.normal[i] *= -1; for (let i = 0; i < g.index.length; i += 3) { const t = g.index[i + 1]; g.index[i + 1] = g.index[i + 2]; g.index[i + 2] = t; } } return g; };
export const pared = () => orienta(largo(aro(0, 1.3, 1.95, 36)), 0, 1.3, false);
export const iman = () => orienta(largo(aro(.95, .98, .46, 32)), .95, .98, true);
export const suelo = () => curva(grid(120, 2, (u, v) => [(v - .5) * 3.4, .02, u * LARGO], { flip: true }));
export function trastos() {      // lámparas, bandejas de cables, soportes y juntas de los imanes
  const L = [], pon = (g, d) => L.push(curva(g, d)); for (let d = 3.5; d < LARGO; d += 7) { pon(pieza(box(.13, .05, 1.5), '#f6fbff', LUZ, [-.55, 3.02, 0]), d); pon(pieza(box(.2, .06, 1.6), '#8b929c', METAL, [-.55, 3.07, 0]), d); }
  for (let d = 1; d < LARGO; d += 7.5) { pon(pieza(cylinder(.52, .52, .34, 28), '#c9ced6', METAL, [.95, .98, 0], [Math.PI / 2, 0, 0]), d); for (const k of [-2.4, 2.4]) pon(pieza(box(.5, .54, .3), '#d8452b', MATE, [.95, .27, k]), d + 3.7); }
  for (const [y, c] of [[2.05, '#e8a200'], [2.25, '#1d8f4e'], [2.45, '#c62828']]) for (let d = 0; d < LARGO; d += 5) pon(pieza(tube([[-1.62 + (y - 2) * .4, y, 0], [-1.62 + (y - 2) * .4, y - .05, 2.5], [-1.62 + (y - 2) * .4, y, 5]], .035, 6), c, MATE), d);
  return merge(L);
}
export function vaca() {        // rubia gallega con casco y chaleco: mira a +Z, pezuñas en el suelo; la cabeza va aparte
  const c = '#b06a2c', o = '#8a4f1e', k = '#e9c9a0', b = (r, p, s, col = c, m = MATE, rot = [0, 0, 0]) => pieza(sphere(r, 26, 18), col, m, p, rot, s), L = [b(.5, [0, 1.0, -.25], [.74, .84, 1.42]), b(.4, [0, 1.06, .36], [.86, 1.05, .8]), b(.4, [0, 1.05, -.82], [.88, .98, .7]), b(.27, [0, 1.24, .7], [.72, 1, 1.15], c, MATE, [.55, 0, 0]), b(.17, [0, .62, -.66], [1, .7, 1.1], '#e7a58c')];
  for (const [x, z] of [[-.2, .42], [.2, .42], [-.21, -.84], [.21, -.84]]) L.push(pieza(cylinder(.062, .088, .5, 14), c, MATE, [x, .62, z]), pieza(cylinder(.05, .058, .36, 14), k, MATE, [x, .25, z]), pieza(cylinder(.075, .058, .1, 14), '#2a1c12', GOMA, [x, .05, z]));
  L.push(pieza(tube([[0, 1.3, -1.12], [.04, 1.1, -1.24], [.02, .72, -1.22]], .022, 7), c), b(.06, [.02, .64, -1.22], [.8, 1.7, .8], o));
  L.push(pieza(transform(sphere(.5, 30, 20), trs(m4(), [0, 0, 0], [0, 0, 0], [.77, .87, .62])), '#c6f000', MATE, [0, 1.0, -.2]), pieza(transform(torus(.385, .03, 34, 6), trs(m4(), [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 1.13])), '#f4f6f8', METAL, [0, 1.0, -.38]), pieza(transform(torus(.385, .03, 34, 6), trs(m4(), [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 1.13])), '#f4f6f8', METAL, [0, 1.0, -.02])); return merge(L);
}
export function cabezaVaca() {  // origen en la nuca
  const c = '#b06a2c', b = (r, p, s, col = c, m = MATE, rot = [0, 0, 0]) => pieza(sphere(r, 26, 18), col, m, p, rot, s), L = [b(.19, [0, .03, .12], [.86, 1, 1.05]), b(.14, [0, -.08, .33], [.84, .92, 1.45]), b(.115, [0, -.13, .5], [1.08, .82, .78], '#e8b49a', GOMA)];
  for (const s of [-1, 1]) { L.push(b(.016, [s * .045, -.11, .585], [1.1, .8, .6], '#5a2f22'), b(.034, [s * .137, .05, .235], [.6, 1, 1], '#120b08', GOMA), b(.009, [s * .157, .066, .25], [1, 1, 1], '#ffffff', LUZ), b(.085, [s * .235, .06, .03], [1.35, .62, .35], c, MATE, [0, s * .3, s * -.25]), pieza(tube([[s * .1, .15, .06], [s * .22, .2, .07], [s * .27, .32, .1]], .024, 8), '#efe3c8', GOMA)); }
  L.push(pieza(box(.07, .055, .008), '#ffd400', MATE, [.26, .02, .06], [0, .3, 0]), mueve(casco(), [0, -1.60, .07], [.05, 0, 0], [1.02, 1, 1])); L.push(pieza(lathe([[.05, 0], [.046, .05], [.03, .085], [.001, .09]], 18), '#c79a3a', METAL, [0, -.33, .06])); return merge(L);
}
export function bici() {        // omafiets con cesta de tulipanes: mira a +Z, ruedas en el suelo
  const n = '#14161a', t = (P, r = .014, c = n) => pieza(tube(P, r, 7), c, GOMA), L = []; for (const z of [-.54, .54]) { L.push(pieza(torus(.335, .02, 44, 8), '#0c0d0f', MATE, [0, .355, z], [0, 0, Math.PI / 2]), pieza(torus(.31, .009, 44, 6), '#cfd4da', METAL, [0, .355, z], [0, 0, Math.PI / 2])); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; L.push(pieza(tube([[0, .355, z], [0, .355 + Math.cos(a) * .31, z + Math.sin(a) * .31]], .0022, 4), '#cfd4da', METAL)); } }
  L.push(t([[0, .355, -.54], [0, .33, -.08], [0, .8, -.24]]), t([[0, .355, -.54], [0, .78, -.235]]), t([[0, .33, -.08], [0, .42, .16], [0, .78, .36]], .018), t([[0, .355, .54], [0, .62, .43], [0, .98, .34]], .015), t([[0, .8, -.24], [0, .95, -.28]]), pieza(sphere(.09, 18, 10), '#5b3218', GOMA, [0, .98, -.29], [0, 0, 0], [1.1, .4, 1.5]), t([[-.3, 1.02, .1], [-.26, 1.08, .28], [0, 1.02, .34], [.26, 1.08, .28], [.3, 1.02, .1]], .012, '#cfd4da'), pieza(cylinder(.17, .13, .22, 20), '#9a6a35', MATE, [0, .88, .62]));
  for (let i = 0; i < 22; i++) { const a = i * 2.4, r = .03 + .025 * Math.sqrt(i); L.push(pieza(sphere(.027, 10, 8), ['#e2231a', '#ff8a00', '#ff4f8b', '#f5c400'][i % 4], GOMA, [Math.sin(a) * r, 1.10 + .05 * Math.sin(i * 7), .62 + Math.cos(a) * r], [0, 0, 0], [1, 1.4, 1]), pieza(cylinder(.004, .004, .16, 4), '#3f7d2c', MATE, [Math.sin(a) * r, 1.01, .62 + Math.cos(a) * r])); } return merge(L);
}
export const chapa = (w, h) => merge([pieza(box(w, h, .03), '#7d8590', METAL)]);
export const CARTELES = [
  { d: 24, lado: -.2, alto: 2.45, w: 2.3, h: .72, t: lienzo.bind(null, 1024, 320, (g, w, h) => { g.fillStyle = '#0b6b3a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28); g.textAlign = 'left'; letra(g, '↑ ÁMSTERDAM (en bici)', 50, 88, 62, '#fff', 660); letra(g, '1.030 km', 755, 88, 56, '#fff', 220); letra(g, '→ SANTIAGO (a pie)', 50, 164, 62, '#fff', 680); letra(g, '1.700 km', 755, 164, 56, '#fff', 220); letra(g, '♥ PAUL', 50, 242, 62, '#ffb3d1', 640); letra(g, '0 km', 755, 242, 56, '#ffb3d1', 220); }) },
  { d: 70, lado: -.2, alto: 2.45, w: 2.3, h: .72, t: lienzo.bind(null, 1024, 320, (g, w, h) => { g.fillStyle = '#f2c40c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = 14; g.strokeRect(16, 16, w - 32, h - 32); letra(g, 'PROHIBIDO ENAMORARSE EN EL TÚNEL', w / 2, 120, 60, '#111', 920); letra(g, '(excepto de Paul)', w / 2, 214, 62, '#c2002f', 800); }) },
  { d: 105.5, lado: -.2, alto: 2.5, w: 1.7, h: .66, t: lienzo.bind(null, 820, 320, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d40a12'; g.lineWidth = 26; g.strokeRect(13, 13, w - 26, h - 26); letra(g, 'PASO DE VACAS', w / 2, 116, 82, '#111', 700); letra(g, 'Denominación de origen: Galicia', w / 2, 214, 42, '#111', 700, 600); }) },
  { d: 160, lado: -.2, alto: 2.45, w: 2.3, h: .72, t: lienzo.bind(null, 1024, 320, (g, w, h) => { g.fillStyle = '#123f9e'; g.fillRect(0, 0, w, h); letra(g, 'SI LEE ESTO, VA USTED', w / 2, 116, 72, '#fff', 900); letra(g, 'DEMASIADO DESPACIO', w / 2, 206, 72, '#fff', 900); }) },
];

// ---- pantallas y holograma ----
export const marcador = (paso) => lienzo(1024, 576, (g, w, h) => {
  g.fillStyle = paso ? '#1a0416' : '#020b1e'; g.fillRect(0, 0, w, h);
  if (!paso) { g.lineWidth = 10; for (const [x, c] of [[330, '#38b6ff'], [694, '#ff9d2e']]) { g.strokeStyle = c; g.beginPath(); g.arc(x, 210, 88, 0, 7); g.stroke(); g.font = `96px ${EMOJI}`; g.fillStyle = '#fff'; g.fillText('⚽', x, 216); } letra(g, '+', 512, 210, 130, '#fff', 120); letra(g, '= ?', 890, 210, 110, '#fff', 200); letra(g, 'EXPERIMENTO EN CURSO', 512, 400, 74, '#fff', 940); letra(g, 'Responsable: Lucas. Y no se arrepiente', 512, 486, 40, '#8fd0ff', 940, 600); }
  else { g.fillStyle = '#ff2f74'; corazon2D(g, 512, 210, 170); letra(g, 'BOSÓN DE PAUL', 512, 440, 104, '#fff', 960); letra(g, 'Descubierto con 5 sigmas de amor', 512, 524, 40, '#ffc1d8', 940, 600); } });
export const grafica = () => lienzo(1024, 640, (g, w, h) => {        // la «gráfica del Higgs», pero de Paul
  g.clearRect(0, 0, w, h); const x0 = 110, y0 = 530, W = 860, H = 420, f = (x) => 330 * Math.exp(-x * 2.1) + 26, pico = (x) => 150 * Math.exp(-(((x - .56) / .045) ** 2)); g.strokeStyle = '#bfe6ff'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, y0 - H); g.lineTo(x0, y0); g.lineTo(x0 + W, y0); g.stroke();
  const linea = (fn, c, d) => { g.strokeStyle = c; g.lineWidth = 6; g.setLineDash(d); g.beginPath(); for (let i = 0; i <= 200; i++) { const x = i / 200; g[i ? 'lineTo' : 'moveTo'](x0 + x * W, y0 - fn(x)); } g.stroke(); g.setLineDash([]); }; linea(f, '#58b7ff', [16, 12]); linea((x) => f(x) + pico(x), '#ff4f93', []);
  for (let i = 0; i < 26; i++) { const x = (i + .5) / 26, y = f(x) + pico(x) + Math.sin(i * 12.9) * 11, X = x0 + x * W, Y = y0 - y; g.strokeStyle = g.fillStyle = '#ffffff'; g.lineWidth = 4; g.beginPath(); g.moveTo(X, Y - 20); g.lineTo(X, Y + 20); g.stroke(); g.beginPath(); g.arc(X, Y, 8, 0, 7); g.fill(); }
  letra(g, '5σ', x0 + .56 * W + 6, y0 - 318, 112, '#ff7fb0', 240); letra(g, 'Achuchones por minuto', x0 + W / 2, 584, 40, '#d6efff', 800, 600); letra(g, 'BOSÓN DE PAUL', w / 2 + 70, 62, 82, '#ffffff', 800); });
export { box, card, mueve };
