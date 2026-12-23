// La arena como una partida: pintada a mano, con luz de dibujo, sombras moradas, cantos claros y contorno de tinta. Diseño propio.
// Aquí se pinta con los colores que salen en pantalla (0 a 1): pantalla() deshace el revelado, así que el color escrito es el que se ve.
//   PARTIDA    remata() para creaPersona y creaDragon: se añade a su `ambiente` y ellos la llaman con su color, su normal y su sombra
//   PIEDRA_P y SUELO_P sustituyen a PIEDRA y SUELO;  TINTA dibuja los contornos con la profundidad de la escena
import { BRASEROS } from './sitios.js';
import { AMBIENTE, PIEDRA, SUELO, BOCANADA, FUEGO } from './arena.wgsl.js';

const PINTA = /* wgsl */`
fn pantalla(c: vec3f) -> vec3f {      // AgX al revés; por encima de 1, resplandor
  let y = pow(max(mat3x3f(.842479, .042328, .042376, .078434, .878469, .078434, .079224, .079166, .879143) * min(c, vec3f(.97)), vec3f(.0015)), vec3f(1. / 1.3)) / vec3f(1.02, 1., .985); let t = log(y / (1.02 - min(y, vec3f(.985)))); 
  let x = .6126246 + t * (.1235755 + t * (-.002234 + t * (-.0029146 + t * (.0003862 + t * (.0002149 + t * (-.0000203 - t * .0000066)))))); return max(mat3x3f(1.196879, -.052897, -.052972, -.098021, 1.151903, -.098043, -.09903, -.098961, 1.151074) * exp2(x * 16.5 - 12.47393), vec3f(0.)) * (1. + 2.5 * max(c - 1., vec3f(0.)));
}
fn hex(c: u32) -> vec3f { return vec3f(f32((c >> 16u) & 255u), f32((c >> 8u) & 255u), f32(c & 255u)) / 255.; }
fn ruP(p: vec3f) -> vec4f { return textureSampleLevel(tRui, sRep, p, 0.); }
fn brocha(p: vec3f) -> f32 { let w = (ruP(p / 3.1).xyz - .5) * 1.4; let n = ruP((p + w) / vec3f(4.6, 7., 3.2)).b * .6 + ruP((p + w * .6) / 1.7).b * .4; let q = sat((n - .30) / .40) * 4.; return (floor(q) + smoothstep(.30, .70, fract(q))) / 4.; }      // pinceladas: escalones con borde blando
const LUZ = vec3f(1.10, 1.04, .94); const SOMBRA = vec3f(.50, .47, .74);
fn azP(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
fn lisoP(p: vec2f) -> f32 { let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f); return mix(mix(azP(i), azP(i + vec2f(1., 0.)), u.x), mix(azP(i + vec2f(0., 1.)), azP(i + 1.), u.x), u.y); }
const BR = array<vec2f, 4>(${BRASEROS.map((b) => `vec2f(${b.map((x) => x.toFixed(2)).join(', ')})`).join(', ')});
fn brasas(p: vec3f, N: vec3f) -> vec3f { var c = vec3f(0.); for (var i = 0; i < 4; i++) { let b = BR[i]; let d = vec3f(b.x, 3., b.y) - p; let l = length(d); if (l > 9.) { continue; } let t = .9 + .1 * sin(M.t.x * 9. + f32(i) * 2. + sin(M.t.x * 23.)); c += vec3f(1., .50, .16) * t * 1.5 * (.35 + .65 * sat(dot(N, d / l))) / (1. + .32 * l * l) * smoothstep(9., 5., l); } return c; }
`;
export const PARTIDA = PINTA + /* wgsl */`
fn pinceladas(o: vec3f, c: vec3f) -> vec3f { return c * mix(vec3f(.62, .60, .78), vec3f(1.34, 1.26, 1.08), brocha(o * 1.5)); }      // o, el punto en reposo: así la pincelada no resbala al moverse
fn remata(p: vec3f, N: vec3f, Nl: vec3f, V0: vec3f, c: vec3f, so: f32, oc: f32, piel: f32) -> vec3f {
  if (piel > 1.5) { return pantalla(pow(max(c, vec3f(0.)), vec3f(1. / 2.2))); }      // la foto de la cara, sin tocar
  var b = pow(max(c, vec3f(0.)), vec3f(1. / 2.2)); b = mix(vec3f(dot(b, vec3f(.3, .59, .11))), b, 1.32); b = clamp(pow(max(b, vec3f(0.)), vec3f(.82)) * 1.14 + .045, vec3f(0.), vec3f(1.));
  let n = normalize(mix(Nl, N, .45)); let nl = dot(n, M.sol.xyz); let lit = smoothstep(-.04, .20, nl) * mix(.0, 1., so); var o = b * mix(SOMBRA, LUZ, lit * .88 + .12 * sat(n.y));
  o *= mix(.80, 1.06, smoothstep(-.2, .9, n.y)) * mix(.78, 1., oc); o = mix(o, b * mix(vec3f(.80, .72, .84), vec3f(1.06, 1., .95), lit), piel * .7);
  let bor = pow(1. - sat(dot(n, V0)), 2.6); o += vec3f(1., .84, .55) * bor * smoothstep(-.1, .7, nl) * .55 * mix(.4, 1., so) + vec3f(.30, .42, .95) * bor * sat(-nl + .1) * .35;
  o += (1. - piel) * vec3f(1., .93, .75) * smoothstep(.90, .955, dot(n, normalize(V0 + M.sol.xyz))) * .16 * lit; return pantalla(o + b * (lumbreP(p) + brasas(p, n)));
}
fn lumbreP(p: vec3f) -> vec3f { let F = M.boca; if (F.w < .002) { return vec3f(0.); } let s = abs(length(p.xz - F.xy) - F.z); return vec3f(1., .42, .10) * F.w * (.42 / (1. + .30 * s * s) + .05); }
`;
const cabeza = (w) => w.slice(0, w.indexOf('@fragment')), corta = (w, a, b) => w.slice(w.indexOf(a), w.indexOf(b));

export const PIEDRA_P = AMBIENTE + PARTIDA + cabeza(PIEDRA) + /* wgsl */`
@fragment fn fs(v: V) -> Sale {
  let mat = i32(v.m.x + .5); let V0 = normalize(M.cam.xyz - v.p); var N0 = normalize(v.n); if (dot(N0, V0) < 0.) { N0 = -N0; } let g = grano(v.s.xy); let S = M.sol.xyz; let borde = fwidth(v.uv.y); let px = length(fwidth(v.p));
  let br = brocha(v.p); let ver = 1. - abs(N0.y); var c = vec3f(0.); var filo = 0.; var hueco = 0.;
  if (mat <= 1) {
    c = mix(hex(0xA98468u), hex(0xD9BC98u), br * .55 + v.m.y * .45); c = mix(c, hex(0xF2D29Bu), smoothstep(.5, .95, N0.y) * .55);
    // sillares gordos, cada uno de su color, con la junta oscura y el canto de arriba claro
    let q = v.uv + (ruP(v.p / 2.3).xy - .5) * .16; let fi = floor(q.y / .92); let m = vec2f(fract(q.x / 1.9 + fract(sin(fi * 91.7) * 437.5)) * 1.9, fract(q.y / .92) * .92); let id = fract(sin(dot(vec2f(floor(q.x / 1.9 + fract(sin(fi * 91.7) * 437.5)), fi), vec2f(12.9, 78.2))) * 43758.5);
    let e = min(min(m.x, 1.9 - m.x), min(m.y, .92 - m.y)); let ju = (1. - smoothstep(.025, .06 + px, e)) * ver * step(v.m.x, .5); hueco = ju; c = mix(c, c * mix(vec3f(.80, .74, .84), vec3f(1.12, 1.08, 1.), id), ver * .8 * step(v.m.x, .5)); filo = ver * step(v.m.x, .5) * smoothstep(.17, .06, e) * (1. - ju) * step(m.y, .3) * .55;
    if (v.c.z > 0.) { let d = min(min(v.c.x, v.c.y), min(v.c.z - v.c.x, v.c.w - v.c.y)) + (br - .5) * .05; filo = max(filo, smoothstep(.13, .05, d) * .7); }
    c *= mix(1., mix(.62, 1.06, smoothstep(-.2, 3.6, v.p.y)), ver); c = mix(c, hex(0xE8C07Au), smoothstep(.55, .95, N0.y) * smoothstep(.45, .7, br) * .7);
  } else if (mat == 2) { c = hex(0x2A1B33u); }
  else if (mat == 3) { let k = v.uv; let w = borde * 1.5; c = mix(hex(0xA31F35u), hex(0xE0453Fu), br * .5 + .5 * smoothstep(-.6, .6, sin(k.x * 21. + M.t.x * 1.7 - k.y * 6.))); let oro = max(smoothstep(w * 3., -w * 3., emblema(k)), max(step(.88, k.x), max(step(k.x, .12), step(.93, k.y)))); c = mix(c, hex(0xFFCB52u), oro); if (k.y > .94 + abs(fract(k.x * 3.) - .5) * .06 + .015) { discard; } }
  else if (mat == 5) { c = mix(hex(0xA8702Au), hex(0xF3BE55u), br); filo = smoothstep(.12, .04, min(v.c.y, v.c.w - v.c.y)); }
  else { c = hex(0x5A4A5Eu); }
  let nl = dot(N0, S); var so = 0.; if (nl > -.05) { so = solPared(v.p, N0, .0012, g) * solDragon(v.p + N0 * .1, .002, g, .001); }
  let lit = smoothstep(-.02, .10, nl) * so; var o = c * mix(SOMBRA, LUZ, lit) * mix(.72, 1., smoothstep(.2, .95, v.ao)); o = mix(o, o * vec3f(.42, .34, .46), hueco); o += filo * mix(vec3f(.16, .12, .22), vec3f(.30, .24, .13), lit); o += c * (lumbreP(v.p) + brasas(v.p, N0));
  let z = dot(v.p - M.cam.xyz, M.f.xyz); o = mix(o, hex(0x8D6FA8u), .35 * smoothstep(45., 130., z)); return Sale(vec4f(pantalla(o), 1.), vec4f(vel(v.p, v.q), 0., 1.));
}`;

export const SUELO_P = AMBIENTE + PARTIDA + corta(SUELO, 'const RC', '@group(1)') + /* wgsl */`
@group(1) @binding(2) var<uniform> Ci: array<vec4f, 23>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f };
@vertex fn vs(@location(0) p: vec3f) -> V { return V(M.vp * vec4f(p, 1.), p); }
fn azarP(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
// losas en corros alrededor del centro: distancia al borde, azar, y sitio dentro de la losa
fn losa(P: vec2f) -> vec4f {
  let r = length(P); let W = 1.72; let k = floor(r / W); let n = max(5., floor(6.2831853 * (k + .5) * W / 2.35)); let u = (atan2(P.y, P.x) / 6.2831853 + .5 + azarP(vec2f(k, 3.))) * n; let L = 6.2831853 * (k + .5) * W / n; let m = vec2f(fract(u) * L, fract(r / W) * W); let c = abs(m - vec2f(L, W) * .5) - vec2f(L, W) * .5 + .24; let d = .24 - length(max(c, vec2f(0.))) - min(max(c.x, c.y), 0.); return vec4f(d, azarP(vec2f(floor(u - n * floor(u / n)), k)), m / vec2f(L, W));
}
// losas reventadas: hoyo de tierra con el borde a trozos, grietas en estrella y un canto claro por el lado del sol
fn revienta(P: vec2f, cr: vec4f, w: f32, br: f32, c0: vec3f) -> vec3f {
  let e = P - cr.xy; let l = length(e); let R = cr.w; if (cr.z <= 0. || l > R * 2.6) { return c0; } let a = atan2(e.y, e.x); let u = vec2f(cos(a), sin(a)); let N = 11.; let s = a / 6.2831853 * N + (lisoP(u * 2.3 + l * .5 + 5.) - .5) * 1.1; let q = abs(fract(s) - .5); let id = floor(s) - N * floor(floor(s) / N); let largo = R * (1.5 + .9 * azP(vec2f(id, R)));
  let ph = R * (.62 + .22 * azP(vec2f(floor(s + .5) - N * floor(floor(s + .5) / N), 9.)) + .12 * lisoP(e * 3.)) * cr.z; let ge = (.5 - q) * 6.2831853 / N * l; let an = .10 * R * .5 * sat(1. - l / (largo * cr.z)); var c = c0 * mix(1., .80, smoothstep(R * 1.7, R * .7, l));
  let g = smoothstep(an + w, an - w, .5 * 6.2831853 / N * l - q * 6.2831853 / N * l) * step(ph * .9, l) * step(.002, an); c = mix(c, hex(0x3A2238u), g); let d = l - ph; let sol = dot(u, normalize(M.sol.xz));
  let hoyo = mix(hex(0x5B3A3Eu), hex(0x9A6B4Fu), smoothstep(.35, .7, lisoP(e * 1.7) * .6 + br * .4)) * mix(.62, 1.05, smoothstep(-.1, -R * .5, d) * .6 + .4 * smoothstep(-.4, .8, -sol)); c = mix(c, hoyo, smoothstep(w, -w, d)); c += vec3f(.22, .19, .13) * smoothstep(.16, .05, abs(d - .07)) * sat(.35 + sol) * step(0., d); return c * (1. - .55 * smoothstep(.10, .0, abs(d + .06)));
}
fn banda(d: f32, w: f32) -> f32 { return smoothstep(w, -w, d); }
@fragment fn fs(v: V) -> Sale {
  let P = v.p.xz; let g = grano(v.s.xy); let px = (fwidth(P.x) + fwidth(P.y)) * .5; let w = max(px, .012); let br = brocha(vec3f(P.x, 0., P.y)); let mano = vec2f(lisoP(P * .9), lisoP(P * .9 + 31.)) - .5; let Q = P + mano * .22 + (vec2f(lisoP(P * 3.3), lisoP(P * 3.3 + 17.)) - .5) * .07; let r = length(Q);
  let lo = losa(Q); var c = mix(hex(0xA98A72u), hex(0xCDB18Eu), lo.y * .65 + br * .35); var filo = 0.; 
  // la tarima de las marcas y el dibujo del centro: piedra azul con filo de oro
  let mz = 7. + 2. * (P.x / 9.8) * (P.x / 9.8); let ta = length(max(vec2f(abs(P.x) - 8.2, abs(P.y - mz) - .7), vec2f(0.))) - 1.15; let a = atan2(P.y, P.x); let punta = 3.4 + 1.9 * pow(abs(cos(a * 4.)), 3.);
  let em = min(min(abs(r - 13.4) - .85, abs(r - 6.9) - .42), max(r - punta, 1.5 - r)); let az = min(ta, max(em, .35 - ta)); let azul = banda(az, w); let oro = banda(abs(az) - .10, w); let luzor = banda(abs(az + .05) - .025, w);
  c = mix(c, mix(hex(0x2B4A6Cu), hex(0x44799Au), lo.y * .55 + br * .45), azul);
  // cada losa, con su canto de luz arriba a la izquierda y su lado oscuro abajo a la derecha
  let ju = 1. - smoothstep(.035, .07 + w, lo.x); let gr = lo.zw - .5; let hacia = dot(normalize(P + 1e-4), normalize(M.sol.xz)); let cl = smoothstep(.22, .07, lo.x) * (1. - ju); let arr = sign(gr.y) * hacia; filo = cl * smoothstep(.0, .4, arr) * step(.34, abs(gr.y)); let osc = cl * smoothstep(.0, .4, -arr) * step(.34, abs(gr.y)); c *= mix(1.05, .88, smoothstep(.0, 1., .5 - gr.y * hacia));
  // desconchones y grietas
  let gri = ruP(vec3f(P / 4.4 + mano * .3, .8)).b; let ra = lo.zw - .5; let zz = abs(ra.x * .8 + ra.y * .5 + (lisoP(P * 2.1) - .5) * .5); let rota = step(.80, lo.y) * (1. - smoothstep(.008, .02 + w * .5, zz)) * step(gri, .62); let hondo = max(ju, rota * .8);
  // arena que tapa a ratos, con su borde
  let du = lisoP(P * .16 + 9.) * .42 + lisoP(P * .47) * .26 + lisoP(P * 1.3) * .10 + .06 + .16 * smoothstep(16., 30., length(P * vec2f(1., 1.25))) - .05 * azul - .30 * smoothstep(1.6, .2, ta); let ar = smoothstep(.555, .575, du); let ab = smoothstep(.548, .562, du) * (1. - ar);
  let on = sin((P.x * .55 + P.y + lisoP(P * .35) * 5.) * 3.4) * .5 + .5; let arena = mix(hex(0xD8B280u), hex(0xEBD0A0u), smoothstep(.35, .8, on * .5 + br * .5));
  c = mix(c, hex(0xE9B04Cu) * mix(.80, 1.1, br), oro); c = mix(c, hex(0xFFE59Au), luzor * .8); c = mix(c, c * vec3f(.40, .32, .46), hondo * (1. - oro * .6)); c += filo * vec3f(.10, .10, .085); c *= 1. - osc * .20; c = mix(c, arena, ar); c *= 1. - ab * .28;
  // matas: manchas de hierba seca en las juntas, lejos de las marcas
  let ce = floor(P / 2.6); let h1 = azarP(ce); let pq = (fract(P / 2.6) - .5 - (vec2f(azarP(ce + 7.), azarP(ce + 13.)) - .5) * .5) * 2.6; let an = atan2(pq.y, pq.x); let rm = (.30 + .30 * azarP(ce + 3.)) * (1. + .35 * sin(an * 9. + h1 * 20.) * sin(an * 5.)); let hie = step(.80, h1) * step(.6, ta) * step(9., length(P)) * banda(length(pq) - rm, w * 1.5); c = mix(c, mix(hex(0x5B7A3Au), hex(0xB9C45Au), smoothstep(.2, -.35, pq.y / rm + (br - .5))), hie);
  // marcas
  var luz = vec3f(0.); var al = 0.;
  for (var i = 0; i < 8; i++) { let q = P - Ci[i].xy; let l = length(q); if (l > 4.) { continue; } let d = trazo(q); let m = banda(d - .012, w); let k = Ci[i].z; let falta = Ci[i].w; let co = mix(vec3f(1., .80, .30), vec3f(.45, .95, 1.), falta); let deg = max(abs(l - RC) - .04, 0.); luz += co * k * ((.55 * exp(-deg * 5.) + .16 * smoothstep(RC, 0., l)) + m * .9); al = max(al, m); }
  for (var i = 0; i < 8; i += 2) { let e0 = Ci[i].xy; let e = Ci[i + 1].xy - e0; let l = length(e); let q = P - e0; let x = dot(q, e) / l; let y = abs(q.x * e.y - q.y * e.x) / l; let m = banda(max(y - .04, max(RC - x, x - l + RC)), w); al = max(al, m); luz += vec3f(1., .80, .30) * m * .7 * min(Ci[i].z, Ci[i + 1].z); }
  // cráter y lo que pesa
  c = revienta(P, Ci[8], w, br, c); c = revienta(P, Ci[21], w, br, c); c = revienta(P, Ci[22], w, br, c);
  var pisa = 0.; for (var i = 9; i < 21; i++) { let q = Ci[i]; if (q.w > 0.) { pisa = max(pisa, q.w * smoothstep(1.75, .7, length(P - q.xy) / q.z)); } }
  let so = solMontana(v.p + vec3f(0., .12, 0.), .0012, g) * solDragon(v.p + vec3f(0., .01, 0.), .0009, g, .0006); let pie = smoothstep(1., .90, length(P / vec2f(39., 31.))); let lit = smoothstep(.15, .85, so);
  var o = c * mix(SOMBRA * vec3f(.98, .98, 1.02), LUZ, lit) * (1. - .55 * pisa) * mix(.60, 1., pie); o = mix(o, mix(vec3f(1., .87, .45), vec3f(.80, 1., 1.), 0.), al * .85) + luz * .55 + c * (lumbreP(v.p) + brasas(v.p, vec3f(0., 1., 0.)));
  return Sale(vec4f(pantalla(o), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;

// Contorno de tinta: donde detrás hay un salto de profundidad. Se pinta por dentro de lo que está delante.
export const TINTA = PINTA + /* wgsl */`
struct V { @builtin(position) s: vec4f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { return V(vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1., 0., 1.)); }
@fragment fn fs(v: V) -> Sale {
  let R = max(M.tam.y / 1080. * 1.7, 1.); let z = zEscena(v.s.xy); if (z > 130.) { discard; } var s = 0.; let ma = M.tam.xy - 1.;
  for (var i = 0; i < 4; i++) { let a = f32(i) * .7853982; let d = vec2f(cos(a), sin(a)) * R; let p = zEscena(clamp(v.s.xy + d, vec2f(0.), ma)); let q = zEscena(clamp(v.s.xy - d, vec2f(0.), ma)); s = max(s, min(p, 160.) + min(q, 160.) - 2. * z); }
  let a = smoothstep(.16, .5, s / (1. + max(z - 25., 0.) * .06)) * .72 * smoothstep(130., 60., z); if (a < .01) { discard; } let p = M.cam.xyz + rayo(v.s.xy) * z; return Sale(vec4f(pantalla(hex(0x2A1630u)) * a, a), vec4f(vel(p, p), 0., 0.));
}`;

// Fuego de los braseros: una estampa que mira a la cámara, en tres colores planos que lamen hacia arriba
export const LLAMAS = PINTA + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) u: vec2f, @location(2) @interpolate(flat) i: f32 };
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V { let e = array<vec2f, 6>(vec2f(-1., 0.), vec2f(1., 0.), vec2f(1., 1.), vec2f(-1., 0.), vec2f(1., 1.), vec2f(-1., 1.))[i]; let b = BR[n]; let p = vec3f(b.x, 1.95, b.y) + M.r.xyz * e.x * 1.7 + (M.u.xyz * .55 + vec3f(0., .45, 0.)) * e.y * 3.6; return V(M.vp * vec4f(p, 1.), p, e, f32(n)); }
@fragment fn fs(v: V) -> Sale {
  let z = dot(v.p - M.cam.xyz, M.f.xyz); if (zEscena(v.s.xy) < z - 1.6) { discard; } let t = M.t.x * 1.5 + v.i * 3.7; let y = v.u.y; let o = (lisoP(vec2f(v.u.x * 1.6 + v.i * 9., y * 2.6 - t * 1.6)) - .5) * 1.0 * y + (lisoP(vec2f(v.u.x * 4. + v.i * 5., y * 5.5 - t * 3.2)) - .5) * .5 * (.2 + y);
  let d = abs(v.u.x + o) / (.62 * pow(max(1. - y, 0.), .62) * smoothstep(-.03, .24, y) + .001); let w = fwidth(d) + .02; let a = smoothstep(1. + w, 1. - w, d); let m = smoothstep(.74 + w, .74 - w, d + y * .25); let c = smoothstep(.42 + w, .42 - w, d + y * .55);
  let halo = exp(-dot(v.u - vec2f(0., .35), v.u - vec2f(0., .35)) * 5.) * smoothstep(1., .7, abs(v.u.x)) * smoothstep(1., .75, y) * .30; let co = mix(mix(hex(0xE8421Cu), hex(0xFF9A24u), m), vec3f(1.15, 1.05, .62), c); if (a + halo < .004) { discard; }
  return Sale(vec4f(pantalla(co) * a + pantalla(hex(0xFF9A3Cu)) * halo * (1. - a), a), vec4f(vel(v.p, v.p), 0., a * .5));
}`;

// El anillo y el polvo son los de verdad, con otro color: el fuego en cuatro tintas planas y las nubes redondas, con su sombra morada
const cambia = (w, pares) => pares.reduce((a, [de, por]) => { if (!a.includes(de)) throw new Error(`La arena pintada ya no encuentra: ${de.slice(0, 50)}`); return a.replace(de, por); }, w);
export const FUEGO_P = PINTA + cambia(FUEGO, [
  ['+ .62 - y * 1.55', '+ .98 - y * 1.35'],
  ['c += tr * col * de * 2.3;', 'c.x += tr * de * u;'],
  ['if (w < .0015) { discard; } let p = O + D * (zz / w); let a = (1. - tr) * Fu[1].x; return Sale(vec4f(c * Fu[1].x, a), vec4f(vel(p, p), 0., a * .6));',
    `if (w < .02) { discard; } let p = O + D * (zz / w); let a = smoothstep(.16, .34, 1. - tr) * Fu[1].x; if (a < .003) { discard; } let q = c.x / w * .62 + (1. - tr) * .34 - .16 * p.y / Fu[0].w;
  let co = mix(mix(mix(hex(0xB3203Au), hex(0xF0501Eu), smoothstep(.34, .39, q)), hex(0xFF9E22u), smoothstep(.52, .57, q)), vec3f(1.12, 1.02, .52), smoothstep(.72, .77, q)); return Sale(vec4f(pantalla(co) * a, a), vec4f(vel(p, p), 0., a * .6));`],
]);
export const BOCANADA_P = (n) => PINTA + cambia(BOCANADA(n), [
  ['let a = sat(d * v.k.x) * blando;', 'let a = smoothstep(.10, .26, d * sat(v.k.x * 4.)) * sat(v.k.x * 3.2) * blando;'],
  [/  let L = c \* \(ambiente[^]*$/.exec(BOCANADA(n))[0], `  let base = select(select(hex(0xEBCF9Eu), hex(0xF1E3D2u), v.c.w > .5), hex(0x6E5A78u), v.c.w > 1.5); let li = smoothstep(.10, .22, dot(Nn, M.sol.xyz) + (n.g - .5) * .9); let co = base * mix(vec3f(.66, .56, .74), vec3f(1.06, 1.03, .96), li) + base * lumbreN(v.c.xyz);
  return Sale(vec4f(pantalla(co) * a, a), vec4f(vel(v.p, v.p), 0., a * .5));\n}`],
  ['@fragment fn fs', 'fn lumbreN(p: vec3f) -> vec3f { let F = M.boca; if (F.w < .002) { return vec3f(0.); } let s = abs(length(p.xz - F.xy) - F.z); return vec3f(1., .42, .10) * F.w * .7 / (1. + .35 * s * s); }\n@fragment fn fs'],
]);

// Cascotes que saltan en cada golpe gordo y se quedan donde caen. Todo sale del segundo del golpe
export const CASCOTES = AMBIENTE + PARTIDA + /* wgsl */`
@group(1) @binding(0) var<uniform> Cr: array<vec4f, 3>;      // x, z, segundo, radio
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) @interpolate(flat) n: vec3f, @location(3) @interpolate(flat) a: f32, @location(4) u: vec2f };
fn gira(v: vec3f, e: vec3f, a: f32) -> vec3f { return v * cos(a) + cross(e, v) * sin(a) + e * dot(e, v) * (1. - cos(a)); }
fn sitio(k: u32, n: u32, v: vec3f, t: f32) -> vec3f {
  let c = Cr[k]; let f = f32(n) + f32(k) * 77.; let a = azP(vec2f(f, 1.)); let b = azP(vec2f(f, 2.)); let h = azP(vec2f(f, 3.)); let an = f * 2.399963 + a; let R = c.w; let tam = (.10 + .30 * h * h) * sqrt(R * .5); let sube = 3.5 + 6.5 * b; let vuela = 2. * sube / 13.; let x = clamp(t - c.z, 0., vuela); let s = x / vuela; let l = R * mix(.35, .95 + 1.5 * a, 1. - pow(1. - s, 1.6));
  let e = normalize(vec3f(a - .5, b - .5, h - .3)); let o = gira(v * tam * vec3f(1., .55 + .3 * b, .7 + .5 * a), e, (1. - s) * (6. + 9. * b) + f); let y = sube * x - 6.5 * x * x; return vec3f(c.x + cos(an) * l, y + tam * .30, c.y + sin(an) * l) + o - vec3f(0., select(6., 0., t > c.z && c.w > 0.), 0.);
}
fn punta(i: u32) -> vec3f { let q = array<vec2f, 6>(vec2f(-1., -1.), vec2f(1., -1.), vec2f(1., 1.), vec2f(-1., -1.), vec2f(1., 1.), vec2f(-1., 1.))[i % 6u]; let c = i / 6u; let s = select(-1., 1., (c & 1u) == 0u); return array<vec3f, 3>(vec3f(s, q.x, q.y), vec3f(q.x, s, q.y), vec3f(q.x, q.y, s))[c / 2u] * (1. - .18 * abs(q.x * q.y) * fract(f32(c) * .37)); }
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V { let k = n / 44u; let j = n % 44u; let b = (i / 6u) * 6u; let A = sitio(k, j, punta(b), M.t.x); let B = sitio(k, j, punta(b + 1u), M.t.x); let C = sitio(k, j, punta(b + 2u), M.t.x); let O = sitio(k, j, vec3f(0.), M.t.x); var N = normalize(cross(B - A, C - A)); if (dot(N, A - O) < 0.) { N = -N; } var v: V; v.p = sitio(k, j, punta(i), M.t.x); v.q = sitio(k, j, punta(i), M.t.z); v.n = N; v.a = azP(vec2f(f32(n), 5.)); v.u = array<vec2f, 6>(vec2f(-1., -1.), vec2f(1., -1.), vec2f(1., 1.), vec2f(-1., -1.), vec2f(1., 1.), vec2f(-1., 1.))[i % 6u]; v.s = M.vp * vec4f(v.p, 1.); return v; }
@vertex fn vsSol(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> @builtin(position) vec4f { return M.draVP * vec4f(sitio(n / 44u, n % 44u, punta(i), M.t.x), 1.); }
@fragment fn fs(v: V) -> Sale {
  let nl = dot(v.n, M.sol.xyz); let g = grano(v.s.xy); var so = 0.; if (nl > 0.) { so = solMontana(v.p + v.n * .05, .0012, g) * solDragon(v.p + v.n * .05, .001, g, .0008); } let lit = smoothstep(-.02, .15, nl) * so; var c = mix(hex(0xA98A72u), hex(0xD8BE9Au), v.a); if (v.a > .82) { c = hex(0x44799Au); }
  let f = smoothstep(.72, .88, max(abs(v.u.x), abs(v.u.y))); var o = c * mix(SOMBRA, LUZ, lit) * mix(.85, 1.08, smoothstep(-.5, 1., v.n.y)); o += f * vec3f(.16, .14, .10) * (.3 + .7 * lit); o += c * (lumbreP(v.p) + brasas(v.p, v.n)); return Sale(vec4f(pantalla(o), 1.), vec4f(vel(v.p, v.q), 0., 1.));
}`;
