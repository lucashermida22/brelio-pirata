// Del desierto al pueblo de Alex: el dragón sigue volando y, entre él y la cámara, pasa una duna en sombra que lo tapa todo. Cuando acaba de pasar, al otro lado ya es de noche. La arena que volaba de la cresta sigue en el aire, y ahora son chispas de los faroles.
//   Técnica: algo que cruza por delante (el corte va escondido detrás) con la cámara corriendo hacia el mismo lado en las dos escenas.
import { suave, frena, cabeza, prisa, topa, mez } from './util.js';

export const niveles = true, antes = 1.3, tras = 1.8, sueltaA = 0.08, cogeB = -0.1;
export const camaraA = (x, c, t) => cabeza(c, -0.10 * suave(-1.3, 0.6, t), 0.03 * suave(-1.3, 0, t));
export const camaraB = (x, c, t) => { const k = 1 - frena(-0.1, 1.8, t); return { ...cabeza(c, 0.30 * k, -0.04 * k), fov: c.fov * (1 + 0.10 * k) }; };

// por dónde va la cumbre: de izquierda a derecha, en alturas de pantalla. Entra acelerando y no frena hasta que ha pasado
const cumbre = (t) => (t < 0 ? -4.1 * (-t / 1.3) ** 1.25 : 4.4 * (1 - (1 - topa(t / 1.55)) ** 1.35));
export const datos = (t) => [cumbre(t), prisa(cumbre, t, 0.02), suave(-0.10, 0.14, t), suave(-1.1, -0.2, t) * (1 - suave(0.5, 1.75, t)), mez(0, 1, suave(-0.05, 0.5, t)), 0, 0, 0];

export const glsl = `
float ladera(float X, float n) { return 1.34 - .66 * abs(X) - .10 * exp(-X * X * 6.) + .055 * sin(X * 2.3 + n) + .018 * sin(X * 7.1 + n * 3.); }
// granos sueltos, en tres profundidades: corren con la duna
float granos(vec2 p, float corre) { float s = 0.; for (int i = 0; i < 3; i++) { float z = 7. + 6. * float(i); vec2 q = vec2(p.x - corre * (.55 - .12 * float(i)) - t * .10, p.y + .05 * sin(p.x * 3. + t * 2. + float(i)) + t * .03 * D[1].x) * z + float(i) * 7.3, c = floor(q), h = az2(c); vec2 e = q - c - .2 - .6 * h; e.x /= 1. + min(abs(D[0].y) * .5, 3.); s += sua(.03 + .07 * h.x * h.x, .0, length(e)) * step(.80, az(c + 3.)) * (.5 + .5 * sin(t * (3. + 4. * h.x) + h.y * 6.3)); } return s; }
vec4 mezcla(vec2 u, float x) {
  vec2 p = (u - .5) * vec2(aC, 1.); float s = D[0].x, v = min(abs(D[0].y) * .006, .024) * (seg < 0. ? 1. : sua(1.1, .3, seg)), k = D[0].z, noche = D[1].x;
  vec3 c = vec3(0); for (int i = 0; i < 8; i++) { vec2 w = u + vec2((float(i) + az(u * 611. + t)) / 8. - .5, 0.) * v; c += seg < 0. ? vA(w) : vB(w); } c /= 8.;
  float X = p.x - s, h = ladera(X, 1.), d = p.y - h, f = .012 + v * .5;
  // la arena que se lleva el viento por encima de la arista
  vec2 q = vec2(p.x * 1.6 - s * 1.7 - t * .9, d * 5.); float humo = fb(q) * fb(q * vec2(2.2, 1.6) + 4.) * 2.4 * exp(-max(d, 0.) * 6.5) * step(-.05, d) * D[0].w; vec3 dia = vec3(1., .74, .44), luna = vec3(.42, .50, .72);
  c = mix(c, mix(dia, luna * .55, noche) * (.65 + .5 * humo), clamp(humo * .85, 0., .8));
  // la duna, en sombra: rizos que se adivinan y un filo de luz en la arista
  float rizo = sin((X * .9 + d * 3.2 + .22 * fb(vec2(X * 2., d * 3.))) * 46.) * .5 + .5; vec3 som = mix(vec3(.150, .088, .060), vec3(.040, .050, .088), k); som *= .72 + .20 * rizo * exp(-max(-d - .02, 0.) * 2.2) + .35 * fb(vec2(X * 1.4, d * 2.5)); som += mix(dia, luna, k) * exp(-abs(d + .012) * 34.) * .30;
  som += mix(vec3(.10, .055, .03), vec3(.012, .016, .03), k) * exp(d * 2.6);
  c = mix(c, som, sua(f, -f, d));
  // otra más cerca, casi negra, que pasa más deprisa
  float X2 = p.x - s * 1.45 + .2, d2 = p.y - ladera(X2 * .8, 4.) + .62, f2 = .05 + v; c = mix(c, som * .42, sua(f2, -f2, d2));
  float g = granos(p, s) * D[0].w; c += mix(vec3(1., .78, .45), vec3(1., .46, .14) * 1.7, noche) * g * (.55 + .45 * noche); return opaco(c); }`;
