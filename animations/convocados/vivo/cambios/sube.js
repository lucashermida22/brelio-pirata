// De la cascada al mar de nubes: el dragón se va arriba y la cámara se le mete debajo y sube con él. Las nubes les caen encima, todo es blanco, y rompen la capa por arriba: ya hay sol y no se acaba nunca.
//   Técnica: la misma grúa vertical a los dos lados del corte, con el dragón siempre por encima de la cámara; la niebla que baja da la velocidad y la luz de arriba avisa de lo que viene.
import { v } from '../../../../motor/webgpu/mates.js';
import { suave, frena, golpe, cabeza, prisa, topa, mez } from './util.js';

export const niveles = true, antes = 1.4, tras = 2.4, sueltaA = 0.12, cogeB = -0.3;

/** Gira la cámara por debajo de lo que mira, sin acercarse. Ángulo en radianes; se queda justo antes de la vertical. */
export function pordebajo(c, angulo) {
  const d = v.menos(c.pos, c.target), l = Math.hypot(...d), g = Math.atan2(d[0], d[2]), a = topa(Math.asin(d[1] / l) - angulo, -1.45, 1.45);
  return { ...c, pos: v.mas(c.target, [Math.sin(g) * Math.cos(a) * l, Math.sin(a) * l, Math.cos(g) * Math.cos(a) * l]) };
}
export const camaraA = (x, c, t) => cabeza(pordebajo(c, 0.95 * suave(-1.4, 0.35, t)), 0, -0.55 * suave(-0.75, 0.15, t));
export const camaraB = (x, c, t) => { const k = 1 - frena(-0.3, 2.4, t); return { ...cabeza(pordebajo(c, 1.05 * k), 0, -0.10 * k), fov: c.fov * (1 + 0.25 * k) }; };

const alto = (t) => 6.5 * suave(-1.5, 1.9, t);      // lo que llevan subido, en pantallas: la niebla cae a esa velocidad
// por fotograma: [base de la nube, cima de la nube (alturas de la pantalla), subido, prisa], [destello al salir, luz de arriba, espesor, 0]
export const datos = (t) => [mez(0.95, -1.2, topa((t + 0.72) / 0.72) ** 2.1), mez(1.25, -1.05, suave(0.02, 1.75, t)), alto(t), prisa(alto, t) / 5, golpe(0.35, t, 1.6) * suave(0.2, 0.55, t), suave(-0.5, 0.35, t), suave(-0.22, -0.02, t) * (1 - suave(0.06, 0.6, t)), 0];

export const glsl = `
float blando(vec2 p) { float s = 0., a = .55; for (int i = 0; i < 3; i++) { s += a * ru(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= .45; } return s / .90; }
// lo espeso que es el aire en un punto: borbotones retorcidos, más estirados cuanto más deprisa se sube
float borra(vec2 p, float baja) { vec2 q = vec2(p.x * 1.9, p.y * mix(1.7, .75, min(D[0].w, 1.)) + baja); q += .6 * vec2(blando(q * .8 + 2.), blando(q * .8 + 11.)); return blando(q * 1.05) * .82 + .18 * blando(q * 2.9 + 5.); }
vec4 mezcla(vec2 u, float x) {
  vec2 p = (u - .5) * vec2(aC, 1.), sol = normalize(vec2(.55, .85)) * .07; float baja = D[0].z, corre = D[0].w, h = borra(p, baja), hs = borra(p + sol, baja), g = borra(p * .55 + 4., baja * 1.35);
  float base = p.y - D[0].x + (h - .5) * .75, cima = D[0].y - p.y + (h - .5) * 1.05;      // la nube llega por arriba y se queda por debajo
  float n = seg < 0. ? sua(-.05, .42, base) : sua(-.06, .30, cima), jiron = sua(.50, .80, g) * .55 * (seg < 0. ? sua(-.75, .1, base) : sua(-.95, .1, cima)); n = max(n * mix(.80, 1., max(D[1].z, sua(.2, .9, seg < 0. ? base : cima))), jiron);
  vec3 c = vec3(0); if (n < .995) { float a = corre * .045, j = az(u * 713. + t); for (int i = 0; i < 7; i++) { vec2 w = u + vec2(0., ((float(i) + j) / 7. - .5) * a); c += seg < 0. ? vA(w) : vB(w); } c /= 7.; }
  float da = sua(.0, 1., .54 + (h - hs) * 2.4 + (h - .5) * .35), k = sua(-.25, .55, seg), sube = sua(-.6, .75, p.y) * D[1].y;
  vec3 frio = mix(vec3(.50, .53, .57), vec3(.88, .90, .90), da), oro = mix(vec3(.47, .40, .48), vec3(1., .82, .64), da), nube = mix(frio, oro, k); nube += vec3(.34, .24, .14) * sube * (.35 + .65 * da);
  if (seg > 0.) nube += vec3(1., .66, .34) * .55 * sua(.38, .02, cima) * n * D[1].x;      // el filo de la cima, con el sol detrás
  c *= 1. + .20 * D[1].x; return opaco(mix(c, nube, n)); }`;
