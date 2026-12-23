// De Joan a Ana: el dragón se va corriendo a la derecha, por el portal que lleva a casa de Ana. La cámara sale detrás de un latigazo, cruza el portal y, cuando frena, hay hierba, sol y la casa.
//   Técnica: latigazo (whip pan), como los de Whiplash: las dos cámaras giran hacia el mismo lado y a la misma velocidad, y el corte va donde más corre la imagen.
import { suave, golpe, cabeza, prisa } from './util.js';

export const antes = 1.2, tras = 2.0, sueltaA = 0.1, cogeB = -0.12;
const A = 1.75, B = 1.9;      // radianes que gira cada una
// antes de salir se echa un poco atrás; al llegar se pasa y vuelve
const giraA = (t) => -0.07 * Math.sin(Math.PI * suave(-1.2, -0.42, t)) + A * Math.max(0, (Math.min(t, 0.3) + 0.5) / 0.5) ** 3 * (t > -0.5 ? 1 : 0);
const giraB = (t) => (t < 0 ? -B + A * 6 * t : -B * Math.exp(-t * A * 6 / B) + 0.055 * Math.exp(-3.2 * t) * Math.sin(t * 9) * suave(0.1, 0.5, t));

export const relojA = (t) => t, relojB = (t) => 0.55 * Math.max(0, t);
const ladea = (t) => 0.10 * Math.sin(Math.PI * suave(-0.6, 0.7, t));
export const camaraA = (t, c) => ({ ...cabeza(c, giraA(t)), giro: (c.giro || 0) + ladea(t) });
export const camaraB = (t, c) => ({ ...cabeza(c, giraB(t)), giro: (c.giro || 0) + ladea(t) });

// por fotograma: [cuánto corre la imagen en un fotograma, mezcla, ladeo, golpe], [dónde va el portal, si se ve]
export const datos = (t) => [Math.abs(prisa(t < 0 ? giraA : giraB, t)) / 60 * 0.62, suave(-0.09, 0.09, t), ladea(t), golpe(0, t, 6), 0.5 - 8.5 * t, suave(-0.16, -0.10, t) * (1 - suave(0.10, 0.16, t)), 0, 0];

export const glsl = `
vec3 corre(bool esB, vec2 u, float w, vec2 d) { vec3 s = vec3(0); float j = az(gl_FragCoord.xy * .73) - .5, n = clamp(log2(w * 1920. / 28. + 1.) - 1., 0., 3.);
  for (int i = 0; i < 28; i++) { vec2 v = u + d * w * ((float(i) + .5 + j) / 28. - .5); s += esB ? vBl(v, n) : vAl(v, n); } return s / 28.; }
vec4 mezcla(vec2 u, float s) {
  float w = D[0].x, m = D[0].y; vec2 d = vec2(cos(D[0].z), sin(D[0].z) * aC), v = u; float y = (u.y - .5) * 2.; v.x += .05 * w * 6. * y * y;      // un giro tan rápido comba lo de arriba y lo de abajo
  vec3 c = vec3(0); if (m < 1.) c += corre(false, v, w, d) * (1. - m); if (m > 0.) c += corre(true, v, w, d) * m;
  float raya = fb(vec2(u.x * 1.2 - s * 9., (u.y + u.x * D[0].z) * 90.)); c *= 1. + (raya - .5) * .5 * sua(.03, .14, w); c += vec3(1., .92, .75) * .10 * D[0].w * step(0., s); 
  // el portal: una puerta morada que nos cruza de lado a lado justo en el corte
  float px = (u.x - D[1].x) + (u.y - .5) * D[0].z, ancho = .34, den = sua(ancho + .16, ancho - .05, abs(px)) * D[1].y; float o = fb(vec2(px * 3. + s * 2., u.y * 34.)) * .7 + .3 * fb(vec2(px * 9., u.y * 90.)); c = mix(c, mix(vec3(.20, .03, .46), vec3(.86, .46, 1.), o * o * 1.5), den * .82); c += vec3(.5, .2, .9) * .22 * sua(ancho + .5, ancho, abs(px)) * D[1].y;
  return vec4(c, 1); }`;
