// ESOL (luz del sol) y LEJOS (tope de la bruma) se escriben así en cualquier sombreador: el núcleo los cambia por el dato del fotograma.
// Lo que comparten todos los sombreadores: datos del fotograma, sol, cielo, bruma y ruido.
import { AIRE } from './ambiente/ambiente.wgsl.js';
export const COMUN = /* wgsl */`
struct Marco {
  vp: mat4x4f, vpN: mat4x4f, vpP: mat4x4f, solVP: mat4x4f, draVP: mat4x4f,
  cam: vec4f,      // posición, cerca
  f: vec4f, r: vec4f, u: vec4f,   // ejes; w = lejos, tan x, tan y
  camP: vec4f, fP: vec4f, rP: vec4f, uP: vec4f,
  sol: vec4f,      // hacia el sol, fotograma
  tam: vec4f,      // ancho, alto y sus inversos
  t: vec4f,        // segundos del plano, segundos del agua, los del fotograma anterior
  pose: vec4f,     // fotograma del dragón, el anterior, huesos, vértices
  boca: vec4f,     // de la zona: en la cascada, centro del agujero y radio
  nie: vec4f,      // celdas de la bruma, mezcla con el pasado
  jit: vec4f,      // temblor del suavizado, en puntos; cuántos niveles más finas se leen las fotos (negativo) y lo mismo como factor, para multiplicar las derivadas de textureSampleGrad
  esol: vec4f,     // luz del sol, ya dividida por pi, y hasta dónde llega la bruma
  cria: vec4f,     // criatura: cuánto está mojada y cuánta luz le llega de alrededor
  solC: mat4x4f,   // el sol, para el mapa fino; en la fila de abajo, cuánto mapa es un metro, el fondo en metros, y si hay
};
@group(0) @binding(0) var<uniform> M: Marco;
@group(0) @binding(1) var sRep: sampler;
@group(0) @binding(2) var sFij: sampler;
@group(0) @binding(3) var sCmp: sampler_comparison;
@group(0) @binding(4) var tSol: texture_depth_2d_array;      // el general y, si la zona lo pide, el fino de cerca
@group(0) @binding(5) var tDra: texture_depth_2d;
@group(0) @binding(6) var tCie: texture_2d<f32>;
@group(0) @binding(7) var tRui: texture_3d<f32>;
@group(0) @binding(8) var tNie: texture_3d<f32>;
@group(0) @binding(9) var tOla: texture_2d<f32>;
@group(0) @binding(10) var<storage, read> datosZona: array<f32>;   // lo que cada zona quiera

const PI = 3.14159265;
const CERCA = 2.;

fn grano(p: vec2f) -> f32 { return fract(52.9829189 * fract(dot(p + 5.588238 * (M.sol.w % 64.), vec2f(.06711056, .00583715)))); }
fn azar(n: u32) -> vec4f { var v = vec4u(n, n * 1664525u + 1013904223u, n ^ 0x9e3779b9u, n * 0x85ebca6bu); v = v * 1664525u + 1013904223u; v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z; v ^= v >> vec4u(16u); v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z; return vec4f(v) / 4294967295.; }
fn lum(c: vec3f) -> f32 { return dot(c, vec3f(.2126, .7152, .0722)); }
fn sat(x: f32) -> f32 { return clamp(x, 0., 1.); }

fn uvCielo(d: vec3f) -> vec2f { return vec2f(atan2(d.z, d.x) / (2. * PI) + .5, acos(clamp(d.y, -1., 1.)) / PI); }
fn cielo(d: vec3f, nivel: f32) -> vec3f { return textureSampleLevel(tCie, sRep, uvCielo(d), nivel).rgb; }

fn enSombra(m: mat4x4f, p: vec3f) -> vec3f { let q = m * vec4f(p, 1.); return vec3f(q.x * .5 + .5, .5 - q.y * .5, q.z); }
// Sombra fina, cerca de la cámara: primero mira a qué distancia está lo que tapa, y con eso abre el borde. Pegada a lo que la hace, nítida; lejos, blanda (PCSS, Fernando 2005; así lo hacen Godot y Filament)
fn solCerca(q: vec3f, g: f32) -> f32 {
  let m = M.solC[0].w; let fz = M.solC[1].w; let n = f32(textureDimensions(tSol).x); var su = 0.; var k = 0.;
  for (var i = 0; i < 6; i++) { let a = (f32(i) + g) * 2.39996; let r = sqrt((f32(i) + g) / 6.) * .5; let z = textureLoad(tSol, vec2i((q.xy + r * m * vec2f(cos(a), sin(a))) * n), 1, 0) - q.z; if (z * fz > .06 + r * 1.3) { su += z * fz; k += 1.; } }
  if (k < .5) { return 1.; } let r = clamp(su / k * .009, .045, .6); var s = 0.;
  for (var i = 0; i < 6; i++) { let a = (f32(i) + g) * 2.39996; let o = sqrt((f32(i) + g) / 6.) * r; s += textureSampleCompareLevel(tSol, sCmp, q.xy + o * m * vec2f(cos(a), sin(a)), 1, max(q.z, 0.) + (.05 + o * 1.3) / fz); } return s / 6.;
}
fn dentroCerca(q: vec3f) -> f32 { if (M.solC[3].w < .5) { return 0.; } let b = max(abs(q.x - .5), abs(q.y - .5)); return smoothstep(.49, .44, b); }      // 1 dentro; se funde con el mapa general en el borde
fn solLejos(p: vec3f, r: f32, g: f32) -> f32 {
  let q = enSombra(M.solVP, p); if (any(q.xy < vec2f(0.)) || any(q.xy > vec2f(1.))) { return 0.; }
  var s = 0.; for (var i = 0; i < 6; i++) { let a = (f32(i) + g) * 2.39996; let o = sqrt((f32(i) + .5) / 6.) * r * vec2f(cos(a), sin(a)); s += textureSampleCompareLevel(tSol, sCmp, q.xy + o, 0, max(q.z, 0.) + .0008); }
  return s / 6.;
}
fn solMontana(p: vec3f, r: f32, g: f32) -> f32 {      // suave
  if (sinMapa()) { return sombraNube(p); } let q = enSombra(M.solC, p); let k = dentroCerca(q); var s = 0.; if (k > 0.) { s = solCerca(q, g) * k; } if (k < 1.) { s += solLejos(p, r, g) * (1. - k); } return s * sombraNube(p);
}
// lo mismo para una superficie con su normal: el paso hacia fuera que evita que se tape a sí misma, medio metro con el mapa general y un palmo con el fino
fn solPared(p: vec3f, N: vec3f, r: f32, g: f32) -> f32 { return solMontana(p + N * mix(.5, .1, dentroCerca(enSombra(M.solC, p))), r, g); }
fn solMontana1(p: vec3f) -> f32 {
  if (sinMapa()) { return sombraNube(p); } let c = enSombra(M.solC, p); if (dentroCerca(c) > .5) { return textureSampleCompareLevel(tSol, sCmp, c.xy, 1, max(c.z, 0.) + .1 / M.solC[1].w) * sombraNube(p); }
  let q = enSombra(M.solVP, p); if (any(q.xy < vec2f(0.)) || any(q.xy > vec2f(1.))) { return 0.; } return textureSampleCompareLevel(tSol, sCmp, q.xy, 0, max(q.z, 0.) + .0008) * sombraNube(p);
}
fn solDragon(p: vec3f, r: f32, g: f32, sesgo: f32) -> f32 {
  let q = enSombra(M.draVP, p); if (any(q.xy < vec2f(0.)) || any(q.xy > vec2f(1.)) || q.z > 1.) { return 1.; }
  var s = 0.; for (var i = 0; i < 5; i++) { let a = (f32(i) + g) * 2.39996; let o = sqrt((f32(i) + .5) / 5.) * r * vec2f(cos(a), sin(a)); s += textureSampleCompareLevel(tDra, sCmp, q.xy + o, max(q.z, 0.) + sesgo); }
  return s / 5.;
}
fn solDragon1(p: vec3f) -> f32 { let q = enSombra(M.draVP, p); if (any(q.xy < vec2f(0.)) || any(q.xy > vec2f(1.)) || q.z > 1.) { return 1.; } return textureSampleCompareLevel(tDra, sCmp, q.xy, max(q.z, 0.) + .002); }

fn zBruma(z: f32) -> f32 { return log(max(z, CERCA) / CERCA) / log(M.esol.a / CERCA); }
fn bruma(uv: vec2f, z: f32) -> vec4f { return textureSampleLevel(tNie, sFij, vec3f(uv, zBruma(z)), 0.); }
fn conBruma(c: vec3f, uv: vec2f, z: f32) -> vec3f { let b = bruma(uv, z); if (!hayLejano()) { return c * b.a + b.rgb; } let q = uv * vec2f(2., -2.) + vec2f(-1., 1.); let d = M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w; let l = length(d); return aireLejano(c, d / l, z * l) * b.a + b.rgb; }
fn fase(m: f32, g: f32) -> f32 { return (1. - g * g) / (4. * PI * pow(max(1. + g * g - 2. * g * m, 1e-4), 1.5)); }

fn fresnel(f0: vec3f, c: f32) -> vec3f { return f0 + (1. - f0) * pow(1. - c, 5.); }
// Cuánto refleja de lo que la rodea una superficie, según su aspereza y el ángulo, ya sumado sobre todas las direcciones (Karis, «Physically Based Shading on Mobile», Unreal; igual en Bevy y three.js)
fn entorno(f0: vec3f, r: f32, nv: f32) -> vec3f { let q = r * vec4f(-1., -.0275, -.572, .022) + vec4f(1., .0425, 1.04, -.04); let a = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y; return max(f0 * (-1.04 * a + q.z) + 1.04 * a + q.w, vec3f(0.)); }
// Aspereza de lo que no cabe en el punto: si la normal cambia mucho de un punto a otro, el brillo se reparte en vez de chispear (Tokuyoshi y Kaplanyan, 2019; igual en Godot y Filament). dx y dy: derivadas de la normal
fn asienta(r: f32, dx: vec3f, dy: vec3f) -> f32 { let a = r * r; return sqrt(sqrt(min(1., a * a + min(.18, .5 * (dot(dx, dx) + dot(dy, dy)))))); }
fn brillo(n: vec3f, v: vec3f, l: vec3f, r: f32, f0: vec3f) -> vec3f {
  let h = normalize(v + l); let a = r * r; let nh = sat(dot(n, h)); let nl = sat(dot(n, l)); let nv = max(dot(n, v), .02);
  let d = nh * nh * (a * a - 1.) + 1.; let D = a * a / (PI * d * d); let k = a * .5; let G = .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k));
  return min(D * G, 60.) * nl * fresnel(f0, sat(dot(v, h)));
}
fn vel(p: vec3f, q: vec3f) -> vec2f {   // cuánto se ha movido en la imagen
  let a = M.vpN * vec4f(p, 1.); let b = M.vpP * vec4f(q, 1.); return (a.xy / a.w - b.xy / b.w) * vec2f(.5, -.5);
}
struct Sale { @location(0) c: vec4f, @location(1) v: vec4f };
` + AIRE;

// Lectura de lo ya pintado (color y fondo), para lo que va encima: agua, gotas, nubes. Pide el grupo Lpin en el 1.
export const PINTADO = /* wgsl */`
@group(1) @binding(0) var tCol: texture_2d<f32>; @group(1) @binding(1) var tPro: texture_depth_2d;
fn lejos(d: f32) -> f32 { let n = M.cam.w; let f = M.f.w; return f * n / (d * (f - n) + n); }
fn zEscena(s: vec2f) -> f32 { return lejos(textureLoad(tPro, vec2i(s), 0)); }
fn rayo(s: vec2f) -> vec3f { let q = (s - M.jit.xy) * M.tam.zw * vec2f(2., -2.) + vec2f(-1., 1.); return M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w; }   // por metro de fondo
`;

// ---------- se calcula una vez ----------
export const RUIDO = /* wgsl */`
@group(0) @binding(0) var sale: texture_storage_3d<rgba8unorm, write>;
fn h3(p: vec3u, s: u32) -> vec3f { var v = p * vec3u(1597334673u, 3812015801u, 2798796415u); var n = (v.x ^ v.y ^ v.z ^ (s * 2654435769u)) * 1597334673u; n ^= n >> 15u; n *= 2246822519u; n ^= n >> 13u; return vec3f(vec3u(n, n * 3266489917u, (n ^ (n >> 11u)) * 668265263u)) / 4294967295.; }
// cometas: cabeza afilada abajo, cola que se deshace hacia arriba
fn cometa(p: vec3f, c: u32, s: u32) -> f32 {
  let q = p * f32(c); let i = vec3i(floor(q)); let f = fract(q); var m = 0.; let n = i32(c);
  for (var z = -1; z <= 1; z++) { for (var y = -2; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let o = vec3i(x, y, z); let r = h3(vec3u((i + o + n * 2) % n), s); var d = vec3f(o) + r - f; let k = select(-d.y * 3.2, d.y * .62, d.y > 0.);
    let a = .38 + .5 * r.z; let w = max(0., 1. - (length(d.xz) / (a * (.62 + .5 * min(k, 1.))))); m = max(m, w * exp(-k * k * 1.6) * (.55 + .45 * r.x)); } } }
  return m;
}
fn valor(p: vec3f, c: u32, s: u32) -> f32 {
  let q = p * f32(c); let i = vec3u(floor(q)); let f = fract(q); let u = f * f * (3. - 2. * f); var r = 0.;
  for (var k = 0u; k < 8u; k++) { let o = vec3u(k & 1u, (k >> 1u) & 1u, k >> 2u); let w = mix(1. - u, u, vec3f(o)); r += w.x * w.y * w.z * h3((i + o) % c, s).x; } return r;
}
fn celda(p: vec3f, c: u32, s: u32) -> f32 {
  let q = p * f32(c); let i = vec3i(floor(q)); let f = fract(q); var m = 1.; let n = i32(c);
  for (var z = -1; z <= 1; z++) { for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let o = vec3i(x, y, z); let d = vec3f(o) + h3(vec3u((i + o + n) % n), s) - f; m = min(m, dot(d, d)); } } } return 1. - sqrt(m);
}
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = vec3f(textureDimensions(sale)); let p = (vec3f(g) + .5) / n;
  let a = max(cometa(p, 7u, 1u), cometa(p + vec3f(.37, .11, .6), 9u, 2u) * .85); let b = max(cometa(p, 17u, 3u), cometa(p + .43, 23u, 4u) * .8);
  let v = valor(p, 4u, 5u) * .5 + valor(p, 8u, 6u) * .25 + valor(p, 16u, 7u) * .15 + valor(p, 32u, 8u) * .1;
  let c = celda(p, 5u, 9u) * .55 + celda(p, 11u, 10u) * .3 + celda(p, 23u, 11u) * .15;
  textureStore(sale, g, vec4f(a, b, v, c));
}`;

export const OLAS = /* wgsl */`
@group(0) @binding(0) var sale: texture_storage_2d<rgba16float, write>;
fn h(n: f32) -> f32 { return fract(sin(n * 127.1) * 43758.5453); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let p = (vec2f(g.xy) + .5) / vec2f(textureDimensions(sale)) * 6.2831853; var d = vec2f(0.); var y = 0.;
  for (var i = 0; i < 90; i++) { let k = f32(i); let m = 2. + 30. * pow(h(k + 3.), 1.7); let a = h(k) * 6.2831853; let q = round(m * vec2f(cos(a), sin(a))); let l = max(length(q), 1.); let A = pow(l, -1.65); let f = dot(q, p) + h(k + 9.) * 6.28; y += A * sin(f); d += A * q * cos(f); }
  textureStore(sale, g.xy, vec4f(d * .16, y * .3, 1.));
}`;

export const REDUCE = /* wgsl */`
@group(0) @binding(0) var t: texture_2d<f32>; @group(0) @binding(1) var s: sampler;
struct V { @builtin(position) p: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return V(vec4f(q * vec2f(2., -2.) + vec2f(-1., 1.), 0., 1.), q); }
@fragment fn fs(v: V) -> @location(0) vec4f { return textureSample(t, s, v.uv); }`;
