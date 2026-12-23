// La arena como una partida: pintada a mano, con piedra gris fría, luz suave de arriba, cantos gastados claros y un contorno muy leve. Diseño propio.
// Aquí se pinta con los colores que salen en pantalla (0 a 1): pantalla() deshace el revelado, así que el color escrito es el que se ve.
//   PARTIDA    remata() para creaPersona y creaDragon: se añade a su `ambiente` y ellos la llaman con su color, su normal y su sombra
//   PIEDRA_P y SUELO_P sustituyen a PIEDRA y SUELO;  TINTA dibuja los contornos con la profundidad de la escena
import { HUMOS, CRISTALES, PLANTA } from './sitios.js';
import { AMBIENTE, PIEDRA, SUELO, BOCANADA, FUEGO } from './arena.wgsl.js';

const PINTA = /* wgsl */`
fn pantalla(c: vec3f) -> vec3f {      // AgX al revés; por encima de 1, resplandor
  let y = pow(max(mat3x3f(.842479, .042328, .042376, .078434, .878469, .078434, .079224, .079166, .879143) * min(c, vec3f(.97)), vec3f(.0015)), vec3f(1. / 1.3)) / vec3f(1.02, 1., .985); let t = log(y / (1.02 - min(y, vec3f(.985)))); 
  let x = .6126246 + t * (.1235755 + t * (-.002234 + t * (-.0029146 + t * (.0003862 + t * (.0002149 + t * (-.0000203 - t * .0000066)))))); return max(mat3x3f(1.196879, -.052897, -.052972, -.098021, 1.151903, -.098043, -.09903, -.098961, 1.151074) * exp2(x * 16.5 - 12.47393), vec3f(0.)) * (1. + 2.5 * max(c - 1., vec3f(0.)));
}
fn hex(c: u32) -> vec3f { return vec3f(f32((c >> 16u) & 255u), f32((c >> 8u) & 255u), f32(c & 255u)) / 255.; }
fn ruP(p: vec3f) -> vec4f { return textureSampleLevel(tRui, sRep, p, 0.); }
fn brocha(p: vec3f) -> f32 { let w = (ruP(p / 3.1).xyz - .5) * 1.4; let n = ruP((p + w) / vec3f(4.6, 7., 3.2)).b * .6 + ruP((p + w * .6) / 1.7).b * .4; let q = sat((n - .30) / .40) * 4.; return (floor(q) + smoothstep(.30, .70, fract(q))) / 4.; }      // pinceladas: escalones con borde blando
const LUZ = vec3f(1.06, 1.03, .97); const SOMBRA = vec3f(.50, .54, .66);
fn azP(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
fn lisoP(p: vec2f) -> f32 { let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f); return mix(mix(azP(i), azP(i + vec2f(1., 0.)), u.x), mix(azP(i + vec2f(0., 1.)), azP(i + 1.), u.x), u.y); }
const CRI = array<vec2f, 7>(${CRISTALES.map((a) => `vec2f(${(Math.sin(a) * (PLANTA.muro - 0.4)).toFixed(3)}, ${(Math.cos(a) * (PLANTA.muro - 0.4)).toFixed(3)})`).join(', ')});
// lo que alumbran el portal y los cristales
fn brasas(p: vec3f, N: vec3f) -> vec3f {
  let e = vec3f(0., 3.4, ${(PLANTA.portal.z + 1.4).toFixed(1)}) - p; let m = length(e * vec3f(1., 1., .72)); var c = vec3f(1., .13, .13) * (1.9 + .15 * sin(M.t.x * 2.3)) * (.35 + .65 * sat(dot(N, normalize(e)))) / (1. + .055 * m * m) * smoothstep(15., 7., m);
  for (var i = 0; i < 7; i++) { let d = p.xz - CRI[i]; let l2 = dot(d, d); if (l2 < 30. && p.y < 6.) { c += vec3f(.10, .42, .70) * .40 / (1. + .28 * l2) * smoothstep(30., 12., l2) * smoothstep(3., .5, p.y); } } return c;
}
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
  let br = brocha(v.p); let ver = 1. - abs(N0.y); var c = vec3f(0.); var filo = 0.; var hueco = 0.; let mancha = lisoP(v.p.xz * .45 + v.p.y * .6) * .6 + lisoP(v.p.xz * 1.3 + v.p.y * 1.7 + 9.) * .4;
  if (mat == 0) {      // sillares grandes y oscuros, de un gris verdoso, casi sin junta
    let fi = floor(v.uv.y / 1.45); let x = v.uv.x / 2.7 + fract(sin(fi * 91.7) * 437.5); let m = vec2f(fract(x) * 2.7, fract(v.uv.y / 1.45) * 1.45); let id = azP(vec2f(floor(x), fi + floor(v.m.y * 40.))); let e = min(min(m.x, 2.7 - m.x), min(m.y, 1.45 - m.y));
    c = mix(hex(0x4A4F4Du), hex(0x6A706Bu), id * .5 + br * .5) * mix(.84, 1.08, mancha); let ju = 1. - smoothstep(.02, .07 + px, e); hueco = ju * .62 * ver; filo = ver * smoothstep(.22, .07, e) * (1. - ju) * step(m.y, .5) * .28;
    c *= mix(1., mix(.50, 1.05, smoothstep(-.5, 8., v.p.y)), ver); c = mix(c, hex(0x8C918Bu), smoothstep(.6, .95, N0.y) * .75);
  } else if (mat <= 1 || mat == 17) {      // piedra clara: cornisas, brocal y estatuas
    c = mix(hex(0x5F6765u), hex(0x969C97u), br * .5 + v.m.y * .3 + mancha * .2); if (mat == 17) { c = mix(hex(0x6A7475u), hex(0xA9B2B0u), br * .45 + mancha * .55); }
    c = mix(c, c * 1.16 + .03, smoothstep(.45, .95, N0.y)); c = mix(c, c * vec3f(.62, .67, .74), smoothstep(.1, -.7, N0.y));
    if (v.c.z > 0.) { let d = min(min(v.c.x, v.c.y), min(v.c.z - v.c.x, v.c.w - v.c.y)) + (br - .5) * .07; filo = smoothstep(.14, .03, d) * .8; }
    let gr = lisoP(vec2f(dot(v.p.xz, vec2f(.8, .6)) * 1.1, v.p.y * .7) + 3.); hueco = smoothstep(.022, .0, abs(gr - .5)) * .35 * step(.45, mancha);
    let ho = smoothstep(.70, .80, lisoP(v.p.xz * .7 + 21.)) * smoothstep(.62, .68, lisoP(v.p.xz * 8.5)) * smoothstep(.7, .9, N0.y) * step(2., v.p.y); c = mix(c, hex(0x8E3B22u), ho);
    c *= mix(1., mix(.66, 1.04, smoothstep(-.4, 2.6, v.p.y)), ver);
  } else if (mat == 2) { c = hex(0x23282Du); }
  else if (mat == 18) {      // arbustos de otoño, a pegotes de hoja
    let h = ruP(v.p / 3.7).b * .45 + ruP(v.p / 1.3).b * .55; c = mix(hex(0x8E2F14u), hex(0xD9561Cu), smoothstep(.32, .56, h + N0.y * .16)); c = mix(c, hex(0xF58A35u), smoothstep(.56, .70, h + N0.y * .12)); c *= mix(.62, 1.05, v.ao); N0 = normalize(vec3f(N0.x * .5, .8, N0.z * .5)); }
  else if (mat == 19) {      // el empedrado de fuera y las gradas
    let q = select(v.uv, v.p.xz, N0.y > .6); let w2 = q + (vec2f(lisoP(q * .7), lisoP(q * .7 + 9.)) - .5) * .3; let fi = floor(w2.y / 1.25); let x = w2.x / 1.9 + fi * .5; let id = azP(vec2f(floor(x), fi)); let m = vec2f(fract(x) * 1.9, fract(w2.y / 1.25) * 1.25); let e = min(min(m.x, 1.9 - m.x), min(m.y, 1.25 - m.y));
    c = mix(hex(0x6B655Fu), hex(0x928B80u), id * .55 + br * .45); let ju = 1. - smoothstep(.02, .07 + px, e); hueco = ju * .6 * step(px, .12); c *= mix(1., .62, ver); if (v.c.z > 0.) { filo = smoothstep(.12, .03, min(v.c.y, v.c.w - v.c.y)) * .4; } }
  else if (mat == 3) { let k = v.uv; let w = borde * 1.2; c = mix(hex(0x8E1420u), hex(0xC6262Cu), br * .45 + .55 * smoothstep(-.7, .7, sin(k.x * 11. + M.t.x * 1.3 - k.y * 5.))) * mix(1.08, .78, k.y); let pico = .90 + .10 * (1. - 2. * abs(k.x - .5)); let hilo = min(min(k.x, 1. - k.x) * 1.16, (pico - k.y) * 5.); let oro = smoothstep(.035, .02, abs(hilo - .13)); let q = abs(k.x - .5) * 1.16; let dib = smoothstep(.03, .015, abs(q + abs(k.y - .72) * 2.4 - .22)); c = mix(c, hex(0xD9823Au), max(oro, dib) * .8); if (k.y > pico) { discard; } }
  else if (mat == 5) { c = mix(hex(0xA8702Au), hex(0xE6B04Eu), br); filo = smoothstep(.12, .04, min(v.c.y, v.c.w - v.c.y)); }
  else if (mat == 6) { let k = sat(dot(N0, normalize(vec3f(-.4, .8, .5))) * .5 + .5); let bo = pow(1. - sat(dot(N0, V0)), 2.); let o = mix(hex(0x2C9BF0u), hex(0xA9F2FFu), smoothstep(.3, .85, k)) + .22 * smoothstep(.8, .95, k) + bo * vec3f(.1, .3, .4) + .06 * sin(M.t.x * 2. + v.m.y * 20.); return Sale(vec4f(pantalla(o * 1.2), 1.), vec4f(vel(v.p, v.q), 0., 1.)); }
  else if (mat == 7) { return Sale(vec4f(pantalla(mix(vec3f(.18, .66, .93), vec3f(.28, .95, .93), exp(-v.uv.y * .30))), 1.), vec4f(vel(v.p, v.q), 0., 1.)); }
  else if (mat == 20) { let o = mix(hex(0xFF1F4Bu), hex(0xFF7A6Au), .5 + .3 * sin(M.t.x * 2.1 + v.p.y)); return Sale(vec4f(pantalla(o * 1.22), 1.), vec4f(vel(v.p, v.q), 0., 1.)); }
  else if (mat == 8) {      // la puerta: rojo encendido, una estrella naranja arriba y sombras de escombro
    let k = v.uv / vec2f(3.2, 8.6); let n = lisoP(vec2f(v.uv.x * .7 + sin(v.uv.y * .6 + M.t.x * .7) * .3, v.uv.y * .45 - M.t.x * .5)) * .6 + lisoP(vec2f(v.uv.x * 1.9, v.uv.y * 1.1 - M.t.x * 1.1)) * .4; let e = vec2f(v.uv.x, v.uv.y - 5.4); let s = exp(-dot(e, e) * .55) + .35 * exp(-abs(e.x) * 3.2 - abs(e.y) * .55) + .3 * exp(-abs(e.y) * 3.2 - abs(e.x) * .7);
    let blo = azP(floor(vec2f(v.uv.x * .62 + 7.3, v.uv.y * .8))); let bor = smoothstep(.45, 1., max(abs(k.x), k.y * .86)); var o = mix(hex(0xA30F22u), hex(0xF23A33u), smoothstep(.25, .75, n)); o = mix(o, o * vec3f(.52, .42, .50), step(.55, blo) * smoothstep(.72, .5, k.y) * .45 * smoothstep(.2, .6, n)); o = mix(o, vec3f(1.12, .34, .34), bor * .85); o = mix(o, hex(0xFF8A3Au), sat(s * 1.1)); o = mix(o, vec3f(1.3, 1.12, .66), smoothstep(.5, 1.0, s)); return Sale(vec4f(pantalla(o * 1.08), 1.), vec4f(vel(v.p, v.q), 0., 1.)); }
  else if (mat == 9) {      // carne: capas tostadas que giran con el asador
    let a = v.uv.x + M.t.x * .9; let k = sin(v.uv.y * 62. + sin(a * 3.) * 1.6 + sin(a * 7.) * .8) * .5 + .5; c = mix(hex(0x7A2E1Au), hex(0xD9793Bu), smoothstep(.25, .75, k * .7 + br * .3)); c = mix(c, hex(0xF2B56Au), smoothstep(.8, .95, k) * smoothstep(.4, .7, br)); }
  else if (mat == 10) { let e = select(v.p.z, v.p.x, abs(N0.x) < .5); c = mix(hex(0xF3E6CCu), hex(0xD5333Bu), smoothstep(-.12, .12, sin(e * 6.2831853 / .78))) * mix(.88, 1.06, br); }
  else if (mat == 11) { let e = abs(fract(v.p.y * 3.4) - .5); let o = mix(hex(0xFF7A2Au) * 1.1, hex(0xFFE08Au) * 1.15, smoothstep(.2, .1, e)); return Sale(vec4f(pantalla(o), 1.), vec4f(vel(v.p, v.q), 0., 1.)); }
  else if (mat == 12) { c = mix(hex(0x9A1420u), hex(0xCB2A2Eu), br); filo = smoothstep(.10, .04, abs(min(min(v.c.x, v.c.z - v.c.x), 9.) - .16)) * step(.5, v.c.z) * .5; }
  else if (mat == 13) { let o = hex(0xFFE9A8u) * mix(.62, 1.12, smoothstep(.1, .8, N0.z + N0.y * .5)); return Sale(vec4f(pantalla(o), 1.), vec4f(vel(v.p, v.q), 0., 1.)); }
  else if (mat == 14) { c = mix(hex(0x5E9A3Au), hex(0xA9D45Eu), br); } else if (mat == 15) { c = mix(hex(0xC22F2Bu), hex(0xF0644Au), br); } else if (mat == 16) { c = mix(hex(0xC9A7C9u), hex(0xF6E6EEu), br); }
  else { c = hex(0x5A4A5Eu); }
  let nl = dot(N0, S); var so = 0.; if (nl > -.05) { so = solPared(v.p, N0, .0012, g) * solDragon(v.p + N0 * .1, .002, g, .001); }
  let lit = smoothstep(-.02, .10, nl) * so; var o = c * mix(SOMBRA, LUZ, lit) * mix(.72, 1., smoothstep(.2, .95, v.ao)); o = mix(o, o * vec3f(.40, .42, .46), hueco); o += filo * mix(vec3f(.08, .10, .13), vec3f(.20, .20, .17), lit); o += c * (lumbreP(v.p) + brasas(v.p, N0));
  let z = dot(v.p - M.cam.xyz, M.f.xyz); o = mix(o, o * vec3f(.50, .49, .56), smoothstep(${(PLANTA.muro + 6).toFixed(1)}, ${(PLANTA.muro + 26).toFixed(1)}, length(v.p.xz))); return Sale(vec4f(pantalla(o), 1.), vec4f(vel(v.p, v.q), 0., 1.));
}`;

export const SUELO_P = AMBIENTE + PARTIDA + corta(SUELO, 'const RC', '@group(1)') + /* wgsl */`
@group(1) @binding(0) var tC: texture_2d<f32>; @group(1) @binding(2) var<uniform> Ci: array<vec4f, 25>;      // al final, cuánto brilla cada cuña
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f };
@vertex fn vs(@location(0) p: vec3f) -> V { return V(M.vp * vec4f(p, 1.), p); }
// losas talladas a trozos: distancia al borde, azar y hacia dónde queda el borde
fn losa(P: vec2f) -> vec4f {
  let b = floor(P); let f = P - b; var m = 9.; var r = vec2f(0.); var g = vec2f(0.); for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let o = vec2f(f32(x), f32(y)); let q = o + .5 + (vec2f(azP(b + o), azP(b + o + 37.)) - .5) * .82 - f; let d = dot(q, q); if (d < m) { m = d; r = q; g = o; } } }
  var e = 9.; var n = vec2f(0.); for (var y = -2; y <= 2; y++) { for (var x = -2; x <= 2; x++) { let o = g + vec2f(f32(x), f32(y)); let q = o + .5 + (vec2f(azP(b + o), azP(b + o + 37.)) - .5) * .82 - f; let v = q - r; let l = dot(v, v); if (l > .0001) { let u = v / sqrt(l); let d = dot(.5 * (q + r), u); if (d < e) { e = d; n = u; } } } } return vec4f(e, azP(b + g + 5.), n);
}
// losas reventadas: hoyo de tierra con el borde a trozos, grietas en estrella y un canto claro por el lado del sol
fn revienta(P: vec2f, cr: vec4f, w: f32, br: f32, c0: vec3f) -> vec3f {
  let e = P - cr.xy; let l = length(e); let R = cr.w; if (cr.z <= 0. || l > R * 2.6) { return c0; } let a = atan2(e.y, e.x); let u = vec2f(cos(a), sin(a)); let N = 11.; let s = a / 6.2831853 * N + (lisoP(u * 2.3 + l * .5 + 5.) - .5) * 1.1; let q = abs(fract(s) - .5); let id = floor(s) - N * floor(floor(s) / N); let largo = R * (1.5 + .9 * azP(vec2f(id, R)));
  let ph = R * (.62 + .22 * azP(vec2f(floor(s + .5) - N * floor(floor(s + .5) / N), 9.)) + .12 * lisoP(e * 3.)) * cr.z; let ge = (.5 - q) * 6.2831853 / N * l; let an = .10 * R * .5 * sat(1. - l / (largo * cr.z)); var c = c0 * mix(1., .80, smoothstep(R * 1.7, R * .7, l));
  let g = smoothstep(an + w, an - w, .5 * 6.2831853 / N * l - q * 6.2831853 / N * l) * step(ph * .9, l) * step(.002, an); c = mix(c, hex(0x3A2238u), g); let d = l - ph; let sol = dot(u, normalize(M.sol.xz));
  let hoyo = mix(hex(0x5B3A3Eu), hex(0x9A6B4Fu), smoothstep(.35, .7, lisoP(e * 1.7) * .6 + br * .4)) * mix(.62, 1.05, smoothstep(-.1, -R * .5, d) * .6 + .4 * smoothstep(-.4, .8, -sol)); c = mix(c, hoyo, smoothstep(w, -w, d)); c += vec3f(.22, .19, .13) * smoothstep(.16, .05, abs(d - .07)) * sat(.35 + sol) * step(0., d); return c * (1. - .55 * smoothstep(.10, .0, abs(d + .06)));
}
fn banda(d: f32, w: f32) -> f32 { return smoothstep(w, -w, d); }
const R0 = ${PLANTA.centro.toFixed(2)}; const R1 = ${PLANTA.borde.toFixed(2)}; const RM = ${PLANTA.muro.toFixed(2)};
const TINTE = array<u32, 8>(0x7DB489u, 0x8C74A8u, 0x5FA9A6u, 0xA890BCu, 0x9C9768u, 0x8FA9C2u, 0xB89D9Bu, 0xBBAB86u);      // apagados, como teñidos en la piedra
fn junta(e: f32, w: f32) -> f32 { return 1. - smoothstep(.015, .05 + w, e); }
@fragment fn fs(v: V) -> Sale {
  let P = v.p.xz; let g = grano(v.s.xy); let gx = dpdx(v.p); let gy = dpdy(v.p); var Ng = normalize(cross(gx, gy)); if (dot(Ng, M.cam.xyz - v.p) < 0.) { Ng = -Ng; } let px = (length(gx.xz) + length(gy.xz)) * .5; let w = clamp(px, .012, .2); let br = brocha(vec3f(P.x, 0., P.y)); let S = normalize(M.sol.xz); let plano = smoothstep(.6, .9, Ng.y);
  let r = length(P); let an = atan2(P.x, P.y); let mancha = lisoP(P * .22 + 5.) * .55 + lisoP(P * .7) * .3 + lisoP(P * 2.3) * .15; let Q = P + (vec2f(lisoP(P * 1.3), lisoP(P * 1.3 + 17.)) - .5) * .10;
  // en qué cuña cae y a qué distancia de sus líneas. L: a lo ancho y a lo largo
  let k = floor(an / .6981317); let ac = (k + .5) * .6981317; let da = an - ac; let u = vec2f(sin(ac), cos(ac)); let t = vec2f(u.y, -u.x); let L = vec2f(dot(P, t), dot(P, u)); let dl = r * sin(.3490659 - abs(da)); let hayd = step(-.5, 3.5 - abs(k + .5)); let id = array<i32, 9>(7, 1, 0, 4, 5, 6, 7, 3, 2)[u32(clamp(k + 5., 0., 8.))];
  let viva = Ci[23 + id / 4][id % 4]; let pasa = select(5.4 - (P.y + 9.9) * .53, 4.75 + (P.y + 18.6) * .098, P.y < -10.2); let camino = max(abs(P.x) - pasa, P.y + R1 - .5); let dentro = r - R1 - .5;
  // losas de la cuña: placas grandes y angulosas alrededor del relieve, con surcos concéntricos
  let E = L - vec2f(0., 11.1); let ae = abs(E); let hx = max(ae.x * .866 + ae.y * .5, ae.y * .96); let lado = atan2(E.x, E.y) / 1.0471976; let gajo = floor(lado + .5); let raya6 = abs(fract(lado + .5) - .5); let aro = floor((hx - 2.7) / 1.25); let ida = azP(vec2f(gajo + aro * 7., f32(id) + aro)); let ea = abs(fract((hx - 2.7) / 1.25 + .5) - .5) * 1.25; let er = (.5 - raya6) * 1.0471976 * length(E);
  var c = mix(hex(0x4C5862u), hex(0x6E7C85u), ida * .45 + br * .25 + mancha * .30); var ju = junta(ea, w) * step(.28, azP(vec2f(gajo, aro + 40. + f32(id)))) + junta(er, w) * step(.45, azP(vec2f(gajo + 3., aro + f32(id) * 5.))) * step(2.7, hx); var filo = smoothstep(.16, .05, ea) * .5;
  // cenefa rehundida de cada placa
  let ce = abs(ea - .38); let ce2 = max(ce, .38 - er); ju = max(ju, .55 * junta(ce2, w) * step(.52, ida) * step(2.7, hx));
  // losas pálidas junto a las líneas y en un quiebro hacia fuera; detrás, tierra y musgo de otoño
  let ch = L.y - 15.4 - abs(L.x) * .30 ; let lo = losa(Q * vec2f(.72)); let dlo = lo.x / .72; let pal = mix(hex(0x6A7F8Au), hex(0x97AFB6u), lo.y * .55 + br * .45); let lad = dot(lo.zw, S); let hayPal = max(banda(abs(ch) - .85, w), max(banda(dl - 1.55, w), banda(L.y - 7.7, w))) * step(0., dentro);
  c = mix(c, pal * (1. + .12 * smoothstep(.2, .06, dlo) * lad), hayPal); ju = mix(ju, junta(dlo, w), hayPal); filo = mix(filo, smoothstep(.18, .06, dlo) * smoothstep(.0, .8, lad), hayPal);
  let n1 = lisoP(P * .55 + 4.) * .5 + lisoP(P * 1.6) * .3 + lisoP(P * 5.) * .2; let tierra = smoothstep(-.03, .06 + w, ch - .85 + (n1 - .5) * 1.5) * step(0., dentro) * hayd; let bar = mix(hex(0x4C443Fu), hex(0x74685Cu), smoothstep(.3, .7, n1 * .6 + br * .4)); let mu = smoothstep(.46, .62, n1 + .30 * exp(-max(ch - .9, 0.) * .8) + .26 * exp(-max(dl - 1., 0.) * .7) + .16 * smoothstep(RM - 4., RM - 1.4, r) - .17); let hoja = lisoP(P * vec2f(9., 7.)) * .6 + lisoP(P * 17.) * .4; let musgo = mix(hex(0x70491Au), hex(0xA87628u), smoothstep(.25, .8, hoja * .7 + br * .3));
  let suelta = smoothstep(.70, .74, lisoP(P * .9 + 31.)) * smoothstep(12., 15., r); var ti = mix(bar, musgo, mu); ti = mix(ti, pal, suelta * (1. - mu)); c = mix(c, c * vec3f(.42, .47, .54), min(ju, 1.) * .66); c += filo * vec3f(.09, .11, .12); c = mix(c, ti, tierra);
  let mota = smoothstep(.66, .70, lisoP(P * 1.1 + 60.) * .7 + hoja * .3) * smoothstep(2.6, .9, dl) * step(.2, dentro) * hayd; c = mix(c, musgo, mota * .9);
  // el relieve: marco pálido que sigue la silueta, y dentro la cabeza tallada, teñida
  let ti2 = sin(ac) * .42; let der = vec2f(cos(ti2), sin(ti2)); let W = P - u * 11.1; let pu = vec2f(dot(W, der), dot(W, vec2f(der.y, -der.x))) / 7.3 + .5; let cel = vec2f(f32(id % 4), f32(id / 4)); let nv = max(log2(px * 512. / 7.3), 0.); let qu = clamp(vec2f(pu.x, 1. - pu.y), vec2f(.01), vec2f(.99)); let q = textureSampleLevel(tC, sRep, (cel + qu) / vec2f(4., 2.), nv); let q2 = textureSampleLevel(tC, sRep, (cel + clamp(qu + vec2f(-.010, -.012), vec2f(.01), vec2f(.99))) / vec2f(4., 2.), nv); let hay = step(abs(pu.x - .5), .49) * step(abs(pu.y - .5), .49) * hayd;
  let tin = hex(TINTE[id]) * mix(.92, 1.08, viva); let marco = smoothstep(.18, .30, q.b) * hay; let campo = smoothstep(.68, .82, q.b) * hay; c = mix(c, c * .55, smoothstep(.02, .18, q.b) * hay); let ma = losa(P * .95); c = mix(c, mix(hex(0x89A3AEu), hex(0xBAD0D4u), ma.y * .5 + br * .5) * (1. - .38 * junta(ma.x / .95, w)) + (q.b - q2.b) * .45, marco); var ta = mix(tin * .64, tin * .76, br); let cab = smoothstep(.03, .10, max(q.g, q.r)); ta = mix(ta, tin * (.62 + .48 * q.g) * mix(.92, 1.06, br), cab); ta = mix(ta, tin * vec3f(.38, .41, .46), smoothstep(.35, .9, q.r) * .85); ta += (q.g - q2.g) * .22; c = mix(c, ta * mix(.90, 1.06, mancha), campo);
  // línea de luz entre equipos: hilo azul, canal hondo y bordillo oscuro de canto claro. Donde empieza, una gema
  var luz = vec3f(0.); var al = 0.; let ini = step(1.9, dentro); let fue = step(.0, camino) * ini; let sg = sign(da) * dot(t, S); let can = banda(dl - .74, w) * fue; let me = abs(fract(r / 2.4) - .5) * 2.4; var bo = mix(hex(0x34435Eu), hex(0x566A86u), br * .5 + .5 * smoothstep(-.5, .5, sg * (dl - .48) * 7.)); bo = mix(bo, hex(0x9DB2CBu), banda(abs(dl - .67) - .06, w)); bo = mix(bo, hex(0x15264Au), banda(dl - .30, w)); bo = mix(bo, bo * .5, banda(1.2 - me - .03, w) * step(.3, dl)); c = mix(c, c * .6, smoothstep(1.15, .74, dl) * fue); c = mix(c, bo, can);
  let ener = mix(.86, 1., viva); let hilo = banda(dl - .17, w) * fue * step(.9, dentro - 1.5); al = max(al, hilo * ener); luz += vec3f(.0, .36, .38) * ener * exp(-max(dl - .15, 0.) * 2.6) * .30 * fue;
  let ry = r * cos(.3490659 - abs(da)) - 7.55; let ge = dl / .34 + abs(ry) / .62 - 1.; let pun = max(dl - .30 - .55 * sat((ry + .75) / 1.5) , abs(ry) - .95); let cab2 = step(.0, camino) * step(0., dentro); c = mix(c, mix(hex(0xA7BAC8u), hex(0xCFDDE2u), br), banda(pun - .16, w) * cab2); c = mix(c, hex(0x24375Cu), banda(pun, w) * cab2); al = max(al, banda(ge * .28, w) * cab2); luz += vec3f(.10, .5, .9) * .35 * exp(-max(ge, 0.) * 1.6) * cab2;
  // el centro: peldaños de abanico con el canto claro, rellano y foso
  if (r < R1 + .02) {
    if (v.p.y < -${(PLANTA.hondo + 0.1).toFixed(2)}) { let l2 = losa(P * .8); c = mix(hex(0x1B1F26u), hex(0x343A42u), l2.y * .6 + br * .4) * mix(.55, 1., plano); }
    else { let gr = abs(atan2(P.x, -P.y)); let n = (gr - ${PLANTA.escalera[0].toFixed(4)}) / ${((PLANTA.escalera[1] - PLANTA.escalera[0]) / PLANTA.peldanos).toFixed(5)}; let f = fract(n) * ${((PLANTA.escalera[1] - PLANTA.escalera[0]) / PLANTA.peldanos).toFixed(5)} * r; let esc = step(0., n) * step(n, ${PLANTA.peldanos.toFixed(1)}); let l2 = losa(Q * .9); c = mix(hex(0x827B70u), hex(0xB0A797u), mancha * .6 + br * .4); c = mix(c, c * .55, junta(l2.x / .9, w) * (1. - esc)); c = mix(c, c * mix(.40, 1.05, smoothstep(.0, .34, f)), esc); c += esc * vec3f(.12, .12, .10) * smoothstep(.62, .78, f); c = mix(c, musgo, smoothstep(.60, .64, n1) * .55); c *= mix(.55, 1., plano) * mix(.74, 1., smoothstep(0., .5, R1 - r)); }
  } else if (dentro < 1.4 && camino > 0.) { let a3 = an / 6.2831853 * 36.; let j3 = (.5 - abs(fract(a3) - .5)) * 6.2831853 / 36. * r; let q3 = mix(hex(0x66727Au), hex(0x8B989Du), azP(vec2f(floor(a3), 2.)) * .5 + br * .5); let en = banda(dentro - .75, w); c = mix(c, q3 * (1. - .5 * junta(min(j3, abs(dentro - .72)), w)), en); c *= mix(.62, 1., smoothstep(0., .55, dentro)); }
  // la pasarela del portal: losas claras en punta, la alfombra y su gema
  if (camino < 0. && r > R1) { let z = -P.y; let f = floor((z + abs(P.x) * .55) / 2.3); let m = min(abs(fract((z + abs(P.x) * .55) / 2.3) - .5) * -2.3 + 1.15, abs(abs(P.x) - 1.9)); c = mix(hex(0x767C7Eu), hex(0xAEB2AEu), azP(vec2f(f, step(1.9, abs(P.x)) * sign(P.x))) * .5 + br * .3 + mancha * .2); c = mix(c, c * .5, junta(m, w)); c *= mix(.7, 1., smoothstep(0., .9, -camino)); let gm = abs(P.x) / .62 + abs(P.y + 8.2) / 1.25 - 1.; c = mix(c, hex(0xD9C9BEu), banda(gm * .5 - .10, w)); c = mix(c, hex(0x5B2A2Au), banda(gm * .5, w)); let g2 = abs(P.x) / .40 + abs(P.y + 8.2) / .92 - 1.; luz += vec3f(1., .42, .22) * (.75 * banda(g2 * .4, w) + .25 * exp(-max(g2, 0.) * 1.5)); if (P.y > -6.9) { c = mix(c, mix(hex(0x9A1420u), hex(0xCB2A2Eu), br), banda(abs(P.x) - .95, w)); } }
  // marcas de cada uno
  for (var i = 0; i < 8; i++) { let q2 = P - Ci[i].xy; let l = length(q2); if (l > 4.) { continue; } let d = trazo(q2 / 1.15) * 1.15; let m = banda(d - .012, w); let f = Ci[i].z; let falta = Ci[i].w; let co = mix(vec3f(1., .80, .30), vec3f(.45, .95, 1.), falta); let deg = max(abs(l - RC * 1.15) - .04, 0.); luz += co * f * .5 * (.42 * exp(-deg * 5.) + .14 * smoothstep(RC * 1.15, 0., l) + m * .5); al = max(al, m * step(.02, f) * .75); }
  c = revienta(P, Ci[8], w, br, c); c = revienta(P, Ci[21], w, br, c); c = revienta(P, Ci[22], w, br, c);
  var pisa = 0.; for (var i = 9; i < 21; i++) { let q3 = Ci[i]; if (q3.w > 0.) { pisa = max(pisa, q3.w * smoothstep(1.75, .7, length(P - q3.xy) / q3.z)); } }
  let so = solMontana(v.p + vec3f(0., .12, 0.), .0012, g) * solDragon(v.p + vec3f(0., .01, 0.), .0009, g, .0006); let lit = smoothstep(.15, .85, so) * mix(smoothstep(.0, .2, dot(Ng, M.sol.xyz)), 1., plano); let pie = mix(.50, 1., smoothstep(RM * .94 + .6, RM * .94 - 2.2, r));
  var o = c * mix(SOMBRA, LUZ, lit) * (1. - .55 * pisa) * pie; o = mix(o, select(vec3f(1., .87, .45), vec3f(.28, .95, .93), luz.b > luz.r), al * .9) + luz * .5 + c * (lumbreP(v.p) + brasas(v.p, vec3f(0., 1., 0.)));
  return Sale(vec4f(pantalla(o), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;

// Contorno de tinta: donde detrás hay un salto de profundidad. Se pinta por dentro de lo que está delante.
export const TINTA = PINTA + /* wgsl */`
struct V { @builtin(position) s: vec4f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { return V(vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1., 0., 1.)); }
@fragment fn fs(v: V) -> Sale {
  let R = max(M.tam.y / 1080. * 1.7, 1.); let z = zEscena(v.s.xy); if (z > 130.) { discard; } var s = 0.; let ma = M.tam.xy - 1.;
  for (var i = 0; i < 4; i++) { let a = f32(i) * .7853982; let d = vec2f(cos(a), sin(a)) * R; let p = zEscena(clamp(v.s.xy + d, vec2f(0.), ma)); let q = zEscena(clamp(v.s.xy - d, vec2f(0.), ma)); s = max(s, min(p, 160.) + min(q, 160.) - 2. * z); }
  let a = smoothstep(.16, .5, s / (1. + max(z - 25., 0.) * .06)) * .30 * smoothstep(130., 60., z); if (a < .01) { discard; } let p = M.cam.xyz + rayo(v.s.xy) * z; return Sale(vec4f(pantalla(hex(0x14181Eu)) * a, a), vec4f(vel(p, p), 0., 0.));
}`;

// El humo rojo del portal: bocanadas blandas que salen por la puerta y se arrastran por la pasarela
export const HUMO_P = PINTA + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) u: vec2f, @location(2) @interpolate(flat) i: f32 };
const HU = array<vec3f, ${HUMOS.length}>(${HUMOS.map((h) => `vec3f(${h.map((x) => x.toFixed(2)).join(', ')})`).join(', ')});
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V { let e = array<vec2f, 6>(vec2f(-1., -1.), vec2f(1., -1.), vec2f(1., 1.), vec2f(-1., -1.), vec2f(1., 1.), vec2f(-1., 1.))[i]; let b = HU[n]; let p = vec3f(b.x, b.z * .42, b.y) + (M.r.xyz * e.x * 1.45 + M.u.xyz * e.y) * b.z; return V(M.vp * vec4f(p, 1.), p, e, f32(n)); }
@fragment fn fs(v: V) -> Sale {
  let z = dot(v.p - M.cam.xyz, M.f.xyz); let to = smoothstep(-1.6, .6, zEscena(v.s.xy) - z); let t = M.t.x * .35; let q = v.u * 1.7 + vec2f(v.i * 7.3, v.i * 3.1); let o = vec2f(lisoP(q + vec2f(t, -t * 1.4)), lisoP(q + vec2f(-t, t) + 9.)) - .5; let n = lisoP(q * 1.3 + o * 1.6 + vec2f(0., -t * 2.)) * .6 + lisoP(q * 3.1 + o * 2.4 + vec2f(0., -t * 3.)) * .4;
  let a = smoothstep(.12, .62, n * 1.15 + .28 - length(v.u) * .78) * to * .62; if (a < .004) { discard; } let co = mix(hex(0xB3101Cu), hex(0xFF4A3Au), smoothstep(.35, .72, n + v.u.y * .18)); return Sale(vec4f(pantalla(co * 1.05) * a, a), vec4f(vel(v.p, v.p), 0., a * .4));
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
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V { let k = n / 44u; let j = n % 44u; let b = (i / 6u) * 6u; let A = sitio(k, j, punta(b), M.t.x); let B = sitio(k, j, punta(b + 1u), M.t.x); let C = sitio(k, j, punta(b + 2u), M.t.x); let O = sitio(k, j, vec3f(0.), M.t.x); var N = normalize(cross(B - A, C - A)); if (dot(N, A - O) < 0.) { N = -N; } var v: V; v.p = sitio(k, j, punta(i), M.t.x); v.q = sitio(k, j, punta(i), M.t.x - M.t.z); v.n = N; v.a = azP(vec2f(f32(n), 5.)); v.u = array<vec2f, 6>(vec2f(-1., -1.), vec2f(1., -1.), vec2f(1., 1.), vec2f(-1., -1.), vec2f(1., 1.), vec2f(-1., 1.))[i % 6u]; v.s = M.vp * vec4f(v.p, 1.); return v; }
@vertex fn vsSol(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> @builtin(position) vec4f { return M.draVP * vec4f(sitio(n / 44u, n % 44u, punta(i), M.t.x), 1.); }
@fragment fn fs(v: V) -> Sale {
  let nl = dot(v.n, M.sol.xyz); let g = grano(v.s.xy); var so = 0.; if (nl > 0.) { so = solMontana(v.p + v.n * .05, .0012, g) * solDragon(v.p + v.n * .05, .001, g, .0008); } let lit = smoothstep(-.02, .15, nl) * so; var c = mix(hex(0xA98A72u), hex(0xD8BE9Au), v.a); if (v.a > .82) { c = hex(0x44799Au); }
  let f = smoothstep(.72, .88, max(abs(v.u.x), abs(v.u.y))); var o = c * mix(SOMBRA, LUZ, lit) * mix(.85, 1.08, smoothstep(-.5, 1., v.n.y)); o += f * vec3f(.16, .14, .10) * (.3 + .7 * lit); o += c * (lumbreP(v.p) + brasas(v.p, v.n)); return Sale(vec4f(pantalla(o), 1.), vec4f(vel(v.p, v.q), 0., 1.));
}`;

// El público: muñecos gordos de dos piezas que botan cada uno a su aire
export const PUBLICO = AMBIENTE + PARTIDA + /* wgsl */`
@group(1) @binding(0) var<uniform> Pu: vec4f;      // cuánto botan
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) @interpolate(flat) a: vec2f, @location(4) h: f32 };
const PF = array<vec2f, 8>(vec2f(.0, .0), vec2f(.34, .02), vec2f(.40, .45), vec2f(.17, .92), vec2f(.12, .96), vec2f(.29, 1.16), vec2f(.25, 1.42), vec2f(.0, 1.54));
fn boto(a: f32, t: f32) -> f32 { return abs(sin(t * (3.2 + a * 2.2) + a * 40.)) * (.10 + .30 * fract(a * 7.3)) * Pu.x; }
fn deja(i: u32, e: vec4f, t: f32) -> vec3f { let s = i / 6u; let c = array<vec2u, 6>(vec2u(0u, 0u), vec2u(1u, 0u), vec2u(1u, 1u), vec2u(0u, 0u), vec2u(1u, 1u), vec2u(0u, 1u))[i % 6u]; let f = PF[s / 6u + c.y] * (1.15 + .3 * fract(e.w * 13.)); let a = f32(s % 6u + c.x) * 1.0471976; return e.xyz + vec3f(sin(a) * f.x, f.y + boto(e.w, t), cos(a) * f.x); }
@vertex fn vs(@builtin(vertex_index) i: u32, @location(0) e: vec4f) -> V { var v: V; v.p = deja(i, e, M.t.x); v.q = deja(i, e, M.t.x - M.t.z); let s = i / 6u; let r = s / 6u; let b = PF[r + 1u] - PF[r]; let d = v.p - e.xyz; let h = normalize(vec2f(d.x, d.z) + 1e-5); v.n = normalize(vec3f(h.x * b.y, -b.x, h.y * b.y)); v.a = vec2f(e.w, f32(r)); v.h = d.y; v.s = M.vp * vec4f(v.p, 1.); return v; }
@fragment fn fs(v: V) -> Sale {
  let k = fract(v.a.x * 17.); let ro = array<u32, 6>(0x7E2A2Cu, 0x3C4A55u, 0x6A5638u, 0x4A5540u, 0x574A5Eu, 0x9A9284u)[u32(k * 5.99)]; let pi = array<u32, 3>(0xF0C29Au, 0xC98C62u, 0x8A5A40u)[u32(fract(v.a.x * 31.) * 2.99)]; let pe = array<u32, 3>(0x2A2226u, 0x4E3424u, 0x8A6A3Au)[u32(fract(v.a.x * 53.) * 2.99)];
  var c = select(hex(ro), select(hex(pi), hex(pe), v.a.y > 5.5 || (v.a.y > 4.5 && v.n.y > -.05 && dot(v.n.xz, v.p.xz) > 0.)), v.a.y > 3.5); let nl = dot(normalize(v.n), M.sol.xyz); let g = grano(v.s.xy); let lit = smoothstep(-.02, .22, nl) * solMontana(v.p + v.n * .1, .0012, g); let o = c * mix(SOMBRA, LUZ, lit) * mix(.74, 1.04, smoothstep(0., .8, v.h)) * .92 + c * (lumbreP(v.p) * .4 + brasas(v.p, v.n)); return Sale(vec4f(pantalla(o), 1.), vec4f(vel(v.p, v.q), 0., 1.));
}`;

// El cielo: atardecer a brochazos con nubes gordas de borde claro
export const FONDO_P = PINTA + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), q); }
fn nube(p: vec2f) -> f32 { return lisoP(p) * .55 + lisoP(p * 2.1 + 7.) * .28 + lisoP(p * 4.3 + 3.) * .17; }
@fragment fn fs(v: V) -> Sale {
  let d = normalize(M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w); let p = M.cam.xyz + d * 3000.; let y = max(d.y, 0.); let sol = max(dot(normalize(vec3f(d.x, d.y * .6, d.z)), normalize(vec3f(M.sol.x, .1, M.sol.z))), 0.);
  var c = mix(hex(0xFFC98Au), hex(0xE58A8Fu), smoothstep(.0, .14, y)); c = mix(c, hex(0x7D6FB8u), smoothstep(.10, .34, y)); c = mix(c, hex(0x3E5FA6u), smoothstep(.3, .8, y)); c += vec3f(.28, .17, .04) * pow(sol, 6.) * smoothstep(.5, .0, y);
  let q = vec2f(atan2(d.x, d.z) * 3.2 + M.t.x * .006, y * 9.); let n = nube(q); let arriba = nube(q + vec2f(.10 * sign(M.sol.x), .22)); let m = smoothstep(.54, .57, n) * smoothstep(.75, .5, y); let luz = smoothstep(-.02, .10, n - arriba);
  c = mix(c, mix(hex(0xA877A8u), hex(0xFFE2B8u), luz), m * .92); return Sale(vec4f(pantalla(c), 1.), vec4f(vel(p, p), 0., 1.));
}`;
