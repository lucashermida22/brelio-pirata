// Lo sembrado: no se guarda ninguna lista. Cada parcela tiene sus huecos, y en cada fotograma la gráfica decide qué hay en cada uno, si se ve y con cuánto detalle.
import { MUNDO } from './terreno.wgsl.js';
import { RUIDOS } from './relieve.wgsl.js';
export const LADO = 64, HUECOS = 14;      // parcela en metros, y huecos por lado

const PLANTA = /* wgsl */`struct Planta { p: vec3f, h: f32, giro: f32, clase: u32, tono: f32, f: f32 };`;      // f: 0..1 entra por trama; -1..0 sale

export const ELIGE = (zona, topes) => MUNDO + RUIDOS + PLANTA + zona.siembra + /* wgsl */`
@group(2) @binding(0) var<storage, read> Pa: array<vec4f>; @group(2) @binding(1) var<storage, read_write> Sa: array<Planta>; @group(2) @binding(2) var<storage, read_write> Ar: array<atomic<u32>>;
const TOPE = array<u32, ${topes.length}>(${topes.map((t) => `${t.n}u`).join()}); const BASE = array<u32, ${topes.length}>(${topes.map((t) => `${t.base}u`).join()});
fn pon(q: u32, x: Planta) { let i = atomicAdd(&Ar[q * 5u + 1u], 1u); if (i < TOPE[q]) { Sa[BASE[q] + i] = x; } }
@compute @workgroup_size(${HUECOS}, ${HUECOS}) fn elige(@builtin(workgroup_id) w: vec3u, @builtin(local_invocation_id) l: vec3u) {
  let ce = Pa[w.x]; let hu = ce.xy / ${LADO}. * ${HUECOS}. + vec2f(l.xy); let id = vec2i(round(hu)); let a = h2(id, 5) * .5 + .5; let b = h2(id, 9) * .5 + .5;
  // de lejos hay menos y algo más anchos
  let p2 = (hu + .1 + .8 * a) * ${LADO}. / ${HUECOS}.; let d0 = distance(p2, M.cam.xz); let ralo = mix(1., .3, smoothstep(700., E.agua.z, d0)); if (fract(b.x * 7.31 + a.y) > ralo + .04) { return; }
  let q = norm(p2, 0.); let N = abreN(q.xy); let h = alto(p2); let pr = siembra(p2, h, N, q.z, q.w); var t = b.y; var c = 9u; for (var i = 0u; i < 8u; i++) { if (t < pr[i]) { c = i; break; } t -= pr[i]; } if (c == 9u) { return; }
  let e = E.esp[c * 2u]; let tm = mix(e.x, e.y, sat(a.x * a.x * .8 + .55 * rug(p2 / 63., 91).x + .12)) * mix(1.25, 1., ralo); let d = distance(vec3f(p2.x, h, p2.y), M.cam.xyz); let ve = E.esp[c * 2u + 1u].w; if (d > ve) { return; }
  var x = Planta(vec3f(p2.x, h - tm * .02 - (1. - N.y) * tm * .05, p2.y), tm, b.x * 6.2831853, u32(e.z) | (c << 8u), a.y, 1.); let m = u32(e.z); let r = tm * .62;
  let ctr = x.p + vec3f(0., tm * .5, 0.); let sq = (E.cerca * vec4f(ctr, 1.)).xy; if (all(abs(sq) < vec2f(1. + tm / 200.)) && distance(p2, centroCerca()) < E.mira.w * 1.2) { pon(${topes.length - 1}u - ${topes.filter((t) => t.sombra).length - 1}u + m, x); }
  let D = ctr - M.cam.xyz; let z = dot(D, M.f.xyz); if (z < -r || abs(dot(D, M.r.xyz)) > z * M.r.w + r * sqrt(1. + M.r.w * M.r.w) || abs(dot(D, M.u.xyz)) > z * M.u.w + r * sqrt(1. + M.u.w * M.u.w)) { return; }
  let k = d / tm;      // cuántas veces su altura está de lejos
  x.f = 1. - smoothstep(ve * .85, ve, d); let c1 = 5.5; let c2 = 15.;
  if (k < c1) { pon(m * 2u, x); } else if (k < c2 * 1.12) { var y = x; if (k > c2) { y.f = 1. - (k - c2) / (c2 * .12); } pon(m * 2u + 1u, y); }
  if (k >= c2) { if (k < c2 * 1.12) { x.f = -(k - c2) / (c2 * .12); } pon(${topes.findIndex((t) => t.lejos)}u, x); }
}
@compute @workgroup_size(1) fn cierra() { let T = TOPE; for (var i = 0u; i < ${topes.length}u; i++) { atomicMin(&Ar[i * 5u + 1u], T[i]); } }`;

const CUERPO = PLANTA + /* wgsl */`
@group(2) @binding(0) var<storage, read> Sa: array<Planta>; @group(2) @binding(1) var<uniform> Gr: vec4u; 
struct En { @location(0) p: vec3f, @location(1) n: vec4f, @location(2) uv: vec2f, @location(3) k: vec4u };
fn gira(p: vec3f, a: f32) -> vec3f { let c = cos(a); let s = sin(a); return vec3f(p.x * c - p.z * s, p.y, p.x * s + p.z * c); }
fn sopla(p: vec3f, h: f32, t: f32) -> vec3f { let r = textureSampleLevel(tRui, sRep, vec3f(p.xz / 260. + vec2f(.05, .02) * t, t * .013), 0.).b; let f = dot(p.xz, vec2f(.31, .17)); let q = (r - .35) * .055 + sin(t * 1.7 + f) * .008 + sin(t * 4.1 + f * 2.3) * .003; return vec3f(q, 0., q * .4) * h; }
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) uv: vec2f, @location(4) @interpolate(flat) k: vec4f, @location(5) l: vec2f, @location(6) @interpolate(flat) t: vec3f };      // k: foto, tono, trama, clase
// luz de una hoja o un tronco en el mundo
fn pintaPlanta(c0: vec3f, N: vec3f, p: vec3f, q: vec3f, hoja: f32, oc: f32, s: vec4f, sombra: f32) -> Sale {
  let g = grano(s.xy); let luz = luzEn(p.xz); let V0 = normalize(M.cam.xyz - p); var so = smoothstep(-3., 5., p.y - luz.x) * solDragon(p, .008, g, .001) * solNubes(p); if (sombra > .5) { so *= solCerca(p + M.sol.xyz * .5, g); }
  let ndl = dot(N, M.sol.xyz); let am = cielo(normalize(N + vec3f(0., .7, 0.)), 6.) * luz.y * 1.4; let atras = pow(sat(dot(-V0, M.sol.xyz)), 4.); var L = c0 * oc * (am + ESOL * .08 + ESOL * so * mix(sat(ndl), sat(ndl * .7 + .3), hoja * .6) + ESOL * luz.w * .3);
  L += c0 * vec3f(1.05, 1.1, .5) * ESOL * so * hoja * oc * (sat(-ndl) * .25 + atras * .42); L += min(brillo(N, V0, M.sol.xyz, .62, vec3f(.03)) * PI, vec3f(.08)) * ESOL * so * oc;
  let z = dot(p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conAire(L, s.xy * M.tam.zw, z), 1.), vec4f(vel(p, q), 0., 1.));
}
fn trama(f: f32, s: vec4f) -> bool { let g = grano(s.xy); return select(g > f, g <= 1. + f, f < 0.) ; }`;

export const MALLA = MUNDO + CUERPO + /* wgsl */`
@group(2) @binding(2) var tHo: texture_2d_array<f32>; @group(2) @binding(3) var tC: texture_2d_array<f32>;
@vertex fn vs(e: En, @builtin(instance_index) i: u32) -> V {
  let a = Sa[Gr.x + i]; let c = a.clase >> 8u; let pi = e.k.x == 4u; var o = e.p * a.h; if (pi) { o *= vec3f(1. + a.tono * .5, .7 + .5 * fract(a.tono * 7.), 1.); } let m = f32(e.k.y) / 255.; let b = a.p + gira(o, a.giro); var v: V;
  v.p = b + sopla(a.p, a.h, M.t.y) * m * m; v.q = b + sopla(a.p, a.h, M.t.y - M.t.z) * m * m; v.n = gira(e.n.xyz, a.giro); v.uv = e.uv; v.s = M.vp * vec4f(v.p, 1.); v.l = vec2f(f32(e.k.w) / 255., e.p.y); v.k = vec4f(f32(e.k.x), fract(a.tono + f32(e.k.z) / 255. * .35), a.f, f32(c)); v.t = mix(E.esp[c * 2u + 1u].xyz, E.esp[c * 2u + 1u].xyz * vec3f(1.5, 1.25, .9), a.tono * a.tono); return v;
}
@vertex fn vsSol(e: En, @builtin(instance_index) i: u32) -> V { let a = Sa[Gr.x + i]; var v: V; v.p = a.p + gira(e.p * a.h, a.giro); v.uv = e.uv; v.k = vec4f(f32(e.k.x), 0., 1., 0.); v.s = E.cerca * vec4f(v.p, 1.); return v; }
@fragment fn fsSol(v: V) { if (v.k.x < 3.5 && textureSampleLevel(tHo, sRep, v.uv, i32(v.k.x), 1.5).a < .4) { discard; } }
@fragment fn fs(v: V, @builtin(front_facing) cara: bool) -> Sale {
  let t = textureSample(tHo, sRep, v.uv, min(i32(v.k.x), 3)); if (trama(v.k.z, v.s)) { discard; } var N = normalize(v.n);
  if (v.k.x > 3.5) { let w = abs(N); let q = v.p / 3.1; let uv = select(select(q.xy, q.zy, w.x > w.z), q.xz, w.y > max(w.x, w.z)); let f = textureSampleLevel(tC, sRep, uv, 1, 1.5).rgb; let mu = smoothstep(.45, .85, N.y + (f.g - .2) * 1.5) * E.agua.w; return pintaPlanta(mix(f * v.t * 5., vec3f(.045, .06, .018), mu * .8), N, v.p, v.p, 0., v.l.x, v.s, 1.); }
  let fo = v.k.x < 2.5; if (fo && t.a < .38 + (grano(v.s.xy) - .5) * .25) { discard; } var c = t.rgb; if (fo && v.k.x < 1.5) { c = c * v.t * 5.; } if (v.k.x > 1.5) { c *= .5; } return pintaPlanta(c * mix(.72, 1.2, v.k.y), N, v.p, v.q, select(0., 1., v.k.x < 1.5), v.l.x, v.s, 1.);
}`;

// Foto de lejos: 8 x 8 miradas de la media esfera de arriba
const ANGULO = /* wgsl */`const CARAS = 8.;
fn deCara(c: vec2f) -> vec3f { let q = c / (CARAS - 1.) * 2. - 1.; let a = vec2f(q.x + q.y, q.x - q.y) * .5; let y = 1. - abs(a.x) - abs(a.y); return normalize(vec3f(a.x, max(y, .02), a.y)); }
fn aCara(d: vec3f) -> vec2f { let e = vec3f(d.x, max(d.y, 0.), d.z) / (abs(d.x) + max(d.y, 0.) + abs(d.z)); return (vec2f(e.x + e.z, e.x - e.z) * .5 + .5) * (CARAS - 1.); }
struct Ejes { r: vec3f, u: vec3f };
fn ejes(d: vec3f) -> Ejes { let r = normalize(cross(vec3f(0., 1., .0001), d)); return Ejes(r, cross(d, r)); }`;
export const RETRATO = ANGULO + /* wgsl */`
@group(0) @binding(0) var<uniform> R: vec4f; @group(0) @binding(1) var tHo: texture_2d_array<f32>; @group(0) @binding(2) var s: sampler;      // R: radio, foto
struct En { @location(0) p: vec3f, @location(1) n: vec4f, @location(2) uv: vec2f, @location(3) k: vec4u };
struct V { @builtin(position) s: vec4f, @location(0) n: vec3f, @location(1) uv: vec2f, @location(2) @interpolate(flat) k: vec2f, @location(3) l: f32, @location(4) c: vec2f };
@vertex fn vs(e: En, @builtin(instance_index) i: u32) -> V { let c = vec2f(f32(i % 8u), f32(i / 8u)); let d = deCara(c); let b = ejes(d); let q = e.p - vec3f(0., .5, 0.); let x = vec2f(dot(q, b.r), dot(q, b.u)) / R.x; let o = (c + x * vec2f(.5, -.5) + .5) / CARAS; return V(vec4f(o * vec2f(2., -2.) + vec2f(-1., 1.), dot(q, d) * .25 + .5, 1.), e.n.xyz, e.uv, vec2f(f32(e.k.x), f32(e.k.z) / 255.), f32(e.k.w) / 255., x); }
struct S { @location(0) c: vec4f, @location(1) n: vec4f };
@fragment fn fs(v: V) -> S { let t = textureSample(tHo, s, v.uv, min(i32(v.k.x), 3)); if (any(abs(v.c) > vec2f(.99))) { discard; } if (v.k.x < 2.5 && t.a < .35) { discard; } var c = t.rgb; if (v.k.x > 3.5) { c = vec3f(.18); } return S(vec4f(c * mix(.8, 1.15, v.k.y), 1.), vec4f(normalize(v.n) * .5 + .5, v.l)); }`;

export const LEJANA = MUNDO + CUERPO + ANGULO + /* wgsl */`
@group(2) @binding(2) var tFo: texture_2d_array<f32>; @group(2) @binding(3) var tFn: texture_2d_array<f32>;
struct W { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) uv: vec2f, @location(3) @interpolate(flat) c: vec2f, @location(4) @interpolate(flat) k: vec4f, @location(5) @interpolate(flat) t: vec3f, @location(6) @interpolate(flat) g: f32 };
const RADIO = 0.62;
@vertex fn vs(@builtin(vertex_index) j: u32, @builtin(instance_index) i: u32) -> W {
  let a = Sa[Gr.x + i]; let e = vec2f(f32(j & 1u), f32(j >> 1u)) * 2. - 1.; let m = a.p + vec3f(0., a.h * .5, 0.); let D = normalize(M.cam.xyz - m); let d = gira(D, -a.giro); let b = ejes(normalize(vec3f(d.x, max(d.y, .02), d.z))); let c = a.clase >> 8u; var v: W;
  let o = gira(b.r * e.x + b.u * e.y, a.giro) * a.h * RADIO; let al = e.y * .5 + .5; v.p = m + o + sopla(a.p, a.h, M.t.y) * al * al; v.q = m + o + sopla(a.p, a.h, M.t.y - M.t.z) * al * al; v.s = M.vp * vec4f(v.p + D * a.h * .12, 1.); v.uv = e * vec2f(.5, -.5) + .5; v.c = aCara(d); v.g = a.giro;
  v.k = vec4f(f32(a.clase & 255u), a.tono, a.f, f32(c)); v.t = mix(E.esp[c * 2u + 1u].xyz, E.esp[c * 2u + 1u].xyz * vec3f(1.5, 1.25, .9), a.tono * a.tono); return v;
}
@fragment fn fs(v: W) -> Sale {
  let g = grano(v.s.xy); let g2 = fract(g * 7.7 + .31); let f = fract(v.c); let c = clamp(floor(v.c) + vec2f(select(0., 1., f.x > g), select(0., 1., f.y > g2)), vec2f(0.), vec2f(CARAS - 1.)); let uv = (c + clamp(v.uv, vec2f(.01), vec2f(.99))) / CARAS;
  let tz = f32(textureDimensions(tFo).x) / CARAS; let niv = clamp(log2(max(length(dpdx(v.uv)), length(dpdy(v.uv))) * tz) - .4, 0., 4.); let k = i32(v.k.x); let t = textureSampleLevel(tFo, sFij, uv, k, niv); if (trama(v.k.z, v.s)) { discard; } if (t.a < .42 - .07 * niv + (g2 - .5) * .3) { discard; }
  let q = textureSampleLevel(tFn, sFij, uv, k, niv); let N = normalize(gira(q.xyz * 2. - 1., v.g)); let ro = v.k.x > 3.5 && v.k.x < 4.5; var co = t.rgb / max(t.a, .3); co *= v.t * 5.; if (v.k.x > 4.5) { co = t.rgb / max(t.a, .3); }
  return pintaPlanta(co * mix(.72, 1.2, fract(v.k.y + .17)), N, v.p, v.q, select(1., 0., ro), q.a * mix(1., .85, sat(niv * .3)), v.s, 0.);
}`;
