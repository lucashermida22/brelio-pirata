// Cámaras del especial de Ana: una función por plano, pura, en función del segundo u desde que se teclea «ana».
// El reloj está en tiempos.json (lo leen también el sonido y los rótulos). Aquí no se mueve nada de la escena: rey(...) dice dónde va el caballo y ana.js lo coloca antes de pedir la cámara.
import { clamp, lerp, smooth, easeInOut, curve, wobble } from '../engine/math.js';
import RELOJ from './tiempos.json';

export const PLANOS = RELOJ.planos, FIN = RELOJ.fin, T = Object.fromEntries(PLANOS.map((p) => [p.id, p.t])), DE = Object.fromEntries(PLANOS.map((p) => [p.id, p]));
// segundo del guion viejo que toca en u: rótulos y locuras siguen con sus números, y en los respiros se quedan quietos
export function guion(u) { const L = RELOJ.tramos; let i = 0; while (i < L.length - 1 && u >= L[i + 1][0]) i++; const s = L[i][1] + u - L[i][0]; return i < L.length - 1 ? Math.min(s, L[i + 1][1]) : s; }

const cam = () => ({ pos: [0, 0, 0], target: [0, 0, 0], fov: 35, roll: 0, focus: 0, aperture: 0, near: .1, far: 60000, up: [0, 1, 0] });
const c = cam(), suave = (k) => k * k * (3 - 2 * k), RAD = Math.PI / 180;
const mira = (az, el, d = 1000) => { const a = az * RAD, e = el * RAD; c.target[0] = c.pos[0] + Math.sin(a) * Math.cos(e) * d; c.target[1] = c.pos[1] + Math.sin(e) * d; c.target[2] = c.pos[2] - Math.cos(a) * Math.cos(e) * d; };

// ---- la entrada: hierba, subida y vuelo, un solo plano de T.hierba a T.castillo ----
const X0 = -64.7, Z0 = 102.7, X1 = 26, Z1 = -48, H0 = T.hierba, RUMBO = 45 * RAD, DX = Math.sin(RUMBO), DZ = -Math.cos(RUMBO);
// el rey cae a cámara lenta y recupera el galope: metros recorridos y segundos de animación desde H0
const RITMO = [.30, .55, .75], LENTO = (v) => { const [k, a, d] = RITMO, w = clamp((v - a) / d); return k * v + (1 - k) * (d * (w ** 3 - w ** 4 / 2) + Math.max(0, v - a - d)); };
export function reyHierba(u, P, o) {
  const s = LENTO(u - H0), d = s * 12.5 + .55, x = X0 + DX * d + DZ * 1.05, z = Z0 + DZ * d - DX * 1.05, e = 1.2, h = (k) => P.height(x + DX * k, z + DZ * k);
  o.pos[0] = x; o.pos[1] = (h(-e) + h(0) + h(e)) / 3 + .45 * Math.max(0, 1 - s / .03); o.pos[2] = z; o.yaw = Math.atan2(DX, DZ); o.pitch = Math.atan2(h(e) - h(-e), 2 * e) - .16 * Math.max(0, 1 - s / .16); o.t = s + .2; return o;
}
const AVANCE = curve(H0, 0, H0 + 1.6, .0045, H0 + 2.5, .014, H0 + 3.8, .10, H0 + 5.1, .275, H0 + 7.9, .64, T.castillo, 1), ALTO = curve(H0, .13, H0 + 1.2, .12, H0 + 1.9, .16, H0 + 2.7, 1.1, H0 + 3.8, 6.2, H0 + 5.1, 17, H0 + 7.9, 40, T.castillo, 60);
const RUMBOS = curve(H0, 45, H0 + 2.6, 45, H0 + 5.1, 44, T.castillo, 38), CABECEO = curve(H0, 7, H0 + 1, 5, H0 + 1.9, 4, H0 + 2.9, 0, H0 + 4, -4, H0 + 5.1, -4, T.castillo, -6), LENTE = curve(H0, 50, H0 + 1.9, 46, H0 + 4, 40, T.castillo, 36);
const FOCO = curve(H0, 1.3, H0 + 0.5, .8, H0 + 0.9, .42, H0 + 1.4, .42, H0 + 2.1, 14, H0 + 3, 60), DIAF = curve(H0, .03, H0 + 1, .05, H0 + 1.6, .05, H0 + 2.6, .012, H0 + 3.6, 0);
export function entrada(u, P) {
  const e = AVANCE(u), v = u - H0, golpe = Math.exp(-v * 5) * Math.sin(v * 46); c.pos[0] = lerp(X0, X1, e); c.pos[2] = lerp(Z0, Z1, e); const y0 = P.height(c.pos[0], c.pos[2]), y = lerp(P.height(X0, Z0), 0, smooth(H0 + 2.6, H0 + 6.6, u));
  const h = ALTO(u); c.pos[1] = Math.max(y0 + Math.min(h, .12), y + h) + .018 * golpe; mira(RUMBOS(u), CABECEO(u) + .8 * golpe); c.fov = LENTE(u); c.roll = .02 * Math.sin((u - H0) * .6) + .012 * golpe; c.near = h < 1 ? .02 : .3; c.far = 60000;
  const d = DIAF(u); c.focus = d > .0005 ? FOCO(u) : 0; c.aperture = d > .0005 ? d : 0; const cerca = h < 4, g = cerca ? 1.6 : 20; P.siembra(c.pos[0] + DX * g, c.pos[2] + DZ * g, 40, 40, .42, h > 15 ? null : cerca); P.revela?.(c); return c;
}

// ---- utilidades de los demás planos ----
const pon = (px, py, pz, tx, ty, tz, fov, focus = 0, aperture = 0, roll = 0, near = .1, far = 60000) => { c.pos[0] = px; c.pos[1] = py; c.pos[2] = pz; c.target[0] = tx; c.target[1] = ty; c.target[2] = tz; c.fov = fov; c.focus = focus; c.aperture = aperture; c.roll = roll; c.near = near; c.far = far; return c; };
const copia = (q) => { for (let i = 0; i < 3; i++) { c.pos[i] = q.pos[i]; c.target[i] = q.target[i]; } c.fov = q.fov; c.focus = q.focus || 0; c.aperture = q.aperture || 0; c.roll = q.roll || 0; c.near = q.near; c.far = q.far; return c; };
const golpe = (u, t, k = 1) => (u < t ? 0 : k * Math.exp(-(u - t) * 7) * Math.sin((u - t) * 52));      // sacudida de un impacto
const sacude = (g, d = 1) => { c.target[1] += g * d; c.target[0] += g * d * .6; c.roll += g * .5; return c; };
const lejosDe = (q) => Math.hypot(q[0] - c.pos[0], q[1] - c.pos[1], q[2] - c.pos[2]);

// ---- el foso de Jaca. Todo va en metros de Ana: ella en el origen, de cara a +z (hacia el objetivo), +x a la derecha de la imagen, y = 0 el suelo. sitio = Jc.sitio { pos, yaw } ----
const S0 = T.salto, SD = T.hierba - T.salto;
export const CIERVO = [-.69, 0, 6.26];      // la cabeza del primer plano; el cuerpo le queda a la derecha y tapa a Ana
// Muy de cerca con tele: el ciervo tapa a Ana. Levanta la cabeza, la cámara sube con él un pelo tarde y se corre a la izquierda, por delante de la cuerna: Ana sale de detrás y se lleva el foco
const LADO = curve(0, -.05, 3.2, -.12, 4.35, -1.92, T.jaca, -2.0), CAB = curve(0, .36, 2.62, .39, 3.02, 1.46, 3.4, 1.5, T.jaca, 1.5), GIRO = curve(0, 0, 3.3, 0, 4.2, 1, T.jaca, 1.02), ZUM = curve(0, 17, 2.6, 16.4, 3.05, 21, 3.4, 20.5, 4.2, 16, T.jaca, 16);
export const alza = (v) => smooth(2.6, 2.98, v);      // cuánto levanta la cabeza el ciervo (0 a 1) al principio
function detalle(v, { hocico, cabeza } = {}) {
  const m = .012 * wobble(v * .7, 3), g = GIRO(v), h = hocico || [CIERVO[0], lerp(.25, 1.55, alza(v)), CIERVO[2] + .1], a = cabeza || [0, 1.6, 0]; pon(LADO(v) + m, .45 + .1 * g, 9 - .05 * v, lerp(CIERVO[0] - .2 * (1 - smooth(2.6, 3, v)), .5, g), lerp(CAB(v), 1.18, g), lerp(CIERVO[2], 0, g), ZUM(v), 0, lerp(.035, .03, g), .004 * wobble(v * .5, 7), .1);
  const e = smooth(3.55, 4.05, v); c.focus = 1 / lerp(1 / lejosDe(h), 1 / lejosDe(a), e); return c;
}
export const ciervo = (u, sitio, k) => enSitio(detalle(u, k), sitio);
// el mismo plano se levanta: primero recto por encima de la muralla y luego hacia atrás, hasta la vista de Jaca. Se queda flotando mientras no haya corte
const SUBE = curve(T.jaca, 0, T.jaca + .5, .5, 6.1, 3.2, 6.5, 8.5, 7.1, 32, 7.8, 74, 8.6, 104, T.foco, 113, T.foco + 1.2, 117), ATRAS = curve(T.jaca, 0, 6.2, 0, 6.8, .10, 7.8, .62, 8.6, .92, T.foco, 1, T.foco + 1.2, 1.03), MIRA = curve(T.jaca, 0, 5.7, .02, 6.5, .30, 7.4, .92, 8.2, 1, T.foco + 1.2, 1);
export function jaca(u, sitio, k) {
  enSitio(detalle(T.jaca, k), sitio); const p = c.pos, t = c.target, a = ATRAS(u), y = p[1], d = lejosDe(t), A0 = Math.atan2(t[0] - p[0], t[2] - p[2]); p[0] = lerp(p[0], -275, a); p[2] = lerp(p[2], -372, a); p[1] = y + SUBE(u);
  // se gira por ángulos, no por puntos: así el horizonte no da tumbos
  const w = MIRA(u), az = (q) => Math.atan2(q[0] - p[0], q[2] - p[2]), D = [60, 0, 60], A1 = az(D), dA = Math.atan2(Math.sin(A1 - A0), Math.cos(A1 - A0)), e0 = lerp(.07, -.05, smooth(5.4, 6.4, u)), e1 = Math.atan2(D[1] - p[1], Math.hypot(D[0] - p[0], D[2] - p[2])), A = A0 + dA * w, e = lerp(e0, e1, w);
  t[0] = p[0] + Math.sin(A) * Math.cos(e) * d; t[1] = p[1] + Math.sin(e) * d; t[2] = p[2] + Math.cos(A) * Math.cos(e) * d; c.fov = lerp(16, 46, smooth(T.jaca + .1, 7.2, u)); c.focus = d; c.aperture = .03 * (1 - smooth(T.jaca, T.jaca + .9, u)); if (c.aperture < .0005) c.focus = c.aperture = 0; c.roll = .05 * Math.sin(Math.PI * clamp((u - 6.2) / 2.2)); c.near = lerp(.1, 2, smooth(6.6, 7.6, u)); return c;
}
// el rey: por detrás de Ana a 13 m/s, y el salto a una quinta parte de la velocidad
export function reyFoso(u, o, { pos, yaw }) {
  const v = u - S0, k = clamp(v / SD), z = v < 0 ? -3.4 + v * 13 : lerp(-3.4, 3.3, k), x = .1, s = Math.sin(yaw), q = Math.cos(yaw);
  o.pos[0] = pos[0] + x * q + z * s; o.pos[1] = pos[1] + (v < 0 ? 0 : 2.25 * Math.sin(Math.PI * clamp(.03 + k * .80)) ** .9); o.pos[2] = pos[2] - x * s + z * q; o.yaw = yaw; o.pitch = v < 0 ? 0 : .32 * Math.cos(Math.PI * clamp(k * .95)); o.t = 10 + (v < 0 ? v : v * .19); o.alto = o.pos[1] - pos[1]; o.z = z; o.ve = u > T.foco && z > -31; return o;
}
// foco de Ana (cabeza, en metros de Ana) al rey, con el suelo temblando cada vez más
export function foco(u, sitio, { cabeza, rey }) { const k = clamp((u - T.foco) / (S0 - T.foco)), t = .010 * k * k; pon(-.95, .62, 6.1, -.12, 1.42 + t * Math.sin(u * 67), 0, lerp(21, 25, suave(k)), 0, .045, t * Math.sin(u * 49), .1); const a = lejosDe(cabeza || [0, 1.6, 0]), b = lejosDe([.1, 1.6, rey.z]); c.focus = 1 / lerp(1 / a, 1 / b, smooth(T.foco + .55, T.foco + 1.15, u)); return enSitio(c, sitio); }
export function salto(u, sitio, { rey }) { const k = clamp((u - S0) / SD), h = suave(clamp(k * 1.04)); pon(lerp(.85, .35, h), .34, lerp(3.5, 3.1, h), .1, rey.alto + lerp(1.7, 1.15, h), Math.min(rey.z + lerp(.2, .55, h), 2.45), lerp(40, 62, Math.sin(Math.PI * Math.min(k, .6) / 1.2) ** 2), 3.4, .006, lerp(-.02, .09, k), .05); return enSitio(c, sitio); }
// la vuelta: el ciervo pasta delante y Ana sigue detrás; con el papelito el foco va un momento al ciervo
export function foso(u, sitio, { hocico, cabeza } = {}) { const v = u - T.foso, e = smooth(2.0, 2.4, v) * (1 - smooth(3.0, 3.5, v)); pon(-2.1, .5, 9 - v * .04, .25, 1.02, 0, 23, 0, .03, .004 * wobble(v * .5, 7), .1); c.focus = 1 / lerp(1 / lejosDe(cabeza || [0, 1.6, 0]), 1 / lejosDe(hocico || [CIERVO[0], .3, CIERVO[2]]), e); return enSitio(c, sitio); }

// ---- Pirineo ----
// la grúa sube por detrás de la muralla; al llegar al castillo ya va por el camino de siempre
export function castillo(u, P) { const v = u - T.castillo; copia(P.cams.castillo(v, v / (T.nobles - T.castillo))); const k = 1 - smooth(0, 1.75, v); c.pos[1] -= 13 * k * k; c.target[1] -= 3 * k * k; c.roll = -.012 * k; return c; }

const CC = DE.cresta.cortes, GRITO = DE.cresta.fuerte;      // cortes de «Y entonces llega él»
export function reyCresta(u, P, o) {
  const p = P.spots.cresta, x = p.pos[0]; o.pos[0] = x; o.clip = 'quieto'; o.t = u; o.yaw = p.yaw; o.pitch = 0;
  if (u < CC[0]) { const z = lerp(-50.5, -37.4, clamp((u - T.cresta) / 2.0) ** .85); o.pos[2] = z; o.yaw = 0; o.clip = 'galope'; o.t = u * .8; }
  else if (u < CC[1]) { const s = (u - CC[0]) * .42; o.pos[2] = p.pos[2] - .9 + s * 6.5; o.yaw = 0; o.clip = 'galope'; o.t = 20.06 + s; }
  else { o.pos[2] = p.pos[2]; if (u >= CC[2]) o.encabrita = GRITO - .9; }
  if (u < CC[2]) o.encabrita = 0; o.pos[1] = P.height(o.pos[0], o.pos[2]) - (u < CC[1] ? .03 : 0); return o;
}
export function cresta(u, P, { rey, cabeza, casco, ojos }) {
  const p = P.spots.cresta;
  // de cerca y a ras de las puntas: más lejos, las matas de la ladera tapan la cima
  if (u < CC[0]) { const v = u - T.cresta, z = -26.5, x = p.pos[0] + .9; pon(x, P.height(x, z) + .62, z, p.pos[0] + .05, lerp(5.6, 6.0, smooth(.6, 1.9, v)), -37, lerp(25, 22, v / 1.9), 11.5, .02, 0, .1); P.apunta(p.pos[0], 6, -40, 14, 1.4); P.siembra(x, -32, 22, 22, .30, false); P.revela?.(c); return c; }
  if (u < CC[1]) { const g = golpe(u, CC[0] + .16, .02), k = (u - CC[0]) / .7, h = casco || rey; pon(rey[0] + 1.5, P.height(rey[0] + 1.5, p.pos[2] + 1.6) + .17, p.pos[2] + 1.75, rey[0] - .1, P.height(rey[0], p.pos[2] + .5) + .22, p.pos[2] + .35, lerp(30, 27, k), 0, .035, .03, .03); c.focus = lejosDe([rey[0], c.target[1], p.pos[2] + .4]); void h; P.apunta(p.pos[0], p.pos[1] + 1, p.pos[2], 5, 1.4); P.siembra(rey[0] + .6, p.pos[2] + 1, 9, 9, .30); P.revela?.(c); return sacude(g); }
  if (u < CC[2]) { const k = (u - CC[1]) / .65, y = p.yaw + .42, d = lerp(2.5, 2.3, k), h = ojos || cabeza; pon(cabeza[0] + Math.sin(y) * d, h[1] + .02, cabeza[2] + Math.cos(y) * d, cabeza[0], h[1] + .035, cabeza[2], 8.6, d - .1, .035, .01, .1); P.apunta(p.pos[0], p.pos[1] + 2, p.pos[2], 4, 1.4); P.siembra(p.pos[0], p.pos[2] - 4, 26, 26, .36); P.revela?.(c); return c; }
  const v = u - CC[2], k = v / (T.nino - CC[2]); copia(P.cams.cresta(v, .15 + k * .85)); c.fov = lerp(25.5, 22.5, suave(clamp(k))) - 1.6 * Math.exp(-Math.max(0, u - GRITO) * 5) * (u >= GRITO); return sacude(golpe(u, GRITO, .07));
}

// el rey niño: cara de héroe… y al alejarse, el tamaño
export function nino(u, P, { cabeza }) { const v = u - T.nino, p = P.spots.primer.pos; P.cams.primer(v, 0); const k = smooth(1.15, 2.6, v), a = lerp(.40, .52, k), r = lerp(2.5, 7.2, k), y = lerp(cabeza[1] - .16, p[1] + 1.15, k); return pon(p[0] + Math.sin(a) * r, y, p[2] + Math.cos(a) * r, lerp(cabeza[0], p[0], k), lerp(cabeza[1] + .03, p[1] + 1.42, k), lerp(cabeza[2], p[2] + .25, k), lerp(16 - v * .8, 27, k), r - lerp(.1, .3, k), lerp(.03, .012, k), 0, .1); }

// la flecha: la cámara va enganchada a la cabeza; al reírse, una toma baja que galopa delante del caballo
const CF = [DE.flecha.cortes[1], DE.flecha.cortes[1] + 1.8], DARDO = DE.flecha.fuerte;
export function flecha(u, P, { rey, cabeza, yaw }) {
  const v = u - DE.flecha.cortes[0];
  if (u >= CF[0] && u < CF[1]) { const k = (u - CF[0]) / 1.8, f = lerp(5.6, 4.9, k), l = lerp(-1.9, -.9, k), s = Math.sin(yaw), q = Math.cos(yaw), x = rey[0] + s * f + q * l, z = rey[2] + q * f - s * l; pon(x, P.height(x, z) + .50 + .03 * wobble(u * 6, 2), z, rey[0] + s * .6, rey[1] + 1.55, rey[2] + q * .6, 38, 4.4, .012, .03 * wobble(u * 1.7, 4), .05); P.apunta(rey[0], rey[1] + 1, rey[2], 6); P.siembra(x - s * 2, z - q * 2, 26, 26, .36); return c; }
  const q = P.cams.primer(v, clamp(v / 5.4)); copia(q); const m = .7; for (let i = 0; i < 3; i++) { const d = i === 1 ? (cabeza[1] + .1 - q.target[1]) * m : (cabeza[i] - rey[i]) * m; c.pos[i] += d; c.target[i] += d; } c.target[0] += .3; c.focus = lejosDe([cabeza[0], cabeza[1] + .1, cabeza[2]]); c.aperture = .022;
  if (u >= CF[1]) c.fov = lerp(15.4, 11.5, suave(clamp((u - CF[1]) / 1.2))); else c.fov = 16.8 - 2.6 * smooth(DARDO - .06, DARDO + .04, u) + 1.6 * smooth(DARDO + .3, DARDO + 1.15, u); return sacude(golpe(u, DARDO, .05));
}

// ---- el clímax: ANA en oro a la orilla del Ebro, con El Pilar detrás. Las tres cámaras van en metros del oro (letras en z = 0, de cara a +z); enSitio las lleva a su sitio ----
const AY = curve(T.ana, .16, T.ana + .6, .17, T.ana + 1.5, .55, T.corona, .95), AZ = curve(T.ana, 13.6, T.ana + .6, 13.3, T.corona, 11.6), AF = curve(T.ana, .55, T.ana + .65, .55, T.ana + 1.25, 12);
export function letras(u) { const k = (u - T.ana) / (T.corona - T.ana); return pon(lerp(-3.2, -1.6, k), AY(u), AZ(u), .5, lerp(2.5, 2.95, k), 0, 38, AF(u), lerp(.035, .006, smooth(T.ana + .9, T.ana + 1.5, u)), 0, .03); }
// la corona cae en la última A, con las torres detrás: la cámara la acompaña y el golpe la sacude
export function corona(u) { const k = clamp((u - T.corona) / (T.final - T.corona)), g = DE.corona.fuerte, e = suave(clamp((u - T.corona - .1) / (g - T.corona - .1))); pon(lerp(.6, 1.2, k), lerp(1.2, 1.5, k), lerp(8.2, 7.4, k), 1.9, lerp(5.4, 3.7, e), 0, lerp(39, 37, k), 8, .006, lerp(-.045, -.015, k), .1); c.focus = lejosDe([2.6, 3.4, 0]); return sacude(golpe(u, g, .08)); }
// y se abre, sin corte: de la corona a la orilla entera. No más lejos de 22 m: ANA tiene que seguir mandando
export function final(u) { const k = clamp((u - T.final) / (T.foso - T.final)), e = suave(k) * .45 + (1 - (1 - k) ** 2.2) * .55; pon(lerp(1.2, 1.8, e), lerp(1.5, 5, e), lerp(7.4, 22, e), lerp(1.9, 1.3, e), lerp(3.7, 6.2, e), 0, lerp(37, 44, e), lerp(7.6, 22, e), .006 * (1 - smooth(.1, .4, e)), lerp(-.015, 0, e), .1); return sacude(golpe(u, DE.final.fuerte + 1.6, .05)); }
export function enSitio(q, { pos, yaw }) { const s = Math.sin(yaw), k = Math.cos(yaw); for (const v of [q.pos, q.target]) { const x = v[0], z = v[2]; v[0] = pos[0] + x * k + z * s; v[1] += pos[1]; v[2] = pos[2] - x * s + z * k; } return q; }
