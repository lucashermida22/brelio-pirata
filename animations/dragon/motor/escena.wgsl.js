// Roca, dragón, cielo de fondo y lago.
export const ROCA = /* wgsl */`
@group(1) @binding(0) var tC: texture_2d_array<f32>; @group(1) @binding(1) var tN: texture_2d_array<f32>; @group(1) @binding(2) var<uniform> R: array<vec4f, 2>;
struct E { @location(0) p: vec4f, @location(1) n: vec2f, @location(2) l: vec4f, @location(3) m: vec4f };
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) l: vec4f, @location(3) m: vec4f };
@vertex fn vs(e: E) -> V { var v: V; v.p = R[0].xyz + e.p.xyz * R[1].xyz; v.s = M.vp * vec4f(v.p, 1.); let y = sqrt(max(0., 1. - dot(e.n, e.n))); v.n = vec3f(e.n.x, y, e.n.y); v.l = vec4f(e.l.rgb * e.l.rgb * R[0].w, e.l.a); v.m = e.m; return v; }
@vertex fn vsSol(e: E) -> @builtin(position) vec4f { return M.solVP * vec4f(R[0].xyz + e.p.xyz * R[1].xyz, 1.); }

struct Capa { c: vec3f, n: vec3f, h: f32 };
fn capa(p: vec3f, dx: vec3f, dy: vec3f, w: vec3f, k: i32, esc: f32) -> Capa {     // dos planos bastan de los tres
  var o: Capa; let q = p / esc; let a = dx / esc; let b = dy / esc; let mn = min(w.x, min(w.y, w.z)); var ww = max(w - mn, vec3f(0.)); ww /= ww.x + ww.y + ww.z;
  if (ww.x > .02) { let c = textureSampleGrad(tC, sRep, q.zy, k, a.zy, b.zy).rgb; let n = textureSampleGrad(tN, sRep, q.zy, k, a.zy, b.zy).rgb; o.c += c * ww.x; o.h += n.b * ww.x; o.n += vec3f(0., 1. - n.g * 2., n.r * 2. - 1.) * ww.x; }
  if (ww.y > .02) { let c = textureSampleGrad(tC, sRep, q.xz, k, a.xz, b.xz).rgb; let n = textureSampleGrad(tN, sRep, q.xz, k, a.xz, b.xz).rgb; o.c += c * ww.y; o.h += n.b * ww.y; o.n += vec3f(n.r * 2. - 1., 0., 1. - n.g * 2.) * ww.y; }
  if (ww.z > .02) { let c = textureSampleGrad(tC, sRep, q.xy, k, a.xy, b.xy).rgb; let n = textureSampleGrad(tN, sRep, q.xy, k, a.xy, b.xy).rgb; o.c += c * ww.z; o.h += n.b * ww.z; o.n += vec3f(n.r * 2. - 1., 1. - n.g * 2., 0.) * ww.z; }
  return o;
}
@fragment fn fs(v: V) -> Sale {
  let N0 = normalize(v.n); let dx = dpdx(v.p); let dy = dpdy(v.p); let V0 = normalize(M.cam.xyz - v.p); let dist = distance(M.cam.xyz, v.p);
  let w = pow(abs(N0), vec3f(4.)); let ru = textureSampleLevel(tRui, sRep, v.p / 61., 0.); let ru2 = textureSampleLevel(tRui, sRep, v.p / 13., 0.);
  let A = capa(v.p, dx, dy, w, 0, 9.3); let B = capa(v.p + 3.7, dx, dy, w, 2, 4.1); let C = capa(v.p, dx, dy, w, 3, 47.); let D = capa(v.p, dx, dy, w, 1, 1.9);
  let k = sat((ru.b - .5) * 5. + .5 + (B.h - A.h) * .8); var c = mix(A.c, B.c, k); var h = mix(A.h, B.h, k); var n = mix(A.n, B.n, k);
  let cerca = sat(1.3 - dist / 120.); c = c * mix(vec3f(1.), D.c * 4.5, cerca * .5) * mix(vec3f(1.), C.c / .16, .45); n = n * .8 + C.n * .28 + D.n * cerca * .45; h = mix(h, h * .6 + D.h * .4, cerca);
  c = mix(vec3f(lum(c)), c, .34) * vec3f(.96, 1., 1.05) * 1.6;
  // chorretones oscuros y vetas
  let chor = textureSampleLevel(tRui, sRep, vec3f(v.p.x / 17., v.p.y / 190., v.p.z / 17.), 0.).b; c *= mix(1., .5, smoothstep(.48, .62, chor) * sat(1.2 - N0.y * 1.6));
  // musgo donde hay repisa y humedad
  let hum = v.m.y; let arr = N0.y + n.y * .35; let mu = sat((v.m.x * 1.35 + (ru2.b - .5) * 1.1 + (arr - .42) * .9 + hum * .25 - h * .35 - .28) * 3.2);
  let ver = mix(vec3f(.022, .034, .009), vec3f(.075, .098, .02), sat(ru2.b * 1.7 - .35 + (h - .5) * .5)); c = mix(c, ver * (.65 + .7 * ru2.a), mu); n = mix(n, n * .5 + (vec3f(ru2.a, ru2.r, ru2.g) - .5) * .7, mu);
  // mojado: más oscuro y brillante. Cerca de la cascada grande, del todo.
  let ag = exp(-length((v.p.xz - vec2f(-18., -428.)) / vec2f(34., 30.)) * 1.1); let moj = sat(hum * .8 + ag * 1.5 + smoothstep(4., 0., v.p.y)) * (1. - mu * .45);
  c *= mix(1., .6, moj); var rug = mix(.86, .30, moj * sat(1.25 - h * .5)); rug = mix(rug, .95, mu * .8);
  let N = normalize(N0 + n * .95); let vx = dpdx(N); let vy = dpdy(N); let va = min(.35, (dot(vx, vx) + dot(vy, vy)) * .5); rug = sqrt(sqrt(min(1., rug * rug * rug * rug + va))); let oc = sat(h * 1.15 + .28); let g = grano(v.s.xy);
  let ndl = dot(N, M.sol.xyz); var so = 0.; if (ndl > 0. ) { so = solMontana(v.p + N0 * .5, .0011, g) * solDragon(v.p, .008, g, .0005); }
  var L = c * (v.l.rgb * oc * (1. + .25 * dot(n, N0)) + ESOL * sat(ndl) * so);
  let F0 = vec3f(.035); let R0 = reflect(-V0, N); let F = fresnel(F0, sat(dot(N, V0))) * pow(1. - rug, 1.5) * 1.4;
  L += brillo(N, V0, M.sol.xyz, rug, F0) * ESOL * PI * so * .8; L += cielo(R0, 1. + rug * 6.) * F * smoothstep(.1, .8, v.l.a) * oc * .6 + v.l.rgb * F * .5;
  // luz que se cuela en la hoja
  L += ver * mu * ESOL * so * sat(-ndl * .5 + .25) * .6;
  let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;

export const POSE = /* wgsl */`
struct Ve { p: vec3f, u: f32, n: vec3f, v: f32, t: vec4f, j: vec2u, w: vec2u };
@group(1) @binding(0) var<storage, read> Vs: array<Ve>; @group(1) @binding(1) var<storage, read> Hu: array<vec4f>;
fn matriz(e: Ve, fr: f32) -> mat3x4f {
  let j = vec4u(e.j.x & 65535u, e.j.x >> 16u, e.j.y & 65535u, e.j.y >> 16u); let w = vec4f(vec4u(e.w.x & 65535u, e.w.x >> 16u, e.w.y & 65535u, e.w.y >> 16u)) / 65535.;
  let nh = u32(M.pose.z); let a = u32(fr) * nh; let k = fract(fr); var m = mat3x4f();
  for (var i = 0; i < 4; i++) { if (w[i] > 0.) { let o = (a + j[i]) * 3u; let q = o + nh * 3u; m += w[i] * mat3x4f(mix(Hu[o], Hu[q], k), mix(Hu[o + 1u], Hu[q + 1u], k), mix(Hu[o + 2u], Hu[q + 2u], k)); } } return m;
}
fn aplica(m: mat3x4f, p: vec4f) -> vec3f { return p * m; }
`;

export const DRAGON = /* wgsl */`
@group(2) @binding(0) var dC: texture_2d<f32>; @group(2) @binding(1) var dN: texture_2d<f32>; @group(2) @binding(2) var dO: texture_2d<f32>; @group(2) @binding(3) var<uniform> D: array<vec4f, 2>;   // color; ala, con fotos
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) t: vec4f, @location(4) uv: vec2f, @location(5) o: vec3f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let e = Vs[i]; let m = matriz(e, M.pose.x); var v: V; v.p = aplica(m, vec4f(e.p, 1.)); v.q = aplica(matriz(e, M.pose.y), vec4f(e.p, 1.)); v.n = aplica(m, vec4f(e.n, 0.)); v.t = vec4f(aplica(m, vec4f(e.t.xyz, 0.)), e.t.w); v.uv = vec2f(e.u, e.v); v.o = e.p; v.s = M.vp * vec4f(v.p, 1.); return v; }
@vertex fn vsSol(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { let e = Vs[i]; return M.draVP * vec4f(aplica(matriz(e, M.pose.x), vec4f(e.p, 1.)), 1.); }
fn escama(p: vec2f) -> vec3f {      // borde, altura, azar: solo mientras no llegan sus texturas
  var m = 9.; var id = 0.; for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let g = floor(p) + vec2f(f32(x), f32(y)); let o = vec2f(select(0., .5, (i32(g.y) & 1) == 1), 0.); let d = (p - g - o - .5) * vec2f(1., .8); let l = length(d) - d.y * .25; if (l < m) { m = l; id = fract(sin(dot(g, vec2f(12.9, 78.2))) * 43758.5); } } } return vec3f(smoothstep(.62, .42, m), 1. - m, id);
}
@fragment fn fs(v: V, @builtin(front_facing) cara: bool) -> Sale {
  let ala = D[1].x > .5; var N = normalize(v.n); if (ala && !cara) { N = -N; } let V0 = normalize(M.cam.xyz - v.p); let g = grano(v.s.xy); let L = M.sol.xyz;
  let T = normalize(v.t.xyz - N * dot(N, v.t.xyz)); let B = cross(N, T) * v.t.w; var c = D[0].rgb; var rug = .5; var oc = 1.; var esp = .5;
  let ft = textureSample(dC, sRep, v.uv); let fn0 = textureSample(dN, sRep, v.uv); let fo = textureSample(dO, sRep, v.uv);
  if (D[1].y > .5) { c *= ft.rgb; let nn = fn0.xyz * 2. - 1.; N = normalize(T * nn.x + B * nn.y + N * max(nn.z, .2)); rug = fo.g; oc = fo.r; esp = 1. - ft.a; }
  else if (!ala) { let e = escama(v.uv * vec2f(60., 90.)); let ds = vec2f(dpdx(e.y), dpdy(e.y)); let r1 = cross(dpdy(v.p), N); let r2 = cross(N, dpdx(v.p)); let det = dot(dpdx(v.p), r1); N = normalize(N * abs(det) - sign(det) * (ds.x * r1 + ds.y * r2) * .035); let vi = sat(-v.n.y * .8 + .1); c = mix(vec3f(.035, .043, .038), vec3f(.13, .1, .062), vi) * (.7 + .6 * e.z) * (.35 + .65 * e.x); rug = .42 + .2 * e.z; oc = .5 + .5 * e.x; }
  else { let r = textureSampleLevel(tRui, sRep, v.o / 2.7, 0.); let ve = abs(fract(r.b * 6.) - .5) * 2.; esp = .35 + .45 * smoothstep(.12, .0, ve) + .3 * r.a; c = vec3f(.16, .06, .03) * (.6 + .6 * r.b); rug = .5; }
  // empapado hasta que escurre
  let moj = smoothstep(3.3, 3.8, M.t.x) * (1. - .6 * smoothstep(5.8, 8.5, M.t.x)); c *= mix(1., .62, moj); rug = mix(rug, rug * .5 + .02, moj);
  let so = solMontana(v.p, .0009, g) * solDragon(v.p + v.n * .06, .0035, g, .0025); let ndl = dot(N, L); let hem = N.y * .5 + .5;
  let am = mix(vec3f(.30, .33, .33), vec3f(.62, .74, .98), hem) * mix(.7, 1., oc); var c1 = c * (am + ESOL * sat(ndl) * so); let F0 = vec3f(.045);
  let Rr = reflect(-V0, N); let F = fresnel(F0, sat(dot(N, V0))) * pow(1. - rug, 1.5) * 1.4; c1 += brillo(N, V0, L, max(rug, .16), F0) * ESOL * PI * so; c1 += mix(vec3f(.2, .24, .26), cielo(Rr, 1. + rug * 6.), smoothstep(-.25, .35, Rr.y)) * F * oc;
  // relleno: el agua blanca que estalla alrededor también alumbra
  let est = smoothstep(3.4, 4.6, M.t.x) * (1. - smoothstep(6.6, 8., M.t.x)); c1 += c * vec3f(1., .86, .68) * est * 1.1 * oc * (sat(dot(N, V0)) * .7 + sat(-N.y) * .5 + .15);
  if (ala) {      // el sol atraviesa la membrana
    let tr = select(exp(-vec3f(.9, 3.1, 6.5) * (.18 + esp * .75)), pow(max(c / max(max(c.r, max(c.g, c.b)), .02), vec3f(.02)), vec3f(1.15)) * ft.a * .55, D[1].y > .5); let lz = solMontana(v.p, .0009, g); let co = solDragon(v.p + L * .5, .004, g, .004); c1 += tr * ESOL * sat(-ndl * 1.1 + .05) * lz * co * (.42 + .35 * pow(sat(dot(-V0, L)), 6.)); c1 += tr * vec3f(.5, .6, .8) * .25; }
  let z = dot(v.p - M.cam.xyz, M.f.xyz); let uvp = v.s.xy * M.tam.zw; var fin = conBruma(c1, uvp, z);
  let est2 = estiloDe(1., v.p, uvp).e; if (est2 > 0 && est2 < 5) {      // dibujado: color liso y luz por escalones
    var li = D[0].rgb; if (D[1].y > .5) { li *= textureSampleLevel(dC, sRep, v.uv, 3.).rgb; } let Nl = normalize(mix(normalize(v.n) * select(1., -1., ala && !cara), N, .35)); let nl = dot(Nl, L);
    let s1 = select(sat(nl) * so, max(sat(nl), sat(-nl) * .8) * (.4 + .6 * so), ala); fin = mix(fin, cel(li, s1, 1. - sat(dot(Nl, V0)), oc, smoothstep(.93, .95, sat(dot(Nl, normalize(V0 + L)))) * so), .9); }
  return Sale(vec4f(fin, 1.), vec4f(vel(v.p, v.q), 1., 1.));
}`;

export const FONDO = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), q); }
@fragment fn fs(v: V) -> Sale { let d = normalize(M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w); let p = M.cam.xyz + d * 3000.; return Sale(vec4f(conBruma(cielo(d, 0.), v.s.xy * M.tam.zw, LEJOS), 1.), vec4f(vel(p, p), 0., 1.)); }`;

// Lectura de lo ya pintado, para lago, cortina y gotas
export const PINTADO = /* wgsl */`
@group(1) @binding(0) var tCol: texture_2d<f32>; @group(1) @binding(1) var tPro: texture_depth_2d;
fn lejos(d: f32) -> f32 { let n = M.cam.w; let f = M.f.w; return f * n / (d * (f - n) + n); }
fn zEscena(s: vec2f) -> f32 { return lejos(textureLoad(tPro, vec2i(s), 0)); }
fn rayo(s: vec2f) -> vec3f { let q = (s - M.jit.xy) * M.tam.zw * vec2f(2., -2.) + vec2f(-1., 1.); return M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w; }   // por metro de fondo
`;

export const LAGO = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = array<vec2f, 6>(vec2f(-1., -1.), vec2f(1., -1.), vec2f(-1., 1.), vec2f(-1., 1.), vec2f(1., -1.), vec2f(1., 1.))[i]; let p = vec3f(q.x * 700., 0., q.y * 600. - 250.); return V(M.vp * vec4f(p, 1.), p); }
@fragment fn fs(v: V) -> Sale {
  let z = dot(v.p - M.cam.xyz, M.f.xyz); let ze = zEscena(v.s.xy); if (ze < z || z < .1) { discard; }
  let uv = v.s.xy * M.tam.zw; let V0 = normalize(M.cam.xyz - v.p); let dist = distance(M.cam.xyz, v.p); let T = M.t.y; let g = grano(v.s.xy);
  let pie = v.p.xz - vec2f(-17.6, -423.); let rp = length(pie * vec2f(.72, 1.)); let agi = exp(-rp / 42.);
  let dd = vec2f(.35, .94); let a = textureSample(tOla, sRep, v.p.xz / 71. - dd * T * .011).xyz; let b = textureSample(tOla, sRep, v.p.zx / 23. + vec2f(.017, -.02) * T).xyz; let c = textureSample(tOla, sRep, v.p.xz / 7.3 + vec2f(-.05, .06) * T).xyz;
  var gr = a.xy * .22 + b.yx * .3 + c.xy * .28 * sat(1.6 - dist / 260.); gr *= .55 + 2.2 * agi; let on = normalize(pie + .01) * cos(rp * .85 - T * 5.2) * .16 * exp(-rp / 60.) * smoothstep(8., 20., rp); gr += on;
  let N = normalize(vec3f(-gr.x, 1., -gr.y)); let fr = .02 + .98 * pow(1. - sat(dot(N, V0)), 5.);
  // refracción y color del fondo
  let hon = (ze - z); let duv = N.xz * vec2f(.05, -.05) * min(1., hon * .2) * 30. / max(dist, 30.); let zr = zEscena(clamp((uv + duv) / M.tam.zw, vec2f(0.), M.tam.xy - 1.)); let k = select(vec2f(0.), duv, zr > z); let esp = max(select(hon, zr - z, zr > z), 0.);
  let bajo = textureSampleLevel(tCol, sFij, uv + k, 0.).rgb; let turb = .12 + .5 * agi; let so = solMontana(v.p, .0012, g) * solDragon(v.p, .008, g, .001);
  let ab = exp(-esp * (vec3f(.32, .075, .06) + turb * .25)); let den = vec3f(.028, .105, .105) * (vec3f(.55, .68, .85) + ESOL * so * .28) * (1. + 1.6 * agi); var agua = bajo * ab + den * (1. - ab);
  // reflejo: marcha en pantalla y, si no, el cielo o la pared
  let R = reflect(-V0, N); let Rr = normalize(vec3f(R.x, abs(R.y) + .02, R.z)); var re = cielo(Rr, 1.5); var ok = 0.; var s = 2. + 4. * g; let paso = 1.22;
  for (var i = 0; i < 26; i++) { let q = v.p + Rr * s; let c4 = M.vpN * vec4f(q, 1.); if (c4.w < .1) { break; } let e = c4.xy / c4.w; if (any(abs(e) > vec2f(1.))) { break; } let u2 = e * vec2f(.5, -.5) + .5; let zz = lejos(textureLoad(tPro, vec2i(u2 * M.tam.xy), 0)); if (zz < c4.w && zz > c4.w - s * .35 - 2.) { re = textureSampleLevel(tCol, sFij, u2, 0.).rgb; ok = 1.; break; } s *= paso; }
  if (ok < .5) { let al = smoothstep(.05, .8, Rr.y); re = mix(vec3f(.16, .19, .2), re, al); }
  var L = mix(agua, re, fr) + brillo(N, V0, M.sol.xyz, .11 + .1 * agi, vec3f(.02)) * ESOL * PI * so;
  // espuma: hierve al pie y se va en tiras
  let e1 = textureSampleLevel(tRui, sRep, vec3f(pie / 31. - normalize(pie + .01) * T * .055, T * .035), 0.); let e2 = textureSampleLevel(tRui, sRep, vec3f(pie / 9.7 - normalize(pie + .01) * T * .12, T * .06), 0.);
  let esq = sat((exp(-max(rp - 11., 0.) / 15.) * 1.75 + (e1.a - .52) * 1.7 + (e2.a - .5) * .95 - .55 + smoothstep(1.4, 0., esp) * .5) * 1.5) * (exp(-rp / 120.) * .9 + .1); let lad = sat(dot(M.sol.xyz, N));
  L = mix(L, vec3f(.8) * (vec3f(.5, .6, .78) + ESOL * so * lad * .8), sat(esq) * .92);
  return Sale(vec4f(conBruma(L, uv, z), 1.), vec4f(vel(v.p, v.p), -1., 1.));
}`;
