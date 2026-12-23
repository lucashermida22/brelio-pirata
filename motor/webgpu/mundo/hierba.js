// Hierba de verdad, brizna a brizna, alrededor de la cámara. La gráfica decide en cada fotograma qué matas hay; no se guarda ninguna lista.
// Código propio con técnicas publicadas: briznas curvas y matas que comparten rumbo (Ghost of Tsushima, GDC 2021), rejilla pegada a la cámara y brizna más ancha cuanto más lejos
// (ejemplo de partículas de Terrain3D), y brizna que engorda de canto y nunca baja de un punto (GodotGrass).
// Tres anillos: de cerca muchas briznas finas con cuatro tramos; lejos, pocas y anchas. Entre uno y otro cada mata crece o mengua por su cuenta, así que no hay línea ni salto.
// La zona la pide con `hierba` (WGSL): fn hierba(p, N, hum, hue, col: vec4f) -> vec3f(cuánta, alto en metros, seca). col: color medido y altura de los árboles.
import { MUNDO } from './terreno.wgsl.js';
import { RUIDOS } from './relieve.wgsl.js';
import { HOJA } from '../arboles/hoja.wgsl.js';

const ANILLOS = [      // paso de la rejilla, radio, dónde empieza a irse, dónde acaba de entrar el anterior; briznas, tramos, ancho
  { paso: 0.15, r: 13, sale: 9, entra: 0, briznas: 6, tramos: 4, ancho: 1 },
  { paso: 0.3, r: 42, sale: 30, entra: 9, briznas: 6, tramos: 2, ancho: 1.7 },
  { paso: 0.8, r: 120, sale: 80, entra: 30, briznas: 7, tramos: 1, ancho: 3 },
];
const MATA = /* wgsl */`struct Mata { p: vec3f, h: f32, luz: vec4f, n: vec2f, az: f32, seca: f32, v: vec2f, sol: f32, lej: f32 }; struct Anillo { a: vec4f, b: vec4f };      // a: paso, radio, sale, por lado. b: entra, hasta, tope`;
const PON = (zona) => MUNDO + RUIDOS + MATA + zona.hierba + /* wgsl */`
@group(2) @binding(0) var<uniform> A: Anillo; @group(2) @binding(1) var<storage, read_write> Ma: array<Mata>; @group(2) @binding(2) var<storage, read_write> Ar: array<atomic<u32>>;
fn racha(p: vec2f, t: f32) -> f32 { let r = textureSampleLevel(tRui, sRep, vec3f(p / 90. + vec2f(-.045, -.02) * t, t * .011), 0.).b; let r2 = textureSampleLevel(tRui, sRep, vec3f(p / 17. + vec2f(-.16, -.07) * t, t * .05), 0.).b; return (r - .32) * 1.5 + (r2 - .5) * .7; }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = vec2i(floor(M.cam.xz / A.a.x)) + vec2i(id.xy) - i32(A.a.w) / 2; let r = h2(c, 21) * .5 + .5; let s = h2(c, 22) * .5 + .5; let p2 = (vec2f(c) + r) * A.a.x; let d2 = distance(p2, M.cam.xz); if (d2 > A.a.y) { return; }
  let h = alto(p2); let D = vec3f(p2.x, h + .2, p2.y) - M.cam.xyz; let z = dot(D, M.f.xyz); if (z < -.6 || abs(dot(D, M.r.xyz)) > z * M.r.w + 1. || abs(dot(D, M.u.xyz)) > z * M.u.w + 1.) { return; }
  let q = norm(p2, 0.); let N = abreN(q.xy); let H = hierba(vec3f(p2.x, h, p2.y), N, q.z, q.w, mapa(p2, 0.)); let d = length(D);
  let hay = smoothstep(0., .25, H.x - s.x) * sat((1. - smoothstep(A.a.z, A.a.y, d) - s.y) * 3. + step(d, A.a.z)) * select(1., sat((smoothstep(A.b.x, A.b.y, d) - s.y) * 3.), A.b.y > 0.); if (hay < .06) { return; }
  let i = atomicAdd(&Ar[1], 1u); if (i >= u32(A.b.z)) { return; } let grupo = rug(p2 / .9, 31); let p = vec3f(p2.x, h, p2.y) + bulto(vec3f(p2.x, h, p2.y), N, d) - vec3f(0., .025, 0.);
  Ma[i] = Mata(p, H.y * hay * (.62 + .5 * r.x + .55 * grupo.x), luzEn(p2), N.xz, grupo.y * 5. + (r.y - .5) * 2.4, sat(H.z + (fract(s.x * 17.3) - .5) * .7), vec2f(racha(p2, M.t.y), racha(p2, M.t.y - M.t.z)), solNubes(p), d);
}
@compute @workgroup_size(1) fn cierra() { atomicMin(&Ar[1], u32(A.b.z)); }`;

const PINTA = ({ tramos, ancho }) => MUNDO + HOJA + MATA + /* wgsl */`
@group(2) @binding(0) var<uniform> A: Anillo; @group(2) @binding(1) var<storage, read> Ma: array<Mata>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) k: vec3f, @location(4) @interpolate(flat) c: vec3f, @location(5) @interpolate(flat) luz: vec4f, @location(6) @interpolate(flat) b: vec4f };      // k: altura en la brizna, lado, cuánto más fina es que un punto
fn az4(a: f32) -> vec4f { return fract(sin(a * vec4f(12.9898, 78.233, 37.719, 51.13)) * 43758.5453); }
@vertex fn vs(@builtin(vertex_index) j: u32, @builtin(instance_index) i: u32) -> V {
  const T = ${tramos}u; const NV = T * 6u - 3u; let a = Ma[i]; let b = j / NV; let k = j % NV; let s = k / 6u; var o = array<u32, 6>(0u, 1u, 2u, 2u, 1u, 3u)[k % 6u]; var lado = f32(o & 1u) * 2. - 1.; let t = f32(s + (o >> 1u)) / f32(T); if (s == T - 1u && o == 2u) { lado = 0.; }
  let r = az4(a.az + f32(b) * 1.37 + a.p.x * .731); let r2 = az4(a.az * 1.9 + f32(b) * 2.11 + a.p.z * .417); let an = a.az + (r.x - .5) * 3.6; let fu = vec3f(cos(an), 0., sin(an)); let pie = a.p + vec3f(cos(r.y * 6.2832), 0., sin(r.y * 6.2832)) * sqrt(r.z) * A.a.x * .75; let up = normalize(vec3f(a.n.x * .5, 1., a.n.y * .5));
  let h = a.h * (.5 + .7 * r.w); let cae = .22 + .6 * r2.x * r2.x; let tt = t * t; var c = pie + up * h * (t - .32 * cae * tt) + fu * h * cae * tt; let tan_ = normalize(up * (1. - .64 * cae * t) + fu * 2. * cae * t);
  let V0 = normalize(M.cam.xyz - pie); var la = normalize(cross(tan_, fu) + 1e-4); let cl = dot(la, M.r.xyz); la = normalize(la + M.r.xyz * select(-1., 1., cl >= 0.) * .45); let px = a.lej * M.r.w * 2. / M.tam.x;
  let w0 = .0021 * ${ancho.toFixed(2)} * (.7 + .8 * r2.y) * (.7 + 1.3 * a.h); let w = max(w0, px * .8) * (1. - tt * .75 * min(1., w0 / (px * .8)));
  // brizna más fina que un punto: brilla menos por su cuenta y más como prado, o hierve al andar
  let fina = smoothstep(.8, 5., px / w0); let dir = vec3f(.91, 0., .41); let ti = sin(M.t.y * (3. + 3. * r2.z) + r2.w * 6.28) * .035; c += la * lado * w;
  let m = tt * h; let v0 = (a.v.x + ti) * m * .62; let v1 = (a.v.y + ti) * m * .62; var v: V; v.p = c + dir * v0 - vec3f(0., abs(v0) * .3, 0.); v.q = c + dir * v1 - vec3f(0., abs(v1) * .3, 0.); v.s = M.vp * vec4f(v.p, 1.);
  var n = cross(la, tan_); if (dot(n, V0) < 0.) { n = -n; } v.n = mix(normalize(n + la * lado * .75), up, .25 + .5 * max(fina, smoothstep(6., 40., a.lej))); v.k = vec3f(t, lado, fina); let va = 1. - .8 * fina; let se = sat(a.seca + (r2.z - .5) * .5 * va); v.c = mix(mix(vec3f(.052, .078, .02), vec3f(.10, .125, .034), mix(.5, r.w, va)), mix(vec3f(.21, .165, .075), vec3f(.36, .29, .15), mix(.5, r2.y, va)), se); v.luz = a.luz; v.b = vec4f(a.sol, se, a.lej, a.p.y); return v;
}
@fragment fn fs(v: V) -> Sale {
  let g = grano(v.s.xy); let V0 = normalize(M.cam.xyz - v.p); let N = normalize(v.n); let y1 = mix(v.k.x, .5, v.k.z * .75); let tapa = mix(.12, 1., pow(y1, .8)); let q = enSombra(E.cerca, v.p + M.sol.xyz * .08); var so = 1.; let bo = max(abs(q.x - .5), abs(q.y - .5));
  if (bo < .49) { let a = g * 6.2831853; let e = vec2f(cos(a), sin(a)) * mix(.0005, .0016, v.k.z); so = 0.; for (var i = 0; i < 3; i++) { so += textureSampleCompareLevel(tCerca, sCmp, q.xy + array<vec2f, 3>(e, vec2f(-.5 * e.x - .866 * e.y, .866 * e.x - .5 * e.y), vec2f(-.5 * e.x + .866 * e.y, -.866 * e.x - .5 * e.y))[i], q.z + .0012) / 3.; } } let y = v.p.y + (g - .5) * 2.; so *= smoothstep(-3., 5., y - select(v.luz.x, v.luz.z, E.mapa.x > .5)) * v.b.x * mix(.35, 1., y1) * solDragon(v.p, .008, g, .001);
  let c = v.c * mix(.62, 1.12, y1) * mix(1., .86, abs(v.k.y) * (1. - v.b.y)); let ind = cielo(normalize(N + vec3f(0., .8, 0.)), 6.) * v.luz.y * 1.4 + ESOL * v.luz.w * .3; let L = luzHoja(c, N, vec3f(0., 1., 0.), V0, M.sol.xyz, ESOL * so, ind, tapa, .85);
  let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conAire(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.q), 0., 1.));
}`;

/** k: el del motor. L1: el grupo del mundo. Devuelve { antes(paso de cómputo), opaco(pasada) }; quien llama pone antes los grupos 0 y 1. */
export async function creaHierba(k, zona, L1) {
  const { G, Lbase } = k, B = GPUBufferUsage, F = GPUShaderStage, L2c = G.createBindGroupLayout({ entries: ['uniform', 'storage', 'storage'].map((type, binding) => ({ binding, visibility: F.COMPUTE, buffer: { type } })) }), L2d = G.createBindGroupLayout({ entries: ['uniform', 'read-only-storage'].map((type, binding) => ({ binding, visibility: F.VERTEX | F.FRAGMENT, buffer: { type } })) });
  const lC = k.capa(Lbase, L1, L2c), [pone, cierra, ...pintan] = await Promise.all([k.calcula(PON(zona), lC, 'main', `hierba ${zona.id}`), k.calcula(PON(zona), lC, 'cierra'), ...ANILLOS.map((a, i) => k.pinta(PINTA(a), k.capa(Lbase, L1, L2d), { n: `hierba ${i}`, pro: 'si' }))]);
  const an = ANILLOS.map((a, i) => {
    const lado = Math.ceil((2 * a.r) / a.paso / 8) * 8, tope = Math.ceil(lado * lado * 0.45), u = k.bufer(new Float32Array([a.paso, a.r, a.sale, lado, a.entra, i ? ANILLOS[i - 1].r : 0, tope, 0]), B.UNIFORM), ma = G.createBuffer({ size: tope * 64, usage: B.STORAGE }), ar = G.createBuffer({ size: 16, usage: B.STORAGE | B.INDIRECT | B.COPY_DST | B.COPY_SRC }), nv = a.briznas * (a.tramos * 6 - 3);
    return { ar, ma, lado, cero: new Uint32Array([nv, 0, 0, 0]), gC: k.grupo(L2c, [u, ma, ar]), gD: k.grupo(L2d, [u, ma]), p: pintan[i] };
  });
  return {
    anillos: an,
    antes(q) { for (const a of an) { G.queue.writeBuffer(a.ar, 0, a.cero); q.setBindGroup(2, a.gC); q.setPipeline(pone); q.dispatchWorkgroups(a.lado / 8, a.lado / 8); q.setPipeline(cierra); q.dispatchWorkgroups(1); } },
    opaco(q) { for (const a of an) { q.setPipeline(a.p); q.setBindGroup(2, a.gD); q.drawIndirect(a.ar, 0); } },
    fuera() { for (const a of an) { a.ma.destroy(); a.ar.destroy(); } },
  };
}
