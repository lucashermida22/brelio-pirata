// Sombreadores de Brinco: la lana por capas, lo demás (tejido, cuero, piel, ojos) y los tubos (muelles de los cuernos y hebras de la cola).
const HUESO = /* wgsl */`
@group(1) @binding(0) var<storage, read> Hu: array<vec4f>;      // 3 filas por hueso: las de ahora y detrás las de antes
@group(1) @binding(1) var<uniform> Br: array<vec4f, 8>;         // 0 viento y capas; 1 ojos de Brinco; 2 ojos de Ana; 3 huesos, cubos, mareo, segundo; 4 a 7 luz que pide la zona
@group(1) @binding(2) var tLan: texture_2d_array<f32>; @group(1) @binding(3) var tTel: texture_2d_array<f32>; @group(1) @binding(4) var tMan: texture_2d<f32>; @group(1) @binding(5) var<storage, read> Hi: array<vec4f>;
struct E { @location(0) p: vec3f, @location(1) q: vec4f, @location(2) n: vec4f, @location(3) t: vec4f, @location(4) c: vec4f, @location(5) m: vec4u, @location(6) b: vec4u, @location(7) w: vec4f };
struct P3 { a: vec4f, b: vec4f, c: vec4f };
fn junta(e: E, de: u32) -> P3 { var r = P3(vec4f(0.), vec4f(0.), vec4f(0.)); for (var i = 0; i < 4; i++) { let k = de + e.b[i] * 3u; let w = e.w[i]; r.a += Hu[k] * w; r.b += Hu[k + 1u] * w; r.c += Hu[k + 2u] * w; } return r; }
fn va(m: P3, p: vec4f) -> vec3f { return vec3f(dot(m.a, p), dot(m.b, p), dot(m.c, p)); }
fn gris(c: vec3f) -> vec3f { return pow(c, vec3f(2.2)); }
fn cubierto(o: f32) -> bool { return o * 254. / 255. < Br[3].y; }
// luz de Brinco: sol con su sombra propia y la de la zona
fn sol0(p: vec3f, n: vec3f, g: f32) -> f32 { let q = p + n * .05 + M.sol.xyz * .06; return solMontana1(p + n * .1) * solDragon(q, .0016 + .0012 * g, g, .0025); }
const CAPA = 1.;
`;
const TOQUE = /* wgsl */`
fn acaba(L0: vec3f, c: vec3f, so: f32, oc: f32, N: vec3f, V: vec3f, p: vec3f, q: vec3f, s: vec4f) -> Sale {
  var L = L0; let e = estiloDe(CAPA, p, s.xy * M.tam.zw).e; if (e != 0 && e != 5) { L = mix(L, cel(c, so, pow(1. - sat(dot(N, V)), 3.), oc, 0.), .9); }
  let z = dot(p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(L, s.xy * M.tam.zw, z), 1.), vec4f(vel(p, q), CAPA, 1.));
}
`;

export const LANA = HUESO + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) t: vec3f, @location(4) r: vec3f, @location(5) rn: vec3f, @location(6) c: vec4f, @location(7) h: vec3f, @location(8) @interpolate(flat) o: f32 };
const LARGO = .1;
@vertex fn vs(e: E, @builtin(instance_index) i: u32) -> V {
  let nc = Br[0].w; let h = (nc - f32(i)) / nc; let l = max(e.n.w, 0.) * LARGO; var v: V;      // de fuera adentro: lo de encima tapa lo de debajo y no se pinta dos veces
  let m = junta(e, 0u); let a = junta(e, u32(Br[3].x) * 3u); let n = normalize(va(m, vec4f(e.n.xyz, 0.))); let t = normalize(va(m, vec4f(e.t.xyz, 0.)) + vec3f(1e-5));
  // el pelo se tumba hacia donde está peinado, cae un poco y lo empuja el aire
  let on = sin(Br[3].w * 7. + e.p.z * 5. + e.p.y * 4.) * .16; let tum = t * .32 + vec3f(0., -.10, 0.) + Br[0].xyz * (.75 + on) ; let d = (n * h + (tum - n * dot(tum, n) * .6) * h * h) * l;
  v.p = va(m, vec4f(e.p, 1.)) + d; v.q = va(a, vec4f(e.p, 1.)) + d; v.n = n; v.t = t; v.r = e.p; v.rn = e.n.xyz; v.c = vec4f(gris(e.c.rgb), e.c.a); v.h = vec3f(h, l, select(0., 1., e.m.x == 7u)); v.o = f32(e.m.y) / 255.;
  // la profundidad, casi la de una superficie lisa a media lana: si no, el pase de contacto ve un pozo entre hilo e hilo y lo llena de motas negras
  v.s = M.vp * vec4f(v.p, 1.); let liso = M.vp * vec4f(v.p - d + n * l * (.40 + .12 * h), 1.); v.s.z = liso.z / liso.w * v.s.w; return v;
}
@vertex fn vsSol(e: E) -> @builtin(position) vec4f { if (cubierto(f32(e.m.y) / 255.)) { return vec4f(2., 2., 2., 1.); } let m = junta(e, 0u); return M.draVP * vec4f(va(m, vec4f(e.p, 1.)) + normalize(va(m, vec4f(e.n.xyz, 0.))) * max(e.n.w, 0.) * LARGO * .35, 1.); }
@fragment fn fs(v: V) -> Sale {
  if (cubierto(v.o) || (v.h.y < .004 && v.h.x > 0.)) { discard; }
  let h = v.h.x; let g = grano(v.s.xy); let dx = dpdx(v.r); let dy = dpdy(v.r); let N = normalize(v.n);
  // qué cara de la caja le toca: con la frontera rota por el ruido, no se ve la costura
  let ru = textureSampleLevel(tRui, sRep, v.r * 2.2, 0.).zwz - .5; let an = abs(v.rn) + ru * .35; var B = vec3f(1., 0., 0.); var T = vec3f(0., -.75, -.66);
  if (an.x > an.y && an.x > an.z) { B = vec3f(0., -.66, .75); T = vec3f(0., -.75, -.66); } else if (an.y > an.z) { T = vec3f(0., 0., -1.); } else { T = vec3f(0., -1., 0.); }
  let corto = v.h.y < .032; let es = select(1. / .24, 1. / .115, corto); let ee = vec2f(es, es) * mix(vec2f(1.), vec2f(.95, .26), v.h.z); let uv = vec2f(dot(v.r, B), dot(v.r, T)) * ee; let gx = vec2f(dot(dx, B), dot(dx, T)) * ee * M.jit.w; let gy = vec2f(dot(dy, B), dot(dy, T)) * ee * M.jit.w;      // el pelo de Ana es la misma lana estirada: los rizos se hacen ondas
  let x = clamp(h * 15.2 + g * .9 - .1, 0., 15.); let k = textureSampleGrad(tLan, sRep, uv, u32(x), gx, gy);
  let ancho = max(length(gx), length(gy)) * 384.;      // puntos de foto por punto de pantalla: de lejos el hilo no cabe y se engorda
  let al = sat(k.a * mix(1.5, 2.2, sat(ancho * .4)) * (1.25 - .35 * h)); if (h > 0. && al < .12 + .75 * fract(g * 7.13 + h * 5.7)) { discard; }
  let V0 = normalize(M.cam.xyz - v.p); let S = M.sol.xyz; let bt = normalize(cross(N, v.t)); let tx = (k.rg * 2. - 1.) * mix(vec2f(1.), vec2f(.35, 1.), v.h.z); let H = normalize(bt * tx.x + v.t * tx.y + N * (sqrt(max(1. - dot(tx, tx), .0)) + .12));
  // color: más oscuro en la raíz, la punta comida por el sol, y cada mechón el suyo. En la lana clara la luz rebota de hilo en hilo y el fondo no se ve negro
  let claro = dot(v.c.rgb, vec3f(.3, .6, .1)); let hondo = mix(mix(.34, .66, sat(claro * 1.4)), 1., smoothstep(0., .72, h)); let tono = .70 + .60 * k.b; let c = pow(v.c.rgb, vec3f(1.12 - .18 * h)) * tono * mix(1., 1.16, h * h); let oc = v.c.a * hondo;
  let nl = dot(N, S); let sh = sol0(v.p, N, g); let tl = dot(H, S); let sl = sqrt(max(1. - tl * tl, 0.)); let vl = dot(H, V0); let sv = sqrt(max(1. - vl * vl, 0.));
  // cuánta lana atraviesa el sol hasta aquí
  let den = select(1., .55, corto); let cam = (1.02 - h) / (max(nl, 0.) + .28) * 1.7 * den; let llega = exp(-cam); let envu = sat((nl + .38) / 1.38);
  var L = c * ESOL * sh * envu * (.42 + .58 * sl) * mix(llega, 1., .30 + .28 * sat(claro * 1.4)) * 1.25;
  // la luz que entra por un lado y sale por el otro: el borde encendido a contraluz, del color de la lana
  let mu = dot(-V0, S); let canto = 1. - abs(dot(N, V0)); let tr = pow(sat(mu * .5 + .5), 5.) * (.35 + 1.9 * canto * canto) * exp(-(1. - h) * 2.4); L += pow(c, vec3f(.72)) * ESOL * mix(sh, 1., .25 * sat(-nl)) * tr * .62;
  // brillo de la fibra: uno blanco corrido hacia la punta y otro con su color
  let ch = tl * vl; let r1 = sl * sv - (ch + .10); let r2 = sl * sv - (ch - .16); L += ESOL * sh * sat(nl + .3) * h * (pow(sat(r1), 26.) * vec3f(.045) + pow(sat(r2), 9.) * c * .22);
  // alrededor
  let Na = normalize(N + H * .35); L += c * ambienteB(v.p, Na) * oc * (1. + .5 * canto * h); 
  return acaba(L, c, sh * envu, oc, N, V0, v.p, v.q, v.s);
}`;

export const RESTO = HUESO + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) o: vec3f, @location(4) c: vec4f, @location(5) @interpolate(flat) m: vec3f, @location(6) rn: vec3f };
@vertex fn vs(e: E) -> V { let m = junta(e, 0u); let a = junta(e, u32(Br[3].x) * 3u); var v: V; v.p = va(m, vec4f(e.p, 1.)); v.q = va(a, vec4f(e.p, 1.)); v.n = va(m, vec4f(e.n.xyz, 0.)); v.o = e.q.xyz * 2.; v.rn = e.n.xyz; v.c = vec4f(gris(e.c.rgb), e.c.a); v.m = vec3f(f32(e.m.x), f32(e.m.y) / 255., f32(e.m.z)); v.s = M.vp * vec4f(v.p, 1.); return v; }
@vertex fn vsSol(e: E) -> @builtin(position) vec4f { if (cubierto(f32(e.m.y) / 255.)) { return vec4f(2., 2., 2., 1.); } return M.draVP * vec4f(va(junta(e, 0u), vec4f(e.p, 1.)), 1.); }
// las galletas sueltas: cada una con sus 3 filas de ahora y las de antes, detrás de los nudos en Hi
fn suelta(i: u32, de: u32) -> P3 { let k = u32(GALLETAS) + i * 6u + de; return P3(Hi[k], Hi[k + 1u], Hi[k + 2u]); }
@vertex fn vsGa(e: E, @builtin(instance_index) i: u32) -> V { let m = suelta(i, 0u); let a = suelta(i, 3u); var v: V; v.p = va(m, vec4f(e.p, 1.)); v.q = va(a, vec4f(e.p, 1.)); v.n = va(m, vec4f(e.n.xyz, 0.)); v.o = e.q.xyz * 2.; v.rn = e.n.xyz; v.c = vec4f(gris(e.c.rgb), 1.); v.m = vec3f(f32(e.m.x), 1., 0.); v.s = M.vp * vec4f(v.p, 1.); return v; }
@vertex fn vsGaSol(e: E, @builtin(instance_index) i: u32) -> @builtin(position) vec4f { return M.draVP * vec4f(va(suelta(i, 0u), vec4f(e.p, 1.)), 1.); }
fn iris(o: vec3f, m: vec4f, quien: f32) -> vec4f {      // color, y 1 donde brilla menos
  let d = normalize(o); let ex = clamp(m.xy, vec2f(-.5), vec2f(.5)); let ana = quien > 1.5; let g = select(1., -1., (i32(quien + .5) & 1) == 1); let ce = normalize(vec3f(ex.x + g * select(.55, .10, ana), ex.y + .02, 1.)); let r = acos(clamp(dot(d, ce), -1., 1.)); let u = normalize(cross(vec3f(0., 1., 0.), ce)); let w = cross(ce, u); let a = atan2(dot(d, w), dot(d, u));
  if (m.w > .02) { let e = fract((a / 6.2832) + r * 2.1 - Br[3].w * 1.6 * select(1., -1., o.x > 0.)); let f = smoothstep(.0, .12, e) * smoothstep(.55, .43, e); return vec4f(mix(vec3f(.85, .82, .76), vec3f(.03, .015, .012), f * m.w * smoothstep(1.35, 1.2, r)), 0.); }
  let R = select(1.16, .98, ana); let pu = select(.62, .50, ana) * m.z; let fib = textureSampleLevel(tRui, sRep, vec3f(a * 1.9, r * .5, quien * .3), 0.).z; let t = sat((r - pu) / (R - pu));
  var c = mix(vec3f(.30, .115, .035), vec3f(.075, .026, .011), smoothstep(.35, 1., t)) * (.55 + .95 * fib); c = mix(c, vec3f(.52, .23, .07), smoothstep(.6, -.4, dot(d, w) * 2.4) * .55 * (1. - t * .5));
  c = mix(vec3f(.004), c, smoothstep(pu - .035, pu + .035, r)); c = mix(c, vec3f(.02, .01, .008), smoothstep(R - .10, R - .01, r) * .85); let bl = vec3f(.74, .69, .64) * (1. - .35 * smoothstep(1.0, 1.7, r)); return vec4f(mix(c, bl, smoothstep(R - .03, R + .035, r)), 1.);
}
@fragment fn fs(v: V, @builtin(front_facing) cara: bool) -> Sale {
  if (cubierto(v.m.y)) { discard; }
  let mat = i32(v.m.x + .5); let g = grano(v.s.xy); var N0 = normalize(v.n); let V0 = normalize(M.cam.xyz - v.p); if (dot(N0, V0) < -.25) { N0 = -N0; } var N = N0; var c = v.c.rgb; var rug = .75; var f0 = .04; var met = 0.; var oc = v.c.a; var piel = 0.; var pelusa = 0.; var bri = 1.;
  let dx = dpdx(v.o); let dy = dpdy(v.o); let px = dpdx(v.p); let py = dpdy(v.p);
  // foto del tejido: por el eje propio (mangas, perneras) o por la cara que toque
  var uv = vec2f(0.); var ux = vec2f(0.); var uy = vec2f(0.); var cual = -1; var es = 1.; var fu = 1.;
  if (mat == 3) { cual = 0; es = 1. / .10; pelusa = .5; rug = .95; } else if (mat == 4) { cual = 1; es = 1. / .16; rug = .9; fu = .8; } else if (mat == 2) { cual = 2; es = 1. / .13; rug = .52; fu = .55; } else if (mat == 1) { cual = 3; es = 1. / .10; rug = .95; pelusa = .5; } else if (mat == 5) { cual = 4; es = 1. / .10; rug = .5; piel = 1.; fu = .22; } else if (mat == 7) { cual = 5; es = 1. / .10; rug = .42; fu = .9; } else if (mat == 11) { cual = 4; es = 1. / .05; rug = .9; fu = 2.; }
  if (mat == 10) { uv = v.o.xy; uv = (uv / .60 + .5); }
  else if (mat == 3 || mat == 7) { let r2 = max(dot(v.o.xy, v.o.xy), 1e-6); let R = select(.05, .09, r2 > .0045); let gi = vec2f(-v.o.y, v.o.x) / r2; uv = vec2f(atan2(v.o.y, v.o.x) * R, v.o.z) * es; if (mat == 7) { uv = vec2f(atan2(v.o.x - .02, v.o.z + .11) * .16, v.o.y * .5) * es; ux = vec2f(dx.x - dx.z, dx.y * .5) * es; uy = vec2f(dy.x - dy.z, dy.y * .5) * es; } else { ux = vec2f(dot(gi, dx.xy) * R, dx.z) * es; uy = vec2f(dot(gi, dy.xy) * R, dy.z) * es; } }
  else { let a = abs(v.rn); if (a.x > a.y && a.x > a.z) { uv = v.o.zy; ux = dx.zy; uy = dy.zy; } else if (a.y > a.z) { uv = v.o.xz; ux = dx.xz; uy = dy.xz; } else { uv = v.o.xy; ux = dx.xy; uy = dy.xy; } uv *= es; ux *= es; uy *= es; }
  var te = vec4f(.5, .5, 1., .5);
  if (mat == 10) {      // la manta: un color por punto de media
    let pt = vec2f(112., 72.); let q = vec2f(v.o.x / 1.344 + .5, v.o.y / .72 + .5) * pt; let qx = vec2f(dx.x / 1.344, dx.y / .72) * pt; let qy = vec2f(dy.x / 1.344, dy.y / .72) * pt; let l = max(length(qx), length(qy)); uv = q / 8.; ux = qx / 8.; uy = qy / 8.; cual = 0; pelusa = .45; rug = .95;
    let ce = (floor(q) + .5) / pt; c = mix(textureSampleLevel(tMan, sFij, ce, 0.).rgb, textureSampleGrad(tMan, sFij, q / pt, qx / pt, qy / pt).rgb, smoothstep(.5, 1.4, l)); fu = 1.3;
  }
  if (cual >= 0) {
    te = textureSampleGrad(tTel, sRep, uv, u32(cual), ux * M.jit.w, uy * M.jit.w); let t2 = (te.xy * 2. - 1.) * fu;
    // ejes de la foto sobre la superficie, sacados de cómo cambia en la pantalla
    let c1 = cross(py, N0); let c2 = cross(N0, px); let T = c1 * ux.x + c2 * uy.x; let B = c1 * ux.y + c2 * uy.y; let im = inverseSqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); N = normalize(N0 + (T * im * t2.x + B * im * t2.y)); if (dot(N, V0) < 0.) { N = normalize(N - V0 * dot(N, V0) * 1.05); }
    c *= .45 + 1.1 * te.a; oc *= mix(1., .35 + .65 * te.b, select(.5, 1., cual == 0));
  }
  if (mat == 6) { met = 1.; rug = .28 + .15 * textureSampleLevel(tRui, sRep, v.o * 9., 0.).z; } else if (mat == 8) { rug = .2; f0 = .05; }
  if (mat == 9) { let i = iris(v.o, select(Br[1], Br[2], v.m.z > 1.5), v.m.z); c = i.rgb; rug = .05; f0 = .04; oc = mix(oc, 1., .3); }
  let S = M.sol.xyz; let so = sol0(v.p, N0, g); let nl = dot(N, S); let F0 = mix(vec3f(f0), c, met); let dif = c * (1. - met);
  // piel: el rojo pasa más allá de donde acaba la luz
  let env = mix(vec3f(0.), vec3f(.15, .06, .035), piel); let w = max((vec3f(nl) + env) / (1. + env), vec3f(0.)); var L = dif * ESOL * so * mix(w, vec3f(sat((nl + .3) / 1.3)), pelusa * .6);
  L += brillo(N, V0, S, max(rug, .07), F0) * ESOL * so * select(1., .35, pelusa > 0.);
  if (mat == 7) { let H = normalize(cross(N, cross(vec3f(0., 1., 0.), N)) + vec3f(1e-4)); let tl = dot(H, S) + (te.a - .5) * .5; let vl = dot(H, V0); let sp = sqrt(max(1. - tl * tl, 0.)) * sqrt(max(1. - vl * vl, 0.)) - tl * vl; L += ESOL * so * sat(nl + .3) * (pow(sat(sp), 60.) * .05 + pow(sat(sp - .05), 14.) * c * .7); }
  let canto = pow(1. - sat(dot(N, V0)), 3.); let mu = pow(sat(dot(-V0, S) * .5 + .5), 4.);
  L += dif * ambienteB(v.p, N) * oc * (1. + piel * vec3f(.18, .06, .02)); L += entorno(F0, rug, sat(dot(N, V0))) * cielo(reflect(-V0, N), 1. + rug * 6.) * factorInd() * oc * select(.8, .25, pelusa > 0.);
  L += pelusa * canto * sqrt(c) * (ambienteB(v.p, N) * .7 + ESOL * mix(so, 1., .3) * mu * .8) * v.c.a;      // pelusa: el borde se aclara y se enciende a contraluz
  L += piel * canto * vec3f(.8, .4, .26) * ESOL * mu * .10 * so;
  if (mat == 9) { let u = normalize(cross(vec3f(0., 1., 0.), V0)); let R = reflect(-V0, N); let q = normalize(V0 + vec3f(0., .75, 0.) - u * .5); L += (smoothstep(.955, .985, dot(R, q)) * .75 + smoothstep(.985, .996, dot(R, normalize(V0 - vec3f(0., .7, 0.) + u * .45))) * .2) * ambienteB(v.p, vec3f(0., 1., 0.)) * 2.2; }      // la ventana de luz en el ojo: sin ella parece de cristal muerto
  return acaba(L, c, so * sat(nl), oc, N, V0, v.p, v.q, v.s);
}`;

// Tubos: cada uno da vueltas alrededor de una curva. Cuerno: alambre de latón sobre un alma oscura. Hebra: tres cabos torcidos.
export const TUBOS = HUESO + /* wgsl */`
struct T { cur: f32, gira: f32, vueltas: f32, fase: f32, gordo: f32, tipo: f32, lados: f32, trozos: f32, c: vec4f };
@group(1) @binding(6) var<storage, read> Tu: array<T>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) t: vec3f, @location(4) @interpolate(flat) c: vec4f, @location(5) u: vec3f };
const NC = NUDOS;
struct K { p: vec3f, r: f32, x: vec3f, u: f32 };
fn nudo(c: f32, u: f32, de: u32) -> K { let x = clamp(u, 0., 1.) * f32(NC - 1); let i = min(i32(x), NC - 2); let f = x - f32(i); let o = de + u32(c) * u32(NC) * 2u; let i0 = u32(max(i - 1, 0)); let i3 = u32(min(i + 2, NC - 1)); let a = Hi[o + i0 * 2u]; let b = Hi[o + u32(i) * 2u]; let d = Hi[o + u32(i) * 2u + 2u]; let e = Hi[o + i3 * 2u];
  let p = .5 * (2. * b + (d - a) * f + (2. * a - 5. * b + 4. * d - e) * f * f + (3. * b - a - 3. * d + e) * f * f * f); return K(p.xyz, max(mix(b.w, d.w, f), 0.), mix(Hi[o + u32(i) * 2u + 1u].xyz, Hi[o + u32(i) * 2u + 3u].xyz, f), mix(Hi[o + u32(i) * 2u + 1u].w, Hi[o + u32(i) * 2u + 3u].w, f)); }
struct Ho { p: vec3f, rad: vec3f, r: f32, x: f32 };
fn hilo(t: T, u: f32, de: u32) -> Ho { let k = nudo(t.cur, u, de); let T0 = normalize(nudo(t.cur, u + .012, de).p - nudo(t.cur, u - .012, de).p + vec3f(1e-6)); let X = normalize(k.x / max(length(k.x), 1e-6) - T0 * dot(k.x, T0) + vec3f(1e-6)); let Y = cross(T0, X); let a = (k.u * t.vueltas + t.fase) * 2. * PI; let rad = X * cos(a) + Y * sin(a); return Ho(k.p + rad * k.r * t.gira, rad, k.r, length(k.x)); }
fn cara(i: u32, j: u32) -> V {
  let t = Tu[j]; let nl = u32(t.lados); let nt = u32(t.trozos); let q = i / 6u; let e = i % 6u; let a = q % nl; let s = q / nl; var v: V; if (s >= nt) { v.s = vec4f(2., 2., 2., 1.); return v; }
  let da = select(0u, 1u, e == 1u || e == 2u || e == 4u); let ds = select(0u, 1u, e == 2u || e == 4u || e == 5u); let u = f32(s + ds) / f32(nt); let an = f32((a + da) % nl) / f32(nl) * 2. * PI;
  let NP = u32(NC * CUANTAS * 2); let h = hilo(t, u, 0u); let T0 = normalize(hilo(t, u + .0012, 0u).p - hilo(t, u - .0012, 0u).p + vec3f(1e-6)); let X = normalize(h.rad - T0 * dot(h.rad, T0)); let Y = cross(T0, X); let n = X * cos(an) + Y * sin(an);
  var gr = h.r * t.gordo; if (t.tipo > 1.5) { gr *= mix(1., 1.35, smoothstep(.82, 1., u)); } if (t.tipo < .5) { gr = h.x * t.gordo *  smoothstep(-.001, .012, u) * smoothstep(1.001, .985, u); } let ha = hilo(t, u, NP);
  v.p = h.p + n * gr; v.q = ha.p + n * gr; v.n = n; v.t = T0; v.c = vec4f(t.c.rgb, t.tipo); v.u = vec3f(u, an / (2. * PI), t.c.a); v.s = M.vp * vec4f(v.p, 1.); if (h.r <= 0. || cubierto(v.u.z)) { v.s = vec4f(2., 2., 2., 1.); } return v;
}
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) j: u32) -> V { return cara(i, j); }
@vertex fn vsSol(@builtin(vertex_index) i: u32, @builtin(instance_index) j: u32) -> @builtin(position) vec4f { let v = cara(i, j); if (v.s.x == 2. && v.s.y == 2.) { return v.s; } return M.draVP * vec4f(v.p, 1.); }
@fragment fn fs(v: V) -> Sale {
  let du = dpdx(v.u.yx) * vec2f(.5, 1.2) * M.jit.w; let dv = dpdy(v.u.yx) * vec2f(.5, 1.2) * M.jit.w; let g = grano(v.s.xy); var N = normalize(v.n); let V0 = normalize(M.cam.xyz - v.p); let S = M.sol.xyz; let so = sol0(v.p, N * .3, g); var c = v.c.rgb; let tp = v.c.w; let H = normalize(v.t);
  let ru = textureSampleLevel(tRui, sRep, v.p * 3., 0.); var L = vec3f(0.); var oc = 1.;
  if (tp < .5) {      // latón viejo: brilla por fuera, oscuro donde toca con lo de dentro
    let ray = textureSampleLevel(tRui, sRep, vec3f(v.u.x * 9., v.u.y * 2., .3), 0.); let f = c * (.72 + .45 * ray.z); let rug = .2 + .22 * ray.w; oc = mix(.35, 1., sat(cos(v.u.y * 2. * PI) * .6 + .55)); let R = reflect(-V0, N);
    L = brillo(N, V0, S, rug, f) * ESOL * so + entorno(f, rug, sat(dot(N, V0))) * (cielo(R, 1. + rug * 5.) * mix(.35, 1., smoothstep(-.3, .3, R.y)) + ESOL * .05 * sat(-R.y)) * factorInd() * oc * 1.15 + c * .10 * ambienteB(v.p, N) * oc;
  } else if (tp < 1.5) { c *= .6 + .7 * ru.z; L = c * (ESOL * so * sat(dot(N, S)) + ambienteB(v.p, N) * .45); }
  else {      // hilo: fibras a lo largo, borde con pelusa
    let fi = textureSampleGrad(tTel, sRep, vec2f(v.u.y * .5 + v.u.x * 1.3, v.u.x * 1.2), 5u, du, dv); c *= .55 + .9 * fi.a; oc = mix(.4, 1., sat(cos(v.u.y * 2. * PI) * .7 + .45)); let tl = dot(H, S); let nl = dot(N, S); let canto = pow(1. - sat(dot(N, V0)), 2.5);
    L = c * ESOL * so * sat((nl + .35) / 1.35) * (.5 + .5 * sqrt(max(1. - tl * tl, 0.))) + c * ambienteB(v.p, N) * oc + canto * sqrt(c) * (ambienteB(v.p, N) * .5 + ESOL * mix(so, 1., .3) * pow(sat(dot(-V0, S) * .5 + .5), 4.) * .7);
  }
  return acaba(L, c, so * sat(dot(N, S)), oc, N, V0, v.p, v.q, v.s);
}`;
export { TOQUE };
export const AMBIENTE = /* wgsl */`fn ambienteB(p: vec3f, N: vec3f) -> vec3f { return mix(vec3f(.12, .13, .08) * factorInd(), cielo(normalize(N + vec3f(0., .6, 0.)), 5.) * .85, N.y * .5 + .5); }\n`;
