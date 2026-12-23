// Suavizado con memoria (y ampliación), brillos y revelado.
const TRI = /* wgsl */`
struct V { @builtin(position) p: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return V(vec4f(q * vec2f(2., -2.) + vec2f(-1., 1.), 0., 1.), q); }
`;
// Ampliación con memoria, al estilo de FSR 2 (AMD, MIT; github.com/GPUOpen-Effects/FidelityFX-FSR2, el que trae Godot): cada punto de la salida lleva su cuenta de cuánta imagen ha juntado.
//   Lo que acaba de quedar al descubierto empieza de cero (se sabe por la distancia guardada), y lo que ya no cuadra con sus vecinos pierde peso: ni halos ni emborronado al moverse.
export const MEMORIA = TRI + /* wgsl */`
struct P { tam: vec4f, sal: vec4f, jit: vec4f, dis: vec4f, ojo: vec4f };      // entrada, salida, temblor (en puntos), si hay pasado y cuánto pesa esta muestra en la media (0: suavizado normal); distancia que tenía cada punto en el fotograma anterior; cerca, lejos
@group(0) @binding(0) var<uniform> U: P; @group(0) @binding(1) var tC: texture_2d<f32>; @group(0) @binding(2) var tV: texture_2d<f32>; @group(0) @binding(3) var tH: texture_2d<f32>; @group(0) @binding(4) var s: sampler; @group(0) @binding(5) var tP: texture_depth_2d; @group(0) @binding(6) var tM: texture_2d<f32>;
struct F { @location(0) c: vec4f, @location(1) m: vec4f };      // imagen y tinta; cuenta de lo juntado y distancia
fn a(c: vec3f) -> vec3f { let q = c / (1. + max(c.r, max(c.g, c.b))); return vec3f(dot(q, vec3f(.25, .5, .25)), q.r - q.b, dot(q, vec3f(-.25, .5, -.25))); }
fn de(y: vec3f) -> vec3f { let c = vec3f(y.x + y.y * .5 - y.z, y.x + y.z, y.x - y.y * .5 - y.z); return max(c, vec3f(0.)) / max(1. - max(c.r, max(c.g, c.b)), .002); }
fn lanczos(d2: f32) -> f32 { let x = min(d2, 4.); let p = .4 * x - 1.; let q = .25 * x - 1.; return (1.5625 * p * p - .5625) * q * q; }
@fragment fn fs(v: V) -> F {
  let q = v.uv * U.tam.xy; let c0 = vec2i(floor(q + U.jit.xy)); let m = vec2i(U.tam.xy) - 1; var ce = -1.; var pv = clamp(c0, vec2i(0), m);
  var col: array<vec3f, 9>; var tin: array<f32, 9>; var dis: array<f32, 9>; var m1 = vec3f(0.); var m2 = vec3f(0.); var wb = 0.; var mn = vec3f(9.); var mx = vec3f(-9.); var tn = 1.; var tx = 0.;
  for (var k = 0; k < 9; k++) { let i = clamp(c0 + vec2i(k % 3, k / 3) - 1, vec2i(0), m); let c4 = textureLoad(tC, i, 0); let c = a(min(c4.rgb, vec3f(400.))); let d = vec2f(i) + .5 - U.jit.xy - q; let d2 = dot(d, d); col[k] = c; tin[k] = c4.a; dis[k] = d2;
    let w = exp(-1.2 * d2); m1 += c * w; m2 += c * c * w; wb += w; mn = min(mn, c); mx = max(mx, c); tn = min(tn, c4.a); tx = max(tx, c4.a); let z = textureLoad(tP, i, 0); if (z > ce) { ce = z; pv = i; } }
  let lej = U.ojo.y * U.ojo.x / (max(ce, 0.) * (U.ojo.y - U.ojo.x) + U.ojo.x);
  if (U.jit.w > 0.) { let c4 = textureLoad(tC, vec2i(q), 0); let H4 = textureLoad(tH, vec2i(v.p.xy), 0); return F(vec4f(de(mix(a(H4.rgb), a(min(c4.rgb, vec3f(400.))), U.jit.w)), mix(H4.a, c4.a, U.jit.w)), vec4f(1., lej, 0., 0.)); }
  let ve = textureLoad(tV, pv, 0).xy; let h = v.uv - ve; let mv = length(ve * U.sal.xy);
  // ¿estaba ya a la vista? Si en el fotograma anterior había aquí algo claramente más cerca, no
  var acu = 0.; if (U.jit.z > .5 && all(h >= vec2f(0.)) && all(h <= vec2f(1.))) {
    let g = textureGather(1, tM, s, h); let an = max(max(g.x, g.y), max(g.z, g.w)); let era = lej * dot(vec3f(v.uv * vec2f(2., -2.) + vec2f(-1., 1.), 1.), U.dis.xyz) + U.dis.w;
    acu = textureSampleLevel(tM, s, h, 0.).x * (1. - smoothstep(.04, .12, (era - an) / max(era, 1.))); }
  // la muestra de ahora: cuanto más pasado hay, más estrecho el filtro, y solo cuenta lo que cae cerca de este punto
  let an = mix(1., min(1.99, U.sal.x * U.tam.z), clamp(acu * .5, 0., 1.)); var c = vec3f(0.); var w0 = 0.; var t0a = 0.; for (var k = 0; k < 9; k++) { let w = lanczos(dis[k] * an * an); c += col[k] * w; t0a += tin[k] * w; w0 += w; }
  w0 = max(w0, 1e-3); c = clamp(c / w0, mn, mx); t0a = clamp(t0a / w0, tn, tx); w0 = clamp(w0, .02, 1.); if (acu < .02) { return F(vec4f(de(c), t0a), vec4f(w0, lej, 0., 0.)); }
  // pasado con filtro nítido
  let ps = h * U.sal.xy - .5; let f = fract(ps); let b = floor(ps) + .5; let w1 = f * (-.5 + f * (1. - .5 * f)); let w2 = 1. + f * f * (-2.5 + 1.5 * f); let w3 = f * (.5 + f * (2. - 1.5 * f)); let w4 = f * f * (-.5 + .5 * f); let w23 = w2 + w3; let t0 = (b - 1.) * U.sal.zw; let t3 = (b + 2.) * U.sal.zw; let t12 = (b + w3 / w23) * U.sal.zw;
  var H = textureSampleLevel(tH, s, vec2f(t12.x, t0.y), 0.).rgb * w23.x * w1.y + textureSampleLevel(tH, s, vec2f(t0.x, t12.y), 0.).rgb * w1.x * w23.y + textureSampleLevel(tH, s, t12, 0.).rgb * w23.x * w23.y + textureSampleLevel(tH, s, vec2f(t3.x, t12.y), 0.).rgb * w4.x * w23.y + textureSampleLevel(tH, s, vec2f(t12.x, t3.y), 0.).rgb * w23.x * w4.y; H /= w23.x * w1.y + w1.x * w23.y + w23.x * w23.y + w4.x * w23.y + w23.x * w4.y;
  // el pasado no puede salirse de lo que hay ahora alrededor: quieto, casi todo vale; en marcha, se aprieta
  m1 /= wb; let sd = sqrt(max(m2 / wb - m1 * m1, vec3f(0.))) * mix(2.2, 1.15, clamp(mv / 16., 0., 1.)); var p = a(max(H, vec3f(0.))); let lo = max(m1 - sd, mn); let hi = min(m1 + sd, mx); let ct = (lo + hi) * .5; let ex = (hi - lo) * .5 + 1e-4; let d = abs(p - ct) / ex; let k = max(d.x, max(d.y, d.z));
  if (k > 1.) { p = ct + (p - ct) / k; acu = mix(acu, min(acu, 4.), clamp((k - 1.) * .5, 0., 1.)); }
  acu = min(acu, mix(16., 7., clamp(mv / 20., 0., 1.))); let peso = w0 / (acu + w0);
  return F(vec4f(de(mix(p, c, peso)), mix(clamp(textureSampleLevel(tH, s, h, 0.).a, tn, tx), t0a, peso)), vec4f(acu + w0, lej, 0., 0.));   // el alfa lleva la tinta: 1, sin línea
}`;
// Hacia dónde va lo más rápido de cada baldosa, y luego de sus vecinas: así el desenfoque de algo que corre sale fuera de su silueta (Guertin y otros, «A Fast and Stable Feature-Aware Motion Blur Filter», 2014).
export const BALDOSA = 20;
export const RAPIDO = TRI + /* wgsl */`
@group(0) @binding(0) var tV: texture_2d<f32>;
@fragment fn fs(v: V) -> @location(0) vec4f { let o = vec2i(v.p.xy) * ${BALDOSA}; let n = vec2i(textureDimensions(tV)); let e = vec2f(n); var r = vec2f(0.); var l = 0.; for (var y = 0; y < ${BALDOSA}; y += 2) { for (var x = 0; x < ${BALDOSA}; x += 2) { let q = textureLoad(tV, min(o + vec2i(x, y), n - 1), 0).xy; let k = dot(q * e, q * e); if (k > l) { l = k; r = q; } } } return vec4f(r, 0., 1.); }`;
export const VECINAS = TRI + /* wgsl */`
@group(0) @binding(0) var tV: texture_2d<f32>; @group(0) @binding(1) var tT: texture_2d<f32>; @group(0) @binding(2) var tMed: texture_2d<f32>;      // en z viaja la medida del fotómetro: al revelado no le queda sitio para otra textura
@fragment fn fs(v: V) -> @location(0) vec4f { let o = vec2i(v.p.xy); let n = vec2i(textureDimensions(tT)) - 1; let e = vec2f(textureDimensions(tV)); var r = vec2f(0.); var l = 0.; for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let q = textureLoad(tT, clamp(o + vec2i(x, y), vec2i(0), n), 0).xy; let k = dot(q * e, q * e); if (k > l) { l = k; r = q; } } } return vec4f(r, textureLoad(tMed, vec2i(0), 0).x, 1.); }`;
export const BAJA = TRI + /* wgsl */`
@group(0) @binding(0) var t: texture_2d<f32>; @group(0) @binding(1) var s: sampler;
@fragment fn fs(v: V) -> @location(0) vec4f { let e = 1. / vec2f(textureDimensions(t)); var c = vec3f(0.); for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let w = f32((2 - abs(x)) * (2 - abs(y))) / 16.; c += w * min(textureSample(t, s, v.uv + vec2f(f32(x), f32(y)) * e * 1.5).rgb, vec3f(60.)); } } return vec4f(c, 1.); }`;
export const SUBE = TRI + /* wgsl */`
@group(0) @binding(0) var t: texture_2d<f32>; @group(0) @binding(1) var s: sampler;
@fragment fn fs(v: V) -> @location(0) vec4f { let e = 1. / vec2f(textureDimensions(t)); var c = vec3f(0.); for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let w = f32((2 - abs(x)) * (2 - abs(y))) / 16.; c += w * textureSample(t, s, v.uv + vec2f(f32(x), f32(y)) * e).rgb; } } return vec4f(c * .62, 1.); }`;
// Fotómetro: a cuántos pasos está la imagen de una foto bien expuesta, con más peso en el centro. Sale de la última reducción del brillo, así que no guarda nada de un fotograma a otro
export const MIDE = TRI + /* wgsl */`
@group(0) @binding(0) var t: texture_2d<f32>;
@fragment fn fs(v: V) -> @location(0) vec4f { let n = vec2i(textureDimensions(t)); var s = 0.; var k = 0.; for (var y = 0; y < n.y; y++) { for (var x = 0; x < n.x; x++) { let q = (vec2f(f32(x), f32(y)) + .5) / vec2f(n) - .5; let w = exp(-dot(q, q) * 3.); s += w * clamp(log2(max(dot(textureLoad(t, vec2i(x, y), 0).rgb, vec3f(.2126, .7152, .0722)), 1e-5)), -12., 5.); k += w; } } return vec4f(s / k, 0., 0., 1.); }`;
export const BASE_REVELA = TRI + /* wgsl */`
struct P { a: vec4f, b: vec4f, c: vec4f, d: vec4f, e: vec4f, f: vec4f };        // salida; exposición, segundo, arrastre, brillo; velo: color y cuánto; nitidez, cerca, lejos, grano; blanco y cuánto corrige el fotómetro; sombras, luces, color
@group(0) @binding(0) var<uniform> U: P; @group(0) @binding(1) var tC: texture_2d<f32>; @group(0) @binding(2) var tV: texture_2d<f32>; @group(0) @binding(3) var tB: texture_2d<f32>; @group(0) @binding(4) var s: sampler; @group(0) @binding(5) var tPro: texture_depth_2d; @group(0) @binding(6) var tRap: texture_2d<f32>;
fn agx(c0: vec3f) -> vec3f {
  let c = mat3x3f(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104) * c0; let x = clamp((log2(max(c, vec3f(1e-9))) + 12.47393) / 16.5, vec3f(0.), vec3f(1.)); let x2 = x * x; let x4 = x2 * x2;
  var y = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232;
  let l = dot(y, vec3f(.2126, .7152, .0722)); y = pow(max(y * vec3f(1.02, 1., .985), vec3f(0.)), vec3f(1.3)); y = mix(vec3f(l), y, U.f.z);
  return mat3x3f(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * y;
}
fn doma(c: vec3f) -> vec3f { return c / (1. + max(c.r, max(c.g, c.b))); }
fn suelta(c: vec3f) -> vec3f { return c / max(1. - max(c.r, max(c.g, c.b)), .002); }
// nitidez que no deja bordes blancos: la RCAS de FSR (AMD, MIT). Se frena sola donde el contraste ya es mucho y donde solo hay ruido
fn nitida(i: vec2i, cuanto: f32) -> vec3f {
  let n = vec2i(U.a.xy) - 1; let e = doma(textureLoad(tC, i, 0).rgb); let b = doma(textureLoad(tC, max(i - vec2i(0, 1), vec2i(0)), 0).rgb); let d = doma(textureLoad(tC, max(i - vec2i(1, 0), vec2i(0)), 0).rgb); let f = doma(textureLoad(tC, min(i + vec2i(1, 0), n), 0).rgb); let h = doma(textureLoad(tC, min(i + vec2i(0, 1), n), 0).rgb);
  let mn = min(min(b, d), min(f, h)); let mx = max(max(b, d), max(f, h)); let l = max(-mn / max(4. * mx, vec3f(1e-4)), (1. - mx) / min(4. * mn - 4., vec3f(-1e-4))); let g = vec3f(.5, 1., .5); let el = dot(e, g); let me = dot(b + d + f + h, g) * .25; let ra = max(max(max(dot(b, g), dot(d, g)), max(dot(f, g), dot(h, g))), el) - min(min(min(dot(b, g), dot(d, g)), min(dot(f, g), dot(h, g))), el);
  let k = max(-.1875, min(max(l.r, max(l.g, l.b)), 0.)) * cuanto * (1. - .5 * clamp(abs(me - el) / max(ra, 1e-4), 0., 1.)); return suelta(clamp((k * (b + d + f + h) + e) / (4. * k + 1.), vec3f(0.), vec3f(.998)));
}
// Desenfoque de lo que se mueve, con el obturador abierto media vuelta (180 grados, como en cine). Lo de detrás no mancha lo de delante, y lo que corre sale por encima de lo quieto
fn movida(v: V) -> vec3f {
  let px = vec2i(v.p.xy); let vn0 = textureLoad(tRap, vec2i(v.uv * vec2f(textureDimensions(tV)) / ${BALDOSA}.), 0).xy * U.b.z; let ln = length(vn0 * U.a.xy); let c0 = nitida(px, U.d.x); if (ln < .7) { return c0; }
  let tam = vec2f(textureDimensions(tV)); let tn = vec2i(tam) - 1; let r = fract(52.9829189 * fract(dot(v.p.xy + fract(U.b.y * 11.7) * 64., vec2f(.06711056, .00583715)))); let tope = ${BALDOSA}. * U.a.x / tam.x;
  let i0 = clamp(vec2i(v.uv * tam), vec2i(0), tn); let vc = textureLoad(tV, i0, 0).xy * U.b.z; let lc = length(vc * U.a.xy); let z0 = lejosD(textureLoad(tPro, i0, 0)); let vn = vn0 * min(1., 2. * tope / ln); let L = min(ln, 2. * tope); let vm = select(vn, vc * min(1., 2. * tope / max(lc, 1e-3)), lc > .7);
  let N = clamp(ceil(L * .5), 4., 20.); let w0 = max(N * .4 / max(lc * .5, 1.), 1.); var c = c0 * w0; var w = w0;
  for (var i = 0.; i < N; i += 1.) { let t = (i + r) / N - .5; let dir = select(vn, vm, (i32(i) & 1) == 1); let u = v.uv + dir * t; if (any(u < vec2f(0.)) || any(u > vec2f(1.))) { continue; } let di = length(dir * U.a.xy) * abs(t);
    let is = clamp(vec2i(u * tam), vec2i(0), tn); let ls = length(textureLoad(tV, is, 0).xy * U.b.z * U.a.xy) * .5; let zs = lejosD(textureLoad(tPro, is, 0)); let e = max(.04 * min(zs, z0), .1); let de = clamp(1. - (zs - z0) / e, 0., 1.); let tr = clamp(1. - (z0 - zs) / e, 0., 1.);
    let q = de * clamp(1. - di / max(ls, .5), 0., 1.) + tr * clamp(1. - di / max(lc * .5, .5), 0., 1.) + 2. * (1. - smoothstep(.95 * min(ls, lc * .5), 1.05 * min(ls, lc * .5) + .01, di)) * de * tr; c += min(textureSampleLevel(tC, s, u, 0.).rgb, vec3f(80.)) * q; w += q; }
  return c / w;
}
fn lejosD(d: f32) -> f32 { return U.d.z * U.d.y / (d * (U.d.z - U.d.y) + U.d.y); }
const GRIS = -2.64;      // el gris medio de una foto, .16, en pasos
// Grano de película: monocromo, de algo más de un punto a 1080 y más visible en los medios tonos
fn azarG(p: vec2f) -> f32 { let q = p + fract(U.b.y * 7.13) * 100.; return fract(sin(dot(q, vec2f(12.9898, 78.233))) * 43758.5453) + fract(sin(dot(q, vec2f(39.346, 11.135))) * 24634.63) - 1.; }
fn grano_(p: vec2f) -> f32 { let i = floor(p); let f = fract(p); return mix(mix(azarG(i), azarG(i + vec2f(1., 0.)), f.x), mix(azarG(i + vec2f(0., 1.)), azarG(i + 1.), f.x), f.y); }
fn foto(v: V) -> vec3f {
  var c = movida(v); let hz = textureSampleLevel(tB, s, v.uv, 0.).rgb;
  c = mix(c, hz, U.b.w) * U.e.rgb; let q = v.uv - .5; c *= 1. - dot(q, q) * .55;
  // cámara: el fotómetro acerca la imagen a su gris medio y luego se abren un poco las sombras, mirando el entorno de cada punto para no aplanar el detalle (Local Exposure de Unreal)
  let ex = U.b.x * exp2(clamp((GRIS - textureLoad(tRap, vec2i(0), 0).z - log2(U.b.x)) * U.e.a, -1.5, 1.5)); let lu = vec3f(.2126, .7152, .0722);
  let ba = GRIS - mix(log2(max(dot(c, lu) * ex, 1e-4)), log2(max(dot(hz, lu) * ex * .4, 1e-4)), .55); c *= ex * exp2(clamp(ba * select(U.f.y, U.f.x, ba > 0.), -1., 1.5));
  var o = mix(clamp(agx(c), vec3f(0.), vec3f(1.)), U.c.rgb, U.c.a);
  let l = dot(o, lu); o += grano_(v.p.xy / max(U.a.y / 1080. * 1.25, 1.)) * U.d.w * (.35 + 2.6 * l * (1. - l)); return o;
}`;
export const REVELA = BASE_REVELA + /* wgsl */`@fragment fn fs(v: V) -> @location(0) vec4f { return vec4f(foto(v), 1.); }`;
