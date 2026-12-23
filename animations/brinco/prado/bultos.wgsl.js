// Lo que sobresale del paisaje: peñas, bosque de fieltro, pueblo, globos y nubes de algodón. Mallas de escultura.js repetidas; el material va en el color de cada vértice
//   0 fieltro · 1 roca (el color lo pone el sitio) · 2 algodón · 3 luz de ventana · 4 lana de copa
export const BULTOS = /* wgsl */`
struct Bu { p: vec4f, e: vec4f };      // sitio y giro; tamaño, tinte y cuánto flota
@group(2) @binding(0) var<storage, read> Q: array<Bu>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec4f, @location(3) o: vec3f, @location(4) m: vec2f, @location(5) @interpolate(flat) t: vec2f };
fn mueve(q: Bu, t: f32) -> vec3f { return q.p.xyz + q.e.w * vec3f(sin(t * .11 + q.p.x) * 5. + t * .35, sin(t * .37 + q.p.z) * 1.6, cos(t * .09 + q.p.y) * 4.); }
fn pone(p: vec3f, q: Bu) -> vec3f { let c = cos(q.p.w); let s = sin(q.p.w); return vec3f(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec4f, @builtin(instance_index) i: u32) -> V {
  let q = Q[i]; let r = pone(p * vec3f(q.e.x, q.e.y, q.e.x), q); let a = mueve(q, M.t.x) + r; let b = mueve(q, M.t.x - .0166) + r; return V(M.vp * vec4f(a, 1.), a, normalize(pone(n / vec3f(q.e.x, q.e.y, q.e.x), q)), c, p, vel(a, b), vec2f(q.e.z, q.e.w));
}
@vertex fn vsSol(@location(0) p: vec3f, @builtin(instance_index) i: u32) -> @builtin(position) vec4f { let q = Q[i]; return M.solVP * vec4f(q.p.xyz + pone(p * vec3f(q.e.x, q.e.y, q.e.x), q), 1.); }
@fragment fn fs(v: V) -> Sale {
  let N0 = normalize(v.n); let V0 = normalize(M.cam.xyz - v.p); let S = M.sol.xyz; let lej = length(M.cam.xyz - v.p); let z = dot(v.p - M.cam.xyz, M.f.xyz); let mat = i32(v.c.a + .5); let k = smoothstep(110., 25., lej); let dx = dpdx(v.p); let dy = dpdy(v.p);
  let pared = N0.y < .6; var q = v.p.xz; var qx = dx.xz; var qy = dy.xz; if (pared) { if (abs(N0.x) > abs(N0.z)) { q = v.p.zy; qx = dx.zy; qy = dy.zy; } else { q = v.p.xy; qx = dx.xy; qy = dy.xy; } }
  let f1 = tela(q / 1.7, 4, qx / 1.7, qy / 1.7); let f2 = tela(q.yx / 5.9, 4, qx.yx / 5.9, qy.yx / 5.9); let r3 = rui(v.p / 2.7); var c = v.c.rgb * v.t.x; var N = N0; var env = .25; var pel = .8; var mic = (f1.n * k + f2.n * .8 * smoothstep(260., 80., lej)) * .8; var tono = .80 + .32 * (f1.t - .33) * k + .3 * (f2.t - .33);
  if (mat == 1) { c = pena(v.p, N0.y - .22) * mix(.42, 1.12, v.c.r) * v.t.x; mic *= .7; pel = .35; }
  if (mat == 2) { env = .8; pel = .6; let h = rui(v.o / 9.); let g = rui(v.o / 3.1); mic *= 0.; N = normalize(N + (vec3f(h.b, h.a, g.b) - .45) * 1.3 + (vec3f(g.a, g.b, h.b) - .4) * .7); tono = .80 + .4 * g.a; }
  if (mat == 4) { let h = rui(v.p * .9); c *= .55 + .9 * h.a; N = normalize(N + (vec3f(h.b, h.a, r3.b) - .42) * 1.5 * smoothstep(200., 40., lej)); env = .35; }
  if (pared) { if (abs(N0.x) > abs(N0.z)) { N += vec3f(0., -mic.y, -mic.x); } else { N += vec3f(-mic.x, -mic.y, 0.); } } else { N += vec3f(-mic.x, 0., -mic.y); } N = normalize(N); c *= tono;
  var so = 1.; if (v.t.y == 0.) { let w = M.solVP * vec4f(v.p, 1.); if (all(abs(w.xy) < vec2f(.995))) { so = solPared(v.p, N0, .0004, grano(v.s.xy)); } } so *= solDragon1(v.p + N0 * .06);
  let dif = sat((dot(N, S) + env) / (1. + env)); var L = c * (luzAlta(N) + ESOL * dif * so); L += c * pow(1. - sat(dot(N0, V0)), 3.) * (luzAlta(N0) + ESOL * so * .3) * pel;
  if (mat == 2) { L += c * ESOL * (.10 + .35 * pow(sat(dot(-V0, S)), 4.)); }
  if (mat == 3) { L += vec3f(9., 4.6, 1.5) * .6; }
  return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(v.m, 0., 1.));
}`;
