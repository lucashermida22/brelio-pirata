// El relieve se fabrica en la gráfica: ruido con su pendiente, surcos de agua que siguen la ladera, y de ahí normales, sombras y cielo visible.

// Para escribir altura(p) de una zona. p en metros; todo devuelve (valor, d/dx, d/dz).
export const RUIDOS = /* wgsl */`
fn h2(i: vec2i, s: i32) -> vec2f { var v = vec3u(bitcast<vec2u>(i), bitcast<u32>(s)) * vec3u(1597334673u, 3812015801u, 2798796415u); var n = (v.x ^ v.y ^ v.z) * 1597334673u; n ^= n >> 15u; n *= 2246822519u; n ^= n >> 13u; return vec2f(vec2u(n * 3266489917u, (n ^ (n >> 11u)) * 668265263u)) / 2147483648. - 1.; }
fn rug(p: vec2f, s: i32) -> vec3f {      // ruido de pendientes, entre -1 y 1 más o menos
  let i = vec2i(floor(p)); let f = fract(p); let u = f * f * f * (f * (f * 6. - 15.) + 10.); let d = 30. * f * f * (f * (f - 2.) + 1.);
  let a = h2(i, s); let b = h2(i + vec2i(1, 0), s); let c = h2(i + vec2i(0, 1), s); let e = h2(i + vec2i(1, 1), s);
  let A = dot(a, f); let B = dot(b, f - vec2f(1., 0.)); let C = dot(c, f - vec2f(0., 1.)); let E = dot(e, f - 1.); let k = A - B - C + E;
  return 1.4 * vec3f(A + u.x * (B - A) + u.y * (C - A) + u.x * u.y * k, a + u.x * (b - a) + u.y * (c - a) + u.x * u.y * (a - b - c + e) + d * (u.yx * k + vec2f(B, C) - A));
}
fn fbm(p: vec2f, o: i32, s: i32) -> vec3f { var r = vec3f(0.); var a = .5; var f = 1.; for (var i = 0; i < o; i++) { let n = rug(p * f, s + i * 7); r += a * vec3f(n.x, n.yz * f); a *= .48; f *= 2.03; } return r; }
fn sua(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
// Franjas que siguen una dirección, mezcladas entre celdas: el dibujo de los barrancos.
fn franjas(p: vec2f, d: vec2f, s: i32) -> vec3f {
  let i = vec2i(floor(p)); let f = fract(p); var r = vec3f(0.); var w = 0.;
  for (var y = -1; y <= 2; y++) { for (var x = -1; x <= 2; x++) { let o = vec2i(x, y); let q = f - vec2f(o) - h2(i + o, s) * .28; let k = exp(-dot(q, q) * 2.2); let a = dot(q, d) * 6.2831853; r += k * vec3f(cos(a), -sin(a) * d * 6.2831853); w += k; } }
  return r / w;
}
// Baja agua por una ladera: h con su pendiente. l: ancho del barranco mayor en metros; o: pasos; k: hondura.
fn erosiona(h0: vec3f, p: vec2f, l0: f32, o: i32, k: f32, s: i32) -> vec3f {
  var h = h0; var l = l0; var a = 1.;
  for (var i = 0; i < o; i++) { let g = h.yz; let m = length(g); if (m > 1e-4) { let r = franjas(p / l, vec2f(-g.y, g.x) / m, s + i * 13); let A = l * k * a * sua(.05, .75, m); h += vec3f((r.x - .35 * a) * A, r.yz * A / l); } l *= .5; a *= .92; }
  return h;
}
fn cresta(p: vec2f, s: i32) -> f32 { return 1. - 2. * abs(rug(p, s).x); }      // filos y canales
fn escalones(h: f32, paso: f32, k: f32) -> f32 { let x = h / paso; let f = fract(x); return (floor(x) + mix(f, sua(.25, .75, f), k)) * paso; }
`;

const CAJA = /* wgsl */`struct Caja { o: vec2f, lado: f32, n: f32, sol: vec4f, extra: vec4f };`;      // sol: dirección en planta (xz), lo que baja por metro, nivel del agua

export const ALTURA = (zona) => RUIDOS + CAJA + zona.altura + (zona.suaviza ? /* wgsl */`
fn media(p: vec2f) -> f32 { let e = C.lado / C.n * .5; return (altura(p + vec2f(e, e * .4)) + altura(p + vec2f(-e, -e * .4)) + altura(p + vec2f(-e * .4, e)) + altura(p + vec2f(e * .4, -e))) * .25; }` : /* wgsl */`
fn media(p: vec2f) -> f32 { return altura(p); }`) + /* wgsl */`
@group(0) @binding(0) var<uniform> C: Caja; @group(0) @binding(1) var sale: texture_storage_2d<r32float, write>; @group(0) @binding(2) var<uniform> T: vec4u;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) { let i = g.xy + T.xy; if (any(i >= vec2u(u32(C.n)))) { return; } textureStore(sale, i, vec4f(media(C.o + (vec2f(i) + .5) * C.lado / C.n), 0., 0., 1.)); }`;

// Relieve medido de un sitio real: base de 16 bits en dos colores y, encima, el detalle fino que se le quitó, en raíz cuadrada
export const MEDIDA = CAJA + /* wgsl */`
@group(0) @binding(0) var<uniform> C: Caja; @group(0) @binding(1) var tB: texture_2d<f32>; @group(0) @binding(2) var tF: texture_2d<f32>; @group(0) @binding(3) var sale: texture_storage_2d<r32float, write>; @group(0) @binding(4) var<uniform> Q: vec4f; @group(0) @binding(5) var<uniform> T: vec4u;      // Q: cota más baja, cuánto detalle
fn b(i: vec2i) -> f32 { let c = textureLoad(tB, clamp(i, vec2i(0), vec2i(textureDimensions(tB)) - 1), 0); return (round(c.r * 255.) * 256. + round(c.g * 255.)) / 20. + Q.x; }
fn d(i: vec2i) -> f32 { let e = (textureLoad(tF, clamp(i, vec2i(0), vec2i(textureDimensions(tF)) - 1), 0).r * 255. - 128.) / 127.; return sign(e) * e * e * 16.; }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let i = g.xy + T.xy; if (any(i >= vec2u(u32(C.n)))) { return; } let u = (vec2f(i) + .5) / C.n; var x = u * vec2f(textureDimensions(tB)) - .5; var j = vec2i(floor(x)); var f = fract(x); var h = mix(mix(b(j), b(j + vec2i(1, 0)), f.x), mix(b(j + vec2i(0, 1)), b(j + vec2i(1, 1)), f.x), f.y);
  if (Q.y > 0.) { x = u * vec2f(textureDimensions(tF)) - .5; j = vec2i(floor(x)); f = fract(x); h += Q.y * mix(mix(d(j), d(j + vec2i(1, 0)), f.x), mix(d(j + vec2i(0, 1)), d(j + vec2i(1, 1)), f.x), f.y); } textureStore(sale, i, vec4f(h, 0., 0., 1.));
}`;
// Color del suelo y altura de los árboles, juntos en una foto
export const JUNTA = /* wgsl */`
@group(0) @binding(0) var tS: texture_2d<f32>; @group(0) @binding(1) var tC: texture_2d<f32>; @group(0) @binding(2) var s: sampler; @group(0) @binding(3) var sale: texture_storage_2d<rgba8unorm, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) { let u = (vec2f(g.xy) + .5) / vec2f(textureDimensions(sale)); let c = textureSampleLevel(tS, s, u, 0.).rgb; var a = textureSampleLevel(tC, s, u, 0.).r;
  if (textureDimensions(tC).x == 1u) { let v = c * c; a = max(clamp((.243 - dot(v, vec3f(.3, .6, .1))) / .09, 0., 1.) * 13., clamp((v.g / max(v.r, .01) - .96) * 9., 0., 1.) * 9.) / 51.; }      // fuera del cuadro medido no hay altura de árboles: se saca de lo oscuro o lo verde que es el suelo, calibrado con lo de dentro
  textureStore(sale, g.xy, vec4f(c, a)); }`;
// El suelo con los árboles puestos encima, para que la sombra del bosque llegue a cualquier distancia
export const COPAS = /* wgsl */`
@group(0) @binding(0) var H: texture_2d<f32>; @group(0) @binding(1) var tM: texture_2d<f32>; @group(0) @binding(2) var s: sampler; @group(0) @binding(3) var sale: texture_storage_2d<r32float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) { let n = vec2f(textureDimensions(sale)); let u = (vec2f(g.xy) + .5) / n; let c = textureSampleLevel(tM, s, u, 0.).a * 51.; textureStore(sale, g.xy, vec4f(textureLoad(H, vec2i(u * vec2f(textureDimensions(H))), 0).r + max(c - 2., 0.) * .9, 0., 0., 1.)); }`;

// Normal (x, z), humedad y hueco (0,5 llano; menos, barranco; más, cresta)
export const NORMAL = CAJA + /* wgsl */`
@group(0) @binding(0) var<uniform> C: Caja; @group(0) @binding(1) var H: texture_2d<f32>; @group(0) @binding(2) var sale: texture_storage_2d<rgba8unorm, write>; @group(0) @binding(3) var<uniform> T: vec4u;
fn h(i: vec2i) -> f32 { return textureLoad(H, clamp(i, vec2i(0), vec2i(i32(C.n) - 1)), 0).r; }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let i = vec2i(g.xy + T.xy); if (any(i >= vec2i(i32(C.n)))) { return; } let m = C.lado / C.n; let c = h(i);
  let a = vec2f(h(i + vec2i(1, 0)) - h(i - vec2i(1, 0)), h(i + vec2i(0, 1)) - h(i - vec2i(0, 1))) / (2. * m); let N = normalize(vec3f(-a.x, 1., -a.y));
  var hu = 0.; var cu = 0.; let e = max(1., 9. / m); for (var k = 0; k < 4; k++) { let r = i32(round(e * pow(2.2, f32(k)))); let u = (h(i + vec2i(r, 0)) + h(i - vec2i(r, 0)) + h(i + vec2i(0, r)) + h(i - vec2i(0, r))) * .25 - c; let z = u / (f32(r) * m); hu += max(z, 0.) * 1.3; cu -= z; }
  let agua = select(0., exp(-max(c - C.sol.w, 0.) / 7.), C.extra.x > .5);
  let r = fract(52.9829189 * fract(dot(vec2f(i), vec2f(.06711056, .00583715)))) - .5; textureStore(sale, i, vec4f(vec2f(N.x, N.z) * .5 + .5 + r / 255., clamp(hu * .8 + agua, 0., 1.), clamp(.5 + cu * .55, 0., 1.)));
}`;

export const MITAD = /* wgsl */`
@group(0) @binding(0) var t: texture_2d<f32>; @group(0) @binding(1) var sale: texture_storage_2d<rgba8unorm, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) { let i = vec2i(g.xy) * 2; if (any(g.xy >= textureDimensions(sale))) { return; } textureStore(sale, g.xy, (textureLoad(t, i, 0) + textureLoad(t, i + vec2i(1, 0), 0) + textureLoad(t, i + vec2i(0, 1), 0) + textureLoad(t, i + vec2i(1, 1), 0)) * .25); }`;

// Sombra de la montaña sobre todo el mapa: hasta qué altura llega en cada punto. En cada pasada se mira el doble de lejos, así que con diez basta.
export const SOMBRA = CAJA + /* wgsl */`
@group(0) @binding(0) var<uniform> C: Caja; @group(0) @binding(1) var H: texture_2d<f32>; @group(0) @binding(2) var sale: texture_storage_2d<r32float, write>; @group(0) @binding(3) var<uniform> T: vec4f;     // metros que se salta, primera
fn lee(q: vec2f) -> f32 { let n = vec2f(textureDimensions(H)); if (any(q < vec2f(0.)) || any(q > n)) { return -1e4; } let x = clamp(q - .5, vec2f(0.), n - 1.001); let i = vec2i(x); let f = fract(x); let m = vec2i(n) - 1; return mix(mix(textureLoad(H, i, 0).r, textureLoad(H, min(i + vec2i(1, 0), m), 0).r, f.x), mix(textureLoad(H, min(i + vec2i(0, 1), m), 0).r, textureLoad(H, min(i + vec2i(1, 1), m), 0).r, f.x), f.y); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = vec2f(textureDimensions(sale)); let k = vec2f(textureDimensions(H)) / n; let p = vec2f(g.xy) + .5; let q = p * k; let d = C.sol.xy * T.x * n.x / C.lado * k;
  textureStore(sale, g.xy, vec4f(max(select(lee(q), -1e4, T.y > .5), lee(q + d) - C.sol.z * T.x), 0., 0., 1.)); }`;

// Junta sombra, cielo que se ve desde el suelo, árboles que hay y luz que devuelven las laderas de alrededor cuando les da el sol
// En un sitio medido, el tercer dato no son los árboles (esos vienen en el mapa), sino la sombra del monte sin contar el bosque.
export const LUZ = (zona) => RUIDOS + CAJA + (zona.mapa ? '@group(0) @binding(5) var S2: texture_2d<f32>;' : zona.siembra) + /* wgsl */`
@group(0) @binding(0) var<uniform> C: Caja; @group(0) @binding(1) var H: texture_2d<f32>; @group(0) @binding(2) var S: texture_2d<f32>; @group(0) @binding(3) var N: texture_2d<f32>; @group(0) @binding(4) var sale: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let nh = i32(C.n); let ns = f32(textureDimensions(sale).x); let k = C.n / ns; let i = vec2i((vec2f(g.xy) + .5) * k); let h = textureLoad(H, i, 0).r; let m = C.lado / C.n; var v = 0.; var bo = 0.; let L = normalize(vec3f(C.sol.x, C.sol.z, C.sol.y));
  for (var a = 0; a < 8; a++) { let an = (f32(a) + .5) * .7853982; let d = vec2f(cos(an), sin(an)); var t = 0.; var r = 14.; var qm = i; for (var j = 0; j < 7; j++) { let q = i + vec2i(d * r / m); if (all(q >= vec2i(0)) && all(q < vec2i(nh))) { let u = (textureLoad(H, q, 0).r - h) / r; if (u > t) { t = u; qm = q; } } r *= 2.1; } v += 1. - t / sqrt(1. + t * t);
    if (t > .05) { let a2 = textureLoad(N, qm, 0).xy * 2. - 1.; let n2 = vec3f(a2.x, sqrt(max(0., 1. - dot(a2, a2))), a2.y); let da = smoothstep(-6., 10., textureLoad(H, qm, 0).r - textureLoad(S, vec2i(vec2f(qm) / k), 0).r); bo += max(dot(n2, L), 0.) * da * t / sqrt(1. + t * t); } }
  let q = textureLoad(N, i, 0); let nx = q.xy * 2. - 1.; let nn = vec3f(nx.x, sqrt(max(0., 1. - dot(nx, nx))), nx.y); ${zona.mapa ? 'let ter = textureLoad(S2, g.xy, 0).r;' : 'let e = siembra(C.o + (vec2f(g.xy) + .5) * C.lado / ns, h, nn, q.z, q.w); let ter = clamp(e[0] + e[1] + e[4], 0., 1.);'}
  textureStore(sale, g.xy, vec4f(textureLoad(S, g.xy, 0).r, v / 8., ter, bo / 8.));
}`;

// Lo que baja al procesador: alturas para no chocar, y la más baja y la más alta de cada parcela
export const TOPES = /* wgsl */`
@group(0) @binding(0) var H: texture_2d<f32>; @group(0) @binding(1) var<storage, read_write> A: array<f32>; @group(0) @binding(2) var<storage, read_write> B: array<vec2f>; @group(0) @binding(3) var<uniform> T: vec4u;      // lado de A, lado de B
var<workgroup> mn: array<f32, 64>; var<workgroup> mx: array<f32, 64>;
@compute @workgroup_size(8, 8) fn alturas(@builtin(global_invocation_id) g: vec3u) { let k = textureDimensions(H).x / T.x; if (any(g.xy >= T.xx)) { return; } var m = -1e9; for (var y = 0u; y < k; y++) { for (var x = 0u; x < k; x++) { m = max(m, textureLoad(H, g.xy * k + vec2u(x, y), 0).r); } } A[g.y * T.x + g.x] = m; }
@compute @workgroup_size(8, 8) fn cajas(@builtin(workgroup_id) w: vec3u, @builtin(local_invocation_index) l: u32) {
  let n = textureDimensions(H).x; let k = n / T.y; let p = w.xy * k; let e = max(k / 8u, 1u); var a = 1e9; var b = -1e9;      // con un punto de margen por los vecinos
  for (var y = 0u; y <= e; y++) { for (var x = 0u; x <= e; x++) { let h = textureLoad(H, min(p + vec2u(l % 8u, l / 8u) * e + vec2u(x, y), vec2u(n - 1u)), 0).r; a = min(a, h); b = max(b, h); } }
  mn[l] = a; mx[l] = b; workgroupBarrier(); if (l == 0u) { for (var i = 1u; i < 64u; i++) { a = min(a, mn[i]); b = max(b, mx[i]); } B[w.y * T.y + w.x] = vec2f(a, b); } }`;
