// El punto de cerca, con volumen: cada punto del suelo son dos hebras torcidas de tres cabos, con pelusa. Caen justo encima del dibujo del suelo (SUELO), en el mismo sitio y con el mismo color,
// así que al alejarse se funden con él. Se plantan solas por baldosas de 8 x 8 puntos alrededor de la cámara.
import { COMUN_PRADO } from './paisaje.wgsl.js';

export const PUNTADAS = COMUN_PRADO + /* wgsl */`
@group(2) @binding(0) var tAlt: texture_2d<f32>;      // alto, lado de la senda, pendiente
@group(2) @binding(1) var<storage, read> B: array<vec4f>;      // baldosas: primer punto (columna y vuelta), 1 si es de la senda
struct Ma { x0: f32, z0: f32, paso: f32, lejos: f32 };
@group(2) @binding(2) var<uniform> U: Ma;
@group(2) @binding(3) var<storage, read> Ej: array<vec4f>;      // eje de la senda, cada metro
override TR: u32 = 8u; override CA: u32 = 8u;      // trozos a lo largo y caras
struct V { @invariant @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) t: vec3f, @location(3) c: vec3f, @location(4) q: vec4f };      // q: torcido, largo, alto en la hebra, distancia
fn mapa(p: vec2f) -> vec3f { let q = (p - vec2f(U.x0, U.z0)) / U.paso; let i = clamp(vec2i(floor(q)), vec2i(0), vec2i(textureDimensions(tAlt)) - 2); let f = fract(q); let a = textureLoad(tAlt, i, 0); let b = textureLoad(tAlt, i + vec2i(1, 0), 0); let c = textureLoad(tAlt, i + vec2i(0, 1), 0); let d = textureLoad(tAlt, i + vec2i(1, 1), 0); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y).xyz; }
fn eje(z: f32) -> f32 { let q = max(z - U.z0, 0.); let i = u32(floor(q)); return mix(Ej[i].x, Ej[i + 1u].x, fract(q)); }
const CARAS = array<vec2f, 6>(vec2f(0., 0.), vec2f(1., 0.), vec2f(0., 1.), vec2f(0., 1.), vec2f(1., 0.), vec2f(1., 1.));
const COS = .9131; const SEN = .4078;
struct Punto { centro: vec2f, lado: f32, mide: f32, senda: bool, c: vec3f, az: vec4f, cae: f32, d: f32 };
fn lee(ii: u32) -> Punto {
  var o: Punto; let b = B[ii / 128u]; let k = ii % 128u; let m = k / 2u; o.lado = f32(k & 1u) * 2. - 1.; o.senda = b.z > .5; o.mide = select(.32, .44, o.senda); let ce = b.xy + vec2f(f32(m % 8u), f32(m / 8u)) + .5; o.centro = ce; let cs = ce * o.mide; o.az = suerte(ce);
  var x = cs.x; if (o.senda) { x += eje(cs.y); } let h = mapa(vec2f(x, cs.y)); let p = vec3f(x, h.x, cs.y); o.d = length(p - M.cam.xyz); let bo = orillaSenda(cs.y); let l = abs(h.y); let en = cs.y > -40. && cs.y < P.cosas.z;
  let vale = select(!en || l > bo + .05, en && l < bo - .02, o.senda) && h.z > .68 && o.d < U.lejos; o.cae = smoothstep(U.lejos, U.lejos * .78, o.d); if (!vale) { o.cae = -1.; return o; }
  o.c = select(hierba(p + (o.az.xyz - .5) * 3.), deSenda(cs, l), o.senda) * (1. + (o.az.w - .5) * .16); return o;
}
// un punto de la hebra: a lo largo (k, de -1 a 1), en el suelo
fn hilo(o: Punto, k: f32) -> vec3f {
  let s = k * .78; let q = o.centro + vec2f(o.lado * (.235 - .02 * sin(o.az.x * 9.)) - s * SEN * o.lado, s * COS) + (o.az.yz - .5) * .05; let g = q * o.mide; var x = g.x; if (o.senda) { x += eje(g.y); }
  let sube = (.17 * (1. - k * k) - .09 * k - .04 - .22 * o.cae) * o.mide * mix(.35, 1., o.cae); return vec3f(x, mapa(vec2f(x, g.y)).x + sube, g.y);
}
fn viste(o: Punto, a: vec3f, t: vec3f, an: f32, k: f32) -> V {
  let x = normalize(cross(vec3f(0., 1., 0.), t)); let y = cross(t, x); let tor = an * 3. + k * 7. * o.lado + o.az.x * 6.; let r = .245 * o.mide * pow(max(1. - pow(abs(k), 2.6), 0.), .5) * (1. + .09 * cos(tor) + (o.az.w - .5) * .16);
  let n = x * cos(an) + y * sin(an); let g = normalize(n + t * k * .5); let p = a + n * r * vec3f(1.04, .66, 1.04); return V(M.vp * vec4f(p, 1.), p, g, t, o.c, vec4f(tor, k, n.y, o.d));
}
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> V {
  let o = lee(ii); var v: V; v.s = vec4f(2., 2., 2., 0.); if (o.cae < 0.) { return v; }
  let c = CARAS[vi % 6u]; let q = vi / 6u; let k = (f32(q / CA) + c.y) / f32(TR) * 2. - 1.; let an = (f32(q % CA) + c.x) / f32(CA) * 2. * PI; let a = hilo(o, k); let t = normalize(hilo(o, k + .06) - hilo(o, k - .06)); return viste(o, a, t, an, k);
}
// la pelusa: pelos sueltos que salen de la hebra y se curvan
@vertex fn vsPelo(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> V {
  let o = lee(ii / 44u); var v: V; v.s = vec4f(2., 2., 2., 0.); if (o.cae < 0. || o.d > 10.) { return v; } let h = azar(ii * 31u + u32(i32(o.centro.x) + 9000) * 7919u + u32(i32(o.centro.y) + 9000) * 104729u); let k = h.x * 1.5 - .75; let an = PI * (.02 + .96 * h.y); let t = normalize(hilo(o, k + .06) - hilo(o, k - .06)); let w = viste(o, hilo(o, k), t, an, k);
  let u = f32(vi / 2u) / 2.; let l = o.mide * (.12 + .30 * h.z * h.z); let sale = normalize(w.n + t * (h.w - .5) * 2.6); let cu = normalize(cross(sale, t) + t * (h.z - .5)); let p = w.p - w.n * .004 + sale * l * u + cu * l * u * u * (h.y - .5) * 1.8; let an2 = max(.0016, o.d * .0006) * (1. - .6 * u);
  v = w; v.p = p + normalize(cross(sale, M.cam.xyz - p)) * (f32(vi & 1u) * 2. - 1.) * an2; v.s = M.vp * vec4f(v.p, 1.); v.c = o.c * 1.08 + .02; v.q = vec4f(0., 9., .5 + .5 * u, o.d); return v;
}
// los pelos se pintan al final, medio transparentes: así el pase de contacto no los tizna. Aquí no hay profundidad puesta: se compara a mano
@group(3) @binding(1) var tFon: texture_depth_2d;
@fragment fn fsPelo(v: V) -> Sale {
  if (textureLoad(tFon, vec2i(v.s.xy), 0) > v.s.z) { discard; } let V0 = normalize(M.cam.xyz - v.p); let z = dot(v.p - M.cam.xyz, M.f.xyz); let N = normalize(v.n + vec3f(0., .4, 0.)); let so = solBola(v.p) * solPared(v.p + vec3f(0., .30, 0.), vec3f(0., 1., 0.), .0004, grano(v.s.xy)) * solDragon1(v.p + vec3f(0., .05, 0.));
  let L = v.c * (luzAlta(N) + ESOL * so * mate(dot(N, M.sol.xyz))) + halo(v.c, N, V0, luzAlta(N) + ESOL * so * .3); let al = .50 * (1. - (v.q.z - .5) * 1.5) * smoothstep(10., 7., v.q.w); return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z) * al, al), vec4f(vel(v.p, v.p) * al, 0., al));
}
// La sombra corta del pase de contacto llena la lana de motas que parecen barniz. Por eso las puntadas se pintan dos veces: con el fondo, solo su profundidad (fsFondo); al final, su color
@fragment fn fsFondo(v: V) -> Sale { return Sale(vec4f(v.c * .5, 1.), vec4f(vel(v.p, v.p), 0., 1.)); }
@fragment fn fs(v: V) -> Sale {
  if (textureLoad(tFon, vec2i(v.s.xy), 0) > v.s.z * 1.00003) { discard; }
  let V0 = normalize(M.cam.xyz - v.p); let z = dot(v.p - M.cam.xyz, M.f.xyz); let cerca = smoothstep(13., 4., v.q.w); let cabo = cos(v.q.x); let me = smoothstep(26., 12., v.q.w); let fib = rui(vec3f(v.q.x * .31, v.q.y * .42, v.c.g * 7.)).a - .5; let fi2 = rui(vec3f(v.q.x * 1.07, v.q.y * 1.35, v.c.r * 5.)).b - .5;
  let ro = cross(v.t, v.n); var N = normalize(v.n + ro * (sin(v.q.x) * .40 * me + fi2 * .55 * cerca) + v.t * fib * .35 * cerca); var c = v.c * (1. + (fib * .45 + fi2 * .75) * cerca) * mix(1., mix(.66, 1.08, smoothstep(-1., .1, cabo)), me); c *= mix(.26, 1.04, smoothstep(-.25, .80, v.q.z)) * mix(1., .86, abs(v.q.y));
  // la sombra se mira 30 cm más arriba: en el mapa el suelo está sin apartar y taparía las puntadas
  let so = solBola(v.p) * solPared(v.p + vec3f(0., .30, 0.), vec3f(0., 1., 0.), .0004, grano(v.s.xy)) * solDragon1(v.p + vec3f(0., .05, 0.)); let dif = mate(dot(N, M.sol.xyz)); var L = c * (luzAlta(N) * mix(.5, 1.05, smoothstep(-.4, .8, v.q.z)) + ESOL * dif * so);
  L += halo(c, normalize(v.n), V0, luzAlta(N) + ESOL * so * .25);      // el halo de la pelusa a contraluz
  return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;
