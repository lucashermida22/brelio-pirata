// Pueblo japonés: lo construido, el terreno, los árboles, los farolillos, las telas y el cielo.
// La luz viene cocida en dos números (cielo y farolillos); la hora la ponen los colores de aquí.
const HORA = /* wgsl */`
const BRI = vec3f(-.38, .0, -.925);                       // por dónde se ha puesto el sol
fn horaAzul(d: vec3f) -> vec3f {      // sin nubes: luz y reflejos
  let y = max(d.y, 0.); let g = sat(dot(normalize(vec3f(d.x, 0., d.z) + 1e-5), BRI) * .5 + .5); let gg = g * g * g;
  var c = mix(vec3f(.150, .300, .560), vec3f(.030, .088, .260), pow(y, .5)); c += vec3f(.150, .110, .130) * exp(-y * 5.5) * (.35 + .65 * g); c += vec3f(.62, .235, .085) * exp(-y * 9.) * gg; c += vec3f(.55, .30, .12) * exp(-y * 26.) * gg * g;
  return mix(c, vec3f(.030, .042, .066), sat(-d.y * 6.));
}
`;
const f3 = (l) => `vec3f(${l.map((x) => x.toFixed(4)).join(', ')})`;
/** Lo que comparten todas las piezas de la zona, también el dragón: colores de la hora y el volumen de luz (hueco 11). */
export const COMUN = (J) => HORA + /* wgsl */`
@group(0) @binding(11) var tLuz: texture_3d<f32>;
const FUEGO = vec3f(1., .44, .135);                       // color de la llama tras el papel
const SUELTA = vec3f(1., .47, .16) * 3.4;                 // la que llega a lo demás
fn deCielo(n: vec3f) -> vec3f { let g = sat(dot(n, BRI) * .5 + .5); return mix(vec3f(.105, .150, .235), vec3f(.250, .430, .820), n.y * .5 + .5) + vec3f(.24, .125, .095) * g * g * (1. - .5 * sat(n.y)); }
fn tiembla(k: f32) -> f32 { let t = M.t.x; return 1. + .05 * sin(t * 7.3 + k * 40.) + .035 * sin(t * 13.1 + k * 97.); }
fn aire(p: vec3f) -> vec2f { let u = (p - ${f3(J.caja[0])}) / ${f3(J.caja[1].map((x, i) => x - J.caja[0][i]))}; let q = textureSampleLevel(tLuz, sFij, u, 0.).rg; let f = sat(min(min(u.x, 1. - u.x), min(min(u.y, 1. - u.y), min(u.z, 1. - u.z))) * 12.); return mix(vec2f(1., 0.), q * q * vec2f(${J.lc.toFixed(3)}, ${J.lf.toFixed(3)}), f); }      // cielo y farolillos que llegan a un punto
`;
// para el dragón: el cielo por arriba y los farolillos por abajo
export const AMBIENTE = /* wgsl */`fn ambiente(p: vec3f, N: vec3f) -> vec3f { let a = aire(p + N * .8); return deCielo(N) * a.x * .8 + SUELTA * a.y * (.75 - .55 * N.y); }
fn reflejo(p: vec3f, d: vec3f, rug: f32, momento: f32) -> vec3f { let a = aire(p + d * 3.); return mix(vec3f(.02, .026, .034) + SUELTA * a.y * .45, cielo(d, 1. + rug * 6.) * a.x, smoothstep(-.25, .3, d.y)); }
`;
export const LUZ_ARBOL = /* wgsl */`fn luzArbol(p: vec3f, n: vec3f) -> vec3f { let a = aire(p + n * .5); return (deCielo(n) * a.x * .8 + SUELTA * a.y) / max(factorInd(), vec3f(.01)); }
`;
// niebla baja pegada a la escalera y a la poza, con jirones
export const DENSIDAD = (o, g) => /* wgsl */`fn densidad(p: vec3f) -> f32 { let T = M.t.y; let su = 61.4 + clamp((-540. - p.z) / 100., 0., 1.) * 58.6; let h = max(p.y - su, 0.); let n = textureSampleLevel(tRui, sRep, vec3f(p.x - T * .5, p.y * 1.6, p.z + T * .35) / 58., 0.); let m = textureSampleLevel(tRui, sRep, vec3f(p.x + T * .3, p.y * 1.5, p.z) / 21., 0.); let nu = sat((n.b * .7 + m.b * .4 - .47) * 3.); let qt = p.xz - vec2f(${o.x.toFixed(2)}, ${o.z.toFixed(2)}); let ht = max(p.y - ${o.y.toFixed(2)}, 0.); let va = textureSampleLevel(tRui, sRep, vec3f(p.x + sin(p.y * 1.7 + T) * .3, p.y * .7 - T * .4, p.z) / 3.4, 0.); let qp = p.xz - vec2f(${g.x.toFixed(2)}, ${g.z.toFixed(2)}); let vapor = (.15 * exp(-dot(qt, qt) / 7.) + .05 * smoothstep(8.6, 6., length(qp))) * exp(-ht / 1.3) * sat((va.b * .8 + va.a * .4 - .56) * 5.);      // el vapor de las dos pozas
  return vapor + .0001 + .0026 * exp(-h / 3.) * nu + .0002 * exp(-h / 26.) * (.4 + nu); }
`;
export const CIELO = /* wgsl */`fn sat(x: f32) -> f32 { return clamp(x, 0., 1.); }
` + HORA + /* wgsl */`@group(0) @binding(0) var sale: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) { let uv = (vec2f(g.xy) + .5) / vec2f(textureDimensions(sale)); let a = (uv.x - .5) * 6.2831853; let b = uv.y * 3.14159265; textureStore(sale, g.xy, vec4f(horaAzul(vec3f(cos(a) * sin(b), cos(b), sin(a) * sin(b))), 1.)); }`;
export const FONDO = /* wgsl */`
fn nube(q: vec2f) -> f32 { var s = 0.; var w = .5; var p = q; for (var i = 0; i < 6; i++) { let v = textureSampleLevel(tRui, sRep, vec3f(p, .17 * f32(i) + M.t.y * .0006), 0.); s += w * mix(v.b, v.a, .35); p = mat2x2f(1.62, 1.18, -1.18, 1.62) * p + 3.1; w *= .52; } return s; }
fn cieloAzul(d: vec3f) -> vec3f {
  var c = horaAzul(d); let y = max(d.y, 0.); let g = sat(dot(normalize(vec3f(d.x, 0., d.z) + 1e-5), BRI) * .5 + .5);
  // dos capas: bancos bajos, oscuros por debajo y con el borde encendido, y velos altos
  let q = d.xz / (y + .10) * vec2f(.11, .19) + vec2f(.21, .4) + M.t.y * vec2f(.0006, .0002); let de = nube(q * .7) - .5; let f = nube(q + de * .12); let f2 = nube(q + de * .12 + BRI.xz * .035); let cu = smoothstep(.47, .56, f) * smoothstep(.02, .14, y); let bor = sat((f - f2) * 9. + .25);
  let ve = smoothstep(.40, .75, nube(d.xz / (y + .22) * vec2f(.035, .12) + 7.)) * smoothstep(.05, .3, y); c = mix(c, c * 1.25 + vec3f(.10, .070, .085) * pow(g, 2.), ve * .55);
  let baj = exp(-y * 2.2) * pow(g, 2.); c = mix(c, mix(vec3f(.052, .088, .165), vec3f(.150, .170, .260), bor * .8) + vec3f(.60, .240, .135) * bor * baj + vec3f(.16, .075, .070) * baj, cu * .88);
  let e = d / max(abs(d.x), max(abs(d.y), abs(d.z))) * 170.; let ce = floor(e); let h = fract(sin(vec3f(dot(ce, vec3f(127.1, 311.7, 74.7)), dot(ce, vec3f(269.5, 183.3, 246.1)), dot(ce, vec3f(113.5, 271.9, 124.6)))) * 43758.5453); let r = length(e - ce - .25 - .5 * h); c += vec3f(.75, .85, 1.) * step(.992, h.x) * smoothstep(.13, .02, r) * (.08 + .8 * h.y * h.y) * (1. - cu) * smoothstep(.25, .7, y);
  return c;
}
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), q); }
@fragment fn fs(v: V) -> Sale { let d = normalize(M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w); let p = M.cam.xyz + d * 3000.; let b = bruma(v.s.xy * M.tam.zw, 500.); return Sale(vec4f(cieloAzul(d) * b.a + b.rgb, 1.), vec4f(vel(p, p), 0., 1.)); }`;
export const BASE = /* wgsl */`
@group(1) @binding(0) var tC: texture_2d_array<f32>; @group(1) @binding(1) var tN: texture_2d_array<f32>; @group(1) @binding(2) var hC: texture_2d<f32>; @group(1) @binding(3) var hN: texture_2d<f32>; 
@group(1) @binding(4) var<storage, read> Lu: array<vec4f>;            // farolillos por tramos de z: 16 por tramo
struct Datos { lo: vec4f, s: vec4f, tlo: vec4f, ts: vec4f, alo: vec4f, as_: vec4f, flo: vec4f, fs: vec4f, c0: vec4f, c1: vec4f, k: vec4f, dra: array<vec4f, 5> };
@group(1) @binding(5) var<uniform> D: Datos;                          // cajas de cada malla; volumen de luz; k: z del primer tramo, paso, cuántos; dra: por dónde ha pasado el dragón y cuánto empuja aún
struct E { @location(0) p: vec4u, @location(1) n: vec2f, @location(2) uv: vec2f, @location(3) l: vec4f };
fn deOct(e: vec2f) -> vec3f { let y = 1. - abs(e.x) - abs(e.y); let t = max(-y, 0.); return normalize(vec3f(e.x - select(-t, t, e.x >= 0.), y, e.y - select(-t, t, e.y >= 0.))); }
fn trozoC(uv: vec2f, k: i32, dx: vec2f, dy: vec2f) -> vec4f { return textureSampleGrad(tC, sRep, uv, k, dx * M.jit.w, dy * M.jit.w); }
struct Luces { d: f32, e: vec3f };
fn cercanos(p: vec3f, N: vec3f, N0: vec3f, V0: vec3f, rug: f32, f0: vec3f) -> Luces {     // relieve y brillos de los farolillos más próximos
  var a = .02; var b = .02; var e = vec3f(0.); let k = i32(floor((p.z - D.k.x) / D.k.y)); if (k < 0 || k >= i32(D.k.z)) { return Luces(1., e); }
  for (var i = 0; i < 16; i++) { let q = Lu[k * 16 + i]; let d = q.xyz - p; let r2 = dot(d, d); let l = d / sqrt(r2); let w = q.w / (r2 + .3); a += w * sat(dot(N, l)); b += w * sat(dot(N0, l)); e += brillo(N, V0, l, rug, f0) * w; }
  return Luces(clamp(a / b, .25, 2.2), e);
}
struct Capa { c: vec3f, n: vec3f, h: f32 };
fn capa(p: vec3f, dx: vec3f, dy: vec3f, w: vec3f, k: i32, esc: f32) -> Capa {
  var o: Capa; let q = p / esc; let a = dx / esc; let b = dy / esc; let mn = min(w.x, min(w.y, w.z)); var ww = max(w - mn, vec3f(0.)); ww /= ww.x + ww.y + ww.z;
  if (ww.x > .02) { let c = trozoC(q.zy * vec2f(1., -1.), k, a.zy * vec2f(1., -1.), b.zy * vec2f(1., -1.)).rgb; let n = textureSampleGrad(tN, sRep, q.zy * vec2f(1., -1.), k, a.zy * M.jit.w, b.zy * M.jit.w).rgb; o.c += c * ww.x; o.h += n.b * ww.x; o.n += vec3f(0., n.g * 2. - 1., n.r * 2. - 1.) * ww.x; }
  if (ww.y > .02) { let c = trozoC(q.xz, k, a.xz, b.xz).rgb; let n = textureSampleGrad(tN, sRep, q.xz, k, a.xz * M.jit.w, b.xz * M.jit.w).rgb; o.c += c * ww.y; o.h += n.b * ww.y; o.n += vec3f(n.r * 2. - 1., 0., 1. - n.g * 2.) * ww.y; }
  if (ww.z > .02) { let c = trozoC(q.xy * vec2f(1., -1.), k, a.xy * vec2f(1., -1.), b.xy * vec2f(1., -1.)).rgb; let n = textureSampleGrad(tN, sRep, q.xy * vec2f(1., -1.), k, a.xy * M.jit.w, b.xy * M.jit.w).rgb; o.c += c * ww.z; o.h += n.b * ww.z; o.n += vec3f(n.r * 2. - 1., n.g * 2. - 1., 0.) * ww.z; }
  return o;
}
fn fin(L: vec3f, p: vec3f, q: vec3f, s: vec4f) -> Sale { let z = dot(p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(L, s.xy * M.tam.zw, z), 1.), vec4f(vel(p, q), 0., 1.)); }
// lo que empuja el aire que desplaza el dragón: aparta al pasar, y lo que cuelga vuelve y se pasa de largo
fn soplo(p: vec3f) -> vec3f { var s = vec3f(0.); for (var i = 0; i < 5; i++) { let d = p - D.dra[i].xyz; let r2 = dot(d, d); s += d / sqrt(r2 + 4.) * exp(-r2 / 110.) * D.dra[i].w; } return s; }
fn mece(p: vec3f, k: f32, f: f32, t: f32) -> vec3f { let so = soplo(p) * (1. + .35 * sin(t * 17. + f * 40.)); let o = sin(t * 1.15 + dot(p.xz, vec2f(.11, .17))) * .5 + sin(t * 2.3 + f * 6.28 + p.y * .4) * .3 + sin(t * 5.1 + f * 21.) * .12; return (vec3f(.8, -.12, .45) * o * .16 + so * vec3f(.55, .2, .55)) * k; }
`;
export const CONSTRUIDO = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) l: vec4f, @location(4) @interpolate(flat) c: u32 };
@vertex fn vs(e: E) -> V { var v: V; v.p = D.lo.xyz + vec3f(e.p.xyz) / 65535. * D.s.xyz; v.s = M.vp * vec4f(v.p, 1.); v.n = deOct(e.n); v.uv = e.uv * 32.; v.l = vec4f(e.l.xy * e.l.xy * vec2f(D.c0.w, D.c1.w), e.l.z * 1.25, e.l.w); v.c = e.p.w; return v; }
//                     madera tabla berme yeso  teja  muro  losa  adoq  papel celos farol bronc cerez pino  suelo roca
const RUG = array<f32, 16>(.62, .74, .40, .92, .40, .70, .50, .55, .85, .7, .85, .42, .9, .9, .95, .8);
const MOJ = array<f32, 16>(.15, .10, .10, .0, .55, .35, 1., 1., 0., 0., 0., .2, 0., 0., .3, 0.);
fn petalos(p: vec3f, n: vec3f, d: f32) -> f32 {      // cuánto pétalo hay en este punto; de lejos, la media
  let pl = n.y > .5; let q = select(vec2f(p.x + p.z, p.y * 1.3), p.xz, pl); var s = 0.;
  for (var i = 0; i < 3; i++) { let k = f32(i); let g = k * 1.9 + .6; let u = vec2f(q.x * cos(g) + q.y * sin(g), q.y * cos(g) - q.x * sin(g)) * (13. + 5.3 * k) + k * 7.3; let c = floor(u); let h = fract(sin(vec3f(dot(c, vec2f(127.1, 311.7)), dot(c, vec2f(269.5, 183.3)), dot(c, vec2f(419.2, 371.9)))) * 43758.5453); let e = u - c - .22 - .56 * h.xy; let a = h.z * 6.28; let r = vec2f(e.x * cos(a) + e.y * sin(a), e.y * cos(a) - e.x * sin(a)); s = max(s, step(fract(h.x * 7.7 + h.z), select(.035, .34, pl)) * smoothstep(.21, .15, length(r * vec2f(1., 1.7 - r.x * 1.5))) * (.7 + .3 * h.y)); }
  return mix(s, select(.004, .05, pl), smoothstep(9., 22., d));
}
@fragment fn fs(v: V) -> Sale {
  let k = i32(v.c); let dx = dpdx(v.uv); let dy = dpdy(v.uv); let gx = dpdx(v.p); let gy = dpdy(v.p); let N0 = normalize(v.n); let V0 = normalize(M.cam.xyz - v.p);
  var c = trozoC(v.uv, k, dx, dy).rgb; var nh = textureSampleGrad(tN, sRep, v.uv, k, dx * M.jit.w, dy * M.jit.w).rgb; var h = nh.b; var fina = vec2f(0.);
  if (v.c == 15u) { let w = pow(abs(N0), vec3f(5.)); let A = capa(v.p, gx, gy, w, 15, 1.9); let B = capa(v.p + 3.7, gx, gy, w, 15, .53); c = A.c * mix(1., lum(B.c) / .2, .55); h = mix(A.h, B.h, .4); nh = vec3f(.5, .5, h); fina = vec2f(0.); }
  else if (v.c != 8u && v.c != 10u) {      // de cerca, otra vuelta más fina de la misma foto: vetas, poros y suciedad menuda
    let q = v.uv * 3.71 + .37; let c2 = trozoC(q, k, dx * 3.71, dy * 3.71).rgb; let n2 = textureSampleGrad(tN, sRep, q, k, dx * 3.71 * M.jit.w, dy * 3.71 * M.jit.w).rgb; let me = lum(textureSampleLevel(tC, sRep, q, k, 8.).rgb);
    c *= mix(1., clamp(lum(c2) / max(me, .004), .3, 2.4), select(.6, .95, v.c == 5u || v.c == 2u || v.c == 0u)); h = mix(h, n2.b, .3); fina = (n2.rg * 2. - 1.) * vec2f(1., -1.) * .6; }
  // ejes de la foto sobre la cara
  let px = dpdx(v.p); let py = dpdy(v.p); let q1 = cross(py, N0); let q2 = cross(N0, px); let T = q1 * dx.x + q2 * dy.x; let B = q1 * dx.y + q2 * dy.y; let im = inverseSqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); var xy = nh.rg * 2. - 1.; xy.y = -xy.y; xy += fina;
  // mojado: ha llovido hace un rato. Charcos en lo llano, piedra más oscura
  let ru = textureSampleLevel(tRui, sRep, v.p / 9.7, 0.); let ru2 = textureSampleLevel(tRui, sRep, v.p / 2.3, 0.); let mo = MOJ[v.c]; let llano = smoothstep(.9, .98, N0.y); let char_ = llano * mo * smoothstep(.50, .62, ru.b * .75 + ru.a * .25 + (.5 - h) * .22 + (ru2.b - .5) * .08); var hum = mo * (.55 + .45 * ru2.b);
  c *= v.l.z * mix(1., .58, hum) * mix(vec3f(1.), vec3f(.80, .86, .86) + .3 * (ru.b - .5), .6); xy *= 1. - char_ * .94;
  if (v.c == 6u && abs(v.p.x) < 8.3 && v.p.z < -539.8 && v.p.z > -640.2) {
    let fy = fract((v.p.y - 61.4) / .22891); let ori = smoothstep(2.5, 8., abs(v.p.x) + (ru.b - .5) * 7.); let bajo = 1. - smoothstep(.0, .42, fy + (ru2.b - .5) * .35);
    c *= mix(1., .42, bajo * (.55 + .45 * ori)); c *= 1. + .45 * smoothstep(.80, .97, fy) * (1. - ori) + .22 * (1. - ori) * (ru2.a - .4);
    let rg = textureSampleLevel(tRui, sRep, vec3f(v.p.x / 5.3, v.p.y / 17., .4), 0.).b; c *= mix(1., .80, smoothstep(.46, .72, rg));
    let mu = sat(ori * 1.25 * smoothstep(.40, .60, ru2.b * .6 + ru.b * .4 + bajo * .22)); c = mix(c, vec3f(.050, .072, .022) * (.5 + 1.1 * h), mu * .85); xy *= 1. + mu * .6; hum *= 1. - .6 * mu; }
  if (v.c == 6u || v.c == 7u || v.c == 14u || v.c == 5u) { let P = petalos(v.p, N0, distance(M.cam.xyz, v.p)) * smoothstep(.42, .66, ru.b * .6 + ru2.b * .4 + .10 * smoothstep(3., 9., abs(v.p.x))); c = mix(c, vec3f(.62, .47, .50), P); hum *= 1. - P; }
  if (v.c == 15u) {      // cantos de la poza termal: mojados junto al agua, musgo arriba
    let S = capa(v.p, gx, gy, pow(abs(N0), vec3f(5.)), 14, 1.3);
    let mu = smoothstep(.35, .85, N0.y + (ru2.b - .5) * 1.3 - (h - .5) * .4) * smoothstep(.12, .45, v.p.y - 61.62 + (ru2.a - .5) * .3); let ba = 1. - smoothstep(.10, .34, v.p.y - 61.62 + (ru2.b - .5) * .25);
    c = mix(c * .8 * mix(1., .5, ba), S.c * vec3f(.62, .80, .42) * (.4 + 1.2 * S.h), mu * .85); hum = max(hum, ba); }
  let N = normalize(N0 + (T * xy.x + B * xy.y) * im * .95); let vx = dpdx(N); let vy = dpdy(N); let va = min(.4, dot(vx, vx) + dot(vy, vy)); var rug = mix(RUG[v.c], RUG[v.c] * .62, hum); rug = mix(rug, .09, char_); let r2 = rug * rug; rug = sqrt(sqrt(min(1., r2 * r2 + va * .5)));
  let oc = mix(.26, 1.06, smoothstep(.05, .65, h)); let F0 = vec3f(select(.04, .25, v.c == 11u)); let ce = cercanos(v.p, N, N0, V0, max(rug, .12), F0);
  var L = c * (deCielo(N) * v.l.x * oc + SUELTA * v.l.y * ce.d * mix(oc, 1., .4));
  let vis = sat(v.l.x * 1.6); let vf = sat(v.l.y * 9.); L += SUELTA * ce.e * vf;
  let R = reflect(-V0, N); let F = fresnel(F0, sat(dot(N, V0))) * pow(1. - rug, 1.3); L += (horaAzul(normalize(vec3f(R.x, abs(R.y), R.z))) * vis + SUELTA * v.l.y * .35) * F * oc;
  if (v.l.w > .003) {      // papel encendido: la llama está dentro, así que el centro brilla más
    let ho = floor(v.uv); let f = fract(v.uv) - vec2f(.5, .55); let luz = exp(-dot(f, f) * 2.6); let papel = smoothstep(.12, .45, lum(c / max(v.l.z, .2))); let id = fract(sin(dot(ho, vec2f(12.9, 78.2)) + dot(floor(v.p / 3.), vec3f(3.1, 7.7, 5.3))) * 437.5); let tono = mix(FUEGO, vec3f(1., .60, .27), id);
    L += tono * papel * v.l.w * (.45 + 1.15 * luz) * mix(.8, 1.2, id) * tiembla(id) * 1.75; }
  return fin(L, v.p, v.p, v.s);
}`;
export const TERRENO = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) l: vec4f };
@vertex fn vs(e: E) -> V { var v: V; v.p = D.tlo.xyz + vec3f(e.p.xyz) / 65535. * D.ts.xyz; v.s = M.vp * vec4f(v.p, 1.); v.n = deOct(e.n); v.l = vec4f(e.l.xy * e.l.xy * vec2f(D.c0.w, D.c1.w), e.l.zw); return v; }
@fragment fn fs(v: V) -> Sale {
  let N0 = normalize(v.n); let dx = dpdx(v.p); let dy = dpdy(v.p); let V0 = normalize(M.cam.xyz - v.p); let w = pow(abs(N0), vec3f(5.)); let ru = textureSampleLevel(tRui, sRep, v.p / 71., 0.); let ru2 = textureSampleLevel(tRui, sRep, v.p / 15., 0.);
  let A = capa(v.p, dx, dy, w, 15, 9.); let B = capa(v.p + 5.1, dx, dy, w, 15, 43.); var c = mix(vec3f(lum(A.c)), A.c, .8); c = mix(vec3f(.13, .125, .115), c, .5) * clamp(.45 + B.c / .26, vec3f(.55), vec3f(1.2)) * .8; var h = mix(A.h, B.h, .4); var n = A.n * .5 + B.n * .75;
  let ch = textureSampleLevel(tRui, sRep, vec3f(v.p.x / 15., v.p.y / 210., v.p.z / 15.), 0.).b; c *= mix(1.15, .5, smoothstep(.46, .6, ch) * (1. - smoothstep(.4, .8, N0.y)));
  let arr = N0.y + n.y * .3; let mu = smoothstep(0., .22, arr - .5 + (ru.b - .5) * 1.4 + (ru2.b - .5) * .9 - (h - .5) * .5); if (mu > .01) { let S = capa(v.p, dx, dy, w, 14, 5.3); c = mix(c, S.c * mix(vec3f(.5, .62, .5), vec3f(1.1, 1., .7), ru2.b), mu); n = mix(n, S.n, mu); h = mix(h, .4 + .5 * S.h, mu); }
  // de cerca, tierra, raíces y hojas caídas a su tamaño
  let ce = smoothstep(75., 25., distance(M.cam.xyz, v.p)); if (ce > .01) { let S = capa(v.p + 2.3, dx, dy, w, select(15, 14, mu > .5), 1.45); let S2 = capa(v.p + 7.9, dx, dy, w, 14, .47); c *= mix(1., clamp(lum(S.c) / select(.18, .071, mu > .5), .25, 2.4) * mix(1., clamp(lum(S2.c) / .071, .4, 2.), .5), ce * .9); n = mix(n, n * .6 + S.n, ce); h = mix(h, S.h, .5 * ce); }
  let N = normalize(N0 + n * .8); let oc = mix(.24, 1.05, smoothstep(.05, .7, h)); var L = c * (deCielo(N) * v.l.x * oc + SUELTA * v.l.y * oc);
  let R = reflect(-V0, N); L += horaAzul(normalize(vec3f(R.x, abs(R.y), R.z))) * fresnel(vec3f(.03), sat(dot(N, V0))) * .18 * sat(v.l.x) * oc; return fin(L, v.p, v.p, v.s);
}`;
const PLANTA = /* wgsl */`
struct I { @location(4) a: vec4f, @location(5) b: vec4f };        // sitio y tamaño; coseno, seno, azar
fn enSitio(p: vec3f, i: I) -> vec3f { return vec3f(p.x * i.b.x + p.z * i.b.y, p.y, -p.x * i.b.y + p.z * i.b.x); }
fn delArbol(e: E) -> vec3f { return D.alo.xyz + vec3f(e.p.xyz) / 65535. * D.as_.xyz; }
fn tronco(q: vec3f, i: I, t: f32) -> vec3f { let k = max(q.y, 0.) / 7.; return i.a.xyz + enSitio(q, i) * i.a.w + mece(i.a.xyz, k * k * 1.6, i.b.z, t); }
`;
export const MADERA = PLANTA + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) q: vec3f, @location(4) @interpolate(flat) c: u32 };
@vertex fn vs(e: E, i: I) -> V { let q = delArbol(e); var v: V; v.p = tronco(q, i, M.t.y); v.q = tronco(q, i, M.t.y - M.t.z); v.s = M.vp * vec4f(v.p, 1.); v.n = enSitio(deOct(e.n), i); v.uv = e.uv * 32.; v.c = e.p.w; return v; }
@fragment fn fs(v: V) -> Sale { let N = normalize(v.n); var c = textureSampleBias(tC, sRep, v.uv, i32(v.c), M.jit.z).rgb * .75; let h = textureSampleBias(tN, sRep, v.uv, i32(v.c), M.jit.z).b; let a = aire(v.p + N * .3); let L = c * mix(.4, 1., h) * (deCielo(N) * a.x * .6 + SUELTA * a.y * .8); return fin(L, v.p, v.q, v.s); }`;
export const HOJAS = PLANTA + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) q: vec3f, @location(4) k: vec3f, @location(5) a: vec2f };
fn hoja(q: vec3f, e: E, i: I, t: f32) -> vec3f { let p = tronco(q, i, t); return p + mece(p + e.l.z * 5., e.l.y * .55, e.l.z, t * 1.3); }
@vertex fn vs(e: E, i: I) -> V { let q = delArbol(e); var v: V; v.p = hoja(q, e, i, M.t.y); v.q = hoja(q, e, i, M.t.y - M.t.z); v.s = M.vp * vec4f(v.p, 1.); v.n = enSitio(deOct(e.n), i); v.uv = e.uv * 2.; v.k = vec3f(e.l.x, e.l.z, i.b.z); v.a = aire(v.p); return v; }
@fragment fn fs(v: V, @builtin(front_facing) cara: bool) -> Sale {
  let tz = vec2f(textureDimensions(hC)); let dx = dpdx(v.uv) * tz; let dy = dpdy(v.uv) * tz; let niv = clamp(.5 * log2(max(dot(dx, dx), dot(dy, dy))), 0., 5.); let g = grano(v.s.xy); let t = textureSampleLevel(hC, sFij, v.uv, max(niv - .5, 0.)); if (t.a * (1. + niv * .3) < .3 + .35 * g) { discard; }
  let nh = textureSampleLevel(hN, sFij, v.uv, niv); let N = normalize(normalize(v.n) + vec3f(nh.x - .5, nh.z - .4, nh.y - .5) * 1.1); let V0 = normalize(M.cam.xyz - v.p); let flor = v.uv.x < .5 && v.uv.y < .334;
  let c = t.rgb * mix(.82, 1.12, fract(v.k.y * 7.3)) * mix(vec3f(1.), mix(vec3f(.94, .97, 1.04), vec3f(1.05, .94, .96), v.k.z), .8); let oc = v.k.x * mix(.55, 1., nh.b);
  let paso = select(.35, .6, flor); var L = c * (deCielo(N) * v.a.x * oc + deCielo(-V0) * v.a.x * paso * .5 * oc + SUELTA * v.a.y * .6 * (.6 + paso) * mix(oc, 1., .3)); return fin(L, v.p, v.q, v.s);
}`;
export const FAROL = /* wgsl */`
struct I { @location(4) a: vec4f, @location(5) b: vec4f };        // de dónde cuelga y tamaño; azar, tipo
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) q: vec3f, @location(4) l: vec4f, @location(5) @interpolate(flat) c: u32 };
fn gira(p: vec3f, i: I, t: f32) -> vec3f {      // péndulo de su cuerda
  let so = soplo(i.a.xyz);  let w = 5.2 / sqrt(max(i.a.w, .2) * 1.6); let m = .055 + .05 * sin(t * .37 + i.a.z * .13); let a = m * sin(t * w * .62 + i.b.x * 6.28) + .02 * sin(t * w + i.b.x * 17.) + so.x * .75; let b = m * .7 * sin(t * w * .55 + i.b.x * 11.) + so.z * .75; let y = i.b.x * 6.28 + .25 * sin(t * .5 + i.b.x * 9.); let q = vec3f(p.x * cos(y) + p.z * sin(y), p.y, p.z * cos(y) - p.x * sin(y)); return vec3f(q.x - q.y * a, q.y, q.z - q.y * b); }
@vertex fn vs(e: E, i: I) -> V { let p = D.flo.xyz + vec3f(e.p.xyz) / 65535. * D.fs.xyz; var v: V; v.p = i.a.xyz + gira(p, i, M.t.y) * i.a.w; v.q = i.a.xyz + gira(p, i, M.t.y - M.t.z) * i.a.w; v.s = M.vp * vec4f(v.p, 1.); v.n = gira(deOct(e.n), i, M.t.y); v.uv = e.uv * 32.; v.l = vec4f(p.y, i.b.x, e.l.z * 1.25, e.l.w); v.c = e.p.w; return v; }
@fragment fn fs(v: V) -> Sale {
  let N = normalize(v.n); let V0 = normalize(M.cam.xyz - v.p); let c = textureSampleBias(tC, sRep, v.uv, i32(v.c), M.jit.z).rgb; let h = textureSampleBias(tN, sRep, v.uv, i32(v.c), M.jit.z).b; let a = aire(v.p + N * .6); var L = c * v.l.z * (deCielo(N) * a.x * .7 + SUELTA * a.y);
  if (v.l.w > .5) { let y = (v.l.x + .85) / .6; let f = sat(dot(N, V0)); let nuc = exp(-(y + .25) * (y + .25) * 2.2) * (.35 + .65 * f * f); let id = v.l.y; L += mix(FUEGO, vec3f(1., .56, .22), .35 + .65 * nuc) * c * (.55 + 3.3 * nuc) * (.75 + .25 * h) * mix(.8, 1.2, id) * tiembla(id) * 1.25; }
  return fin(L, v.p, v.q, v.s);
}`;
export const TELA = /* wgsl */`
struct I { @location(4) a: vec4f, @location(5) b: vec4f };        // arranque y alto; lado y tipo (0 cortinilla, 1 estandarte)
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) uv: vec2f, @location(3) @interpolate(flat) t: f32 };
fn cae(uv: vec2f, i: I, t: f32) -> vec3f { let la = i.b.xyz; let n = normalize(cross(la, vec3f(0., 1., 0.))); let f = dot(i.a.xyz, vec3f(1.3, .7, .9)); let u = select(uv.x - .5, uv.x, i.b.w > .5); let am = select(.10, .17, i.b.w > .5) * select(uv.y, uv.x * .9 + .1, i.b.w > .5); let o = sin(t * 1.9 - uv.y * 3.1 - uv.x * 2.4 + f) + .5 * sin(t * 3.7 - uv.y * 6.3 + uv.x * 3. + f * 2.); return i.a.xyz + la * u * (1. - .03 * abs(o)) - vec3f(0., uv.y * i.a.w, 0.) + n * (o * am + dot(soplo(i.a.xyz), n) * 1.1 * uv.y * i.a.w * .5); }
@vertex fn vs(@builtin(vertex_index) k: u32, i: I) -> V { let c = k / 6u; let q = vec2u(c % 8u, c / 8u) + array<vec2u, 6>(vec2u(0, 0), vec2u(0, 1), vec2u(1, 0), vec2u(1, 0), vec2u(0, 1), vec2u(1, 1))[k % 6u]; let uv = vec2f(q) / vec2f(8., 14.); var v: V; v.p = cae(uv, i, M.t.y); v.q = cae(uv, i, M.t.y - M.t.z); v.s = M.vp * vec4f(v.p, 1.); v.uv = uv; v.t = i.b.w; return v; }
@fragment fn fs(v: V) -> Sale {
  if (v.t < .5) { let f = fract(v.uv.x * 4.); if (v.uv.y > .22 && min(f, 1. - f) < .02) { discard; } }
  var N = normalize(cross(dpdx(v.p), dpdy(v.p))); let V0 = normalize(M.cam.xyz - v.p); N *= sign(dot(N, V0)); let tr = .86 + .14 * textureSampleLevel(tRui, sRep, vec3f(v.uv * vec2f(9., 21.), .3), 0.).b;
  var c = select(vec3f(.030, .055, .16), vec3f(.52, .075, .035), v.t > .5); var q = select((v.uv - vec2f(.5, .55)) * vec2f(1.8, 1.), (v.uv - vec2f(.5, .2)) * vec2f(.75, 4.2), v.t > .5) / .3; let r = length(q); let ol = abs(length(vec2f(fract(q.x * 1.6 + .5) - .5, max(q.y + .05, -.2))) - .42); var e = smoothstep(.09, .05, abs(r - .92)); e = max(e, smoothstep(.09, .05, ol) * step(r, .85) * step(-.1, -q.y + .25)); if (v.t > .5) { e = max(e, step(.94, v.uv.y) + step(abs(v.uv.y - .42), .006)); } c = mix(c, vec3f(.72, .66, .54), e * .9) * tr;
  let a = aire(v.p + N * .4); let L = c * (deCielo(N) * a.x * .8 + SUELTA * a.y * 1.25 + deCielo(-N) * a.x * .25); return fin(L, v.p, v.q, v.s);
}`;
