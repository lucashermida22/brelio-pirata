// Suavizado con memoria (y ampliación), brillos y revelado.
const TRI = /* wgsl */`
struct V { @builtin(position) p: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return V(vec4f(q * vec2f(2., -2.) + vec2f(-1., 1.), 0., 1.), q); }
`;
export const MEMORIA = TRI + /* wgsl */`
struct P { tam: vec4f, sal: vec4f, jit: vec4f };      // entrada, salida, temblor (en puntos), si hay pasado y cuánto pesa esta muestra en la media (0: suavizado normal)
@group(0) @binding(0) var<uniform> U: P; @group(0) @binding(1) var tC: texture_2d<f32>; @group(0) @binding(2) var tV: texture_2d<f32>; @group(0) @binding(3) var tH: texture_2d<f32>; @group(0) @binding(4) var s: sampler; @group(0) @binding(5) var tP: texture_depth_2d;
fn a(c: vec3f) -> vec3f { let q = c / (1. + max(c.r, max(c.g, c.b))); return vec3f(dot(q, vec3f(.25, .5, .25)), q.r - q.b, dot(q, vec3f(-.25, .5, -.25))); }
fn de(y: vec3f) -> vec3f { let c = vec3f(y.x + y.y * .5 - y.z, y.x + y.z, y.x - y.y * .5 - y.z); return max(c, vec3f(0.)) / max(1. - max(c.r, max(c.g, c.b)), .002); }
@fragment fn fs(v: V) -> @location(0) vec4f {
  let q = v.uv * U.tam.xy; let c0 = floor(q); let m = vec2i(U.tam.xy) - 1; var s0 = vec3f(0.); var w0 = 0.; var m1 = vec3f(0.); var m2 = vec3f(0.); var ce = -1.; var t0a = 0.; var tn = 1.; var tx = 0.; var pv = vec2i(c0); var mn = vec3f(9.); var mx = vec3f(-9.);
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let i = clamp(vec2i(c0) + vec2i(x, y), vec2i(0), m); let c4 = textureLoad(tC, i, 0); let c = a(min(c4.rgb, vec3f(400.))); let d = vec2f(i) + .5 - U.jit.xy - q; let w = exp(-dot(d, d) * 2.3); s0 += c * w; t0a += c4.a * w; tn = min(tn, c4.a); tx = max(tx, c4.a); w0 += w; m1 += c; m2 += c * c; mn = min(mn, c); mx = max(mx, c); let z = textureLoad(tP, i, 0); if (z > ce) { ce = z; pv = i; } } }
  if (U.jit.w > 0.) { let c4 = textureLoad(tC, vec2i(c0), 0); let H4 = textureLoad(tH, vec2i(v.p.xy), 0); return vec4f(de(mix(a(H4.rgb), a(min(c4.rgb, vec3f(400.))), U.jit.w)), mix(H4.a, c4.a, U.jit.w)); }
  let c = s0 / w0; m1 /= 9.; let sd = sqrt(max(m2 / 9. - m1 * m1, vec3f(0.))); let ve = textureLoad(tV, pv, 0).xy; let h = v.uv - ve; if (U.jit.z < .5 || any(h < vec2f(0.)) || any(h > vec2f(1.))) { return vec4f(de(c), t0a / w0); }
  // pasado con filtro nítido
  let ps = h * U.sal.xy - .5; let f = fract(ps); let b = floor(ps) + .5; let w1 = f * (-.5 + f * (1. - .5 * f)); let w2 = 1. + f * f * (-2.5 + 1.5 * f); let w3 = f * (.5 + f * (2. - 1.5 * f)); let w4 = f * f * (-.5 + .5 * f); let w23 = w2 + w3; let t0 = (b - 1.) * U.sal.zw; let t3 = (b + 2.) * U.sal.zw; let t12 = (b + w3 / w23) * U.sal.zw;
  var H = textureSampleLevel(tH, s, vec2f(t12.x, t0.y), 0.).rgb * w23.x * w1.y + textureSampleLevel(tH, s, vec2f(t0.x, t12.y), 0.).rgb * w1.x * w23.y + textureSampleLevel(tH, s, t12, 0.).rgb * w23.x * w23.y + textureSampleLevel(tH, s, vec2f(t3.x, t12.y), 0.).rgb * w4.x * w23.y + textureSampleLevel(tH, s, vec2f(t12.x, t3.y), 0.).rgb * w23.x * w4.y; H /= w23.x * w1.y + w1.x * w23.y + w23.x * w23.y + w4.x * w23.y + w23.x * w4.y;
  var p = a(max(H, vec3f(0.))); let lo = max(m1 - sd * 1.35, mn); let hi = min(m1 + sd * 1.35, mx); let ct = (lo + hi) * .5; let ex = (hi - lo) * .5 + 1e-4; let d = p - ct; let k = max(abs(d.x / ex.x), max(abs(d.y / ex.y), abs(d.z / ex.z))); if (k > 1.) { p = ct + d / k; }
  let mv = length(ve * U.sal.xy); let peso = clamp(w0 / 2.4, .25, 1.) * mix(.07, .16, clamp(mv / 14., 0., 1.)); return vec4f(de(mix(p, c, peso)), mix(clamp(textureSampleLevel(tH, s, h, 0.).a, tn, tx), t0a / w0, peso));   // el alfa lleva la tinta: 1, sin línea
}`;
export const BAJA = TRI + /* wgsl */`
@group(0) @binding(0) var t: texture_2d<f32>; @group(0) @binding(1) var s: sampler;
@fragment fn fs(v: V) -> @location(0) vec4f { let e = 1. / vec2f(textureDimensions(t)); var c = vec3f(0.); for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let w = f32((2 - abs(x)) * (2 - abs(y))) / 16.; c += w * min(textureSample(t, s, v.uv + vec2f(f32(x), f32(y)) * e * 1.5).rgb, vec3f(60.)); } } return vec4f(c, 1.); }`;
export const SUBE = TRI + /* wgsl */`
@group(0) @binding(0) var t: texture_2d<f32>; @group(0) @binding(1) var s: sampler;
@fragment fn fs(v: V) -> @location(0) vec4f { let e = 1. / vec2f(textureDimensions(t)); var c = vec3f(0.); for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let w = f32((2 - abs(x)) * (2 - abs(y))) / 16.; c += w * textureSample(t, s, v.uv + vec2f(f32(x), f32(y)) * e).rgb; } } return vec4f(c * .62, 1.); }`;
export const BASE_REVELA = TRI + /* wgsl */`
struct P { a: vec4f, b: vec4f, c: vec4f };        // salida; exposición, segundo, arrastre, brillo; velo: color y cuánto
@group(0) @binding(0) var<uniform> U: P; @group(0) @binding(1) var tC: texture_2d<f32>; @group(0) @binding(2) var tV: texture_2d<f32>; @group(0) @binding(3) var tB: texture_2d<f32>; @group(0) @binding(4) var s: sampler;
fn agx(c0: vec3f) -> vec3f {
  let c = mat3x3f(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104) * c0; let x = clamp((log2(max(c, vec3f(1e-9))) + 12.47393) / 16.5, vec3f(0.), vec3f(1.)); let x2 = x * x; let x4 = x2 * x2;
  var y = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232;
  let l = dot(y, vec3f(.2126, .7152, .0722)); y = pow(max(y * vec3f(1.02, 1., .985), vec3f(0.)), vec3f(1.3)); y = mix(vec3f(l), y, 1.28);
  return mat3x3f(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * y;
}
fn foto(v: V) -> vec3f {
  let r = fract(52.9829189 * fract(dot(v.p.xy + fract(U.b.y * 11.7) * 64., vec2f(.06711056, .00583715)))); var ve = textureSampleLevel(tV, s, v.uv, 0.).xy * U.b.z; let l = length(ve * U.a.xy); ve *= min(1., 42. / max(l, 1e-3)); var c = vec3f(0.); if (l > 1.) { let N = clamp(ceil(min(l, 42.) * .6), 4., 24.); for (var i = 0.; i < N; i += 1.) { c += min(textureSampleLevel(tC, s, v.uv - ve * ((i + r) / N - .5), 0.).rgb, vec3f(80.)); } c /= N; } else { c = textureSampleLevel(tC, s, v.uv, 0.).rgb; let e = U.a.zw; let b = (textureSampleLevel(tC, s, v.uv + vec2f(e.x, 0.), 0.).rgb + textureSampleLevel(tC, s, v.uv - vec2f(e.x, 0.), 0.).rgb + textureSampleLevel(tC, s, v.uv + vec2f(0., e.y), 0.).rgb + textureSampleLevel(tC, s, v.uv - vec2f(0., e.y), 0.).rgb) * .25; let d = c - b; let af = select(.4 * (1. - l), .1, U.b.z <= 0.); c += clamp(d * af, -c * af * .45, c * af * .45); }
  c = mix(c, textureSampleLevel(tB, s, v.uv, 0.).rgb, U.b.w); let q = v.uv - .5; c *= 1. - dot(q, q) * .55; var o = mix(clamp(agx(c * U.b.x), vec3f(0.), vec3f(1.)), U.c.rgb, U.c.a);
  let n = fract(sin(dot(v.p.xy + fract(U.b.y * 7.13) * 100., vec2f(12.9898, 78.233))) * 43758.5453) + fract(sin(dot(v.p.xy + fract(U.b.y * 3.7) * 70., vec2f(39.346, 11.135))) * 24634.63) - 1.; o += n * .011 * (1. - o); return o;
}`;
export const REVELA = BASE_REVELA + /* wgsl */`@fragment fn fs(v: V) -> @location(0) vec4f { return vec4f(foto(v), 1.); }`;
