// De Álvaro a Mati: tres golpes de bombo, uno cada dos pulsos, y en cada golpe la imagen se hace un poco más de tebeo. Al primero, la rave pasa a dos tintas y la cámara da un salto hacia Álvaro.
// Al segundo se queda sin color y entra una viñeta en diagonal: dentro está Mati, de espaldas, en el mismo sitio de la pantalla. Al tercero, la viñeta lo llena todo. Silencio, y lluvia.
//   Técnica: cortes en el golpe de la música con la figura en el mismo punto (Scott Pilgrim), sin dejar de empujar la cámara. Menos de tres destellos por segundo.
import { PULSO, golpe as pulso, moto, camara } from '../../alvaro/tiempos.js';
import { suave, frena, golpe, empuja, mez, proyecta } from './util.js';

export const antes = PULSO * 6, tras = 2.6, GOLPES = [-PULSO * 4, -PULSO * 2, 0];
const [UNO, DOS, TRES] = GOLPES, CORTE = pulso(11);      // el segundo de Álvaro en que cae el tercer golpe
// dónde está la cabeza de Álvaro en su imagen: su foto no se toca, ni siquiera a tinta
const cabeza = (t, aspecto) => { const s = Math.min(CORTE + t, 8.58), c = camara(s), [x, y, z] = moto(s).pos; return proyecta([x, y + 1.62, z - 0.12], { pos: c.pos, target: c.mira, fov: c.fov }, aspecto) || [0.5, 0.5, 9]; };

// Mati llega a cámara lenta, con la lluvia casi parada, y coge su paso cuando ya se ha entendido dónde estamos
export const relojB = (t) => Math.max(0.01, 0.28 + 0.385 * t);
export const camaraB = (t, c) => empuja(c, -1.5 * (1 - frena(DOS, 1.6, t)));

// por fotograma: [tinta, golpe, viñeta, llena], [acerca A, tiembla x, tiembla y, cuánto color pierde A], [centro de A x, y, cabeza x, y], [tamaño de la cabeza]
export function datos(t, aspecto = 16 / 9) {
  const [hx, hy, hz] = cabeza(t, aspecto), g = golpe(UNO, t, 8) + (t >= DOS ? golpe(DOS, t, 8) : 0) + (t >= TRES ? golpe(TRES, t, 6) : 0), salto = 0.20 * frena(UNO, UNO + 0.28, t) + 0.16 * frena(DOS, DOS + 0.28, t);
  return [t >= UNO ? 1 : 0, Math.min(1, g), frena(DOS, DOS + 0.32, t), frena(TRES - 0.03, TRES + 0.2, t), 1 + salto + 0.05 * suave(-antes, TRES, t), 0.010 * g * Math.sin(t * 91), 0.013 * g * Math.sin(t * 77 + 1), frena(DOS, DOS + 0.2, t), 0.515, mez(0.36, 0.40, suave(-antes, 0, t)), hx, hy, 0.29 / hz];
}

export const glsl = `
const vec3 PAPEL = vec3(.965, .945, .895), NEGRO = vec3(.165, .14, .20);      // los de la página de manga con la que empieza Mati
float trama(vec2 p, float paso, float a, float v) { vec2 q = gira(p, a) / paso, f = fract(q) - .5; return sua(.08, -.08, length(f) - .72 * sqrt(clamp(v, 0., 1.))); }
// a tinta: el contorno, dos sombras planas y la trama de puntos. papel y tono dan el color
vec3 tinta(vec2 u, vec2 p, vec3 papel, vec3 tono) {
  vec2 e = vec2(1.6 / aC, 1.6) / 1080.; float t[9]; for (int i = 0; i < 9; i++) t[i] = lum(vAl(u + vec2(float(i % 3) - 1., float(i / 3) - 1.) * e, .6));
  float gx = t[2] + 2. * t[5] + t[8] - t[0] - 2. * t[3] - t[6], gy = t[6] + 2. * t[7] + t[8] - t[0] - 2. * t[1] - t[2], raya = sua(.30, .62, length(vec2(gx, gy))), l = lum(vAl(u, 1.4));
  vec3 c = mix(papel, tono, trama(p, .0115, .5, sua(.62, .16, l))); c = mix(c, NEGRO, sua(.17, .11, l)); return mix(c, NEGRO, raya); }
// rayas de velocidad hacia un punto
float rayas(vec2 p, float fuerza) { float a = atan(p.y, p.x) * 46., n = az(vec2(floor(a), floor(t * 14.))), f = abs(fract(a) - .5) * 2.; return sua(.60, .95, n) * sua(1. - .5 * n, .25, f) * sua(.95 - .45 * fuerza, 1.25 - .45 * fuerza, length(p) + .3 * n) * step(.02, fuerza); }
vec4 mezcla(vec2 u, float s) {
  float ink = D[0].x, g = D[0].y, vi = D[0].z, llena = D[0].w; vec2 b = D[1].yz, cA = D[2].xy, q = (u - .5) * vec2(aC, 1.);
  vec2 uA = cA + (u - cA) / D[1].x + b; vec3 a = vA(uA);
  if (ink > .5) { a = tinta(uA, q, mix(vec3(1., .90, .16), PAPEL, D[1].w), mix(vec3(.93, .10, .48), vec3(.55, .52, .56), D[1].w)); a = mix(a, NEGRO, rayas(q - (cA - .5) * vec2(aC, 1.), .35 + .65 * g));
    vec2 k = (uA - D[2].zw) * vec2(aC, 1.) / D[3].x; float d = length(k * vec2(1.25, 1.)); a = mix(a, PAPEL, sua(1.16, 1.12, d)); a = mix(a, vA(uA), sua(1.02, .98, d)); }
  if (vi <= 0.) return vec4(a, 1);
  // la viñeta: una banda inclinada que se abre desde la figura y, al tercer golpe, hasta los bordes
  float ancho = mix(.36 * vi, 2.2, llena), borde = abs(q.x + q.y * .30 - .02) - ancho; vec3 c = vB(.5 + (u - .5) * (1. - .05 * g) + b * .7);
  vec3 r = mix(c, PAPEL, sua(-.016, -.013, borde)); r = mix(r, NEGRO, sua(-.001, .002, borde)); r = mix(r, a, sua(.007, .010, borde));
  return vec4(r, 1);
}`;
