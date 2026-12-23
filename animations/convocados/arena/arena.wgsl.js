// Sombreadores de la arena: cielo, piedra, suelo con sus ocho círculos, resplandor y polvo de los golpes.
import { RADIO } from './sitios.js';

// La foto del cielo viene apretada en 8 bits. Aquí se abre, se calienta hacia el sol y se guarda para que alumbre toda la escena.
export const CIELO = (sol) => /* wgsl */`
@group(0) @binding(0) var t: texture_2d<f32>; @group(0) @binding(1) var sale: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = vec2f(textureDimensions(sale)); let uv = (vec2f(g.xy) + .5) / n; let v = textureLoad(t, vec2i(uv * vec2f(textureDimensions(t))), 0).rgb; let x = min(v * v, vec3f(.93)); var c = 2. * x / (1. - x);
  let a = (uv.x - .5) * 6.2831853; let b = uv.y * 3.14159265; let d = vec3f(cos(a) * sin(b), cos(b), sin(a) * sin(b)); let m = dot(d, vec3f(${sol.map((q) => q.toFixed(5)).join(', ')}));
  let k = pow(max(m * .5 + .5, 0.), 4.); let bajo = exp(-max(d.y, 0.) * 3.2);
  c *= mix(vec3f(.80, .84, .95), vec3f(1.45, 1.0, .62), clamp(k * .95 + bajo * .35, 0., 1.)); c += vec3f(2.6, 1.25, .42) * pow(max(m, 0.), 9.) * .28 + vec3f(5., 2.7, 1.0) * pow(max(m, 0.), 120.);
  textureStore(sale, g.xy, vec4f(c, 1.));
}`;

export const FONDO = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), q); }
@fragment fn fs(v: V) -> Sale {
  let d = normalize(M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w); let p = M.cam.xyz + d * 3000.; let a = acos(clamp(dot(d, M.sol.xyz), -1., 1.)); var L = cielo(vec3f(d.x, max(d.y, .02), d.z), 0.);
  L += ESOL * (150. * smoothstep(.0085, .0065, a)); let b = bruma(v.s.xy * M.tam.zw, M.esol.a * .98); return Sale(vec4f(L * b.a + b.rgb, 1.), vec4f(vel(p, p), 0., 1.));
}`;

// Luz de alrededor en el ruedo: arriba el cielo; de abajo, la que devuelve la arena al sol. Vale también para el dragón y los amigos.
export const AMBIENTE = /* wgsl */`
fn rebote() -> vec3f { return vec3f(.46, .32, .20) * (ESOL * M.sol.y * .62 + cielo(vec3f(0., 1., 0.), 7.) * .8); }
fn ambiente(p: vec3f, N: vec3f) -> vec3f { let u = smoothstep(-.75, .75, N.y); let ar = cielo(normalize(vec3f(N.x, max(N.y, 0.) * 1.2 + .28, N.z)), 6.); return (ar * u * 1.05 + rebote() * (1. - u) * .9) * factorInd(); }
fn reflejo(p: vec3f, d: vec3f, rug: f32, momento: f32) -> vec3f { return mix(rebote() * .7, cielo(normalize(vec3f(d.x, max(d.y, .02), d.z)), 1. + rug * 6.), smoothstep(-.1 - rug * .4, .30 + rug * .4, d.y)); }
`;
// Para creaPersona, que además pregunta por los faroles: aquí no hay
export const AMBIENTE_PERSONA = AMBIENTE + 'fn aire(p: vec3f) -> vec2f { return vec2f(1., 0.); }\n';

export const PIEDRA = /* wgsl */`
@group(1) @binding(0) var tC: texture_2d_array<f32>; @group(1) @binding(1) var tN: texture_2d_array<f32>;
struct E { @location(0) p: vec3f, @location(1) n: vec4f, @location(2) uv: vec2f, @location(3) m: vec4f };
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) uv: vec2f, @location(4) @interpolate(flat) m: vec3f, @location(5) ao: f32 };
fn tela(e: E, t: f32) -> vec3f { let k = e.uv.y; let f = e.m.z * 40.; let o = sin(t * 1.7 + f - k * 5.) * .6 + sin(t * 2.9 + f * 1.7 - k * 8. + e.uv.x * 2.) * .4; return e.p + e.n.xyz * o * .16 * k; }
fn donde(e: E, t: f32) -> vec3f { if (i32(e.m.x * 255. + .5) == 3) { return tela(e, t); } return e.p; }
@vertex fn vs(e: E) -> V { var v: V; v.p = donde(e, M.t.x); v.q = donde(e, M.t.z); v.n = e.n.xyz; v.uv = e.uv; v.m = vec3f(e.m.x * 255., e.m.z, 0.); v.ao = e.m.y; v.s = M.vp * vec4f(v.p, 1.); return v; }
@vertex fn vsSol(e: E) -> @builtin(position) vec4f { return M.solVP * vec4f(donde(e, 0.), 1.); }
fn rui(p: vec3f) -> vec4f { return textureSampleLevel(tRui, sRep, p, 0.); }
// Emblema propio: el ruedo visto desde arriba, con sus ocho círculos y uno abierto
fn emblema(uv: vec2f) -> f32 {
  let p = (uv - vec2f(.5, .40)) * vec2f(1.5, 5.2); let r = length(p); var d = abs(r - .52) - .035; d = min(d, abs(r - .20) - .02); d = min(d, r - .085);
  for (var i = 0; i < 8; i++) { let a = f32(i) * .785398 - 1.5708; let q = length(p - .36 * vec2f(cos(a), sin(a))); d = min(d, select(q - .062, abs(q - .055) - .012, i == 0)); } return d;
}
@fragment fn fs(v: V, @builtin(front_facing) cara: bool) -> Sale {
  let mat = i32(v.m.x + .5); let V0 = normalize(M.cam.xyz - v.p); let dist = length(M.cam.xyz - v.p); var N0 = normalize(v.n); if (dot(N0, V0) < 0.) { N0 = -N0; } let g = grano(v.s.xy);
  // ejes de la foto en el mundo
  let dp1 = dpdx(v.p); let dp2 = dpdy(v.p); let borde = fwidth(v.uv.y); let e1 = dpdx(v.uv); let e2 = dpdy(v.uv); let a1 = cross(dp2, N0); let a2 = cross(N0, dp1); let T = a1 * e1.x + a2 * e2.x; let B = a1 * e1.y + a2 * e2.y; let im = 1. / sqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
  let capa = select(0, 1, mat == 1); let uv = v.uv / select(2.2, 3., capa == 1) + floor(v.m.y * 13.) * vec2f(.37, .21); let c0 = textureSampleBias(tC, sRep, uv, capa, M.jit.z).rgb; let n3 = textureSampleBias(tN, sRep, uv, capa, M.jit.z).xyz; let nt = n3.xy * 2. - 1.; let h = n3.z;
  var N = normalize(N0 + (T * nt.x - B * nt.y) * im * .9); var c = c0; var rug = .92; var oc = v.ao;
  let mancha = rui(v.p / 23.).b * .6 + rui(v.p / 7.3 + .3).b * .4; let fino = rui(v.p / 1.7).b;
  if (mat <= 1) {      // piedra dorada, con chorretes, zonas quemadas por el sol y arena en los pies
    let l = lum(c); c = mix(vec3f(l), c, .75) * vec3f(1.34, 1.08, .72) * mix(.72, 1.22, smoothstep(.30, .70, mancha)) * mix(.86, 1.14, v.m.y);
    let cho = rui(vec3f(v.p.x * .55, v.p.y * .045, v.p.z * .55)).b; let vertical = 1. - abs(N0.y); c *= 1. - .45 * vertical * smoothstep(.50, .72, cho) * smoothstep(.3, .6, fino * .5 + mancha * .5);
    let liquen = smoothstep(.60, .74, rui(v.p / 4.1 + .7).b) * smoothstep(.35, .6, fino); c = mix(c, vec3f(.17, .15, .10), liquen * .35);
    let pie = exp(-max(v.p.y, 0.) * 2.6) * vertical + smoothstep(.55, .95, N0.y) * smoothstep(.42, .62, fino * .5 + mancha * .5) * .75; c = mix(c, vec3f(.44, .31, .19) * (.85 + .3 * fino), sat(pie) * .8 * (1. - h * .4)); oc *= mix(.55, 1., smoothstep(.05, .6, h));
  } else if (mat == 2) { c = vec3f(.02, .016, .012); N = N0; }
  else if (mat == 3) {      // tela gruesa, más oscura en los pliegues, con el emblema y la cenefa en oro
    let k = v.uv; N = normalize(N0 + T * im * (sin(k.x * 21. + M.t.x * 1.7 - k.y * 6.) * .22) + (rui(v.p * 9.).xyz - .5) * .08); c = mix(vec3f(.30, .016, .012), vec3f(.20, .010, .012), smoothstep(.4, .7, mancha)); let hilo = .8 + .4 * rui(vec3f(k.x * 24., k.y * 80., 0.)).b; c *= hilo;
    let w = borde * 5.; let oro = max(smoothstep(w, -w, emblema(k)), max(step(.9, k.x) * step(k.x, .95), max(step(.05, k.x) * step(k.x, .10), smoothstep(.945, .95, k.y) * step(k.y, .965)))); c = mix(c, vec3f(.62, .38, .09), oro * .9); rug = mix(.85, .45, oro);
    let pico = abs(fract(k.x * 3.) - .5) * .06; if (k.y > .94 + pico + .015) { discard; }
  } else { c = vec3f(.045, .038, .034) * (.6 + .8 * fino); c = mix(c, vec3f(.12, .05, .022), smoothstep(.45, .65, mancha)); rug = .55; }
  let S = M.sol.xyz; let nl = dot(N, S); var so = 0.; let trans = select(0., 1., mat == 3); if (nl > 0. || trans > 0.) { so = solPared(v.p, N0, .0008, g) * solDragon(v.p + N0 * .1, .002, g, .001); }
  rug = asienta(rug, dpdx(N), dpdy(N)); let F0 = select(vec3f(.04), vec3f(.5, .33, .12), mat == 3 && c.g > .2);
  var L = c * (ambiente(v.p, N) * oc + ESOL * sat(nl) * so); L += ESOL * brillo(N, V0, S, rug, F0) * so * oc; L += trans * c * ESOL * sat(-nl) * so * .55;
  // paredes de enfrente: lo que devuelve la grada soleada
  L += c * oc * ESOL * vec3f(.060, .040, .024) * (1. - abs(N0.y)) * sat(dot(N0, S) * .5 + .6);
  let R = reflect(-V0, N); L += reflejo(v.p, R, rug, 0.) * entorno(F0, rug, sat(dot(N, V0))) * oc * .6;
  let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.q), 0., 1.));
}`;

const CIRCULO = /* wgsl */`
const RC = ${RADIO};
// distancia al trazo del círculo: aro grueso, aro fino y ocho marcas por dentro
fn trazo(q: vec2f) -> f32 { let r = length(q); var d = abs(r - RC) - .045; d = min(d, abs(r - RC * .84) - .012); let a = atan2(q.y, q.x) / .785398; let k = (a - round(a)) * .785398 * r; d = min(d, max(abs(k) - .02, abs(r - RC * .92) - .055)); return d; }
`;
export const SUELO = CIRCULO + /* wgsl */`
@group(1) @binding(0) var tC: texture_2d<f32>; @group(1) @binding(1) var tN: texture_2d<f32>; @group(1) @binding(2) var<uniform> Ci: array<vec4f, 9>;      // ocho círculos: x, z, cuánto lucen, 1 si es el que falta;  y el cráter del puesto: x, z, cuánto, radio
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f };
@vertex fn vs(@location(0) p: vec3f) -> V { return V(M.vp * vec4f(p, 1.), p); }
const TILE = 6.4;
fn alto(p: vec2f, l: f32) -> f32 { return textureSampleLevel(tN, sRep, p / TILE, l).b; }
@fragment fn fs(v: V) -> Sale {
  let P = v.p.xz; let D = M.cam.xyz - v.p; let dist = length(D); let V0 = D / dist; let g = grano(v.s.xy); let S = M.sol.xyz;
  // dos giros de la misma foto, mezclados a manchas: no se ve la repetición
  let mz = smoothstep(.40, .60, textureSampleLevel(tRui, sRep, vec3f(P / 37., .2), 0.).b); let P2 = vec2f(P.x * .8 - P.y * .6, P.x * .6 + P.y * .8) * .83 + 3.7;
  let ca = textureSampleBias(tC, sRep, P / TILE, M.jit.z).rgb; let cb = textureSampleBias(tC, sRep, P2 / TILE, M.jit.z).rgb; let na = textureSampleBias(tN, sRep, P / TILE, M.jit.z).xyz; let nb = textureSampleBias(tN, sRep, P2 / TILE, M.jit.z).xyz;
  let qb = (nb.xy * 2. - 1.) * vec2f(1., -1.); var nx = mix((na.xy * 2. - 1.) * vec2f(1., -1.), vec2f(qb.x * .8 + qb.y * .6, -qb.x * .6 + qb.y * .8), mz); let h = mix(na.b, nb.b, mz); var c = mix(ca, cb, mz);
  // grano fino, solo de cerca
  let f1 = textureSampleBias(tN, sRep, P / .83, M.jit.z); let cer = smoothstep(16., 3., dist); nx = nx * 1.15 + (f1.xy * 2. - 1.) * vec2f(1., -1.) * .38 * cer;
  let mancha = textureSampleLevel(tRui, sRep, vec3f(P / 19., .6), 0.).b * .6 + textureSampleLevel(tRui, sRep, vec3f(P / 5.7, .1), 0.).b * .4;
  let l = lum(c); c = mix(vec3f(l), c, .8) * vec3f(1.40, 1.10, .68) * 1.12 * mix(.78, 1.16, smoothstep(.32, .68, mancha)) * mix(.8, 1.12, h); c *= .93 + .14 * f1.b * cer;
  // círculos: surco en la arena con luz dentro
  var luz = vec3f(0.); var surco = 0.; let paso = fwidth(P.x) + fwidth(P.y);
  for (var i = 0; i < 8; i++) { let q = P - Ci[i].xy; let r = length(q); if (r > 7.) { continue; } let d = trazo(q) + (f1.b - .5) * .022; let w = max(paso * .7, .006); let m = smoothstep(w, -w, d); let k = Ci[i].z; surco = max(surco, m);
    let viva = .75 + .5 * textureSampleLevel(tRui, sRep, vec3f(q * .8, M.t.x * .12 + f32(i) * .3), 0.).b; let deg = max(abs(r - RC) - .04, 0.);
    luz += vec3f(1., .43, .07) * k * (m * 15. * viva + (.62 * exp(-deg * 9.) + .16 * exp(-deg * 1.8)) * 1.3 * mix(1., .6 + .8 * h, cer) + .10 * smoothstep(RC, 0., r)) ; }
  for (var i = 0; i < 8; i += 2) {      // la raya que une cada pareja
    let a = Ci[i].xy; let e = Ci[i + 1].xy - a; let l = length(e); let q = P - a; let x = dot(q, e) / l; let y = abs(q.x * e.y - q.y * e.x) / l; if (y > 1. || x < 0. || x > l) { continue; }
    let d = max(y - .03, max(RC - x, x - l + RC)) + (f1.b - .5) * .022; let w = max(paso * .7, .006); let m = smoothstep(w, -w, d); surco = max(surco, m); luz += vec3f(1., .43, .07) * min(Ci[i].z, Ci[i + 1].z) * m * 9.; }
  // cráter del golpe
  let cr = Ci[8]; let rq = P - cr.xy; let rr = length(rq) / max(cr.w, .01); let onda = cr.z * exp(-rr * rr * .8); nx += normalize(rq + 1e-4) * cr.z * .8 * (exp(-(rr - 1.2) * (rr - 1.2) * 14.) - .8 * exp(-(rr - .8) * (rr - .8) * 14.)); c *= 1. - .35 * onda;
  let hue = 1. - surco * .5; let pie = 1. - .55 * exp(-max(1. - length(P / vec2f(39., 31.)), 0.) * 22.); let N = normalize(vec3f(nx.x, 1.35, nx.y)); 
  var so = solMontana(v.p + vec3f(0., .12, 0.), .0008, g) * solDragon(v.p + vec3f(0., .01, 0.), .0009, g, .0006);
  // con el sol tan bajo, hasta una pisada tiene sombra: se mira si algo más alto tapa el camino
  if (so > .01 && dist < 45.) { let dir = normalize(S.xz) ; let sube = S.y / length(S.xz); let l0 = log2(max(dist * .0016, 1.)); let h0 = select(alto(P2, l0), alto(P, l0), mz < .5); var t = 0.; let dp2 = vec2f(dir.x * .8 - dir.y * .6, dir.x * .6 + dir.y * .8) * .83;
    for (var i = 0; i < 7; i++) { let s = (f32(i) + g) * .034 + .012; let hh = select(alto(P2 + dp2 * s, l0), alto(P + dir * s, l0), mz < .5); t = max(t, (hh - h0) * .085 - s * sube); } so *= 1. - smoothstep(.0, .012, t) * .85 * smoothstep(45., 25., dist); }
  let oc = mix(.62, 1., smoothstep(.1, .6, h)) * pie * hue; let nl = sat(dot(N, S)); let rug = asienta(.88, dpdx(N), dpdy(N));
  var L = c * (ambiente(v.p, N) * oc + ESOL * nl * so); L += ESOL * brillo(N, V0, S, rug, vec3f(.035)) * so; L += c * luz * 1.6 + luz * surco * 1.1;
  let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;

// La cortina de luz que sube de cada círculo: un cilindro abierto que se deshace a la altura de la rodilla
export const CORTINA = /* wgsl */`
@group(2) @binding(0) var<uniform> Ci: array<vec4f, 9>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) u: vec2f, @location(2) @interpolate(flat) k: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  let c = Ci[n]; let e = array<vec2f, 6>(vec2f(0., 0.), vec2f(1., 0.), vec2f(1., 1.), vec2f(0., 0.), vec2f(1., 1.), vec2f(0., 1.))[i % 6u]; let a = (f32(i / 6u) + e.x) / 48. * 6.2831853; let al = mix(.55, 1.5, c.w); let p = vec3f(c.x + cos(a) * ${RADIO}, e.y * al, c.y + sin(a) * ${RADIO}); return V(M.vp * vec4f(p, 1.), p, vec2f(a, e.y), c.zw);
}
@fragment fn fs(v: V) -> Sale {
  let z = dot(v.p - M.cam.xyz, M.f.xyz); let cerca = smoothstep(0., .25, zEscena(v.s.xy) - z); if (zEscena(v.s.xy) < z) { discard; }
  let n = textureSampleLevel(tRui, sRep, vec3f(cos(v.u.x) * .5, sin(v.u.x) * .5, v.p.y * .35 - M.t.x * .16), 0.).b; let h = 1. - v.u.y; let a = v.k.x * pow(h, 2.6) * smoothstep(.25, .75, n + h * .3) * mix(.4, 1., cerca) * pow(abs(dot(normalize((M.cam.xyz - v.p) * vec3f(1., 0., 1.)), vec3f(cos(v.u.x), 0., sin(v.u.x)))), 1.5) * smoothstep(1., .55, v.u.y);
  return Sale(vec4f(vec3f(1., .52, .13) * a * .9, 0.), vec4f(vel(v.p, v.p), 0., 0.));
}`;

// Polvo de los golpes: bocanadas blandas que salen a ras de suelo y se frenan. Todo sale del segundo: no guarda nada.
export const POLVO = (n) => /* wgsl */`
@group(2) @binding(0) var<uniform> Go: array<vec4f, 16>;      // x, z, segundo, fuerza
const N = ${n}u;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) u: vec2f, @location(2) @interpolate(flat) k: vec4f, @location(3) @interpolate(flat) c: vec3f };
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  let G = Go[n / N]; let a = azar(n * 7u + 3u); let b = azar(n * 13u + 11u); let t = M.t.x - G.z - a.w * .05; var v: V; let dura = (1.6 + 2.2 * b.x) * sqrt(sqrt(max(G.w, .01))); if (G.w <= 0. || t <= 0. || t > dura) { v.s = vec4f(0., 0., -1., 1.); return v; }
  let e = array<vec2f, 6>(vec2f(-1., -1.), vec2f(1., -1.), vec2f(1., 1.), vec2f(-1., -1.), vec2f(1., 1.), vec2f(-1., 1.))[i]; let f = sqrt(G.w); let an = a.x * 6.2831853; let sube = b.y * b.y;
  let v0 = f * (2.2 + 3.4 * a.y) * mix(1., .35, sube); let fr = 3.2; let lejosV = v0 * (1. - exp(-fr * t)) / fr; let r0 = .25 * f; let alt = f * (.10 + 1.15 * sube) * (1. - exp(-2.6 * t)) + .10 * t * (.4 + b.z);
  let R = f * (.14 + .22 * a.z) * (1. + 1.9 * (1. - exp(-2.2 * t))); let c = vec3f(G.x + cos(an) * (r0 + lejosV) - .25 * t * b.w, alt + R * .35, G.y + sin(an) * (r0 + lejosV)); let giro = (a.z - .5) * 2.5 * (1. - exp(-t)) + an; let q = vec2f(e.x * cos(giro) - e.y * sin(giro), e.x * sin(giro) + e.y * cos(giro));
  v.p = c + (M.r.xyz * q.x + M.u.xyz * q.y) * R; v.u = e; v.c = c; v.k = vec4f(smoothstep(0., .06, t) * pow(1. - t / dura, 1.6), R, a.x, b.x); v.s = M.vp * vec4f(v.p, 1.); return v;
}
@fragment fn fs(v: V) -> Sale {
  let r = length(v.u); if (r > 1.) { discard; } let z = dot(v.p - M.cam.xyz, M.f.xyz); let hueco = zEscena(v.s.xy) - z; let blando = smoothstep(-v.k.y * .4, v.k.y * .5, hueco) * smoothstep(.3, 1.2, z);
  let n = textureSampleLevel(tRui, sRep, vec3f(v.u * .16 + v.k.zw * 5., v.k.z * 3.), 0.); let d = sat((1. - r) * 1.5 + (n.b - .5) * 2.4 - .32); let a = sat(d * v.k.x * .34) * blando; if (a < .003) { discard; }
  let Nn = normalize(M.r.xyz * v.u.x + M.u.xyz * v.u.y + normalize(M.cam.xyz - v.p) * sqrt(max(1. - r * r, .02))); let so = solMontana1(v.c + vec3f(0., .15, 0.)) * solDragon1(v.c); let mu = dot(normalize(v.p - M.cam.xyz), M.sol.xyz);
  let L = vec3f(.62, .45, .29) * (ambiente(v.c, Nn) * .9 + ESOL * so * (.10 + .32 * sat(dot(Nn, M.sol.xyz) * .5 + .5) + fase(mu, .55) * 1.1 * (1. - a)));
  return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z) * a, a), vec4f(vel(v.p, v.p), 0., a * .5));
}`;
