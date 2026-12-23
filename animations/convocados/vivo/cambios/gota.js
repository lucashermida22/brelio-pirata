// De Alex al mundo de cubos: el dragón salta del agua hacia la pantalla y lo deja todo perdido. El agua sube con él y, justo arriba, el tiempo se para. Una de las gotas cuelga delante de la cámara y la cámara le da la vuelta; dentro de la gota, del revés como en las de verdad,
// ya se ve el otro mundo. La gota se cuadra, la cámara la atraviesa dando media vuelta y al otro lado el agua del estanque, en bloques, también está parada en el aire. Y el tiempo arranca.
//   Técnica: tiempo parado con la cámara en marcha (Matrix), encaje de forma (gota y cubo) y un único giro que empieza en una escena y acaba en la otra.
import { suave, frena, golpe, orbita, empuja, mez } from './util.js';

export const antes = 3.1, tras = 2.6, sueltaA = 0.15;
const PARA = [-3.1, -2.1], CUADRA = [-1.35, -0.75], ENTRA = [-0.85, 0.12], ARRANCA = [0.75, 1.5], QUIETO = 0.32;
export const SALTA = -2.85;      // el segundo en que el dragón sale del agua
const rampa = (a, b, t) => { const d = b - a, x = Math.min(d, Math.max(0, t - a)); return x * x / (2 * d) + Math.max(0, t - b); };      // segundos que corre un reloj que arranca poco a poco entre a y b

export const relojA = (t) => t - rampa(...PARA, t);
export const relojB = (t) => QUIETO + 0.55 * rampa(...ARRANCA, t);

const vuelta = (t) => 0.30 * suave(-2.9, 0.9, t);      // un solo giro para las dos cámaras
export const camaraA = (t, c) => empuja(orbita(c, 3.2, vuelta(t)), 0.5 * suave(-1.0, 0.1, t));
export const camaraB = (t, c) => { const q = orbita(c, 24, vuelta(t) - 0.30); return { ...empuja(q, -5 * (1 - frena(-0.6, 1.5, t))), giro: (c.giro || 0) + Math.PI * (1 - suave(-0.75, 0.75, t)), fov: c.fov * (1 + 0.22 * (1 - suave(-0.3, 1.1, t))) }; };

// por fotograma: [distancia, altura, cuadrada, giro], [entra, empuje, luz, sale]
export function datos(t) {
  // sale despedida del agua y se queda parada en lo más alto, que es donde una gota se para de verdad
  const cae = -0.86 * (1 - frena(SALTA, -1.75, t)), d = mez(mez(15, 8.2, suave(-2.7, -0.9, t)), 0.8, suave(...ENTRA, t) ** 1.6);
  return [d, cae + 0.012 * Math.sin(t * 1.7) * suave(-1.7, -1.2, t), suave(...CUADRA, t) + 0.16 * golpe(CUADRA[1], t, 6) * Math.sin((t - CUADRA[1]) * 24), vuelta(t) * 3.4 + 0.5 * suave(-1.35, 0, t), suave(-0.42, 0.02, t), golpe(-0.05, t, 4), suave(-2.6, -1.6, t), suave(0.3, 1.0, t), frena(SALTA, -1.7, t), suave(SALTA, SALTA + 0.12, t), golpe(SALTA, t, 2.6), 0];
}

export const glsl = `
const float F = 1.25;
float forma(vec3 p, float c) { vec3 q = abs(p) - .70; float cubo = length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - .07; return mix(length(p) - 1., cubo, c); }
vec3 normal(vec3 p, float c) { vec2 e = vec2(.004, 0); return normalize(vec3(forma(p + e.xyy, c) - forma(p - e.xyy, c), forma(p + e.yxy, c) - forma(p - e.yxy, c), forma(p + e.yyx, c) - forma(p - e.yyx, c))); }
mat3 giro(float a, float b) { float c = cos(a), s = sin(a), d = cos(b), e = sin(b); return mat3(c, 0, -s, 0, 1, 0, s, 0, c) * mat3(1, 0, 0, 0, d, e, 0, -e, d); }
// gotas pequeñas, repartidas en profundidad: al dar la vuelta, las de cerca corren más. Son lentes: enseñan el fondo del revés
vec3 sueltas(vec3 col, vec2 p, float cuad, float gira, float visto) { float sube = D[2].x;
  for (int i = 0; i < 54; i++) { vec2 h = az2(vec2(float(i) * 3.7, 2.)); float z = mix(.55, 2.4, az(vec2(float(i), 9.))), R = .011 * (.6 + h.y) / z; vec2 c = vec2((h.x - .5) * 2.6 - (gira - .5) * .62 / z, (az(vec2(float(i), 5.)) - .5) * 1.15);
    c = mix(vec2(c.x * .22 + .12, -.24 - .10 / z), c, vec2(pow(sube, .8), sube)); R *= mix(1.9, 1., sube);      // todas salen del mismo sitio: donde el dragón ha roto el agua
    vec2 q = (p - c) / R; q.y /= 1. + 2.2 * (1. - sube) * sua(0., .2, sube); float e = mix(2., 7., clamp(cuad, 0., 1.)), l = pow(pow(abs(q.x), e) + pow(abs(q.y), e), 1. / e); if (l > 1.3 || length(c) < .2 || length(c - vec2(-.29, -.10)) < .10) continue;
    vec3 g = vAl(vec2(c.x / aC, c.y) + .5 - q * vec2(.10 / aC, .10), 3.); g = g * 1.35 + .5 * sua(.35, 0., length(q - vec2(-.35, .4))) + .05; g *= 1. - .55 * sua(.65, 1., l); col = mix(col, g, sua(1.12, .9, l) * visto * sua(2.4, 1.6, z)); }
  return col; }
// la cortina de agua que levanta al salir: hilos que suben, se abren y se deshacen en gotas
vec3 salpica(vec3 col, vec2 p, vec2 u) { float k = D[2].z * D[2].y, a = D[2].x; if (k < .01) return col; vec2 q = p - vec2(.12, -.34); float an = atan(q.x, q.y + .12), r = length(q * vec2(1., .8)) / (.16 + .95 * a);
  float hilo = fb(vec2(an * 9., r * 2.2 - a * 3.)) * .65 + .35 * fb(vec2(an * 34., r * 5. - a * 7.)), m = sua(1.05, .55, r) * sua(1.25, .5, abs(an)) * sua(.38 + .30 * a, .72 + .22 * a, hilo + .25 * (1. - r)) * k;
  vec2 e = vec2(.004, 0.); float b = fb((p + e) * 26.) - fb((p - e) * 26.); vec3 agua = vAl(u + vec2(b * .5, hilo * .10 - .05), 2.) * 1.5 + vec3(.16, .19, .23) * hilo; return mix(col, agua, min(m * 1.25, .92)); }
vec4 mezcla(vec2 u, float s) {
  float D0 = D[0].x, cu = D[0].z, gi = D[0].w, den = D[1].x, emp = D[1].y, foco = D[1].z; vec2 p = (u - .5) * vec2(aC, 1.);
  if (den > .999) { vec2 d = u - .5; vec3 b = vec3(0); for (int i = 0; i < 10; i++) b += vB(.5 + d * (1. - .10 * emp * (float(i) + az(u * 911. + s)) / 10.)); return vec4(b / 10., 1); }
  vec3 fondo = vAl(u, 3.2 * foco * sua(0., .28, length(p)));      // el foco pasa de Alex a la gota
  fondo *= 1. - .22 * foco; fondo = salpica(fondo, p, u); fondo = sueltas(fondo, p, cu, gi, D[2].y);
  vec3 ro = vec3(0, -D[0].y * D0 / F, D0), rd = normalize(vec3(p, -F)); mat3 M = giro(gi, .20 * cu); float b = dot(ro, rd), h = b * b - dot(ro, ro) + 2.1; vec3 col = fondo;
  float cerca = sua(2.6, 1.0, D0);
  if (h > 0.) {
    float d = max(-b - sqrt(h), 0.), m = 1e3, dm = d; bool da = false; vec3 q;
    for (int i = 0; i < 44; i++) { q = (ro + rd * d) * M; float f = forma(q, cu); if (f < m) { m = f; dm = d; } if (f < .0015) { da = true; break; } d += f * .92; if (d > -b + 2.) break; }
    float borde = 1. - sua(0., .0022 * D0, m);
    if (da || borde > 0.) {
      q = (ro + rd * dm) * M; vec3 n = M * normal(q, cu), w = ro + rd * dm; float mira = max(dot(n, -rd), 0.), filo = pow(1. - mira, 3.);
      vec2 dentro = w.xy * mix(.42, .5, cu) + n.xy * .13; vec3 c;      // lo que se ve por dentro: el otro mundo entero, encogido
      for (int i = 0; i < 3; i++) { float k = 1. + (float(i) - 1.) * .035 * (1. - mira) * (1. - cerca); vec2 v = mix(.5 + dentro * vec2(1. / aC * 1.45, 1.) * k, u, max(cerca, den)); c[i] = vBl(v, mix(1.4, 0., cerca))[i]; }
      c = mix(c, c * vec3(.80, .95, 1.10) + vec3(.01, .03, .05), .8 * (1. - cerca));
      vec3 cara = abs(q); vec2 t = cara.z > cara.x && cara.z > cara.y ? q.xy : cara.x > cara.y ? q.zy : q.xz; c *= 1. + .10 * cu * (1. - cerca) * (az(floor((t + 1.) * 10.)) - .5);      // los dieciséis cuadritos de un bloque
      vec3 fuera = vAl(u + n.xy * vec2(.32 / aC, .32), 2.); float r = .03 + .75 * filo; c = mix(c, fuera * 1.5 + .03, r * (1. - cerca));
      vec3 l = normalize(vec3(-.45, .7, .6)); c += (vec3(1., .86, .62) * pow(max(dot(reflect(rd, n), l), 0.), 90.) * 1.6 + vec3(.55, .75, 1.) * pow(max(dot(reflect(rd, n), normalize(vec3(.7, -.35, .45))), 0.), 30.) * .35) * (1. - cerca);
      c *= 1. - .5 * sua(.25, 0., mira) * (1. - cu) * (1. - cerca);
      col = mix(col, c, da ? 1. : borde);
    }
  }
  if (den > 0.) col = mix(col, vB(u), den * sua(1.5, .9, D0));
  return vec4(col, 1);
}`;
