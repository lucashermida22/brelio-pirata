// Del móvil a la cascada: la llamada se ve. Al pulsar LLAMAR, el aro del botón se abre y dentro ya está el valle. Los demás tonos entran por él y se alejan, cada vez más pequeños, hasta dar en la catarata.
// Delante va el dragón del botón, que es quien llama: se aleja con los tonos, da en el agua y se deshace en su propia sombra.
// El agua se enciende en cada golpe, como un timbre. El que está detrás lo ha oído: la rompe un poco después.
//   Técnica: una onda que lleva la mirada al sitio donde va a pasar algo (la onda dobla el aire, no rompe nada) y una cámara que entra en la pantalla y sigue avanzando en el valle.
import ICONO from '../../llamada/icono.svg?raw';
import { suave, frena, golpe, empuja, proyecta, mez, topa } from './util.js';

export const niveles = true, antes = 1.2, tras = 3.0, sueltaA = 0.5, cogeB = -0.75;
const PULSA = -0.9, ABRE = -0.72, AGUA = [-17.7, 74, -426], SOMBRA = [-18, 73, -453];      // dónde da la llamada, que es por donde sale el dragón, y dónde está él cuando le llega
export const TONOS = [-0.05, 0.42, 1.05], TARDA = 1.15;      // cuándo sale cada aro hacia la catarata y lo que tarda en llegar

const VUELA = [-0.14, 2.2];      // el icono: cuándo deja de acercarse y cuándo da en el agua

// el contorno del dragón del icono, en puntos: de -1 a 1, con el radio del disco en 0,96
const DRAGON = (() => {
  const n = ICONO.match(/ d="([^"]+)"/)[1].match(/[MCL]|-?[\d.]+/g), P = []; let que = 'M', i = 0;
  while (i < n.length) {
    if (/[MCL]/.test(n[i])) que = n[i++]; const q = []; for (let k = 0; k < (que === 'C' ? 6 : 2); k++) q.push(+n[i++]);
    if (que !== 'C') P.push(q); else { const a = P.at(-1); for (const u of [0.25, 0.5, 0.75, 1]) { const v = 1 - u, b = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u]; P.push([0, 1].map((e) => a[e] * b[0] + q[e] * b[1] + q[2 + e] * b[2] + q[4 + e] * b[3])); } }
  }
  return P.map(([x, y]) => [(x - 50) / 50, (50 - y) / 50]);
})();
const BORDE = DRAGON.flat();
/** Dónde está el icono en el móvil y cuánto mide: la cuenta de la cámara de ../../grupo/grupo.js. [altura, radio del disco] */
const enMovil = (t) => { const s = (a, b, x) => { const k = topa((x - a) / (b - a)); return k * k * (3 - 2 * k); }, m = s(-0.78, 0.25, t), z = 1.126 * (1 + 5 * m * m), l = t - PULSA; return [-0.344 * (1 - topa(m * 1.8)) * z, 0.078 * z * (1 + 0.09 * Math.max(0, Math.sin(l * 13)))]; };

let da = [0.5, 0.58], el = da;      // la catarata en la pantalla, con la cámara de verdad
export const camaraB = (x, c, t) => { const k = empuja({ ...c, fov: c.fov * (1 + 0.22 * (1 - frena(-0.5, 1.6, t))) }, -9 * (1 - frena(-0.5, 2.2, t))); da = proyecta(AGUA, k, 16 / 9) || da; el = proyecta(SOMBRA, k, 16 / 9) || el; return k; };

// por fotograma: [centro del agujero x, y, radio, prisa del móvil], tres aros [centro x, y, radio, fuerza], [agua x, y, golpe, segundos desde el último golpe]
export function datos(t, aC = 16 / 9) {
  const [y0, r0] = enMovil(Math.min(t, VUELA[0])), boton = [0, y0], agua = [(da[0] - 0.5) * aC, da[1] - 0.5], r = t < ABRE ? 0 : r0 * 0.9 + 1.5 * topa((t - ABRE) / 1.15) ** 2.3;
  const ki = topa((t - VUELA[0]) / (VUELA[1] - VUELA[0])), li = 1 / (1 + 5 * ki ** 1.2), vi = suave(0, 0.8, 1 - li), choca = golpe(VUELA[1], t, 3.4);
  const aros = TONOS.flatMap((de) => { const k = topa((t - de) / TARDA), lejos = 1 / (1 + 11 * k ** 1.25), va = suave(0, 0.8, 1 - lejos); return [mez(boton[0], agua[0], va), mez(boton[1], agua[1], va), 1.25 * lejos - 0.075, t < de || k >= 1 ? 0 : suave(0, 0.12, k) * (1 - suave(0.93, 1, k))]; });
  const da2 = TONOS.map((de) => de + TARDA), ult = da2.filter((q) => q <= t).at(-1);
  return [...boton, r, suave(PULSA, 0.2, t), ...aros, ...agua, da2.reduce((s, q) => s + golpe(q, t, 3.2), 0), ult === undefined ? 9 : t - ult,
    (el[0] - 0.5) * aC * vi, mez(y0, el[1] - 0.5, vi), r0 * li * (1 + 0.10 * TONOS.reduce((q, de) => q + golpe(de, t, 5), 0)) * (1 + 4.2 * frena(VUELA[1], VUELA[1] + 0.9, t)), t < ABRE ? 0 : 1 - suave(VUELA[1] + 0.3, VUELA[1] + 0.8, t),      // el icono
    suave(VUELA[1] - 0.1, VUELA[1] + 0.12, t), suave(VUELA[1] - 0.02, VUELA[1] + 0.25, t), choca, DRAGON.length, ...BORDE];
}

export const glsl = `
const vec3 ORO = vec3(1., .74, .34);
// lo que un aro dobla el aire a su paso (xy) y lo que brilla (z)
vec3 aro(vec2 p, vec4 a) { if (a.w < .01) return vec3(0); vec2 q = p - a.xy; float l = length(q), g = atan(q.y, q.x), R = a.z * (1. + .015 * sin(g * 3. + t * 5.) + .010 * sin(g * 7. - t * 8.)), w = .018 + .11 * a.z, e = (l - R) / w;
  return vec3(q / max(l, 1e-4) * e * exp(-e * e) * w * .55, exp(-e * e * 9.) * (.45 + .55 * ru(vec2(g * 4., t * 3.)))) * a.w; }
// el icono: al dar en el agua, el disco se apaga y el dragón crece hasta ser una sombra detrás de ella
vec3 icono(vec3 c, vec2 p) {
  vec4 I = D[5]; float hecho = D[6].x, agua = D[6].y; vec2 q = (p - I.xy) / I.z * .96; float l = length(q); if (I.w < .01) return c; vec3 brilla = ORO * exp(-max(l - .9, 0.) * 4.) * (.10 + .22 * hecho) * (1. - agua) * I.w;
  if (l > 1.3) return c + brilla;
  q.x += agua * .16 * (fb(vec2(q.x * 5., q.y * 1.4 + t * 5.)) - .5); int n = int(D[6].w); float d = 1e3, s = 1.;
  for (int i = 0; i < n; i++) { int j = i == 0 ? n - 1 : i - 1; vec4 A = D[7 + i / 2], B = D[7 + j / 2]; vec2 a = i % 2 == 0 ? A.xy : A.zw, b = j % 2 == 0 ? B.xy : B.zw, e = b - a, w = q - a, h = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.); d = min(d, dot(h, h)); bvec3 k = bvec3(q.y >= a.y, q.y < b.y, e.x * w.y > e.y * w.x); if (all(k) || all(not(k))) s = -s; }
  d = s * sqrt(d); float f = .004 / I.z + .07 * agua, dr = sua(f, -f, d), disco = sua(f, -f, l - .96), filo = exp(-pow((l - .93) / .045, 2.));
  c = mix(c, ORO * vec3(1., 1.05, 1.1), disco * (1. - hecho) * I.w); c += ORO * (filo * hecho * .9 * (1. - agua)) * I.w;
  c = mix(c, mix(vec3(.08, .063, .063), c * .16, agua), dr * I.w); return c + brilla + ORO * D[6].z * exp(-l * l * 2.5) * .5; }
vec3 valle(vec2 p) {
  vec3 o = vec3(0), brilla = vec3(0); for (int i = 1; i < 4; i++) { vec3 a = aro(p, D[i]); o += a; }
  vec2 q = p - D[4].xy; float l = length(q * vec2(1., .8)), s = D[4].w, onda = sin((l - s * .34) * 64.) * exp(-pow((l - s * .34) * 9., 2.)) * exp(-s * 1.8) * step(s, 4.); o.xy += q / max(l, .01) * onda * .010;
  vec2 k = vec2(1. / aC, 1.), v = .5 + p * k; vec3 c = vec3(vB(v - o.xy * k * 1.15).r, vB(v - o.xy * k).g, vB(v - o.xy * k * .85).b);
  float claro = sua(.12, .75, lum(c)); c += ORO * o.z * (.22 + .55 * claro); c += ORO * D[4].z * (.05 + .85 * claro) * exp(-l * l * 26.) + ORO * max(onda, 0.) * claro * .5; return c; }
vec4 mezcla(vec2 u, float x) {
  vec2 p = (u - .5) * vec2(aC, 1.), C = D[0].xy, q = p - C; float R = D[0].z, prisa = D[0].w, g = atan(q.y, q.x), l = length(q); if (R > 2.2) return opaco(icono(valle(p), p));
  float borde = R * (1. + .02 * sin(g * 3. - t * 6.) + .012 * sin(g * 8. + t * 9.)), w = .03 + .10 * R, e = (l - borde) / w, dobla = e * exp(-e * e) * step(.001, R);
  vec2 k = vec2(1. / aC, 1.), n = q / max(l, 1e-4); vec3 a = vec3(0), b = vec3(0);
  float dentro = sua(.25, -.25, e) * step(.001, R);
  if (dentro < 1.) { a = lanzaA(u - n * dobla * w * .8 * k, C * k + .5, 1. - .10 * prisa, .22 * prisa); a *= 1. - .55 * prisa * sua(0., 1.4, l - R + .5); }
  if (dentro > 0.) { b = valle(p - n * (dobla * w * .9 + .10 * l * sua(1.2, 0., R))); b *= .55 + .45 * sua(0., .9, R); }
  vec3 c = mix(a, b, dentro); float luz = exp(-e * e * 14.) * step(.001, R); c += ORO * (luz * .85 + .28 * exp(-abs(e) * 1.6) * step(.001, R)) * sua(2.1, .9, R) * (.7 + .3 * ru(vec2(g * 5., t * 4.)));
  return opaco(icono(c, p)); }`;
