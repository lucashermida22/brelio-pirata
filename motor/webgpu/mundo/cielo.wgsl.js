// Cielo de cada zona: aire de verdad (azul y halo) y nubes en volumen, pintado una vez a tiras.
export const CIELO = /* wgsl */`
struct Z { sol: vec4f, col: vec4f, nub: vec4f, tira: vec4f };
@group(0) @binding(0) var sale: texture_storage_2d<rgba16float, write>; @group(0) @binding(1) var ruido: texture_3d<f32>; @group(0) @binding(2) var s: sampler; @group(0) @binding(3) var<uniform> U: Z;
const PI = 3.14159265; const RT = 6360e3; const RA = 6420e3; const BR = vec3f(5.8e-6, 13.5e-6, 33.1e-6); const BM = 7e-6;
fn sale_(o: vec3f, d: vec3f, r: f32) -> f32 { let b = dot(o, d); return -b + sqrt(max(b * b - dot(o, o) + r * r, 0.)); }
fn hg(m: f32, g: f32) -> f32 { return (1. - g * g) / (4. * PI * pow(1. + g * g - 2. * g * m, 1.5)); }
fn aire(d: vec3f, tope: f32) -> array<vec3f, 2> {
  let o = vec3f(0., RT + 200., 0.); let l = min(sale_(o, d, RA), tope); let n = 20; var r = vec3f(0.); var m = vec3f(0.); var pr = 0.; var pm = 0.; let L = U.sol.xyz;
  for (var i = 0; i < n; i++) { let a = f32(i) / f32(n); let b = f32(i + 1) / f32(n); let t0 = a * a * l; let t1 = b * b * l; let p = o + d * (t0 + t1) * .5; let y = length(p) - RT; let dr = exp(-y / 8000.) * (t1 - t0); let dm = exp(-y / 1200.) * (t1 - t0); pr += dr; pm += dm; let q = sale_(p, L, RA); var sr = 0.; var sm = 0.; for (var j = 0; j < 6; j++) { let w = p + L * q * (f32(j) + .5) / 6.; let h = max(length(w) - RT, 0.); sr += exp(-h / 8000.) * q / 6.; sm += exp(-h / 1200.) * q / 6.; } let e = exp(-(BR * (pr + sr) + BM * 1.1 * (pm + sm))); r += dr * e; m += dm * e; }
  let mu = dot(d, L); return array<vec3f, 2>((r * BR * 3. / (16. * PI) * (1. + mu * mu) + m * BM * hg(mu, .76) + r * BR * .03), exp(-(BR * pr + BM * 1.1 * pm)));
}
fn f3(p: vec3f) -> f32 { let a = textureSampleLevel(ruido, s, p, 0.); let b = textureSampleLevel(ruido, s, p * 3.1 + .3, 0.); let c = textureSampleLevel(ruido, s, p * 9.7 + .7, 0.); return a.b * .55 + a.a * .25 + b.a * .16 + c.a * .07; }
fn nube(p: vec3f) -> f32 { let h = (p.y - 1500.) / 1500.; if (h < 0. || h > 1.) { return 0.; } let co = textureSampleLevel(ruido, s, vec3f(p.xz / 31000., .37), 0.).b; let u = U.nub.x + (co - .5) * .55; let f = f3(p / vec3f(9200., 7400., 9200.)); return max(f - (1. - u) * .92 - h * h * .22 - (1. - smoothstep(0., .12, h)) * .2, 0.) * .05; }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = vec2f(textureDimensions(sale)); let i = g.xy + vec2u(U.tira.xy); let uv = (vec2f(i) + .5) / n; let a = (uv.x - .5) * 2. * PI; let b = uv.y * PI; var d = vec3f(cos(a) * sin(b), cos(b), sin(a) * sin(b)); let L = U.sol.xyz; let bajo = d.y < 0.; let hondo = 1. - smoothstep(-.3, -.03, d.y); d = normalize(vec3f(d.x, max(d.y, .004), d.z)); let mu = dot(d, L);
  let ai = aire(d, 1e9); var c = ai[0] * U.col.w; c += U.col.rgb * (smoothstep(.99994, .99998, mu) * 260. + pow(max(mu, 0.), 900.) * 5.) * select(1., 0., bajo);
  if (!bajo && d.y > .02) {
    let t0 = 1500. / d.y; let t1 = min(3000. / d.y, t0 + 14000.); let N = 44; let dt = (t1 - t0) / f32(N); var T = 1.; var l = vec3f(0.); let j = fract(52.9829189 * fract(dot(vec2f(i), vec2f(.06711056, .00583715)))); var dm = 0.;
    for (var k = 0; k < N; k++) { let p = d * (t0 + dt * (f32(k) + j)); let q = nube(p); if (q > 1e-5) { var o = 0.; for (var m = 0; m < 5; m++) { o += nube(p + L * (90. + 210. * f32(m) + 60. * f32(m * m))) * (150. + 110. * f32(m)); } let ph = hg(mu, .72) * .75 + hg(mu, -.2) * .35; let lz = U.col.rgb * PI * ph * (exp(-o) + .28 * exp(-o * .22)) * 1.25 * (1. - .7 * exp(-q * 380.)) + vec3f(.42, .55, .8) * U.nub.y * (.55 + .45 * (p.y - 1500.) / 1500.); let e = exp(-q * dt); l += T * (1. - e) * lz; dm += T * (1. - e) * t0; T *= e; if (T < .01) { break; } } }
    let hz = smoothstep(.02, .11, d.y); l *= hz; dm *= hz; T = mix(1., T, hz);      // las nubes se deshacen en la calima antes del horizonte: cortadas de golpe dejan una raya
    if (T < .999) { let ve = aire(d, dm / max(1. - T, .001)); c = c * T + l * ve[1] + ve[0] * U.col.w * (1. - T) * 1.2; }
  }
  c *= 1. - .45 * hondo;      // el suelo que refleja el cielo se oscurece poco a poco: de golpe, el horizonte sale con una raya
  textureStore(sale, i, vec4f(max(c, vec3f(0.)), 1.));
}`;
export const FONDO = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), q); }
@fragment fn fs(v: V) -> Sale { let d = normalize(M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w); let p = M.cam.xyz + d * 60000.; return Sale(vec4f(cielo(vec3f(d.x, max(d.y, .0), d.z), 0.), 1.), vec4f(vel(p, p), 0., 1.)); }`;
