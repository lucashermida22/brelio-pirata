// Lo que se ve del paisaje del prado, todo de hilo: suelo, camino y montes de punto, hierba de flecos, ibón de hebras y cielo.
// El color del suelo sale de una sola función, prado(), y la usan también las hebras de hierba: por eso no se nota dónde acaba una y empieza el otro.
import { SOL_BOLA } from '../cosas/cosas.wgsl.js';
export const COMUN_PRADO = SOL_BOLA + /* wgsl */`
@group(1) @binding(0) var tTel: texture_2d_array<f32>;      // telas: 4 fieltro, 5 hebra. rg normal, b alto, a tono
struct Pr { ibon: vec4f, cosas: vec4f, bicho: vec4f };      // ibón: alto del agua;  bicho: dónde pisa Brinco
@group(1) @binding(1) var<uniform> P: Pr;
fn rui(p: vec3f) -> vec4f { return textureSampleLevel(tRui, sRep, p, 0.); }
fn ru2(p: vec2f) -> vec4f { return textureSampleLevel(tRui, sRep, vec3f(p.x, p.y * .71 + .13, p.y * .37 + p.x * .11), 0.); }
struct Tela { n: vec2f, h: f32, t: f32 };
fn tela(q: vec2f, capa: i32, dx: vec2f, dy: vec2f) -> Tela { let s = textureSampleGrad(tTel, sRep, q, capa, dx * M.jit.w, dy * M.jit.w); return Tela(s.rg * 2. - 1., s.b, s.a); }
// Punto de media. q en puntos: cada unidad, uno. Devuelve la tela y el centro del punto, para que cada punto lleve un solo color
struct Pu { n: vec2f, h: f32, t: f32, c: vec2f };
fn media(q: vec2f, dx: vec2f, dy: vec2f) -> Pu { let s = tela(q / 8., 0, dx / 8., dy / 8.); let r = abs(fract(q.x) - .5) - .235; return Pu(s.n, s.h, s.t, vec2f(floor(q.x), floor(q.y + r * 1.07)) + .5); }
// Cuánto mide el punto: crece a saltos con la distancia, para que se lea siempre. px: metros por píxel; g: grano, que funde un tamaño con el siguiente
fn gordo(base: f32, px: f32, g: f32) -> f32 { let s = max(log2(px * 9. / base), 0.); return base * exp2(floor(s) + step(g, smoothstep(.55, .95, fract(s)))); }
fn suerte(c: vec2f) -> vec4f { return azar(u32(i32(floor(c.x)) + 40000) * 7919u + u32(i32(floor(c.y)) + 40000) * 104729u); }
// Verdes de lana, en ovillos sueltos: manchas grandes de un solo color, sin mezclas
fn hierba(p: vec3f) -> vec3f {
  let a = ru2(p.xz / 83.).b * .75 + ru2(p.xz / 21. + .3).b * .25; let b = ru2(p.xz / 34. + .7).a;
  var v = vec3f(.155, .345, .035); if (a > .54) { v = vec3f(.285, .455, .050); } if (a < .44) { v = vec3f(.070, .225, .045); } if (b > .60) { v = vec3f(.62, .47, .055); } return v;
}
// La senda: lana cruda con una greca a cada orilla. c: lado y metro del punto; l: metros al eje
fn orillaSenda(z: f32) -> f32 { return P.cosas.x + (textureSampleLevel(tRui, sRep, vec3f(z / 31., .3, .6), 0.).b - .5) * 2.4; }
fn deSenda(c: vec2f, l: f32) -> vec3f {
  var k = select(vec3f(.70, .505, .285), vec3f(.76, .575, .345), fract(floor(c.y / 3.52) * .5) > .25); let ro = abs(abs(fract(c.y / 3.52) - .5) * 3.52 - .88) + abs(l - (P.cosas.x - 1.75));
  if (ro < .82) { k = vec3f(.66, .13, .06); } if (ro < .36) { k = vec3f(.90, .56, .07); } if (abs(l - (P.cosas.x - 3.)) < .2) { k = vec3f(.05, .33, .36); } return k;
}
// Riscos: franjas de lana lila, azul y cruda
fn franjas(y: f32, d: f32) -> vec3f { let q = y / 2.6 + d; let h = fract(floor(q) * .381 + .13); var c = vec3f(.37, .34, .50); if (h > .30) { c = vec3f(.27, .35, .50); } if (h > .58) { c = vec3f(.52, .47, .56); } if (h > .84) { c = vec3f(.72, .62, .48); } return c; }
// La lana no brilla: el sol la rodea y se queda en la pelusa. nl: coseno con el sol
fn mate(nl: f32) -> f32 { let k = sat((nl + .55) / 1.55); return .66 * k * (1.35 - .35 * k); }
// halo de pelusa: más clara hacia el borde, del color del hilo y a los dos lados de la luz
fn halo(c: vec3f, N: vec3f, V: vec3f, luz: vec3f) -> vec3f { let e = 1. - sat(dot(N, V)); return sqrt(max(c, vec3f(0.))) * c * luz * (.10 + .55 * e * e); }
// luz del cielo. Se mira apartado del sol: su mancha en el mapa del cielo dejaba en la lana un brillo de barniz
fn luzAlta(N: vec3f) -> vec3f { let S = M.sol.xyz; let d0 = normalize(vec3f(N.x, max(N.y, .05) + .15, N.z)); let d1 = d0 - S * max(dot(d0, S) - .25, 0.); let c = cielo(normalize(vec3f(d1.x, max(d1.y, .12), d1.z)), 6.) * 1.15; return mix(vec3f(.17, .19, .09) * lum(ESOL) * .30, c, .5 + .5 * N.y); }
`;

export const SUELO = COMUN_PRADO + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) a: vec4f };      // todo de punto. a: lado de la senda, cuánto asoma o se hunde, sol, metro
@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) a: vec4f) -> V { let q = p - vec3f(0., .22 * smoothstep(P.bicho.w, P.bicho.w * .8, length(p - M.cam.xyz)) * step(.68, n.y), 0.); return V(M.vp * vec4f(q, 1.), q, n, a); }      // donde hay puntadas con volumen, el suelo se aparta
@vertex fn vsSol(@location(0) p: vec3f) -> @builtin(position) vec4f { return M.solVP * vec4f(p, 1.); }
// campos de retales al fondo del valle: cada celda, su tela; entre ellas, una costura. Devuelve color y distancia a la costura
fn retales(q: vec2f) -> vec4f {
  let i = floor(q); let f = fract(q); var d1 = 9.; var d2 = 9.; var id = 0.;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let c = vec2f(f32(x), f32(y)); let h = azar(u32(i32(i.x) + x + 4096) * 7919u + u32(i32(i.y) + y + 4096)); let r = c + .5 + (h.xy - .5) * .72 - f; let d = abs(r.x) * .8 + abs(r.y); if (d < d1) { d2 = d1; d1 = d; id = h.z; } else { d2 = min(d2, d); } } }
  var c = vec3f(.16, .37, .04); if (id > .20) { c = vec3f(.72, .50, .05); } if (id > .38) { c = vec3f(.07, .26, .06); } if (id > .54) { c = vec3f(.36, .50, .06); } if (id > .70) { c = vec3f(.72, .26, .05); } if (id > .82) { c = vec3f(.42, .20, .55); } if (id > .93) { c = vec3f(.72, .10, .20); } return vec4f(c, d2 - d1);
}
@fragment fn fs(v: V) -> Sale {
  let N0 = normalize(v.n); let z = dot(v.p - M.cam.xyz, M.f.xyz); let V0 = normalize(M.cam.xyz - v.p); let lej = length(M.cam.xyz - v.p);
  let r2 = mix(rui(v.p / 13.), vec4f(.3, .3, .5, .5), smoothstep(160., 500., lej)); let dx = dpdx(v.p); let dy = dpdy(v.p); let sx = dpdx(v.a.xw); let sy = dpdy(v.a.xw); 
  // por qué lado se teje: tumbado en el llano, de pie en las paredes; el grano cose un lado con otro
  let gr = grano(v.s.xy); let gg = fract(gr * 7.31 + .37); let px = sqrt(length(dx) * length(dy)) * 1.15; let pared = N0.y + (gr - .5) * .06 < .64; let porX = abs(N0.x) + (gr - .5) * .12 > abs(N0.z);
  let mide = gordo(select(.32, .42, pared), px, gg); var q = v.p.xz; var qx = dx.xz; var qy = dy.xz; if (pared) { if (porX) { q = vec2f(v.p.z, -v.p.y); qx = vec2f(dx.z, -dx.y); qy = vec2f(dy.z, -dy.y); } else { q = vec2f(v.p.x, -v.p.y); qx = vec2f(dx.x, -dx.y); qy = vec2f(dy.x, -dy.y); } }
  let u = media(q / mide, qx / mide, qy / mide); let az = suerte(u.c); let ce = u.c * mide; var pc = v.p; if (pared) { pc.y = -ce.y; if (porX) { pc.z = ce.x; } else { pc.x = ce.x; } } else { pc.x = ce.x; pc.z = ce.y; }      // el centro del punto, en el mundo
  let lejos = smoothstep(90., 260., lej); var c = hierba(pc + (az.xyz - .5) * 3.); var n2 = u.n; var hu = u.h; var tono = 1. + (u.t - .5) * .7 + (az.w - .5) * .16; var fiel = 0.;
  // valle: campos de retales, cada uno de un ovillo, cosidos con hebra cruda
  let campo = step(v.a.x, -70. + (az.x - .5) * 3.) * step(.93, N0.y) * step(P.ibon.x + 3., v.p.y) * step(v.p.y, 95.); let gc = retales((v.p.xz + (r2.ba - .5) * 9.) / 34.);
  if (campo > .5) { let g = retales((pc.xz + (r2.ba - .5) * 9.) / 34.); let punt = smoothstep(.30, .45, abs(fract((v.p.x + v.p.z) / 6.) - .5) * 2.); c = mix(g.rgb, mix(g.rgb * .35, vec3f(.86, .74, .50), punt), smoothstep(.075, .05, gc.w)); }
  // riscos y monte: franjas de lana; arriba, nieve de guata
  let roca = step(N0.y + (az.y - .5) * .05, .72); if (roca > .5) { c = franjas(pc.y, (rui(pc / 44.).b - .5) * 5.); }
  let ny = pc.y + (rui(pc / 90.).b - .5) * 110. + (az.z - .5) * mide * 1.5; let bos = rui(pc / 210.).b + (rui(pc / 47.).b - .5) * .4; let monta = step(P.ibon.x + 40., ny) * step(200., lej);
  if (monta > .5) { if (bos > .47 && ny < 270.) { c = select(vec3f(.055, .27, .12), vec3f(.095, .37, .12), az.x > .5); } if (ny > 215.) { c = mix(franjas(pc.y / 9., 0.), vec3f(.27, .27, .40), .35); } }
  let hn = smoothstep(285., 300., ny + (r2.b - .5) * 26. + N0.y * 34. - 22.); if (hn > 0.) { let em = mide * 5.; let g = tela(q / em, 4, qx / em, qy / em); c = mix(c, vec3f(.93, .92, .90), hn); n2 = mix(n2, g.n * .9, hn); hu = mix(hu, .55 + .45 * g.h, hn); tono = mix(tono, 1., hn); fiel = hn; }
  // la senda: punto más gordo, de lana cruda, con una greca a cada orilla y el borde cosido
  let b = orillaSenda(v.a.w); let l = abs(v.a.x); var N = N0;
  if (v.a.w > -40. && v.a.w < P.cosas.z && l < b + 1. && N0.y > .6) {
    let ms = gordo(.44, px, gg); let us = media(v.a.xw / ms, sx / ms, sy / ms); let cs = us.c * ms; let ap = suerte(us.c); let lc = select(abs(cs.x), l, ms > .5); let k = deSenda(cs, lc);
    let en = step(l, b); c = mix(c, k, en); n2 = mix(n2, us.n, en); hu = mix(hu, us.h, en); tono = mix(tono, 1. + (us.t - .5) * .7 + (ap.w - .5) * .12, en); c *= 1. - .5 * smoothstep(.34, .05, abs(l - b - .02)) * (1. - lejos);      // la sombra del cordón, que es de verdad (cordon)
  }
  c *= mix(.30, 1., max(smoothstep(P.bicho.w * .74, P.bicho.w * .98, lej), step(N0.y, .68)));      // debajo de las puntadas con volumen, el fondo
  let mic = n2 * mix(1.15, .85, lejos); if (pared) { if (porX) { N += vec3f(0., mic.y, -mic.x); } else { N += vec3f(-mic.x, mic.y, 0.); } } else { N += vec3f(-mic.x, 0., -mic.y); } N = normalize(N);
  c *= tono * mix(.30, 1.16, smoothstep(.02, .80, hu)); let hueco = clamp(1. + v.a.y * .10, .45, 1.15) * mix(.55, 1.05, hu);
  let so = solBola(v.p) * mix(solPared(v.p, N0, .0004, grano(v.s.xy)), 1., step(1.5, v.a.z)) * min(v.a.z - 2. * step(1.5, v.a.z), 1.) * solDragon1(v.p + N0 * .05); let dif = mate(dot(N, M.sol.xyz));
  var L = c * (luzAlta(N) * hueco + ESOL * dif * so); L += halo(c, N, V0, luzAlta(N0) + ESOL * so * .25) * (1. - lejos * .6);
  L += vec3f(.35, .5, .9) * fiel * ESOL * .035 * (1. - so);
  return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;

// Hierba: mechones de lana en bandas curvas. Se plantan solos en baldosas alrededor de la cámara; el alto y la senda salen del mapa del suelo
export const HIERBA = COMUN_PRADO + /* wgsl */`
@group(2) @binding(0) var tAlt: texture_2d<f32>;      // alto, lado de la senda, pendiente
@group(2) @binding(1) var<storage, read> B: array<vec4f>;      // baldosas a la vista: esquina, lado y matas por lado
struct Ma { x0: f32, z0: f32, paso: f32, b: f32 };
@group(2) @binding(2) var<uniform> U: Ma;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec3f, @location(3) q: vec3f, @location(4) m: vec2f };
fn mapa(p: vec2f) -> vec3f { let q = (p - vec2f(U.x0, U.z0)) / U.paso; let i = vec2i(floor(q)); let f = fract(q); let t = vec2i(textureDimensions(tAlt)) - 2; let j = clamp(i, vec2i(0), t); let a = textureLoad(tAlt, j, 0); let b = textureLoad(tAlt, j + vec2i(1, 0), 0); let c = textureLoad(tAlt, j + vec2i(0, 1), 0); let d = textureLoad(tAlt, j + vec2i(1, 1), 0); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y).xyz; }
fn onda(p: vec2f, t: f32) -> vec2f { let a = textureSampleLevel(tRui, sRep, vec3f(p / 38. - vec2f(t * .055, t * .03), t * .012), 0.).b - .42; return vec2f(.8, .35) * a * 1.4 + vec2f(sin(t * 2.3 + p.x), cos(t * 1.9 + p.y)) * .05; }
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> V {
  let n = u32(U.b); let bl = B[ii / n]; let k = ii % n; let h = azar((u32(i32(bl.x) + 20000) * 73856093u) ^ (u32(i32(bl.y) + 20000) * 19349663u) ^ (k * 83492791u)); let la = u32(bl.w); let nn = la * la; let g = vec2f(f32(k % la), f32((k / la) % la)); var v: V; v.s = vec4f(2., 2., 2., 0.); if (k >= nn) { return v; }
  let mt = azar((u32(i32(bl.x) + 20000) * 73856093u) ^ (u32(i32(bl.y) + 20000) * 19349663u) ^ ((k / 6u) * 26544357u + 91u)); let xz = bl.xy + mt.xy * bl.z + (h.xy - .5) * .10; let m = mapa(xz); let l = abs(m.y); let raiz = vec3f(xz.x, m.x, xz.y); let d = length(raiz - M.cam.xyz);      // de seis en seis: cada mata, un fleco
  let bo = P.cosas.x + (textureSampleLevel(tRui, sRep, vec3f(xz.y / 31., .3, .6), 0.).b - .5) * 2.4; let es = bl.z / f32(la); let mata = ru2(xz / 6.7).b;
  var alto = (.26 + .14 * h.z + .26 * mt.z) * step(mt.w, mix(.04, .60, smoothstep(.46, .62, mata))) * (1. + es * .8); alto *= smoothstep(bo + .25, bo + .6, l) * smoothstep(.62, .74, m.z + (h.w - .5) * .1) * smoothstep(P.ibon.x + 1.5, P.ibon.x + 3., m.x); let fin = P.cosas.y; alto *= smoothstep(fin, fin * .75, d + (h.w - .5) * 20.); if (alto < .03) { return v; }
  // cada hebra es un bucle: sale de la tierra, da la vuelta y vuelve; en cada mata, unas cuantas sueltas que acaban en el aire
  let u = f32(vi / 2u) / 8.; let s = f32(vi & 1u) * 2. - 1.; let an = h.w * 6.283; let dir = vec2f(cos(an), sin(an)); let ancho = (.026 + .008 * h.x) * (1. + es * 1.2) * max(1., d / 30.); let suelta = step(.72, h.y);
  let pi = xz - P.bicho.xz; let pd = length(pi); let pisa = smoothstep(1.7, .5, pd) * step(abs(m.x - P.bicho.y), 1.2); let al = alto * (1. - .65 * pisa); let ab = alto * (.30 + .45 * h.x);
  let a = bucle(u, dir, al, ab, suelta, h); let b = bucle(u + .04, dir, al, ab, suelta, h); let t = normalize(b - a); let mece = vec3f(onda(xz, M.t.x), 0.).xzy * al * .30 * sin(min(u, .5) * PI); let meca = vec3f(onda(xz, M.t.x - .0166), 0.).xzy * al * .30 * sin(min(u, .5) * PI);
  let c0 = raiz + a + mece + vec3f(0., -.05, 0.); let V0 = normalize(M.cam.xyz - c0); let la2 = normalize(cross(t, V0)); let ex = la2 * s * ancho; v.p = c0 + ex; v.s = M.vp * vec4f(v.p, 1.); v.m = vel(v.p, v.p - mece + meca);
  v.n = la2; v.c = hierba(raiz) * (1. + .35 * mt.x); if (mt.y > .86) { v.c = vec3f(.80, .58, .08); } if (mt.y > .95) { v.c = vec3f(.80, .30, .06); } v.q = vec3f(u * (al * 2. + ab) / ancho * .16, s, sat(a.y / max(al, .01))); return v;
}
fn bucle(u: f32, dir: vec2f, al: f32, ab: f32, suelta: f32, h: vec4f) -> vec3f { let g = u * PI * mix(1., .62, suelta); let l = ab * (1. - cos(g)) * .5 * mix(1., 1.5, suelta); let tu = sin(g + h.z * 2.) * ab * .22; return vec3f(dir.x * l - dir.y * tu, al * sin(g), dir.y * l + dir.x * tu); }
@fragment fn fs(v: V) -> Sale {      // hebra redonda de dos cabos, mate
  let V0 = normalize(M.cam.xyz - v.p); let z = dot(v.p - M.cam.xyz, M.f.xyz); let N = normalize(v.n * v.q.y + V0 * sqrt(max(1.02 - v.q.y * v.q.y, 0.))); let cerca = smoothstep(40., 12., z); let tor = abs(fract(v.q.x + v.q.y * .30) - .5) * 2.; let fib = rui(vec3f(v.q.y * .8 + v.q.x * 1.6, v.q.x * .4, v.c.r * 5.)).a - .5;
  let c = v.c * mix(1., (.55 + .55 * smoothstep(.0, .5, tor)) * (1. + fib * .6), cerca); let so = solBola(v.p) * solPared(v.p, vec3f(0., 1., 0.), .0004, grano(v.s.xy)) * solDragon1(v.p + vec3f(0., .06, 0.)); let oc = mix(.40, 1.05, smoothstep(0., .8, v.q.z));
  var L = c * oc * (luzAlta(N) + ESOL * so * mate(dot(N, M.sol.xyz))); L += halo(c, N, V0, luzAlta(N) + ESOL * so * .25) * oc;
  return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(v.m, 0., 1.));
}`;

// Ibón: hebras azules tumbadas, una al lado de otra, que se mecen; de vez en cuando, una blanca
export const AGUA = COMUN_PRADO + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.; let p = vec3f(P.ibon.y + q.x * 420., P.ibon.x, P.ibon.z + q.y * 620.); return V(M.vp * vec4f(p, 1.), p); }
@fragment fn fs(v: V) -> Sale {
  let z = dot(v.p - M.cam.xyz, M.f.xyz); let V0 = normalize(M.cam.xyz - v.p); let t = M.t.x; let dx = dpdx(v.p); let dy = dpdy(v.p); let px = sqrt(length(dx) * length(dy)); let gm = gordo(.8, px * .8, fract(grano(v.s.xy) * 7.31)); let on = sin(v.p.x / 11. + t * .35) * 1.1 + sin(v.p.x / 4.3 - t * .6 + v.p.z / 30.) * .4;
  let w = (v.p.z + on) / gm; let id = floor(w); let f = (fract(w) - .5) * 2.; let h = sqrt(max(1. - f * f, 0.)); let az = suerte(vec2f(id, floor(v.p.x / 26. + fract(id * .618) * 7.))); var c = vec3f(.02, .25, .42); if (az.x > .3) { c = vec3f(.03, .37, .50); } if (az.x > .6) { c = vec3f(.02, .16, .40); } if (az.x > .80) { c = vec3f(.13, .52, .56); } if (az.x > .93) { c = vec3f(.88, .88, .84); }
  let tor = abs(fract(v.p.x / gm * .55 + f * .35) - .5) * 2.; c *= (.35 + .75 * h) * (.72 + .36 * smoothstep(.0, .4, tor)); let N = normalize(vec3f((tor - .5) * .25, 1., f * -.9 + cos(v.p.x / 11.) * .1)); let so = solBola(v.p) * solPared(v.p, vec3f(0., 1., 0.), .0004, .5);
  let L = c * (luzAlta(N) + ESOL * so * sat((dot(N, M.sol.xyz) + .25) / 1.25)) + brillo(N, V0, M.sol.xyz, .42, vec3f(.05)) * ESOL * so * h;
  return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;

// Orilla cosida: un cordón trenzado a cada lado de la senda y una puntada que lo sujeta cada 1,3 m. Tubos hechos en el vértice
export const CORDON = COMUN_PRADO + /* wgsl */`
@group(2) @binding(0) var tAlt: texture_2d<f32>;
@group(2) @binding(1) var<storage, read> Ej: array<vec4f>;      // eje de la senda cada metro: solo x
struct Ma { x0: f32, z0: f32, paso: f32, b: f32 };
@group(2) @binding(2) var<uniform> U: Ma;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) q: vec3f };
fn mapa(p: vec2f) -> f32 { let q = (p - vec2f(U.x0, U.z0)) / U.paso; let i = vec2i(floor(q)); let f = fract(q); let a = textureLoad(tAlt, i, 0).x; let b = textureLoad(tAlt, i + vec2i(1, 0), 0).x; let c = textureLoad(tAlt, i + vec2i(0, 1), 0).x; let d = textureLoad(tAlt, i + vec2i(1, 1), 0).x; return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
fn eje(z: f32) -> f32 { let q = z - U.z0; let i = u32(floor(q)); return mix(Ej[i].x, Ej[i + 1u].x, fract(q)); }
fn orilla(z: f32, la: f32, mas: f32) -> vec3f { let b = P.cosas.x + (textureSampleLevel(tRui, sRep, vec3f(z / 31., .3, .6), 0.).b - .5) * 2.4 + mas; let x = eje(z) + la * b; return vec3f(x, mapa(vec2f(x, z)) - Ej[u32(clamp(z - U.z0, 0., 1e4))].y * 60., z); }
fn sale(p: vec3f, n: vec3f, q: vec3f) -> V { return V(M.vp * vec4f(p, 1.), p, n, q); }
const CARAS = array<vec2f, 6>(vec2f(0., 0.), vec2f(1., 0.), vec2f(0., 1.), vec2f(0., 1.), vec2f(1., 0.), vec2f(1., 1.));
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> V {      // el cordón: por trozos de 16 m, 64 pasos y 8 caras
  let la = f32(ii & 1u) * 2. - 1.; let c = CARAS[vi % 6u]; let q = vi / 6u; let z = f32(ii >> 1u) * 16. + (f32(q / 8u) + c.y) * .25; let an = (f32(q % 8u) + c.x) / 8. * 2. * PI;
  let a = orilla(z, la, 0.); let b = orilla(z + .3, la, 0.); let t = normalize(b - a); let x = normalize(cross(vec3f(0., 1., 0.), t)); let y = cross(t, x); let n = x * cos(an) + y * sin(an); let r = .135 + .018 * sin(an * 3. + z * 9.); return sale(a + vec3f(0., .07, 0.) + n * r, n, vec3f(an, z, 0.));
}
@vertex fn vsPun(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> V {      // la puntada: un arco de lana que cruza el cordón
  let la = f32(ii & 1u) * 2. - 1.; let k = f32(ii >> 1u); let h = azar(ii + 77u); let c = CARAS[vi % 6u]; let q = vi / 6u; let u = (f32(q / 6u) + c.y) / 8.; let an = (f32(q % 6u) + c.x) / 6. * 2. * PI; let z = k * 1.3 + h.x * .22;
  let A = orilla(z - .16 * (h.y + .4), la, -.62 - .14 * h.z); let B = orilla(z + .16, la, .30); let sube = sin(u * PI); let p = mix(A, B, u) + vec3f(0., -.05 + .30 * pow(sube, .7), 0.); let t = normalize(B - A + vec3f(0., .30 * PI * cos(u * PI), 0.)); let x = normalize(cross(t, vec3f(0., 0., 1.))); let y = cross(t, x); let n = x * cos(an) + y * sin(an); return sale(p + n * .062, n, vec3f(an, u * 1.6 + k, 1.));
}
@fragment fn fs(v: V) -> Sale {
  let V0 = normalize(M.cam.xyz - v.p); let z = dot(v.p - M.cam.xyz, M.f.xyz); let k = smoothstep(60., 15., z); let vu = select(v.q.x * 3. + v.q.y * 21., v.q.x * 2. + v.q.y * 17., v.q.z > .5); let f = fract(vu / (2. * PI)) - .5; let cabo = sqrt(max(1. - 4. * f * f, 0.)); let fib = rui(v.p * vec3f(3.1, 3.1, 1.3)).a;
  let N = normalize(normalize(v.n) + (rui(v.p * 4.7).xyz - .3) * .35 * k + vec3f(0., f * .7, f) * k); var c = select(vec3f(.62, .47, .28), vec3f(.66, .16, .07), v.q.z > .5) * mix(.85, .40 + .60 * cabo + .25 * (fib - .5), k);
  let so = solBola(v.p) * solPared(v.p, normalize(v.n), .0004, grano(v.s.xy)) * solDragon1(v.p + v.n * .05); let dif = mate(dot(N, M.sol.xyz)); var L = c * (luzAlta(N) * (.6 + .4 * sat(v.n.y + .5)) + ESOL * dif * so); L += halo(c, normalize(v.n), V0, luzAlta(N) + ESOL * so * .25);
  return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;

// Cielo de lana: el degradado del cielo, tejido a punto muy grande y con poco contraste
export const TECHO = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), q); }
@fragment fn fs(v: V) -> Sale {
  let d = normalize(M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w); let p = M.cam.xyz + d * 60000.; let q = vec2f(atan2(d.z, d.x) * 46., asin(clamp(d.y, -1., 1.)) * 46.); let f = vec2f(fract(q.x) - .5, fract(q.y + abs(fract(q.x) - .5) * .9) - .5); let h = sat(1. - abs(abs(f.x) - .24) * 3.6) * sat(1.1 - abs(f.y) * 1.5);
  let y = (floor(q.y + abs(fract(q.x) - .5) * .9) + .5) / 46.; let az = azar(u32(i32(floor(q.x)) + 900) * 7919u + u32(i32(floor(q.y)) + 900)); let e = cielo(normalize(vec3f(d.x, max(sin(y), .02), d.z)), 5.); let k = sat(y * 1.7 + (az.x - .5) * .05); let c = mix(vec3f(.42, .70, .86), vec3f(.045, .27, .62), pow(k, .7)) * lum(ESOL) * .42; return Sale(vec4f(mix(c, e, .25) * (.90 + .16 * h + (az.y - .5) * .04), 1.), vec4f(vel(p, p), 0., 1.));
}`;
