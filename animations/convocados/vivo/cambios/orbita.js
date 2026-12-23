// De Mati a Lucas: el Stand empuja hacia arriba y no se para. La ciudad se hace pequeña, se cruzan las nubes, y el borde azul del mundo baja hasta quedarse justo donde está el de la Tierra que tiene Lucas detrás. Las nubes se abren y ahí está, sin un ruido.
//   Técnica: retroceso sin fin (como el arranque de Contact): cada capa que se atraviesa tapa la anterior, así que no hay corte que ver, y encaje de forma: un horizonte es el otro.
import { suave, frena } from './util.js';

const TIERRA = [-0.34, -4.5, 4.94];      // el horizonte en el primer plano de Lucas, medido en la imagen: centro y radio, en altos de pantalla. Si cambia ese plano, se mide otra vez
export const antes = 1.5, tras = 2.0, sueltaA = -0.25, cogeB = -0.35;

// por fotograma: [cuánto se aleja la ciudad, estela, nubes, cuánto llevan subiendo], [radio de la bola, altura de su centro, se ve, cuánto se han abierto las nubes], [centro de la bola a lo ancho, brillo del borde]
export function datos(t) {
  return [1 + 1.6 * suave(-1.5, -0.2, t) ** 2, 0.34 * suave(-1.4, -0.6, t) * (1 - suave(-0.1, 0.7, t)), suave(-1.15, -0.35, t), 1.4 * (t + 2) + 1.6 * suave(-1.3, 0.2, t), TIERRA[2], TIERRA[1] + 0.75 * (1 - frena(-0.3, 0.95, t)), suave(-0.35, -0.1, t), suave(0.35, 1.55, t), TIERRA[0], 1 - suave(0.9, 1.8, t), 0, 0];
}

export const glsl = `
// las nubes, vistas desde arriba mientras se alejan: tres capas, cada una más pequeña que la anterior
vec4 nubes(vec2 p, float sube, float hay) { vec3 c = vec3(0); float a = 0.;
  for (int i = 0; i < 4; i++) { float k = fract(sube * .5 + float(i) * .25), z = mix(.35, 3.6, k * k); vec2 q = p * z + az2(vec2(float(i), floor(sube * .5 + float(i) * .25))) * 40.; float n = fb(q * 1.7), d = sua(.62 - .40 * hay, .86 - .40 * hay, n) * sua(0., .22, k) * sua(1., .8, k) * hay;
    float luz = sua(-.10, .16, fb((q + vec2(-.09, .12)) * 1.7) - n); vec3 b = mix(vec3(.97, .965, .95), vec3(.52, .62, .80), luz); c = mix(c, b, d); a = max(a, d) + min(a, d) * (1. - max(a, d)); }
  return vec4(c, a); }
vec4 mezcla(vec2 u, float x) { float s = seg;
  vec2 p = (u - .5) * vec2(aC, 1.); float r = D[1].x, d = length(p - vec2(D[2].x, D[1].y)), ver = D[1].z, e = 2.5 / 1080.; vec3 c = vec3(0);
  float dentro = ver <= 0. ? 1. : sua(e, -e, d - r);
  if (dentro > 0.) {
    float j = az(gl_FragCoord.xy * .73); if (D[0].z < .999) { for (int i = 0; i < 14; i++) { float k = D[0].x * (1. + D[0].y * ((float(i) + j) / 14. - .5)); c += vA(.5 + (u - .5) * min(k, 1. + (k - 1.) * .25)); } c /= 14.; }
    vec4 n = nubes(p, D[0].w, D[0].z); float cubre = max(n.a, sua(.55, 1., D[0].z)); c = mix(c, mix(vec3(.80, .86, .94), n.rgb, n.a), cubre);
    // ya es una bola: el aire se espesa hacia el borde, y el lado de la noche se apaga
    float hondo = max(r - d, 0.), aire = exp(-hondo * 5.); c = mix(c, mix(c * vec3(.55, .74, 1.), vec3(.30, .60, 1.) * 1.1, aire), ver * (.35 + .65 * aire)); c *= mix(1., .42 + .58 * sua(-.9, .7, dot(p, vec2(-.6, .5))), ver); }
  // las nubes se abren, primero por el centro y por donde son más finas, y detrás está la noche de verdad
  float n = fb(p * 2.6 + vec2(3., s * .12)) * .7 + .3 * fb(p * 9.), abre = sua(n - .24, n + .24, D[1].w * 1.7 - .35 - .30 * length(p) * (1. - D[1].w)), otro = max(1. - dentro, abre);
  c *= 1. - .45 * D[1].w; if (otro > 0.) { vec3 b = vB(u); float f = abs(d - r); b += (vec3(.25, .55, 1.) * exp(-f * 22.) * .8 + vec3(.70, .88, 1.) * exp(-f * 110.) * .7) * ver * D[2].y; c = mix(c, b, otro); }
  return vec4(c, 1); }`;
