// Sombreadores del mundo de cubos. MIO se cambia por el número de grupo: 1 en opaco y sombra, 2 en el agua (el 1 es PINTADO).
import { BL, N, NY, Y0, DIR, U, V } from './mundo.js';
import { HONDO } from './texturas.js';
const f = (x) => (Number.isInteger(x) ? `${x}.` : `${x}`), v3 = (a) => `vec3f(${a.map(f).join(', ')})`, tabla = (n, l) => `const ${n} = array<vec3f, ${l.length}>(${l.map(v3).join(', ')});\n`;

// Sol cuadrado, cielo de día y nubes de cubos. El sol manda la luz; el cielo es lo que rellena las sombras.
export const AIRE = /* wgsl */`
const HOR = vec3f(1.0, 1.72, 2.75); const CEN = vec3f(.13, .43, 1.6);
fn azul(d: vec3f) -> vec3f { let y = max(d.y, 0.); let mu = clamp(dot(d, SOL), 0., 1.); return mix(HOR, CEN, 1. - pow(1. - y, 2.6)) + vec3f(1.5, 1.15, .7) * pow(mu, 9.) * .55; }
fn ejesSol() -> mat3x3f { let r = normalize(cross(SOL, vec3f(0., 1., 0.))); return mat3x3f(r, cross(r, SOL), SOL); }
fn discoSol(d: vec3f) -> vec3f { let q = d * ejesSol(); if (q.z <= 0.) { return vec3f(0.); } let p = abs(q.xy / q.z); let m = max(p.x, p.y); return vec3f(1., .93, .74) * (smoothstep(.066, .0645, m) * 46. + exp(-max(m - .065, 0.) * 26.) * 1.1); }
const NUB = vec4f(150., 8., 14., .66);       // altura, grosor, lado de cada cubo, cuánto cielo queda libre
fn hayNube(c: vec2f) -> bool { let q = floor(c); let h = fract(sin(dot(floor(q / 3.), vec2f(127.1, 311.7))) * 43758.5453); let h2 = fract(sin(dot(floor((q + 1.) / vec2f(5., 2.)), vec2f(269.5, 183.3))) * 43758.5453); let h3 = fract(sin(dot(q, vec2f(41.3, 289.1))) * 43758.5453); return h * .5 + h2 * .42 + h3 * .12 > NUB.w; }
/** Color y opacidad de las nubes que cruza el rayo. */
fn nubes(o: vec3f, d: vec3f, t: f32) -> vec4f {
  if (d.y < .035 || o.y > NUB.x) { return vec4f(0.); } let t0 = (NUB.x - o.y) / d.y; let t1 = (NUB.x + NUB.y - o.y) / d.y; if (t0 > 3200.) { return vec4f(0.); }
  let mv = vec2f(t * 1.1 + 40., 13.); var p = (o.xz + d.xz * t0 + mv) / NUB.z; let dd = d.xz / NUB.z; var s = t0; var cara = vec3f(0., -1., 0.); var c = floor(p); let paso = sign(dd); var mas = select((c + step(vec2f(0.), dd) - p) / dd, vec2f(1e9), abs(dd) < vec2f(1e-6)); let inc = abs(1. / dd);
  for (var i = 0; i < 14; i++) {
    if (hayNube(c)) { let ar = NUB.x + NUB.y; let y = (o.y + d.y * s - NUB.x) / NUB.y; let l = max(dot(cara, SOL), 0.); let luz = select(mix(vec3f(1.5, 1.75, 2.2), vec3f(2., 2.2, 2.5), y), vec3f(1.45, 1.7, 2.15), cara.y < -.5) + vec3f(2.6, 2.3, 1.8) * l + vec3f(1.6, 1.3, .8) * pow(clamp(dot(d, SOL), 0., 1.), 6.); return vec4f(luz, .93 * smoothstep(3200., 900., s)); }
    if (mas.x < mas.y) { s = t0 + mas.x; c.x += paso.x; mas.x += inc.x; cara = vec3f(-paso.x, 0., 0.); } else { s = t0 + mas.y; c.y += paso.y; mas.y += inc.y; cara = vec3f(0., 0., -paso.y); }
    if (s > t1) { break; }
  }
  return vec4f(0.);
}
`;

// Recorrer la rejilla de cubos con un rayo: luz rebotada (una vez, al cargar) y reflejos del agua.
export const REJA = /* wgsl */`
const BL = ${f(BL)}; const NX = ${N}; const NY = ${NY}; const CEN0 = vec3f(${f(N / 2)}, ${f(Y0 - 1)}, ${f(N / 2)});
${tabla('DIRE', DIR)}${tabla('UU', U)}${tabla('VV', V)}
fn celdaEn(p: vec3i) -> u32 { if (p.y >= NY || any(p.xz < vec2i(0)) || any(p.xz >= vec2i(NX))) { return 0u; } if (p.y < 0) { return 3u; } let i = u32(p.x + NX * (p.z + NX * p.y)); return (Vox[i >> 2u] >> ((i & 3u) * 8u)) & 255u; }
fn macizo(id: u32) -> bool { return id != 0u && id != 9u; }
struct Toca { id: u32, d: i32, t: f32, c: vec3i };
fn traza(o: vec3f, d: vec3f, lejos: f32, pasos: i32) -> Toca {
  var c = vec3i(floor(o)); let s = sign(d); let inc = abs(1. / select(d, vec3f(1e-7), abs(d) < vec3f(1e-7))); var m = select(o - floor(o), floor(o) + 1. - o, d > vec3f(0.)) * inc; var t = 0.; var k = -1;
  for (var i = 0; i < pasos; i++) {
    let id = celdaEn(c); if (macizo(id) && i > 0) { return Toca(id, k, t, c); }
    if (m.x < m.y && m.x < m.z) { t = m.x; m.x += inc.x; c.x += i32(s.x); k = select(0, 1, s.x > 0.); } else if (m.y < m.z) { t = m.y; m.y += inc.y; c.y += i32(s.y); k = select(2, 3, s.y > 0.); } else { t = m.z; m.z += inc.z; c.z += i32(s.z); k = select(4, 5, s.z > 0.); }
    if (t > lejos || c.y >= NY || any(c.xz < vec2i(0)) || any(c.xz >= vec2i(NX))) { break; }
  }
  return Toca(0u, -1, 1e9, c);
}
`;

const CUECE = (media) => /* wgsl */`
@group(0) @binding(0) var<storage, read> Vox: array<u32>; @group(0) @binding(1) var<uniform> P: vec4u;
${REJA}${AIRE}
${tabla('TONO', media)}
fn h1(n: u32) -> f32 { var x = n * 747796405u + 2891336453u; x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u; return f32((x >> 22u) ^ x) / 4294967295.; }
fn llega(o: vec3f, d: vec3f) -> vec3f {      // luz que viene por un rayo: cielo, o lo que devuelve el primer cubo que toca
  let q = traza(o, d, 60., 90); if (q.id == 0u) { return azul(d); }
  let n = DIRE[q.d]; var c = TONO[q.id]; if (q.id == 1u && q.d != 2) { c = TONO[2]; } let p = o + d * (q.t - .002); var l = mix(vec3f(.34, .40, .52), vec3f(.62, .82, 1.25), n.y * .5 + .5) * .8; let nl = dot(n, SOL);
  if (nl > 0.) { let z = traza(p + n * .01, SOL, 70., 90); if (z.id == 0u) { l += ESOL * nl; } } return c * l;
}
fn bola(n: vec3f, a: f32, b: f32) -> vec3f { let r = sqrt(a); let g = b * 6.2831853; let u = select(vec3f(0., 0., 1.), vec3f(1., 0., 0.), abs(n.y) > .5); let v = cross(n, u); return normalize(u * r * cos(g) + v * r * sin(g) + n * sqrt(max(1. - a, 0.))); }
fn pack(c: vec3f) -> u32 { let q = vec3u(sqrt(clamp(c / 10., vec3f(0.), vec3f(1.))) * 1023. + .5); return q.x | (q.y << 10u) | (q.z << 20u); }
`;
/** Luz de cada esquina de cada cara: 4 rayos por turno, repartidos entre las 4 celdas que la tocan. Dos caras con la misma esquina reciben lo mismo. */
export const LUZ_CARAS = (media, rayos) => CUECE(media) + /* wgsl */`
@group(0) @binding(2) var<storage, read> Ca: array<vec2u>; @group(0) @binding(3) var<storage, read_write> Lu: array<vec4u>;
@compute @workgroup_size(16) fn main(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x + P.x; if (i >= P.y) { return; } let a = Ca[i].x; let d = i32((a >> 25u) & 7u); let n = DIRE[d]; let u = UU[d]; let v = VV[d];
  let o = vec3f(vec3u(a & 511u, (a >> 9u) & 127u, (a >> 16u) & 511u)) + max(n, vec3f(0.)) + max(-u, vec3f(0.)) + max(-v, vec3f(0.)); var r: vec4u;
  for (var e = 0u; e < 4u; e++) {
    let p = o + u * f32(e & 1u) + v * f32(e >> 1u); var s = vec3f(0.); let gi = h1(u32(p.x) * 73u + u32(p.y) * 1009u + u32(p.z) * 9176u);
    for (var k = 0u; k < ${rayos}u; k++) { let su = select(-1., 1., (k & 1u) == 0u); let sv = select(-1., 1., (k & 2u) == 0u); let x = (f32(k) + .5) / ${rayos}.; let w = p + n * (.08 + .5 * fract(f32(k) * .7548 + .2)) + u * su * (.06 + .86 * fract(f32(k) * .5698)) + v * sv * (.06 + .86 * fract(f32(k) * .3247 + .4)); if (macizo(celdaEn(vec3i(floor(w))))) { continue; } s += llega(w, bola(n, x, fract(f32(k) * .618034 + gi * .25))); }
    r[e] = pack(s / ${rayos}.); }
  Lu[i] = r;
}`;
/** Luz en el aire alrededor de la escena, en seis direcciones: la toman el dragón, la oveja y lo que se mueve. */
export const VOL = { n: [64, 28, 64], o: [-30, -9, -24] };      // celdas, y esquina en celdas desde el origen
export const LUZ_AIRE = (media, rayos) => CUECE(media) + /* wgsl */`
@group(0) @binding(2) var sale: texture_storage_3d<rgba16float, write>;
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let p = vec3f(g) + .5 + ${v3(VOL.o)} + CEN0; let s = f32(!macizo(celdaEn(vec3i(floor(p))))); let gz = g.z;
  for (var d = 0; d < 6; d++) { var c = vec3f(0.); if (s > 0.) { for (var k = 0u; k < ${rayos}u; k++) { c += llega(p, bola(DIRE[d], (f32(k) + .5) / ${rayos}., fract(f32(k) * .618034))); } } textureStore(sale, vec3u(g.x, g.y + u32(d) * ${VOL.n[1]}u, gz), vec4f(c / ${rayos}. * s, s)); }
}`;

export const AMBIENTE = (g, b) => /* wgsl */`
@group(${g}) @binding(${b}) var tAmb: texture_3d<f32>;
fn caraAmb(q: vec3f, d: i32) -> vec4f { let y = clamp(q.y, .5 / ${f(VOL.n[1])}, 1. - .5 / ${f(VOL.n[1])}); return textureSampleLevel(tAmb, sFij, vec3f(q.x, (y + f32(d)) / 6., q.z), 0.); }
fn ambiente(p: vec3f, N: vec3f) -> vec3f { let q = (p / ${f(BL)} - ${v3(VOL.o)}) / ${v3(VOL.n)}; let w = N * N; let a = caraAmb(q, select(1, 0, N.x > 0.)) * w.x + caraAmb(q, select(3, 2, N.y > 0.)) * w.y + caraAmb(q, select(5, 4, N.z > 0.)) * w.z; return a.rgb / max(a.a, .08); }
`;

export const CIELO = /* wgsl */`
@group(0) @binding(0) var sale: texture_storage_2d<rgba16float, write>;
${AIRE}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let uv = (vec2f(g.xy) + .5) / vec2f(textureDimensions(sale)); let a = (uv.x - .5) * 6.2831853; let b = uv.y * 3.14159265; let d = vec3f(cos(a) * sin(b), cos(b), sin(a) * sin(b));
  var c = azul(d) + min(discoSol(d), vec3f(12.)); let n = nubes(vec3f(0., 3., 0.), d, 0.); c = mix(c, n.rgb, n.a); if (d.y < 0.) { c = mix(c, vec3f(.34, .46, .22), clamp(-d.y * 9., 0., 1.)); } textureStore(sale, g.xy, vec4f(c, 1.));
}`;
export const FONDO = AIRE + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), q); }
@fragment fn fs(v: V) -> Sale { let d = normalize(M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w); let p = M.cam.xyz + d * 3000.; var c = azul(d) + discoSol(d); let n = nubes(M.cam.xyz, d, M.t.x); c = mix(c, n.rgb, n.a); return Sale(vec4f(c, 1.), vec4f(vel(p, p), 0., 1.)); }`;

// ---------- superficie de un cubo: cada cuadrito de la textura es una columnita con su altura ----------
const PIEL = /* wgsl */`
const HONDO = array<f32, ${HONDO.length}>(${HONDO.map(f).join(', ')});
struct Piel { c: vec3f, n: vec3f, h: f32, so: f32, fuera: bool };
fn lee(q: vec2i, k: i32) -> vec4f { return textureLoad(tTex, q & vec2i(15), k, 0); }
/** uv en cuadritos (v hacia arriba); v y l, vista y sol en los ejes de la cara (u, v, normal). */
fn piel(uv0: vec2f, k: i32, vis: vec3f, l: vec3f, ddx: vec2f, ddy: vec2f, cerca: f32) -> Piel {
  var o: Piel; let hoja = k == 8 || k == 9; let H = HONDO[k] * cerca; o.n = vec3f(0., 0., 1.); o.so = 1.; o.fuera = false;
  let m = textureSampleGrad(tTex, sRep, vec2f(uv0.x, 16. - uv0.y) / 16., k, vec2f(ddx.x, -ddx.y) / 22., vec2f(ddy.x, -ddy.y) / 22.);
  if (cerca < .02) { o.c = m.rgb; o.h = .7; if (hoja) { o.fuera = m.a < .28; o.c *= .8; } return o; }
  // rayo por el relieve: baja de altura 1 a 0
  let rd = vec2f(-vis.x, -vis.y) / max(vis.z, .08) * H; var c = vec2i(floor(uv0)); let s = sign(rd); let inc = abs(1. / select(rd, vec2f(1e-6), abs(rd) < vec2f(1e-6))); var ma = select(fract(uv0), 1. - fract(uv0), rd > vec2f(0.)) * inc; var t = 0.; var n = vec3f(0., 0., 1.); var px = lee(vec2i(c.x, 15 - c.y), k); var z = 1.;
  for (var i = 0; i < 12; i++) {
    let h = select(px.a, -1., hoja && px.a < .05); let sig = min(ma.x, ma.y);
    if (1. - t <= h) { z = 1. - t; break; }                                   // choca con el lado de la columnita
    if (1. - sig <= h) { t = 1. - h; z = h; n = vec3f(0., 0., 1.); break; }     // cae encima
    if (sig >= 1.) { if (hoja) { o.fuera = true; } t = 1.; z = 0.; n = vec3f(0., 0., 1.); break; }
    t = sig; if (ma.x < ma.y) { ma.x += inc.x; c.x += i32(s.x); n = vec3f(-s.x, 0., 0.); } else { ma.y += inc.y; c.y += i32(s.y); n = vec3f(0., -s.y, 0.); } px = lee(vec2i(c.x, 15 - c.y), k);
  }
  let q = uv0 + rd * t; o.h = z; o.n = n;
  // sombra que se hacen los cuadritos entre sí
  if (l.z > .05 && dot(n, l) > 0.) { let sd = l.xy / l.z * H; var a = 1.; let p0 = q + n.xy * .02; for (var i = 1; i <= 5; i++) { let e = f32(i) * .2 * (1. - z); let w = lee(vec2i(i32(floor(p0.x + sd.x * e)), 15 - i32(floor(p0.y + sd.y * e))), k).a; if (w > z + e + .02) { a = 0.; break; } } o.so = mix(1., a, cerca); }
  // canto redondeado: el filo de cada cuadrito coge algo de la luz de al lado
  let fr = fract(q) - .5; let fi = smoothstep(vec2f(.3), vec2f(.5), abs(fr)) * sign(fr); if (n.z > .5) { let lx = lee(vec2i(c.x + i32(sign(fr.x)), 15 - c.y), k).a; let ly = lee(vec2i(c.x, 15 - c.y - i32(sign(fr.y))), k).a; o.n = normalize(vec3f(fi * vec2f(clamp((z - lx) * 1.6, -.2, .7), clamp((z - ly) * 1.6, -.2, .7)), 1.)); }
  o.c = mix(m.rgb, px.rgb, cerca); return o;
}
/** Luz de una superficie de cubos. ind: lo que llega rebotado. */
fn alumbra(c: vec3f, N: vec3f, Ng: vec3f, V0: vec3f, p: vec3f, ind: vec3f, h: f32, so1: f32, k: i32, g: f32) -> vec3f {
  let ndl = dot(N, M.sol.xyz); let hoja = k == 8 || k == 9; var so = 0.; let ng = dot(Ng, M.sol.xyz); if ((ndl > 0. && ng > -.05) || hoja) { so = solMontana(p + Ng * .06 + M.sol.xyz * .1, .00035, g) * solDragon(p + Ng * .03, .0045, g, .001); }
  let oc = mix(.42, 1., h); var L = c * (ind * oc + ESOL * max(ndl, 0.) * so * so1);
  if (hoja) { L += c * vec3f(1.25, 1.3, .4) * ESOL * so * (.16 * sat(-ndl) + .5 * pow(sat(dot(-V0, M.sol.xyz)), 4.) + .05); }
  let rug = select(.75, .5, k == 3 || k == 4); let F = fresnel(vec3f(.03), sat(dot(N, V0))) * pow(1. - rug, 1.4); L += min(brillo(N, V0, M.sol.xyz, rug, vec3f(.03)) * PI, vec3f(1.)) * ESOL * so * so1 * .6 + ind * F * oc; return L;
}
`;

const DATOS = /* wgsl */`
@group(MIO) @binding(0) var<storage, read> Ca: array<vec2u>; @group(MIO) @binding(1) var<storage, read> Lu: array<vec4u>; @group(MIO) @binding(2) var tTex: texture_2d_array<f32>; @group(MIO) @binding(3) var<storage, read> Vox: array<u32>;
fn abreL(x: u32) -> vec3f { let q = vec3f(vec3u(x, x >> 10u, x >> 20u) & vec3u(1023u)) / 1023.; return q * q * 10.; }
struct Cara { p: vec3f, uv: vec2f, d: i32, b: u32 };
@group(MIO) @binding(6) var<storage, read> Vida: array<vec2f>;
fn cara(i: u32, v: u32) -> Cara { let q = array<vec2f, 6>(vec2f(0., 0.), vec2f(1., 0.), vec2f(0., 1.), vec2f(0., 1.), vec2f(1., 0.), vec2f(1., 1.))[v]; let a = Ca[i].x; var o: Cara; o.d = i32((a >> 25u) & 7u); o.b = Ca[i].y; o.uv = q; let n = DIRE[o.d]; let u = UU[o.d]; let w = VV[o.d]; o.p = vec3f(vec3u(a & 511u, (a >> 9u) & 127u, (a >> 16u) & 511u)) + max(n, vec3f(0.)) + max(-u, vec3f(0.)) + max(-w, vec3f(0.)) + u * q.x + w * q.y - CEN0; if (i >= EFI) { let s = Vida[i - EFI]; if (M.t.x < s.x || M.t.x >= s.y) { o.p = vec3f(0., -900., 0.); } } return o; }
`;

export const TERRENO = DATOS + REJA + PIEL + AMBIENTE('MIO', 4) + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) uv: vec2f, @location(2) @interpolate(flat) i: u32 };
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> V { let c = cara(i, v); var o: V; o.p = c.p * BL; o.s = M.vp * vec4f(o.p, 1.); o.uv = c.uv; o.i = i; return o; }
struct VS { @builtin(position) s: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) k: u32 };
@vertex fn vsSol(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> VS { let c = cara(i, v); return VS(M.solVP * vec4f(c.p * BL, 1.), c.uv, c.b & 255u); }
@fragment fn fsSol(v: VS) { if (v.k == 8u || v.k == 9u) { let q = vec2i(floor(v.uv * 16.)); if (textureLoad(tTex, clamp(q, vec2i(0), vec2i(15)), i32(v.k), 0).a < .05) { discard; } } }
@fragment fn fs(v: V) -> Sale {
  let b = Ca[v.i].y; let d = i32((Ca[v.i].x >> 25u) & 7u); let k = i32(b & 255u); let bor = (b >> 8u) & 15u; let r = (b >> 12u) & 255u; let tono = f32((b >> 20u) & 255u) / 255.;
  let n = DIRE[d]; let u = UU[d]; let w = VV[d]; let Ve = M.cam.xyz - v.p; let dist = length(Ve); let V0 = Ve / dist; let g = grano(v.s.xy);
  // cada cubo gira o refleja su textura: no se ve el papel pintado
  var q = v.uv * 16.; var gu = vec2f(1., 0.); var gv = vec2f(0., 1.); let lib = d == 2 || d == 3 || k == 3 || k == 4 || k == 2 || k == 8 || k == 9;
  if ((r & 1u) == 1u) { q.x = 16. - q.x; gu = -gu; } if (lib && (r & 2u) != 0u) { q.y = 16. - q.y; gv = -gv; } if (lib && k != 7 && (r & 4u) != 0u) { q = q.yx; let z = gu; gu = gv.yx; gv = z.yx; let a = gu; gu = vec2f(0.); gu = a; }
  var su = 1.; var sv = 1.; if ((r & 1u) == 1u) { su = -1.; } if (lib && (r & 2u) != 0u) { sv = -1.; } var eu = u * su; var ev = w * sv; if (lib && k != 7 && (r & 4u) != 0u) { let z = eu; eu = ev; ev = z; }
  let gx = dpdx(q); let gy = dpdy(q); let cuad = dist * M.u.w * 2. * M.tam.w * 16. / BL; let cerca = 1. - smoothstep(.22, .6, cuad / max(dot(n, V0), .25) * .8);
  let P0 = piel(q, k, vec3f(dot(V0, eu), dot(V0, ev), dot(V0, n)), vec3f(dot(M.sol.xyz, eu), dot(M.sol.xyz, ev), dot(M.sol.xyz, n)), gx, gy, cerca); if (P0.fuera) { discard; }
  var N = eu * P0.n.x + ev * P0.n.y + n * P0.n.z;
  // arista del cubo, algo matada donde da al aire
  let e = v.uv; let an = .035; N = normalize(N + (u * (smoothstep(1. - an, 1., e.x) * f32(bor & 1u) - smoothstep(an, 0., e.x) * f32((bor >> 1u) & 1u)) + w * (smoothstep(1. - an, 1., e.y) * f32((bor >> 2u) & 1u) - smoothstep(an, 0., e.y) * f32((bor >> 3u) & 1u))) * .8 * cerca);
  let l = Lu[v.i]; let ind = mix(mix(abreL(l.x), abreL(l.y), e.x), mix(abreL(l.z), abreL(l.w), e.x), e.y);
  var c = P0.c * (.93 + .14 * f32(r) / 255.); if (k == 0 || k == 8 || (k == 1 && P0.c.g > P0.c.r)) { c *= mix(vec3f(.86, .98, .82), vec3f(1.22, 1.05, .78), tono); }
  if (v.i >= EFI) { let a = sat((M.t.x - Vida[v.i - EFI].y) / .7 + 1.); if (a > 0. && k != 9) { let f0 = floor(v.uv * 16.) - 7.5; let gr = abs(sin(atan2(f0.y, f0.x) * 2.5 + floor(length(f0) * .5) * 1.7 + f32(r))); if (gr < .34 && max(abs(f0.x), abs(f0.y)) < a * 9.) { c *= .16; } } }      // grietas
  let y = v.p.y; if (y < .02) { c *= mix(vec3f(1.), vec3f(.55, .62, .66), .8); }     // mojado
  let L = alumbra(c, N, n, V0, v.p, ind, P0.h, P0.so, k, g); let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;

// Cajas sueltas: la oveja, los cubos que se rompen, el balón, las gotas y las briznas de hierba.
export const CAJAS = DATOS.split('\n').filter((l) => !/Vida|cara\(i: u32/.test(l)).join('\n') + REJA + PIEL + AMBIENTE('MIO', 4) + /* wgsl */`
struct Caja { a: array<vec4f, 3>, b: array<vec4f, 3>, o: vec4f, s: vec4f, k: vec4f };   // sitio ahora y antes; origen dentro del cubo y capa de arriba; medida en cubos y capa de lado; capa de abajo, de frente, clase y tono
@group(MIO) @binding(5) var<storage, read> Cj: array<Caja>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) uv: vec2f, @location(3) @interpolate(flat) n: vec3f, @location(4) @interpolate(flat) eu: vec3f, @location(5) @interpolate(flat) ev: vec3f, @location(6) @interpolate(flat) k: vec4f };
fn por(m: array<vec4f, 3>, p: vec4f) -> vec3f { return vec3f(dot(m[0], p), dot(m[1], p), dot(m[2], p)); }
struct Esq { l: vec3f, uv: vec2f, d: i32 };
fn esquina(v: u32) -> Esq { let d = i32(v / 6u); let q = array<vec2f, 6>(vec2f(0., 0.), vec2f(1., 0.), vec2f(0., 1.), vec2f(0., 1.), vec2f(1., 0.), vec2f(1., 1.))[v % 6u]; let n = DIRE[d]; let u = UU[d]; let w = VV[d]; return Esq(max(n, vec3f(0.)) + max(-u, vec3f(0.)) + max(-w, vec3f(0.)) + u * q.x + w * q.y, q, d); }
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> V {
  let c = Cj[i]; let e = esquina(v); let l = vec4f(e.l - .5, 1.); var o: V; o.p = por(c.a, l); o.q = por(c.b, l);
  if (c.k.z == 1.) { if (M.t.x >= c.o.x) { o.p.y = -900.; } let fa = dot(o.p.xz, vec2f(.31, .23)); let am = e.l.y * c.a[1].y * .22; o.p += vec3f(1., 0., .4) * am * (sin(M.t.x * 2.1 + fa) + .4 * sin(M.t.x * 5.3 + fa * 3.)); let tp = M.t.x - M.t.z; o.q += vec3f(1., 0., .4) * am * (sin(tp * 2.1 + fa) + .4 * sin(tp * 5.3 + fa * 3.)); }
  o.s = M.vp * vec4f(o.p, 1.); let n = DIRE[e.d]; let u = UU[e.d]; let w = VV[e.d];
  o.n = normalize(por(c.a, vec4f(n, 0.))); o.eu = normalize(por(c.a, vec4f(u, 0.))); o.ev = normalize(por(c.a, vec4f(w, 0.))); let b = c.o.xyz + c.s.xyz * e.l; o.uv = vec2f(dot(b, u) + select(0., 1., dot(u, vec3f(1.)) < 0.), dot(b, w) + select(0., 1., dot(w, vec3f(1.)) < 0.)) * 16.;
  var k = c.s.w; if (e.d == 2) { k = c.o.w; } else if (e.d == 3) { k = c.k.x; } else if (e.d == 4) { k = c.k.y; } if (c.k.y == 12. && e.d == 4) { o.uv = e.uv * 8. + vec2f(0., 8.); } o.k = vec4f(k, c.k.z, c.k.w, 0.); return o;
}
@vertex fn vsSol(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> @builtin(position) vec4f { return M.draVP * vec4f(por(Cj[i].a, vec4f(esquina(v).l - .5, 1.)), 1.); }
@vertex fn vsFijo(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> @builtin(position) vec4f { return M.solVP * vec4f(por(Cj[i].a, vec4f(esquina(v).l - .5, 1.)), 1.); }
@fragment fn fs(v: V) -> Sale {
  let k = i32(v.k.x); let Ve = M.cam.xyz - v.p; let dist = length(Ve); let V0 = Ve / dist; let n = v.n; let g = grano(v.s.xy); let cuad = dist * M.u.w * 2. * M.tam.w * 16. / BL; let cerca = 1. - smoothstep(.22, .6, cuad / max(dot(n, V0), .25) * .8); let gx = dpdx(v.uv); let gy = dpdy(v.uv);
  let P0 = piel(v.uv, k, vec3f(dot(V0, v.eu), dot(V0, v.ev), dot(V0, n)), vec3f(dot(M.sol.xyz, v.eu), dot(M.sol.xyz, v.ev), dot(M.sol.xyz, n)), gx, gy, select(cerca, 0., v.k.y == 1.)); var c = P0.c; var h = P0.h; var N = normalize(v.eu * P0.n.x + v.ev * P0.n.y + n * P0.n.z); var so = P0.so;
  if (v.k.y == 1.) { c = mix(vec3f(.13, .26, .05), vec3f(.36, .52, .11), v.k.z); N = normalize(n + vec3f(0., 1.2, 0.)); h = .8; so = 1.; }       // brizna
  if (v.k.y >= 10.) { // cubo a punto de romperse: grietas que crecen desde el centro
    let q = floor(v.uv) + .5; let a = v.k.y - 10.; let w = q % 16. - 8.; let gr = abs(sin(atan2(w.y, w.x) * 2.5 + floor(length(w) * .5) * 1.7)); if (gr < .32 && max(abs(w.x), abs(w.y)) < a * 9.) { c *= .22; h *= .4; } }
  let ind = ambiente(v.p + n * .35, N); var L = alumbra(c, N, n, V0, v.p + n * .05, ind, h, so, k, g);
  if (k == 10) { L += c * ESOL * .05 * solMontana1(v.p) + c * ind * .08; }       // la lana deja pasar algo de luz
  if (k == 15) { let R = reflect(-V0, n); let F = .04 + .96 * pow(1. - sat(dot(n, V0)), 5.); L = mix(c * (ind * 1.3 + ESOL * .22 * solMontana1(v.p)), cielo(R, 1.), F) + brillo(n, V0, M.sol.xyz, .12, vec3f(.04)) * PI * ESOL * solMontana1(v.p); let bo = max(abs(fract(v.uv.x / 16.) - .5), abs(fract(v.uv.y / 16.) - .5)); L += vec3f(.5, .8, 1.) * smoothstep(.40, .5, bo) * .7; }
  let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.q), 0., 1.));
}`;

// Agua: refleja de verdad el mundo de cubos (rayo por la rejilla) y lo que hay en pantalla; el color va a cuadritos.
export const AGUA = (media) => DATOS + REJA + AIRE + tabla('TONO', media) + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) uv: vec2f, @location(2) @interpolate(flat) d: i32 };
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> V { let c = cara(i, v); var o: V; o.p = c.p * BL; o.s = M.vp * vec4f(o.p, 1.); o.uv = c.uv; o.d = c.d; return o; }
fn onda(p: vec2f, T: f32) -> vec2f { let a = textureSampleLevel(tOla, sRep, p / 23. + vec2f(.012, -.017) * T, 0.).xy; let b = textureSampleLevel(tOla, sRep, p.yx / 7.1 + vec2f(-.031, .036) * T, 0.).yx; return a * .20 + b * .13; }
fn anillos(p: vec2f) -> vec2f { let q = p - M.boca.xy; let r = length(q) + .01; let e = M.t.x - M.boca.z; if (e < 0.) { return vec2f(0.); } let fr = r - 5.2 * e; return q / r * cos(fr * 2.1) * exp(-abs(fr) * .13 - e * .55) * .55 * M.boca.w; }
@fragment fn fs(v: V) -> Sale {
  let n = DIRE[v.d]; let z = dot(v.p - M.cam.xyz, M.f.xyz); let ze = zEscena(v.s.xy); if (ze < z - .01 || z < .1 || dot(n, M.cam.xyz - v.p) < 0.) { discard; }
  let V0 = normalize(M.cam.xyz - v.p); let dist = distance(M.cam.xyz, v.p); let T = M.t.x; let g = grano(v.s.xy); let uv = v.s.xy * M.tam.zw; let paso = BL / 16.;
  var N = n; var esp1 = 0.; let cua = floor(v.p / paso + .01) * paso; let cerca = exp(-dist / 90.);
  if (v.d == 2) { let o = onda(v.p.xz, T) + anillos(v.p.xz); N = normalize(vec3f(-o.x, 1., -o.y)); }
  else { let x = dot(cua, UU[v.d]); let y = floor((v.p.y + T * 7.) / paso) * paso; let a = textureSampleLevel(tRui, sRep, vec3f(x / 2.1, y / 19., .3), 0.).b; let b = textureSampleLevel(tRui, sRep, vec3f(x / .9, y / 6., .7), 0.).b; esp1 = smoothstep(.46, .66, a * .6 + b * .4) * .85; N = normalize(n + UU[v.d] * (a - .5) * .7); }
  let fr = .02 + .98 * pow(1. - sat(dot(N, V0)), 5.); let R = reflect(-V0, N); let Rr = normalize(vec3f(R.x, select(R.y, abs(R.y) + .01, v.d == 2), R.z));
  // lo que se ve a través
  let hon = ze - z; let duv = N.xz * vec2f(.05, -.05) * min(1., hon * .3) * 20. / max(dist, 20.) * f32(v.d == 2); let zr = zEscena(clamp((uv + duv) / M.tam.zw, vec2f(0.), M.tam.xy - 1.)); let bien = zr > z; let esp = max(select(hon, zr - z, bien), 0.); let bajo = textureSampleLevel(tCol, sFij, uv + select(vec2f(0.), duv, bien), 0.).rgb;
  let so = solMontana(v.p + n * .1, .0006, g) * solDragon(v.p, .008, g, .001);
  // luz del fondo a cuadritos, que baila
  let fon = M.cam.xyz + (v.p - M.cam.xyz) * (zr / max(z, .1)); let fc = floor(fon / paso + .01) * paso; let ca = textureSampleLevel(tOla, sRep, fc.xz / 11. + vec2f(.03, .02) * T, 0.).z + textureSampleLevel(tOla, sRep, fc.zx / 7. - vec2f(.025, .035) * T, 0.).z; let caus = pow(sat(1. - abs(ca) * 1.9), 5.) * 1.6 * exp(-esp * .12);
  let ab = exp(-esp * vec3f(.30, .085, .038)); let cel = vec3f(.6, .8, 1.2); let den = vec3f(.02, .17, .46) * (cel * .5 + ESOL * so * .2); var agua = bajo * (1. + caus * so) * ab + den * (1. - ab);
  if (v.d == 2) { let t1 = textureSampleLevel(tRui, sRep, vec3f(cua.xz / 13., T * .03), 0.).b; agua *= .88 + .3 * smoothstep(.4, .62, t1); }
  // reflejo: primero lo que está en pantalla (el dragón), luego los cubos, y si no el cielo
  var re = vec3f(0.); var ok = false; var s = .6 + 1.2 * g; for (var i = 0; i < 22; i++) { let q = v.p + Rr * s; let c4 = M.vpN * vec4f(q, 1.); if (c4.w < .1) { break; } let e = c4.xy / c4.w; if (any(abs(e) > vec2f(1.))) { break; } let u2 = e * vec2f(.5, -.5) + .5; let zz = lejos(textureLoad(tPro, vec2i(u2 * M.tam.xy), 0)); if (zz < c4.w && zz > c4.w - s * .3 - 1.) { re = textureSampleLevel(tCol, sFij, u2, 0.).rgb; ok = true; break; } s *= 1.24; }
  if (!ok) { let ob = v.p / BL + CEN0 + n * .02; let h = traza(ob, Rr, 150., 110);
    if (h.id != 0u) { let hn = DIRE[h.d]; let hp = (ob + Rr * h.t - CEN0) * BL; let hb = ob + Rr * (h.t + .001); let f0 = fract(vec2f(dot(hb, UU[h.d]), dot(hb, VV[h.d]))); var c = TONO[h.id]; if (h.id == 1u && h.d != 2) { c = select(TONO[2], TONO[1], f0.y > .78); } c *= .8 + .4 * fract(sin(dot(floor(hb * 16.), vec3f(12.9, 78.2, 37.7))) * 43758.5); re = c * (mix(vec3f(.4, .46, .55), vec3f(.75, 1., 1.5), hn.y * .5 + .5) * .75 + ESOL * max(dot(hn, M.sol.xyz), 0.) * solMontana1(hp + hn * .1)); let b = conBruma(re, uv, h.t * BL); re = b; }
    else { let nu = nubes(v.p, Rr, T); re = mix(azul(Rr), nu.rgb, nu.a); } }
  var L = mix(agua, re, fr); if (v.d == 2) { let h = brillo(N, V0, M.sol.xyz, .09, vec3f(.02)) * PI; L += min(h, vec3f(24.)) * ESOL * so; }
  // espuma en cuadritos: orilla de la cascada, y lo que agita el dragón
  let da = distance(cua.xz, M.boca.xy); let ed = max(M.t.x - M.boca.z, 0.); let agi = M.boca.w * exp(-abs(da - min(ed * 4., 7.)) / 3.2) * exp(-ed * .6) * step(M.boca.z, M.t.x); let pie = exp(-length((cua.xz - vec2f(${f(37.5 * BL)}, ${f(-43 * BL)})) / vec2f(9., 5.)) * 1.1); let e2 = textureSampleLevel(tRui, sRep, vec3f(cua.xz / 6.3, T * .14), 0.).b * .6 + textureSampleLevel(tRui, sRep, vec3f(cua.zx / 2.2, T * .2), 0.).a * .4;
  if (v.d == 2) { esp1 = smoothstep(.62, .70, e2 * .75 + max(agi, pie) * .62) * .9; } L = mix(L, vec3f(.82, .9, .95) * (cel * .75 + ESOL * so * .3), esp1);
  return Sale(vec4f(conBruma(L, uv, z), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;
