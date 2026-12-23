// Lo que se ve alrededor en los primeros planos: aquí no hay valle, solo la luz que daría. entorno(d, b) es lo que hay en la dirección d, más borroso cuanto mayor es b.
import { PINTADO } from '../../../motor/webgpu/pintado.wgsl.js';

const LUCES = /* wgsl */`
fn ambiente(p: vec3f, N: vec3f) -> vec3f { return luces(p, N); }
fn reflejo(p: vec3f, d: vec3f, rug: f32, momento: f32) -> vec3f { return entorno(d, clamp(rug * 1.5 + .06, .03, 1.)); }
`;

// Detrás de la cascada: por +x entra la luz a través del agua que cae, fría y a tiras; lo demás es roca a oscuras.
export const CUEVA = /* wgsl */`
fn entorno(d: vec3f, b: f32) -> vec3f {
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

// Al sol de la mañana, a contraluz: cielo dorado al fondo, bruma y paredes de roca desenfocadas.
export const MANANA = /* wgsl */`
fn entorno(d: vec3f, b: f32) -> vec3f {
  let s = .03 + b * .5; let y = d.y; let L = M.sol.xyz; let mu = sat(dot(d, L)); let cie = mix(vec3f(1.5, .92, .5), vec3f(.36, .47, .66), smoothstep(-.05, .75, y)) * (.55 + .9 * pow(mu, 3.));
  let w = textureSampleLevel(tRui, sRep, vec3f(atan2(d.z, d.x) * .42, .2, .8), 0.).b; let h = (w - .5) * .9 + .05; let roca = smoothstep(h + .06 + s, h - .06 - s, y);
  let bru = mix(vec3f(.05, .045, .042), vec3f(.62, .42, .27), sat(.35 + .5 * mu + .8 * (.1 - y) * mu)); return mix(cie, bru, roca * .93) + vec3f(26., 16., 7.5) * exp(-pow(distance(d, L) / (.09 + b * .55), 2.)) / (1. + b * 12.);
}
fn luces(p: vec3f, N: vec3f) -> vec3f { let k = sat(dot(N, normalize(vec3f(-.7, .45, .25))) * .5 + .5); return vec3f(.34, .35, .37) * k * k + vec3f(.42, .29, .18) * pow(sat(dot(N, M.sol.xyz) * .5 + .5), 2.) + vec3f(.07, .055, .045) * sat(-N.y); }
fn disco(uv: vec2f, c: vec2f, r: f32) -> f32 { let l = length((uv - c) * vec2f(M.tam.x / M.tam.y, 1.)); return smoothstep(r, r * .86, l) * (.62 + .5 * smoothstep(r * .5, r * .95, l)); }
fn telon(d: vec3f, uv: vec2f) -> vec3f {
  let nr = textureSampleLevel(tRui, sRep, vec3f(uv.x * .55 + .13, .2, .3), 0.).b; let n2 = textureSampleLevel(tRui, sRep, vec3f(uv.x * .8 + .4, .6, .1), 0.).b;
  let sol = distance(uv * vec2f(1.78, 1.), vec2f(.80, .20) * vec2f(1.78, 1.)); var c = mix(vec3f(2.6, 1.5, .72), vec3f(1.25, .86, .58), smoothstep(0., .9, sol)) + vec3f(14., 9., 4.4) * exp(-sol * sol * 60.) + vec3f(2.4, 1.3, .5) * exp(-sol * 3.5);
  c = mix(c, vec3f(.62, .39, .23) + vec3f(1.1, .6, .25) * exp(-sol * 3.), smoothstep(-.10, .12, uv.y - (.62 - .5 * nr))); c = mix(c, vec3f(.15, .10, .072) + vec3f(.5, .28, .12) * exp(-sol * 3.4), smoothstep(-.09, .11, uv.y - (1.02 - .62 * n2 - .22 * smoothstep(.45, 1., uv.x))));
  let ca = textureSampleLevel(tRui, sRep, vec3f(uv.x * .9, uv.y * .5 - M.t.x * .05, .5 + M.t.x * .02), 0.).b; c += vec3f(.55, .36, .2) * pow(ca, 2.4) * smoothstep(.25, 1., uv.y);
  for (var i = 0u; i < 34u; i++) { let r = azar(i + 7u); let y = fract(r.y + M.t.x * (.10 + .12 * r.w)); let te = .6 + .4 * sin(M.t.x * (3. + 5. * r.x) + r.z * 40.); c += vec3f(1.5, .92, .46) * .34 * r.w * te * disco(uv, vec2f(.30 + .75 * r.x, y * 1.2 - .1), .012 + .026 * r.z) * smoothstep(0., .25, y); }
  return c;
}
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
    c += entorno(R2, .22) * max(F * 1.25 - .012, 0.) * (.15 + .85 * smoothstep(-.02, .10, up)) + brillo(N, V0, L, .07, vec3f(.03)) * ESOL * PI * smoothstep(0., .05, up);
    let men = smoothstep(.055, .0, ba) + .6 * smoothstep(.03, 0., up); c += entorno(normalize(Rr + Y * .5), .2) * men * .22;      // la lágrima, donde el párpado toca el ojo
    return Sale(vec4f(c, 1.), vec4f(vel(v.p, v.q), 1., 1.));
}
@fragment fn fsParpado(v: V) -> Sale {
  let V0 = normalize(M.cam.xyz - v.p); let L = M.sol.xyz; var c = vec3f(0.); let g = v.uv.y * v.uv.y * 1.35; let x = mix(-1.75, 1.42, v.uv.x); let N0 = normalize(cross(dpdx(v.p), dpdy(v.p))); var N = select(-N0, N0, dot(N0, V0) > 0.);
  let fi = textureSampleLevel(tRui, sRep, v.d * 2.6, 0.); let q = vec2f(x * 7.5 + 1.1 * (fi.b - .5) + 2. * g, g * 11. + .9 * sin(x * 2.2) + 1.5 * (fi.b - .5)); let e = placas(q); let piel = smoothstep(.02, .12, g); let al1 = (e.x * .030 + fi.a * .008) * piel;
  let dx = dpdx(al1); let dy = dpdy(al1); let r1 = cross(dpdy(v.p), N); let r2 = cross(N, dpdx(v.p)); let det = dot(dpdx(v.p), r1); N = normalize(N * abs(det) - sign(det) * (dx * r1 + dy * r2) * O[6].w * 2.2);
  var col = mix(vec3f(.040, .046, .026), vec3f(.105, .088, .044), e.z * .7) * (.45 + .6 * sat(e.y * 4.)) * (.6 + .8 * fi.b); col = mix(vec3f(.030, .014, .012), col, piel); let oc = (.35 + .65 * smoothstep(0., .35, e.y)) * mix(.75, 1., piel); let rug = mix(.18, .34, piel * e.w);
  let so = solDragon(v.p + N * .01, .004, grano(v.s.xy), .003); c = col * (luces(v.p, N) * oc + ESOL * sat(dot(N, L)) * so); let F = (.04 + .96 * pow(1. - sat(dot(N, V0)), 5.)) * pow(1. - rug, 1.5) * 1.4;
  c += entorno(reflect(-V0, N), rug) * F * oc + brillo(N, V0, L, rug, vec3f(.045)) * ESOL * PI * so * oc; return Sale(vec4f(c, 1.), vec4f(vel(v.p, v.q), 1., 1.));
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

// Gotas de verdad, una a una: esferas que se estiran al caer y una que es un cubo. Cada una se corta con el rayo y dobla lo que hay detrás.
// G[i]: a = centro y tamaño; b = velocidad vertical, forma (0 gota, 1 cubo), giro, colgando
export const GOTAS = PINTADO + /* wgsl */`
struct Go { a: vec4f, b: vec4f, c: vec4f }; @group(2) @binding(0) var<storage, read> G: array<Go>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) @interpolate(flat) i: u32 };
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> V { let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.; let g = G[k]; let p = g.a.xyz + (normalize(M.r.xyz) * q.x + normalize(M.u.xyz) * q.y * 2.) * g.a.w * 2.; return V(M.vp * vec4f(p, 1.), p, k); }
fn rot(p: vec3f, g: f32) -> vec3f { let c = cos(g); let s = sin(g); let q = vec3f(c * p.x + s * p.z, p.y, c * p.z - s * p.x); let c2 = cos(g * .7 + .5); let s2 = sin(g * .7 + .5); return vec3f(q.x, c2 * q.y - s2 * q.z, s2 * q.y + c2 * q.z); }
fn sdf(p: vec3f, g: Go) -> f32 {
  if (g.b.y > .5) { let q = abs(rot(p, g.b.z)) - .70; return length(max(q, vec3f(0.))) + min(max(q.x, max(q.y, q.z)), 0.) - .11; }
  let es = g.b.x; var q = p; let cu = g.b.w; q.y /= 1. + es; let sub = max(q.y, 0.); let an = mix(1., mix(1., .30, sat(sub)), max(cu, es * .8)); return (length(vec3f(q.x / an, q.y, q.z / an)) - 1. + .035 * sin(p.y * 3. + g.c.x)) * .62;
}
fn arista(p: vec3f, g: Go) -> f32 { let q = abs(rot(p, g.b.z)); return smoothstep(.66, .77, q.x + q.y + q.z - max(q.x, max(q.y, q.z)) - min(q.x, min(q.y, q.z))); }
fn norm(p: vec3f, g: Go) -> vec3f { let e = vec2f(.006, -.006); return normalize(e.xyy * sdf(p + e.xyy, g) + e.yyx * sdf(p + e.yyx, g) + e.yxy * sdf(p + e.yxy, g) + e.xxx * sdf(p + e.xxx, g)); }
fn fondoDe(uv: vec2f, d: vec3f) -> vec3f { let e = entorno(d, .02); let k = smoothstep(.0, .06, uv.x) * smoothstep(1., .94, uv.x) * smoothstep(0., .06, uv.y) * smoothstep(1., .94, uv.y); return mix(e, textureSampleLevel(tCol, sFij, clamp(uv, vec2f(.001), vec2f(.999)), 0.).rgb, k * .55); }
@fragment fn fs(v: V) -> Sale {
  let g = G[v.i]; let D = normalize(v.p - M.cam.xyz); let ro = (M.cam.xyz - g.a.xyz) / g.a.w; let zc = dot(-ro, D); var t = max(zc - 3., 0.); var ok = false;
  for (var i = 0; i < 40; i++) { let d = sdf(ro + D * t, g); if (d < .002) { ok = true; break; } t += d; if (t > zc + 3.) { break; } } if (!ok) { discard; }
  let p = ro + D * t; let w = g.a.xyz + p * g.a.w; let z = dot(w - M.cam.xyz, M.f.xyz); if (zEscena(v.s.xy) < z) { discard; } let N = norm(p, g); var R = refract(D, N, 1. / 1.33); var s = .06; for (var i = 0; i < 28; i++) { let d = -sdf(p + R * s, g); if (d < .002) { break; } s += d; } let p2 = p + R * s; let N2 = -norm(p2, g); var R2 = refract(R, N2, 1.33); if (dot(R2, R2) < .1) { R2 = reflect(R, N2); }
  let uv = v.s.xy * M.tam.zw; let des = vec2f(dot(R2, normalize(M.r.xyz)), -dot(R2, normalize(M.u.xyz))) * vec2f(.42, .7) * mix(1., .55, g.b.y); var c = fondoDe(uv + des, R2) * vec3f(.80, .86, .88); let cu = g.b.y; let F = mix(.03, .10, cu) + .97 * pow(1. - sat(dot(-D, N)), mix(5., 3., cu));
  if (cu > .5) {      // en el cubo mandan las aristas: las de delante y, a través del agua, las de detrás
    let a1 = arista(p, g); let a2 = arista(p2, g); let cara = .5 + .5 * dot(N2, normalize(vec3f(.2, .8, .5))); c = c * mix(.42, 1.05, cara) + entorno(reflect(R, N2), .04) * .20;
    c = mix(c, c * .25 + vec3f(1.3, .85, .5) * pow(sat(dot(N2, M.sol.xyz) * .5 + .5), 4.), a2 * .8); c = mix(c, c * .3, a1) + vec3f(3.4, 2.2, 1.2) * a1 * pow(sat(dot(N, M.sol.xyz) * .5 + .55), 5.) + vec3f(.20, .17, .15) * a1;
  }
  c = mix(c, entorno(reflect(D, N), .02), F) + brillo(N, -D, M.sol.xyz, .10, vec3f(.03)) * ESOL * PI * 1.4 + brillo(-N2, R, M.sol.xyz, .16, vec3f(.10)) * ESOL * 2.;
  return Sale(vec4f(c, 1.), vec4f(vel(w, w - vec3f(0., g.c.y, 0.)), 1., 1.));
}`;
