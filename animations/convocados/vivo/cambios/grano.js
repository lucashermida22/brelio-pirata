// Del desierto al pueblo de Alex: un grano de arena sube de la duna y la cámara se le pega hasta que no se ve otra cosa. Dentro, la luz del atardecer se va apagando y se encienden los farolillos;
// cuando la cámara lo suelta, el grano está donde estaba, en el centro, cayendo sobre el pueblo de noche.
//   Técnica: macro (como el viaje de escalas de Powers of Ten): el objeto no se mueve de la pantalla y cambia el mundo que tiene detrás mientras lo tapa entero.
import { suave, frena, golpe, empuja, cabeza, sube, mez } from './util.js';

export const antes = 2.7, tras = 2.9, sueltaA = 0.6, cogeB = -0.6;
const PEGA = [-2.2, -0.35], SUELTA = [0.35, 2.1], CERCA = 1.17;

export const relojA = (t) => 0.5 * t, relojB = (t) => 0.55 * Math.max(0, t);
export const camaraA = (t, c) => empuja(cabeza(c, 0, 0.10 * suave(-2.6, -0.4, t)), 6 * suave(-2.4, 0, t));
export const camaraB = (t, c) => { const k = 1 - frena(0, 2.8, t); return sube(cabeza(c, 0.16 * k, -0.34 * k), 13 * k); };

const lejos = (t) => (t < 0 ? 1 / mez(1 / 95, 1 / CERCA, suave(...PEGA, t) ** 2.2) : 1 / mez(1 / CERCA, 1 / 85, 1 - (1 - suave(...SUELTA, t)) ** 2.2));
// por fotograma: [distancia, noche, giro, desenfoque], [visto, chispa, sube, corte]
export const datos = (t) => [lejos(t), suave(-0.55, 0.55, t), 0.55 * t + 0.35 * Math.sin(t * 0.9), t < 0 ? suave(-2.2, -0.7, t) : 1 - suave(0.8, 2.2, t), suave(-2.7, -2.2, t) * (1 - suave(2.2, 2.85, t)), golpe(-2.1, t, 3) + golpe(1.9, t, 3), 0.20 * (1 - frena(-2.7, -1.3, t)), t < 0 ? 0 : 1];

export const glsl = `
const float F = 1.25;
mat3 giro(float a, float b) { float c = cos(a), s = sin(a), d = cos(b), e = sin(b); return mat3(c, 0, -s, 0, 1, 0, s, 0, c) * mat3(1, 0, 0, 0, d, e, 0, -e, d); }
const vec3 CARA[8] = vec3[8](vec3(.93, .30, .21), vec3(-.35, .90, .26), vec3(.18, -.33, .93), vec3(.62, .60, -.51), vec3(-.70, .33, .63), vec3(.44, -.72, .54), vec3(.80, -.15, -.58), vec3(-.10, .72, .69));
// un cristal es lo que queda entre ocho pares de planos: por dónde entra el rayo, por dónde sale, y con qué cara
bool cristal(vec3 o, vec3 d, out float a, out float b, out vec3 na, out vec3 nb, out float otra) { a = -1e5; b = 1e5; otra = -1e5; na = nb = vec3(0, 0, 1);
  for (int i = 0; i < 8; i++) { vec3 n = normalize(CARA[i]); float w = .86 + .16 * fract(float(i) * .618), q = dot(n, d), e = dot(n, o); if (abs(q) < 1e-5) continue; float x = (-w - e) / q, y = (w - e) / q; vec3 m = -n; if (x > y) { float z = x; x = y; y = z; m = n; }
    if (x > a) { otra = a; a = x; na = m; } else otra = max(otra, x); if (y < b) { b = y; nb = -m; } } return a < b; }
vec3 fuera(vec2 v, float n, float noche) { return mix(vAl(v, n), vBl(v, n), noche); }
vec4 mezcla(vec2 u, float s) {
  float D0 = D[0].x, noche = D[0].y, foco = D[0].w, visto = D[1].x; vec2 p = (u - .5) * vec2(aC, 1.); p.y += D[1].z * .5; bool esB = D[1].w > .5;
  vec3 col = esB ? vBl(u, 3.4 * foco) : vAl(u, 3.4 * foco); col *= 1. - .18 * foco;
  // otros granos que van con él, desenfocados
  vec3 oro = mix(vec3(1., .74, .38), vec3(1., .70, .36), noche);
  for (int i = 0; i < 22; i++) { vec2 h = az2(vec2(float(i) * 5.1, 8.)); float z = .35 + 1.6 * az(vec2(float(i), 3.)); vec2 c = vec2((h.x - .5) * 2.4 + .05 * sin(s * .8 + float(i)), (fract(h.y + s * .05 / z) - .5) * 1.4) / mix(1., z, .4); float R = mix(.0025, .016 / z, foco), d = length(p - c); if (d > R * 1.2) continue;
    col += oro * sua(R * 1.12, R * .85, d) * mix(.75, .22, foco) * visto * sua(0., .25, length(c)); }
  vec3 ro = vec3(0, 0, D0), rd = normalize(vec3(p, -F)); mat3 M = giro(D[0].z, .4 + D[0].z * .6); float a, b, otra; vec3 na, nb; bool da = cristal(ro * M, rd * M, a, b, na, nb, otra);
  float brillo = visto * sua(5., 20., D0); vec2 l = abs(p); col += oro * brillo * (.0010 / (dot(p, p) + .0007) * .55 + .35 * sua(.10, 0., l.x) * sua(.0022, 0., l.y) + .35 * sua(.10, 0., l.y) * sua(.0022, 0., l.x));      // de lejos es una chispa
  if (da) { vec3 w = ro + rd * a, q = w * M, n = na; float cerca = sua(6., 1.3, D0);
    // la piel del grano: gastada, con picaduras y rayas; solo se ve pegándose
    vec2 f = abs(n.x) > abs(n.y) && abs(n.x) > abs(n.z) ? q.yz : abs(n.y) > abs(n.z) ? q.xz : q.xy; float e = .012, b0 = fb(f * 5.) + .35 * fb(f * 10.), bx = fb((f + vec2(e, 0)) * 5.) + .35 * fb((f + vec2(e, 0)) * 10.), by = fb((f + vec2(0, e)) * 5.) + .35 * fb((f + vec2(0, e)) * 10.);
    vec3 t1 = normalize(cross(n, abs(n.y) < .9 ? vec3(0, 1, 0) : vec3(1, 0, 0))), t2 = cross(n, t1), nn = normalize(n + .013 * cerca * (t1 * (b0 - bx) + t2 * (b0 - by)) / e); vec3 N = M * nn, S = M * nb; float mir = max(dot(N, -rd), 0.), filo = pow(1. - mir, 4.);
    // lo que se ve a través: el mundo doblado por las dos caras, con un poco de arcoíris en los cantos
    vec3 c; for (int i = 0; i < 3; i++) { float k = 1. + (float(i) - 1.) * .06; c[i] = fuera(.5 + (p * .55 + (N.xy * .34 + S.xy * .20) * k) / vec2(aC, 1.), 1.6, noche)[i]; }
    float largo = clamp((b - a) * .5, 0., 1.); vec3 ambar = mix(vec3(1.12, .80, .46), vec3(1.05, .82, .60), noche); c = c * mix(vec3(1.15), ambar, largo) * 1.35 + mix(vec3(.13, .065, .02), vec3(.045, .03, .03), noche) * largo;
    c = mix(c, fuera(.5 + N.xy * .42, 3., noche) * 1.5, .06 + .7 * filo);
    vec3 luz = mix(normalize(vec3(-.6, .35, .7)), normalize(vec3(.5, -.2, .8)), noche), rf = reflect(rd, N); c += mix(vec3(1., .80, .5), vec3(1., .62, .3), noche) * (pow(max(dot(rf, luz), 0.), 40.) * 1.1 + pow(max(dot(reflect(rd, M * n), luz), 0.), 6.) * .16);
    float canto = sua(.05, 0., a - otra) ; c += oro * canto * .22 * cerca; c *= .86 + .28 * b0 * cerca; vec2 ch = floor(f * 26.); c += oro * step(.985, az(ch + floor(dot(n, vec3(9., 5., 3.))))) * pow(max(sin(s * 3. + az(ch) * 40.), 0.), 6.) * cerca * sua(.5, .1, length(fract(f * 26.) - .5)) * 1.1;
    c = mix(c, oro * (.35 + 1.5 * lum(c)), .85 * sua(3., 11., D0));      // y de lejos, oro
    float orilla = sua(0., .0035 * D0, b - a); col = mix(col, c, orilla * visto); }
  return vec4(col, 1); }`;
