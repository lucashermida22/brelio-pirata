// El hilo de verdad: tres cabos torcidos, hechos de fibras, con pelusa. HEBRA trae lo común (la forma del hilo, sus fibras y su luz) y lo usan también HILOS y el ovillo lejano; HEBRAS pinta los hilos de cerca de cualquier cosa que traiga su curva (hebras.pack).
// Las cuentas salen de «Real-time fiber-level cloth rendering» (Wu y Yuksel, 2017): cabos en hélice con sus fibras del centro resumidas en el sombreador, y las de fuera, una a una.
// Medidas en radios del hilo, las mismas que en tools/madeja.py: radio de un cabo, a qué distancia va del centro y cada cuánto da la vuelta.
export const HEBRA = /* wgsl */`
const RP = .56; const RC = .46; const TORCIDO = 2. * PI / 5.2;
struct Fib { n: f32, tono: f32, hueco: f32 };
fn azar1(x: f32) -> f32 { return fract(sin(x * 12.9898) * 43758.5453); }
// Fibras de un cabo. ph: ángulo alrededor del cabo; s: radios de hilo recorridos; k: cuánto se distinguen (0 lejos). n: cuánto tuerce la normal hacia el lado
fn fibras(ph: f32, s: f32, az: f32, k: f32) -> Fib {
  if (k <= 0.) { return Fib(0., 1., 1.); } var o = Fib(0., 0., 0.); var pe = 0.; let base = ph / (2. * PI) + s * .235 + .035 * sin(s * 1.9 + az * 9.) + .02 * sin(s * 4.3 + ph + az * 5.);
  for (var i = 0; i < 3; i++) { let N = array<f32, 3>(11., 23., 47.)[i]; let w = array<f32, 3>(.8, 1., .75)[i]; let x = (base + .013 * f32(i) * sin(s * (2.7 + f32(i)) + ph * 2.)) * N; let c = floor(x); let f = (x - c) * 2. - 1.; let id = c - N * floor(c / N) + f32(i) * 61. + az * 97.; let a = azar1(id); let on = .55 + .45 * sin(s * (.9 + a) + a * 40.);
    o.n += w * f * on; o.tono += w * (a - .5) * (.6 + .4 * on); o.hueco += w * (1. - f * f * f * f * on); pe += w; }
  return Fib(o.n / pe * k, 1. + o.tono / pe * 1.9 * k, mix(1., .10 + .90 * o.hueco / pe, k));
}
// Superficie del hilo entero en el ángulo an: x, altura; y, cuánto se vuelve la normal; z, ángulo alrededor de su cabo; w, qué cabo
fn cabos(an: f32, s: f32) -> vec4f { let u = an - s * TORCIDO + PI / 3.; let q = floor(u / (2. * PI / 3.)); let b = u - q * (2. * PI / 3.) - PI / 3.; let si = RC * sin(b); let h = RC * cos(b) + sqrt(max(RP * RP - si * si, 0.)); let ph = atan2(sin(b) * h, cos(b) * h - RC); return vec4f(h, ph - b, ph, q - 3. * floor(q / 3.)); }
// Luz de la lana, mate: nada de reflejo, y del cielo se aparta el sol antes de leerlo, que si no parece barniz (como luzAlta() del suelo). H: hacia dónde van las fibras; oc: cuánto cielo ve; sh: sol; pelo: 0 hilo, más en las fibras sueltas
fn cieloMate(N: vec3f) -> vec3f { let S = M.sol.xyz; let a = normalize(vec3f(N.x, max(N.y, .05) + .15, N.z)); let b = a - S * max(dot(a, S) - .25, 0.); let c = cielo(normalize(vec3f(b.x, max(b.y, .12), b.z)), 6.) * 1.15; return mix(vec3f(.17, .19, .09) * lum(ESOL) * .30, c, .5 + .5 * N.y); }
fn luzHebra(N: vec3f, N0: vec3f, V0: vec3f, H: vec3f, c0: vec3f, oc: f32, sh: f32, pelo: f32) -> vec3f {
  let c = pow(c0, vec3f(1.12)); let S = M.sol.xyz; let nl = dot(N, S); let tl = dot(H, S); let sl = sqrt(max(1. - tl * tl, 0.)); let co = pow(vec3f(max(oc, .02)), 1.7 - .7 * sqrt(c)); let mu = pow(sat(dot(-V0, S) * .5 + .5), 4.); let e = 1. - sat(dot(N0, V0));
  let k = sat((nl + .40) / 1.40); let di = mix(k * (1.35 - .35 * k), sl * (.4 + .6 * k), .15 + .5 * pelo) * .64; let am = cieloMate(normalize(N * 1.3 + N0 * .2));
  return c * (ESOL * sh * di * mix(co, vec3f(1.), .15) + am * co) + sqrt(c) * c * co * (am + ESOL * sh * .25) * (.08 + .5 * e * e) + c * ESOL * sh * (pelo + .6 * e * e) * mu * .9;
}
`;
// el ovillo por fuera, en una foto (ovillo.webp): capa 0, normal y cielo; capa 1, surco entre cabos, altura y tanda. Con la altura, unos hilos dan sombra a otros
export const FOTO_OVILLO = /* wgsl */`
fn uvOvillo(d: vec3f) -> vec2f { return vec2f(fract(atan2(d.z, d.x) / (2. * PI) + 1.), acos(clamp(d.y, -1., 1.)) / PI); }
fn solOvillo(p: vec3f, L: vec3f, g: f32) -> f32 { var s = 1.; var t = .012 + .010 * g; for (var i = 0; i < 6; i++) { let q = p + L * t; let r = length(q); if (r > .55) { break; } let h = (.7 + .4 * textureSampleLevel(tOvi, sRep, uvOvillo(q / r), 1, 0.).g) * .5; s = min(s, 1. - sat((h - r) / (.10 * t + .003))); t *= 1.55; } return s; }
`;

export const HEBRAS = /* wgsl */`
struct Pu { x: f32, y: f32, z: f32, n: u32, s: f32, c: u32, a0: u32, a1: u32 };      // PUNTO de tools/madeja.py
struct Hu { cosa: u32, de: u32, pelos: u32, bola: u32, r: f32, viento: f32, u: vec2f };      // a quién se le pintan los hilos, dónde empieza su lista de trozos a la vista, cuántos pelos lleva cada uno y su grueso
@group(1) @binding(0) var<storage, read> P: array<Pu>; @group(1) @binding(1) var<storage, read> Vi: array<u32>; @group(1) @binding(2) var<storage, read> C: array<Co>; @group(1) @binding(3) var<storage, read> Hs: array<Hu>; @group(1) @binding(4) var tOvi: texture_2d_array<f32>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) t: vec3f, @location(4) l: vec3f, @location(5) u: vec4f, @location(6) @interpolate(flat) i: vec3u, @location(7) f: vec2f, @location(8) c: vec3f, @location(9) @interpolate(flat) S: vec3f };
fn si(k: u32) -> vec3f { return vec3f(P[k].x, P[k].y, P[k].z); }
struct Cu { p: vec3f, t: vec3f, n: vec3f, s: f32, r: f32 };
fn curva(i: u32, f: f32, R: f32) -> Cu { let a = si(i - 1u); let b = si(i); let d = si(i + 1u); let e = si(i + 2u); let k1 = d - a; let k2 = 2. * a - 5. * b + 4. * d - e; let k3 = 3. * b - a - 3. * d + e; let nb = unpack4x8snorm(P[i].n); let nd = unpack4x8snorm(P[i + 1u].n);
  let t = normalize(k1 + 2. * k2 * f + 3. * k3 * f * f); let n = mix(nb.xyz, nd.xyz, f); return Cu(.5 * (2. * b + k1 * f + k2 * f * f + k3 * f * f * f), t, normalize(n - t * dot(n, t)), mix(P[i].s, P[i + 1u].s, f), nb.w * R); }
fn cielo8(i: u32, an: f32) -> f32 { let x = fract(an / (2. * PI) + 1.) * 8.; let a = u32(x) & 7u; let b = (a + 1u) & 7u; let w = array<u32, 2>(P[i].a0, P[i].a1); return mix(f32((w[a >> 2u] >> ((a & 3u) * 8u)) & 255u), f32((w[b >> 2u] >> ((b & 3u) * 8u)) & 255u), fract(x)) / 255.; }
fn tinte(i: u32, c: vec3f) -> vec3f { let k = unpack4x8unorm(P[i].c); return pow(k.rgb, vec3f(2.2)) * select(vec3f(1.), c, k.a > .5); }
struct Li { p: vec3f, q: vec3f };
fn lleva(x: Co, h: Hu, i: u32, l: vec3f) -> Li { let base = vec3f(x.a[0].w, x.a[1].w, x.a[2].w); let fl = f32((P[i].c >> 24u) & 127u) / 127. * h.viento * talla(x); return Li(apl(x.a, vec4f(l, 1.)) + viento(base, M.t.x, x.c.w) * fl, apl(x.b, vec4f(l, 1.)) + viento(base, M.t.x - M.t.z, x.c.w) * fl); }
// de espaldas y sin asomar por el borde, o tan lejos que no se distingue: no se pinta
fn sobra(x: Co, i: u32, r: f32, tope: f32) -> bool { let p = apl(x.a, vec4f(si(i), 1.)); let n = normalize(apl(x.a, vec4f(unpack4x8snorm(P[i].n).xyz, 0.))); return cerca(p, r, tope) <= 0. || dot(n, normalize(M.cam.xyz - p)) < -.42; }

// muy cerca: cada cabo, un tubo que da vueltas a los otros dos. Vértice: cabo, corte y cara. Instancia: hueco << 16 | trozo
@vertex fn vsCabo(@builtin(vertex_index) k0: u32, @builtin(instance_index) j: u32) -> V {
  let h = Hs[j >> 16u]; let x = C[h.cosa]; let i = Vi[h.de + (j & 65535u)]; var v: V; let r = h.r * talla(x); let tope = select(HILO_PUNTO, HILO_CABO, h.bola == 1u); if (sobra(x, i, r, tope)) { return v; }
  let me = k0 >= 100u; let k = k0 % 100u; let la = select(5u, 4u, me); let co = select(4u, 3u, me);      // de cada cabo, solo lo que asoma: el resto queda dentro de los otros dos
  let ca = k / (la * co); let fi = (k / la) % co; let u = f32(fi) / f32(co - 1u); let c = curva(i, u, h.r); let ph = (f32(k % la) / f32(la - 1u) * 2. - 1.) * 1.92; let a = f32(ca) * 2. * PI / 3. + c.s * TORCIDO; let bi = cross(c.t, c.n); let d = c.n * cos(a) + bi * sin(a); let e = cross(c.t, d); let T = normalize(c.t + e * RC * TORCIDO); let e2 = normalize(e - T * dot(e, T));
  let g = 1. + .06 * sin(c.s * .83 + f32(ca) * 2.1) + .05 * sin(c.s * 2.2 + f32(ca) * 4.); let n = d * cos(ph) + e2 * sin(ph); let w = d * (RC + RP * g * cos(ph)) + e2 * RP * g * sin(ph); var l = c.p + w * c.r; let m = cerca(apl(x.a, vec4f(l, 1.)), r, tope); if (h.bola == 0u) { l = c.p + (w * sqrt(m) - c.n * (1. - m)) * c.r; } let z = lleva(x, h, i, l); v.p = z.p; v.q = z.q; v.n = apl(x.a, vec4f(n, 0.)); v.t = apl(x.a, vec4f(T, 0.)); v.l = l; v.c = tinte(i, x.c.rgb);
  v.u = vec4f(ph, c.s, cielo8(select(i, i + 1u, u > .6), atan2(dot(w, bi), dot(w, c.n))), sat((length(w) - .60) / .42)); v.i = vec3u(ca, 0u, h.bola); v.f = vec2f(select(1.01, m, h.bola == 1u), c.r); v.S = select(normalize(apl(x.a, vec4f(c.n, 0.))), solDe(x), h.bola == 1u); v.s = M.vp * vec4f(v.p, 1.); return v;
}
// a unos metros, solo en los ovillos: el hilo entero es un tubo, y los cabos van en el relieve
@vertex fn vsTubo(@builtin(vertex_index) k: u32, @builtin(instance_index) j: u32) -> V {
  let h = Hs[j >> 16u]; let x = C[h.cosa]; let i = Vi[h.de + (j & 65535u)]; var v: V; let r = h.r * talla(x); if (sobra(x, i, r, HILO_TUBO)) { return v; }
  let fi = k / 6u; let c = curva(i, f32(fi), h.r); let an = (f32(k % 6u) / 5. * 2. - 1.) * 2.05; let n = c.n * cos(an) + cross(c.t, c.n) * sin(an); let l = c.p + n * c.r * .98; let z = lleva(x, h, i, l); v.p = z.p; v.q = z.q; v.n = apl(x.a, vec4f(n, 0.)); v.t = apl(x.a, vec4f(c.t, 0.)); v.l = l; v.c = tinte(i, x.c.rgb);
  let m = cerca(z.p, r, HILO_CABO); v.u = vec4f(an, c.s, cielo8(i + fi, an), 1.); v.i = vec3u(0u, 1u, h.bola); v.f = vec2f(select(cerca(z.p, r, HILO_TUBO), -m, m > 0.), c.r); v.S = solDe(x); v.s = M.vp * vec4f(v.p, 1.); return v;
}
// En un ovillo, cada nivel se queda con los puntos que deja el otro; en lo demás, los hilos engordan y asoman de la malla. Así el cambio no se ve
fn deja(f: f32, g: f32) -> bool { if (f > 0.) { return (g < f); } return (g >= -f); }
@fragment fn fs(v: V) -> Sale {
  let g = grano(v.s.xy); let an = max(fwidth(v.u.y) * .8, length(fwidth(v.l)) / v.f.y); if (!deja(v.f.x, g)) { discard; } let V0 = normalize(M.cam.xyz - v.p); var N = normalize(v.n); var T = normalize(v.t); let N1 = N; var ph = v.u.x; var ca = f32(v.i.x); var su = v.u.w; let k = 1. - smoothstep(.05, .22, an);
  if (v.i.y == 1u) { let q = cabos(v.u.x, v.u.y); ph = q.z; ca = q.w; let et = cross(T, N); let Nn = N * cos(q.y) + et * sin(q.y); T = normalize(T + et * RC * TORCIDO); N = normalize(Nn - T * dot(Nn, T)); su = sat((q.x - .60) / .42); }
  let f = fibras(ph, v.u.y, ca * .31 + .07, k); let lado = cross(T, N); let N0 = N; N = normalize(N + lado * f.n * 1.05); if (dot(N, V0) < 0.) { N = normalize(N - V0 * dot(N, V0) * 1.05); }
  let bola = v.i.z == 1u; let sh = solC2(v.p, select(v.S, N1, bola), g) * smoothstep(.0, .30, v.u.z) * solOvillo(select(vec3f(9.), v.l, bola), v.S, g); let oc = min(v.u.z * (.40 + .60 * su) * f.hueco * select(1.4, 1., bola), 1.);
  return cierra(luzHebra(N, N0, V0, normalize(T - lado * .55), v.c * f.tono * (.94 + .12 * azar1(ca + 3.)) * (1. + .05 * sin(v.u.y * .11)), oc, sh, 0.), v.p, v.q, v.s, 1.);
}
// Pelusa: fibras sueltas que salen del hilo. Unas vuelven a entrar (rizos) y otras acaban en el aire. Cinta de cara a la cámara, nunca más fina que un punto: lo que falta de ancho se quita de opacidad
struct W { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) t: vec3f, @location(4) c: vec3f, @location(5) a: vec3f };
@vertex fn vsPelo(@builtin(vertex_index) k0: u32, @builtin(instance_index) j: u32) -> W {
  let h = Hs[j >> 16u]; let x = C[h.cosa]; let i = Vi[h.de + (j & 65535u) / h.pelos]; let y = i * 8u + (j & 65535u) % h.pelos; let k = k0 % 100u; let a = azar(y * 3u + 1u); let b = azar(y * 3u + 2u); let e = azar(y * 3u + 3u); var w: W; let es = talla(x); let tope = select(HILO_PUNTO, HILO_CABO, h.bola == 1u); if (sobra(x, i, h.r * es, tope)) { return w; }
  let c = curva(i, a.y, h.r); let RH = c.r; let an = (a.z * 2. - 1.) * 2.1; let bi = cross(c.t, c.n); let n = c.n * cos(an) + bi * sin(an); let et = cross(c.t, n); let ci = cielo8(i, an); if (ci < .06) { return w; }
  let rizo = b.x < .42; let L = RH * select(mix(1.2, 3.4, b.y * b.y) + step(.97, b.w) * 2.4, mix(1.4, 3.2, b.y), rizo); let di = normalize(c.t * sign(a.w - .5) + et * (b.z * 2. - 1.) * .75 - et * .25 * sign(a.w - .5)); let al = L * select(mix(.04, .60, e.x * e.x * e.x), mix(.05, .22, e.x * e.x), rizo); let u = f32(k >> 1u) / select(9., 4., k0 >= 100u); let la = f32(k & 1u) * 2. - 1.; let on = cross(di, n);
  let U = array<f32, 2>(u, u + .02); var z2: array<vec3f, 2>; for (var q = 0; q < 2; q++) { let z = U[q]; let sube = select(pow(z, 1.5) * (1. - .25 * z), 4. * z * (1. - z), rizo); z2[q] = c.p + n * (RH * .93 + al * sube) + di * L * z + on * L * (.10 * sin(z * (2.5 + 2.5 * e.y) + e.z * 6.) - .10 * sin(e.z * 6.)); }
  let o = lleva(x, h, i, z2[0]); let p = o.p; let t = normalize(apl(x.a, vec4f(z2[1] - z2[0], 0.))); let z = max(dot(p - M.cam.xyz, M.f.xyz), .05); let punto = 2. * z * M.u.w * M.tam.w; let fino = RH * es * .013 * (1. - .6 * u * select(1., 0., rizo)) * (.7 + .6 * e.w); let g = max(fino, punto * .62);
  let V0 = normalize(M.cam.xyz - p); let s = normalize(cross(t, V0)); w.p = p + s * g * la; w.q = o.q + s * g * la; w.n = normalize(apl(x.a, vec4f(n, 0.))); w.t = t; w.c = tinte(i, x.c.rgb) * (.80 + .35 * e.w); w.a = vec3f(sat(fino / g) * smoothstep(1., .75, u + select(0., -.3, rizo)) * cerca(p, h.r * es, tope), sat(ci * 1.6), la); w.s = M.vp * vec4f(w.p, 1.); return w;
}
@fragment fn fsPelo(v: W) -> Sale {
  let g = grano(v.s.xy); if (fract(g * 7.31 + v.a.z * .01) > v.a.x * 1.15) { discard; } let V0 = normalize(M.cam.xyz - v.p); let N = normalize(v.n + cross(normalize(v.t), V0) * v.a.z * .4); return cierra(luzHebra(N, N, V0, normalize(v.t), v.c, max(v.a.y, .7), mix(solC2(v.p, N, g), 1., .25), .3), v.p, v.q, v.s, 1.);
}`;
