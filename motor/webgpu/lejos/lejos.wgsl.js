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
// Matas y árboles de pie, uno por casilla como mucho. Los da cada lugar por tamaños (mt.clases: lado de la casilla, casillas a cada lado, radio de la más chica y de la más grande, alto partido por radio, desde qué distancia);
// mt.hay dice en WGSL cuántos crecen en cada sitio. Más allá ya los lleva la foto de satélite.
const PLANTA = (mt) => /* wgsl */`
fn azar2(p: vec2f) -> vec4f { var q = fract(vec4f(p.xyxy) * vec4f(.1031, .1030, .0973, .1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
struct Mata { p: vec2f, ra: f32, r: vec4f };
const NC = ${mt.clases.length}u; const CLASE = array<vec4f, NC>(${mt.clases.map((x) => `vec4f(${x.slice(0, 4).join()})`).join()}); const CLASE2 = array<vec2f, NC>(${mt.clases.map((x) => `vec2f(${x[4]}, ${x[5] || .01})`).join()});
${mt.hay}
fn mata(c: vec2f, i: u32) -> Mata {
  let K = CLASE[i]; let r = azar2(c + f32(i) * 57.); let p = (c + .5 + (r.yz - .5) * .9) * K.x; let far = K.x * K.y; let ds = length(p - M.cam.xz); if (ds > far || r.x >= hayMata(p, i)) { return Mata(p, 0., r); }
  return Mata(p, mix(K.z, K.w, r.w * r.w) * smoothstep(far, far * .8, ds) * smoothstep(CLASE2[i].y * .85, CLASE2[i].y, ds), r);
}
// Sombra que dejan en el suelo, para que no floten
fn bajoMatas(p: vec2f) -> f32 { var o = 1.; let sh = M.sol.xz / max(M.sol.y, .25); for (var i = 0u; i < NC; i++) { let K = CLASE[i]; if (length(p - M.cam.xz) > K.x * K.y) { continue; }
  let m = mata(floor((p + sh * K.w * .35) / K.x), i); if (m.ra <= 0.) { continue; } let v = m.p - p; let t = clamp(dot(v, sh) / max(dot(sh, sh), 1e-3), 0., m.ra * 1.3); let d = length(v - sh * t) / m.ra; o *= mix(.34, 1., smoothstep(.55, 1.15, d)); } return o; }
`;
export const PINTA = (materia, mt) => relieve(1, 0) + color(1, 2) + V + '@group(1) @binding(5) var tVer: texture_2d_array<f32>;' + (mt ? PLANTA(mt) : 'fn bajoMatas(p: vec2f) -> f32 { return 1.; }') + /* wgsl */`
@group(1) @binding(4) var tLuz: texture_2d_array<f32>; @group(1) @binding(6) var tDet: texture_2d_array<f32>;
// Roca fotografiada (0 columnas, 1 estratos, 2 bloques, 3 granito): xy, cuánto tuerce la normal; z, claro u oscuro alrededor de 1. Filtrada como cualquier foto: lejos queda su media.
fn det(i: i32, u: vec2f, dx: vec2f, dy: vec2f, tam: vec2f) -> vec3f { let t = textureSampleGrad(tDet, sRep, u / tam, i, dx / tam, dy / tam).rgb; return vec3f(t.xy * 2. - 1., t.z * 2.5); }
struct Pared { n: vec3f, y: f32 };
fn enPared(i: i32, p: vec3f, dx: vec3f, dy: vec3f, Ng: vec3f, tam: vec2f) -> Pared {      // de lado: la cara que mire más a este o a sur manda
  let k = smoothstep(.42, .58, abs(Ng.x) / (abs(Ng.x) + abs(Ng.z) + 1e-5)); var r = Pared(vec3f(0.), 0.); let s = vec2f(1., -1.);
  if (k < 1.) { let t = det(i, p.xy * s, dx.xy * s, dy.xy * s, tam); r.n += vec3f(t.x, t.y, 0.) * (1. - k); r.y += t.z * (1. - k); }
  if (k > 0.) { let t = det(i, p.zy * s, dx.zy * s, dy.zy * s, tam); r.n += vec3f(0., t.y, t.x) * k; r.y += t.z * k; } return r;
}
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
  var m = materia(vec3f(v.p.x, v.y, v.p.z), dx, dy, N, Ng, base, l.verde, h); let Nd = normalize(N + m.bulto);
  // directa: la del mapa ya viene promediada con su sombra; el detalle solo le suma lo que él tuerce
  let L = M.sol.xyz; let cu = max(dot(l.N, L), .06); let ab = sat(l.dir / cu); let suave_ = max(dot(Nd, L), 0.) * ab; var dir = mix(max(l.dir + (dot(Nd, L) - dot(N, L)) * ab, 0.), suave_, pared); dir *= smoothstep(-.12, .1, dot(Ng, L)) * (1. - m.hueco * .55) * bajoMatas(v.p.xz);
  let nube = nubeSol(v.p); let sol = ESOL * dir * nube;
  // indirecta: cielo que ve y suelo alumbrado de alrededor
  let q = enDatos(v.p.xz); let le = NL * Lu.niv[1].x; let suelo = textureSampleLevel(tCol, sRep, clamp(q / le, vec2f(-.48), vec2f(.48)) + .5, 1, 6.5).rgb;
  let alto = cielo(vec3f(.35, .87, .35), 6.); let lado = cielo(normalize(vec3f(Nd.x, max(Nd.y, 0.) + .45, Nd.z)), 6.); let ci = mix(alto, lado, .6); let ve = l.cielo * mix(1., .5 + .5 * sat(Nd.y), pared) ;
  let ind = ci * ve + suelo * (ESOL * L.y * mix(.55, .9, nube) + alto) * (1. - ve) * .85;
  // arena y roca a contraluz devuelven algo más de luz rasante (Oren y Nayar 1994)
  let c = m.alb * (sol + ind * (1. - m.hueco)); let uv = v.s.xy * M.tam.zw; let zc = dot(d, M.f.xyz);
  return Sale(vec4f(conBruma(lejania(c, d), uv, min(zc, LEJOS)), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;

export const PINTA_MATAS = (mt) => relieve(1, 0) + '@group(1) @binding(5) var tVer: texture_2d_array<f32>;' + PLANTA(mt) + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec2f, @location(2) @interpolate(flat) r: vec4f, @location(3) @interpolate(flat) ra: f32 };
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) n: u32) -> V {
  var i = 0u; var j = n; loop { let l = u32(CLASE[i].y) * 2u; if (j < l * l || i == NC - 1u) { break; } j -= l * l; i++; } let K = CLASE[i]; let l = u32(K.y) * 2u; let c = floor(M.cam.xz / K.x) + vec2f(f32(j % l), f32(j / l)) - K.y; let m = mata(c, i);
  if (m.ra <= 0. || dot(vec3f(m.p.x, M.cam.y, m.p.y) - M.cam.xyz, M.f.xyz * vec3f(1., 0., 1.)) < -3.) { return V(vec4f(0., 0., -1., 1.), vec3f(0.), vec2f(0.), vec4f(0.), 0.); }
  let q = vec2f(f32(v & 1u), f32(v >> 1u)) * 2. - 1.; let a = m.p; let y = fondoAlto(a); let gx = fondoAlto(a + vec2f(4., 0.)) - y; let gz = fondoAlto(a + vec2f(0., 4.)) - y; let baja = select(0., 1e4, length(vec2f(gx, gz)) > 1.9);      // en pared no crece nada
  let D = m.p - M.cam.xz; let al = m.ra * CLASE2[i].x; var p = vec3f(m.p.x, y - dot(D, D) * 6.8e-8 - baja + al * ${mt.pino ? '1.2' : '.72'}, m.p.y); p += M.r.xyz * q.x * m.ra * 1.25 + normalize(mix(M.u.xyz, vec3f(0., 1., 0.), .7)) * q.y * al * 1.25; p.x += sin(M.t.x * 1.7 + m.p.x * .05 + m.r.x * 6.) * .02 * (q.y + 1.) * m.ra;
  return V(M.vp * vec4f(p, 1.), p, q * 1.25, m.r, m.ra);
}
@fragment fn fs(v: V) -> Sale {
  let u = v.q * .5 + v.r.yz * 9.; let n = textureSampleLevel(tRui, sRep, vec3f(u * .35, v.r.w), 0.).b - .5; let n2 = textureSampleLevel(tRui, sRep, vec3f(u * 1.3, v.r.w), 0.).b - .5; let gr = fwidth(v.q.x); let lej = smoothstep(.5, .1, gr);
  let n3 = textureSampleLevel(tRui, sRep, vec3f(u * 3.9, v.r.w), 0.).b - .5; let gru = (n * 1.3 + n2 * 1.5 + n3 * 1.6 * smoothstep(.12, .03, gr)) * lej * .8;
  ${mt.pino ? 'let hy = v.q.y * .4 + .5; let r = abs(v.q.x) / max((1. - hy) * mix(.95, 1.25, v.r.y) + .04, .01) + gru * .8 + .22 * sin(hy * 46. + v.r.x * 40. + abs(v.q.x) * 5.) * lej; if (r > .92 || hy > .985 || (hy < .10 && abs(v.q.x) > .06)) { discard; }' : 'let r = length(v.q * vec2f(1., select(1.12, .95, v.q.y < 0.))) + gru; if (r > .92) { discard; }'}
  let z = sqrt(max(1. - min(dot(v.q, v.q), 1.), .0)); let N = normalize(M.r.xyz * v.q.x + vec3f(0., 1., 0.) * (v.q.y * .8 + .35) - M.f.xyz * z + vec3f(n, n2, -n) * 1.4 * lej);
  let alb = ${mt.color} * (1. + (1.1 * n2 + 1.6 * n3 * smoothstep(.12, .03, gr)) * lej); let ao = mix(.35, 1., smoothstep(-1., .5, v.q.y)) * (1. - .5 * sat(-n * 2.) * lej); let L = M.sol.xyz;
  let sol = ESOL * nubeSol(v.p) * (max(dot(N, L), 0.) * .75 + .16 * sat(dot(M.f.xyz, L)) + .05) * mix(.55, 1., ao); let ci = mix(cielo(vec3f(.3, .9, .3), 6.), cielo(normalize(vec3f(N.x, abs(N.y) + .4, N.z)), 6.), .5); let c = alb * (sol + (ci + ESOL * L.y * .05) * ao);
  let d = v.p - M.cam.xyz; let zc = dot(d, M.f.xyz); return Sale(vec4f(conBruma(lejania(c, d), v.s.xy * M.tam.zw, min(zc, LEJOS)), 1.), vec4f(vel(v.p, v.p), 0., 1.));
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
