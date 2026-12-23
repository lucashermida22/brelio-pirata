// Pieza: el cencerro por dentro, los primeros metros del túnel. La pared es de bronce repujado y, según se avanza, se abre en hilos de lana que giran y se van.
import { COMUN_TUNEL, estado } from './comun.wgsl.js';
import { GRABADO } from './cencerro.js';

const TIRAS = 96, TRAMO = 110, DE = -26, A = 74;
const GARGANTA = COMUN_TUNEL + estado(1) + GRABADO + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) q: vec4f, @location(3) @interpolate(flat) c: vec3f, @location(4) m: vec2f, @location(5) x: vec3f, @location(6) t: vec3f };
struct Tira { p: vec3f, n: vec3f, x: vec3f };
// cada tira es un trozo de pared de 10π/${TIRAS} de vuelta; suelta: 0 pared, 1 hilo
fn suelta(d: f32, f: f32) -> f32 { return smoothstep(0., 1., (d - 7. - 9. * f) / 15.); }
fn tira(i: u32, d: f32, la: f32, t: f32) -> Tira {
  let a = azar(i + 61u); let s = suelta(d, a.x); let e = eje(d); let paso = 6.2831853 / ${TIRAS}.; let lj = max(d - 12., 0.);
  let g = (f32(i) + .5) * paso + s * (.10 * lj * (.55 + .6 * a.y) + .5 * sin(d * .16 + a.z * 6.3 - t * .9)) + t * .22 * s; let R = 6.7 + .35 * smoothstep(3., -12., d) + s * (1.6 * sin(d * .21 + a.w * 6.3 + t * .8) + lj * lj * .010 * (.4 + 1.2 * a.z));
  let an = mix(paso * R * .507, .10 + .10 * a.w, pow(s, .45)) * smoothstep(${A}., ${A - 18}., d); let u = la * an / R; let c = e.p + e.n * 2.5; var r: Tira;
  r.n = -(e.r * sin(g + u) + e.n * cos(g + u)); r.p = c - r.n * R; r.x = e.r * cos(g + u) - e.n * sin(g + u); return r;
}
@vertex fn vs(@builtin(vertex_index) k: u32, @builtin(instance_index) i: u32) -> V {
  let d = mix(${DE}., ${A}., f32(k >> 1u) / ${TRAMO}.); let la = f32(k & 1u) * 2. - 1.; let a = tira(i, d, la, T.c.x); let b = tira(i, d, la, T.c.y); let c = tira(i, d + .3, la, T.c.x); var v: V;
  v.p = a.p; v.n = a.n; v.x = a.x; v.t = normalize(c.p - a.p); v.s = M.vp * vec4f(a.p, 1.); v.m = vel(a.p, b.p); let z = azar(i + 61u); v.q = vec4f(d, la, suelta(d, z.x), f32(i)); v.c = select(T.col[i32(z.y * 97.) % i32(T.c.z)].rgb, vec3f(1., .50, .13), z.w > .62); return v;
}
@fragment fn fs(v: V) -> Sale {
  let V0 = normalize(M.cam.xyz - v.p); let z = dot(v.p - M.cam.xyz, M.f.xyz); let d = v.q.x; let s = v.q.z; let la = v.q.y; let paso = 31.415927 / ${TIRAS}.; let q = vec2f((v.q.w + .5 + la * .5) * paso, d * .86 + 26.); let N0 = normalize(v.n); let x = normalize(v.x); let t = normalize(v.t); let cer = sat(2. - z / 26.);
  // bronce: el mismo repujado que por fuera, repetido por la pared
  let qq = vec2f(q.x, q.y - floor(q.y / 9.) * 9.); let e = .03; let h = grabado(qq); let g = vec2f(grabado(qq + vec2f(e, 0.)) - h, grabado(qq + vec2f(0., e)) - h) / e; let ci = vec3f(cos(q.x * .2) * 5., sin(q.x * .2) * 5., q.y); let r1 = ruidoS(ci * .11); let r2 = ruidoS(ci * .62 + .3); let r3 = ruidoS(ci * vec3f(2.3, 2.3, .5) + .7);
  var N = normalize(N0 - (x * g.x + t * g.y) * .13 * cer + (x * (r1.a - .5) + t * (r1.b - .5)) * .5 + (x * (r2.a - .5) + t * (r2.b - .5)) * .22 * cer); let pul = sat(h + (r2.a - .5) * 1.5 + (r1.b - .5) + .15); let nv = sat(dot(N, V0)); let ru = mix(.5, .22, pul);
  var b = mix(vec3f(.17, .085, .035), vec3f(.95, .56, .20), pul * pul); b = mix(b, vec3f(.10, .24, .19), sat(1. - pul) * smoothstep(.48, .62, r3.b * .4 + r1.a * .6) * .8);
  // la luz viene de la salida y de los hilos que corren por la pared; el sol no entra hasta que la pared se abre
  let sal = eje(24.); let L = normalize(sal.p + sal.n * 3. - v.p); let le = 1. / (1. + pow(max(24. - d, 0.) / 13., 2.)); let hi = q.x * .2 * 3. - d * .32 + T.c.x * 2.6; let ola = pow(.5 + .5 * sin(hi), 6.); let ola2 = pow(.5 + .5 * sin(hi * 1.0 + 2.1 + d * .13), 10.); let cal = vec3f(1., .48, .14); let k1 = T.col[i32(v.q.w * .125) % i32(T.c.z)].rgb;
  var bro = b * (cal * 1.5 * le * sat(dot(N, L) + .15) + espacio(N) * .10 + cal * ola * .9 + k1 * ola2 * 1.6) + brillo(N, V0, L, ru, b) * vec3f(1., .62, .30) * 5. * le + brillo(N, V0, normalize(t + N0 * .6), ru + .1, b) * (cal * ola + k1 * ola2) * 5.; bro += entorno(b, ru, nv) * (cielo(reflect(-V0, N), 4.) * .9 + cal * .10) * (.25 + .75 * le);
  bro += (cal * ola * .5 + k1 * ola2) * h * .7;      // el dibujo se enciende al pasar la luz
  // hilo: lana encendida por dentro
  let no = normalize(N0 * sqrt(max(1. - la * la, .05)) + x * la); let f = abs(fract(la * 1. + d * 1.7) - .5) * 2.; let pul2 = pow(.5 + .5 * sin(d * .5 - T.c.x * 7. + v.q.w * 1.7), 6.); var hil = lana(v.c * (.55 + .5 * f), no, V0, .9, 1.) + (v.c * .9 + cal * .2) * (.25 + 2.4 * pul2);
  let k = smoothstep(.12, .55, s); let bor = smoothstep(.02, .16, s) * smoothstep(.55, .25, s); var c = mix(bro, hil, k) + cal * bor * (1.2 + 2. * r2.a) * smoothstep(.2, 1., abs(la) + r2.b * .5);      // el canto por donde se abre está al rojo
  return Sale(vec4f(conBruma(c, uvDe(v.s), z), 1.), vec4f(v.m, 1., 1.));
}`;

export async function creaGarganta(k, tunel) {
  const L = k.forma('b', 3), g = k.grupo(L, [tunel.u]), p = await k.pinta(GARGANTA, k.capa(k.L0, L), { n: 'garganta', pro: true, tira: true });
  return { nombre: 'garganta', opaco(q, f) { if (tunel.ve.d > A + 6) return; q.setPipeline(p); q.setBindGroup(1, g); q.draw((TRAMO + 1) * 2, TIRAS); f.cuenta(TRAMO * 2 * TIRAS); } };
}
