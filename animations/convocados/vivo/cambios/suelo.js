// De Pol a Joan: la torre se ha caído y queda el agujero. El dragón se tira y la cámara detrás: hierba, tierra, piedra, la última roca, un portal morado, y entra en el Nether por el techo, encima de Joan.
//   Técnica: atravesar el suelo en una sola toma (como en La habitación del pánico): la caída no se corta, solo cambia lo que hay en las paredes.
import { suave, frena, golpe, cabeza, sube, prisa, topa } from './util.js';

export const antes = 1.9, tras = 2.7, sueltaA = -0.55, cogeB = 0.05;
export const HONDO = 46;      // metros de pozo; el suelo del otro mundo, al final
const ABRE = -1.35, DENTRO = -0.62, FONDO = 0.62;
// metros caídos: se asoma despacio, cae cada vez más rápido y llega con todo
const caida = (t) => (t < DENTRO ? -9 * (1 - suave(ABRE - 0.5, DENTRO + 0.75, t) / suave(ABRE - 0.5, DENTRO + 0.75, DENTRO)) : HONDO * (0.36 * ((t - DENTRO) / (FONDO - DENTRO)) + 0.64 * ((t - DENTRO) / (FONDO - DENTRO)) ** 2));

const relojA = (t) => 0.35 * t, relojB = (t) => 0.75 * Math.max(0, t - 0.35);
export const camaraA = (x, c, t) => { const k = suave(-1.9, -0.55, t); return { ...sube(cabeza(c, 0, -1.6 * k), 1.6 * Math.sin(Math.PI * suave(-1.9, -0.9, t)) - 5 * k * k), giro: (c.giro || 0) + 0.18 * k }; };
export const camaraB = (x, c, t) => { const k = 1 - suave(0.55, 2.2, t), a = 1 - frena(FONDO - 0.05, 1.7, t); return { ...sube(cabeza(c, 0, -1.25 * k), 1.7 * a + 0.10 * golpe(1.35, t, 6) * Math.sin((t - 1.35) * 22)), giro: (c.giro || 0) - 0.18 * k, fov: c.fov * (1 + 0.25 * k) }; };

// el dragón: metros que nos saca. Entra antes, y al final se nos va
const delante = (t) => 5.5 + 26 * suave(-0.1, 0.62, t) - 14 * (1 - suave(-1.75, -0.8, t));
// por fotograma: [metros, metros por fotograma, giro, luz de portal], [tapa abierta, sacudida, dragón por delante, ladeo del dragón]
export function datos(t) { const h = caida(t); return [h, topa(prisa(caida, t) / 60, 0, 3), 0.5 * suave(-1.0, 0.9, t) - 0.25, golpe(0.18, t, 5) * (t < 0.18 ? 0 : 1), suave(ABRE, ABRE + 0.35, t), golpe(DENTRO, t, 6) * Math.sin(t * 60) * 0.006, delante(t), Math.sin(t * 7) * 0.22]; }

export const glsl = `
const float F = 1.05, HONDO = ${HONDO.toFixed(1)};
// los bloques, dibujados aquí cuadrito a cuadrito: v en bloques, h la profundidad
vec3 bloque(vec2 v, float h, out float luz) { vec2 b = floor(v), px = floor(fract(v) * 16.); float n = az(px + b * 17.3), g = az(floor(px / 2.) + b * 9.1), de = az(b + 3.3); luz = 0.; vec3 c;
  if (h < 1.) { float borde = 3. + floor(3. * az(vec2(px.x, b.x))); c = px.y > 15. - borde ? vec3(.36, .60, .20) * (.8 + .35 * n) : vec3(.47, .33, .22) * (.75 + .4 * g); }
  else if (h < 5.) c = vec3(.47, .33, .22) * (.70 + .30 * g + .18 * n);
  else if (h < 19.) { c = vec3(.47) * (.78 + .22 * g + .10 * n); if (de > .80) { float m = step(.60, az(floor(px / 3.) + b * 5.)); vec3 o = de > .95 ? vec3(.35, .95, .92) : de > .90 ? vec3(1., .82, .28) : de > .85 ? vec3(.88, .66, .52) : vec3(.12); c = mix(c, o * (.75 + .4 * n), m); luz = m * step(.90, de) * .25; } }
  else if (h < 22.) c = vec3(.30) * (.35 + 1.1 * step(.5, g) * n + .25 * n);
  else if (h < 27.) { float o = sin(px.x * .55 + h * 2. + seg * 5.) + sin(px.y * .7 - seg * 7. + px.x * .3); c = mix(vec3(.22, .03, .48), vec3(.78, .36, 1.), sua(-.6, 1.8, o) * .8 + .2 * n); luz = .8; }
  else { c = vec3(.45, .13, .12) * (.55 + .5 * g + .25 * n); if (de > .91) { c = mix(vec3(.62, .38, .18), vec3(1., .86, .50), step(.45, g)); luz = .9; } else if (de < .10) c = vec3(.24, .16, .14) * (.7 + .5 * n); }
  float bo = step(px.x, .5) + step(px.y, .5); c *= 1. - .16 * min(bo, 1.); return c * (.86 + .26 * de); }
// el dragón visto desde atrás, en cubos y con las alas recogidas: x e y en cuadritos de su cuerpo. Devuelve tapa y tono
vec2 bicho(vec2 q, float bate) { vec2 g = floor(q * 6.5) + .5, a = abs(g); float cu = step(a.x, 2.) * step(a.y, 2.), cola = step(a.x, 1.) * step(a.y, 1.), pata = step(2., a.x) * step(a.x, 3.) * step(-3., g.y) * step(g.y, -1.);
  float y = 2.5 + bate * 1.6 - abs(a.x - 4.5) * .55, al = step(2., a.x) * step(a.x, 9.) * step(g.y, y) * step(y - 3.2, g.y), hueso = al * step(y - 1., g.y); return vec2(max(max(cu, pata), al), cola > .5 ? 1.15 : cu > .5 ? .62 : hueso > .5 ? .80 : al > .5 ? 1.35 : .5); }
vec3 pozo(vec2 p, float h, float an, vec2 u, bool cerca) {
  vec3 d = vec3(gira(p, an), F); vec2 o = vec2(.22, -.12) * sua(0., 8., h) * sua(HONDO, HONDO - 14., h);
  if (h < 0.) { vec2 q = o + d.xy * (-h / F); float m = max(abs(q.x), abs(q.y)); vec2 w = floor(q * 1.), z = abs(q); if (m > mix(0., 1.5, D[1].x)) { vec3 a = vA(u); return a * (1. - .5 * sua(2.3, 1.5, m) * D[1].x); } }
  vec2 k = (sign(d.xy) * 1.5 - o) / d.xy; float T = min(k.x, k.y), y = h + T * F; float yd = h + D[1].z; if (yd > 0. && yd < y && yd > h + .3) { vec2 b = bicho(gira(o + d.xy * (D[1].z / F) - vec2(.05, 0.), D[1].w) , sin(seg * 13.)); if (b.x > .5) return (b.y > 1.2 ? vec3(.40, .15, .10) : vec3(.36, .24, .17)) * b.y * (1.1 * exp(-yd * .10) + .5 + vec3(.5, .2, .9) * exp(-abs(yd - 24.5) * .25)); }
  if (HONDO < y) return vB(u); if (y < 0.) y = 0.;
  vec2 q = o + d.xy * T; float a = k.x < k.y ? q.y : q.x, lado = k.x < k.y ? (d.x > 0. ? 7. : 21.) : (d.y > 0. ? 35. : 49.), luz; vec3 c = bloque(vec2(a + 1.5 + lado, -y), y, luz); float r = T * F;
  float dia = exp(-y * .16) * .9, abajo = sua(24., 44., y) * .75, morado = exp(-abs(y - 24.5) * .32); vec3 L = vec3(1., .96, .88) * dia + vec3(1., .45, .22) * abajo + vec3(.62, .28, 1.) * morado * .9 + vec3(1., .82, .6) * .55 / (1. + r * r * .05);
  L *= k.x < k.y ? .92 : .74; c = c * mix(L, vec3(1.25), luz); return mix(c, mix(vec3(.05, .05, .07), vec3(.30, .05, .03), sua(20., 34., y)), 1. - exp(-r * .035)); }
vec4 mezcla(vec2 u, float s) {
  float h = D[0].x, v = D[0].y; vec2 p = (u - .5) * vec2(aC, 1.) + D[1].y; if (h >= HONDO) { vec3 b = vec3(0); float e = .10 * sua(.45, 0., s - .62); for (int i = 0; i < 10; i++) b += vB(.5 + (u - .5) * (1. - e * (float(i) + az(gl_FragCoord.xy)) / 10.)); return vec4(b / 10., 1); }
  vec3 c = vec3(0); float d = az(gl_FragCoord.xy * .7); for (int i = 0; i < 8; i++) c += pozo(p, h + v * .6 * (float(i) + d) / 8., D[0].z, u, false); c /= 8.;
  c = mix(c, vec3(.70, .34, 1.), .38 * D[0].w); return vec4(c, 1); }`;
