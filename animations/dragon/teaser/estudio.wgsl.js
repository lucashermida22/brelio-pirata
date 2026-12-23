// Lo que se ve alrededor en los primeros planos: aquí no hay valle, solo la luz que daría. alrededor(d, b) es lo que hay en la dirección d, más borroso cuanto mayor es b.
import { PINTADO } from '../../../motor/webgpu/pintado.wgsl.js';

const LUCES = /* wgsl */`
fn ambiente(p: vec3f, N: vec3f) -> vec3f { return luces(p, N); }
fn reflejo(p: vec3f, d: vec3f, rug: f32, momento: f32) -> vec3f { return alrededor(d, clamp(rug * 1.5 + .06, .03, 1.)); }
`;

// Detrás de la cascada: por +x entra la luz a través del agua que cae, fría y a tiras; lo demás es roca a oscuras.
export const CUEVA = /* wgsl */`
fn alrededor(d: vec3f, b: f32) -> vec3f {
  let a = atan2(d.z, d.x); let y = d.y; let s = .04 + b * .6;
  let boca = smoothstep(1.05 + s, 1.05 - s, abs(a - .1) + .25 * y * y) * smoothstep(-.62 - s, -.62 + s, y) * smoothstep(.8 + s, .8 - s, y);
  let tira = mix(textureSampleLevel(tRui, sRep, vec3f(a * 1.9, y * .22 + M.t.x * .55, .3), 0.).b, .5, sat(b * 1.6)); let fina = mix(textureSampleLevel(tRui, sRep, vec3f(a * 5.7, y * .5 + M.t.x * .9, .7), 0.).a, .45, sat(b * 3.));
  let agua = vec3f(.50, .72, .95) * (.35 + 1.9 * tira * tira + .9 * fina * fina) * (.55 + .75 * smoothstep(-.5, .7, y)); let sol = vec3f(9., 5.6, 2.6) * exp(-pow(distance(d, normalize(vec3f(.72, .42, .5))) / (.13 + b * .5), 2.)) / (1. + b * 9.);
  return mix(vec3f(.010, .013, .017), agua * 1.5 + sol, boca);
}
fn luces(p: vec3f, N: vec3f) -> vec3f {      // la luz baila: el agua que cae hace de cristal
  let c = textureSampleLevel(tRui, sRep, vec3f(p.z * .55, p.y * .16 + M.t.x * .30, .2), 0.).b; let q = sat(dot(N, normalize(vec3f(.9, .38, .22))) * .62 + .38);
  return vec3f(.34, .47, .60) * q * q * (.35 + 1.5 * c * c) + vec3f(.012, .015, .02);
}
fn telon(d: vec3f, uv: vec2f) -> vec3f { let r = textureSampleLevel(tRui, sRep, vec3f(uv * vec2f(1.1, .8), .45), 0.); let t = textureSampleLevel(tRui, sRep, vec3f(uv.x * 1.7, uv.y * .12 - M.t.x * .5, .62), 0.).b; return vec3f(.018, .024, .031) * (.4 + 1.4 * r.b) + vec3f(.10, .15, .2) * pow(t, 3.) * smoothstep(.55, .05, uv.x) ; }
` + LUCES;

export const TELON = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), q); }
@fragment fn fs(v: V) -> Sale { let d = normalize(M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w); return Sale(vec4f(telon(d, v.s.xy * M.tam.zw), 1.), vec4f(0., 0., 0., 1.)); }`;

// El ojo de verdad: córnea que refleja lo de fuera, iris hundido detrás y dos párpados que se abren en almendra.
// O[0..2] matriz de la cabeza al mundo; O[3..5] la del fotograma anterior; O[6] centro y radio; O[7] abierto, pupila, segundo, dilata
export const GLOBO = /* wgsl */`
@group(1) @binding(0) var<uniform> O: array<vec4f, 8>;
const ADEL = vec3f(.9275, .0598, .3690); const LADO = vec3f(-.3696, 0., .9292); const ALTO = vec3f(.0556, .9982, .0221);      // hacia dónde mira, hacia el morro y hacia arriba
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) d: vec3f, @location(3) uv: vec2f };
fn al(p: vec3f) -> vec3f { return vec3f(dot(O[0], vec4f(p, 1.)), dot(O[1], vec4f(p, 1.)), dot(O[2], vec4f(p, 1.))); }
fn antes(p: vec3f) -> vec3f { return vec3f(dot(O[3], vec4f(p, 1.)), dot(O[4], vec4f(p, 1.)), dot(O[5], vec4f(p, 1.))); }
fn gira(d: vec3f) -> vec3f { return normalize(vec3f(dot(O[0].xyz, d), dot(O[1].xyz, d), dot(O[2].xyz, d))); }
const N1 = 72u; const N2 = 40u;
fn borde(x: f32, k: u32) -> f32 {      // hasta dónde llega cada párpado, en radianes desde el centro, según lo cerca que esté de la comisura
  let c = max(0., 1. - pow(abs(x - .12) / 1.12, 2.)); let c2 = max(0., 1. - pow(abs(x + .06) / 1.10, 2.)); let cierra = -.10 + .05 * x; let a = O[7].x; return select(mix(cierra, -.62 * pow(c2, .8) + .02, a), mix(cierra, .60 * pow(c, .72) - .02 + .10 * x, a), k == 1u); }
fn punto(uv: vec2f, k: u32) -> vec3f {      // 0 globo; 1 párpado de arriba; 2 el de abajo
  if (k == 0u) { let a = uv.x * 2. * PI; let b = uv.y * 1.75; return (ADEL * cos(b) + (LADO * cos(a) + ALTO * sin(a)) * sin(b)); }
  let x = mix(-1.75, 1.42, uv.x); let e = borde(x, k); let s = select(-1., 1., k == 1u); let y = e + s * uv.y * uv.y * 1.35; let g = uv.y * uv.y * 1.35;
  let r = 1.012 + .42 * smoothstep(-.75, -1.55, x) * smoothstep(0., .25, g) + .10 * smoothstep(-.02, .16, g) + .05 * smoothstep(.1, .5, g) + .022 * sin(g * 23. + 1.2 * sin(x * 3.)) * smoothstep(.12, .3, g) * smoothstep(1.2, .5, g); return (ADEL * cos(x) * cos(y) + LADO * sin(x) * cos(y) + ALTO * sin(y)) * r;
}
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> V {
  let c = i / 6u; let e = array<vec2u, 6>(vec2u(0u), vec2u(1u, 0u), vec2u(0u, 1u), vec2u(0u, 1u), vec2u(1u, 0u), vec2u(1u))[i % 6u]; let uv = vec2f(vec2u(c % N1, c / N1) + e) / vec2f(vec2u(N1, N2));
  let d = punto(uv, k); let l = O[6].xyz + d * O[6].w; var v: V; v.p = al(l); v.q = antes(l); v.d = d; v.uv = uv; v.s = M.vp * vec4f(v.p, 1.); return v;
}
fn fibra(a: f32, r: f32) -> f32 { let q = vec3f(cos(a), sin(a), 0.); let x = textureSampleLevel(tRui, sRep, q * .9 + vec3f(0., 0., r * .10), 0.).b; let y = textureSampleLevel(tRui, sRep, q * 2.3 + vec3f(.3, .1, r * .22 + x * .1), 0.).b; let z = textureSampleLevel(tRui, sRep, q * 5.1 + vec3f(.7, .2, r * .3), 0.).a; return x * .3 + y * .4 + z * .45; }
fn placas(p: vec2f) -> vec4f {      // escamas pequeñas: altura, distancia al borde y azar
  var a = 9.; var b = 9.; var id = vec2f(0.); let g = floor(p); for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let o = g + vec2f(f32(x), f32(y)); let h = fract(sin(vec2f(dot(o, vec2f(127.1, 311.7)), dot(o, vec2f(269.5, 183.3)))) * 43758.5453); let d = length(p - o - .5 - (h - .5) * .75); if (d < a) { b = a; a = d; id = h; } else if (d < b) { b = d; } } }
  let e = b - a; return vec4f(sqrt(sat(e * 1.7)), e, id);
}
@fragment fn fs(v: V) -> Sale {
    let V0 = normalize(M.cam.xyz - v.p); let L = M.sol.xyz; let A = gira(ADEL); let X = gira(LADO); let Y = gira(ALTO); var c = vec3f(0.);
    let n = normalize(v.d); let abu = smoothstep(.72, .55, length(vec2f(dot(n, LADO), dot(n, ALTO)))); let N = gira(normalize(n + ADEL * 0.25 * abu)); let R = refract(-V0, N, 1. / 1.35);
    // el iris es un disco hundido: se busca dónde lo corta el rayo ya doblado
    let P = gira(n); let dn = min(dot(R, A), -.05); let s = (.70 - dot(P, A)) / dn; let h = P + R * max(s, 0.); let ir = vec2f(dot(h, X), dot(h, Y)) / .70; let r = length(ir); let an = atan2(ir.y, ir.x);
    let pu = O[7].y; let py = abs(ir.y) / .80; let anc = pu * pow(max(0., 1. - py * py), .75) * (1. + .10 * (textureSampleLevel(tRui, sRep, vec3f(ir.y * 1.3, .2, .4), 0.).b - .5)); let pd = abs(ir.x) - anc; let ra = sat(r + .12 * (1. - sat(pd * 6.)));
    let f = fibra(an, r * 1.8 - pu); let f2 = pow(sat(f * 1.35 - .18), 1.6); var iris = mix(vec3f(.95, .50, .055), vec3f(.50, .115, .010), smoothstep(.22, .82, r + .22 * (f - .5))); iris *= .06 + 1.75 * f2 * f2; iris += vec3f(.9, .62, .12) * exp(-max(pd, 0.) * 13.) * (.12 + .7 * f2);
    let mo = textureSampleLevel(tRui, sRep, vec3f(ir * .8, .15), 0.); iris *= mix(1., .28, smoothstep(.60, .72, mo.a) * .8); iris = mix(iris, vec3f(.012, .007, .004), smoothstep(.66, .98, r)); iris = mix(iris, vec3f(.0015), smoothstep(.022, -.012, pd) * step(py, 1.));
    // la luz entra por la córnea y se junta en el lado contrario
    let cau = pow(sat(dot(normalize(vec3f(ir, .5)), normalize(vec3f(-dot(L, X), -dot(L, Y), .6)))), 5.); let luz = luces(v.p, N) * 1.5 + ESOL * sat(dot(N, L)) * .34 + ESOL * cau * .42;
    // los párpados dan sombra
    let x = asin(clamp(dot(n, LADO), -1., 1.)); let y = asin(clamp(dot(n, ALTO), -1., 1.)); let up = borde(x, 1u) - y; let ba = y - borde(x, 2u); let som = smoothstep(-.02, .30, up) * smoothstep(-.03, .12, ba);
    c = iris * luz * (.12 + .88 * som); let F = .025 + .975 * pow(1. - sat(dot(N, V0)), 5.); let Rr = reflect(-V0, N); let on = textureSampleLevel(tRui, sRep, n * 1.7, 0.).ba - .5; let R2 = normalize(Rr + (X * on.x + Y * on.y) * .035);
    c += alrededor(R2, .22) * max(F * 1.25 - .012, 0.) * (.15 + .85 * smoothstep(-.02, .10, up)) + brillo(N, V0, L, .07, vec3f(.03)) * ESOL * PI * smoothstep(0., .05, up);
    let men = smoothstep(.055, .0, ba) + .6 * smoothstep(.03, 0., up); c += alrededor(normalize(Rr + Y * .5), .2) * men * .22;      // la lágrima, donde el párpado toca el ojo
    return Sale(vec4f(c, 1.), vec4f(vel(v.p, v.q), 1., 1.));
}
@fragment fn fsParpado(v: V) -> Sale {
  let V0 = normalize(M.cam.xyz - v.p); let L = M.sol.xyz; var c = vec3f(0.); let g = v.uv.y * v.uv.y * 1.35; let x = mix(-1.75, 1.42, v.uv.x); let N0 = normalize(cross(dpdx(v.p), dpdy(v.p))); var N = select(-N0, N0, dot(N0, V0) > 0.);
  let fi = textureSampleLevel(tRui, sRep, v.d * 2.6, 0.); let q = vec2f(x * 7.5 + 1.1 * (fi.b - .5) + 2. * g, g * 11. + .9 * sin(x * 2.2) + 1.5 * (fi.b - .5)); let e = placas(q); let piel = smoothstep(.02, .12, g); let al1 = (e.x * .030 + fi.a * .008) * piel;
  let dx = dpdx(al1); let dy = dpdy(al1); let r1 = cross(dpdy(v.p), N); let r2 = cross(N, dpdx(v.p)); let det = dot(dpdx(v.p), r1); N = normalize(N * abs(det) - sign(det) * (dx * r1 + dy * r2) * O[6].w * 2.2);
  var col = mix(vec3f(.040, .046, .026), vec3f(.105, .088, .044), e.z * .7) * (.45 + .6 * sat(e.y * 4.)) * (.6 + .8 * fi.b); col = mix(vec3f(.030, .014, .012), col, piel); let oc = (.35 + .65 * smoothstep(0., .35, e.y)) * mix(.75, 1., piel); let rug = mix(.18, .34, piel * e.w);
  let so = solDragon(v.p + N * .01, .004, grano(v.s.xy), .003); c = col * (luces(v.p, N) * oc + ESOL * sat(dot(N, L)) * so); let F = (.04 + .96 * pow(1. - sat(dot(N, V0)), 5.)) * pow(1. - rug, 1.5) * 1.4;
  c += alrededor(reflect(-V0, N), rug) * F * oc + brillo(N, V0, L, rug, vec3f(.045)) * ESOL * PI * so * oc; return Sale(vec4f(c, 1.), vec4f(vel(v.p, v.q), 1., 1.));
}`;

// Láminas y gotas que pasan por delante, casi pegadas a la cámara: doblan lo que hay detrás.
export const VELO = PINTADO + /* wgsl */`
@group(2) @binding(0) var<uniform> A: vec4f;      // cuánta agua, segundo
struct V { @builtin(position) s: vec4f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { return V(vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1., 0., 1.)); }
fn lamina(p: vec2f) -> f32 { let t = A.y; let d = textureSampleLevel(tRui, sRep, vec3f(p.x * .8, p.y * .35 - t * .55, .2), 0.).b - .5; let a = textureSampleLevel(tRui, sRep, vec3f(p.x * 1.5 + d * .22, p.y * .13 - t * .85, .35 + t * .05), 0.).b; let b = textureSampleLevel(tRui, sRep, vec3f(p.x * 3.4 + d * .3, p.y * .24 - t * 1.25, .8), 0.).b; return a * .72 + b * .28; }
fn gota(p: vec2f, e: f32, vel: f32, s: f32) -> vec3f {      // hilos sueltos: desvío y luz
  let q = vec2f(p.x * e, p.y * e * .16 - A.y * vel); let g = floor(q); let h = azar(u32(i32(g.x) + 400) * 71u + u32(i32(g.y) + 4000) * 13u + u32(s)); if (h.x > .34) { return vec3f(0.); }
  let f = fract(q) - vec2f(.25 + .5 * h.y, .5); let l = length(f * vec2f(7., 1.5 + h.z)); let k = smoothstep(.62, .0, l); return vec3f(f.x * 7. * k, f.y * k, k * k * (.4 + .6 * h.w));
}
@fragment fn fs(v: V) -> Sale {
  let uv = v.s.xy * M.tam.zw; let p = uv * vec2f(M.tam.x / M.tam.y, 1.); let e = .004; let a = lamina(p); let gr = vec2f(lamina(p + vec2f(e, 0.)) - a, lamina(p + vec2f(0., e)) - a) / e; let um = mix(.72, .36, A.x); let k = smoothstep(um, um + .16, a);
  let g = gota(p, 8., 3.1, 3.) + gota(p + .37, 13., 4.2, 9.) * .7; let du = gr * .030 * k + g.xy * .035; var c = textureSampleLevel(tCol, sFij, clamp(uv - du, vec2f(.001), vec2f(.999)), 0.).rgb;
  if (k > .01) { var s = vec3f(0.); for (var i = 0; i < 6; i++) { let o = (f32(i) - 2.5) / 6. * .05 * k; s += textureSampleLevel(tCol, sFij, clamp(uv - du * (1. + .15 * f32(i)) + vec2f(0., o), vec2f(.001), vec2f(.999)), 0.).rgb; } c = mix(c, s / 6. * vec3f(.86, .95, 1.), k * .85); }
  let bri = pow(sat(gr.x * .10 * k + .02), 2.) * 2.2 + k * .012 + g.z * .10; c += vec3f(.62, .82, 1.) * bri * (.5 + .7 * (1. - uv.y)); let hay = max(k, step(.001, abs(g.x) + g.z)); if (hay < .01) { discard; } return Sale(vec4f(c, 1.), vec4f(0., 0., 1., 1.));
}`;

// De RGBE a luz de verdad.
export const PANORAMA = /* wgsl */`
@group(0) @binding(0) var a: texture_2d<f32>; @group(0) @binding(1) var sale: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) { let q = textureLoad(a, vec2i(g.xy), 0); textureStore(sale, g.xy, vec4f(q.rgb * exp2(round(q.a * 255.) - 128.), 1.)); }`;
