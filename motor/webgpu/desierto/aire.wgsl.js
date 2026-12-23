// Cielo y aire del desierto con las mismas cuentas: moléculas (azul) y polvo en suspensión (calima, que se come el azul). Lo que tiñe el horizonte es lo que tiñe las dunas lejanas.
const num = (l) => l.map((x) => Number(x).toExponential(6)).join();
export const HR = 8000, AIRE = [5.8e-6, 13.5e-6, 33.1e-6];
export const polvo = (z) => ({ s: [1.95e-5, 1.72e-5, 1.32e-5].map((x) => x * z.calima), e: [2.0e-5, 1.9e-5, 1.75e-5].map((x) => x * z.calima), H: z.alto });
// Luz del sol a ras de suelo, dividida por pi, después de cruzar todo ese aire
export const solSuelo = (z, y) => { const p = polvo(z); return AIRE.map((r, i) => z.fuera * Math.exp(-(r * HR + p.e[i] * p.H + [6.5e-7, 1.88e-6, 8.5e-8][i] * 15000) / Math.max(y, 0.02))); };

const COMUN = (z) => { const p = polvo(z); return /* wgsl */`
const BR = vec3f(${num(AIRE)}); const BS = vec3f(${num(p.s)}); const BE = vec3f(${num(p.e)}); const BO = vec3f(6.5e-7, 1.88e-6, 8.5e-8); const HP = ${p.H.toFixed(1)}; const HR = ${HR}.;
fn fR(m: f32) -> f32 { return .0596831 * (1. + m * m); }
fn hg_(m: f32, g: f32) -> f32 { return (1. - g * g) / (12.5663706 * pow(max(1. + g * g - 2. * g * m, 1e-4), 1.5)); }
fn fP(m: f32) -> f32 { return hg_(m, .76) * .72 + hg_(m, -.1) * .28; }
`; };

export const LEJANIA = (z) => COMUN(z) + /* wgsl */`
fn columna(d: f32, H: f32, y0: f32, s: f32) -> f32 { let k = d / H * s; return exp(-y0 / H) * s * select((1. - exp(-k)) / k, 1. - k * .5, abs(k) < 1e-2); }
fn lejania(c: vec3f, d0: vec3f) -> vec3f {
  let s = length(d0); let d = d0 / max(s, .001); let y = max(M.cam.y, 0.); let r = BR * columna(d.y, HR, y, s); let p = columna(d.y, HP, y, s); let t = r + BE * p; let T = exp(-t); let m = dot(d, M.sol.xyz);
  let E = ESOL * PI; let S = E * (r * fR(m) + BS * p * fP(m)) + cielo(vec3f(0., 1., 0.), 7.) * (r + BS * p) * .85; return c * T + S * (1. - T) / max(t, vec3f(1e-6));
}
// lo que piden las piezas de lejos/
fn nubeSol(p: vec3f) -> f32 { return 1.; }
fn cieloVivo(d: vec3f, nivel: f32) -> vec3f { return cielo(d, nivel); }
`;

export const CIELO = (z) => COMUN(z) + /* wgsl */`
struct Z { sol: vec4f, fuera: vec4f, tira: vec4f };
@group(0) @binding(0) var sale: texture_storage_2d<rgba16float, write>; @group(0) @binding(1) var ruido: texture_3d<f32>; @group(0) @binding(2) var s: sampler; @group(0) @binding(3) var<uniform> U: Z;
const RT = 6360e3; const PI = 3.14159265;
fn sale_(o: vec3f, d: vec3f, r: f32) -> f32 { let b = dot(o, d); return -b + sqrt(max(b * b - dot(o, o) + r * r, 0.)); }
struct Ve { l: vec3f, t: vec3f };
fn mira(d: vec3f, tope: f32) -> Ve {
  let o = vec3f(0., RT + 60., 0.); let l = min(sale_(o, d, RT + 60e3), tope); const n = 32; let L = U.sol.xyz; let m = dot(d, L); var pr = 0.; var pp = 0.; var po = 0.; var c = vec3f(0.); let fr = fR(m); let fp = fP(m);
  for (var i = 0; i < n; i++) { let a = f32(i) / f32(n); let b = f32(i + 1) / f32(n); let t0 = a * a * l; let t1 = b * b * l; let p = o + d * (t0 + t1) * .5; let y = max(length(p) - RT, 0.); let er = exp(-y / HR); let ep = exp(-y / HP); let dt = t1 - t0;
    let q = sale_(p, L, RT + 60e3); var sr = 0.; var sp = 0.; var so = 0.; for (var j = 0; j < 8; j++) { let u = (f32(j) + .5) / 8.; let h = max(length(p + L * q * u * u) - RT, 0.); sr += exp(-h / HR) * q * u * .25; sp += exp(-h / HP) * q * u * .25; so += max(0., 1. - abs(h - 25e3) / 15e3) * q * u * .25; }
    let T = exp(-(BR * (pr + er * dt * .5) + BE * (pp + ep * dt * .5) + BO * po)); let S = exp(-(BR * sr + BE * sp + BO * so)); c += T * dt * (S * (BR * er * fr + BS * ep * fp) + sqrt(S) * (BR * er + BS * ep) * .0796 * .45); pr += er * dt; pp += ep * dt; po += max(0., 1. - abs(y - 25e3) / 15e3) * dt; }
  return Ve(c * U.fuera.rgb * PI, exp(-(BR * pr + BE * pp + BO * po)));
}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = vec2f(textureDimensions(sale)); let i = g.xy + vec2u(U.tira.xy); let uv = (vec2f(i) + .5) / n; let a = (uv.x - .5) * 2. * PI; let b = uv.y * PI; var d = vec3f(cos(a) * sin(b), cos(b), sin(a) * sin(b)); let bajo = d.y < 0.; d = normalize(vec3f(d.x, max(d.y, .0015), d.z)); let v = mira(d, 1e9); var c = v.l;
  // cirros: velos de hielo muy finos a 9 km, peinados por el viento de arriba
  if (!bajo && d.y > .015) {
    let t = sale_(vec3f(0., RT, 0.), d, RT + 9000.); let p = (d * t).xz / 1000.; let q = vec2f(p.x * .8 + p.y * .6, -p.x * .6 + p.y * .8); let w = textureSampleLevel(ruido, s, vec3f(q / 61., .2), 0.).b - .5; let k = vec2f(q.x / 47. + w * .3, q.y / 11. + w * 1.7);
    let f = textureSampleLevel(ruido, s, vec3f(k, .4), 0.).b * .6 + textureSampleLevel(ruido, s, vec3f(k * vec2f(2.3, 3.1) + w, .7), 0.).b * .28 + textureSampleLevel(ruido, s, vec3f(k * vec2f(5.1, 9.7), .1), 0.).b * .12; let zo = smoothstep(.45, .66, textureSampleLevel(ruido, s, vec3f(q / 143., .63), 0.).b); let op = smoothstep(.44, .78, f) * zo * U.fuera.w; let al = 1. - exp(-op * .5 / max(d.y, .12));
    let m = dot(d, U.sol.xyz); let S = exp(-(BR * 2600. + BE * 10.) / max(U.sol.y, .05) * .5); let lc = U.fuera.rgb * PI * S * (hg_(m, .82) * .5 + hg_(m, .2) * .5) * .9 + vec3f(.5, .7, 1.) * .5; let cerca = mira(d, t); c = mix(c, lc * cerca.t + cerca.l, al);
  }
  textureStore(sale, i, vec4f(max(c, vec3f(0.)), 1.));
}`;

export const FONDO = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), q); }
@fragment fn fs(v: V) -> Sale { let q = v.q - vec2f(2., -2.) * M.jit.xy * M.tam.zw; let d = normalize(M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w); let p = M.cam.xyz + d * 60000.; let a = acos(clamp(dot(d, M.sol.xyz), -1., 1.)); let r = sat(1. - a / .0047); let so = ESOL * 700. * smoothstep(0., .08, r) * (.5 + .5 * sqrt(r)); return Sale(vec4f(cielo(vec3f(d.x, max(d.y, .0015), d.z), 0.) + so, 1.), vec4f(vel(p, p), 0., 1.)); }`;
