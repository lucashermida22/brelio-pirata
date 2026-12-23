// Lo que sobresale del paisaje: peñas, bosque de fieltro, pueblo, y globos. Mallas de escultura.js repetidas; el material va en el color de cada vértice
//   0 fieltro · 1 roca (el color lo pone el sitio) · 3 luz de ventana · 4 lana de copa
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
  let f1 = tela(q / 1.7, 4, qx / 1.7, qy / 1.7); let f2 = tela(q.yx / 5.9, 4, qx.yx / 5.9, qy.yx / 5.9); let r3 = rui(v.p / 2.7); var c = v.c.rgb * v.t.x; var N = N0; var pel = 1.; let gju = (abs(dpdx(v.c.r)) + abs(dpdy(v.c.r))) / max(sqrt(length(dx) * length(dy)), .0001); var mic = (f1.n * k + f2.n * .8 * smoothstep(260., 80., lej)) * .8; var tono = .80 + .32 * (f1.t - .33) * k + .3 * (f2.t - .33);
  if (mat == 1) {      // retales: fieltro o punto gordo, en grises de lana, con la costura a pespunte
    let id = v.c.g; let gr = grano(v.s.xy); let me = gordo(.24, sqrt(length(dx) * length(dy)) * 1.15, fract(gr * 7.31)); let g1 = media(vec2f(q.x, -q.y) / me, vec2f(qx.x, -qx.y) / me, vec2f(qy.x, -qy.y) / me); let kp = step(.6, fract(id * 7.3));
    let ov = fract(id * 3.7 + v.c.b * 2.); c = vec3f(.42, .385, .55); if (ov > .35) { c = vec3f(.30, .385, .54); } if (ov > .68) { c = vec3f(.56, .50, .60); } if (ov > .90) { c = vec3f(.78, .67, .50); } let eh = normalize(vec3f(sin(id * 41.), 1.2 * cos(id * 23.) + .4, cos(id * 57.))); let mh = gordo(.17, sqrt(length(dx) * length(dy)) * 1.15, fract(gr * 5.77)); let wh = (dot(v.p, eh) + sin(dot(v.p, eh.zxy) * 1.3 + id * 9.) * .16) / mh; let fh = (fract(wh) - .5) * 2.; let hh = sqrt(max(1. - fh * fh, 0.)); let cabo = abs(fract(dot(v.p, eh.yzx) / mh * .42 + fh * .4) - .5) * 2.;      // hilo enrollado, cada pieza hacia un lado
    c = mix(c * mix(.32, 1.12, hh) * (.72 + .36 * smoothstep(0., .5, cabo)) * (.86 + .28 * f1.t), c * mix(.35, 1.15, g1.h), kp); if (kp < .5) { N = normalize(N + eh * fh * .5); }
    let musgo = smoothstep(.70, .74, N0.y); let mg = gordo(.32, sqrt(length(dx) * length(dy)) * 1.15, fract(gr * 7.31)); let g2 = media(v.p.xz / mg, dx.xz / mg, dy.xz / mg); c = mix(c, hierba(vec3f(g2.c.x * mg, v.p.y, g2.c.y * mg)) * mix(.30, 1.16, g2.h), musgo); mic = mix(mic * .3, vec2f(g1.n.x, -g1.n.y), kp); mic = mix(mic, g2.n, musgo * f32(!pared));
    let ju = v.c.r; c *= mix(.38, 1., smoothstep(.0, .30, ju)); let ph = abs(fract((v.p.x + v.p.z + v.p.y * 1.2) / 1.05 + .2) - .5) * 2.; let hil = smoothstep(.27, .22, ju) * smoothstep(.06, .10, ju) * smoothstep(.70, .78, ph) * smoothstep(.10, .22, gju) * smoothstep(220., 120., lej) * (1. - musgo); c = mix(c, vec3f(.90, .74, .48), hil); pel = .8; tono = mix(tono, 1., hil); c *= v.t.x; }
  if (mat == 4) { let me = gordo(.26, sqrt(length(dx) * length(dy)) * 1.15, fract(grano(v.s.xy) * 7.31)); let g = media(vec2f(q.x, -q.y) / me, vec2f(qx.x, -qx.y) / me, vec2f(qy.x, -qy.y) / me); c *= mix(.42, 1.15, g.h); mic = vec2f(g.n.x, -g.n.y); tono = 1.; }
  if (pared) { if (abs(N0.x) > abs(N0.z)) { N += vec3f(0., -mic.y, -mic.x); } else { N += vec3f(-mic.x, -mic.y, 0.); } } else { N += vec3f(-mic.x, 0., -mic.y); } N = normalize(N); c *= tono;
  var so = 1.; if (v.t.y == 0.) { let w = M.solVP * vec4f(v.p, 1.); if (all(abs(w.xy) < vec2f(.995))) { so = solPared(v.p, N0, .0004, grano(v.s.xy)); } } so *= solDragon1(v.p + N0 * .06);
  let dif = mate(dot(N, S)); var L = c * (luzAlta(N) + ESOL * dif * so); L += halo(c, N, V0, luzAlta(N0) + ESOL * so * .25) * pel;
  if (mat == 3) { L += vec3f(9., 4.6, 1.5) * .6; }
  return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(v.m, 0., 1.));
}`;

// Nubes de lana cardada: un ovillo de humo por nube, recorrido a pasos. La luz entra por el lado del sol y se cuela por los bordes
export const NUBES = /* wgsl */`
fn rui(p: vec3f) -> vec4f { return textureSampleLevel(tRui, sRep, p, 0.); }
fn luzAlta(N: vec3f) -> vec3f { let S = M.sol.xyz; let d0 = normalize(vec3f(N.x, max(N.y, .05) + .15, N.z)); let d1 = d0 - S * max(dot(d0, S) - .25, 0.); let c = cielo(normalize(vec3f(d1.x, max(d1.y, .12), d1.z)), 6.) * 1.15; return mix(vec3f(.17, .19, .09) * lum(ESOL) * .30, c, .5 + .5 * N.y); }
struct Nu { p: vec4f, e: vec4f };      // centro y semilla; radios
@group(1) @binding(1) var tFon: texture_depth_2d; @group(2) @binding(0) var<storage, read> Q: array<Nu>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) @interpolate(flat) i: u32 };
fn centro(q: Nu, t: f32) -> vec3f { return q.p.xyz + vec3f(sin(t * .02 + q.p.w * 9.) * 14. + t * .5, sin(t * .05 + q.p.w * 5.) * 3., 0.); }
@vertex fn vs(@builtin(vertex_index) k: u32, @builtin(instance_index) i: u32) -> V {
  let q = Q[i]; let c = centro(q, M.t.x); let e = vec2f(f32(k & 1u), f32(k >> 1u)) * 2. - 1.; let d = normalize(c - M.cam.xyz); let x = normalize(cross(vec3f(0., 1., 0.), d)); let y = cross(d, x); let R = max(q.e.x, q.e.z) * 1.05;
  let p = c + x * e.x * R + y * e.y * (q.e.y * 1.1 + R * abs(d.y) * .9); return V(M.vp * vec4f(p, 1.), p, i);
}
// cada nube cuelga de su hilo
@vertex fn vsHilo(@builtin(vertex_index) k: u32, @builtin(instance_index) i: u32) -> V { let q = Q[i]; let c = centro(q, M.t.x); let d = length(c - M.cam.xyz); let p = c + vec3f(0., f32(k >> 1u) * 6000. + q.e.y * .2, 0.) + M.r.xyz * (f32(k & 1u) - .5) * max(1.4, d * .0024); return V(M.vp * vec4f(p, 1.), p, i); }
@fragment fn fsHilo(v: V) -> Sale { if (textureLoad(tFon, vec2i(v.s.xy), 0) > v.s.z) { discard; } let c = vec3f(.90, .84, .72) * (.75 + .25 * step(.5, fract(v.p.y / 9.))) * (luzAlta(vec3f(0., .5, .8)) + ESOL * .5); return Sale(vec4f(c, 1.), vec4f(vel(v.p, v.p), 0., 1.)); }
// cuánta guata hay en un punto (en radios a lo ancho): ocho bolas pegadas, con mechones en la superficie y el borde deshilachado
fn bolas(p: vec3f, s: f32) -> f32 {
  var d = 9.; for (var i = 0; i < 8; i++) { let f = f32(i); let z = fract(sin(vec3f(f * 12.99 + s * 71.3, f * 78.2 + s * 31.7, f * 39.4 + s * 53.1)) * 437.58) - .5; var c = vec3f((f - 2.) * .29, -.10, z.z * .22); var r = .33 - .055 * abs(f - 2.) + z.x * .07;
    if (i > 4) { c = vec3f((f - 6.) * .27 + z.x * .16, .13 + z.y * .10, z.z * .26); r = .25 + z.y * .09; } else { c.y += (r - .30) * .7; }
    let e = length(p - c) - r; let h = sat(.5 + .5 * (d - e) / .07); d = mix(d, e, h) - .07 * h * (1. - h); }
  return d;
}
fn copo(p: vec3f, s: f32) -> f32 { return guata(p, s, bolas(p, s)); }
fn guata(p: vec3f, s: f32, d: f32) -> f32 {
  if (d > .16) { return 0.; } let a = rui(p * .62 + s * 3.1); let b = rui(p * 1.9 + s * 7.7 + a.xyz * .12); return sat((-d - .02 + (a.b - .5) * .20 + (.22 - abs(a.a - .5)) * .16 + (b.b - .5) * .11 + (b.a - .5) * .05) * 9.);
}
@fragment fn fs(v: V) -> Sale {
  if (textureLoad(tFon, vec2i(v.s.xy), 0) > v.s.z) { discard; } let q = Q[v.i]; let c = centro(q, M.t.x); let D = normalize(v.p - M.cam.xyz); let o = (M.cam.xyz - c) / q.e.xyz; let d = D / q.e.xyz; let A = dot(d, d); let B = dot(o, d); let h = B * B - A * (dot(o, o) - 1.); if (h <= 0.) { discard; }
  let w = sqrt(h); let t0 = max((-B - w) / A, 0.); let t1 = (-B + w) / A; let n = 26; let dt = (t1 - t0) / f32(n); let es = q.e.xyz / q.e.x; let Sn = M.sol.xyz; let paso = dt / q.e.x; var t = t0 + dt * grano(v.s.xy); var T = 1.; var L = vec3f(0.); var zm = 0.; var pz = 0.;
  let cs = dot(D, M.sol.xyz); let fa = 1. + 1.9 * pow(sat(cs), 6.); let arr = luzAlta(vec3f(0., 1., 0.)); let aba = luzAlta(vec3f(0., -.6, 0.)) + arr * .35;
  for (var i = 0; i < n; i++) { let p = (o + d * t) * es; let bo = bolas(p, q.p.w); if (bo > .16 + paso) { t += (bo - .16) * q.e.x; if (t > t1) { break; } continue; } let m = guata(p, q.p.w, bo); if (m > .01) {
      let s1 = copo(p + Sn * .07, q.p.w); let s2 = copo(p + Sn * .20, q.p.w); let k = s1 * .6 + s2 * 1.1; let luz = .52 * exp(-k * 1.5) + .34 * exp(-k * .30);
      let a = 1. - exp(-m * paso * 26.); let e = vec3f(.90, .93, .97) * (ESOL * luz * fa * 1.40 + mix(aba, arr, sat(p.y * 1.3 + .60)) * 1.05); L += T * a * e; pz += T * a * t; zm += T * a; T *= 1. - a; }
    t += dt; if (T < .02) { break; } }
  let al = 1. - T; if (al < .004) { discard; } let z = pz / max(zm, .001) * dot(D, M.f.xyz); return Sale(vec4f(conBruma(L / al, v.s.xy * M.tam.zw, z) * al, al), vec4f(vel(c, centro(q, M.t.x - .0166)) * al, 0., al));
}`;
