// Los materiales de la escena 5 en el motor propio. El dibujo es el de mati.wgsl.js; aquí solo se le da lo que pide.
// Todo escribe la capa 2, «ya dibujado»: donde el estilo no es foto sale tal cual, y donde es foto, se revela. Grupo 1: el segundo de la escena. Grupo 2: una figura.
import { COMUN, CUERPO, ROPA, LENTES, CARETA, NACE, AURA, CIELO, ROTURA } from './mati.wgsl.js';
export const ACTO = COMUN + /* wgsl */`
struct Acto { osc: vec4f, med: vec4f, cla: vec4f, a: vec4f, b: vec4f, rayo: vec4f, centro: vec4f, foco: vec4f, luz: vec4f };   // rayo: cuántos, giro, líneas, destello; centro: xy, grosor de tinta, rotura; foco: el Stand y cuánto huyen las gotas (cla.w: cuánto huían en el fotograma anterior); luz: la carta
@group(1) @binding(0) var<uniform> A: Acto;
const SOL = vec3f(-.4617, .6925, .5540); const TINTA = vec3f(.012, .004, .026);
fn uvDe(p: vec4f) -> vec2f { return p.xy * M.tam.zw; }
fn dibujado(w: vec3f, u: vec2f) -> bool { return estiloDe(2., w, u).e > 0; }
fn da(foto: vec3f, dib: vec3f, si: bool, v: vec2f) -> Sale { return Sale(vec4f(select(foto, dib / Es.mas.y, si), 1.), vec4f(v, 2., 1.)); }
// luz de la noche para el rato en que la imagen es foto: luna violeta, neón rosa por detrás, cielo y la carta
fn noche(c: vec3f, n: vec3f, v: vec3f, w: vec3f, ru: f32, metal: f32) -> vec3f {
  let l1 = normalize(vec3f(-5., 7., 6.)); let l2 = normalize(vec3f(6., 3., -5.)); let a1 = vec3f(.48, .37, 1.) * .75; let a2 = vec3f(1., .08, .43) * .85; let f0 = mix(vec3f(.04), c, metal); let di = c * (1. - metal);
  let q = A.luz.xyz - w; let d2 = dot(q, q); let lc = normalize(q); let ac = vec3f(1., .43, .05) * A.luz.w / (d2 + .05);
  var o = di * (mix(vec3f(.007, .003, .015), vec3f(.10, .11, .38) * .5, n.y * .5 + .5) + a1 * max(dot(n, l1), 0.) + a2 * max(dot(n, l2), 0.) + ac * max(dot(n, lc), 0.));
  o += a1 * brillo(n, v, l1, ru, f0) + a2 * brillo(n, v, l2, ru, f0) + ac * brillo(n, v, lc, ru, f0); return o * 2.6; }
`;
export const FIGURA = ACTO + CUERPO + ROPA + LENTES + CARETA + NACE + AURA + /* wgsl */`
struct Fig { m: mat4x4f, mP: mat4x4f, dobla: vec4f, k: vec4f, x: vec4f, au: array<vec4f, 3>, pal: array<vec4f, 21> };   // k: ojos, gafas, nace, segundo; x: 1 si es el Stand, tamaño, poder del aura, huesos
@group(2) @binding(0) var<storage, read> H: array<mat4x4f>; @group(2) @binding(1) var<uniform> F: Fig; @group(2) @binding(2) var tCara: texture_2d<f32>; @group(2) @binding(3) var tFoto: texture_2d<f32>;
struct E { @location(0) p: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) uv2: vec2f, @location(4) c: vec4f, @location(5) z: vec4f, @location(6) j: vec4u, @location(7) w: vec4f };
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) uv2: vec2f, @location(4) c: vec4f, @location(5) z: vec4f, @location(6) w: vec3f, @location(7) wP: vec3f, @location(8) q: vec3f };
fn hueso(e: E, o: u32) -> mat4x4f { return H[e.j.x + o] * e.w.x + H[e.j.y + o] * e.w.y + H[e.j.z + o] * e.w.z + H[e.j.w + o] * e.w.w; }
fn planta(e: E, sube: vec3f) -> V { var o: V; let l = vec4f(e.p + sube, 1.); let m = hueso(e, 0u); let q = m * l; let w = F.m * q; o.s = M.vp * w; o.w = w.xyz; o.wP = (F.mP * hueso(e, u32(F.x.w)) * l).xyz; o.q = q.xyz; o.n = (F.m * m * vec4f(e.n, 0.)).xyz; o.p = e.p; o.uv = e.uv; o.uv2 = e.uv2; o.c = e.c; o.z = e.z; return o; }
fn pliegue(e: E) -> f32 { return mPliegue(e.p, F.dobla) * step(1., e.uv2.x) * step(e.uv2.x, 1.9); }
fn marco(z: f32) -> f32 { return step(.6, z) * step(z, .7); }
@vertex fn vs(e: E) -> V { return planta(e, vec3f(0.)); }
@vertex fn vsRopa(e: E) -> V { return planta(e, e.n * pliegue(e)); }
@vertex fn vsTinta(e: E) -> V { return planta(e, e.n * e.z.w * 1.275 * A.centro.z / F.x.y); }
@vertex fn vsTintaRopa(e: E) -> V { return planta(e, e.n * (pliegue(e) + e.z.w * 1.275 * A.centro.z / F.x.y)); }
@vertex fn vsTintaSuelta(e: E) -> V { return planta(e, e.n * .8 * A.centro.z / F.x.y * select(step(.25, e.z.x) * (1. + .8 * marco(e.z.x)), 1., F.x.x > .5) - vec3f(0., 0., .004 * marco(e.z.x) * (1. - F.x.x))); }
fn zona(z: f32) -> i32 { return i32(z * 255. / 16. + .5); }
fn cose(v: V, c: vec3f, foto: vec3f, venas: f32, dib: bool) -> Sale { if (F.x.x > .5) { let x = matiNace(c, v.p, v.q, F.k.z, F.k.w, venas); if (x.a < .5) { discard; } return da(x.rgb, x.rgb, true, vel(v.w, v.wP)); } return da(foto, c, dib, vel(v.w, v.wP)); }
@fragment fn fsCuerpo(v: V, @builtin(front_facing) fr: bool) -> Sale {
  let n = normalize(select(-v.n, v.n, fr)); let vi = normalize(M.cam.xyz - v.w); let z = zona(v.z.x); let oro = F.x.x > .5;
  let c = matiCuerpo(z, v.uv, v.z, v.p, n, vi, SOL, F.pal[z].rgb, F.pal[z + 10].rgb, F.pal[20].rgb, F.pal[3].rgb, textureSample(tCara, sFij, v.uv), select(F.k.x, 1., oro), 1., F.x.x * .3);
  return cose(v, c, noche(v.c.rgb, n, vi, v.w, .42, select(0., 1., z == 3)), select(0., 1., z != 5 && z != 3), dibujado(v.w, uvDe(v.s))); }
@fragment fn fsRopa(v: V, @builtin(front_facing) fr: bool) -> Sale {
  let n = normalize(select(-v.n, v.n, fr)); let vi = normalize(M.cam.xyz - v.w); let z = zona(v.z.x);
  let c = matiRopa(z, v.uv, v.uv2, v.z, v.p, v.w, n, vi, SOL, F.pal[z].rgb, F.pal[z + 10].rgb, F.pal[20].rgb, F.pal[3].rgb, F.dobla, !fr, 1., F.x.x * .3);
  return cose(v, c, noche(v.c.rgb, n, vi, v.w, .8, 0.), 0., dibujado(v.w, uvDe(v.s))); }
@fragment fn fsCareta(v: V, @builtin(front_facing) fr: bool) -> Sale {
  let n = normalize(select(-v.n, v.n, fr)); let vi = normalize(M.cam.xyz - v.w); let c = matiCareta(v.z.x, v.p, textureSample(tFoto, sFij, v.uv).rgb);
  if (v.z.x < .1 && F.k.w < 3.4) { discard; }      // la goma de la careta asomaba entre el pelo, de espaldas, como dos puntos blancos
  return da(noche(c, n, vi, v.w, .6, 0.), c * 1.05, dibujado(v.w, uvDe(v.s)), vel(v.w, v.wP)); }
@fragment fn fsCorona(v: V) -> Sale {
  let n = normalize(v.n); let vi = normalize(M.cam.xyz - v.w); let c = matiCuerpo(3, vec2f(-1., 0.), vec4f(0., 1., 0., 1.), v.p, n, vi, SOL, F.pal[3].rgb, F.pal[13].rgb, F.pal[20].rgb, F.pal[3].rgb, vec4f(0.), 0., 0., .3); return cose(v, c, c, 0., true); }
@fragment fn fsTinta(v: V) -> Sale { if (F.x.x < .5 && !dibujado(v.w, uvDe(v.s))) { discard; } let c = F.pal[20].rgb; return cose(v, c, c, 0., true); }
@fragment fn fsLentes(v: V) -> Sale {
  let z = zona(v.z.x); let oro = F.x.x > .5; let c = matiLentes(v.uv, F.pal[7].rgb, F.pal[17].rgb, select(F.k.y, .6, oro)); if (oro && v.q.y > F.k.z * 2.75 - .15) { discard; }
  let a = c.a; return Sale(vec4f(c.rgb * a / Es.mas.y, a), vec4f(vel(v.w, v.wP), 2., a)); }
struct U { @builtin(position) s: vec4f, @location(0) uv: vec2f, @location(1) w: vec3f };
@vertex fn vsAura(@builtin(vertex_index) i: u32) -> U { let q = vec2f(f32(i & 1u), f32(i >> 1u)); let w = F.au[0].xyz + F.au[1].xyz * (q.x - .5) + F.au[2].xyz * q.y; return U(M.vp * vec4f(w, 1.), vec2f(q.x, 1. - q.y), w); }
@fragment fn fsAura(v: U) -> Sale { let c = matiAura(v.uv, F.k.w, F.x.z, F.x.x); if (c.a < .5) { discard; } return da(c.rgb, c.rgb, true, vel(v.w, v.w)); }
`;
// El dragón de detrás del Stand, dibujado como Mati: dos tonos, rayado y tinta. h: matrices de todos los fotogramas del clip
export const DRAGON = ACTO + /* wgsl */`
struct Dr { sitio: vec4f, sitioP: vec4f, k: vec4f, kP: vec4f, col: array<vec4f, 13> };   // sitio: xyz y talla; sitioP: dónde estaba, y velo; k: fotograma, mezcla con el siguiente, coseno y seno de hacia dónde mira; kP: lo mismo antes, y huesos y grosor de la tinta
@group(2) @binding(0) var<storage, read> H: array<vec4f>; @group(2) @binding(1) var<uniform> D: Dr; @group(2) @binding(2) var tIm: texture_2d<f32>;
struct E { @location(0) p: vec3f, @location(1) n: vec4f, @location(2) uv: vec2f, @location(3) j: vec4u, @location(4) w: vec4f, @location(5) filo: f32 };
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) w: vec3f, @location(4) wP: vec3f, @location(5) ala: f32, @location(6) filo: f32 };
fn fila(e: E, f: f32, r: u32) -> vec4f { let b = (u32(f) * u32(D.kP.z)) * 3u + r; return H[b + e.j.x * 3u] * e.w.x + H[b + e.j.y * 3u] * e.w.y + H[b + e.j.z * 3u] * e.w.z + H[b + e.j.w * 3u] * e.w.w; }
fn gira(p: vec3f) -> vec3f { return vec3f(D.k.z * p.x + D.k.w * p.z, p.y, D.k.z * p.z - D.k.w * p.x); }
fn hueso(e: E, k: vec2f, q: vec4f) -> vec3f { var o: vec3f; for (var r = 0u; r < 3u; r++) { o[r] = dot(mix(fila(e, k.x, r), fila(e, k.x + 1., r), k.y), q); } return o; }
fn planta(e: E, tinta: f32) -> V { let q = vec4f(e.p, 1.); let n = normalize(gira(hueso(e, D.k.xy, vec4f(e.n.xyz, 0.)))); let w = gira(hueso(e, D.k.xy, q)) * D.sitio.w + D.sitio.xyz + n * tinta; let a = gira(hueso(e, D.kP.xy, q)) * D.sitio.w + D.sitioP.xyz + n * tinta; return V(M.vp * vec4f(w, 1.), e.p, n, e.uv, w, a, e.n.w, e.filo); }
@vertex fn vs(e: E) -> V { return planta(e, 0.); }
@vertex fn vsTinta(e: E) -> V { return planta(e, D.kP.w * (1. - e.n.w)); }
@fragment fn fs(v: V, @builtin(front_facing) fr: bool) -> Sale {
  let ala = v.ala > .5; let n = normalize(select(-v.n, v.n, fr || !ala)); let vi = normalize(M.cam.xyz - v.w); let t = textureSample(tIm, sFij, v.uv).rgb; let lu = dot(t, vec3f(.3, .5, .2)); let e0 = fwidth(lu) + .01;
  let rojo = smoothstep(1.9, 2.3, t.r / max(t.g, .01)) * step(t.r * .55, t.b * 1.4) * step(.12, t.r); let pa = smoothstep(.24 - e0, .24 + e0, lu); let cu = smoothstep(.50 - e0, .50 + e0, lu); let ojo = step(.55, t.r) * step(t.b, .22) * step(t.b * 2.6, t.r);
  var li = mix(mix(D.col[0].rgb, D.col[1].rgb, pa), D.col[2].rgb, cu); var os = mix(mix(D.col[6].rgb, D.col[7].rgb, pa), D.col[8].rgb, cu); li = mix(li, D.col[3].rgb, rojo); os = mix(os, D.col[9].rgb, rojo);
  if (ala) { let me = smoothstep(.17, .22, t.r); li = mix(D.col[0].rgb, D.col[4].rgb, me); os = mix(D.col[6].rgb, D.col[10].rgb, me); }
  let d = dot(n, SOL) * .5 + .5; let det = clamp((lu - .16) * select(1.1, .8, ala), -.10, .12); let m = d + det; let e = max(fwidth(m), .006); var c = mix(os, li, smoothstep(.52 - e, .52 + e, m));
  let g = dot(v.p, normalize(vec3f(.62, 1., .35))) * 5.2; let gw = fwidth(g); let ray = abs(fract(g + .10 * sin(dot(v.p, vec3f(2.1, 1.7, 2.6)))) - .5) * 2.; let hondo = 1. - smoothstep(.22, .50, m); let tr = (1. - smoothstep(hondo * .6 - gw, hondo * .6 + gw, ray)) * (1. - smoothstep(.5, 1.3, gw)) * step(.01, hondo); c = mix(c, D.col[12].rgb, tr * .65);
  c = mix(c, li * 1.35 + .04, smoothstep(.86 - e, .86 + e, m) * .7);
  let bo = pow(1. - max(dot(n, vi), 0.), 2.) * smoothstep(-.25, .5, dot(n, normalize(vec3f(0., .55, -1.)))); let ee = fwidth(bo) + .01; if (!ala) { c = mix(c, D.col[5].rgb * 1.15, smoothstep(.30 - ee, .30 + ee, bo)); }
  c = mix(c, vec3f(3., 2.4, 1.), ojo * (1. - v.ala));
  let px = max(fwidth(v.filo), .001); if (ala) { c = mix(c, D.col[12].rgb, 1. - smoothstep(D.kP.w * .9, D.kP.w * .9 + px * 1.5, v.filo)); }
  c = mix(c, A.a.rgb, D.sitioP.w); return da(c, c, true, vel(v.w, v.wP)); }
@fragment fn fsTinta(v: V) -> Sale { let c = mix(D.col[12].rgb, A.a.rgb, D.sitioP.w * .5); return da(c, c, true, vel(v.w, v.wP)); }
`;
export const DECORADO = ACTO + CIELO + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) w: vec3f, @location(1) n: vec3f, @location(2) @interpolate(flat) m: f32 };
@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) k: vec2f) -> V { return V(M.vp * vec4f(p, 1.), p, n, k.x); }
@vertex fn vsTinta(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) k: vec2f) -> V { let w = p + n * k.y; return V(select(vec4f(0., 0., -1., 1.), M.vp * vec4f(w, 1.), k.y > 0.), w, n, k.x); }
@fragment fn fs(v: V) -> Sale {
  let n = normalize(v.n); let vi = normalize(M.cam.xyz - v.w); let luz = dot(n, SOL); let lejos = smoothstep(12., 60., distance(v.w, M.cam.xyz)); var c = mix(mix(A.osc.rgb, A.med.rgb, step(-.15, luz)), A.cla.rgb, step(.62, luz)); var real = select(vec3f(.043, .043, .055), vec3f(.09, .084, .107), v.m > .5); var ru = .7; var brasa = vec3f(0.);
  if (v.m > 2.5) {
    let q = vec2f(select(v.w.x, v.w.z, abs(n.x) > .5) * .55, v.w.y * .42); let f = fract(q); let u = floor(q); let h = fract(sin(u.x * 127.1 + u.y * 311.7) * 43758.5453); let ve = step(.22, f.x) * step(f.x, .78) * step(.25, f.y) * step(f.y, .80) * step(.62, h) * step(n.y, .5);
    c = mix(mix(A.osc.rgb * .8, A.osc.rgb, step(0., luz)), A.cla.rgb, ve); real = vec3f(.0075, .007, .0116); brasa = vec3f(1., .62, .28) * ve * h * 1.6;
  } else if (v.m > 1.5) {
    let q = v.w.xz; let lo = step(.965, max(fract(q.x * .8), fract(q.y * .8))); let r = mR2(q * .55 + 3.1) * .7 + mR2(q * 1.3 + 9.) * .3; let ch = step(.60, r);
    c = mix(mix(mix(A.osc.rgb, A.med.rgb, .42), A.osc.rgb * .55, lo), mix(A.med.rgb, A.cla.rgb, step(.80, fract(q.x * .21 + q.y * .35))), ch); real = vec3f(.018, .018, .024); ru = mix(.55, .08, ch);
  }
  return da(noche(real, n, vi, v.w, ru, 0.) + brasa, mix(c, A.med.rgb, lejos * .35), dibujado(v.w, uvDe(v.s)), vel(v.w, v.w)); }
@fragment fn fsTinta(v: V) -> Sale { if (!dibujado(v.w, uvDe(v.s))) { discard; } return da(TINTA, TINTA, true, vel(v.w, v.w)); }
// lluvia quieta: cada gota, dos pirámides estiradas; cuando sale el Stand huyen de él
struct G { @builtin(position) s: vec4f, @location(0) w: vec3f, @location(1) @interpolate(flat) n: vec3f, @location(2) wP: vec3f };
fn gota(i: u32, g: vec4f, em: f32) -> array<vec3f, 2> {
  let k = i / 3u; let a = (f32(k & 3u) + f32(i % 3u == 1u)) * 1.5708; let b = (f32(k & 3u) + .5) * 1.5708; let up = k < 4u; let y = select(-.0132, .036, up); var p = vec3f(cos(a), 0., sin(a)) * .006; if (i % 3u == 2u) { p = vec3f(0., y, 0.); }
  let ha = g.xyz - A.foco.xyz; let l = max(length(ha), .5); return array<vec3f, 2>(p * g.w + g.xyz + ha / l * em * exp(-.16 * l), normalize(vec3f(cos(b), select(-.45, .17, up), sin(b)))); }
@vertex fn vsGota(@builtin(vertex_index) i: u32, @location(0) g: vec4f) -> G { let x = gota(i, g, A.foco.w); let y = gota(i, g, A.cla.w); return G(M.vp * vec4f(x[0], 1.), x[0], x[1], y[0]); }
@fragment fn fsGota(v: G) -> Sale { let b = step(.35, dot(v.n, SOL)); return da(vec3f(.42, .40, .58) * (b * 1.2 + .35) * .5, mix(A.cla.rgb, vec3f(1.), b), dibujado(v.w, uvDe(v.s)), vel(v.w, v.wP)); }
// cielo, detrás de todo, y rayas y destello, delante
struct P { @builtin(position) s: vec4f };
@vertex fn vsCielo(@builtin(vertex_index) i: u32) -> P { return P(vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1., 0., 1.)); }
@vertex fn vsFrente(@builtin(vertex_index) i: u32) -> P { return P(vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1., 1., 1.)); }
fn desde(u: vec2f) -> vec2f { return (u - .5) * vec2f(Es.mas.w, -1.) - A.centro.xy; }
@fragment fn fsCielo(v: P) -> Sale {
  let u = uvDe(v.s); let q = u * vec2f(2., -2.) + vec2f(-1., 1.); let r = normalize(M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w); let w = M.cam.xyz + r * 900.;
  return da(mix(vec3f(.030, .014, .055), vec3f(.004, .005, .012), smoothstep(-.05, .45, r.y)), matiCielo(desde(u), A.a.rgb, A.b.rgb, A.rayo.x, A.rayo.y, A.rayo.z, M.t.x, M.tam.w), dibujado(w, u), vel(w, w)); }
@fragment fn fsFrente(v: P) -> Sale { let l = matiLineas(desde(uvDe(v.s)), A.rayo.z, M.t.x); let k = A.rayo.w; let a = max(l.a, k); let c = mix(l.rgb, vec3f(1., .96, .84), select(0., max(k, 1. - l.a), k > .001)); return Sale(vec4f(c * a / Es.mas.y, a), vec4f(0., 0., 2., a)); }
// la carta, entera o en trozos: vértices ya en el mundo
struct T { @builtin(position) s: vec4f, @location(0) w: vec3f, @location(1) wP: vec3f, @location(2) uv: vec2f, @location(3) n: vec3f };
@vertex fn vsCarta(@location(0) p: vec3f, @location(1) q: vec3f, @location(2) uv: vec2f, @location(3) n: vec3f) -> T { return T(M.vp * vec4f(p, 1.), p, q, uv, n); }
@group(2) @binding(0) var tCarta: texture_2d<f32>;      // el relieve de la carta: la cara a la izquierda y el dorso a la derecha
@fragment fn fsCarta(v: T) -> Sale {
  let n = normalize(v.n); let vi = normalize(M.cam.xyz - v.w); let r = dot(reflect(-vi, n), SOL); let atras = step(2., v.uv.x); let u = vec2f(v.uv.x - 4. * atras, v.uv.y); let m = max(abs(u.x), abs(u.y)); let q = u * vec2f(.075, .1125);
  let tu = vec2f((u.x * mix(1., -1., atras) * .5 + .5 + atras) * .5, .5 - u.y * .5); let re = textureSample(tCarta, sFij, tu).r; let so = textureSample(tCarta, sFij, tu + vec2f(-.0035, -.0045)).r; let e = max(fwidth(re), .04) * .8; let al = smoothstep(.5 - e, .5 + e, re); let sm = smoothstep(.5 - e, .5 + e, so) * (1. - al);
  let brilla = step(.72, fract((q.x + q.y) * 5. + M.t.x * .5)) * step(-.6, r); var c = mix(vec3f(.80, .30, .03), vec3f(1., .55, .06), step(-.2, r)); c = mix(c, vec3f(1.1, .78, .22), brilla); c = mix(c, vec3f(.36, .09, .01), sm); c = mix(c, mix(vec3f(1.1, .92, .48), vec3f(1.25, 1.2, 1.), brilla), al); c = mix(c, vec3f(.03, .008, 0.), step(.985, m));
  return da(noche(mix(vec3f(1., .55, .07), vec3f(1., .8, .4), al), n, vi, v.w, .28, 1.) + vec3f(.32, .10, .005) * .8, c, dibujado(v.w, uvDe(v.s)), vel(v.w, v.wP)); }
`;
// la imagen a trozos, al final. Lo que queda al descubierto, en negro
export const ROMPE = ACTO + ROTURA + /* wgsl */`
@group(2) @binding(0) var tIm: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1., 0., 1.); }
@fragment fn fs(@builtin(position) s: vec4f) -> Sale { let r = matiRotura(uvDe(s), Es.mas.w, vec2f(.42, .36), A.centro.w); let c = textureSampleLevel(tIm, sFij, r.xy, 0.).rgb; return Sale(vec4f(mix(c, vec3f(1., .97, .86) / Es.mas.y, r.z) * r.w, 1.), vec4f(0., 0., 2., 1.)); }
`;
