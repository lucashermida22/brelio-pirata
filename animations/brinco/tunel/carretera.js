// Pieza: la carretera de lana. Cada punto es una V de hebra de verdad que sale de las agujas y cae en su sitio, justo por delante de Brinco.
// Todo se calcula en la gráfica con el metro de cada vuelta: no hay malla guardada.
import { COMUN_TUNEL, estado } from './comun.wgsl.js';

export const PASO = 0.62, ANCHO_PUNTO = 0.72;
const DETRAS = 13, CERCA = 26;      // metros que se dibujan por detrás de Brinco y hasta dónde llegan las hebras finas

const VIA = COMUN_TUNEL + estado(1) + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) t: vec3f, @location(3) uv: vec3f, @location(4) @interpolate(flat) id: vec3f, @location(5) m: vec2f };
struct Pt { p: vec3f, n: vec3f, t: vec3f };
fn h1(n: f32) -> f32 { return fract(sin(n * 91.345 + 7.1) * 47453.5453); }

// ---- los puntos ----
struct Hebra { c: vec3f, r: f32 };      // x a lo ancho, y arriba, z a lo largo
fn pata(u: f32, lado: f32, ap: f32) -> Hebra {
  var h: Hebra; let a = T.a.x * 2. / T.a.y; let k = u * u * (3. - 2. * u);
  h.c = vec3f(lado * a * (.045 + .43 * k), .05 + .20 * sin(PI * (u * .92 + .04)) - .10 * u, T.a.z * (u * 1.62 - .30)); h.r = a * .285 * pow(sin(PI * clamp(u * .90 + .06, 0., 1.)), .45); return h;
}
fn pone(fila: f32, col: f32, lado: f32, u: f32, an: f32, A: Ahora) -> Pt {
  let e = .02; let a = pata(u, lado, 0.); let b = pata(u + e, lado, 0.); let c0 = pata(u - e, lado, 0.); let ta = normalize(b.c - c0.c); let x1 = normalize(cross(vec3f(0., 1., 0.), ta)); let y1 = cross(ta, x1);
  let nn = x1 * cos(an) + y1 * sin(an); let d0 = fila * T.a.z; let xc = (col - (T.a.y - 1.) * .5) * 2. * T.a.x / T.a.y; var q = a.c + nn * a.r * vec3f(1., .82, 1.); q.x += xc;
  // recién salido de la aguja: cuelga flojo, da media vuelta y se aprieta
  let az = h1(fila * 3.1 + col * 17.); let llega = sat((A.frente - d0 - 1.2 - az * 2.6 - abs(xc) * .22) / 9.); let f = 1. - llega; let f3 = f * f * f; let bota = sin(llega * PI * 2.5) * exp(-llega * 4.) * .5;
  let gi = f3 * (3. + az * 3.) * lado; q = vec3f(q.x * (1. + f3 * .35) + sin(gi) * f3 * 1.6, q.y * (1. + f * 1.2) + f3 * (2.2 + az * 1.8) + bota, q.z + f3 * (1.5 + az * 2.));
  let g = mix(1., .30, f3); q = mix(vec3f(xc, q.y, q.z), q, g);
  let el = eje(d0 + q.z); q.y += cede(d0 + q.z, q.x, A); var o: Pt; o.p = el.p + el.r * q.x + el.n * q.y; o.n = normalize(el.r * nn.x + el.n * nn.y + el.t * nn.z); o.t = normalize(el.r * ta.x + el.n * ta.y + el.t * ta.z); return o;
}
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32, @location(0) uv: vec2f) -> V {
  let n = u32(T.a.y) * 2u; let fila = f32(i / n); let c = i % n; let col = f32(c / 2u); let lado = select(-1., 1., (c & 1u) == 1u); var o: V; let an = uv.y * 2. * PI;
  let a = pone(fila, col, lado, uv.x, an, ahora()); let b = pone(fila, col, lado, uv.x, an, antes()); o.p = a.p; o.n = a.n; o.t = a.t; o.s = M.vp * vec4f(a.p, 1.); o.m = vel(a.p, b.p); o.uv = vec3f(uv.x, uv.y * lado, (T.d.z - fila * T.a.z)); o.id = vec3f(fila, col, lado); return o;
}
fn color(i: i32) -> vec3f { let n = i32(T.c.z); return T.col[((i % n) + n) % n].rgb; }
fn dibujo(fila: f32, col: f32) -> i32 {      // cada trecho, otro dibujo de punto
  let c = col - (T.a.y - 1.) * .5; let k = i32(floor(fila * T.a.z / 70.)) % 4; let f = i32(fila);
  if (fila * T.a.z > 415.) { return i32(floor((col + .5) / T.a.y * T.c.z)); }      // al final, a lo largo: un arcoíris con lo que haya
  if (k == 0) { return i32(floor((fila + abs(c) * 1.) / 3.)); } if (k == 1) { return f / 2; }
  if (k == 2) { let z = abs((fila / 3. + 40.) % 8. - 4.); return i32(floor((abs(c) + z) / 2.)); } return i32(floor((fila + c) / 3.));
}
@fragment fn fs(v: V) -> Sale {
  let V0 = normalize(M.cam.xyz - v.p); let z = dot(v.p - M.cam.xyz, M.f.xyz); var base = color(dibujo(v.id.x, v.id.y)); let r = h1(v.id.x * 1.7 + v.id.y * 5.3); base *= .82 + .36 * r;
  // tres cabos retorcidos y, encima, las fibras
  let cerca = sat(1.6 - z / 24.); let ca = v.uv.y * 3. + v.uv.x * 2.6; let f = fract(ca) - .5; let h = sqrt(max(1. - 4. * f * f, 0.)); let B = cross(v.t, v.n);
  let fi = ruidoS(vec3f(v.uv.x * 1.1 + v.uv.y * .9 + r, v.uv.y * 9. - v.uv.x * 6., r * 7.)); var N = normalize(v.n + (B * (-f * 1.5) + v.t * (f * .55)) * cerca + (B * (fi.b - .5) + v.t * (fi.a - .5)) * 1.1 * cerca);
  base *= mix(1., (.50 + .58 * h) * (.80 + .45 * fi.b), cerca); let e = eje(v.id.x * T.a.z); let sube = dot(v.n, e.n); let oc = mix(.30, 1., smoothstep(-.35, .75, sube)) * mix(1., .72 + .28 * h, cerca);
  let so = solDragon(v.p + e.n * .1, .010, grano(v.s.xy), .004); var c = lana(base, N, V0, oc, so);
  let nuevo = exp(-max(v.uv.z, 0.) * .22); c += (base * 1.2 + vec3f(1., .62, .22) * .5) * nuevo * nuevo * 5.;      // sale de la aguja al rojo
  return Sale(vec4f(conBruma(c, uvDe(v.s), z), 1.), vec4f(v.m, 1., 1.));
}

// ---- el forro de debajo y los dos cordones del borde, con sus luces ----
struct W { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) q: vec3f, @location(3) m: vec2f };
fn hasta(d: f32, A: Ahora) -> f32 { return sat((A.frente - d - 5.) / 5.); }
fn forro(d: f32, x: f32, A: Ahora) -> vec3f { let e = eje(d); return e.p + e.r * x * T.a.x * .985 + e.n * (cede(d, x * T.a.x, A) - .09 - .5 * (1. - hasta(d, A))); }
@vertex fn vsForro(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> W {
  let d = floor(T.d.x) - ${DETRAS}. + f32(i >> 1u); let x = (f32(k) + f32(i & 1u)) / 6. * 2. - 1.; let A = ahora(); var o: W; o.p = forro(d, x, A); o.n = eje(d).n; o.q = vec3f(x * T.a.x, d, 0.); o.s = M.vp * vec4f(o.p, 1.); o.m = vel(o.p, forro(d, x, antes())); return o;
}
@fragment fn fsForro(v: W) -> Sale {
  if (v.q.y < 0. || v.q.y > T.d.z - 7. || v.q.y > T.fin.x) { discard; } let V0 = normalize(M.cam.xyz - v.p); let arriba = dot(V0, v.n) > 0.; let z = dot(v.p - M.cam.xyz, M.f.xyz); let q = vec2f(v.q.x / (2. * T.a.x) * T.a.y, v.q.y / T.a.z); let k = punto(q); let col = floor(q.x + T.a.y * .5); let base = color(dibujo(floor(q.y), col));
  var N = v.n; if (!arriba) { let e = eje(v.q.y); N = normalize(-v.n - (e.r * k.y + e.t * k.z) * .16); } let c = lana(base * select(.35 + .8 * k.x, .16, arriba), N, V0, select(.8, .35, arriba), 1.); return Sale(vec4f(conBruma(c, uvDe(v.s), z), 1.), vec4f(v.m, 1., 1.));
}
fn cordon(d: f32, an: f32, la: f32, A: Ahora) -> array<vec3f, 2> {
  let e = eje(d); let h = hasta(d, A); let f = 1. - h; let gi = d * 5.2; let r = .34 * mix(.35, 1., h) * (1. + .10 * cos((an - gi) * 3.)); let c = e.p + e.r * la * (T.a.x + .16 + f * f * 2.) + e.n * (cede(d, la * T.a.x, A) + .16 + f * f * (3. + sin(d * 1.7 + A.t * 6.)));
  let n = e.r * cos(an) + e.n * sin(an); return array<vec3f, 2>(c + n * r, n);
}
@vertex fn vsCordon(@location(0) uv: vec2f, @builtin(instance_index) i: u32) -> W {
  let la = select(-1., 1., (i & 1u) == 1u); let d = floor(T.d.x) - ${DETRAS}. + (f32(i >> 1u) + uv.x) * 4.; let an = uv.y * 2. * PI; let a = cordon(d, an, la, ahora()); let b = cordon(d, an, la, antes()); var o: W; o.p = a[0]; o.n = a[1]; o.q = vec3f(d, an, la); o.s = M.vp * vec4f(o.p, 1.); o.m = vel(o.p, b[0]); return o;
}
@fragment fn fsCordon(v: W) -> Sale {
  if (v.q.x < 0. || v.q.x > T.d.z - 1. || v.q.x > T.fin.x) { discard; } let V0 = normalize(M.cam.xyz - v.p); let z = dot(v.p - M.cam.xyz, M.f.xyz); let cerca = sat(1.5 - z / 40.); let e = eje(v.q.x); let ca = (v.q.y - v.q.x * 5.2) * 3. / (2. * PI); let f = fract(ca) - .5; let h = sqrt(max(1. - 4. * f * f, 0.));
  let B = cross(e.t, v.n); let fi = ruidoS(vec3f(v.q.x * .5, ca * 2.3, v.q.z)); let N = normalize(v.n + (-B * f * 1.5 + e.t * f * .9 + B * (fi.b - .5)) * cerca); var base = color(i32(floor(v.q.x / 5.)) + i32(v.q.z)) * .9;
  base *= mix(1., (.42 + .68 * h) * (.78 + .5 * fi.b), cerca); let so = solDragon(v.p, .008, grano(v.s.xy), .004); var c = lana(base, N, V0, mix(.45, 1., sat(dot(v.n, e.n) + .6)), so);
  // hilo de luces, trenzado con el cordón
  let paso = 1.55; let k = fract(v.q.x / paso + v.q.z * .25) - .5; let arr = atan2(sin(v.q.y - 1.35 + v.q.z * .25), cos(v.q.y - 1.35 + v.q.z * .25)); let l = length(vec2f(k * paso, arr * .34)); let id = floor(v.q.x / paso + v.q.z * .25); let par = .6 + .4 * sin(id * 2.1 - T.c.x * 7.);
  c = mix(c, vec3f(1., .50, .13) * 26. * par, smoothstep(.17, .10, l)); c += vec3f(1., .42, .10) * exp(-l * 2.6) * 2.4 * par; return Sale(vec4f(conBruma(c, uvDe(v.s), z), 1.), vec4f(v.m, 1., 1.));
}
`;

/** Rejilla de un tubo: u a lo largo y v alrededor, las dos de 0 a 1. */
export function tubo(k, largo, vueltas) {
  const d = [], i = []; for (let a = 0; a <= largo; a++) for (let b = 0; b <= vueltas; b++) d.push(a / largo, b / vueltas);
  for (let a = 0; a < largo; a++) for (let b = 0; b < vueltas; b++) { const o = a * (vueltas + 1) + b, p = o + vueltas + 1; i.push(o, p, o + 1, o + 1, p, p + 1); }
  return { v: k.bufer(new Float32Array(d), GPUBufferUsage.VERTEX), i: k.bufer(new Uint16Array(i), GPUBufferUsage.INDEX), n: i.length };
}
export const RED = [{ arrayStride: 8, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x2' }] }];

export async function creaCarretera(k, tunel) {
  const L = k.forma('b', 3), capa = k.capa(k.L0, L), g = k.grupo(L, [tunel.u]), fina = tubo(k, 9, 9), basta = tubo(k, 5, 5), cuerda = tubo(k, 14, 12);
  const [pV, pF, pC] = await Promise.all([k.pinta(VIA, capa, { n: 'carretera', buffers: RED, pro: true }), k.pinta(VIA, capa, { n: 'forro', vs: 'vsForro', fs: 'fsForro', tira: true, pro: true }), k.pinta(VIA, capa, { n: 'cordon', vs: 'vsCordon', fs: 'fsCordon', buffers: RED, pro: true })]);
  return {
    nombre: 'carretera',
    opaco(q, f) {
      const e = tunel.ve, cols = tunel.cols * 2, fila = (d) => Math.max(0, Math.floor(d / PASO)), a = fila(e.d - DETRAS), c = Math.min(fila(e.d + CERCA), Math.floor(tunel.fin / PASO)), b = Math.min(fila(tunel.frente), Math.floor(tunel.fin / PASO));
      q.setBindGroup(1, g); q.setPipeline(pV);
      const pon = (m, de, hasta) => { if (hasta <= de) return; q.setVertexBuffer(0, m.v); q.setIndexBuffer(m.i, 'uint16'); q.drawIndexed(m.n, (hasta - de) * cols, 0, 0, de * cols); f.cuenta(m.n / 3 * (hasta - de) * cols); };
      pon(fina, a, c); pon(basta, Math.max(a, c), b);
      q.setPipeline(pC); q.setVertexBuffer(0, cuerda.v); q.setIndexBuffer(cuerda.i, 'uint16'); q.drawIndexed(cuerda.n, 38); f.cuenta(cuerda.n / 3 * 38);
      q.setPipeline(pF); q.draw(152, 6); f.cuenta(900);
    },
  };
}
