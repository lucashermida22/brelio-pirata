// Partículas: cálculo (nacer, volar, chocar, posarse), criba y pintado. Los emisores son datos: ver index.js.
export const PARTE = /* wgsl */`
struct Pa { p: vec4f, v: vec4f, q: vec4f, w: vec4f };      // sitio y edad (<0, no existe); velocidad y apoyo (0 aire, 1 suelo, 2 agua, 3 colgada); giro; velocidad de giro y vida
struct Em {
  a: vec4f,      // caída, freno de cara, freno de canto, freno del aire quieto
  b: vec4f,      // vida mínima, máxima, impulso al nacer, cuánto hereda de su fuente
  c: vec4f,      // tamaño mínimo, máximo, rebote, viento que la levanta
  d: vec4f,      // revoloteo: fuerza, tamaño; aleteo del pétalo; empujón del dragón
  e: vec4f,      // brillo propio, dibujo, nace en (0 caja, 1 suelo, 2 fuente, 3 bola, 4 puntos), parpadeo; en los cubos, segundos que tarda la gota en cuajar
  c0: vec4f,     // color, transparencia
  c1: vec4f,     // otro color, luz que la atraviesa
  m: vec4f,      // media caja, altura del agua
  n: vec4u,      // cuántas, pasos de un ciclo, primer paso, pasos que dura naciendo (0, siempre)
  o: vec4f,      // bandada: 1 sí; radio; semilla; al chocar: 0 se posa, 1 muere
};
fn gira(q: vec4f, v: vec3f) -> vec3f { let t = 2. * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
fn porQ(a: vec4f, b: vec4f) -> vec4f { return vec4f(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
fn rueda(w: vec3f, t: f32) -> vec4f { let l = length(w); if (l < 1e-5) { return vec4f(0., 0., 0., 1.); } return vec4f(w / l * sin(l * t * .5), cos(l * t * .5)); }
`;
export const AZAR = /* wgsl */`
fn azar(n: u32) -> vec4f { var v = vec4u(n, n * 1664525u + 1013904223u, n ^ 0x9e3779b9u, n * 0x85ebca6bu); v = v * 1664525u + 1013904223u; v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z; v ^= v >> vec4u(16u); v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z; return vec4f(v) / 4294967295.; }
`;

// Un paso fijo. El estado sale solo del número de la partícula y de los pasos desde que nació.
export const MUEVE = (viento, dt) => PARTE + AZAR + viento + /* wgsl */`
struct Paso { k: vec4i, c: vec4f, f0: vec4f, f1: vec4f, dr: vec4f };      // paso; centro de la caja; fuente antes y ahora; dragón y si existe
@group(0) @binding(0) var<uniform> S: Paso;
@group(0) @binding(1) var<uniform> E: Em;
@group(0) @binding(2) var<storage, read_write> P: array<Pa>;
@group(0) @binding(3) var tAlt: texture_2d<f32>;
@group(0) @binding(4) var<uniform> Z: vec4f;      // esquina del mapa de alturas y metros por casilla; si hay
@group(0) @binding(5) var<storage, read> Pt: array<vec4f>;      // sitios fijos
const DT = ${dt.toFixed(8)};
fn altura(p: vec2f) -> f32 {
  if (Z.w < .5) { return -1e5; } let q = (p - Z.xy) / Z.z - .5; let n = vec2i(textureDimensions(tAlt)); let i = vec2i(floor(q)); if (any(i < vec2i(0)) || any(i >= n - 1)) { return -1e5; } let f = fract(q);
  return mix(mix(textureLoad(tAlt, i, 0).r, textureLoad(tAlt, i + vec2i(1, 0), 0).r, f.x), mix(textureLoad(tAlt, i + vec2i(0, 1), 0).r, textureLoad(tAlt, i + 1, 0).r, f.x), f.y);
}
fn cuesta(p: vec2f) -> vec3f { let e = Z.z; return normalize(vec3f(altura(p - vec2f(e, 0.)) - altura(p + vec2f(e, 0.)), 2. * e, altura(p - vec2f(0., e)) - altura(p + vec2f(0., e)))); }
fn nace(i: u32, ciclo: u32) -> Pa {
  let s = i * 5u + ciclo * 7919u + u32(E.o.z) * 104729u; let h = azar(s); let g = azar(s + 1u); let j = azar(s + 2u); var o: Pa; var r = g.xyz * 2. - 1.; let l = length(r); if (E.e.z > 2.5 || E.o.x > .5) { r = r / max(l, 1e-3) * pow(g.w, .333); }
  var p = S.c.xyz + r * E.m.xyz; let vf = (S.f1.xyz - S.f0.xyz) / DT;
  if (E.e.z > 1.5 && E.e.z < 2.5) { p = mix(S.f0.xyz, S.f1.xyz, h.x) + r / max(l, 1.) * E.m.xyz; }
  let di = normalize(j.xyz * 2. - 1. + vec3f(0., .001, 0.)); o.v = vec4f(di * E.b.z * (.3 + .7 * j.w) + vf * E.b.w, 0.);
  if (E.e.z > 3.5) { p = Pt[i % arrayLength(&Pt)].xyz; }
  let y = max(altura(p.xz), E.m.w); var ap = 0.; if (E.e.z > 3.5 && E.c.w < 1e5) { ap = 3.; o.v = vec4f(0.); } if (E.e.z > .5 && E.e.z < 1.5) { p.y = y + .012; ap = select(1., 2., y <= E.m.w); o.v = vec4f(0.); }
  let vida = mix(E.b.x, E.b.y, h.y); o.p = vec4f(p, 0.); if (p.y < y) { o.p.w = -1.; }
  o.v.w = ap; o.q = normalize(j * 2. - 1.); if (ap > .5) { o.q = normalize(vec4f((h.z - .5) * .3, j.x * 2. - 1., (h.w - .5) * .3, j.y * 2. - 1.)); }
  o.w = vec4f((g.xyz - .5) * select(9., 0., E.e.y == 6.), vida); return o;
}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x; if (i >= E.n.x) { return; }
  if (E.o.x > .5 && S.k.y == 1) { P[i] = nace(i, 0u); return; }      // la bandada no muere: tras un salto vuelve a su sitio en pocos segundos
  // en qué paso le toca nacer: con enteros, para que salga siempre el mismo
  let ci = i32(E.n.y); let h0 = azar(i * 5u + u32(E.o.z) * 104729u + 3u); var ed = 0; var ciclo = 0u;
  if (E.o.x > .5) { ed = 1; } else if (E.n.w == 0u) { let a = S.k.x - i32(floor(h0.x * f32(ci))) + ci * 64; ed = a % ci; ciclo = u32(a / ci); } else { ed = S.k.x - i32(E.n.z) - i32(floor(h0.x * f32(E.n.w))); }
  if (ed == 0) { var x = nace(i, ciclo); if (S.k.z == 1) { x.p.w = -1.; } P[i] = x; return; }
  var a = P[i]; if (ed < 0 || (S.k.y == 1)) { a.p.w = -1.; P[i] = a; return; } if (a.p.w < 0.) { return; }
  let T = f32(S.k.x) * DT; a.p.w += DT; if (a.p.w > a.w.w && E.o.x < .5) { a.p.w = -1.; P[i] = a; return; }
  let h = azar(i * 5u + ciclo * 7919u + u32(E.o.z) * 104729u + 4u); var p = a.p.xyz; var v = a.v.xyz; var w = viento(p, S.k.x, T);
  let farol = E.e.y == 6.; if (farol) { a.w = vec4f(mix(a.w.xyz, w - v, .16), a.w.w); }      // el farolillo se inclina con el aire
  if (a.v.w > .5) {      // apoyada: espera a que el aire la levante
    let f = length(w.xz) + max(w.y, 0.) * .5; if (f > E.c.w * (.7 + .8 * h.x)) { a.v = vec4f(w * .35 + vec3f(0., min(f * .28, 5.), 0.), 0.); if (!farol) { a.w = vec4f((h.yzw - .5) * 24., a.w.w); } a.p = vec4f(p + vec3f(0., .03, 0.), a.p.w); }
    else if (a.v.w > 1.5 && a.v.w < 2.5) { let d = vec3f(w.x, 0., w.z) * .12; a.v = vec4f(d, 2.); a.p = vec4f(p + d * DT, a.p.w); }
    P[i] = a; return;
  }
  if (E.d.x > 0.) { w += textureSampleLevel(tRemo, sRemo, p / E.d.y + h.xyz * 3. + vec3f(0., T * .05, 0.), 0.).xyz * E.d.x; }
  if (E.o.x > .5) {      // pájaros: siguen a la bandada, cada uno a su aire, y huyen del dragón
    let g = h.x * 6.2832 + T * (.35 + .5 * h.y); let R = E.o.y * (.35 + .8 * h.z); let on = textureSampleLevel(tRemo, sRemo, vec3f(h.w, T * .035, h.y * .3), 0.).xyz;
    let me = S.f1.xyz + vec3f(cos(g) * R, (h.w - .5) * R * .7, sin(g) * R) + on * R * .5; var ob = (me - p) * .7 + (S.f1.xyz - S.f0.xyz) / DT; let lo = length(ob); ob *= min(1., (12. + 5. * h.y) / max(lo, .01)); 
    let dd = p - S.dr.xyz; let l = length(dd); if (S.dr.w > .5 && l < 48.) { ob += dd / max(l, 1.) * (48. - l) * .75 * E.d.w + vec3f(0., (48. - l) * .1, 0.); }
    var ac = (ob - v) * 1.9 + (w - aire.base.xyz) * .5; let la = length(ac); ac *= min(1., 30. / max(la, .01)); v += ac * DT; let lv = length(v); v *= clamp(lv, 6., 24.) / max(lv, .01);
    let y = altura(p.xz) + 3.; if (p.y < y) { v.y = max(v.y, 5.); } a.p = vec4f(p + v * DT, a.p.w); a.v = vec4f(v, 0.); P[i] = a; return;
  }
  // una lámina frena mucho de cara y poco de canto: de ahí salen el vaivén y las vueltas
  let u = w - v; let s = length(u); let n = gira(a.q, vec3f(0., 1., 0.)); let kn = (E.a.y * s + E.a.w) * DT; let kt = (E.a.z * s + E.a.w) * DT; let gr = vec3f(0., -E.a.x * DT, 0.);
  let vn = dot(v, n); let wn = dot(w, n); let gn = dot(gr, n); let v1 = (vn + gn + kn * wn) / (1. + kn); let v2 = (v - vn * n + gr - gn * n + kt * (w - wn * n)) / (1. + kt); v = v1 * n + v2;
  if (E.d.z > 0.) {
    let uu = u / max(s, 1e-3); var om = a.w.xyz; let k = min(E.d.z * s * s, 260.); let eje = gira(a.q, normalize(vec3f(h.y - .5, .15, h.z - .5)));
    om += (cross(n, uu) * dot(n, uu) * k * (.6 + .8 * h.x) + eje * min(s * s, 30.) * (h.w - .35) * 9. + (textureSampleLevel(tRemo, sRemo, p * .9 + h.xyz, 0.).xyz) * min(s, 5.) * 14.) * DT; om *= exp(-DT * 2.6); let l = length(om); om *= min(1., 26. / max(l, 1e-3));
    a.q = normalize(porQ(rueda(om, DT), a.q)); a.w = vec4f(om, a.w.w);
  }
  var q = p + v * DT; let suelo = altura(q.xz);
  if (q.y < E.m.w && suelo < E.m.w) { if (E.o.w > .5) { a.p.w = -1.; } q.y = E.m.w + .01; v = vec3f(0.); a.v.w = 2.; a.q = normalize(vec4f(a.q.x * .06, a.q.y, a.q.z * .06, a.q.w)); a.w = vec4f(0., 0., 0., a.w.w); }
  else if (q.y < suelo) {
    if (E.o.w > .5) { a.p.w = -1.; } let N = cuesta(q.xz); let c = dot(v, N); if (c < 0.) { v = (v - N * c) * .62 - N * c * E.c.z; }
    if (suelo - q.y > 1.6) { q = p + v * DT; } else { q.y = suelo + .012; }      // contra una pared, se aparta; en el suelo, se queda encima
    a.w = vec4f(a.w.xyz * .6, a.w.w);
    if (N.y > .55 && length(v) < .55 + E.a.x * DT) { v = vec3f(0.); a.v.w = 1.; a.w = vec4f(0., 0., 0., a.w.w); let ey = 2. * atan2(a.q.y, a.q.w); a.q = normalize(porQ(normalize(vec4f(cross(vec3f(0., 1., 0.), N), 1. + N.y)), vec4f(0., sin(ey * .5), 0., cos(ey * .5)))); }
  }
  a.p = vec4f(q, a.p.w); a.v = vec4f(v, a.v.w); P[i] = a;
}`;

// Aparta lo que no sale en la imagen y separa lo grande (con forma) de lo pequeño (un rombo).
export const CRIBA = PARTE + AZAR + /* wgsl */`
struct Ve { cam: vec4f, f: vec4f, r: vec4f, u: vec4f, k: vec4f };      // k: lo que falta para el paso, alto en puntos, umbral
struct Ar { nc: u32, c: atomic<u32>, a: u32, b: u32, nl: u32, l: atomic<u32>, d: u32, e: u32 };
@group(0) @binding(0) var<uniform> C: Ve;
@group(0) @binding(1) var<uniform> E: Em;
@group(0) @binding(2) var<storage, read> P: array<Pa>;
@group(0) @binding(3) var<storage, read_write> L: array<u32>;
@group(0) @binding(4) var<storage, read_write> A: Ar;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x; if (i >= E.n.x) { return; } let a = P[i]; if (a.p.w < 0.) { return; } let d = a.p.xyz - a.v.xyz * C.k.x - C.cam.xyz; let z = dot(d, C.f.xyz); let h = azar(i * 5u + 11u); let t = mix(E.c.x, E.c.y, h.x * h.x); let r = t * 6.;
  if (z < .35 || abs(dot(d, C.r.xyz)) > z * C.r.w + r || abs(dot(d, C.u.xyz)) > z * C.u.w + r) { return; }
  let px = t / z / C.u.w * C.k.y; let mota = E.e.y < 1.5; if (!mota) { let m = px / .55; if (m < 1. && h.y > m * m) { return; } }      // lo que no llega a un punto: menos y del tamaño de un punto
  if (!mota && px > C.k.z) { L[atomicAdd(&A.c, 1u)] = i; } else { L[E.n.x - 1u - atomicAdd(&A.l, 1u)] = i; }
}`;

const LEE = /* wgsl */`
struct Vi { k: vec4f };      // lo que falta para el paso, segundo
@group(2) @binding(0) var<storage, read> P: array<Pa>; @group(2) @binding(1) var<storage, read> L: array<u32>; @group(2) @binding(2) var<uniform> E: Em; @group(2) @binding(3) var<uniform> K: Vi;
fn alba(p: vec3f, n: u32) -> vec3f { let h = azar(n * 5u + 12u); return mix(E.c0.rgb, E.c1.rgb, h.x) * (.75 + .5 * h.y); }
fn vida(a: Pa) -> f32 { if (E.o.x > .5) { return 1.; } let e = a.p.w - K.k.x; return sat(e * 3.) * sat((a.w.w - e) * 1.6); }
`;

// Con cuerpo: pétalo, hoja, cubo, pájaro y farolillo. Tapan, reciben sombra y dan su movimiento al suavizado.
export const CUERPO = (viva) => PARTE + LEE + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) n: vec3f, @location(1) @interpolate(flat) c: vec3f, @location(2) @interpolate(flat) so: vec2f, @location(3) p: vec3f, @location(4) m: vec2f, @location(5) uv: vec2f };
struct Fo { p: vec3f, n: vec3f, uv: vec2f };
fn lamina(iv: u32, hoja: bool, comba: f32) -> Fo {      // 2 × 3 cuadros que ya tienen la silueta: no hay que recortar nada
  let c = iv / 6u; let e = array<vec2u, 6>(vec2u(0u, 0u), vec2u(1u, 0u), vec2u(1u, 1u), vec2u(0u, 0u), vec2u(1u, 1u), vec2u(0u, 1u))[iv % 6u]; let x = f32(c % 2u + e.x) - 1.; let j = c / 2u + e.y; let y = f32(j) / 3.; var o: Fo;
  var an = array<f32, 4>(.10, .74, .86, .34)[j]; var yy = y; if (hoja) { an = array<f32, 4>(.05, .62, .46, 0.)[j]; } else if (j == 3u && x == 0.) { yy = .9; }      // el pétalo, con su muesca
  let z = select(comba * (x * x * .30 * an + (y - .45) * (y - .45) * .9), abs(x) * an * .42 * comba - (y - .5) * (y - .5) * .7 * comba, hoja); o.p = vec3f(x * an, z, yy * 2. - 1.); o.uv = vec2f(x, y);
  o.n = normalize(vec3f(-select(comba * x * .6, sign(x + .0001) * .42 * comba, hoja), 1., -select(comba * (y - .45) * .9, -(y - .5) * .7 * comba, hoja))); return o;
}
fn cubo(iv: u32) -> Fo { let c = iv / 6u; let e = array<vec2f, 6>(vec2f(-1., -1.), vec2f(1., -1.), vec2f(1., 1.), vec2f(-1., -1.), vec2f(1., 1.), vec2f(-1., 1.))[iv % 6u]; let s = select(-1., 1., (c & 1u) == 1u); let q = vec3f(e * vec2f(s, 1.), s); var o: Fo; o.uv = e; let k = c >> 1u; o.p = select(select(q.yzx, q.zxy, k == 1u), q, k == 0u); let n = vec3f(0., 0., s); o.n = select(select(n.yzx, n.zxy, k == 1u), n, k == 0u); return o; }
fn ave(iv: u32, bate: f32) -> Fo {      // cuerpo en huso y dos alas de dos tramos
  var o: Fo; o.uv = vec2f(0.); o.n = vec3f(0., 1., 0.);
  if (iv < 12u) { let t = iv / 3u; let k = iv % 3u; let a = f32(t) * 1.5708; let b = a + 1.5708; let pi = vec3f(0., 0., 1.); let pa = vec3f(cos(a) * .13, sin(a) * .11, .15); let pb = vec3f(cos(b) * .13, sin(b) * .11, .15); o.p = select(select(pb, pa, k == 1u), vec3f(0., .02, select(-1.1, .75, k == 0u)), k == 0u); o.n = normalize(vec3f(cos(a + .785), sin(a + .785), .2)); if (k == 0u) { o.p = pi * .72; } return o; }
  let j = iv - 12u; if (j >= 18u) { let k = j - 18u; o.p = array<vec3f, 6>(vec3f(-.13, 0., .15), vec3f(.13, 0., .15), vec3f(0., 0., -.95), vec3f(-.05, 0., -.7), vec3f(.18, 0., -1.15), vec3f(-.18, 0., -1.15))[k]; return o; }
  let l = select(-1., 1., j >= 9u); let k = j % 9u; let x = array<vec2f, 9>(vec2f(.08, .32), vec2f(.85, .42), vec2f(.08, -.22), vec2f(.85, .42), vec2f(.8, -.05), vec2f(.08, -.22), vec2f(.85, .42), vec2f(1.95, -.12), vec2f(.8, -.05))[k];
  let d = max(x.x - .85, 0.); let c = min(x.x, .85); let g = bate; let g2 = bate * .55 - .25; o.p = vec3f(l * (c * cos(g) + d * cos(g2)), c * sin(g) + d * sin(g2), x.y); o.n = normalize(vec3f(-l * sin(g), cos(g), 0.)); return o;
}
fn farolillo(iv: u32) -> Fo {      // papel en ocho gajos y tres alturas, más estrecho arriba y abajo
  let c = iv / 6u; let e = array<vec2u, 6>(vec2u(0u, 0u), vec2u(1u, 0u), vec2u(1u, 1u), vec2u(0u, 0u), vec2u(1u, 1u), vec2u(0u, 1u))[iv % 6u]; let a = f32(c % 8u + e.x) * .7854; let y = f32(c / 8u + e.y) / 3.; let q = y * 2. - 1.; let an = .52 + .38 * sqrt(max(0., 1.02 - q * q)); var o: Fo; o.p = vec3f(cos(a) * an, q * 1.15, sin(a) * an); o.n = normalize(vec3f(cos(a), q * .55, sin(a))); o.uv = vec2f(a, y); return o;
}
@vertex fn vs(@builtin(vertex_index) iv: u32, @builtin(instance_index) ii: u32) -> V {
  let cerca = ${viva}; let i = select(L[E.n.x - 1u - min(ii, E.n.x - 1u)], L[ii], cerca); let a = P[i]; let h = azar(i * 5u + 11u); let g = azar(i * 5u + 13u); let c = a.p.xyz - a.v.xyz * K.k.x; let dib = E.e.y; var t = mix(E.c.x, E.c.y, h.x * h.x) * vida(a); let z = max(dot(c - M.cam.xyz, M.f.xyz), .1);
  t = max(t, .55 * z * M.u.w * 2. * M.tam.w); var o: V; var f: Fo; var q = porQ(rueda(a.w.xyz, -K.k.x), a.q); var qa = porQ(rueda(a.w.xyz, -K.k.x - M.t.z), a.q); var fa: Fo;
  if (dib == 5.) {
    let ad = normalize(a.v.xyz + vec3f(1e-4)); let de = normalize(cross(vec3f(0., 1., 0.), ad)); let ar = cross(ad, de); let fr = 6. + 5. * g.x; let pl = smoothstep(-.45, .35, sin(M.t.y * (.5 + g.y) + g.z * 6.28) + ad.y * 2.2); let fa0 = M.t.y * fr * 2.2 + g.w * 6.28;
    let b0 = mix(.16, sin(fa0) * .85 + .1, pl); let b1 = mix(.16, sin(fa0 - M.t.z * fr * 2.2) * .85 + .1, pl); if (cerca) { f = ave(iv, b0); fa = ave(iv, b1); } else { let r = array<vec3f, 6>(vec3f(-1.7, .8 * b0, 0.), vec3f(0., 0., .5), vec3f(0., 0., -.4), vec3f(1.7, .8 * b0, 0.), vec3f(0., 0., -.4), vec3f(0., 0., .5))[iv]; f.p = r; f.n = vec3f(0., 1., 0.); fa = f; }
    let p = c + (de * f.p.x + ar * f.p.y + ad * f.p.z) * t; let pa = c - a.v.xyz * M.t.z + (de * fa.p.x + ar * fa.p.y + ad * fa.p.z) * t; o.p = p; o.n = de * f.n.x + ar * f.n.y + ad * f.n.z; o.m = vel(p, pa);
  } else if (dib == 6.) {
    if (cerca) { f = farolillo(iv); } else { let q6 = array<vec2f, 6>(vec2f(-.85, -1.), vec2f(.85, -1.), vec2f(.85, 1.), vec2f(-.85, -1.), vec2f(.85, 1.), vec2f(-.85, 1.))[iv]; f.p = vec3f(0.); f.n = -M.f.xyz; f.uv = vec2f(.4, q6.y * .5 + .5); fa.p = vec3f(q6, 0.); }
    let up = normalize(vec3f(0., 1., 0.) - vec3f(a.w.x, 0., a.w.z) * select(-.05, .075, a.v.w > 2.5)); let gg = g.x * 6.28; let e1 = normalize(cross(up, vec3f(cos(gg), 0., sin(gg)))); let e2 = cross(e1, up);
    var p = c + (e1 * f.p.x + up * f.p.y + e2 * f.p.z) * t; if (!cerca) { p = c + (M.r.xyz * fa.p.x + M.u.xyz * fa.p.y) * t; } o.p = p; o.n = select(f.n, e1 * f.n.x + up * f.n.y + e2 * f.n.z, cerca); o.m = vel(p, p - a.v.xyz * M.t.z);
  } else {
    if (dib == 4.) { if (cerca) { f = cubo(iv); } else { f = cubo(iv % 6u + 24u); } } else if (cerca) { f = lamina(iv, dib == 3., .5 + g.x); } else { f.p = array<vec3f, 6>(vec3f(0., 0., -1.), vec3f(.75, 0., .1), vec3f(0., 0., 1.), vec3f(0., 0., -1.), vec3f(0., 0., 1.), vec3f(-.75, 0., .1))[iv]; f.n = vec3f(0., 1., 0.); f.uv = vec2f(f.p.x, f.p.z * .5 + .5); }
    let cu = select(1., smoothstep(E.e.w * .5, E.e.w, a.p.w - K.k.x), dib == 4. && E.e.w > 0.);      // gota estirada que cuaja en cubo
    if (cu < 1.) { let vv = length(a.v.xyz); let ax = a.v.xyz / max(vv, .01); var q2 = gira(q, normalize(f.p)) * .8; q2 += ax * dot(ax, q2) * min(vv * .22, 1.6); let q3 = mix(q2, gira(q, f.p), cu); o.p = c + q3 * t; o.n = normalize(mix(gira(q, normalize(f.p)), gira(q, f.n), cu)); o.m = vel(o.p, o.p - a.v.xyz * M.t.z); }
    else { let p = c + gira(q, f.p) * t; o.p = p; o.n = gira(q, f.n); o.m = vel(p, c - a.v.xyz * M.t.z + gira(qa, f.p) * t); }
  }
  o.s = M.vp * vec4f(o.p, 1.); o.uv = f.uv; o.c = alba(c, i); let gr = f32(i % 5u) * .2; o.so = vec2f(solMontana1(c + vec3f(0., .25, 0.)) * solDragon1(c + M.sol.xyz * .3), gr); return o;
}
@fragment fn fs(v: V, @builtin(front_facing) cara: bool) -> Sale {
  let V0 = normalize(M.cam.xyz - v.p); var N = normalize(v.n); if (E.e.y != 4. && dot(N, V0) < 0.) { N = -N; } let ndl = dot(N, M.sol.xyz); var c = v.c; let dib = E.e.y;
  if (dib == 2.) { c *= mix(vec3f(1., .62, .70), vec3f(1.), smoothstep(-.02, .5, v.uv.y)) * (.92 + .08 * cos(v.uv.x * 22.)); } if (dib == 3.) { c *= 1. - .35 * smoothstep(.12, .0, abs(v.uv.x)) + .12 * sin(v.uv.y * 26. + abs(v.uv.x) * 9.); }
  let hem = N.y * .5 + .5; let am = mix(vec3f(.26, .27, .25), vec3f(.60, .74, .96), hem) * .8 * factorInd(); let mu = sat(dot(-V0, M.sol.xyz)); let so = v.so.x;
  var L = c * (am + ESOL * sat(ndl) * so); let tr = E.c1.w; L += c * c / max(lum(c), .05) * tr * (ESOL * sat(-ndl * .9 + .1) * so * (.75 + 1.3 * mu * mu * mu * mu) + am * .45); L += brillo(N, V0, M.sol.xyz, .42, vec3f(.035)) * ESOL * PI * so * .5;
  if (dib == 4. && E.e.w > 0.) { let F = .04 + .96 * pow(1. - sat(dot(N, V0)), 5.); L = mix(L, cielo(reflect(-V0, N), 2.), F * .8); L += brillo(N, V0, M.sol.xyz, .12, vec3f(.03)) * ESOL * PI * so * .6; }      // cubo de agua
  if (dib == 6.) { let y = v.uv.y; let lla = .78 + .22 * sin(M.t.y * 9. + v.c.x * 90.) * sin(M.t.y * 5.3 + v.c.y * 70.); let co = 1. - .35 * smoothstep(.75, 1., abs(sin(y * 28.))); let tapa = smoothstep(.0, .05, y) * smoothstep(1., .95, y); L = L * .5 + v.c * E.e.x * lla * co * (.30 + 1.1 * exp(-pow((y - .34) * 2.6, 2.))) * mix(.45, 1., sat(dot(N, V0))) * mix(.04, 1., tapa); }
  else { L += c * E.e.x; }
  let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(v.m, 0., 1.));
}`;

// Sin cuerpo: motas, copos, brasas, chispas y luciérnagas. Un punto que se estira con su movimiento.
export const MOTA = PARTE + LEE + /* wgsl */`
@group(1) @binding(1) var tPro: texture_depth_2d;      // lo opaco, para no pintar encima
fn zEscena(s: vec2f) -> f32 { let n = M.cam.w; let f = M.f.w; return f * n / (textureLoad(tPro, vec2i(s), 0) * (f - n) + n); }
struct V { @builtin(position) s: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) c: vec4f, @location(2) z: f32, @location(3) @interpolate(flat) k: vec2f, @location(4) @interpolate(flat) m: vec2f };
@vertex fn vs(@builtin(vertex_index) iv: u32, @builtin(instance_index) ii: u32) -> V {
  var o: V; o.s = vec4f(0., 0., -1., 1.); let i = L[E.n.x - 1u - min(ii, E.n.x - 1u)]; let a = P[i]; let h = azar(i * 5u + 11u); let g = azar(i * 5u + 13u); let p = a.p.xyz - a.v.xyz * K.k.x; let z = dot(p - M.cam.xyz, M.f.xyz); if (z < .35) { return o; }
  let co = vec2f(f32(iv & 1u), f32(iv >> 1u)) * 2. - 1.; let t = mix(E.c.x, E.c.y, h.x * h.x); let px = t / z / M.u.w * M.tam.y * .5; var al = E.c0.w * vida(a); let e = a.p.w - K.k.x; let vi = sat(e / a.w.w);
  // desenfoque de lo muy cercano: se abre y se aclara
  let foco = max(0., 3.2 / z - .55) * .0035 * M.tam.y; let an = max(px + foco, 1.15); al *= min(1., (px * px) / (an * an) * select(1., 1.8, E.e.x > 0.));
  let A = M.vp * vec4f(p, 1.); let B = M.vp * vec4f(p - a.v.xyz * max(M.t.w, 1e-4) * .55, 1.); var d = (A.xy / A.w - B.xy / max(B.w, .1)) * M.tam.xy * .5; let l = min(length(d), 90.); let di = select(vec2f(0., 1.), d / max(length(d), 1e-4), l > .05); let pe = vec2f(-di.y, di.x);
  al *= min(1., an * 2.2 / (an * 2. + l) + .12); let halo = select(1., 3.2, E.e.y == 1.); let des = pe * co.x * an * halo + di * (co.y * (an * halo + l * .5) - l * .5);
  if (al < .003) { return o; } o.s = vec4f(A.xy + des * 2. * M.tam.zw * A.w, A.zw); o.uv = co; o.z = z; o.k = vec2f(E.e.y, max(t * 3., .15));
  let mu = dot(normalize(p - M.cam.xyz), M.sol.xyz); let so = solMontana1(p) * solDragon1(p + M.sol.xyz * .2); let c = alba(p, i); var L0 = c * (ESOL * PI * so * (fase(mu, .72) * .75 + fase(mu, 0.) * .5) + vec3f(.55, .68, .9) * factorInd() * .5);
  var br = E.e.x; if (E.e.w > 0.) { let f = M.t.y * E.e.w * (.7 + .6 * g.x) + g.y * 6.28; if (E.e.y == 1.) { br *= pow(sat(sin(f) * .5 + .5), 3.) * 1.4 + .03; } else { br *= .55 + .45 * sin(f * 5.) * sin(f * 3.1 + g.z); } }
  if (br > 0.) { let en = br * pow(1. - vi, select(1.4, 0., E.e.y == 1.)); L0 += mix(c, c * c * vec3f(1., .45, .2), select(vi, 0., E.e.y == 1.)) * en; }
  let bb = bruma(o.s.xy / o.s.w * vec2f(.5, -.5) + .5, z); o.c = vec4f(L0 * bb.a + bb.rgb, al); o.m = (A.xy / A.w - (M.vpP * vec4f(p - a.v.xyz * M.t.z, 1.)).xy / max((M.vpP * vec4f(p - a.v.xyz * M.t.z, 1.)).w, .1)) * vec2f(.5, -.5); return o;
}
@fragment fn fs(v: V) -> Sale {
  let r2 = dot(v.uv, v.uv); if (r2 > 1.) { discard; } let z = zEscena(v.s.xy); if (z < v.z) { discard; } var a = 1. - r2;
  if (v.k.x == 1.) { a = exp(-r2 * 26.) + .10 * (1. - r2) * exp(-r2 * 4.); } else { a = a * a * (1. + a * .6); }
  a *= v.c.a * smoothstep(0., v.k.y, z - v.z); return Sale(vec4f(v.c.rgb * a, a * select(1., .25, E.e.x > 0.)), vec4f(v.m, 0., a * .6));
}`;
