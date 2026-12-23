// De la cascada al desierto: el dragón da la vuelta de campana y la cámara la da con él. Sale cayendo del revés con el agua y acaba de girar cayendo con la arena: lo que cae es lo único que cambia.
//   Técnica: un solo giro repartido entre las dos cámaras, a la misma velocidad a los dos lados del corte, que cae donde más rápido va.
import { suave, frena, golpe, empuja, sube, prisa } from './util.js';

export const antes = 1.7, tras = 2.4, sueltaA = 0.26, cogeB = -0.3;
const GIRA = [-1.55, 1.6];
const vuelta = (t) => 2 * Math.PI * suave(...GIRA, t) - 0.10 * Math.sin(Math.PI * suave(-1.7, -1.0, t));      // coge impulso hacia el otro lado antes de girar

export const relojA = (t) => t * 0.8, relojB = (t) => 0.6 * t;
export const camaraA = (t, c) => ({ ...empuja(c, 5 * suave(-1.3, 0.2, t)), giro: (c.giro || 0) + vuelta(t), fov: c.fov * (1 + 0.24 * suave(-1.2, 0, t)) });
export const camaraB = (t, c) => ({ ...sube(empuja(c, -7 * (1 - frena(-0.3, 2.2, t))), 11 * (1 - frena(-0.3, 1.9, t))), giro: (c.giro || 0) + vuelta(t) - 2 * Math.PI, fov: c.fov * (1 + 0.30 * (1 - suave(-0.1, 1.7, t))) });

// por fotograma: [giro por segundo, mezcla, cuánto cae, cuánto hay en el aire], [avance de lo que cae, arena, giro, golpe]
export const datos = (t) => [prisa(vuelta, t), suave(-0.24, 0.24, t), suave(-1.2, -0.1, t) * (1 - suave(0.2, 1.5, t)), suave(-1.3, -0.3, t) * (1 - suave(0.7, 1.9, t)), 0.55 * (t + 2) + 0.9 * suave(-1.0, 0.9, t), suave(-0.3, 0.3, t), vuelta(t), golpe(0, t, 5)];

export const glsl = `
// el barrido de un giro: cuanto más lejos del centro, más se corre. Y hacia dentro, porque además se cae
vec3 barre(bool esB, vec2 p, float w, float cae) { vec3 s = vec3(0); float d = az(gl_FragCoord.xy * .71) - .5;
  for (int i = 0; i < 18; i++) { float k = (float(i) + .5 + d) / 18. - .5; vec2 q = gira(p, k * w) * (1. + k * cae) / vec2(aC, 1.) + .5; s += esB ? vB(q) : vA(q); } return s / 18.; }
vec4 mezcla(vec2 u, float s) {
  vec2 p = (u - .5) * vec2(aC, 1.); float w = D[0].x * .020, m = D[0].y, cae = D[0].z, hay = D[0].w, va = D[1].x, arena = D[1].y, an = D[1].z, r = length(p); vec3 c = vec3(0);
  // el cambio va por dentro de lo que cae: un remolino de motas que se cierra desde fuera
  float n = fb(vec2(atan(p.y, p.x) * 3. + 40., log(r + .06) * 2.2 + va * 3.)) * .5 + .5 * fb(gira(p, -an) * 7.), k = m <= 0. ? 0. : m >= 1. ? 1. : sua(n - .22, n + .22, m * 1.5 - .25 + (r - .5) * .25 * sin(m * PI));
  if (k < 1.) c += barre(false, p, w, cae * .16) * (1. - k); if (k > 0.) c += barre(true, p, w, cae * .16) * k;
  vec3 agua = vec3(.80, .90, .97), oro = vec3(.98, .76, .46), polvo = mix(agua, oro, arena);
  c = mix(c, polvo * .82, .62 * sin(m * PI) * sua(.05, .75, n * .7 + r * .45));
  // gotas que se vuelven granos: salen del centro hacia nosotros
  if (hay > .003) for (int i = 0; i < 46; i++) { vec2 h = az2(vec2(float(i) * 2.3, 4.)); float z = fract(h.x + va * (.8 + .5 * h.y)), a = float(i) * 2.39996 - an * .9, cerca = z * z * 1.35 + .02; vec2 q = gira(p, -a) - vec2(cerca, 0); float g = mix(.0012, .0085, z * z) * (.6 + .8 * h.y), l = g * (1. + 9. * cae * z);
    q.x = max(abs(q.x) - l, 0.); float d = length(q) / g, on = sua(1.25, .5, d) * sua(0., .18, z) * sua(1., .82, z) * hay; c = mix(c, polvo * mix(1.06, .80, h.y), on * .8); }
  c += polvo * .10 * D[1].w * sua(.9, .1, r);
  return vec4(c, 1); }`;
