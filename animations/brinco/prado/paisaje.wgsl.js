// Lo que se ve del paisaje del prado: suelo, camino, montes, hierba de lana, ibón y cielo.
// El color del suelo sale de una sola función, prado(), y la usan también las hebras de hierba: por eso no se nota dónde acaba una y empieza el otro.
export const COMUN_PRADO = /* wgsl */`
@group(1) @binding(0) var tTel: texture_2d_array<f32>;      // telas: 4 fieltro, 5 hebra. rg normal, b alto, a tono
struct Pr { ibon: vec4f, cosas: vec4f, bicho: vec4f };      // ibón: alto del agua;  bicho: dónde pisa Brinco
@group(1) @binding(1) var<uniform> P: Pr;
fn rui(p: vec3f) -> vec4f { return textureSampleLevel(tRui, sRep, p, 0.); }
fn ru2(p: vec2f) -> vec4f { return textureSampleLevel(tRui, sRep, vec3f(p.x, p.y * .71 + .13, p.y * .37 + p.x * .11), 0.); }
struct Tela { n: vec2f, h: f32, t: f32 };
fn tela(q: vec2f, capa: i32, dx: vec2f, dy: vec2f) -> Tela { let s = textureSampleGrad(tTel, sRep, q, capa, dx * M.jit.w, dy * M.jit.w); return Tela(s.rg * 2. - 1., s.b, s.a); }
// Verdes de lana cardada: manchas grandes, vetas y calvas ocres. Vale para el suelo y para la hebra
fn hierba(p: vec3f) -> vec3f {
  let a = ru2(p.xz / 73.); let b = ru2(p.xz / 19. + .3); let c = ru2(p.xz / 4.3 + .7);
  var v = mix(vec3f(.085, .145, .030), vec3f(.215, .255, .050), smoothstep(.36, .64, a.b)); v = mix(v, vec3f(.050, .100, .042), smoothstep(.52, .70, b.b) * .75); v = mix(v, vec3f(.40, .29, .075), smoothstep(.50, .70, a.a * .5 + b.a * .5) * .7);
  return v * (.72 + .56 * c.b);
}
// Roca de fieltro: vetas tumbadas, juntas oscuras y musgo en los rellanos. p en el mundo, em: cuánto mira hacia arriba
fn pena(p: vec3f, em: f32) -> vec3f {
  let a = rui(p / 13.); let b = rui(p / 3.1); let veta = rui(vec3f(p.x / 60., p.y / 6.4, p.z / 60.) + a.b * .16); var c = mix(vec3f(.20, .175, .165), vec3f(.47, .41, .345), smoothstep(.32, .68, veta.b * .6 + a.a * .4)); c = mix(c, vec3f(.33, .21, .13), smoothstep(.56, .74, a.b * .5 + b.b * .5) * .45);
  c *= .62 + .66 * b.a; return mix(c, mix(vec3f(.10, .155, .03), vec3f(.26, .28, .05), b.b), smoothstep(.30, .62, em + (b.b - .5) * .7 + (a.b - .5) * .5));
}
fn luzAlta(N: vec3f) -> vec3f { let c = cielo(normalize(vec3f(N.x, max(N.y, .05) + .15, N.z)), 6.); return mix(vec3f(.17, .19, .09) * lum(ESOL) * .30, c, .5 + .5 * N.y); }
`;

export const SUELO = COMUN_PRADO + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) a: vec4f };      // a: lado de la senda, cuánto asoma o se hunde, sol, metro
@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) a: vec4f) -> V { return V(M.vp * vec4f(p, 1.), p, n, a); }
@vertex fn vsSol(@location(0) p: vec3f) -> @builtin(position) vec4f { return M.solVP * vec4f(p, 1.); }
fn borde(z: f32) -> f32 { return P.cosas.x + (textureSampleLevel(tRui, sRep, vec3f(z / 31., .3, .6), 0.).b - .5) * 2.4; }
// campos de retales al fondo del valle: cada celda, su tela; entre ellas, una costura. Devuelve color y distancia a la costura
fn retales(q: vec2f) -> vec4f {
  let i = floor(q); let f = fract(q); var d1 = 9.; var d2 = 9.; var id = 0.;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let c = vec2f(f32(x), f32(y)); let h = azar(u32(i32(i.x) + x + 4096) * 7919u + u32(i32(i.y) + y + 4096)); let r = c + .5 + (h.xy - .5) * .72 - f; let d = abs(r.x) * .8 + abs(r.y); if (d < d1) { d2 = d1; d1 = d; id = h.z; } else { d2 = min(d2, d); } } }
  var c = vec3f(.17, .25, .035); if (id > .22) { c = vec3f(.46, .34, .07); } if (id > .42) { c = vec3f(.10, .20, .05); } if (id > .58) { c = vec3f(.29, .33, .06); } if (id > .74) { c = vec3f(.30, .17, .08); } if (id > .86) { c = vec3f(.27, .19, .36); } return vec4f(c, d2 - d1);
}
@fragment fn fs(v: V) -> Sale {
  let N0 = normalize(v.n); let z = dot(v.p - M.cam.xyz, M.f.xyz); let V0 = normalize(M.cam.xyz - v.p); let lej = length(M.cam.xyz - v.p);
  let r2 = mix(rui(v.p / 13.), vec4f(.3, .3, .5, .5), smoothstep(160., 500., lej)); let r3 = mix(rui(v.p / 2.9), vec4f(.3, .3, .5, .5), smoothstep(35., 120., lej)); let dx = dpdx(v.p); let dy = dpdy(v.p); let sx = dpdx(v.a.xw); let sy = dpdy(v.a.xw); let fz = length(max(abs(dx.xz), abs(dy.xz)));
  // fieltro, a dos tamaños, proyectado por donde menos se estira
  let pared = N0.y < .62; var q = v.p.xz; var qx = dx.xz; var qy = dy.xz; if (pared) { if (abs(N0.x) > abs(N0.z)) { q = v.p.zy; qx = dx.zy; qy = dy.zy; } else { q = v.p.xy; qx = dx.xy; qy = dy.xy; } }
  let f1 = tela(q / 1.9, 4, qx / 1.9, qy / 1.9); let f2 = tela(q.yx / 7.3 + .37, 4, qx.yx / 7.3, qy.yx / 7.3); let f3 = tela(q / 41. + .11, 4, qx / 41., qy / 41.);
  let k1 = smoothstep(60., 18., lej); let k2 = smoothstep(260., 90., lej); var n2 = f1.n * .9 * k1 + f2.n * .7 * k2 + f3.n * .35 * k2; var tono = .72 + .30 * (f1.t - .33) * k1 + .30 * (f2.t - .33) * k2 + .5 * (r3.a - .5) * (1. - k1 * .6);
  let lejos = smoothstep(90., 260., lej); var c = hierba(v.p); var suave_ = 1.;
  // valle: campos cosidos
  let campo = smoothstep(-60., -85., v.a.x) * smoothstep(.90, .965, N0.y) * smoothstep(P.ibon.x + 1.5, P.ibon.x + 4., v.p.y) * smoothstep(120., 60., v.p.y);
  if (campo > .01) { let g = retales((v.p.xz + (r2.ba - .5) * 9.) / 34.); let fw = fz / 26.; let cos_ = smoothstep(.05 + fw, .02, g.w); let punt = smoothstep(.35, .6, abs(fract((v.p.x + v.p.z) / 5.) - .5) * 2.); c = mix(c, mix(g.rgb * (.8 + .4 * r2.b), vec3f(.78, .70, .52) * punt + g.rgb * .4 * (1. - punt), cos_), campo); }
  // roca: fieltro gris por vetas, con musgo en los rellanos
  if (pared) { n2 *= .5; }
  let em = N0.y + (r3.b - .5) * .20 + (r2.b - .5) * .16; let roca = smoothstep(.80, .66, em); let veta = rui(vec3f(v.p.x / 60., v.p.y / 9., v.p.z / 60.) + r2.b * .12); let cr = pena(v.p, N0.y - .25);
  c = mix(c, cr, roca);
  // alta montaña: prado, pedrera y nieve de algodón
  let ny = v.p.y + (r2.b - .5) * 40. + (rui(v.p / 90.).b - .5) * 110.; let bosque = smoothstep(P.ibon.x + 10., P.ibon.x + 45., v.p.y) * smoothstep(330., 240., ny) * smoothstep(170., 330., lej) * smoothstep(.40, .55, rui(v.p / 210.).b + (rui(v.p / 47.).b - .5) * .5); let arb = rui(v.p / 17.);
  c = mix(c, mix(vec3f(.018, .045, .018), vec3f(.075, .135, .045), smoothstep(.35, .75, arb.a)), bosque * .95);
  let alta = smoothstep(230., 350., ny); c = mix(c, mix(vec3f(.24, .21, .20), vec3f(.40, .35, .31), smoothstep(.3, .7, veta.b)), alta * (1. - bosque) * .9);
  let nieve = smoothstep(290., 390., ny) * smoothstep(.46, .66, N0.y + v.a.y * .02 + (r2.a - .5) * .25); c = mix(c, vec3f(.86, .87, .90), nieve); suave_ = mix(1., .5, nieve);
  // la senda: fieltro crudo peinado hacia delante, hundido, con la orilla cosida a punto de festón
  let b = borde(v.a.w); let l = abs(v.a.x); var N = N0; var pun = 0.;
  if (v.a.w > -40. && v.a.w < P.cosas.z && l < b + 2. && N0.y > .6) {
    let en = smoothstep(b + .10, b - .10, l + (f1.h - .5) * .22); let qs = vec2f(v.a.x + (r2.b - .5) * 2.2 + (r3.b - .5) * .5, v.a.w); let h1 = tela(qs * vec2f(.23, .055), 5, sx * vec2f(.23, .055), sy * vec2f(.23, .055)); let h2 = tela(v.p.xz / .83, 4, dx.xz / .83, dy.xz / .83);
    var cs = mix(vec3f(.50, .345, .19), vec3f(.68, .52, .33), smoothstep(.3, .7, r2.b * .6 + r3.b * .4)) * (.70 + .16 * h1.t + .34 * h2.t * k1 + .22 * f1.t * k1 + .30 * (r3.a - .3)); cs = mix(cs, vec3f(.40, .30, .10) * (.7 + r3.b * .6), smoothstep(.56, .68, r3.b * .45 + r2.a * .55 + smoothstep(b - 2.4, b, l) * .10) * .55); cs *= mix(.70, 1., smoothstep(b, b - 1.4, l)); cs *= 1. - .16 * exp(-pow((l - 1.7 - (r2.a - .5)) / .5, 2.)); n2 = mix(n2, (f1.n * .8 + h2.n * .7) * k1 + f2.n * .5 + vec2f(h1.n.x * .22, 0.), en); tono = mix(tono, 1., en);
    c = mix(c, cs, en);
    c *= 1. - .5 * smoothstep(.34, .05, abs(l - b - .02)) * (1. - lejos);      // la sombra del cordón, que es de verdad (cordon)
  }
  // orilla del ibón
  let ori = smoothstep(P.ibon.x + 1.7, P.ibon.x + .3, v.p.y + (r3.b - .5) * .8); c = mix(c, vec3f(.62, .55, .42), ori * step(.6, N0.y));
  let mic = n2 * suave_ * (1. - pun) * mix(1., .75, lejos); if (pared) { if (abs(N0.x) > abs(N0.z)) { N += vec3f(0., -mic.y, -mic.x) * .9; } else { N += vec3f(-mic.x, -mic.y, 0.) * .9; } } else { N += vec3f(-mic.x, 0., -mic.y) * .75; } N += (vec3f(r3.b, r3.a, r2.a) - .5) * .30 * suave_; N = normalize(N);
  c *= mix(tono, 1., nieve * .7) ; let hueco = clamp(1. + v.a.y * .10, .45, 1.15);
  let so = mix(solPared(v.p, N0, .0004, grano(v.s.xy)), 1., step(1.5, v.a.z)) * min(v.a.z - 2. * step(1.5, v.a.z), 1.) * solDragon1(v.p + N0 * .05); let nl = dot(N, M.sol.xyz); let dif = sat((nl + .22) / 1.22);
  var L = c * (luzAlta(N) * hueco + ESOL * dif * so); L += c * pow(1. - sat(dot(N0, V0)), 4.) * (luzAlta(N0) + ESOL * so * .3) * .7 * (1. - lejos) * (1. - roca * .7);
  L += vec3f(.35, .5, .9) * nieve * ESOL * .035 * (1. - so);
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
  let xz = bl.xy + (g + h.xy) * bl.z / f32(la); let m = mapa(xz); let l = abs(m.y); let raiz = vec3f(xz.x, m.x, xz.y); let d = length(raiz - M.cam.xyz);
  let bo = P.cosas.x + (textureSampleLevel(tRui, sRep, vec3f(xz.y / 31., .3, .6), 0.).b - .5) * 2.4; let es = bl.z / f32(la); let mata = ru2(xz / 6.7).b;
  var alto = (.17 + .24 * h.z * h.z + .30 * smoothstep(.46, .7, mata)) * mix(.55, 1.15, smoothstep(bo, bo + 6., l)) * (1. + es * .8); alto *= smoothstep(bo + .02, bo + .35, l) * smoothstep(.62, .74, m.z + (h.w - .5) * .1) * smoothstep(P.ibon.x + 1.5, P.ibon.x + 3., m.x); let fin = P.cosas.y; alto *= smoothstep(fin, fin * .75, d + (h.w - .5) * 20.); if (alto < .03) { return v; }
  let u = f32(vi / 2u) / 4.; let s = f32(vi & 1u) * 2. - 1.; let an = h.w * 6.283; let dir = vec2f(cos(an), sin(an)); let ro = normalize(M.r.xz + dir * .55); let ancho = (.012 + .012 * h.x) * (1. + es * 2.6) * max(1., d / 15.);
  let pi = xz - P.bicho.xz; let pd = length(pi); let pisa = smoothstep(1.7, .5, pd) * step(abs(m.x - P.bicho.y), 1.2); let caida = dir * (.35 + .5 * h.y) + onda(xz, M.t.x) + pi / max(pd, .1) * pisa * 1.5; let caiP = dir * (.35 + .5 * h.y) + onda(xz, M.t.x - .0166) + pi / max(pd, .1) * pisa * 1.5;
  let al = alto * (1. - .65 * pisa); let riz = sin(u * 5.5 + h.x * 6.) * .10 * u; let ex = vec3f(ro.x, 0., ro.y) * s * ancho * (1. - pow(u, 2.2) * .82) + vec3f(dir.y, 0., -dir.x) * riz * al; let y = al * (u - .30 * u * u * u);
  v.p = raiz + vec3f(caida.x, 0., caida.y) * al * u * u + vec3f(0., y - .03, 0.) + ex; let pp = raiz + vec3f(caiP.x, 0., caiP.y) * al * u * u + vec3f(0., y - .03, 0.) + ex; v.s = M.vp * vec4f(v.p, 1.); v.m = vel(v.p, pp);
  v.n = normalize(vec3f(caida.x * u * .7, 1., caida.y * u * .7) + vec3f(ro.x, 0., ro.y) * s * .75); let seca = step(.86, h.z); v.c = mix(hierba(raiz) * (.80 + .65 * h.y), vec3f(.46, .36, .10), seca * .6); v.q = vec3f(u, s, d); return v;
}
@fragment fn fs(v: V) -> Sale {
  let V0 = normalize(M.cam.xyz - v.p); let S = M.sol.xyz; let N = normalize(v.n); let z = dot(v.p - M.cam.xyz, M.f.xyz); let fib = .78 + .44 * rui(vec3f(v.q.y * .35, v.q.x * .06 , v.c.x * 9.) + v.p * .9).a * smoothstep(40., 10., v.q.z) ;
  let so = solPared(v.p, vec3f(0., 1., 0.), .0004, grano(v.s.xy)) * solDragon1(v.p + vec3f(0., .06, 0.)); let oc = mix(.34, 1.12, smoothstep(0., .75, v.q.x)); let dif = sat((dot(N, S) + .35) / 1.35); let tras = pow(sat(dot(-V0, S)), 3.) * .55 * v.q.x;
  let c = v.c * fib; var L = c * (luzAlta(N) * oc + ESOL * so * (dif * mix(.55, 1.08, v.q.x) + tras)); L += c * pow(1. - sat(dot(N, V0)), 3.) * ESOL * so * .18;
  return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(v.m, 0., 1.));
}`;

// Ibón: raso azul con ondas bordadas. Refleja el cielo y, por el relieve, no hay que saber qué monte tiene detrás: se oscurece hacia él
export const AGUA = COMUN_PRADO + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.; let p = vec3f(P.ibon.y + q.x * 420., P.ibon.x, P.ibon.z + q.y * 620.); return V(M.vp * vec4f(p, 1.), p); }
@fragment fn fs(v: V) -> Sale {
  let z = dot(v.p - M.cam.xyz, M.f.xyz); let V0 = normalize(M.cam.xyz - v.p); let t = M.t.x; let a = ru2(v.p.xz / 26. + t * .006); let b = ru2(v.p.zx / 9. - t * .012); let N = normalize(vec3f((a.b - .5) * .20 + (b.b - .5) * .12, 1., (a.a - .5) * .16 + (b.a - .5) * .10)); let R = reflect(-V0, N); let mo = smoothstep(.02, .30, R.y + (a.b - .5) * .1);
  let so = solPared(v.p, vec3f(0., 1., 0.), .0004, .5); let F = .04 + .96 * pow(1. - sat(dot(N, V0)), 4.); let hondo = mix(vec3f(.012, .115, .135), vec3f(.03, .24, .23), smoothstep(.4, .7, a.b)); var L = hondo * (luzAlta(vec3f(0., 1., 0.)) + ESOL * so * .7); L = mix(L, mix(vec3f(.05, .085, .07) * lum(ESOL) * .5, cielo(normalize(vec3f(R.x, abs(R.y), R.z)), 3.), mo), F * .8);
  let q = v.p.z / 5.2 + sin(v.p.x / 9. + a.b * 7.) * .55; let fw = fwidth(v.p.z) / 5.2; let hil = smoothstep(.10 + fw, .03, abs(fract(q) - .5)) * smoothstep(.50, .62, ru2(v.p.xz * vec2f(1. / 31., 1. / 9.) + floor(q) * .37).b) * smoothstep(.6, .2, fw); L = mix(L, vec3f(.62, .78, .76) * (luzAlta(vec3f(0., 1., 0.)) + ESOL * so * .8) * .8, hil * .75);
  L += brillo(N, V0, M.sol.xyz, .16, vec3f(.04)) * ESOL * so * 2.;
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
  let so = solPared(v.p, normalize(v.n), .0004, grano(v.s.xy)) * solDragon1(v.p + v.n * .05); let dif = sat((dot(N, M.sol.xyz) + .3) / 1.3); var L = c * (luzAlta(N) * (.6 + .4 * sat(v.n.y + .5)) + ESOL * dif * so); L += c * pow(1. - sat(dot(v.n, V0)), 3.) * (luzAlta(N) + ESOL * so * .3) * .8;
  return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;
