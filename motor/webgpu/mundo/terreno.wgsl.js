import { PINTADO } from '../pintado.wgsl.js';
import { CERCA } from './cerca.wgsl.js';
// Terreno, agua y lo que comparten con lo sembrado: de dónde sale la altura, la normal y la sombra en cualquier punto del mundo.
export const MUNDO = /* wgsl */`
fn conAire(c: vec3f, uv: vec2f, z: f32) -> vec3f { let d = M.f.xyz + M.r.xyz * (uv.x * 2. - 1.) * M.r.w + M.u.xyz * (1. - uv.y * 2.) * M.u.w; return conBruma(lejania(c, d * z), uv, min(z, LEJOS)); }      // lejania(color, desde el ojo): la da la zona
struct Mundo { a: vec4f, b: vec4f, agua: vec4f, mira: vec4f, cerca: mat4x4f, esp: array<vec4f, 32>, mapa: vec4f, nivel: array<vec4f, 33> };      // a, b: mapa fino y mapa lejano (origen x, z, lado, puntos). agua: nivel, hay. mira: centro del ojo sin temblor y paso de malla. mapa: es un sitio medido, hay detalle de cerca, sigue el fondo medido. nivel: altura del río de oeste a este
@group(1) @binding(0) var<uniform> E: Mundo;
@group(1) @binding(1) var tAlt: texture_2d<f32>; @group(1) @binding(2) var tAltL: texture_2d<f32>;
@group(1) @binding(3) var tNor: texture_2d<f32>; @group(1) @binding(4) var tNorL: texture_2d<f32>; @group(1) @binding(5) var tLuz: texture_2d<f32>; @group(1) @binding(6) var tLuzL: texture_2d<f32>;
@group(1) @binding(7) var tCerca: texture_depth_2d; @group(1) @binding(8) var tMapa: texture_2d_array<f32>;      // color del suelo y altura de los árboles: capa 0 el mapa fino, capa 1 el lejano
fn bili(t: texture_2d<f32>, q: vec2f, n: f32) -> f32 { let x = clamp(q * n - .5, vec2f(0.), vec2f(n - 1.001)); let i = vec2i(x); let f = fract(x); return mix(mix(textureLoad(t, i, 0).r, textureLoad(t, i + vec2i(1, 0), 0).r, f.x), mix(textureLoad(t, i + vec2i(0, 1), 0).r, textureLoad(t, i + vec2i(1, 1), 0).r, f.x), f.y); }
fn dentro(q: vec2f) -> f32 { let d = min(min(q.x, q.y), min(1. - q.x, 1. - q.y)); return select(smoothstep(.002, .03, d), step(0., d), E.mapa.z > .5); }       // 1 en el mapa fino, 0 fuera; en el borde se funden, salvo si fuera sigue el fondo medido
fn uvA(p: vec2f) -> vec2f { return (p - E.a.xy) / E.a.z; } fn uvB(p: vec2f) -> vec2f { return (p - E.b.xy) / E.b.z; }
fn alto(p: vec2f) -> f32 { let q = uvA(p); let k = dentro(q); var h = 0.; if (k > 0.) { h += k * bili(tAlt, q, E.a.w); } if (k < 1.) { h += (1. - k) * bili(tAltL, uvB(p), E.b.w); } return h; }
fn norm(p: vec2f, niv: f32) -> vec4f { let q = uvA(p); let k = dentro(q); return mix(textureSampleLevel(tNorL, sFij, uvB(p), max(niv - 4., 0.)), textureSampleLevel(tNor, sFij, q, niv), k); }
fn luzEn(p: vec2f) -> vec4f { let q = uvA(p); return mix(textureSampleLevel(tLuzL, sFij, uvB(p), 0.), textureSampleLevel(tLuz, sFij, q, 0.), dentro(q)); }
fn abreN(q: vec2f) -> vec3f { let a = q * 2. - 1.; return vec3f(a.x, sqrt(max(0., 1. - dot(a, a))), a.y); }
fn nivel(x: f32) -> f32 { if (E.mapa.x < .5) { return E.agua.x; } let u = clamp((x - E.a.x) / E.a.z, 0., .9999) * 128.; let i = u32(u); return mix(E.nivel[i / 4u][i % 4u], E.nivel[(i + 1u) / 4u][(i + 1u) % 4u], fract(u)); }
fn mapa(p: vec2f, niv: f32) -> vec4f { let q = uvA(p); let c = mix(textureSampleLevel(tMapa, sFij, uvB(p), 1, max(niv - 3., 0.)), textureSampleLevel(tMapa, sFij, q, 0, niv), dentro(q)); return vec4f(c.rgb * c.rgb * .42, c.a * 51.); }
fn solNubes(p: vec3f) -> f32 { return nubeSol(p); }      // la da el aire de la zona
fn centroCerca() -> vec2f { return E.mira.xz + normalize(M.f.xz + vec2f(1e-5)) * E.mira.w * .7; }
fn solArboles(p: vec3f, g: f32) -> f32 {      // sombra de árboles y rocas alrededor de la cámara
  let q = enSombra(E.cerca, p); let b = max(abs(q.x - .5), abs(q.y - .5)); if (b > .495) { return 1.; } var s = 0.;
  for (var i = 0; i < 6; i++) { let a = (f32(i) + g) * 2.39996; s += textureSampleCompareLevel(tCerca, sCmp, q.xy + sqrt((f32(i) + .5) / 6.) * .0011 * vec2f(cos(a), sin(a)), q.z + .0012); } return mix(s / 6., 1., max(smoothstep(.42, .495, b), smoothstep(.88, 1.08, distance(p.xz, centroCerca()) / E.mira.w)));
}
// de cerca, bultos que el mapa no guarda: la roca sale y entra según su cara
fn bulto(p: vec3f, N: vec3f, d: f32) -> vec3f { let fd = 1. - smoothstep(60., 600., d); if (fd <= 0.) { return vec3f(0.); } let pe = smoothstep(.93, .6, N.y); let r = textureSampleLevel(tRui, sRep, p / vec3f(37., 61., 37.), 0.); let r2 = textureSampleLevel(tRui, sRep, p / 11., 0.); return N * fd * ((r.b - .5) * mix(7., 3., E.mapa.x) * pe + (r2.a - .4) * 2.4 * pe + (r2.b - .5) * .5); }
// Cerca, la sombra de cada árbol; lejos, la del bosque entero, que ya está en el mapa. Se pasa de una a otra poco a poco.
fn solMundo(p: vec3f, l: vec4f, g: f32) -> f32 {
  let y = p.y + (g - .5) * 2.; let lejos_ = smoothstep(-3., 5., y - l.x); if (E.mapa.x < .5) { return lejos_ * solArboles(p, g) * solNubes(p); }
  let k = smoothstep(.45, .95, distance(p.xz, centroCerca()) / E.mira.w); var s = lejos_ * k; if (k < 1.) { s += (1. - k) * smoothstep(-3., 5., y - l.z) * solArboles(p, g); } return s * solNubes(p);
}
`;

export const TERRENO = (zona) => MUNDO + /* wgsl */`
@group(2) @binding(0) var tC: texture_2d_array<f32>; @group(2) @binding(1) var tN: texture_2d_array<f32>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) f: f32 };
struct Mat { roca: i32, eR: f32, tR: vec3f, s1: i32, e1: f32, t1: vec3f, s2: i32, e2: f32, t2: vec3f, kR: f32, k2: f32, rug: f32, copa: vec3f, cer: vec3i };      // roca y dos suelos: foto, metros que mide, tinte; cuánto manda la roca y cuánto el segundo suelo; color del bosque de lejos; fotos de cerca de los dos suelos y la roca (0, ninguna)
${zona.materia}
${CERCA}
@vertex fn vs(@builtin(vertex_index) i: u32, @location(0) n: vec4f) -> V {      // n: esquina x, z, lado, tope de distancia
  let m = 65u; var c = vec2f(f32(i % m), f32(i / m)); let paso = n.z / 64.; let p0 = n.xy + c * paso; let d = distance(vec3f(p0.x, alto(p0), p0.y), E.mira.xyz);
  let k = smoothstep(.72, .97, d / n.w); c -= fract(c * .5) * 2. * k; let q = n.xy + c * paso; var p = vec3f(q.x, alto(q), q.y);
  if (d < 600.) { p += bulto(p, abreN(norm(q, 0.).xy), d); }
  return V(M.vp * vec4f(p, 1.), p, d);
}

struct Foto { c: vec3f, n: vec2f, h: f32 };
fn foto(k: i32, uv: vec2f, dx: vec2f, dy: vec2f) -> Foto { let c = textureSampleGrad(tC, sRep, uv, k, dx * M.jit.w, dy * M.jit.w).rgb; let n = textureSampleGrad(tN, sRep, uv, k, dx * M.jit.w, dy * M.jit.w).rgb; return Foto(mix(c, vec3f(dot(c, vec3f(.3, .6, .1))), E.mapa.x * .94), n.rg * 2. - 1., n.b); }      // en un sitio medido el color lo pone el mapa; la foto, solo el dibujo
// El detalle crece con la distancia: a cada doble de lejos, la foto mide el doble, así que siempre se ve del mismo tamaño y nunca es un grano repetido.
fn escalas(d: f32) -> vec2f { let n = clamp(log2(max(d, 1.) / 55.), 0., 5.); return vec2f(exp2(floor(n)), smoothstep(.25, .75, fract(n))); }
fn capa(k: i32, uv: vec2f, dx: vec2f, dy: vec2f, e: vec2f) -> Foto {
  let a = foto(k, uv / e.x, dx / e.x, dy / e.x); if (e.y < .01) { return a; } let r = mat2x2f(.8, .6, -.6, .8); let s = .5 / e.x; let b = foto(k, r * uv * s, r * dx * s, r * dy * s); if (e.y > .99) { return Foto(b.c, b.n * r, b.h); } return Foto(mix(a.c, b.c, e.y), mix(a.n, b.n * r, e.y), mix(a.h, b.h, e.y));
}
@fragment fn fs(v: V) -> Sale {
  let dx = dpdx(v.p); let dy = dpdy(v.p); let V1 = M.cam.xyz - v.p; let dist = length(V1); let V0 = V1 / dist; let g = grano(v.s.xy); var luz = luzEn(v.p.xz);
  let niv = max(0., log2(max(length(dx.xz), length(dy.xz)) * E.a.w / E.a.z)); var q = norm(v.p.xz, niv); if (E.mapa.x > .5) { let pe = smoothstep(.72, .4, abreN(q.xy).y); if (pe > 0.) { q = norm(v.p.xz, max(niv, pe * 3.2)); } }      // en una pared, cada punto del mapa es una columna de muchos metros: su normal suelta la raya de arriba abajo
  let N0 = abreN(q.xy); let ru = textureSampleLevel(tRui, sRep, v.p.xzy / 510., 0.); let ru2 = textureSampleLevel(tRui, sRep, v.p.xzy / 67., 0.);
  var bosq = luz.z; var cop = 0.; if (E.mapa.x > .5) { cop = mapa(v.p.xz, max(niv - 1., 0.)).a; bosq = smoothstep(2., 6., cop); }
  var m = materia(v.p, N0, q.z, q.w, ru.b * .6 + ru2.b * .4, bosq); let es = escalas(dist);
  var c = vec3f(0.); var n = vec3f(0.); var h = .5; var hs = .5; var kr = 0.; var soC = 1.;
  // suelo
  if (m.kR < .98) { let e = m.e1; var f = Foto(vec3f(0.), vec2f(0.), 0.); var t = m.t1; if (m.k2 < .98) { f = capa(m.s1, v.p.xz / e, dx.xz / e, dy.xz / e, es); f.c *= m.t1; } if (m.k2 > .02) { let e2 = m.e2; let b = capa(m.s2, v.p.xz / e2, dx.xz / e2, dy.xz / e2, es); let k = select(smoothstep(.35, .65, m.k2 + (b.h - f.h) * .35), 1., m.k2 >= .98); f = Foto(mix(f.c, b.c * m.t2, k), mix(f.n, b.n, k), mix(f.h, b.h, k)); } c = f.c; n = vec3f(f.n.x, 0., -f.n.y); hs = f.h; }
  // roca, por las dos caras que más miran
  if (m.kR > .02) {
    var w = pow(abs(N0), vec3f(3.)); w -= min(w.x, min(w.y, w.z)); w /= w.x + w.y + w.z; let e = m.eR; var rc = vec3f(0.); var rn = vec3f(0.); var rh = 0.;
    if (w.x > .02) { let f = capa(m.roca, v.p.zy / e, dx.zy / e, dy.zy / e, es); rc += f.c * w.x; rn += vec3f(0., -f.n.y, f.n.x) * w.x; rh += f.h * w.x; }
    if (w.y > .02) { let f = capa(m.roca, v.p.xz / e, dx.xz / e, dy.xz / e, es); rc += f.c * w.y; rn += vec3f(f.n.x, 0., -f.n.y) * w.y; rh += f.h * w.y; }
    if (w.z > .02) { let f = capa(m.roca, v.p.xy / e, dx.xy / e, dy.xy / e, es); rc += f.c * w.z; rn += vec3f(f.n.x, -f.n.y, 0.) * w.z; rh += f.h * w.z; }
    // vetas grandes: por capas de altura y chorretones
    let ve = textureSampleLevel(tRui, sRep, vec3f(v.p.x / 900., (v.p.y + ru.a * 40.) / 97., v.p.z / 900.), 0.).b; let ch = textureSampleLevel(tRui, sRep, vec3f(v.p.x / 43. + ru.b * 1.6 * E.mapa.x, v.p.y / mix(420., 150., E.mapa.x), v.p.z / 43. + ru.a * 1.6 * E.mapa.x), 0.).b; rc *= m.tR * mix(.8, 1.18, smoothstep(.38, .62, ve)) * mix(1., mix(.42, .9, E.mapa.x), smoothstep(.5, .6, ch) * sat(1.3 - N0.y * 1.5)) * mix(vec3f(1.), vec3f(1.18, .98, .76), smoothstep(.55, .68, ru.b * .5 + ch * .5) * .7);
    // la misma pared siete veces mayor y siempre del mismo tamaño: grietas y bloques grandes, que son los que se ven de lejos
    { let e7 = e * 6.7; let lx = w.x > w.z; let P = select(v.p.xy, v.p.zy, lx) / e7; let Px = select(dx.xy, dx.zy, lx) / e7; let Py = select(dy.xy, dy.zy, lx) / e7; var f = Foto(vec3f(0.), vec2f(0.), 0.); var fu = 2.;
      if (E.mapa.x < .5) { f = capa(m.roca, P + .37, Px, Py, vec2f(1., 0.)); }
      else {      // en un sitio medido la pared se ve entera: dos giros de la foto a manchas, para que ni sus grietas hagan rayas de arriba abajo ni se vea que se repite
        fu = 2.1; let q = smoothstep(.44, .56, textureSampleLevel(tRui, sRep, v.p / vec3f(470., 390., 470.) + .21, 0.).b); let g1 = mat2x2f(.94, .34, -.34, .94); let g3 = mat2x2f(.62, -.785, .785, .62) * .71;
        if (q < .99) { f = foto(m.roca, g1 * P + .37, g1 * Px, g1 * Py); f.n = f.n * g1; } if (q > .01) { var b = foto(m.roca, g3 * P + .11, g3 * Px, g3 * Py); b.n = b.n * g3 * 1.4; f = Foto(mix(f.c, b.c, q), mix(f.n, b.n, q), mix(f.h, b.h, q)); } }
      if (lx) { rn += vec3f(0., -f.n.y, f.n.x) * .8; } else { rn += vec3f(f.n.x, -f.n.y, 0.) * .8; }
      let ma = dot(f.c, vec3f(.3, .6, .1)) / .18; let pared = 1. - w.y; rc *= mix(1., clamp(pow(ma, fu), mix(.16, .3, E.mapa.x), 1.9), pared * mix(.85, 1., E.mapa.x)); rh = mix(rh, rh * (.4 + f.h), pared); }
    let k = select(smoothstep(.3, .7, m.kR + (rh - hs) * .45), 1., m.kR >= .98); kr = k; c = mix(c, rc, k); n = mix(n, rn * mix(1.25, 1.7, E.mapa.x), k); h = mix(hs, rh, k); m.rug = mix(m.rug, .82, k);
  } else { h = hs; }
  // de cerca, foto de 2 m con relieve
  let fc = smoothstep(46., 18., dist) * E.mapa.y; if (fc > 0. && m.cer.x + m.cer.z > 0) {
    let g2 = fract(g * 7.31 + .37); let L = M.sol.xyz; var r: Cer; var b = m.t1 * .18; let k2 = select(m.k2, 0., m.cer.y == 0); let s = m.kR < .97;
    if (s) { if (k2 < .97) { r = suelta(m.cer.x, v.p, dx, dy, V0, L, N0, dist, g); } if (k2 > .03) { let r2 = suelta(m.cer.y, v.p, dx, dy, V0, L, N0, dist, g); var k = 1.; if (k2 < .97) { k = gana(k2, r.h, r2.h); r = junta(r, r2, k); } else { r = r2; } b = mix(b, m.t2 * .18, k); } }
    if (m.kR > .03 && m.cer.z > 0) { let r2 = pared(m.cer.z, v.p, dx, dy, V0, L, N0, dist, g, g2); var k = 1.; if (s) { k = gana(m.kR, r.h, r2.h); r = junta(r, r2, k); } else { r = r2; } b = mix(b, m.tR * .18, k); }
    let l0 = dot(b, vec3f(.3, .6, .1)); let base = b * mix(1., clamp(dot(c, vec3f(.3, .6, .1)) / max(l0, 1e-4), .25, 1.5), .4 + .45 * kr); c = mix(c, base * r.c, fc); n = mix(n, n * (.35 + .5 * kr) + r.n * 1.6, fc); h = mix(h, r.h, fc); m.rug = mix(m.rug, r.rug, fc); soC = mix(1., r.so, fc);
  }
  c *= mix(.72, 1.25, ru2.a) * mix(.86, 1.12, ru.a);
  // orilla y barrancos mojados
  let moj = max(smoothstep(2.2, -.3, v.p.y - nivel(v.p.x) + (h - .5) * 1.4) * E.agua.y, smoothstep(.75, 1., q.z) * .35); c *= mix(1., .5, moj); var rg = mix(m.rug, .3, moj);
  // bosque: tapa el suelo debajo y, cuando ya no quedan árboles que pintar, lo hace de color
  let bo = bosq * smoothstep(.55 - .2 * E.mapa.x, .75 - .2 * E.mapa.x, N0.y); let lej = smoothstep(E.agua.z * .75, E.agua.z, dist); c = mix(c * mix(1., .55, bo), m.copa * mix(.55, 1.35, ru2.a), bo * lej); n *= 1. - .6 * bo * lej;
  if (E.mapa.x > .5 && lej > 0. && bo > 0.) { let e = max(4., dist * .0012); let q0 = mapa(v.p.xz + vec2f(e, 0.), 0.).a - cop; let q1 = mapa(v.p.xz + vec2f(0., e), 0.).a - cop; n -= vec3f(q0, 0., q1) / e * bo * lej * .5; }      // copas de lejos
  let N = normalize(N0 + n * .9); let vx = dpdx(N); let vy = dpdy(N); rg = sqrt(sqrt(min(1., rg * rg * rg * rg + min(.35, (dot(vx, vx) + dot(vy, vy)) * .5)))); let oc = sat(h * .9 + .4) * mix(1., .72, bo * (1. - lej)) * mix(.62, 1., smoothstep(.2, .5, q.w));
  let ndl = dot(N, M.sol.xyz); var so = 0.; if (ndl > 0.) { so = soC * solMundo(v.p + N0 * .4, luz, g) * solDragon(v.p, .008, g, .0005) * mix(1., .55, bo * smoothstep(200., 500., dist) * (1. - lej) * (1. - E.mapa.x)); }
  let am = cielo(normalize(N + vec3f(0., .6, 0.)), 6.) * luz.y * 1.4 + ESOL * vec3f(1., .95, .86) * luz.w * .34;      // cielo que se ve y lo que devuelve la ladera de enfrente
  var L = c * (am * oc + ESOL * sat(ndl) * so); let F0 = vec3f(.03); L += min(brillo(N, V0, M.sol.xyz, rg, F0) * PI, vec3f(1.5)) * ESOL * so; let F = fresnel(F0, sat(dot(N, V0))) * pow(1. - rg, 1.6); L += cielo(reflect(-V0, N), 1. + rg * 6.) * F * oc * luz.y;
  let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conAire(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;

// El monte entero visto desde el sol, sin retoques de cerca
export const MONTE = /* wgsl */`
struct Sol { vp: mat4x4f, caja: vec4f };      // caja: origen x, z, lado, puntos
@group(0) @binding(0) var<uniform> S: Sol; @group(0) @binding(1) var t: texture_2d<f32>;
@vertex fn vsSol(@builtin(vertex_index) i: u32, @location(0) n: vec4f) -> @builtin(position) vec4f {
  let q = n.xy + vec2f(f32(i % 65u), f32(i / 65u)) * n.z / 64.; let x = clamp(vec2i((q - S.caja.xy) / S.caja.z * S.caja.w), vec2i(0), vec2i(i32(S.caja.w) - 1)); return S.vp * vec4f(q.x, textureLoad(t, x, 0).r - 1.5, q.y, 1.);
}`;

// Ríos y lagos a una altura fija. Va después de lo opaco: lee lo pintado para ver el fondo y reflejar la orilla.
export const AGUA = MUNDO + PINTADO.replaceAll('@group(1)', '@group(2)') + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32(i >> 1u) / 128., f32(i & 1u)); var p = vec3f(E.mira.xz + (q - .5) * 30000., 0.).xzy; if (E.mapa.x > .5) { p = vec3f(E.a.x + q.x * E.a.z, 0., E.a.y + q.y * E.a.z); } p.y = nivel(p.x); return V(M.vp * vec4f(p, 1.), p); }
fn olas(p: vec2f, d: f32) -> vec2f { let T = M.t.y; let a = textureSampleLevel(tOla, sRep, p / 83. + vec2f(.008, .011) * T, max(log2(d / 160.), 0.)).xy; let b = textureSampleLevel(tOla, sRep, p.yx / 19. + vec2f(.02, -.017) * T, max(log2(d / 60.), 0.)).yx; let c = textureSampleLevel(tOla, sRep, p / 5.3 + vec2f(-.05, .06) * T, max(log2(d / 18.), 0.)).xy; return a * .16 + b * .16 * sat(1.4 - d / 900.) + c * .16 * sat(1.3 - d / 220.); }
@fragment fn fs(v: V) -> Sale {
  let z = dot(v.p - M.cam.xyz, M.f.xyz); let ze = zEscena(v.s.xy); if (ze < z || z < .1) { discard; } let V1 = M.cam.xyz - v.p; let d = length(V1); let V0 = V1 / d; let g = grano(v.s.xy); let luz = luzEn(v.p.xz); let uv = v.s.xy * M.tam.zw;
  let viento = textureSampleLevel(tRui, sRep, vec3f(v.p.xz / 700., M.t.y * .004), 0.).b; let o = olas(v.p.xz, d) * mix(.35, 1.3, smoothstep(.35, .65, viento)); let N = normalize(vec3f(-o.x, 1., -o.y)); let co = sat(dot(N, V0)); let fr = .02 + .98 * pow(1. - co, 5.);
  let duv = N.xz * vec2f(.05, -.05) * 24. / max(d, 24.) * sat((ze - z) * .3); let zr = zEscena(clamp((uv + duv) * M.tam.xy, vec2f(0.), M.tam.xy - 1.)); let k = select(vec2f(0.), duv, zr > z); let esp = max(select(ze, zr, zr > z) - z, 0.) * d / max(z, .1);
  let so = solMundo(v.p, luz, g) * solDragon(v.p, .008, g, .001); let ci = cielo(vec3f(0., 1., 0.), 6.); let ab = exp(-esp * vec3f(.34, .13, .12)); let den = vec3f(.010, .030, .026) * (ci * luz.y * 1.2 + ESOL * so * .35); var a = textureSampleLevel(tCol, sFij, uv + k, 0.).rgb * ab + den * (1. - ab);
  // reflejo: se busca en la imagen; si no está, monte o cielo
  let R0 = reflect(-V0, N); let R = normalize(vec3f(R0.x, abs(R0.y) + .01, R0.z)); var re = cielo(R, 1.); var s = 3. + 5. * g; var ok = 0.;
  for (var i = 0; i < 22; i++) { let q = v.p + R * s; let c = M.vpN * vec4f(q, 1.); if (c.w < .1) { break; } let e = c.xy / c.w; if (any(abs(e) > vec2f(1.))) { break; } let u = e * vec2f(.5, -.5) + .5; let zz = lejos(textureLoad(tPro, vec2i(u * M.tam.xy), 0)); if (zz < c.w && zz > c.w - s * .4 - 3.) { re = mix(re, textureSampleLevel(tCol, sFij, u, 0.).rgb, smoothstep(1., .85, max(abs(e.x), abs(e.y)))); ok = 1.; break; } s *= 1.36; }
  if (ok < .5) { let q = v.p + R * 260.; let h = alto(q.xz); let q2 = v.p + R * 700.; let h2 = alto(q2.xz); let t = max(smoothstep(-20., 25., h - q.y), smoothstep(-40., 60., h2 - q2.y)); re = mix(re, vec3f(.05, .055, .045) * (ci + ESOL * .3), t * .85); }
  var L = mix(a, re, fr); L += min(brillo(N, V0, M.sol.xyz, .09 + sat(d / 4000.) * .2, vec3f(.02)) * PI, vec3f(9.)) * ESOL * so;
  let es = smoothstep(.6, 0., esp + (textureSampleLevel(tRui, sRep, vec3f(v.p.xz / 3.1, M.t.y * .11), 0.).b - .5) * 1.3) * .35; L = mix(L, vec3f(.55) * (ci * luz.y + ESOL * so * .6), es);
  return Sale(vec4f(conAire(L, uv, z), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;
