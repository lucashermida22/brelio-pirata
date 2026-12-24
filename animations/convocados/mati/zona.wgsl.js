// Los materiales de la escena 5 en el motor propio. El dibujo es el de mati.wgsl.js; aquí solo se le da lo que pide.
// Todo escribe la capa 2, «ya dibujado»: donde el estilo no es foto sale tal cual, y donde es foto, se revela. Grupo 1: el segundo de la escena. Grupo 2: una figura.
import { COMUN, CUERPO, ROPA, LENTES, CARETA, NACE, AURA, CIELO } from './mati.wgsl.js';
export const ACTO = COMUN + /* wgsl */`
struct Acto {
  pag: vec4f,       // la página de manga del principio: de dónde sale el color (xy en la imagen), hasta dónde ha llegado (altos de imagen), y 1 si queda algo sin pintar
  med: vec4f,       // x: cuánto se ve la ciudad de abajo, al subir
  cla: vec4f, a: vec4f, b: vec4f,
  rayo: vec4f,      // cuántos, giro, líneas, destello
  centro: vec4f,    // xy en la imagen, grosor de tinta
  foco: vec4f,      // el Stand y cuánto huyen las gotas (cla.w: cuánto huían en el fotograma anterior)
  luz: vec4f,       // la carta y su arena
  sol: vec4f,       // hacia la luz del plano, y cuánto oscurecen las sombras arrojadas
  contra: vec4f,    // hacia el contraluz, y lo ancho que es
  filo: vec4f,      // color del contraluz, y cuánto brilla la arena
  aire: vec4f,      // color de lo que hay lejos, y cuánto
  viento: vec4f,    // hacia dónde y con cuánta fuerza (en metros), y segundo
  pF: vec4f, pR: vec4f, pU: vec4f,      // la pintura del fondo: hacia dónde mira y sus lados; w: medio ancho, medio alto (tangentes) y cómo se mueve
  pin: vec4f,       // de la pintura: centro del movimiento, cuánto y segundo
  humo: vec4f,      // de dónde sale, y segundos que lleva (menos de 0: no hay)
  hum2: vec4f,      // color del humo a la luz, y lo grande que es
  gol: vec4f,       // golpe dibujado (0 no, 1 blanco, 2 rojo, 3 negro), semilla, acabado de cine (0 a 1), aspereza del suelo
  brasa: vec4f,     // color de las chispas, y cuántas
  som: mat4x4f,     // la sombra que arrojan Mati y el Stand
};
@group(1) @binding(0) var<uniform> A: Acto; @group(1) @binding(1) var tSom: texture_depth_2d;
const TINTA = vec3f(.012, .004, .026);
// sombra arrojada, de borde seco: 1 a la luz
fn arrojada(w: vec3f, n: vec3f) -> f32 { let p = A.som * vec4f(w + n * .012, 1.); let q = vec3f(p.x * .5 + .5, .5 - p.y * .5, p.z); let paso = 1.3 / f32(textureDimensions(tSom).x); var s = 0.;
  for (var i = 0; i < 9; i++) { let o = vec2f(f32(i % 3) - 1., f32(i / 3) - 1.) * paso; s += textureSampleCompareLevel(tSom, sCmp, q.xy + o, q.z + .0012); }
  return select(smoothstep(.36, .64, s / 9.), 1., any(q.xy < vec2f(0.)) || any(q.xy > vec2f(1.))); }
fn ruido2(p: vec2f) -> f32 { return mR2(p) * .5 + mR2(p * 2.03 + 7.) * .3 + mR2(p * 4.1 + 3.) * .2; }
fn uvDe(p: vec4f) -> vec2f { return p.xy * M.tam.zw; }
fn dibujado(w: vec3f, u: vec2f) -> bool { return estiloDe(2., w, u).e > 0; }
fn da(foto: vec3f, dib: vec3f, si: bool, v: vec2f) -> Sale { return Sale(vec4f(select(foto, dib / Es.mas.y, si), 1.), vec4f(v, 2., 1.)); }
// luz de la noche para el rato en que la imagen es foto: luna violeta, neón rosa por detrás, cielo y la arena
fn noche(c: vec3f, n: vec3f, v: vec3f, w: vec3f, ru: f32, metal: f32) -> vec3f {
  let l1 = normalize(vec3f(-5., 7., 6.)); let l2 = normalize(vec3f(6., 3., -5.)); let a1 = vec3f(.48, .37, 1.) * .75; let a2 = vec3f(1., .08, .43) * .85; let f0 = mix(vec3f(.04), c, metal); let di = c * (1. - metal);
  let q = A.luz.xyz - w; let d2 = dot(q, q); let lc = normalize(q); let ac = vec3f(1., .43, .05) * A.luz.w / (d2 + .05);
  var o = di * (mix(vec3f(.007, .003, .015), vec3f(.10, .11, .38) * .5, n.y * .5 + .5) + a1 * max(dot(n, l1), 0.) + a2 * max(dot(n, l2), 0.) + ac * max(dot(n, lc), 0.));
  o += a1 * brillo(n, v, l1, ru, f0) + a2 * brillo(n, v, l2, ru, f0) + ac * brillo(n, v, lc, ru, f0); return o * 2.6; }
`;
export const FIGURA = ACTO + CUERPO + ROPA + LENTES + CARETA + NACE + AURA + /* wgsl */`
// au[0].w: 1 si es el reflejo en el suelo
struct Fig { m: mat4x4f, mP: mat4x4f, dobla: vec4f, k: vec4f, x: vec4f, au: array<vec4f, 3>, pal: array<vec4f, 21> };   // k: ojos, gafas, nace, segundo; x: 1 si es el Stand, tamaño, poder del aura, huesos
@group(2) @binding(0) var<storage, read> H: array<mat4x4f>; @group(2) @binding(1) var<uniform> F: Fig; @group(2) @binding(2) var tCara: texture_2d<f32>; @group(2) @binding(3) var tFoto: texture_2d<f32>;
struct E { @location(0) p: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) uv2: vec2f, @location(4) c: vec4f, @location(5) z: vec4f, @location(6) j: vec4u, @location(7) w: vec4f };
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) uv2: vec2f, @location(4) c: vec4f, @location(5) z: vec4f, @location(6) w: vec3f, @location(7) wP: vec3f, @location(8) q: vec3f };
fn hueso(e: E, o: u32) -> mat4x4f { return H[e.j.x + o] * e.w.x + H[e.j.y + o] * e.w.y + H[e.j.z + o] * e.w.z + H[e.j.w + o] * e.w.w; }
fn reves() -> bool { return F.au[0].w > .5; }
fn solF() -> vec3f { return A.sol.xyz * vec3f(1., select(1., -1., reves()), 1.); }
// el pelo y las perneras los mueve el viento: nada en la raíz, todo en la punta
fn ondea(e: E) -> vec3f { let q = e.p - vec3f(0., 1.70, -.01); let t = A.viento.w; let f = A.viento.xyz * (1. - F.x.x * .6); let k = smoothstep(.095, .26, length(q * vec3f(1., .8, 1.))) * f32(i32(e.z.x * 255. / 16. + .5) == 5); let o = sin(t * 11. + e.p.x * 17. + e.p.y * 9.) * .5 + sin(t * 17.3 + e.p.y * 23. + e.p.z * 13.) * .3;
  let g = step(1., e.uv2.x) * step(e.uv2.x, 1.9) * smoothstep(.75, .10, e.p.y) * smoothstep(.0, .06, e.p.y); let h = sin(t * 13. + e.p.y * 21. + e.p.x * 6.) * .5 + sin(t * 21. + e.p.y * 34.) * .25;
  return (f * (.65 + .5 * o) + vec3f(0., length(f) * .35 * o, 0.)) * k + (f * .22 + e.n * h * length(f) * .16) * g; }
// la línea: gorda por el lado de la sombra, fina a la luz, y con el pulso de la mano
fn pulso(e: E) -> f32 { let n = normalize((F.m * hueso(e, 0u) * vec4f(e.n, 0.)).xyz); return mix(1.75, .60, smoothstep(-.45, .55, dot(n, solF()))) * (.72 + .56 * mR3(e.p * 11.)); }
fn planta(e: E, sube0: vec3f) -> V { var o: V; let sube = sube0 + ondea(e); let l = vec4f(e.p + sube, 1.); let m = hueso(e, 0u); let q = m * l; let w = F.m * q; o.s = M.vp * w; o.w = w.xyz; o.wP = (F.mP * hueso(e, u32(F.x.w)) * l).xyz; o.q = q.xyz; o.n = (F.m * m * vec4f(e.n, 0.)).xyz; o.p = e.p; o.uv = e.uv; o.uv2 = e.uv2; o.c = e.c; o.z = e.z; return o; }
fn pliegue(e: E) -> f32 { return mPliegue(e.p, F.dobla) * step(1., e.uv2.x) * step(e.uv2.x, 1.9); }
fn marco(z: f32) -> f32 { return step(.6, z) * step(z, .7); }
@vertex fn vs(e: E) -> V { return planta(e, vec3f(0.)); }
@vertex fn vsRopa(e: E) -> V { return planta(e, e.n * pliegue(e)); }
@vertex fn vsSombra(e: E) -> @builtin(position) vec4f { return A.som * vec4f(planta(e, vec3f(0.)).w, 1.); }
@vertex fn vsTinta(e: E) -> V { return planta(e, e.n * e.z.w * 1.275 * pulso(e) * A.centro.z / F.x.y); }
@vertex fn vsTintaRopa(e: E) -> V { return planta(e, e.n * (pliegue(e) + e.z.w * 1.275 * pulso(e) * A.centro.z / F.x.y)); }
@vertex fn vsTintaSuelta(e: E) -> V { return planta(e, e.n * .8 * A.centro.z / F.x.y * select(step(.25, e.z.x) * (1. + .8 * marco(e.z.x)), 1., F.x.x > .5) - vec3f(0., 0., .004 * marco(e.z.x) * (1. - F.x.x))); }
fn zona(z: f32) -> i32 { return i32(z * 255. / 16. + .5); }
// lo que pone la luz del plano encima del dibujo: caída hacia los pies, el oro de la arena y el contraluz, los dos de borde seco
fn remata(c0: vec3f, n: vec3f, vi: vec3f, w: vec3f, p: vec3f, oc: f32) -> vec3f {
  let oro = F.x.x; let re = select(1., -1., reves()); let alto = w.y * re / F.x.y; var c = c0 * mix(mix(vec3f(.50, .46, .68), vec3f(.85, .78, .80), oro), vec3f(1.), smoothstep(-.1, 1.45, alto));
  let q = A.luz.xyz * vec3f(1., re, 1.) - w; let d2 = dot(q, q); let lc = dot(n, normalize(q)); let ca = A.filo.w * .16 / (d2 + .05); let g = smoothstep(.0, .05, lc * min(ca, 1.6) - .22); c = mix(c, max(c, c0 * .7 + vec3f(.62, .27, .04) * min(1., .03 + 2.6 * dot(c0, vec3f(.35, .5, .15)))), g * min(ca, 1.) * .55 * (1. - oro));
  let nv = max(dot(n, vi), 0.); let cl = A.contra.xyz * vec3f(1., re, 1.); let la = cl - vi * dot(cl, vi); let haz = dot(n, la) + (1. - length(la)) * .55 * (1. - nv); let f = (1. - nv) * (.30 + .70 * smoothstep(-.25, .75, haz)) + .10 * (mR3(p * 26.) - .5); let e = fwidth(f) + .012; let ne = 1. - min(1., 4. * dot(c0, vec3f(.35, .5, .15))); let co = mix(.60, .14, A.contra.w) + .15 * ne; let k = smoothstep(co - e, co + e, f) * smoothstep(-.02, .16, haz) * smoothstep(.25, .6, oc) * mix(1., .45, oro);
  c = mix(c, mix(A.filo.rgb, pow(A.filo.rgb, vec3f(2.2)), ne) * mix(1., .75, smoothstep(co, co + .3, f)) * (1. - .5 * ne) + c0 * .25, k); c = mix(c, A.aire.rgb, A.aire.w * smoothstep(3., 14., distance(w, M.cam.xyz))); if (reves()) { c = c * .62; } return c; }
fn cose(v: V, c: vec3f, foto: vec3f, venas: f32, dib: bool) -> Sale { if (F.x.x > .5) { let x = matiNace(c, v.p, v.q, F.k.z, F.k.w, venas); if (x.a < .5) { discard; } return da(x.rgb, x.rgb, true, vel(v.w, v.wP)); } return da(foto, c, dib, vel(v.w, v.wP)); }
@fragment fn fsCuerpo(v: V, @builtin(front_facing) fr: bool) -> Sale {
  let n = normalize(select(-v.n, v.n, fr != reves())); let vi = normalize(M.cam.xyz - v.w); let z = zona(v.z.x); let oro = F.x.x > .5; mSom = mix(1., arrojada(v.w, n), A.sol.w * f32(!reves()));
  let c = remata(matiCuerpo(z, v.uv, v.z, v.p, n, vi, solF(), F.pal[z].rgb, F.pal[z + 10].rgb, F.pal[20].rgb, F.pal[3].rgb, textureSample(tCara, sFij, v.uv), select(F.k.x, 1., oro), .6, F.x.x * .3), n, vi, v.w, v.p, v.z.y);
  return cose(v, c, noche(v.c.rgb, n, vi, v.w, .42, select(0., 1., z == 3)), select(0., 1., z != 5 && z != 3), dibujado(v.w, uvDe(v.s))); }
@fragment fn fsRopa(v: V, @builtin(front_facing) fr: bool) -> Sale {
  let n = normalize(select(-v.n, v.n, fr != reves())); let vi = normalize(M.cam.xyz - v.w); let z = zona(v.z.x); mSom = mix(1., arrojada(v.w, n), A.sol.w * f32(!reves()));
  let c = remata(matiRopa(z, v.uv, v.uv2, v.z, v.p, v.w, n, vi, solF(), F.pal[z].rgb, F.pal[z + 10].rgb, F.pal[20].rgb, F.pal[3].rgb, F.dobla, fr == reves(), 1., F.x.x * .3), n, vi, v.w, v.p, v.z.y);
  return cose(v, c, noche(v.c.rgb, n, vi, v.w, .8, 0.), 0., dibujado(v.w, uvDe(v.s))); }
@fragment fn fsCareta(v: V, @builtin(front_facing) fr: bool) -> Sale {
  let n = normalize(select(-v.n, v.n, fr)); let vi = normalize(M.cam.xyz - v.w); let c0 = matiCareta(v.z.x, v.p, textureSample(tFoto, sFij, v.uv).rgb); let c = select(remata(c0 * mix(vec3f(.52, .50, .70), vec3f(1.), smoothstep(.30, .36, min(dot(n, solF()) * .5 + .5, mix(.2, 1., arrojada(v.w, n))))), n, vi, v.w, v.p, 1.), c0 * .92, v.z.x > .75);
  if (v.z.x < .1 && F.k.w < 3.4) { discard; }      // la goma de la careta asomaba entre el pelo, de espaldas, como dos puntos blancos
  return da(noche(c, n, vi, v.w, .6, 0.), c * 1.05, dibujado(v.w, uvDe(v.s)), vel(v.w, v.wP)); }
@fragment fn fsCorona(v: V) -> Sale {
  let n = normalize(v.n); let vi = normalize(M.cam.xyz - v.w); let c = matiCuerpo(3, vec2f(-1., 0.), vec4f(0., 1., 0., 1.), v.p, n, vi, solF(), F.pal[3].rgb, F.pal[13].rgb, F.pal[20].rgb, F.pal[3].rgb, vec4f(0.), 0., 0., .3); return cose(v, c, c, 0., true); }
@fragment fn fsTinta(v: V) -> Sale { if (F.x.x < .5 && !dibujado(v.w, uvDe(v.s))) { discard; } let c = F.pal[20].rgb; return cose(v, c, c, 0., true); }
@fragment fn fsLentes(v: V) -> Sale {
  let z = zona(v.z.x); let oro = F.x.x > .5; let c = matiLentes(v.uv, F.pal[7].rgb, F.pal[17].rgb, select(F.k.y, .6, oro)); if (oro && v.q.y > F.k.z * 2.75 - .15) { discard; }
  let a = c.a; return Sale(vec4f(c.rgb * a / Es.mas.y, a), vec4f(vel(v.w, v.wP), 2., a)); }
struct U { @builtin(position) s: vec4f, @location(0) uv: vec2f, @location(1) w: vec3f };
@vertex fn vsAura(@builtin(vertex_index) i: u32) -> U { let q = vec2f(f32(i & 1u), f32(i >> 1u)); let w = F.au[0].xyz + F.au[1].xyz * (q.x - .5) + F.au[2].xyz * q.y; return U(M.vp * vec4f(w, 1.), vec2f(q.x, 1. - q.y), w); }
@fragment fn fsAura(v: U) -> Sale { let c = matiAura(v.uv, F.k.w, F.x.z, F.x.x); return Sale(vec4f(c.rgb * c.a / Es.mas.y, c.a), vec4f(vel(v.w, v.w), 2., c.a)); }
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
  let d = dot(n, A.sol.xyz) * .5 + .5; let det = clamp((lu - .16) * select(1.1, .8, ala), -.10, .12); let m = d + det; let e = max(fwidth(m), .006); var c = mix(os, li, smoothstep(.52 - e, .52 + e, m));
  let g = dot(v.p, normalize(vec3f(.62, 1., .35))) * 5.2; let gw = fwidth(g); let ray = abs(fract(g + .10 * sin(dot(v.p, vec3f(2.1, 1.7, 2.6)))) - .5) * 2.; let hondo = 1. - smoothstep(.22, .50, m); let tr = (1. - smoothstep(hondo * .6 - gw, hondo * .6 + gw, ray)) * (1. - smoothstep(.5, 1.3, gw)) * step(.01, hondo); c = mix(c, D.col[12].rgb, tr * .65);
  c = mix(c, li * 1.35 + .04, smoothstep(.86 - e, .86 + e, m) * .7);
  let bo = pow(1. - max(dot(n, vi), 0.), 2.) * smoothstep(-.25, .5, dot(n, A.contra.xyz)); let ee = fwidth(bo) + .01; if (!ala) { c = mix(c, A.filo.rgb, smoothstep(.30 - ee, .30 + ee, bo)); }
  c = mix(c, vec3f(3., 2.4, 1.), ojo * (1. - v.ala));
  let px = max(fwidth(v.filo), .001); if (ala) { c = mix(c, D.col[12].rgb, 1. - smoothstep(D.kP.w * .9, D.kP.w * .9 + px * 1.5, v.filo)); }
  c = mix(c * mix(vec3f(1.), A.aire.rgb * 1.7, .42), A.aire.rgb, D.sitioP.w); return da(c, c, true, vel(v.w, v.wP)); }
@fragment fn fsTinta(v: V) -> Sale { let c = mix(D.col[12].rgb, A.aire.rgb, D.sitioP.w * .7); return da(c, c, true, vel(v.w, v.wP)); }
`;
// La pintura del fondo, que vive: las nubes corren por ella en dos pasadas que se relevan, así que nunca se nota el salto. tPin: la pintura; tAzo: la azotea recortada; tSue: las losas
const PINTURA = /* wgsl */`
@group(2) @binding(0) var tPin: texture_2d<f32>; @group(2) @binding(1) var tAzo: texture_2d<f32>; @group(2) @binding(2) var tSue: texture_2d<f32>;
fn uvPin(d: vec3f) -> vec2f { let z = max(dot(d, A.pF.xyz), .02); return vec2f(.5) + vec2f(dot(d, A.pR.xyz) / A.pF.w, -dot(d, A.pU.xyz) / A.pR.w) / z * .5; }
fn corre(u: vec2f) -> vec2f {      // hacia dónde corre cada punto de la pintura. pU.w: 1 nubes de lado, 2 desde el centro hacia fuera, 3 remolino
  let q = u - A.pin.xy; let r = length(q * vec2f(1., A.pR.w / A.pF.w)); let m = A.pU.w; let al = smoothstep(.56, .30, u.y);
  if (m < 1.5) { return vec2f(1., -.10) * al * (.35 + .65 * ruido2(u * 5.)); } if (m < 2.5) { return q * (.4 + r) * smoothstep(.74, .52, u.y) * 2.; } return vec2f(-q.y, q.x) * smoothstep(.60, .06, r) * smoothstep(.66, .46, u.y) * 2.2 - q * .3 * smoothstep(.5, .1, r); }
fn pintura(d: vec3f, nivel: f32) -> vec3f {
  let u = uvPin(d); let f = corre(u) * A.pin.z; let t = A.pin.w; let a = fract(t); let b = fract(t + .5); let k = abs(a * 2. - 1.);
  return mix(textureSampleLevel(tPin, sFij, u - f * (a - .5), nivel).rgb, textureSampleLevel(tPin, sFij, u - f * (b - .5), nivel).rgb, k); }
fn nivelPin() -> f32 { return max(0., log2(f32(textureDimensions(tPin).x) / A.pF.w * M.r.w * M.tam.z)); }
// la azotea del fondo: un plano de 17 × 9,56 m puesto en z = FON. Se mira igual de frente que en los charcos
const FON = -8.6;
fn azotea(p: vec3f, r: vec3f) -> vec4f { let t = (FON - p.z) / r.z; let w = p + r * t; let u = vec2f((w.x + 7.5) / 17., 1. - (w.y + .02) / 9.5625); let c = textureSampleLevel(tAzo, sFij, u, 0.); return vec4f(c.rgb, c.a * step(0., t) * f32(all(u > vec2f(.001)) && all(u < vec2f(.999)))); }
`;
export const DECORADO = ACTO + CIELO + PINTURA + /* wgsl */`
struct P { @builtin(position) s: vec4f };
@vertex fn vsCielo(@builtin(vertex_index) i: u32) -> P { return P(vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1., 0., 1.)); }
@vertex fn vsFrente(@builtin(vertex_index) i: u32) -> P { return P(vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1., 1., 1.)); }
fn desde(u: vec2f) -> vec2f { return (u - .5) * vec2f(Es.mas.w, -1.) - A.centro.xy; }
@fragment fn fsCielo(v: P) -> Sale {
  let u = uvDe(v.s); let q = u * vec2f(2., -2.) + vec2f(-1., 1.); let r = normalize(M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w); let w = M.cam.xyz + r * 900.; let c = pintura(r, nivelPin());
  return da(c * c * vec3f(.30, .26, .42), c, dibujado(w, u), vel(w, w)); }
@fragment fn fsFrente(v: P) -> Sale { let l = matiLineas(desde(uvDe(v.s)), A.rayo.z, M.t.x); let k = A.rayo.w * exp(-1.5 * length(desde(uvDe(v.s)))); return Sale(vec4f((l.rgb * l.a + vec3f(1., .80, .52) * k * 1.3) / Es.mas.y, l.a), vec4f(0., 0., 2., l.a)); }

// ---------- la azotea: el recorte pintado y el suelo mojado ----------
struct S { @builtin(position) s: vec4f, @location(0) w: vec3f };
@vertex fn vsAzotea(@builtin(vertex_index) i: u32) -> S { let w = vec3f(-7.5 + 17. * f32(i & 1u), -.02 + 9.5625 * f32(i >> 1u), FON); return S(M.vp * vec4f(w, 1.), w); }
@fragment fn fsAzotea(v: S) -> Sale { let u = vec2f((v.w.x + 7.5) / 17., 1. - (v.w.y + .02) / 9.5625); let t = textureSample(tAzo, sFij, u); let pie = smoothstep(2.6, .1, v.w.y); let c = mix(t.rgb * 1.15, A.aire.rgb, .10 + .30 * pie * ruido2(vec2f(v.w.x * .5 + A.viento.w * .03, v.w.y * .9))); let si = dibujado(v.w, uvDe(v.s));
  let ta = t.a * (1. - A.med.x); return Sale(vec4f(select(c * vec3f(.24, .21, .34), c / Es.mas.y, si) * ta, ta), vec4f(vel(v.w, v.w), 2., ta)); }
@vertex fn vsSuelo(@builtin(vertex_index) i: u32) -> S { let w = vec3f(mix(-26., 26., f32(i & 1u)), 0., mix(-24., 9., f32(i >> 1u))); return S(M.vp * vec4f(w, 1.), w); }
// agua: 0 losa, 1 charco. El borde del charco es seco, como lo haría el pincel
fn charco(q: vec2f) -> f32 { return smoothstep(.485, .515, ruido2(q * .62 + vec2f(3.7, 1.2)) + .05 * (mR2(q * 9.) - .5)); }
fn onda2(q: vec2f, ch: f32) -> vec2f { return (vec2f(mR2(q * vec2f(5., 9.) + A.viento.w * .15), mR2(q * vec2f(5., 9.) + 31. - A.viento.w * .12)) - .5) * mix(.16, .035, ch); }
// primero, lo que se refleja: la pintura y la azotea, del revés. Luego, Mati del revés; y encima, las losas, más tapadas donde no hay charco
// al subir, la azotea acaba en su pretil
fn fuera(w: vec3f) -> bool { return A.med.x > .5 && (abs(w.x) > 9.5 || w.z < -9. || w.z > 7.); }
fn pretil(w: vec3f) -> f32 { return A.med.x * step(-.7, max(abs(w.x) - 9.5, max(-9. - w.z, w.z - 7.))); }
@fragment fn fsEspejo(v: S) -> Sale { if (fuera(v.w)) { discard; } let i = normalize(v.w - M.cam.xyz); let ch = charco(v.w.xz); let o = onda2(v.w.xz, ch); let r = normalize(vec3f(i.x + o.x, max(-i.y, .02) + abs(o.y) * .6, i.z + o.y * .2)); var c = pintura(r, 1.5 + 2.5 * (1. - ch)); let z = azotea(v.w, r); c = mix(c, z.rgb, z.a * A.gol.w);
  c *= mix(vec3f(.62, .60, .72), vec3f(.92, .92, 1.), ch); c = mix(c, A.aire.rgb * .6, A.med.x * .5); return da(c * vec3f(.22, .19, .32), c, dibujado(v.w, uvDe(v.s)), vel(v.w, v.w)); }
@fragment fn fsSuelo(v: S) -> Sale {
  let q = v.w.xz; let ch = charco(q); let t = textureSample(tSue, sRep, q / 5.2 + .13).rgb; let l = dot(t, vec3f(.3, .5, .2)); let vi = normalize(M.cam.xyz - v.w); let so = arrojada(v.w, vec3f(0., 1., 0.)); let lejos = distance(v.w, M.cam.xyz);
  var c = mix(vec3f(l), t, .55) * mix(A.aire.rgb, A.filo.rgb, .25) * 3.4; let lc = A.luz.xyz - v.w; c += t * vec3f(1., .55, .12) * A.filo.w * .5 / (dot(lc, lc) + .3); c *= mix(.34, 1., mix(1., so, A.sol.w));
  let canto = smoothstep(.0, .5, charco(q + vec2f(0., .035)) - ch); c += A.filo.rgb * canto * .35;      // la luz que recoge el borde del agua
  let fr = pow(1. - max(vi.y, 0.), 4.); let a = mix(mix(.86, .42, fr), mix(.34, .05, fr), ch) * mix(1., 1.18, (1. - so) * A.sol.w); let ne = A.aire.w * smoothstep(5., 22., lejos) * (1. - A.med.x); if (fuera(v.w)) { discard; } let si = dibujado(v.w, uvDe(v.s)); let al = max(mix(min(a, 1.), 1., ne), pretil(v.w)); c = mix(mix(c, A.aire.rgb, ne), vec3f(.17, .10, .19), pretil(v.w));
  return Sale(vec4f(select(c * vec3f(.24, .21, .34), c / Es.mas.y, si) * al, al), vec4f(vel(v.w, v.w), 2., al)); }

// ---------- lluvia quieta ----------
// cada gota es una lente: enseña el fondo del revés, con su filo oscuro y su brillo. Cuando sale el Stand huyen de él y se estiran
struct G { @builtin(position) s: vec4f, @location(0) u: vec2f, @location(1) w: vec3f, @location(2) wP: vec3f, @location(3) @interpolate(flat) h: f32 };
fn huye(g: vec4f, em: f32) -> vec3f { let ha = g.xyz - A.foco.xyz; let l = max(length(ha), .5); return g.xyz + ha / l * em * exp(-.16 * l); }
@vertex fn vsGota(@builtin(vertex_index) i: u32, @location(0) g: vec4f) -> G {
  let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.; let c = huye(g, A.foco.w); let p = huye(g, A.cla.w); let d = c - p; let l = length(d); let di = select(vec3f(0., 1., 0.), d / max(l, 1e-5), l > .002); let vi = normalize(M.cam.xyz - c); let la = normalize(cross(di, vi)); let ta = g.w * .0125 * smoothstep(1., 1.9, distance(c, M.cam.xyz)); let o = la * q.x * ta + di * q.y * (ta * 2.1 + min(l, .5));
  return G(M.vp * vec4f(c + o, 1.), q, c + o, p + o, g.w); }
@fragment fn fsGota(v: G) -> Sale {
  let y = v.u.y; let an = sqrt(max(0., 1. - y * y)) * mix(1., .30, smoothstep(-.35, 1., y)); let x = v.u.x / max(an * .92, .02); if (abs(x) > 1.) { discard; } let r = normalize(v.w - M.cam.xyz); let c0 = pintura(normalize(r + M.r.xyz * -x * .42 + M.u.xyz * (-y * .30 + .10)), 4.);
  let bo = max(abs(x), abs(y)); var c = c0 * mix(1.5, .42, smoothstep(.45, .95, bo)); c = mix(c, A.filo.rgb * 1.5 + .25, smoothstep(.62, .50, length((vec2f(x, y) - vec2f(-.32, .05)) * vec2f(1.6, 1.)))); c = mix(c, A.filo.rgb, smoothstep(.72, .80, bo) * step(y, .1) * step(0., x) * .8);
  c = mix(c, c0, smoothstep(5., 12., distance(v.w, M.cam.xyz)) * .75); return da(c * .4, c, dibujado(v.w, uvDe(v.s)), vel(v.w, v.wP)); }

// ---------- humo dibujado: bolas que se abren desde el golpe, en tres tonos y con su línea ----------
struct H { @builtin(position) s: vec4f, @location(0) u: vec2f, @location(1) w: vec3f, @location(2) @interpolate(flat) k: vec4f };
const BOLAS = 44u;
@vertex fn vsHumo(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> H {
  let a = azar(n + 11u); let b = azar(n + 977u); let t = max(A.humo.w - a.w * .12, 0.); let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.; let an = 6.2832 * (f32(n) + a.x) / f32(BOLAS); let sale = 1. - exp(-t * 4.2); let R = mix(.35, 2.5 + 1.7 * a.y, sale) * A.hum2.w; let c = A.humo.xyz + vec3f(cos(an) * R, .10 + (.18 + .55 * b.x) * sale * A.hum2.w + t * .16 * b.y, -abs(sin(an)) * R * .8);
  let ta = (.20 + .52 * b.z) * A.hum2.w * (sale * .85 + .25 + t * .16); let gi = (a.z - .5) * 2. + t * (a.z - .5) * 1.2; let g = vec2f(q.x * cos(gi) - q.y * sin(gi), q.x * sin(gi) + q.y * cos(gi)); let w = c + (M.r.xyz * q.x + M.u.xyz * q.y) * ta;
  return H(select(M.vp * vec4f(w, 1.), vec4f(0., 0., -1., 1.), A.humo.w < 0. || w.y < -3.), g, w, vec4f(a.x * 40., t, gi, b.w)); }
@fragment fn fsHumo(v: H) -> Sale {
  let tt = floor(v.k.y * 12.) / 12.; let s = v.k.x; let r = length(v.u); let an = v.u / max(r, .001); let bo = .66 + .20 * abs(sin(mR2(an * 1.7 + s) * 7. + s)) * 1. + .10 * (mR2(an * 4. + s + tt * .7) - .5); let d = bo - r; let e = fwidth(d) + .004;
  let come = ruido2(v.u * 2.6 + s + vec2f(0., tt * .5)); let roe = smoothstep(.35, 1.9, v.k.y + v.k.w * .35); let vivo = min(d, (come - roe * 1.05 + .12) * .8); let al = smoothstep(-e, e, vivo); if (al < .01) { discard; }
  var n = vec3f(v.u / bo, 0.); n.z = sqrt(max(0., 1. - dot(n.xy, n.xy))); n += vec3f(mR2(v.u * 4. + s) - .5, mR2(v.u * 4. + s + 9.) - .5, 0.) * .9; let cg = cos(-v.k.z); let sg = sin(-v.k.z); let m = normalize(M.r.xyz * (n.x * cg - n.y * sg) + M.u.xyz * (n.x * sg + n.y * cg) - M.f.xyz * n.z); let l = dot(m, A.sol.xyz) * .5 + .5; let f = fwidth(l) + .01;
  let lu = A.hum2.rgb; let me = mix(lu, A.aire.rgb, .55) * .75; let os = A.aire.rgb * vec3f(.42, .36, .52); var c = mix(os, me, smoothstep(.50 - f, .50 + f, l)); c = mix(c, lu, smoothstep(.74 - f, .74 + f, l)); let ra = dot(m, A.contra.xyz); c = mix(c, A.filo.rgb, smoothstep(.62, .66, ra * (1. - n.z * .6)) * .9); c = mix(c, TINTA * 2., (1. - smoothstep(.022, .022 + e * 1.5, vivo)) * .8);
  let a = al * mix(.96, .0, smoothstep(1.5, 2.6, v.k.y)); return Sale(vec4f(c * a / Es.mas.y, a), vec4f(vel(v.w, v.w), 2., a)); }

// ---------- chispas: suman luz ----------
struct B { @builtin(position) s: vec4f, @location(0) u: vec2f, @location(1) @interpolate(flat) k: f32 };
@vertex fn vsBrasa(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> B {
  let a = azar(n * 3u + 5u); let b = azar(n * 7u + 77u); let t = A.viento.w; let ve = vec3f((b.x - .5) * .7, .5 + 1.5 * b.y, (b.z - .5) * .5) + normalize(A.viento.xyz + vec3f(0., .0001, 0.)) * length(A.viento.xyz) * 14.; let f = fract(a.w + t * (.22 + .25 * b.w)); let c = vec3f((a.x - .5) * 7., a.y * 2.6 - .6, (a.z - .72) * 6.5) + ve * f * 1.8 + vec3f(sin(t * 5. + a.x * 40.), cos(t * 4. + a.y * 40.), 0.) * .05;
  let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.; let di = normalize(ve); let la = normalize(cross(di, M.cam.xyz - c)); let ta = (.004 + .009 * b.w * b.w); let w = c + la * q.x * ta + di * q.y * ta * (2. + 3. * length(ve)); let z = distance(c, M.cam.xyz); return B(select(vec4f(0., 0., -1., 1.), M.vp * vec4f(w, 1.), z > .5 && f32(n) < A.brasa.w), q, sin(f * 3.1416) * smoothstep(.5, 1.1, z)); }
@fragment fn fsBrasa(v: B) -> Sale { let d = max(0., 1. - length(v.u)); return Sale(vec4f(A.brasa.rgb * d * (1. + 2. * d) * v.k / Es.mas.y, 0.), vec4f(0.)); }
`;
// ---------- la ciudad desde arriba ----------
// Es una pintura con relieve: cada punto de tUrb se lleva a su sitio desde el proyector, a la altura que dice tRel (1 = 34 m sobre la calle), así que al subir los edificios se mueven unos delante de otros.
// El edificio de Mati es una caja con su fachada y su azotea pintadas. PROYECTOR, en acto.js, es donde acaba la cámara.
export const URBE = (P) => ACTO + /* wgsl */`
@group(2) @binding(0) var tUrb: texture_2d<f32>; @group(2) @binding(1) var tRel: texture_2d<f32>; @group(2) @binding(2) var tTec: texture_2d<f32>; @group(2) @binding(3) var tFac: texture_2d<f32>;
const HONDO = -34.; const PRO = vec3f(${P.pos.map((x) => x.toFixed(4))}); const FRE = vec3f(${P.f.map((x) => x.toFixed(5))}); const ARR = vec3f(${P.u.map((x) => x.toFixed(5))}); const ABRE = ${P.abre.toFixed(4)}; const LADO = ${P.lado}u;
struct U { @builtin(position) s: vec4f, @location(0) w: vec3f, @location(1) u: vec2f, @location(2) @interpolate(flat) k: u32 };
fn alto(u: vec2f) -> f32 { let n = vec2f(textureDimensions(tRel)); return textureLoad(tRel, vec2i(clamp(u * n, vec2f(0.), n - 1.)), 0).r * 34.; }
@vertex fn vsUrbe(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> U {
  let u = vec2f(f32(i >> 1u), f32(n + (i & 1u))) / f32(LADO); let r = FRE + (u.x * 2. - 1.) * ABRE * vec3f(1., 0., 0.) + (1. - u.y * 2.) * ABRE * ARR; let h = min(alto(u), 29.); let w = PRO + r * ((HONDO + h - PRO.y) / r.y); return U(M.vp * vec4f(w, 1.), w, u, 0u); }
// lo que queda más allá de la pintura
@vertex fn vsLejos(@builtin(vertex_index) i: u32) -> U { let w = vec3f(mix(-2600., 2600., f32(i & 1u)), HONDO, mix(-2600., 2600., f32(i >> 1u))); return U(M.vp * vec4f(w, 1.), w, vec2f(0.), 9u); }
// la casa: 0 azotea, 1 fachada, 2 y 3 los lados
@vertex fn vsCasa(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> U { let a = f32(i & 1u); let b = f32(i >> 1u); var w = vec3f(mix(-9.5, 9.5, a), 0., mix(-9., 7., b)); if (n == 1u) { w = vec3f(mix(-9.5, 9.5, a), HONDO * b, 7.); } if (n > 1u) { w = vec3f(select(-9.5, 9.5, n == 2u), HONDO * b, mix(7., -9., a)); } return U(M.vp * vec4f(w, 1.), w, vec2f(a, b), n); }
const NOCHE = vec3f(.016, .019, .062);
fn entre(c: vec3f, w: vec3f) -> vec3f { let d = distance(w, M.cam.xyz); let q = w.xz * .021 + vec2f(A.viento.w * .05, 2.); let ba = smoothstep(17., 1., w.y - HONDO) * smoothstep(.44, .72, ruido2(q)); var o = mix(c, vec3f(.075, .085, .19) + c * .35, ba * .62);
  // de cerca, y lejos de donde está pintada, los tejados se estiran: ahí la cámara sube entre bruma
  let le = smoothstep(14., 80., distance(M.cam.xyz, PRO)); let ni = .55 + .75 * ruido2(w.xz * .045 + vec2f(A.viento.w * .4, 0.)); o = mix(o, vec3f(.055, .050, .125) * ni + c * vec3f(.42, .30, .34), le * .88 * smoothstep(8., 26., length(w.xz + vec2f(0., 1.)))); return mix(o, NOCHE * 1.5, smoothstep(230., 520., d) * .85); }
fn sale(c: vec3f, w: vec3f, a: f32) -> Sale { return Sale(vec4f(c / Es.mas.y * a, a), vec4f(vel(w, w), 2., a)); }
@fragment fn fsLejos(v: U) -> Sale { let d = length(v.w.xz); let c = mix(NOCHE * (1. + .5 * ruido2(v.w.xz * .01)), A.aire.rgb * .22, smoothstep(500., 2300., d) * .7); return sale(c, v.w, A.med.x); }
@fragment fn fsUrbe(v: U) -> Sale {
  let t = textureSample(tUrb, sFij, v.u).rgb; var c = pow(t, vec3f(1.12)) * 1.12; let luz = smoothstep(.16, .55, t.r - t.b * .6); c += t * luz * (1.1 + .25 * sin(A.viento.w * 3. + mH21(floor(v.u * 260.)) * 40.));
  let bo = min(min(v.u.x, 1. - v.u.x), min(v.u.y * .6, 1. - v.u.y)); return sale(entre(c, v.w), v.w, A.med.x * smoothstep(0., .05, bo)); }
@fragment fn fsCasa(v: U) -> Sale {
  let te = textureSample(tTec, sFij, v.u).rgb; let fa = textureSample(tFac, sFij, vec2f(select(v.u.x, .08 + v.u.x * .84, v.k > 1u), v.u.y)).rgb; if (v.k == 0u) {
    // la luz del Stand cae en la azotea, y Mati y él dan sombra
    let q = v.w.xz - vec2f(A.foco.x, A.foco.z); let so = arrojada(v.w, vec3f(0., 1., 0.)); let ce = exp(-dot(q, q) * .022); return sale(te * mix(vec3f(1.25), vec3f(2.7, 1.9, 1.15), ce) * mix(.45, 1., so) + vec3f(.10, .045, .01) * ce * so, v.w, A.med.x); }
  let luz = smoothstep(.16, .55, fa.r - fa.b * .6); return sale(entre((fa * 1.35 + fa * luz) * select(.55, 1., v.k == 1u), v.w), v.w, A.med.x); }
`;
export const CARTA = ACTO + /* wgsl */`
// la carta: vértices ya en el mundo
struct T { @builtin(position) s: vec4f, @location(0) w: vec3f, @location(1) wP: vec3f, @location(2) uv: vec2f, @location(3) n: vec3f };
@vertex fn vsCarta(@location(0) p: vec3f, @location(1) q: vec3f, @location(2) uv: vec2f, @location(3) n: vec3f) -> T { return T(M.vp * vec4f(p, 1.), p, q, uv, n); }
@group(2) @binding(0) var tCarta: texture_2d<f32>;      // el relieve de la carta: la cara a la izquierda y el dorso a la derecha
@fragment fn fsCarta(v: T) -> Sale {
  let n = normalize(v.n); let vi = normalize(M.cam.xyz - v.w); let r = dot(reflect(-vi, n), A.sol.xyz); let atras = step(2., v.uv.x); let u = vec2f(v.uv.x - 4. * atras, v.uv.y); let m = max(abs(u.x), abs(u.y)); let q = u * vec2f(.075, .1125);
  let tu = vec2f((u.x * mix(1., -1., atras) * .5 + .5 + atras) * .5, .5 - u.y * .5); let re = textureSample(tCarta, sFij, tu).rgb; let so = textureSample(tCarta, sFij, tu + vec2f(-.0035, -.0045)).r; let e = max(fwidth(re.r), .04) * .8; let al = smoothstep(.55 - e, .55 + e, re.r); let es = smoothstep(.4, .6, re.b); let sm = smoothstep(.5 - e, .5 + e, so) * (1. - al);
  // prisma: láminas de color que corren con la luz y con el giro de la carta, en bandas secas; el relieve, en tres tonos, y el esmalte, casi negro
  let ca = fract((q.x * 1.1 + q.y) * 3.4 + r * .55 + re.g * .35 + A.viento.w * .06); let ba = floor(ca * 6.) / 6.; let ir = .5 + .5 * cos(6.2832 * (ba + vec3f(.02, .36, .68))); let fi = step(.9, fract(ca * 6.)) * (1. - es); let luz = step(-.2, r);
  let eg = max(fwidth(re.g), .02); let to = .34 + .36 * smoothstep(.36 - eg, .36 + eg, re.g) + .42 * smoothstep(.62 - eg, .62 + eg, re.g);
  var c = mix(vec3f(.42, .20, .62), vec3f(.95, .92, 1.05), .30 + .30 * luz) * (.45 + .75 * ir) * to; c = mix(c, vec3f(1.2, 1.15, 1.2) * to, fi * .5); c = mix(c, vec3f(.13, .05, .30) + .10 * ir, es); c = mix(c, vec3f(.05, .015, .11), sm * .8); c = mix(c, vec3f(1.3, 1.22, 1.05), al); c = mix(c, vec3f(.03, .008, .05), step(.985, m));
  return da(noche(mix(vec3f(1., .55, .07), vec3f(1., .8, .4), al), n, vi, v.w, .28, 1.) + vec3f(.32, .10, .005) * .8, c, dibujado(v.w, uvDe(v.s)), vel(v.w, v.wP)); }
`;
export const ARENA = ACTO + /* wgsl */`
// la arena: granos de canto seco, estirados hacia donde van, y bolas de polvo en dos tonos que les dan cuerpo. p: sitio y tamaño; q: dónde estaba y su tono (2 o más, polvo)
struct T { @builtin(position) s: vec4f, @location(0) w: vec3f, @location(1) wP: vec3f, @location(2) u: vec2f, @location(3) @interpolate(flat) k: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32, @location(0) p: vec4f, @location(1) q: vec4f) -> T {
  let u = vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.; let d = p.xyz - q.xyz; let l = length(d); let polvo = q.w >= 2.; let vi = normalize(M.cam.xyz - p.xyz); let di = select(M.u.xyz, d / max(l, 1e-5), l > .0008 && !polvo); let la = normalize(cross(di, vi)); let z = distance(M.cam.xyz, p.xyz);
  let ta = max(p.w, z * M.u.w * M.tam.w * 1.1); let o = la * u.x * ta + normalize(cross(vi, la)) * u.y * (ta + select(min(l * .5, .035), 0., polvo)); return T(M.vp * vec4f(p.xyz + o, 1.), p.xyz + o, q.xyz + o, u, vec2f(q.w, f32(n % 97u))); }
@fragment fn fs(v: T) -> Sale {
  let r = length(v.u); let bo = select(1., .72 + .30 * (mR2(v.u * 2.3 + v.k.y * 3.7 + A.viento.w * .8) - .35) + .12 * (mR2(v.u * 7. + v.k.y) - .5), v.k.x >= 2.); let n = v.u / bo; let l = dot(M.r.xyz * n.x + M.u.xyz * n.y - M.f.xyz * sqrt(max(0., 1. - dot(n, n))), A.sol.xyz) + .5 * (mR2(v.u * 5. + v.k.y) - .5); let e = fwidth(l) + .01; if (r > bo) { discard; }
  var c: vec3f; let os = vec3f(.34, .13, .035); let me = vec3f(.86, .44, .07); let cl = vec3f(1.12, .80, .30);
  if (v.k.x >= 2.) { c = mix(mix(os, me, .35), me, smoothstep(-.05 - e, -.05 + e, l)); c = mix(c, mix(me, cl, .8), smoothstep(.55 - e, .55 + e, l)); }
  else { c = select(select(os, me, v.k.x > .22), select(cl, vec3f(1.5, 1.25, .72), v.k.x > .86), v.k.x > .55); }
  c *= .82 + .18 * min(A.filo.w, 1.6); return da(c * .6, c, dibujado(v.w, uvDe(v.s)), vel(v.w, v.wP)); }
`;
// ---------- el acabado: brillo de película, golpes dibujados y la página del principio ----------
// luces a un cuarto, un octavo y un dieciseisavo: la primera deja solo lo claro
export const LUCES = ACTO + /* wgsl */`
@group(2) @binding(0) var tIm: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1., 0., 1.); }
fn junta(s: vec4f, k: f32) -> vec3f { let t = 1. / vec2f(textureDimensions(tIm)); let u = s.xy * k * t; var c = vec3f(0.); for (var i = 0; i < 16; i++) { let o = (vec2f(f32(i & 3), f32(i >> 2u)) - 1.5) * k * .5; let p = o / k; c += min(textureSampleLevel(tIm, sFij, u + o * t, 0.).rgb, vec3f(12.)) * (1. - .28 * abs(p.x)) * (1. - .28 * abs(p.y)); } return c / 9.86; }
@fragment fn fsClaro(@builtin(position) s: vec4f) -> @location(0) vec4f { let c = junta(s, 4.) * Es.mas.y; let l = max(c.r, max(c.g, c.b)); return vec4f(c * smoothstep(.42, 1.05, l), 1.); }
@fragment fn fsMedia(@builtin(position) s: vec4f) -> @location(0) vec4f { return vec4f(junta(s, 2.), 1.); }
`;
export const ACABA = ACTO + /* wgsl */`
@group(2) @binding(0) var tIm: texture_2d<f32>; @group(2) @binding(1) var t4: texture_2d<f32>; @group(2) @binding(2) var t8: texture_2d<f32>; @group(2) @binding(3) var t16: texture_2d<f32>; @group(2) @binding(4) var tZ: texture_depth_2d;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1., 0., 1.); }
fn blanda(t: texture_2d<f32>, u: vec2f) -> vec3f { let p = 1. / vec2f(textureDimensions(t)); return (textureSampleLevel(t, sFij, u + p * vec2f(-.6, -.6), 0.).rgb + textureSampleLevel(t, sFij, u + p * vec2f(.6, -.6), 0.).rgb + textureSampleLevel(t, sFij, u + p * vec2f(-.6, .6), 0.).rgb + textureSampleLevel(t, sFij, u + p * vec2f(.6, .6), 0.).rgb) * .25; }
// golpe dibujado: uno o dos fotogramas a tinta. Mati, en masas de negro y blanco; detrás, brochazos que salen del centro
fn golpe(c: vec3f, u: vec2f) -> vec3f {
  let d = (u - .5) * vec2f(Es.mas.w, -1.) - A.centro.xy; let r = length(d); let an = atan2(d.y, d.x); let s = A.gol.y; let z = textureLoad(tZ, vec2i(clamp(u, vec2f(0.), vec2f(.9999)) * M.tam.xy), 0); let fig = z > M.cam.w / 9.;
  let l = dot(c, vec3f(.35, .5, .15)); let n1 = mR2(vec2f(an * 9. + s * 7., r * 1.6 - s)); let n2 = mR2(vec2f(an * 34. + s * 3., r * 2.2)); let br = smoothstep(.50, .56, n1 * .62 + n2 * .38 + .30 * smoothstep(.15, 1.1, r) - .08); let se = smoothstep(.35, .5, mR2(vec2f(an * 70., r * 5. + s)));
  let lu = smoothstep(.13, .16, l); let k = i32(A.gol.x + .5); let ne = vec3f(.006, .003, .012); let bl = vec3f(1., .985, .95); let ro = vec3f(.90, .015, .03);
  if (k == 1) { return select(mix(bl, ne, br * se), mix(ne, bl, lu), fig); } if (k == 2) { return select(mix(ro, ne, br * se), mix(ne, bl, smoothstep(.30, .34, l)), fig); } return select(mix(ne, bl, br * se), mix(bl, ne, lu), fig); }
// la página: tinta, papel y trama de puntos, con recuadro. El color entra como acuarela, con el borde cargado
fn pagina(c: vec3f, col: vec3f, u: vec2f) -> vec3f {
  let a = vec2f(Es.mas.w, 1.); let p = u * a; let z = textureLoad(tZ, vec2i(clamp(u, vec2f(0.), vec2f(.9999)) * M.tam.xy), 0); let l = dot(c, vec3f(.30, .52, .18)) * select(1., 1.9, z > M.cam.w / 7.2); let q = mat2x2f(.7071, .7071, -.7071, .7071) * p * 118.; let pu = length(fract(q) - .5); let w = 118. * M.tam.w * 1.1;
  let tono = 1. - smoothstep(.07, .52, l); let ra = .62 * sqrt(tono); let tr = smoothstep(ra + w, ra - w, pu) * step(.04, tono); let papel = vec3f(.955, .93, .86) * (.97 + .06 * mR2(p * 90.)); let ne = vec3f(.022, .016, .035); var m = mix(papel, ne, max(tr, smoothstep(.10, .06, l)));
  let bo = min(min(u.x, 1. - u.x) * a.x, min(u.y, 1. - u.y)); m = mix(m, ne, step(bo, .034)); m = mix(m, papel, step(bo, .026));
  let d = length((u - .5) * vec2f(a.x, -1.) - A.pag.xy) + .16 * (mR2(p * 3.1) - .5) + .05 * (mR2(p * 11.) - .5) + .02 * (mR2(p * 40.) - .5) - A.pag.z; let moja = smoothstep(.004, -.004, d); let carga = smoothstep(-.09, 0., d) * moja; let oro = smoothstep(.035, 0., d) * (1. - moja);
  return mix(mix(m, vec3f(1., .72, .16), oro * .85), col * (1. - .45 * carga) + vec3f(.55, .30, .02) * carga * .5, moja); }
fn compone(u: vec2f) -> vec3f { let c = pelicula(u); if (A.pag.w < .5) { return c; } return pagina(textureSampleLevel(tIm, sFij, u, 0.).rgb * Es.mas.y, c, u); }
fn pelicula(u: vec2f) -> vec3f {
  let k = A.gol.z; let d = u - .5; let r2 = dot(d, d); let ab = d * r2 * .006 * k * (1. + 6. * A.rayo.w); let c0 = vec3f(textureSampleLevel(tIm, sFij, u - ab, 0.).r, textureSampleLevel(tIm, sFij, u, 0.).g, textureSampleLevel(tIm, sFij, u + ab, 0.).b) * Es.mas.y; if (A.gol.x > .5) { return golpe(c0, u); }
  let g = blanda(t4, u) * .16 + blanda(t8, u) * .20 + blanda(t16, u) * .26; var c = 1. - (1. - min(c0, vec3f(1.))) * (1. - min(g * k, vec3f(.85))); c *= 1. - r2 * .62 * k; let gr = fract(sin(dot(floor(u * M.tam.xy), vec2f(12.9898, 78.233)) + floor(M.t.x * 12.) * 3.1) * 43758.5453) - .5; return max(c * (1. + gr * .05 * k), vec3f(0.)); }
@fragment fn fsCine(@builtin(position) s: vec4f) -> @location(0) vec4f { return vec4f(compone(uvDe(s)) / Es.mas.y, 1.); }
@fragment fn fs(@builtin(position) s: vec4f) -> Sale { return Sale(vec4f(compone(uvDe(s)) / Es.mas.y, 1.), vec4f(0., 0., 2., 1.)); }
`;
