// Sombreadores del fondo lejano. Tres cuadrados de datos, uno dentro de otro, que se leen como una sola altura, un solo color y una sola luz.
export const N = 3072;

// Lo que hace falta para leer el relieve desde cualquier pieza:  ${relieve(2, 0)} declara el grupo 2 a partir del hueco 0.
export const relieve = (g, b) => /* wgsl */`
struct Lugar { niv: array<vec4f, 3>, sitio: vec4f, mas: vec4f };      // por nivel: metros por celda, altura mínima, paso;  sitio: centro x, z, cota cero, escala;  mas: detalle del mapa de luz, color
@group(${g}) @binding(${b}) var<uniform> Lu: Lugar;
@group(${g}) @binding(${b + 1}) var tAlt: texture_2d_array<u32>;
const NL = ${N}.;
fn enDatos(w: vec2f) -> vec2f { return (w - Lu.sitio.xy) / Lu.sitio.w; }      // metros del mundo a metros del sitio, desde su centro
fn pesoNivel(q: vec2f, i: u32) -> f32 { let l = NL * Lu.niv[i].x; let e = (l * .5 - max(abs(q.x), abs(q.y))) / l; return smoothstep(0., .06, e); }
fn celda_(i: u32, c: vec2i) -> f32 { return f32(textureLoad(tAlt, clamp(c, vec2i(0), vec2i(${N - 1})), i, 0).r) * Lu.niv[i].z + Lu.niv[i].y; }
fn altoNivel(q: vec2f, i: u32) -> f32 { let u = q / Lu.niv[i].x + NL * .5 - .5; let c = vec2i(floor(u)); let f = fract(u); return mix(mix(celda_(i, c), celda_(i, c + vec2i(1, 0)), f.x), mix(celda_(i, c + vec2i(0, 1)), celda_(i, c + 1), f.x), f.y); }
fn altoSitio(q: vec2f) -> f32 {
  let a = pesoNivel(q, 0u); if (a >= 1.) { return altoNivel(q, 0u); } let b = pesoNivel(q, 1u); var h = 0.; if (b < 1.) { h = altoNivel(q, 2u); } if (b > 0.) { h = mix(h, altoNivel(q, 1u), b); } if (a > 0.) { h = mix(h, altoNivel(q, 0u), a); } return h;
}
fn fondoAlto(w: vec2f) -> f32 { return (altoSitio(enDatos(w)) - Lu.sitio.z) * Lu.sitio.w; }
`;
export const color = (g, b) => /* wgsl */`
@group(${g}) @binding(${b}) var tCol: texture_2d_array<f32>;
fn fondoColor(w: vec2f, dx: vec2f, dy: vec2f) -> vec3f {
  let q = enDatos(w); var c = vec3f(0.); var r = 1.; for (var i = 0u; i < 3u; i++) { let k = select(pesoNivel(q, i), 1., i == 2u); if (k <= 0.) { continue; } let l = NL * Lu.niv[i].x; let e = 1. / (l * Lu.sitio.w); c += r * k * textureSampleGrad(tCol, sRep, q / l + .5, i, dx * e, dy * e).rgb; r *= 1. - k; if (r < .004) { break; } } return c;
}
`;

// Una vez al montar: sombra del sol con su penumbra, cielo que ve cada punto y pendiente, en un mapa que luego se filtra como una foto.
export const LUZ = relieve(0, 0) + /* wgsl */`
@group(0) @binding(2) var tCie0: texture_2d_array<f32>; @group(0) @binding(3) var s: sampler; @group(0) @binding(4) var sale: texture_storage_2d_array<rgba8unorm, write>;
struct T { sol: vec4f, tira: vec4u }; @group(0) @binding(5) var<uniform> Ti: T;      // tira: esquina, nivel, lado del mapa
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let c = g.xy + Ti.tira.xy; let i = Ti.tira.z; let n = f32(Ti.tira.w); if (any(c >= vec2u(Ti.tira.w))) { return; }
  let uv = (vec2f(c) + .5) / n; let L = NL * Lu.niv[i].x; let q = (uv - .5) * L; let e = max(L / n, Lu.niv[i].x); let S = Ti.sol.xyz;
  let gx = (altoSitio(q + vec2f(e, 0.)) - altoSitio(q - vec2f(e, 0.))) / (2. * e); let gz = (altoSitio(q + vec2f(0., e)) - altoSitio(q - vec2f(0., e))) / (2. * e); let N = normalize(vec3f(-gx, 1., -gz));
  var so = 1.; let nl = dot(N, S); if (nl <= 0.) { so = 0.; } else {
    let h0 = altoSitio(q) + e * .2; let sh = max(length(S.xz), 1e-3); let te = S.y / sh; let d = S.xz / sh; var t = e; let top = Lu.mas.z;
    for (var k = 0; k < 220; k++) { let z = h0 + te * t; if (z > top) { break; } let a = z - altoSitio(q + d * t); so = min(so, a / (t * .0093) + .5); if (so <= 0.) { so = 0.; break; } t += max(e * .8, a * .5); }
  }
  let vz = textureSampleLevel(tCie0, s, uv, i, 0.).r;
  textureStore(sale, c, i, vec4f(max(nl, 0.) * so, vz, N.x * .5 + .5, N.z * .5 + .5));
}`;

const V = /* wgsl */`
struct Tr { p: vec4f, m: vec4f };      // esquina x, z, lado del cuadro, cuánto baja la falda
@group(1) @binding(3) var<storage, read> trozos: array<Tr>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) y: f32 };
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> V {
  let T = trozos[i]; let g = vec2f(f32(v % 35u), f32(v / 35u)) - 1.; let r = clamp(g, vec2f(0.), vec2f(32.)); let q = T.p.xy + r * T.p.z; var h = altoSitio(q); if (any(g != r)) { h -= T.p.w; }
  let w = q * Lu.sitio.w + Lu.sitio.xy; let y = (h - Lu.sitio.z) * Lu.sitio.w; let d = w - M.cam.xz;
  let p = vec3f(w.x, y - dot(d, d) * 6.8e-8, w.y); return V(M.vp * vec4f(p, 1.), p, y);      // la Tierra es redonda: a 50 km, 170 m menos (con la refracción ya descontada)
}`;
export const PINTA = (materia) => relieve(1, 0) + color(1, 2) + V + /* wgsl */`
@group(1) @binding(4) var tLuz: texture_2d_array<f32>; @group(1) @binding(5) var tVer: texture_2d_array<f32>;
struct Luz { dir: f32, cielo: f32, N: vec3f, verde: f32 };
fn luzDe(w: vec2f, dx: vec2f, dy: vec2f) -> Luz {
  let q = enDatos(w); var c = vec4f(0.); var v = 0.; var r = 1.; for (var i = 0u; i < 3u; i++) { let k = select(pesoNivel(q, i), 1., i == 2u); if (k <= 0.) { continue; } let l = NL * Lu.niv[i].x; let e = 1. / (l * Lu.sitio.w); let u = q / l + .5; c += r * k * textureSampleGrad(tLuz, sRep, u, i, dx * e, dy * e); v += r * k * textureSampleGrad(tVer, sRep, u, i, dx * e, dy * e).g; r *= 1. - k; if (r < .004) { break; } }
  let n = c.zw * 2. - 1.; return Luz(c.x, c.y, normalize(vec3f(n.x, sqrt(max(1. - dot(n, n), .0004)), n.y)), v);
}
// Ruido que se apaga solo cuando su grano baja de un punto de pantalla: lejos queda su media y no hormiguea.
fn vivo(tam: f32, h: f32) -> f32 { return smoothstep(.5, .16, h / tam); }
fn rui(p: vec3f, tam: vec3f, h: f32) -> f32 { let k = vivo(min(tam.x, tam.y) , h); if (k <= 0.) { return 0.; } return (textureSampleLevel(tRui, sRep, p / tam * .125, 0.).b - .5) * 2.6 * k; }
struct Mat { alb: vec3f, bulto: vec3f, hueco: f32 };      // color, cuánto se tuerce la normal y cuánta luz tapan las grietas
${materia}
@fragment fn fs(v: V) -> Sale {
  let dx = dpdx(v.p); let dy = dpdy(v.p); let afila = Lu.mas.w; let ux = dx.xz * afila; let uy = dy.xz * afila; var Ng = normalize(cross(dy, dx)); Ng *= sign(Ng.y + 1e-6);
  let l = luzDe(v.p.xz, ux, uy); let d = v.p - M.cam.xyz; let z = length(d); let Vi = -d / z;
  let h = min(length(dx), length(dy)) + z * 1e-5;      // metros por punto, por el lado corto
  let base = fondoColor(v.p.xz, ux, uy); let pared = smoothstep(.75, .5, Ng.y); let N = normalize(mix(l.N, Ng, pared * .8));
  var m = materia(vec3f(v.p.x, v.y, v.p.z), N, Ng, base, l.verde, h); let Nd = normalize(N + m.bulto);
  // directa: la del mapa ya viene promediada con su sombra; el detalle solo le suma lo que él tuerce
  let L = M.sol.xyz; let cu = max(dot(l.N, L), .06); let ab = sat(l.dir / cu); let suave_ = max(dot(Nd, L), 0.) * ab; var dir = mix(max(l.dir + (dot(Nd, L) - dot(N, L)) * ab, 0.), suave_, pared); dir *= smoothstep(-.12, .1, dot(Ng, L)) * (1. - m.hueco * .55);
  let nube = nubeSol(v.p); let sol = ESOL * dir * nube;
  // indirecta: cielo que ve y suelo alumbrado de alrededor
  let q = enDatos(v.p.xz); let le = NL * Lu.niv[1].x; let suelo = textureSampleLevel(tCol, sRep, clamp(q / le, vec2f(-.48), vec2f(.48)) + .5, 1, 6.5).rgb;
  let alto = cielo(vec3f(.35, .87, .35), 6.); let lado = cielo(normalize(vec3f(Nd.x, max(Nd.y, 0.) + .45, Nd.z)), 6.); let ci = mix(alto, lado, .6); let ve = l.cielo * mix(1., .5 + .5 * sat(Nd.y), pared) ;
  let ind = ci * ve + suelo * (ESOL * L.y * mix(.55, .9, nube) + alto) * (1. - ve) * .85;
  // arena y roca a contraluz devuelven algo más de luz rasante (Oren y Nayar 1994)
  let c = m.alb * (sol + ind * (1. - m.hueco)); let uv = v.s.xy * M.tam.zw; let zc = dot(d, M.f.xyz);
  return Sale(vec4f(conBruma(lejania(c, d), uv, min(zc, LEJOS)), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;

export const FONDO = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), q); }
@fragment fn fs(v: V) -> Sale {
  let d = normalize(M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w); let p = M.cam.xyz + d * 90000.; let mu = dot(d, M.sol.xyz); var c = cieloVivo(vec3f(d.x, max(d.y, 0.), d.z), 0.);
  c += ESOL * (smoothstep(.999983, .999991, mu) * 900. + pow(sat(mu), 6000.) * 3.); return Sale(vec4f(c, 1.), vec4f(vel(p, p), 0., 1.));
}`;
export const ABRE_CIELO = /* wgsl */`
@group(0) @binding(0) var sale: texture_storage_2d<rgba16float, write>; @group(0) @binding(1) var t: texture_2d<f32>; @group(0) @binding(2) var s: sampler; @group(0) @binding(3) var<uniform> U: vec4f;      // giro, mínimo, máximo, fuerza
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) { let uv = (vec2f(g.xy) + .5) / vec2f(textureDimensions(sale)); let c = textureSampleLevel(t, s, vec2f(uv.x - U.x, uv.y), 0.).rgb; textureStore(sale, g.xy, vec4f(exp2(mix(vec3f(U.y), vec3f(U.z), c)) * U.w, 1.)); }`;
