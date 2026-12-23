// Lo que comparten las piezas del túnel: la curva, el estado de la partida y cómo se ilumina la lana.
// Lo suma cada pieza a su código, no la zona: así no choca con los nombres de las piezas de otros (Brinco).
import { DESDE, TABLA } from './forma.js';

/** Datos del túnel en este fotograma. Cada pieza los declara en el grupo que tenga libre. */
export const estado = (grupo) => /* wgsl */`
struct Tunel {
  d: vec4f,      // metros recorridos, los del fotograma anterior, hasta dónde llega lo tejido y hasta dónde llegaba
  a: vec4f,      // media anchura, columnas, largo de cada vuelta, locura (0 a 1)
  c: vec4f,      // segundo, el anterior, cuántos colores hay, cuánta lana lleva (0 a 1)
  yo: vec4f,     // Brinco: lado, alto sobre la pista; y los del fotograma anterior
  cae: vec4f,    // última caída: metro, lado, segundos que han pasado, fuerza
  cola: vec4f, colaP: vec4f,      // punta de la cola, ahora y antes
  fin: vec4f,    // dónde acaba la carretera, y cuánto tira el hilo del borde (con signo)
  col: array<vec4f, 6>,
};
@group(${grupo}) @binding(0) var<uniform> T: Tunel;
struct Ahora { d: f32, frente: f32, t: f32, lado: f32, alto: f32, cola: vec3f, cae: f32 };
fn ahora() -> Ahora { return Ahora(T.d.x, T.d.z, T.c.x, T.yo.x, T.yo.y, T.cola.xyz, T.cae.z); }
fn antes() -> Ahora { return Ahora(T.d.y, T.d.w, T.c.y, T.yo.z, T.yo.w, T.colaP.xyz, T.cae.z - (T.c.x - T.c.y)); }
// la carretera cede bajo el peso, tiembla al caer y, cuanto más loca, más ondea por delante
fn cede(d: f32, x: f32, A: Ahora) -> f32 {
  let q = vec2f(d - A.d, x - A.lado); let l = length(q); var y = -.20 * exp(-l * l * .28) * smoothstep(1.2, 0., A.alto);
  let k = length(vec2f(d - T.cae.x, x - T.cae.y)); y += T.cae.w * .34 * exp(-A.cae * 2.6) * sin(k * 1.3 - A.cae * 13.) * exp(-k * .13) * step(k, A.cae * 14.);
  let v = smoothstep(9., 34., d - A.d); y += v * (.16 + .75 * T.a.w) * (sin(d * .27 - A.t * 2.1) + .5 * sin(d * .43 + x * .5 + A.t * 1.6)); return y;
}
`;

export const COMUN_TUNEL = /* wgsl */`
struct Eje { p: vec3f, t: vec3f, n: vec3f, r: vec3f };
fn fila(i: u32) -> vec3f { return vec3f(datosZona[i], datosZona[i + 1u], datosZona[i + 2u]); }
fn eje(d: f32) -> Eje {
  let x = clamp(d + ${-DESDE}., 0., ${TABLA.length / 9 - 1.01}); let i = u32(x) * 9u; let k = fract(x); var e: Eje;
  // entre metro y metro, una curva con las dos direcciones, no una recta: si no, se notan las esquinas
  let a = fila(i); let b = fila(i + 9u); let ta = fila(i + 3u); let tb = fila(i + 12u); let k2 = k * k; let k3 = k2 * k;
  e.p = a * (2. * k3 - 3. * k2 + 1.) + ta * (k3 - 2. * k2 + k) + b * (3. * k2 - 2. * k3) + tb * (k3 - k2);
  e.t = normalize(mix(ta, tb, k)); let n = mix(fila(i + 6u), fila(i + 15u), k); e.n = normalize(n - e.t * dot(n, e.t)); e.r = cross(e.t, e.n); return e;
}
fn ruidoS(p: vec3f) -> vec4f { return textureSampleLevel(tRui, sRep, p, 0.); }
fn uvDe(s: vec4f) -> vec2f { return s.xy * M.tam.zw; }
// el espacio no tiene suelo ni cielo: la luz de alrededor es la nebulosa, muy difuminada, y un poco de blanco para que los colores sigan siendo los suyos
fn espacio(N: vec3f) -> vec3f { return mix(cielo(N, 7.) * 1.8, vec3f(.50, .44, .58), .5) * .85; }
// Lana: la luz entra un poco por detrás, y de refilón se enciende la pelusa
fn lana(base: vec3f, N: vec3f, V: vec3f, oc: f32, so: f32) -> vec3f {
  let nl = dot(N, M.sol.xyz); let w = sat((nl + .38) / 1.38); let nv = sat(dot(N, V)); let pel = pow(1. - nv, 3.); let am = espacio(N) * oc;
  var c = base * (ESOL * w * w * mix(.25, 1., so) + am); let contra = pow(sat(dot(-V, M.sol.xyz) * .5 + .5), 3.);
  c += (base * .75 + .05) * pel * (ESOL * (.12 + .55 * contra) * mix(.4, 1., so) + am * .9); return c;
}
// Punto liso visto de frente, para lo que no lleva hebras de verdad: altura (0 a 1) y pendiente. Una vuelta por unidad.
fn punto1(q: vec2f) -> f32 { let f = fract(q) - vec2f(.5, 0.); let x = abs(f.x); var h = 0.; for (var k = -1; k <= 1; k++) { let y = f.y - f32(k); let u = clamp(y * .72 + x * .2, 0., 1.); let c = vec2f(.06 + .33 * u, u * 1.35 - .1); let l = length((vec2f(x, y) - c) * vec2f(1., .55)); h = max(h, sqrt(sat(1. - l * l / (.20 * .20))) * (1. - .35 * abs(u - .5))); } return h; }
fn punto(q: vec2f) -> vec3f { let e = .04; let h = punto1(q); return vec3f(h, punto1(q + vec2f(e, 0.)) - h, punto1(q + vec2f(0., e)) - h) / vec3f(1., e, e); }
`;
