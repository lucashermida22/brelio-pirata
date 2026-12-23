// La misma escena para las dos versiones: la web la usa tal cual y la nativa, traducida a Metal con naga.
struct Marco { vp: mat4x4f, svp: mat4x4f, cam: vec4f, r: vec4f, u: vec4f, f: vec4f, sol: vec4f, esol: vec4f, pose: vec4f, sh: array<vec4f, 9> };
struct Ve { p: vec3f, u: f32, n: vec3f, v: f32, t: vec4f, j: vec2u, w: vec2u };
@group(0) @binding(0) var<uniform> M: Marco;
@group(0) @binding(1) var<storage, read> Vs: array<Ve>;
@group(0) @binding(2) var<storage, read> Hu: array<vec4f>;
@group(1) @binding(0) var tEnv: texture_2d<f32>;
@group(1) @binding(1) var tSom: texture_depth_2d;
@group(1) @binding(2) var sRep: sampler;
@group(1) @binding(3) var sCmp: sampler_comparison;
@group(2) @binding(0) var dC: texture_2d<f32>;
@group(2) @binding(1) var dN: texture_2d<f32>;
@group(2) @binding(2) var dO: texture_2d<f32>;
@group(3) @binding(0) var tHdr: texture_2d<f32>;
const PI = 3.14159265;
fn sat(x: f32) -> f32 { return clamp(x, 0., 1.); }

fn matriz(e: Ve) -> mat3x4f {
  let j = vec4u(e.j.x & 65535u, e.j.x >> 16u, e.j.y & 65535u, e.j.y >> 16u);
  let w = vec4f(vec4u(e.w.x & 65535u, e.w.x >> 16u, e.w.y & 65535u, e.w.y >> 16u)) / 65535.;
  let nh = u32(M.pose.y); let a = u32(M.pose.x) * nh; let k = fract(M.pose.x); var m = mat3x4f();
  for (var i = 0u; i < 4u; i++) { if (w[i] > 0.) { let o = (a + j[i]) * 3u; let q = o + nh * 3u;
    m += w[i] * mat3x4f(mix(Hu[o], Hu[q], k), mix(Hu[o + 1u], Hu[q + 1u], k), mix(Hu[o + 2u], Hu[q + 2u], k)); } }
  return m;
}
fn sitio(k: u32) -> vec3f { if (k == 0u) { return vec3f(0.); } let a = f32(k) * 2.39996; let r = 26. * sqrt(f32(k)); return vec3f(cos(a) * r, sin(f32(k) * 1.7) * 6., sin(a) * r); }

struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) t: vec4f, @location(3) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> V {
  let e = Vs[i]; let m = matriz(e); var v: V; v.p = vec4f(e.p, 1.) * m + sitio(k); v.n = vec4f(e.n, 0.) * m; v.t = vec4f(vec4f(e.t.xyz, 0.) * m, e.t.w); v.uv = vec2f(e.u, e.v); v.s = M.vp * vec4f(v.p, 1.); return v;
}
@vertex fn vsSombra(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> @builtin(position) vec4f { let e = Vs[i]; return M.svp * vec4f(vec4f(e.p, 1.) * matriz(e) + sitio(k), 1.); }

fn entorno(d: vec3f, lod: f32) -> vec3f { return textureSampleLevel(tEnv, sRep, vec2f(atan2(d.z, d.x) / (2. * PI) + .5, clamp(acos(clamp(d.y, -1., 1.)) / PI, .002, .998)), lod).rgb; }
fn difusa(n: vec3f) -> vec3f {
  return max(M.sh[0].rgb * .282095 + (M.sh[1].rgb * n.y + M.sh[2].rgb * n.z + M.sh[3].rgb * n.x) * .488603 + (M.sh[4].rgb * n.x * n.y + M.sh[5].rgb * n.y * n.z + M.sh[7].rgb * n.x * n.z) * 1.092548 + M.sh[6].rgb * .315392 * (3. * n.z * n.z - 1.) + M.sh[8].rgb * .546274 * (n.x * n.x - n.y * n.y), vec3f(0.));
}
fn sombra(p: vec3f, ang: f32) -> f32 {
  let q = M.svp * vec4f(p, 1.); let uv = q.xy * vec2f(.5, -.5) + .5; var s = 0.;
  if (any(uv < vec2f(0.)) || any(uv > vec2f(1.))) { return 1.; }
  for (var i = 0u; i < 16u; i++) { let a = f32(i) * 2.39996 + ang; let r = sqrt((f32(i) + .5) / 16.) * 2.6 / 4096.; s += textureSampleCompareLevel(tSom, sCmp, uv + vec2f(cos(a), sin(a)) * r, q.z); }
  return s / 16.;
}
fn grano(p: vec2f) -> f32 { return fract(52.9829189 * fract(dot(p, vec2f(.06711056, .00583715)))); }
fn brillo(N: vec3f, V0: vec3f, L: vec3f, rug: f32, F0: f32) -> f32 {
  let H = normalize(V0 + L); let a = rug * rug; let a2 = a * a; let nh = sat(dot(N, H)); let nl = sat(dot(N, L)); let nv = sat(dot(N, V0)) + 1e-4; let d = nh * nh * (a2 - 1.) + 1.;
  let g = .5 / max(nl * sqrt(nv * nv * (1. - a2) + a2) + nv * sqrt(nl * nl * (1. - a2) + a2), 1e-4); return a2 / (PI * d * d) * g * nl * (F0 + (1. - F0) * pow(1. - sat(dot(V0, H)), 5.));
}
fn piel(v: V, cara: bool, ala: bool) -> vec4f {
  var Ng = normalize(v.n); if (ala && !cara) { Ng = -Ng; }
  let V0 = normalize(M.cam.xyz - v.p); let L = M.sol.xyz; let T = normalize(v.t.xyz - Ng * dot(Ng, v.t.xyz)); let B = cross(Ng, T) * v.t.w;
  let c4 = textureSample(dC, sRep, v.uv); let nn = textureSample(dN, sRep, v.uv).xyz * 2. - 1.; let o = textureSample(dO, sRep, v.uv).rgb;
  let N = normalize(T * nn.x + B * nn.y + Ng * max(nn.z, .2)); let c = c4.rgb; let gN = fwidth(N); let rug = clamp(sqrt(o.g * o.g + min(dot(gN, gN) * .25, .18)), .14, 1.);
  let so = sombra(v.p + Ng * .05, grano(v.s.xy) * 6.283); let nl = dot(N, L); let hor = mix(.45, 1., sat(Ng.y * .5 + .6)); let ao = o.r * hor;
  var x = c / PI * M.esol.rgb * sat(nl) * so + c * difusa(N) * ao;
  x += brillo(N, V0, L, rug, .045) * M.esol.rgb * so;
  let nv = sat(dot(N, V0)); let r4 = rug * vec4f(-1., -.0275, -.572, .022) + vec4f(1., .0425, 1.04, -.04); let a4 = min(r4.x * r4.x, exp2(-9.28 * nv)) * r4.x + r4.y; let ab = vec2f(-1.04, 1.04) * a4 + r4.zw;
  x += entorno(reflect(-V0, N), sqrt(rug) * 7.) * (.045 * ab.x + ab.y) * ao;
  if (ala) { let tr = c / max(max(c.r, max(c.g, c.b)), .02) * vec3f(1., .5, .26) * c4.a * .4; let lz = sombra(v.p + L * .5, grano(v.s.xy) * 6.283); x += tr / PI * M.esol.rgb * sat(-dot(Ng, L) * 1.1 + .05) * lz + tr * difusa(-N) * .5; }
  return vec4f(x, 1.);
}
@fragment fn fsCuerpo(v: V, @builtin(front_facing) cara: bool) -> @location(0) vec4f { return piel(v, cara, false); }
@fragment fn fsAla(v: V, @builtin(front_facing) cara: bool) -> @location(0) vec4f { return piel(v, cara, true); }

struct P { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vsPantalla(@builtin(vertex_index) i: u32) -> P { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return P(vec4f(q, 1., 1.), q); }
@fragment fn fsFondo(v: P) -> @location(0) vec4f { let d = normalize(M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w); return vec4f(entorno(d, .6), 1.); }
fn aces(x: vec3f) -> vec3f { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), vec3f(0.), vec3f(1.)); }
@fragment fn fsFinal(v: P) -> @location(0) vec4f {
  let c = textureLoad(tHdr, vec2i(v.s.xy), 0).rgb; let vi = 1. - dot(v.q, v.q) * .11; return vec4f(pow(aces(c * .85 * vi), vec3f(1. / 2.2)) + (grano(v.s.xy) - .5) / 255., 1.);
}
