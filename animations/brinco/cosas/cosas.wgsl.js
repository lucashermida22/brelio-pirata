// Sombreadores de las cosas del prado: lana por capas, fieltro, madera, ovillos (todo en COSAS) e hilos sueltos (HILOS). La luz es la misma que la de Brinco.
const LUZ = /* wgsl */`
fn ambienteC(N: vec3f) -> vec3f { return mix(vec3f(.12, .13, .08) * factorInd(), cielo(normalize(N + vec3f(0., .6, 0.)), 5.) * .85, N.y * .5 + .5); }
fn solC2(p: vec3f, N: vec3f, g: f32) -> f32 { return solPared(p, N, .0004, g) * solDragon1(p + N * .05 + M.sol.xyz * .06) * solBola(p); }
// h: 0 en la raíz, 1 en la punta. H: hacia dónde va el hilo
fn luzLana(p: vec3f, N: vec3f, V0: vec3f, H: vec3f, c: vec3f, h: f32, oc: f32, sh: f32) -> vec3f {
  let S = M.sol.xyz; let nl = dot(N, S); let tl = dot(H, S); let sl = sqrt(max(1. - tl * tl, 0.)); let vl = dot(H, V0); let sv = sqrt(max(1. - vl * vl, 0.)); let claro = sat(lum(c) * 1.4);
  let llega = exp(-(1.02 - h) / (max(nl, 0.) + .28) * 1.2); let envu = sat((nl + .38) / 1.38); let canto = 1. - abs(dot(N, V0));
  var L = c * ESOL * sh * envu * (.42 + .58 * sl) * mix(llega, 1., .30 + .28 * claro) * 1.25;
  let tr = pow(sat(dot(-V0, S) * .5 + .5), 5.) * (.35 + 1.9 * canto * canto) * exp(-(1. - h) * 2.4); L += pow(c, vec3f(.72)) * ESOL * mix(sh, 1., .25 * sat(-nl)) * tr * .62;
  let ch = tl * vl; L += ESOL * sh * sat(nl + .3) * h * (pow(sat(sl * sv - (ch + .10)), 26.) * vec3f(.045) + pow(sat(sl * sv - (ch - .16)), 9.) * c * .22);
  return L + c * ambienteC(normalize(N + H * .35)) * oc * (1. + .5 * canto * h);
}
fn cierra(L: vec3f, p: vec3f, q: vec3f, s: vec4f, capa: f32) -> Sale { return Sale(vec4f(conBruma(L, s.xy * M.tam.zw, dot(p - M.cam.xyz, M.f.xyz)), 1.), vec4f(vel(p, q), capa, 1.)); }
`;
// Sombra de la madeja gigante, con cuentas y no con mapa: f.boca lleva su centro y su radio. La usan también el suelo y quien quiera
export const SOL_BOLA = /* wgsl */`
fn solBola(p: vec3f) -> f32 { let r = M.boca.w; if (r <= 0.) { return 1.; } let o = M.boca.xyz - p; let t = dot(o, M.sol.xyz); if (t < 0.) { return 1.; } let d = sqrt(max(dot(o, o) - t * t, 0.)); return smoothstep(r - .06 * t, r + .06 * t + .05, d); }
fn tapaBola(p: vec3f, N: vec3f) -> f32 { let r = M.boca.w; if (r <= 0.) { return 1.; } let o = M.boca.xyz - p; let l2 = max(dot(o, o), r * r); return 1. - sat(dot(N, o) / sqrt(l2) * .5 + .5) * r * r / l2 * .9; }
`;

export const COSAS = LUZ + /* wgsl */`
struct Mo { largo: f32, trama: f32, viento: f32, alto: f32 };
struct Co { a: mat3x4f, b: mat3x4f, c: vec4f, d: vec4f };      // matriz por filas, la de antes; color y azar; modelo, capa de imagen, y dos libres
@group(1) @binding(0) var<storage, read> C: array<Co>; @group(1) @binding(1) var<storage, read> Or: array<u32>; @group(1) @binding(2) var<storage, read> Mod: array<Mo>;
@group(1) @binding(3) var tLan: texture_2d_array<f32>; @group(1) @binding(4) var tTel: texture_2d_array<f32>; @group(1) @binding(5) var tOvi: texture_2d_array<f32>;
struct E { @location(0) p: vec3f, @location(1) n: vec4f, @location(2) t: vec4f, @location(3) c: vec4f, @location(4) m: vec4u, @location(5) uv: vec2f };
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) t: vec3f, @location(4) r: vec3f, @location(5) rn: vec3f, @location(6) c: vec4f, @location(7) h: vec4f, @location(8) @interpolate(flat) i: vec3u, @location(9) uv: vec2f };
fn apl(m: mat3x4f, p: vec4f) -> vec3f { return vec3f(dot(m[0], p), dot(m[1], p), dot(m[2], p)); }
fn viento(p: vec3f, t: f32, az: f32) -> vec3f { let r = sin(t * .9 - p.x * .10 - p.z * .07) * .5 + .5; let a = sin(t * 2.1 + az * 6.28 + p.z * .2) * .5 + sin(t * 3.7 + az * 11.) * .2; return vec3f(.75, 0., .35) * (r * .7 + a * .5); }
@vertex fn vs(e: E, @builtin(instance_index) j: u32) -> V {
  let o = Or[j]; let i = o & 0xfffffu; let k = f32((o >> 20u) & 63u); let nc = f32(o >> 26u); let x = C[i]; let mo = Mod[u32(x.d.x)]; var v: V;
  let solo = nc < .5; let h = select((nc - k) / max(nc, 1.), .6, solo); let es = length(vec3f(x.a[0].x, x.a[1].x, x.a[2].x)); let l = max(e.n.w, 0.) * mo.largo * es;
  let n = normalize(apl(x.a, vec4f(e.n.xyz, 0.))); let t = normalize(apl(x.a, vec4f(e.t.xyz, 0.)) + vec3f(1e-5)); let base = vec3f(x.a[0].w, x.a[1].w, x.a[2].w); let am = mo.viento * f32(e.m.z) / 255. * .16 * es * max(mo.alto * .2, .5);
  let vi = viento(base, M.t.x, x.c.w); let tum = t * .42 + vec3f(0., -.10, 0.) + vi * .10 * mo.viento; let d = (n * h + (tum - n * dot(tum, n) * .6) * h * h) * l;
  v.p = apl(x.a, vec4f(e.p, 1.)) + d + vi * am; v.q = apl(x.b, vec4f(e.p, 1.)) + d + viento(base, M.t.x - M.t.z, x.c.w) * am; v.n = n; v.t = t; v.r = e.p; v.rn = e.n.xyz; let b = pow(e.c.rgb, vec3f(2.2)); v.c = vec4f(b * mix(vec3f(1.), x.c.rgb, f32(e.m.y) / 255.), e.c.a); v.h = vec4f(h, l, mo.trama, es); v.i = vec3u(e.m.x, i, select(0u, 1u, solo)); v.uv = e.uv;
  v.s = M.vp * vec4f(v.p, 1.); if (!solo) { let liso = M.vp * vec4f(v.p - d + n * l * (.40 + .12 * h), 1.); v.s.z = liso.z / liso.w * v.s.w; } return v;
}
fn sombra(e: E, j: u32) -> vec3f { let x = C[Or[j] & 0xfffffu]; let l = max(e.n.w, 0.) * Mod[u32(x.d.x)].largo; return apl(x.a, vec4f(e.p + e.n.xyz * l * .4, 1.)); }
@vertex fn vsSol(e: E, @builtin(instance_index) j: u32) -> @builtin(position) vec4f { return M.solVP * vec4f(sombra(e, j), 1.); }
@vertex fn vsCria(e: E, @builtin(instance_index) j: u32) -> @builtin(position) vec4f { return M.draVP * vec4f(sombra(e, j), 1.); }
fn ovillo(v: V, g: f32, dx0: vec3f, dy0: vec3f) -> Sale {
  let d = normalize(v.r); let uv = vec2f(fract(atan2(d.z, d.x) / (2. * PI) + 1.), acos(clamp(d.y, -1., 1.)) / PI); let dx = dx0 / length(v.r); let dy = dy0 / length(v.r); let r2 = max(d.x * d.x + d.z * d.z, 1e-3); let gu = vec3f(-d.z, 0., d.x) / r2 / (2. * PI); let gv = vec3f(0., -1. / sqrt(r2) / PI, 0.);
  let gx = vec2f(dot(dx, gu), dot(dx, gv)) * M.jit.w; let gy = vec2f(dot(dy, gu), dot(dy, gv)) * M.jit.w; let a = textureSampleGrad(tOvi, sRep, uv, 0, gx, gy); let b = textureSampleGrad(tOvi, sRep, uv, 1, gx, gy);
  let x = C[v.i.y]; let N0 = normalize(v.n); var N = normalize(apl(x.a, vec4f(a.xyz * 2. - 1., 0.))); let V0 = normalize(M.cam.xyz - v.p); if (dot(N, V0) < 0.) { N = normalize(N - V0 * dot(N, V0) * 1.05); }
  let ta = floor(textureSampleLevel(tOvi, sFij, uv, 1, 0.).b * 18.); var c = v.c.rgb; if (x.d.y > .5) { let k = i32(ta) % 6; c = mix(PALETA[k], c, .25); } else { c *= .86 + .28 * fract(ta * .618); }
  let h = v.h.x; let capa = x.d.z;
  if (h > 0. && v.i.z == 0u) {      // pelusa: hilitos sueltos por encima
    let w = v.r / v.h.z * 2.; let an = abs(d); let e = 2. / v.h.z; var q = w.xy; var qx = dx0.xy; var qy = dy0.xy; if (an.x > an.y && an.x > an.z) { q = w.zy; qx = dx0.zy; qy = dy0.zy; } else if (an.y > an.z) { q = w.xz; qx = dx0.xz; qy = dy0.xz; } let k = textureSampleGrad(tLan, sRep, q, u32(clamp(h * 11. + 4., 0., 15.)), qx * e, qy * e); if (k.a * (1. - h * .55) < .30 + .55 * g) { discard; } c = mix(c, vec3f(lum(c)) + .1, .12) * 1.1;
    return cierra(luzLana(v.p, N0, V0, normalize(v.t + N0 * .4), c * (.7 + .5 * k.b), h, 1., solC2(v.p, N0, g)), v.p, v.q, v.s, capa);
  }
  c *= (.62 + .76 * b.r) * mix(1., .62, 1. - a.a); let so = solC2(v.p, N0, g) * smoothstep(.10, .55, a.a); let S = M.sol.xyz; let nl = dot(N, S); let canto = pow(1. - sat(dot(N, V0)), 3.); let mu = pow(sat(dot(-V0, S) * .5 + .5), 4.);
  var L = c * ESOL * so * sat((nl + .22) / 1.22) * 1.1 + c * ambienteC(N) * a.a * 1.05 + brillo(N, V0, S, .62, vec3f(.04)) * ESOL * so * .5; L += canto * sqrt(c) * a.a * (ambienteC(N) * .45 + ESOL * mix(so, 1., .3) * mu * .7);
  return cierra(L, v.p, v.q, v.s, capa);
}
// lo tejido: hilo gordo enrollado (20) o punto de media (21). uv: cuántos hilos a lo largo y qué vuelta
fn tejido(v: V, g: f32, px: vec3f, py: vec3f, ux: vec2f, uy: vec2f) -> Sale {
  let V0 = normalize(M.cam.xyz - v.p); var N0 = normalize(v.n); if (dot(N0, V0) < 0.) { N0 = -N0; } let c1 = cross(py, N0); let c2 = cross(N0, px); let T = c1 * ux.x + c2 * uy.x; let B = c1 * ux.y + c2 * uy.y; let im = inverseSqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); let Tn = T * im; let Bn = B * im;
  let an = max(length(ux), length(uy)); let k = 1. - smoothstep(.30, .85, an); var N = N0; var oc = 1.; var to = 1.; let x = C[v.i.y];
  if (v.i.x == 20u) {
    let vu = floor(v.uv.y); let a = clamp((v.uv.y - vu) * 2. - 1., -1., 1.); let co = sqrt(max(1. - a * a, 0.)); let k2 = k * (1. - smoothstep(.10, .34, an)); let w = asin(a) * 1.5 - v.uv.x * 2.72 + vu * 1.7; let cabo = mix(.75, abs(sin(w)), k2); let q = cos(w) * sign(sin(w)) * k2; let fib = (sin(asin(a) * 9. - v.uv.x * 15.2) + sin(asin(a) * 17. - v.uv.x * 24.8 + vu)) * .5 * k2;
    N = normalize(N0 * max(co, .25) + Bn * a * .95 * k + (Bn * (q * .50 * (1. - cabo * cabo * cabo) + .12 * fib) + Tn * q * .34)); oc = mix(.72, (.22 + .78 * smoothstep(.0, .75, co)) * (.55 + .45 * cabo), k); to = (.90 + .20 * fract(sin(vu * 12.9 + x.c.w * 7.) * 43758.5)) * (1. + .16 * fib) * mix(1., mix(.72, 1.08, cabo), k2);
  } else {
    let q = v.uv / 8. + x.c.w; let te = textureSampleGrad(tTel, sRep, q, 0u, ux / 8. * M.jit.w, uy / 8. * M.jit.w); let t2 = te.xy * 2. - 1.; N = normalize(N0 + (Tn * t2.x + Bn * t2.y) * 1.25); oc = .30 + .75 * te.b; to = (.50 + .95 * te.a) * mix(1., .45 + .75 * te.b, k);
  }
  if (dot(N, V0) < 0.) { N = normalize(N - V0 * dot(N, V0) * 1.05); } oc *= v.c.a; let c = v.c.rgb * to; let S = M.sol.xyz; let so = solC2(v.p, N0, g) * mix(.55, 1., oc); let canto = pow(1. - sat(dot(N0, V0)), 3.); let mu = pow(sat(dot(-V0, S) * .5 + .5), 4.);
  let L = c * ESOL * so * sat((dot(N, S) + .25) / 1.25) * 1.12 + c * ambienteC(N) * oc * 1.1 + canto * sqrt(c) * oc * (ambienteC(N) * .4 + ESOL * mix(so, 1., .3) * mu * .6); return cierra(L, v.p, v.q, v.s, x.d.z);
}
@fragment fn fs(v: V, @builtin(front_facing) cara: bool) -> Sale {
  let g = grano(v.s.xy); let dx = dpdx(v.r); let dy = dpdy(v.r); let px = dpdx(v.p); let py = dpdy(v.p); let ux = dpdx(v.uv); let uy = dpdy(v.uv); if (v.i.x == 12u) { return ovillo(v, g, dx, dy); } if (v.i.x >= 20u) { return tejido(v, g, px, py, ux, uy); }
  let solo = v.i.z == 1u; let h = v.h.x; if (h > 0. && !solo && v.h.y < .003) { discard; }
  let N = normalize(v.n); let V0 = normalize(M.cam.xyz - v.p); let ru = textureSampleLevel(tRui, sRep, v.r * .53 / v.h.z * .4, 0.).zwz - .5; let an = abs(v.rn) + ru * .35; let x = C[v.i.y]; let lana = v.i.x == 0u;
  if (lana || (v.h.y > .003 && h > 0.)) {
    // la foto de la lana, peinada hacia abajo por la cara que toque
    var B = vec3f(1., 0., 0.); var T = vec3f(0., -1., 0.); if (an.x > an.y && an.x > an.z) { B = vec3f(0., 0., 1.); } else if (an.y > an.z) { T = vec3f(0., 0., -1.); }
    let ee = vec2f(1., .52) / v.h.z; let uv = vec2f(dot(v.r, B), dot(v.r, T)) * ee + x.c.w * 7.; let gx = vec2f(dot(dx, B), dot(dx, T)) * ee * M.jit.w; let gy = vec2f(dot(dy, B), dot(dy, T)) * ee * M.jit.w; let k = textureSampleGrad(tLan, sRep, uv, u32(clamp(h * 15.2 + g * .9 - .1, 0., 15.)), gx, gy);
    let ancho = max(length(gx), length(gy)) * 384.; let al = sat(k.a * mix(1.5, 2.2, sat(ancho * .4)) * (1.25 - .35 * h)); if (!solo && h > 0. && al < .12 + .75 * fract(g * 7.13 + h * 5.7)) { discard; }
    let bt = normalize(cross(N, v.t) + vec3f(1e-5)); let tx = (k.rg * 2. - 1.) * vec2f(.6, 1.); let H = normalize(bt * tx.x + v.t * tx.y + N * (sqrt(max(1. - dot(tx, tx), 0.)) + .12));
    let r2 = textureSampleLevel(tRui, sRep, v.p * .13, 0.).z; let claro = lum(v.c.rgb); let hondo = mix(mix(.34, .66, sat(claro * 1.4)), 1., smoothstep(0., .72, h)); let c = pow(v.c.rgb, vec3f(1.12 - .18 * h)) * (.70 + .60 * k.b) * (.80 + .4 * r2) * mix(1., 1.16, h * h);
    return cierra(luzLana(v.p, N, V0, H, c, h, v.c.a * hondo, solC2(v.p, N, g) * mix(.55, 1., v.c.a)), v.p, v.q, v.s, x.d.z);
  }
  // fieltro y madera
  var q = v.r.xy; var qx = dx.xy; var qy = dy.xy; if (an.x > an.y && an.x > an.z) { q = v.r.zy; qx = dx.zy; qy = dy.zy; } else if (an.y > an.z) { q = v.r.xz; qx = dx.xz; qy = dy.xz; }
  var c = v.c.rgb; var oc = v.c.a; var Nn = N; let S = M.sol.xyz; let so = solC2(v.p, N, g) * mix(.55, 1., oc); let canto = pow(1. - sat(dot(N, V0)), 3.); let mu = pow(sat(dot(-V0, S) * .5 + .5), 4.);
  if (v.i.x == 2u) { let ve = textureSampleLevel(tRui, sRep, v.r * vec3f(9., .8, 9.), 0.); c *= .55 + .8 * ve.z; let L = c * ESOL * so * sat(dot(N, S)) + c * ambienteC(N) * oc + (brillo(N, V0, S, .38, vec3f(.04)) * ESOL * so + entorno(vec3f(.04), .38, sat(dot(N, V0))) * cielo(reflect(-V0, N), 4.) * factorInd() * oc); return cierra(L, v.p, v.q, v.s, x.d.z); }
  let es = v.h.w / .24; let te = textureSampleGrad(tTel, sRep, q * es + x.c.w * 3., 3u, qx * es * M.jit.w, qy * es * M.jit.w); let t2 = te.xy * 2. - 1.; let c1 = cross(py, N); let c2 = cross(N, px); let T = c1 * qx.x + c2 * qy.x; let B = c1 * qx.y + c2 * qy.y; Nn = normalize(N + (T * t2.x + B * t2.y) * inverseSqrt(max(max(dot(T, T), dot(B, B)), 1e-20)) * 1.7); if (dot(Nn, V0) < 0.) { Nn = normalize(Nn - V0 * dot(Nn, V0) * 1.05); }
  let r3 = textureSampleLevel(tRui, sRep, v.p * .8, 0.).z; c *= (.45 + 1.1 * te.a) * (.72 + .56 * r3); oc *= .5 + .5 * te.b;
  if (v.i.x == 3u) { let bo = .31 - max(abs(v.r.x), abs(v.r.z)); let la = select(v.r.x, v.r.z, abs(v.r.x) > abs(v.r.z)); let d = fract(la * 9.) - .5; let hi = smoothstep(.040, .028, abs(bo - .075)) * smoothstep(.36, .28, abs(d)); let hu = smoothstep(.075, .03, abs(bo - .075)) * smoothstep(.5, .4, abs(d)); c = mix(c * (1. - .45 * hu), vec3f(.90, .78, .52) * (.7 + .3 * sin(la * 330. + bo * 200.)), hi); }      // las puntadas del borde
  let nl = dot(Nn, S);
  var L = c * ESOL * so * sat((nl + .15) / 1.15) + c * ambienteC(Nn) * oc + canto * sqrt(c) * (ambienteC(N) * .7 + ESOL * mix(so, 1., .3) * mu * .8) * v.c.a; return cierra(L, v.p, v.q, v.s, x.d.z);
}`;

// Hilos: tubos de lana torcida sobre curvas que lleva la CPU. Por nudo: sitio y grueso, color y metros de hilo, costado; detrás, lo mismo del fotograma anterior
export const HILOS = LUZ + /* wgsl */`
@group(1) @binding(0) var<storage, read> Nu: array<vec4f>; @group(1) @binding(1) var tTel: texture_2d_array<f32>;
const NN = NUDOS; const TR = TROZOS; const LA = LADOS; const DETRAS = ATRAS;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) t: vec3f, @location(4) c: vec3f, @location(5) u: vec3f };
struct K { p: vec4f, d: vec3f, c: vec4f, x: vec3f };
fn nudo(j: u32, u: f32, de: u32) -> K { let x = clamp(u, 0., 1.) * f32(NN - 1); let i = min(i32(x), NN - 2); let f = x - f32(i); let o = de + j * u32(NN) * 3u; let a = Nu[o + u32(max(i - 1, 0)) * 3u]; let b = Nu[o + u32(i) * 3u]; let d = Nu[o + u32(i + 1) * 3u]; let e = Nu[o + u32(min(i + 2, NN - 1)) * 3u];
  let k1 = d - a; let k2 = 2. * a - 5. * b + 4. * d - e; let k3 = 3. * b - a - 3. * d + e; let p = .5 * (2. * b + k1 * f + k2 * f * f + k3 * f * f * f); let t = .5 * (k1 + 2. * k2 * f + 3. * k3 * f * f); return K(vec4f(p.xyz, max(mix(b.w, d.w, f), 0.)), t.xyz, mix(Nu[o + u32(i) * 3u + 1u], Nu[o + u32(i) * 3u + 4u], f), mix(Nu[o + u32(i) * 3u + 2u].xyz, Nu[o + u32(i) * 3u + 5u].xyz, f)); }
fn cara(i: u32, j: u32) -> V {
  let q = i / 6u; let e = i % 6u; let a = q % u32(LA); let s = q / u32(LA); let da = select(0u, 1u, e == 1u || e == 2u || e == 4u); let ds = select(0u, 1u, e == 2u || e == 4u || e == 5u); let u = f32(s + ds) / f32(TR); let an = f32(a + da) / f32(LA) * 2. * PI; var v: V;
  let k = nudo(j, u, 0u); let b = nudo(j, u, u32(DETRAS)); let T = normalize(k.d + vec3f(1e-6, 0., 0.)); let X = normalize(k.x - T * dot(k.x, T) + vec3f(1e-6)); let n = X * cos(an) + cross(T, X) * sin(an); let r = k.p.w; v.p = k.p.xyz + n * r; v.q = b.p.xyz + n * r; v.n = n; v.t = T; v.c = k.c.rgb; v.u = vec3f(k.c.w, an, max(r, .001)); v.s = M.vp * vec4f(v.p, 1.); return v;
}
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) j: u32) -> V { return cara(i, j); }
@vertex fn vsCria(@builtin(vertex_index) i: u32, @builtin(instance_index) j: u32) -> @builtin(position) vec4f { return M.draVP * vec4f(cara(i, j).p, 1.); }
@fragment fn fs(v: V) -> Sale {
  let g = grano(v.s.xy); let N0 = normalize(v.n); let T = normalize(v.t); let V0 = normalize(M.cam.xyz - v.p); let w = v.u.y * 1.5 - v.u.x * 1.36 / v.u.z; let k = 1. - smoothstep(.5, 2.2, fwidth(v.u.x * 1.36 / v.u.z)); let cabo = mix(.75, abs(sin(w)), k); let q = cos(w) * sign(sin(w)) * k; let fib = (sin(v.u.y * 9. - v.u.x * 7.6 / v.u.z) + sin(v.u.y * 17. - v.u.x * 12.4 / v.u.z)) * .5 * k;
  var N = normalize(N0 - cross(T, N0) * (q * .55 * (1. - cabo * cabo * cabo) + .12 * fib) + T * q * .3); if (dot(N, V0) < 0.) { N = normalize(N - V0 * dot(N, V0) * 1.05); } let oc = .5 + .5 * cabo; let c = v.c * (.8 + .22 * fib) * mix(.7, 1., cabo); let S = M.sol.xyz; let so = solC2(v.p, N0 * .5, g); let canto = pow(1. - sat(dot(N, V0)), 3.); let mu = pow(sat(dot(-V0, S) * .5 + .5), 4.);
  let L = c * ESOL * so * sat((dot(N, S) + .25) / 1.25) * 1.1 + c * ambienteC(N) * oc + canto * sqrt(c) * (ambienteC(N) * .5 + ESOL * mix(so, 1., .3) * mu * .8); return cierra(L, v.p, v.q, v.s, 1.);
}`;
