// Pieza: todo lo que flota alrededor (galletas, cascabeles, cencerros, ovillos, algodón y bastidores). Las formas salen de escultura.js al montar; no hay ficheros.
// Sirve también para cualquier cosa rígida: e.pon(modelo, matriz, matriz de antes, tinte) en cada fotograma, desde prepara().
import { malla, ruido, bola, palo, suaveMin, largo, dados } from './escultura.js';
import { COMUN_TUNEL } from './comun.wgsl.js';
import { curva, sitio, forma, ARO } from './forma.js';
import { enRuta } from './ballena.js';
import { LANA } from '../lana.js';
import { v } from '../../../motor/webgpu/mates.js';

const { min, max, abs, sin, cos, PI } = Math, TOPE = 420, NUM = 28;
// material: 0 galleta, 1 chocolate, 2 latón, 3 lana rizada, 4 ovillo, 5 algodón, 6 madera, 7 cuero, 8 ojo, 9 fieltro
const MASA = (x, y, z) => { const r = ruido(x * 9, y * 9, z * 9); return [0.62 + 0.16 * r, 0.33 + 0.12 * r, 0.125 + 0.05 * r, 0]; }, CHOCO = [0.075, 0.026, 0.012, 1], LATON = [0.95, 0.58, 0.20, 2], NEGRO = [0.02, 0.012, 0.01, 7];
const pepitas = (n, semilla, sitioDe) => { const a = dados(semilla); return Array.from({ length: n }, () => ({ p: sitioDe(a), r: 0.09 + 0.07 * a(), g: a() * 6 })); };
const pepita = (x, y, z, l) => { let m = 9; for (const c of l) { const dx = x - c.p[0], dy = y - c.p[1], dz = z - c.p[2]; if (abs(dx) + abs(dy) + abs(dz) > 0.6) { m = min(m, 0.3); continue; } const a = dx * cos(c.g) + dz * sin(c.g), b = dz * cos(c.g) - dx * sin(c.g); m = min(m, max(abs(a) + abs(b) * 0.6 + abs(dy) * 0.9 - c.r * 1.5, max(abs(a), abs(b), abs(dy)) - c.r)); } return m; };

export const MODELOS = {
  galleta(paso) {
    const chips = pepitas(34, 5, (a) => { const z = a() * 2 - 1, f = a() * 2 * PI, s = Math.sqrt(1 - z * z); return [s * cos(f), z, s * sin(f)].map((q) => q * 0.93); });
    const masa = (x, y, z) => { const n = ruido(x * 2.3 + 9, y * 2.3, z * 2.3), g = ruido(x * 7, y * 7 + 4, z * 7), q = ruido(x * 17, y * 17, z * 17 + 2); return bola(x, y, z, 0.86 + 0.20 * n) - 0.07 * g - 0.025 * q + 0.07 * max(0, 1 - abs(ruido(x * 3.1, y * 3.1 + 7, z * 3.1) - 0.5) * 16); };
    return malla((x, y, z) => min(masa(x, y, z), pepita(x, y, z, chips)), { lo: [-1.2, -1.2, -1.2], hi: [1.2, 1.2, 1.2], paso, color: (x, y, z) => (pepita(x, y, z, chips) < masa(x, y, z) ? CHOCO : MASA(x, y, z)) });
  },
  mordida(paso) {
    const chips = pepitas(17, 8, (a) => { const r = Math.sqrt(a()) * 0.82, f = a() * 2 * PI; return [r * cos(f), 0.15 + 0.03 * a(), r * sin(f)]; }).concat(pepitas(8, 3, (a) => { const r = Math.sqrt(a()) * 0.8, f = a() * 2 * PI; return [r * cos(f), -0.15, r * sin(f)]; }));
    const masa = (x, y, z) => { const r = largo(x, z), n = ruido(x * 3, 3, z * 3), g = ruido(x * 8, y * 8, z * 8), dx = r - 0.92 - 0.05 * n, dy = abs(y) - 0.13 - 0.05 * n * (1 - r * 0.6), d = Math.hypot(max(dx, 0), max(dy, 0)) + min(max(dx, dy), 0) - 0.05 - 0.03 * g; let b = 9; for (const [p, q, s] of [[0.92, 0.42, 0.30], [0.70, 0.78, 0.28], [1.02, 0.06, 0.24]]) b = min(b, largo(x - p, z - q) - s); return max(d, -b); };
    return malla((x, y, z) => min(masa(x, y, z), max(pepita(x, y, z, chips), -min(largo(x - 0.92, z - 0.42) - 0.3, largo(x - 0.7, z - 0.78) - 0.28))), { lo: [-1.15, -0.4, -1.15], hi: [1.15, 0.4, 1.15], paso, color: (x, y, z) => (pepita(x, y, z, chips) < masa(x, y, z) ? CHOCO : MASA(x, y, z)) });
  },
  cascabel(paso) {
    const f = (x, y, z) => { const r = largo(x, y, z), cas = abs(r - 0.93) - 0.05, raja = max(abs(x) - 0.075, y + 0.02), rz = max(abs(z) - 0.075, y + 0.02), hoyo = min(largo(x - 0.52, y + 0.12, z) - 0.0, 9); let d = max(cas, -min(raja, rz)); d = suaveMin(d, max(abs(y - 0.03) - 0.07, largo(x, z) - 1.02), 0.08); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) d = max(d, 0.15 - largo(x - a * 0.72, y + 0.55, z - b * 0.72)); d = min(d, largo(largo(x, y - 1.08) - 0.16, z) - 0.055, hoyo); return min(d, bola(x, y + 0.45, z, 0.3)); };
    return malla(f, { lo: [-1.1, -1.05, -1.1], hi: [1.1, 1.35, 1.1], paso, color: (x, y, z) => (largo(x, y, z) < 0.84 && y < 0.8 ? [0.10, 0.045, 0.02, 2] : LATON) });
  },
  campana(paso) {
    const f = (x, y, z) => { const r = largo(x, z), h = (y + 1) / 1.9, ra = 0.94 - 0.42 * h ** 0.8 + 0.12 * max(0, 0.18 - h) * 5 - 0.35 * max(0, h - 0.86) ** 1 * 5, cas = max(abs(r - ra) - 0.045, -y - 1, y - 0.92); let d = min(cas, max(r - ra, abs(y - 0.88) - 0.05)); d = min(d, largo(r - ra - 0.02, y + 0.96) - 0.075, largo(r - ra - 0.015, y + 0.62) - 0.035, largo(r - ra - 0.015, y - 0.45) - 0.03, largo(largo(x, y - 1.08) - 0.17, z) - 0.06); return min(d, bola(x, y + 1.02, z, 0.2), palo(x, y, z, [0, 0.8, 0], [0, -1, 0], 0.05)); };
    return malla(f, { lo: [-1.2, -1.3, -1.2], hi: [1.2, 1.35, 1.2], paso, color: (x, y, z) => { const e = abs(cos(Math.atan2(z, x) * 2.5)), s = y > -0.42 && y < 0.2 && largo((e - 1) * 3.2, (y + 0.1) * 2.6) < 0.5; return s ? [1, 0.72, 0.30, 2] : [0.62, 0.36, 0.13, 2]; } });
  },
  ovillo(paso) { return malla((x, y, z) => bola(x, y, z, 1) + 0.03 * ruido(x * 3, y * 3, z * 3), { lo: [-1.1, -1.1, -1.1], hi: [1.1, 1.1, 1.1], paso, color: () => [1, 1, 1, 4] }); },
  anillo(paso) { return malla((x, y, z) => largo(largo(x, z) - 1.62, y * 1.0) - 0.055 - 0.02 * sin(Math.atan2(z, x) * 40 + Math.atan2(y, largo(x, z) - 1.62) * 3), { lo: [-1.75, -0.12, -1.75], hi: [1.75, 0.12, 1.75], paso: paso * 0.7, color: () => [0.95, 0.62, 0.22, 3] }); },
  algodon(paso) {
    const a = dados(21), b = Array.from({ length: 15 }, () => { const f = a() * 2 * PI, r = 0.75 * Math.sqrt(a()); return [r * cos(f) * 1.25, (a() - 0.35) * 0.55 * (1 - r * 0.6), r * sin(f), 0.30 + 0.28 * a() * (1.2 - r)]; });
    return malla((x, y, z) => { let d = 9; for (const q of b) d = suaveMin(d, bola(x - q[0], y - q[1], z - q[2], q[3]), 0.16); return d - 0.09 * ruido(x * 4.5, y * 4.5, z * 4.5) - 0.045 * ruido(x * 11, y * 11, z * 11); }, { lo: [-1.75, -0.95, -1.5], hi: [1.75, 1.15, 1.5], paso: paso * 1.25, color: () => [1, 1, 1, 5] });
  },
  bastidor() {      // el aro de bordar, a tamaño real
    const f = (x, y, z) => { const r = largo(x, y) - ARO, a = largo(max(abs(r) - 0.16, 0), max(abs(z) - 0.34, 0)) - 0.06, b = largo(max(abs(r - 0.47) - 0.12, 0), max(abs(z) - 0.26, 0)) - 0.05; return min(a, max(b, -(max(abs(x) - 0.28, -y))), largo(max(abs(x) - 0.75, 0), y - ARO - 0.86, z) - 0.15, max(abs(abs(x) - 0.42) - 0.12, abs(y - ARO - 0.72) - 0.42, abs(z) - 0.22), max(largo(y - ARO - 0.86, z) - 0.34 + 0.03 * sin(Math.atan2(z, y - ARO - 0.86) * 12), abs(x - 0.98) - 0.2)); };
    return malla(f, { lo: [-ARO - 0.9, -ARO - 0.9, -0.55], hi: [ARO + 0.9, ARO + 1.4, 0.55], paso: 0.115, color: (x, y) => (y > ARO + 0.34 && abs(x) < 1.3 ? LATON : largo(x, y) > ARO + 0.27 ? [0.62, 0.30, 0.10, 6] : [0.78, 0.45, 0.18, 6]) });
  },
};

const COSA = COMUN_TUNEL + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) o: vec3f, @location(3) c: vec4f, @location(4) @interpolate(flat) q: vec4f, @location(5) m: vec2f, @location(6) @interpolate(flat) k: f32 };
struct E { @location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec4f, @location(3) a: vec4f, @location(4) b: vec4f, @location(5) d: vec4f, @location(6) a0: vec4f, @location(7) b0: vec4f, @location(8) d0: vec4f, @location(9) q: vec4f };
@vertex fn vs(e: E) -> V { var v: V; let h = vec4f(e.p, 1.); v.p = vec3f(dot(e.a, h), dot(e.b, h), dot(e.d, h)); v.n = vec3f(dot(e.a.xyz, e.n), dot(e.b.xyz, e.n), dot(e.d.xyz, e.n)); v.o = e.p; v.c = e.c; v.q = e.q; v.k = length(vec3f(e.a.x, e.b.x, e.d.x)); v.s = M.vp * vec4f(v.p, 1.); v.m = vel(v.p, vec3f(dot(e.a0, h), dot(e.b0, h), dot(e.d0, h))); return v; }
@vertex fn vsSol(e: E) -> @builtin(position) vec4f { let h = vec4f(e.p, 1.); return M.draVP * vec4f(dot(e.a, h), dot(e.b, h), dot(e.d, h), 1.); }
fn rr(p: vec3f) -> f32 { let a = ruidoS(p); return a.b * .6 + a.a * .4; }
fn arruga(N: vec3f, o: vec3f, f: f32, cuanto: f32, v: V) -> vec4f {      // relieve de ruido pegado al objeto; w, la altura
  let p = o * f; let e = .02; let h = rr(p); let g = (vec3f(rr(p + vec3f(e, 0., 0.)), rr(p + vec3f(0., e, 0.)), rr(p + vec3f(0., 0., e))) - h) / e; let z = dot(v.p - M.cam.xyz, M.f.xyz); let k = cuanto * sat(2. - z / (v.k * 40.)); return vec4f(normalize(N - g * k), h);
}
// vueltas de hilo por una bola: seis direcciones, manda la que queda más alta
fn vueltas(o: vec3f) -> vec4f { var best = vec4f(0.); var hh = -1.; let d = normalize(o); for (var i = 0u; i < 7u; i++) { let a = azar(i * 7u + 3u); let e = normalize(a.xyz - .5); let x = dot(d, e); let b = smoothstep(.62, .50, abs(x + (a.w - .5) * .7)) ; let f = fract(x * 13.) - .5; let h = b * (.4 + .6 * sin(f32(i) * 2.4 + dot(d, a.zxy * 4.))) + .22 * sqrt(max(1. - 4. * f * f, 0.)) * b; if (h > hh) { hh = h; best = vec4f(e, f); } } return best; }
@fragment fn fs(v: V) -> Sale {
  let V0 = normalize(M.cam.xyz - v.p); let z = dot(v.p - M.cam.xyz, M.f.xyz); var N = normalize(v.n); let S = M.sol.xyz; let ma = i32(v.c.a + .5); var b = v.c.rgb * v.q.rgb; let nl0 = dot(N, S); var c = vec3f(0.); let so = select(1., solDragon(v.p + N * .05, .006, grano(v.s.xy), .003), v.q.a > .5);
  let capa = 1.;
  if (ma == 2) {      // latón: refleja la nebulosa
    let a = arruga(N, v.o, .5, .05, v); N = a.xyz; let r = .20 + .22 * a.w; let R = reflect(-V0, N); let nv = sat(dot(N, V0)); let hue = mix(.35, 1., smoothstep(-.9, .4, N.y)); b *= mix(vec3f(.62, .55, .50), vec3f(1.), smoothstep(.35, .55, a.w));
    c = b * (cielo(R, 2.5 + r * 5.) * 2.6 + vec3f(.10, .07, .09)) * hue + brillo(N, V0, S, r, b) * ESOL * PI * so + b * ESOL * sat(nl0) * .35 * so + b * pow(1. - nv, 4.) * vec3f(1.1, .6, .9);
  } else if (ma == 0) { let a = arruga(N, v.o, 1.3, .22, v); let a2 = arruga(a.xyz, v.o + 3., 3.7, .10, v); N = a2.xyz; b *= .55 + .55 * a.w + .35 * a2.w; b = mix(b, b * vec3f(.55, .42, .34), smoothstep(.45, .30, a.w)); let w = sat((dot(N, S) + .2) / 1.2); c = b * (ESOL * w * so + espacio(N) * mix(.55, 1., a.w)); c += b * pow(1. - sat(dot(N, V0)), 3.) * .5; }
  else if (ma == 1 || ma == 7 || ma == 8) { let r = select(select(.34, .6, ma == 7), .08, ma == 8); let a = arruga(N, v.o, 1.7, select(.08, 0., ma == 8), v); N = a.xyz; let nv = sat(dot(N, V0)); c = b * (ESOL * sat(dot(N, S)) * so + espacio(N)) + entorno(vec3f(.045), r, nv) * cielo(reflect(-V0, N), 2. + r * 5.) * 2.2 + brillo(N, V0, S, r, vec3f(.045)) * ESOL * PI * so; }
  else if (ma == 4) { let luce = v.q.a > .5; let h = vueltas(v.o); let f = h.w; let e = h.xyz; let al = sqrt(max(1. - 4. * f * f, 0.)); let ce = sat(2. - z / (v.k * 26.)); N = normalize(N - (e - normalize(v.o) * dot(e, normalize(v.o))) * f * 1.4 * ce); b *= mix(.82, .38 + .72 * al, ce) * (.7 + .6 * fract(dot(e, vec3f(7.1, 3.7, 9.2)))); c = lana(b, N, V0, .5 + .5 * al, so) + select(0., 1., luce) * v.q.rgb * (.35 + 1.6 * pow(1. - sat(dot(N, V0)), 2.)); }
  else if (ma == 5) { let a = arruga(N, v.o, 1.1, .20, v); N = a.xyz; let w = sat(dot(N, S) * .5 + .5); let tr = pow(sat(dot(-V0, S) * .5 + .5), 5.); c = b * (ESOL * w * w * .8 + espacio(N) * (.55 + .45 * N.y) * .9) + b * vec3f(1., .52, .42) * tr * pow(1. - sat(dot(N, V0)), 2.) * 2.4; }
  else if (ma == 6) { let an = atan2(v.o.y, v.o.x); let r = ruidoS(vec3f(an * 2.2, length(v.o.xy) * 1.7, v.o.z * 1.4)).b; let ve = sin(length(v.o.xy) * 34. + v.o.z * 9. + r * 16.) * .5 + .5; b *= .62 + .45 * ve + .2 * r; let nv = sat(dot(N, V0)); c = b * (ESOL * sat(nl0) + espacio(N)) + entorno(vec3f(.045), .3, nv) * cielo(reflect(-V0, N), 3.5) * 1.6 + brillo(N, V0, S, .32, vec3f(.045)) * ESOL * PI; }
  else { let riz = select(.45, .12, ma == 9); let a = arruga(N, v.o, select(1.5, 3.5, ma == 9), riz, v); let a2 = arruga(a.xyz, v.o + 5., select(4.2, 8., ma == 9), riz * .35, v); N = a2.xyz; b *= .42 + .75 * a.w + .4 * a2.w; c = lana(b, N, V0, .5 + .5 * a.w, so); }
  return Sale(vec4f(conBruma(c, uvDe(v.s), z), 1.), vec4f(v.m, capa, 1.));
}`;

/** Matriz por filas: ejes x, y, z (con su tamaño puesto) y sitio. */
export const filas = (x, y, z, p, s = 1, o = new Float32Array(12)) => { for (let i = 0; i < 3; i++) { o[i * 4] = x[i] * s; o[i * 4 + 1] = y[i] * s; o[i * 4 + 2] = z[i] * s; o[i * 4 + 3] = p[i]; } return o; };
const girado = (e, a) => { const c = cos(a), s = sin(a), k = 1 - c, [x, y, z] = e; return [[c + x * x * k, y * x * k + z * s, z * x * k - y * s], [x * y * k - z * s, c + y * y * k, z * y * k + x * s], [x * z * k + y * s, y * z * k - x * s, c + z * z * k]]; };

/** El taller: guarda modelos y los pinta con sus matrices. */
export async function creaTaller(k, mallas, nombre = 'enseres', sombra = false) {
  const M = {}, d = [], i = []; let nv = 0, ni = 0; for (const [n, m] of Object.entries(mallas)) { M[n] = { de: ni, n: m.indices.length, base: nv, l: [] }; d.push(m.datos); i.push(m.indices); nv += m.datos.length / 10; ni += m.indices.length; }
  const D = new Float32Array(nv * 10), I = new Uint32Array(ni); { let a = 0, b = 0; for (const x of d) { D.set(x, a); a += x.length; } for (const x of i) { I.set(x, b); b += x.length; } }
  const B = GPUBufferUsage, vb = k.bufer(D, B.VERTEX), ib = k.bufer(I, B.INDEX), C = new Float32Array(TOPE * NUM), cb = k.bufer(C, B.VERTEX), f4 = (shaderLocation, offset, format = 'float32x4') => ({ shaderLocation, offset, format });
  const buffers = [{ arrayStride: 40, attributes: [f4(0, 0, 'float32x3'), f4(1, 12, 'float32x3'), f4(2, 24)] }, { arrayStride: NUM * 4, stepMode: 'instance', attributes: [0, 1, 2, 3, 4, 5, 6].map((j) => f4(3 + j, j * 16)) }];
  const [p, pS] = await Promise.all([k.pinta(COSA, k.capa(k.L0), { n: nombre, buffers, pro: true, cara: 'back' }), sombra ? k.pinta(COSA, k.capa(k.L0), { n: `${nombre}, sombra`, buffers, pro: true, sin: true, vs: 'vsSol' }) : null]);
  const dibuja = (q, f) => { q.setVertexBuffer(0, vb); q.setVertexBuffer(1, cb); q.setIndexBuffer(ib, 'uint32'); for (const m of Object.values(M)) if (m.hay) { q.drawIndexed(m.n, m.hay, m.de, m.base, m.desde); f.cuenta(m.n / 3 * m.hay); } };
  return {
    nombre, vacia() { for (const m of Object.values(M)) m.l.length = 0; },
    pon(cual, a, b, tinte = [1, 1, 1, 0]) { M[cual].l.push([a, b, tinte]); },
    antes() { let n = 0; for (const m of Object.values(M)) { m.desde = n; for (const [a, b, c] of m.l) { if (n >= TOPE) break; C.set(a, n * NUM); C.set(b, n * NUM + 12); C.set(c, n * NUM + 24); n++; } m.hay = n - m.desde; } if (n) k.G.queue.writeBuffer(cb, 0, C, 0, n * NUM); },
    opaco(q, f) { q.setPipeline(p); dibuja(q, f); }, ...(sombra && { sombra(q, f) { q.setPipeline(pS); dibuja(q, f); } }),
  };
}

// ---- dónde está cada cosa ----
function siembra() {
  const a = dados(77), camino = [...Array.from({ length: 180 }, (_, i) => curva(-20 + i * 5).p), ...Array.from({ length: 25 }, (_, i) => enRuta(400 + i * 10))], L = [], cerca = (p) => min(...camino.map((q) => largo(p[0] - q[0], p[1] - q[1], p[2] - q[2])));
  const echa = (n, modelos, [r0, r1], [s0, s1], [d0, d1], tinte = () => [1, 1, 1, 0], gira = 0.5) => { for (let i = 0, v0 = 0; i < n && v0 < n * 30; v0++) {
    const d = d0 + a() * (d1 - d0), an = a() * 2 * PI, s = s0 + (s1 - s0) * a() ** 2.2, r = r0 + (r1 - r0) * a() ** 1.4 + s, p = sitio(d, r * cos(an), r * sin(an) * 0.8 + 1); if (cerca(p) < 7.6 + s * 1.25 || L.some((q) => largo(q.p[0] - p[0], q.p[1] - p[1], q.p[2] - p[2]) < (q.s + s) * 1.1)) continue;
    L.push({ m: modelos[Math.floor(a() * modelos.length)], p, s, e: v.norma([a() - 0.5, a() - 0.5, a() - 0.5]), a: a() * 6, w: (a() - 0.5) * gira * 2, c: tinte(a), en: a() * 9 }); i++; } };
  const lanas = [[0.80, 0.08, 0.40], [0.05, 0.42, 0.50], [0.95, 0.42, 0.06], [0.25, 0.10, 0.62], [0.10, 0.18, 0.62], [0.30, 0.55, 0.20]], uno = (l) => (x) => [...l[Math.floor(x() * l.length)], 0];
  echa(13, ['ovillo'], [20, 70], [3, 11], [30, 780], uno(lanas), 0.15);
  echa(26, ['galleta', 'galleta', 'mordida'], [8, 40], [1.2, 6], [410, 760]); echa(50, ['galleta', 'mordida', 'mordida'], [6, 26], [0.3, 1.3], [400, 740]); echa(22, ['galleta', 'mordida'], [9, 34], [0.6, 2.4], [40, 400]);
  echa(64, ['cascabel'], [4.5, 26], [0.35, 1.7], [36, 700], undefined, 0.9); echa(26, ['campana'], [6, 28], [0.8, 3], [150, 720], undefined, 0.25);
  echa(46, ['algodon'], [12, 46], [3, 9], [400, 790], uno([[0.95, 0.80, 0.98], [1, 0.72, 0.78], [0.78, 0.80, 1]]), 0.04);
  for (const x of L) if (x.m === 'algodon') { x.e = [0, 1, 0]; } for (const o of L.filter((x) => x.m === 'ovillo' && x.s > 4)) if (a() < 0.7) L.push({ ...o, m: 'anillo', c: [1, 1, 1, 0], e: v.norma([0.4, 0.3, 1]), a: 1.1, w: 0.05 });
  for (const e of forma.estilos) { const c = curva(e.d); L.push({ m: 'bastidor', p: v.mas(c.p, c.n, 2.6), s: 1, fijo: [v.cruz(c.n, c.t), c.n, c.t], c: [1, 1, 1, 0], r: ARO + 1.5 }); }
  return L;
}

export async function creaEnseres(k, tunel, juego) {
  const finos = {}, L = siembra(); for (const [n, f] of Object.entries(MODELOS)) { finos[n] = f(0.055); if (n !== 'bastidor') finos[`${n}-`] = f(0.13); await new Promise((r) => setTimeout(r)); }      // un respiro entre forma y forma: la animación de carga no se para
  const ida = [], T = await creaTaller(k, finos), pos = (x, t) => (x.fijo ? x.p : [x.p[0], x.p[1] + sin(t * 0.7 + x.en) * 0.25 * x.s ** 0.5, x.p[2]]), una = (x, t) => { const [a, b, c] = x.fijo || girado(x.e, x.a + x.w * t); return filas(a, b, c, pos(x, t), x.s); };
  return {
    ...T,
    prepara(f) {
      T.vacia(); const { cam, t, tAnt } = f;
      for (const x of L) { const r = v.menos(x.p, cam.pos), z = v.punto(r, cam.f), s = (x.r || x.s * 1.8); if (z < -s || z > 330 || abs(v.punto(r, cam.r)) > max(z, 0) * cam.tx + s * 1.5 || abs(v.punto(r, cam.u)) > max(z, 0) * cam.ty + s * 1.5) continue; T.pon(x.m === 'bastidor' || x.s / max(z, 1) / cam.ty > 0.055 ? x.m : `${x.m}-`, una(x, t), una(x, tAnt), x.c); }
      // las madejas por coger: laten, giran y, al cogerlas, dan un respingo hacia los cuernos y se van
      const ve = tunel.ve; forma.madejas.forEach((m, i) => {
        if (m.d < ve.d - 1.2 || m.d > ve.d + 95) return; const c = juego.cogida?.(i); if (!c) ida[i] = 0; else ida[i] ||= t; const s = c ? (t - ida[i]) / 0.28 : 0; if (s >= 1 || c && f.corte) return;
        const e = curva(m.d), hace = (q) => { const [a, b, z] = girado(e.n, q * 2.4 + i * 0.5), p = v.mas(m.pos, e.n, 0.13 * sin(q * 3 + i * 0.7) + s * 1.3); return filas(a, b, z, c ? v.mas(p, e.t, (ve.d - m.d) * min(1, s * 3)) : p, (0.60 + 0.03 * sin(q * 6 + i)) * (1 - s * s)); };
        T.pon('ovillo-', hace(t), hace(tAnt), [...LANA[m.color].map((q) => q * 1.5 + 0.02), 1]);
      });
    },
  };
}
