// La arena como una partida: pintada a mano, con luz de dibujo, sombras moradas, cantos claros y contorno de tinta. Diseño propio.
// Aquí se pinta con los colores que salen en pantalla (0 a 1): pantalla() deshace el revelado, así que el color escrito es el que se ve.
//   PARTIDA    remata() para creaPersona y creaDragon: se añade a su `ambiente` y ellos la llaman con su color, su normal y su sombra
//   PIEDRA_P y SUELO_P sustituyen a PIEDRA y SUELO;  TINTA dibuja los contornos con la profundidad de la escena
import { BRASEROS, CRISTALES, PLANTA } from './sitios.js';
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
const BR = array<vec2f, 2>(${BRASEROS.map((b) => `vec2f(${b.map((x) => x.toFixed(2)).join(', ')})`).join(', ')});
const CRI = array<vec2f, 7>(${CRISTALES.map((a) => `vec2f(${(Math.sin(a) * (PLANTA.muro - 0.4)).toFixed(3)}, ${(Math.cos(a) * (PLANTA.muro - 0.4)).toFixed(3)})`).join(', ')});
// lo que alumbran los braseros, el portal y los cristales
fn brasas(p: vec3f, N: vec3f) -> vec3f {
  var c = vec3f(0.); for (var i = 0; i < 2; i++) { let b = BR[i]; let d = vec3f(b.x, 3., b.y) - p; let l = length(d); let t = .9 + .1 * sin(M.t.x * 9. + f32(i) * 2. + sin(M.t.x * 23.)); c += vec3f(1., .50, .16) * t * 1.1 * (.35 + .65 * sat(dot(N, d / l))) / (1. + .32 * l * l) * smoothstep(9., 5., l); }
  let e = vec3f(0., 3., ${(PLANTA.portal.z + 1).toFixed(1)}) - p; let m = length(e * vec3f(1., 1., .62)); c += vec3f(1., .16, .13) * (1.5 + .15 * sin(M.t.x * 2.3)) * (.35 + .65 * sat(dot(N, normalize(e)))) / (1. + .055 * m * m) * smoothstep(15., 8., m);
  for (var i = 0; i < 7; i++) { let d = p.xz - CRI[i]; let l2 = dot(d, d); if (l2 < 30.) { c += vec3f(.16, .62, .85) * .42 / (1. + .28 * l2) * smoothstep(30., 12., l2); } } return c;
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
  let br = brocha(v.p); let ver = 1. - abs(N0.y); var c = vec3f(0.); var filo = 0.; var hueco = 0.;
  if (mat <= 1) {
    c = mix(hex(0x94809Au), hex(0xCFC0B8u), br * .55 + v.m.y * .45); c = mix(c, hex(0xE6D8C4u), smoothstep(.5, .95, N0.y) * .55);
    // sillares gordos, cada uno de su color, con la junta oscura y el canto de arriba claro
    let q = v.uv + (vec2f(lisoP(v.uv * 1.6), lisoP(v.uv * 1.6 + 19.)) - .5) * .16; let fi = floor(q.y / .92); let m = vec2f(fract(q.x / 1.9 + fract(sin(fi * 91.7) * 437.5)) * 1.9, fract(q.y / .92) * .92); let id = fract(sin(dot(vec2f(floor(q.x / 1.9 + fract(sin(fi * 91.7) * 437.5)), fi), vec2f(12.9, 78.2))) * 43758.5);
    let e = min(min(m.x, 1.9 - m.x), min(m.y, .92 - m.y)); let ju = (1. - smoothstep(.025, .06 + px, e)) * ver * step(v.m.x, .5); hueco = ju; c = mix(c, c * mix(vec3f(.80, .74, .84), vec3f(1.12, 1.08, 1.), id), ver * .8 * step(v.m.x, .5)); filo = ver * step(v.m.x, .5) * smoothstep(.17, .06, e) * (1. - ju) * step(m.y, .3) * .55;
    if (v.c.z > 0.) { let d = min(min(v.c.x, v.c.y), min(v.c.z - v.c.x, v.c.w - v.c.y)) + (br - .5) * .05; filo = max(filo, smoothstep(.13, .05, d) * .7); }
    c *= mix(1., mix(.62, 1.06, smoothstep(-.2, 3.6, v.p.y)), ver); c = mix(c, hex(0xE3BD80u), smoothstep(.55, .95, N0.y) * smoothstep(.55, .75, br) * .5);
  } else if (mat == 2) { c = hex(0x2A1B33u); }
  else if (mat == 3) { let k = v.uv; let w = borde * 1.5; c = mix(hex(0xA31F35u), hex(0xE0453Fu), br * .5 + .5 * smoothstep(-.6, .6, sin(k.x * 21. + M.t.x * 1.7 - k.y * 6.))); let oro = max(smoothstep(.07, .04, abs(length((k - vec2f(.5, .42)) * vec2f(1.24, 4.6)) - .34)) + smoothstep(.2, .17, length((k - vec2f(.5, .42)) * vec2f(1.24, 4.6))), max(step(.88, k.x), max(step(k.x, .12), step(.93, k.y)))); c = mix(c, hex(0xFFCB52u), oro); if (k.y > .94 + abs(fract(k.x * 3.) - .5) * .06 + .015) { discard; } }
  else if (mat == 5) { c = mix(hex(0xA8702Au), hex(0xF3BE55u), br); filo = smoothstep(.12, .04, min(v.c.y, v.c.w - v.c.y)); }
  else if (mat == 6) { let k = sat(v.p.y * .0 + dot(N0, normalize(vec3f(-.4, .8, .5))) * .5 + .5); let o = mix(hex(0x1F86C9u), hex(0x9BF3FFu), smoothstep(.35, .8, k)) + .28 * smoothstep(.8, .95, k) + .10 * sin(M.t.x * 2. + v.m.y * 20.); return Sale(vec4f(pantalla(o * 1.12), 1.), vec4f(vel(v.p, v.q), 0., 1.)); }
  else if (mat == 7) { return Sale(vec4f(pantalla(hex(0x6FE9FFu) * 1.12), 1.), vec4f(vel(v.p, v.q), 0., 1.)); }
  else if (mat == 8) {      // velo del portal: remolinos rojos que suben, casi blanco en el centro
    let k = v.uv / vec2f(2.8, 8.); let e = lisoP(vec2f(v.uv.x * .8 + sin(v.uv.y * .9 + M.t.x) * .4, v.uv.y * .55 - M.t.x * .7)) * .6 + lisoP(vec2f(v.uv.x * 2.1, v.uv.y * 1.3 - M.t.x * 1.5)) * .4; let d = e * .9 + .55 - length(vec2f(k.x, (k.y - .45) * 1.5)) * .85; let o = mix(mix(mix(hex(0x6E0F2Fu), hex(0xD3203Au), smoothstep(.28, .34, d)), hex(0xFF5A3Au), smoothstep(.56, .62, d)), vec3f(1.1, .92, .62), smoothstep(.86, .93, d)); return Sale(vec4f(pantalla(o * 1.05), 1.), vec4f(vel(v.p, v.q), 0., 1.)); }
  else if (mat == 9) {      // carne: capas tostadas que giran con el asador
    let a = v.uv.x + M.t.x * .9; let k = sin(v.uv.y * 62. + sin(a * 3.) * 1.6 + sin(a * 7.) * .8) * .5 + .5; c = mix(hex(0x7A2E1Au), hex(0xD9793Bu), smoothstep(.25, .75, k * .7 + br * .3)); c = mix(c, hex(0xF2B56Au), smoothstep(.8, .95, k) * smoothstep(.4, .7, br)); }
  else if (mat == 10) { let e = select(v.p.z, v.p.x, abs(N0.x) < .5); c = mix(hex(0xF3E6CCu), hex(0xD5333Bu), smoothstep(-.12, .12, sin(e * 6.2831853 / .78))) * mix(.88, 1.06, br); }
  else if (mat == 11) { let e = abs(fract(v.p.y * 3.4) - .5); let o = mix(hex(0xFF7A2Au) * 1.1, hex(0xFFE08Au) * 1.15, smoothstep(.2, .1, e)); return Sale(vec4f(pantalla(o), 1.), vec4f(vel(v.p, v.q), 0., 1.)); }
  else if (mat == 12) { c = mix(hex(0x8E1F34u), hex(0xB62C3Cu), br); }
  else if (mat == 13) { let o = hex(0xFFE9A8u) * mix(.62, 1.12, smoothstep(.1, .8, N0.z + N0.y * .5)); return Sale(vec4f(pantalla(o), 1.), vec4f(vel(v.p, v.q), 0., 1.)); }
  else if (mat == 14) { c = mix(hex(0x5E9A3Au), hex(0xA9D45Eu), br); } else if (mat == 15) { c = mix(hex(0xC22F2Bu), hex(0xF0644Au), br); } else if (mat == 16) { c = mix(hex(0xC9A7C9u), hex(0xF6E6EEu), br); }
  else { c = hex(0x5A4A5Eu); }
  let nl = dot(N0, S); var so = 0.; if (nl > -.05) { so = solPared(v.p, N0, .0012, g) * solDragon(v.p + N0 * .1, .002, g, .001); }
  let lit = smoothstep(-.02, .10, nl) * so; var o = c * mix(SOMBRA, LUZ, lit) * mix(.72, 1., smoothstep(.2, .95, v.ao)); o = mix(o, o * vec3f(.42, .34, .46), hueco); o += filo * mix(vec3f(.16, .12, .22), vec3f(.30, .24, .13), lit); o += c * (lumbreP(v.p) + brasas(v.p, N0));
  let z = dot(v.p - M.cam.xyz, M.f.xyz); o = mix(o, hex(0x8D6FA8u), .35 * smoothstep(45., 130., z)); return Sale(vec4f(pantalla(o), 1.), vec4f(vel(v.p, v.q), 0., 1.));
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
const TINTE = array<u32, 8>(0x4E7FA8u, 0xC08A4Au, 0xA85A72u, 0x5E9C86u, 0x8A7F92u, 0x8A7F92u, 0x8A7F92u, 0x8A7F92u);
@fragment fn fs(v: V) -> Sale {
  let P = v.p.xz; let g = grano(v.s.xy); let gx = dpdx(v.p); let gy = dpdy(v.p); var Ng = normalize(cross(gx, gy)); if (dot(Ng, M.cam.xyz - v.p) < 0.) { Ng = -Ng; } let px = (length(gx.xz) + length(gy.xz)) * .5; let w = max(px, .012); let br = brocha(vec3f(P.x, 0., P.y)); let S = normalize(M.sol.xz); let plano = smoothstep(.6, .9, Ng.y);
  let mano = vec2f(lisoP(P * .9), lisoP(P * .9 + 31.)) - .5; let Q = P + mano * .16 + (vec2f(lisoP(P * 3.3), lisoP(P * 3.3 + 17.)) - .5) * .06; let r = length(P); let an = atan2(P.x, P.y);
  // en qué cuña cae y a qué distancia de sus líneas
  let k = floor(an / .6981317); let ac = (k + .5) * .6981317; let da = an - ac; let u = vec2f(sin(ac), cos(ac)); let t = vec2f(u.y, -u.x); let L = vec2f(dot(P, t), dot(P, u)); let dl = r * sin(.3490659 - abs(da)); let id = array<i32, 9>(7, 1, 0, 4, 5, 6, 7, 3, 2)[u32(clamp(k + 5., 0., 8.))];
  let viva = Ci[23 + id / 4][id % 4]; let camino = max(abs(P.x) - 3.05, P.y + R1 - .4); let dentro = r - R1 - .55;
  // suelo de la cuña
  let lo = losa(Q * vec2f(.52)); let dlo = lo.x / .52; var c = mix(hex(0x8F8AA0u), hex(0xBDB4B4u), lo.y * .65 + br * .35); c = mix(c, c * mix(vec3f(1.), hex(TINTE[id]) * 1.75, .30), 1.); var ju = 1. - smoothstep(.03, .065 + w, dlo); let bis = smoothstep(.20, .06, dlo) * (1. - ju); let lad = dot(lo.zw, S); var filo = bis * smoothstep(.1, .7, lad); var osc = bis * smoothstep(.1, .7, -lad);
  // anillo de placas grandes alrededor del dibujo, y tierra con hierba junto al muro
  let E = L - vec2f(0., 9.55); let ang = atan2(E.x, E.y); let nudo = floor(ang * 9. / 6.2831853 + .5); let re = 2.0 + .16 * cos(ang * 9.) + (azP(vec2f(nudo + 20., f32(id))) - .5) * .28; let de = length(E) - re; let placa = banda(de, w) * step(-.5, 3.5 - abs(k + .5)); let hayd = step(-.5, 3.5 - abs(k + .5)); let cerco = banda(abs(de) - .13, w) * hayd;
  let ti = lisoP(P * .33 + 4.) * .6 + lisoP(P * 1.1) * .3 + lisoP(P * 3.1) * .1; let tierra = smoothstep(.0, .05 + w, (r - 12.6) * .22 + ti - .62 - .5 * smoothstep(.9, .2, dl)) * step(0., dentro); let tb = smoothstep(-.12, .0, (r - 12.6) * .22 + ti - .62 - .5 * smoothstep(.9, .2, dl)) * (1. - tierra) * step(0., dentro);
  let on = sin((P.x * .55 + P.y + lisoP(P * .35) * 5.) * 3.4) * .5 + .5; var suelo_ = mix(hex(0xC79A66u), hex(0xE9C68Cu), smoothstep(.3, .8, on * .45 + br * .55)); let ce = floor(P / 1.9); let h1 = azP(ce); let pq = (fract(P / 1.9) - .5 - (vec2f(azP(ce + 7.), azP(ce + 13.)) - .5) * .4) * 1.9; let ah = atan2(pq.y, pq.x); let hie = step(.52, h1) * banda(length(pq) - (.28 + .34 * azP(ce + 3.)) * (1. + .35 * sin(ah * 9. + h1 * 20.) * sin(ah * 5.)), w * 1.5);
  c = mix(c, c * vec3f(.40, .34, .50), ju); c += filo * vec3f(.13, .13, .14); c *= 1. - osc * .20;
  // el dibujo del equipo, tallado y con su tinte; de lado a lado, 3,5 m
  let ti2 = sin(ac) * .42; let W = P - u * 9.55; let der = vec2f(cos(ti2), sin(ti2)); let pu = vec2f(dot(W, der), dot(W, vec2f(der.y, -der.x))) / 3.55 + .5; let ce2 = vec2f(f32(id % 4), f32(id / 4)); let q = textureSampleLevel(tC, sRep, (ce2 + clamp(vec2f(pu.x, 1. - pu.y), vec2f(.01), vec2f(.99))) / vec2f(4., 2.), max(log2(px * 512. / 3.55), 0.)); let hay = q.a * step(abs(pu.x - .5), .49) * step(abs(pu.y - .5), .49); let tin = mix(vec3f(lum(hex(TINTE[id]))), hex(TINTE[id]), .55 + .45 * viva);
  var pl = mix(tin * .62, tin * .84, br); pl = mix(pl, mix(tin * 1.25 + .10, tin * 1.5 + .16, br), hay * smoothstep(.1, .9, q.g)); pl = mix(pl, tin * .30, hay * smoothstep(.5, 1., q.r)); c = mix(c, pl, placa); c = mix(c, mix(hex(0xD9D2D0u), hex(0xF6EEDFu), br) * mix(.86, 1.05, dot(normalize(E + 1e-4), t * S.x + 0. * u) * .5 + .5), cerco); c = mix(c, c * .45, banda(abs(de - .19) - .035, w) * hayd);
  c = mix(c, suelo_, tierra); c = mix(c, mix(hex(0x6B7E3Cu), hex(0xC2B95Au), smoothstep(.25, -.35, pq.y / .5 + (br - .5))), hie * tierra); c *= 1. - tb * .3;
  // línea de luz entre equipos, metida en su canal de piedra
  var luz = vec3f(0.); var al = 0.; let lin = max(-dentro, 0.); let can = banda(dl - .46, w) * step(0., dentro) * step(.0, camino); let mu = floor(r / 1.45); c = mix(c, mix(hex(0xA59DB2u), hex(0xD8D0CEu), azP(vec2f(mu, k)) * .6 + br * .4), can); c = mix(c, c * .42, can * max(banda(abs(dl - .44) - .03, w), banda(abs(fract(r / 1.45) - .5) * 1.45 - .70, w) * 0. + banda(.725 - abs(fract(r / 1.45) - .5) * 1.45 - .03, w)));
  let vec = max(viva, Ci[23 + ((id + 1) % 8) / 4][(id + 1) % 4] * 0.); let ener = mix(.38, 1., viva); let raya = banda(dl - .15, w) * step(.25, dentro) * step(0., camino); al = max(al, raya * ener); luz += vec3f(.20, .78, 1.) * ener * (exp(-max(dl - .13, 0.) * 2.6) * .42) * step(0., dentro) * step(0., camino);
  // borde del centro, peldaños y fondo
  if (dentro < 0.) {
    let nr = 44.; let a2 = an / 6.2831853 * nr; let fa = abs(fract(a2) - .5) * 6.2831853 / nr * r; let ab = 3.1415927 / nr * r - fa; let esc = floor((r - R0) / (R1 - R0) * 4.); let cl = azP(vec2f(floor(a2), esc)); let fr = fract((r - R0) / (R1 - R0) * 4.) * (R1 - R0) / 4.;
    if (r > R1) { let a3 = an / 6.2831853 * 32.; c = mix(hex(0xB7AEB8u), hex(0xE4DCD2u), azP(vec2f(floor(a3), 2.)) * .5 + br * .5); let jj = banda(.5 * 6.2831853 / 32. * r - abs(fract(a3) - .5) * 6.2831853 / 32. * r - .03, w); c = mix(c, c * .42, max(jj, banda(abs(r - R1 - .52) - .035, w))); c += vec3f(.15, .13, .08) * banda(abs(r - R1 - .06) - .05, w); }
    else if (r > R0) { c = mix(hex(0x9C8576u), hex(0xD6B892u), cl * .6 + br * .4) * mix(.80, 1.02, (esc + 1.) / 4.); c = mix(c, c * .42, banda(ab - .022, w)); c *= mix(.66, 1., smoothstep(.0, .16, (R1 - R0) / 4. - fr)); c += vec3f(.17, .15, .10) * smoothstep(.09, .03, fr); }
    else { let pt = 2.3 + 1.5 * pow(abs(cos(an * 4.)), 3.); let em = min(max(r - pt, .95 - r), abs(r - 4.35) - .22); let l2 = losa(Q * .62); c = mix(hex(0xA98A72u), hex(0xCDB18Eu), l2.y * .65 + br * .35); c = mix(c, mix(hex(0x2B4A6Cu), hex(0x44799Au), l2.y * .5 + br * .5), banda(em, w)); let j2 = 1. - smoothstep(.03, .065 + w, l2.x / .62); c = mix(c, c * vec3f(.42, .36, .5), j2); c = mix(c, hex(0xE9B04Cu) * mix(.85, 1.1, br), banda(abs(em) - .07, w)); c *= mix(.62, 1., smoothstep(0., .5, R0 - r)); }
  }
  // camino al portal
  if (camino < 0. && r > R1) { let z = -P.y; let f = floor(z / 1.35); let x = P.x + azP(vec2f(f, 8.)) * 1.7; let m = vec2f(abs(fract(x / 1.7) - .5) * 1.7, abs(fract(z / 1.35) - .5) * 1.35); let j3 = 1. - smoothstep(.03, .06 + w, min(.85 - m.x, .675 - m.y)); c = mix(hex(0xA79AA8u), hex(0xDACBC2u), azP(vec2f(floor(x / 1.7), f)) * .6 + br * .4); c = mix(c, c * .42, j3); let fl = max(abs(P.x) - .72, -1.); c = mix(c, mix(hex(0xA8203Au), hex(0xDB3E44u), br), banda(fl, w)); c = mix(c, hex(0xFFCB52u), banda(abs(fl) - .07, w)); }
  // marcas de cada uno
  for (var i = 0; i < 8; i++) { let q2 = P - Ci[i].xy; let l = length(q2); if (l > 4.) { continue; } let d = trazo(q2 / 1.15) * 1.15; let m = banda(d - .012, w); let f = Ci[i].z; let falta = Ci[i].w; let co = mix(vec3f(1., .80, .30), vec3f(.45, .95, 1.), falta); let deg = max(abs(l - RC * 1.15) - .04, 0.); luz += co * f * (.42 * exp(-deg * 5.) + .14 * smoothstep(RC * 1.15, 0., l) + m * .5); al = max(al, m * step(.02, f)); }
  c = revienta(P, Ci[8], w, br, c); c = revienta(P, Ci[21], w, br, c); c = revienta(P, Ci[22], w, br, c);
  var pisa = 0.; for (var i = 9; i < 21; i++) { let q3 = Ci[i]; if (q3.w > 0.) { pisa = max(pisa, q3.w * smoothstep(1.75, .7, length(P - q3.xy) / q3.z)); } }
  let so = solMontana(v.p + vec3f(0., .12, 0.), .0012, g) * solDragon(v.p + vec3f(0., .01, 0.), .0009, g, .0006); let lit = smoothstep(.15, .85, so) * mix(smoothstep(.0, .2, dot(Ng, M.sol.xyz)), 1., plano); let pie = mix(.55, 1., smoothstep(RM - .1, RM - 1.4, r));
  var o = c * mix(SOMBRA, LUZ, lit) * (1. - .55 * pisa) * pie; o = mix(o, select(vec3f(1., .87, .45), hex(0x63E2FFu) * 1.08, raya * ener > .5 || luz.b > luz.r), al * .9) + luz * .5 + c * (lumbreP(v.p) + brasas(v.p, vec3f(0., 1., 0.)));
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
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V { let e = array<vec2f, 6>(vec2f(-1., 0.), vec2f(1., 0.), vec2f(1., 1.), vec2f(-1., 0.), vec2f(1., 1.), vec2f(-1., 1.))[i]; let b = BR[n]; let p = vec3f(b.x, 1.95, b.y) + M.r.xyz * e.x * 1.4 + (M.u.xyz * .55 + vec3f(0., .45, 0.)) * e.y * 3.0; return V(M.vp * vec4f(p, 1.), p, e, f32(n)); }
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
  let k = fract(v.a.x * 17.); let ro = array<u32, 6>(0xC9414Bu, 0x3E7CA8u, 0xE2A63Du, 0x6F9A58u, 0x8E5AA0u, 0xE8DCC8u)[u32(k * 5.99)]; let pi = array<u32, 3>(0xF0C29Au, 0xC98C62u, 0x8A5A40u)[u32(fract(v.a.x * 31.) * 2.99)]; let pe = array<u32, 3>(0x3A2430u, 0x7A4A2Cu, 0xE0B45Au)[u32(fract(v.a.x * 53.) * 2.99)];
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
