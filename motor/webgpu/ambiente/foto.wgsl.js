// Nubes para vídeo, sin límite de tiempo por fotograma: se piden con ajustes.nubeFoto. Todo va en metros.
// La forma suma bultos de cinco tamaños (de 400 m a medio metro), cada uno con un relieve en proporción: eso es la coliflor.
// La luz se busca de verdad hacia el sol y hacia el cielo, pero solo en un par de puntos de cada rayo, elegidos por lo que pesan;
// la media de las muestras de retrato() hace el resto. Ideas: Schneider (Nubis), Wrenninge y Hillaire (dispersión múltiple por octavas).
import { FORMA } from './ambiente.wgsl.js';

export const NUBES_FOTO = FORMA + /* wgsl */`
@group(2) @binding(1) var tLuz: texture_3d<f32>;
fn ru(p: vec3f) -> vec4f { return textureSampleLevel(tRui, sRep, p, 0.); }
const TECHO = 620.; const FONDO_MAR = -260.; const TOPE = 45000.;
// metros dentro de la nube (positivo) o fuera (negativo). ve: tamaño del detalle más pequeño que hace falta
fn masa(p0: vec3f, ve: f32) -> f32 {
  let p = p0 - vec3f(0., Am.nub.z, 0.); let q = p - Am.cor.xyz; let xz = vec3f(q.x, 0., q.z); let m = ru(xz / 9200. + vec3f(.13, .31, .72)); let m2 = ru(xz / 2600. + vec3f(.4, .62, .11));
  let torre = smoothstep(.47, .66, m.b * .55 + m2.b * .45); let alto = (m2.b - .5) * 190. + torre * 330. - 30.; var d = alto - p.y; let am = 1. + torre * 1.1;
  if (d < -330. * am) { return d + 230. * am; }
  let gi = ru(q / 730. + .5).rgb - .5; let a = ru((q + gi * 90.) / 1500.); d = min(d + (a.a - .50) * 460. * am, d + 105.); if (d < -75.) { return d + 45.; }
  let b = ru((q.zxy + gi.yzx * 60.) / 390. + .21); d += (b.a - .50) * 118.; if (d < -24. || ve > 24.) { return d; }
  let tu = ru(q / 61. + .33).rgb - .5; let c = ru((q + tu * 9.) / 96. + .57); d += (c.a - .50) * 27.; if (d < -7. || ve > 6.) { return d; }
  let e = ru((q.yzx + tu.zxy * 4.) / 23. + .11); d += (e.a - .50) * 6.4; if (d < -2.5 || ve > 1.4) { return d; }
  let f = ru((q + (e.rgb - .5) * 1.6) / 5.6 + .7); return d + (f.a - .5) * 1.5;
}
// densidad por metro. El borde se deshace en hebras; el centro es macizo
fn nubeF(p: vec3f, ve: f32) -> f32 {
  var d = masa(p, ve); let s = surco(p); d += s * 9.; if (d < -14.) { return 0.; }
  let q = p - Am.cor.xyz; let h = ru(vec3f(q.x, q.y * .8, q.z) / 47. + .4); let hebra = 1. - abs(h.b * 2. - 1.) * 3.2; let bruto = max(d + 3. + hebra * 4., 0.);
  return .16 * smoothstep(0., 6.5, d) + .010 * smoothstep(2., 9., bruto) * sat(hebra + .35) * smoothstep(-3., .5, d);
}
// bruma suelta encima del mar: es lo que mete al dragón en el aire
fn vaho(p: vec3f) -> f32 { let q = p - Am.cor.xyz; let a = ru(q / vec3f(210., 90., 210.)); let b = ru(q / 51. + a.rgb * .2); return VAHO * exp(-pow((p.y - 2.) / 30., 2.)) * smoothstep(.42, .66, a.b * .6 + b.b * .4); }
fn hondura(p: vec3f, d: vec3f, s0: f32, cre: f32, n: i32, g: f32, ve: f32) -> f32 {
  var s = s0; var x = 0.; var o = 0.; for (var i = 0; i < n; i++) { let q = p + d * (x + s * g); if (q.y > (TECHO + Am.nub.z)) { break; } o += nubeF(q, max(ve, s * .45)) * s; x += s; s *= cre; if (o > 60.) { break; } } return o;
}
fn alAzar(i: vec2f, k: f32) -> f32 { return fract(grano(i + k * 47.13) + k * .61803399); }
fn luzEn(p: vec3f, R: vec3f, i: vec2f, k: f32, ve: f32) -> vec3f {
  let sol = M.sol.xyz; let mu = dot(R, sol); let ta = hondura(p, sol, max(1.1, ve), 1.42, 22, alAzar(i, k + 1.), ve); let so = solDragon1(p);
  // cada octava ve la nube más transparente y reparte la luz más por igual
  var di = 0.; var pe = 1.; var op = 1.; var fo = 1.; for (var j = 0; j < 4; j++) { di += pe * (fase(mu, .84 * fo) * .62 + fase(mu, -.28 * fo) * .38) * exp(-ta * op); pe *= .5; op *= .5; fo *= .55; }
  // el cielo, por una dirección al azar de la media esfera de arriba
  let u1 = alAzar(i, k + 7.); let u2 = alAzar(i, k + 13.) * 6.2831853; let y = sqrt(u1); let r = sqrt(1. - u1); let D = normalize(vec3f(r * cos(u2), y + .02, r * sin(u2))); let oc = hondura(p, D, 5., 2.1, 7, alAzar(i, k + 19.), max(ve, 3.));
  let ci = cielo(D, 5.); let claro = ci / (1. + lum(ci) * .12) * vec3f(.78, 1., 1.2); let am = claro * (.8 * exp(-oc * .5) + .2 * exp(-oc * .06));
  // y el rebote de las nubes de al lado, que están al sol
  let re = ESOL * .008 * exp(-oc * .05) * sat(1. - ta * .004);
  return ESOL * PI * di * so * SOLF + am * CIELOF + re;
}
struct V { @builtin(position) s: vec4f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.)); }
struct S2 { @location(0) c: vec4f, @location(1) z: vec4f };
@fragment fn fs(v: V) -> S2 {
  var o: S2; o.c = vec4f(0.); let i = floor(v.s.xy); let px = (v.s.xy + Am.tie.xy) * PASO; let D = rayo(px); let ln = length(D); let R = D / ln; let ze = zEscena(px) * ln; o.z = vec4f(ze / ln, 9e3, 0., 0.); let O = M.cam.xyz;
  var t0 = 0.; var t1 = min(ze, TOPE); if (ze > 2900.) { t1 = TOPE; }
  if (O.y > (TECHO + Am.nub.z)) { if (R.y >= 0.) { return o; } t0 = ((TECHO + Am.nub.z) - O.y) / R.y; } else if (R.y > 1e-4) { t1 = min(t1, ((TECHO + Am.nub.z) - O.y) / R.y); }
  if (R.y < -1e-4) { t1 = min(t1, (FONDO_MAR + Am.nub.z - O.y) / R.y); } if (t0 >= t1) { return o; }
  let pix = M.u.w * 2. / M.tam.y; var tr = 1.; var W = 0.; var zm = 0.; var e1 = 0.; var e2 = 0.; var t = t0 + alAzar(i, 0.) * 1.5; var ds = 1.;
  for (var n = 0; n < CUANTOS; n++) {
    if (t > t1 || tr < .004) { break; } let p = O + R * t; let ve = t * pix * 1.4; let base = max(.8, t * .0035); var de = 0.;
    let d = masa(p, max(ve, 7.)) + surco(p) * 9.; ds = base; if (d < -16.) { ds = max(base, min((-d - 12.) * .5, 6. + t * .12)); } else { de = nubeF(p, ve); }
    ds = min(ds, t1 - t + .01);
    if (de > 0.) { let e = exp(-de * ds); let w = tr * (1. - e); W += w; zm += w * t; let a = alAzar(i, f32(n) * 3. + 31.); let b = alAzar(i, f32(n) * 3. + 32.); let dt = ds * (alAzar(i, f32(n) * 3. + 33.) - .5); if (a * W < w) { e1 = t + dt; } if (b * W < w) { e2 = t + dt; } tr *= e; }
    t += ds * (.75 + .5 * alAzar(i, f32(n) + 400.));
  }
  // jirones sueltos alrededor del dragón, con su sombra dentro. Van delante de casi todo: se ponen encima
  var vt = 1.; var vl = vec3f(0.); let mu = dot(R, M.sol.xyz); let vf = ESOL * PI * SOLF * .6 * (fase(mu, .7) * .5 + fase(mu, 0.) * .5); let vc = cielo(vec3f(.3, .9, .3), 5.) * CIELOF; let tv = min(ze, 130.) / 20.;
  for (var n = 0; n < 20; n++) { let x = (f32(n) + alAzar(i, f32(n) + 700.)) * tv; if (x < 3.) { continue; } let p = O + R * x; let e = exp(-vaho(p) * tv); vl += vt * (1. - e) * (vf * solDragon1(p) + vc); vt *= e; }
  if (W < .002) { o.c = vec4f(vl, 1. - vt); o.z.y = 60.; return o; } zm /= W; e1 = max(e1, .1); e2 = max(e2, .1);
  var L = (min(luzEn(O + R * e1, R, i, 501., e1 * pix), vec3f(60.)) + min(luzEn(O + R * e2, R, i, 601., e2 * pix), vec3f(60.))) * .5 * Am.nubC.rgb;
  if (R.y < 0. && t1 < TOPE && t1 < ze * .999 && tr > .004) { W += tr; tr = 0.; }
  let z = zm / ln; let bb = bruma(px * M.tam.zw, min(z, LEJOS)); o.c = vec4f(vl + (aireLejano(L, R, zm) * bb.a + bb.rgb) * W * vt, 1. - (1. - W) * vt); o.z.y = min(z, 9e3); return o;
}`;

// Sin memoria ni promedio con las vecinas: cada muestra tal cual, y que las promedie la foto.
export const TAL_CUAL = /* wgsl */`
@group(2) @binding(0) var tNu: texture_2d<f32>; @group(2) @binding(1) var tZ: texture_2d<f32>; @group(2) @binding(2) var tAn: texture_2d<f32>;
struct V { @builtin(position) s: vec4f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.)); }
@fragment fn fs(v: V) -> @location(0) vec4f { return textureLoad(tNu, vec2i(v.s.xy), 0); }`;
export const PONE_TAL_CUAL = /* wgsl */`
@group(2) @binding(0) var tNu: texture_2d<f32>; @group(2) @binding(1) var tZ: texture_2d<f32>;
struct V { @builtin(position) s: vec4f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.)); }
@fragment fn fs(v: V) -> Sale { let i = clamp(vec2i(floor(v.s.xy / PASO - Am.tie.xy)), vec2i(0), vec2i(textureDimensions(tNu)) - 1); let c = textureLoad(tNu, i, 0); if (c.a < .002) { discard; } let p = M.cam.xyz + rayo(v.s.xy) * textureLoad(tZ, i, 0).y; return Sale(c, vec4f(vel(p, p - Am.vie.xyz * Am.hay.z), 0., c.a)); }`;
