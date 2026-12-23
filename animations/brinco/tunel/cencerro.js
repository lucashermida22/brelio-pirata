// Pieza: el cencerro gigante, por fuera. Va en el prado, tumbado y con la boca hacia el camino; por dentro giran los hilos que tiran de Brinco.
//   const c = await creaCencerro(k, { pos: [x, y, z], giro: 0, radio: 5 });      pos: centro de la boca; giro 0: se entra andando hacia +z
//   c.toca(fuerza) lo hace vibrar («tolón»).  Mide 13,5 m de largo con radio 5; lo demás crece en proporción.
// No depende del túnel: vale en cualquier zona del motor.
import { malla, ruido, bola, palo, suaveMin, largo } from './escultura.js';
import { PINTADO } from '../../../motor/webgpu/comun.wgsl.js';
import { LANA } from '../lana.js';

const { min, max, abs, sin, cos, exp, atan2, PI } = Math, HILOS = 84, TRAMO = 72, MOTAS = 160, CORREA = 6.7;
const HOMBRO = 9.2, FONDO = 4.1, perfil = (z) => 5.02 + 0.52 * exp(-max(z, 0) / 0.8) - 0.055 * min(z, HOMBRO);
const pared = (r, z) => { const R = perfil(z); return z < HOMBRO ? r - R : (largo(r / perfil(HOMBRO), (z - HOMBRO) / FONDO) - 1) * FONDO; };
const HEBILLAS = [0.86, -0.86];

const metal = (x, y, z) => {
  const r = largo(x, y), q = pared(r, z); let d = max(abs(q) - 0.16, -z); d = suaveMin(d, largo(q, z - 0.12) - 0.27, 0.12); d = min(d, max(abs(q) - 0.25, abs(z - 1.45) - 0.10), max(abs(q) - 0.25, abs(z - 9.0) - 0.12));
  return suaveMin(d, largo(largo(y, z - HOMBRO - FONDO - 0.55) - 0.95, x) - 0.27, 0.2);
};
const cuero = (x, y, z) => { const r = largo(x, y), a = atan2(x, y), q = r - perfil(z) - 0.40 - 0.16 * max(0, cos(a)) ** 6, caja = (h, w) => largo(max(abs(h) - 0.12, 0), max(w, 0)) + min(max(abs(h) - 0.12, w), 0) - 0.05, zz = abs(z - CORREA - 0.10 * sin(a * 3)); let d = caja(q, zz - 0.98); if (abs(a) < 0.75) d = min(d, caja(q - 0.27, max(zz - 0.84, (abs(a) - 0.62) * r))); return d; };
const laton = (x, y, z) => {
  const r = largo(x, y), a = atan2(x, y); let d = 9; if (z < CORREA - 2.4 || z > CORREA + 2.4 || r < 4.4) return max(0.4, abs(z - CORREA) - 2);
  for (const h of HEBILLAS) { const u = (a - h) * r, w = z - CORREA, n = r - perfil(z) - 0.72, e = largo(max(abs(u) - 0.62, 0), max(abs(w) - 1.12, 0)) + min(max(abs(u) - 0.62, abs(w) - 1.12), 0) - 0.22; d = min(d, largo(e, n) - 0.155, largo(max(abs(u + 0.05) - 0.72, 0), w, n - 0.12) - 0.10); }
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) { const u = (a - i * 0.17) * r, t = largo(u, z - CORREA - s * 0.62, (r - perfil(z) - 0.86) * 1.3) - 0.13; d = min(d, t); } return d;
};
const musgo = (x, y, z) => { const r = largo(x, y); if (y < 1.5 || pared(r, z) < -0.1) return 0; const n = ruido(x * 0.55 + 7, y * 0.5, z * 0.5 + 3) * 0.6 + ruido(x * 1.6, y * 1.6, z * 1.6) * 0.4; return max(0, n - 0.50 + 0.10 * (y / r - 0.75)); };
const smo = (z) => min(1, max(0, (z - 0.35) / 0.5));
const cuerpo = (x, y, z) => { const l = laton(x, y, z), c = cuero(x, y, z), m = metal(x, y, z), g = musgo(x, y, z); return min(l, c - g * 0.4, m - min(g, 0.16) * smo(z) * 1.5 * (0.6 + 0.8 * ruido(x * 5, y * 5, z * 5))); };
const tinte = (x, y, z) => { const l = laton(x, y, z), c = cuero(x, y, z), m = metal(x, y, z), q = pared(largo(x, y), z); return l < c && l < m ? [0.78, 0.46, 0.14, 2] : c < m ? [0.115, 0.040, 0.017, 3] : [q, musgo(x, y, z) * 6, 0, q < -0.02 && z > 0.05 ? 1 : 0]; };

/** El dibujo repujado en el bronce, el mismo por fuera y por dentro. q: metros de vuelta (10π en total) y metros desde la boca. De 0 a 1. */
export const GRABADO = /* wgsl */`
fn flor(p: vec2f, R: f32) -> f32 {      // edelweiss: dos coronas de pétalos con nervio y el botón de bolitas
  let r = length(p) / R; if (r > 1.05) { return 0.; } let a = atan2(p.x, p.y); var h = 0.;
  for (var k = 0; k < 2; k++) { let n = 8.; let b = (fract(a / (2. * PI) * n + f32(k) * .5) - .5) * 2. * PI / n * r; let l = select(1., .74, k == 1); let u = r / l; let w = .25 * pow(max(u * (1. - u) * 4., 0.), .8) * (1.35 - .6 * u); if (u < 1. && abs(b) < w) { h = max(h, (.55 + .45 * f32(k)) * sqrt(max(1. - b * b / (w * w), 0.)) * (.75 + .25 * smoothstep(0., .02, abs(b)))); } }
  let g = p / R * 7.5; let c = fract(g + .5) - .5; return max(h, smoothstep(.27, .22, r) * (.75 + .5 * smoothstep(.45, .1, length(c))));
}
fn grabado(q: vec2f) -> f32 {
  let v = 31.415927; let x = q.x - floor(q.x / v) * v; var h = 0.;
  let f = vec2f((fract(x / 5.2359878) - .5) * 5.2359878, q.y - 3.35); h = flor(f, 1.28);
  // la sierra: dos cordales en zigzag, que se apartan de las flores
  let li = smoothstep(1.35, 1.6, length(f)); for (var k = 0; k < 2; k++) { let s = f32(k); let t = abs(fract(x / 2.6179939 + s * .5) - .5) * 2.; let t2 = abs(fract(x / .8726646 + s * .3) - .5) * 2.; let y = q.y - (4.55 - s * .5) + (t * 1.25 + t2 * .28); h = max(h, li * smoothstep(.115, .045, abs(y)) * (.85 - .25 * s)); }
  for (var k = 0; k < 2; k++) { let y = q.y - select(1.95, 8.35, k == 1); let u = (fract(x / .3926991) - .5) * .3926991; h = max(h, sqrt(max(1. - (u * u + y * y) / .019, 0.)) * .8); }
  return h;
}
`;

const COMUN = GRABADO + /* wgsl */`
struct Ce { a: mat4x4f, b: mat4x4f, t: vec4f, col: array<vec4f, 6> };      // ahora y antes; segundo, el anterior, luz de dentro y escala
`;
const CUERPO = COMUN + /* wgsl */`
@group(1) @binding(0) var<uniform> B: Ce;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) o: vec3f, @location(3) c: vec4f, @location(4) m: vec2f };
@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec4f) -> V { var v: V; v.p = (B.a * vec4f(p, 1.)).xyz; v.n = (B.a * vec4f(n, 0.)).xyz; v.o = p; v.c = c; v.s = M.vp * vec4f(v.p, 1.); v.m = vel(v.p, (B.b * vec4f(p, 1.)).xyz); return v; }
@vertex fn vsSol(@location(0) p: vec3f) -> @builtin(position) vec4f { return M.solVP * B.a * vec4f(p, 1.); }
fn ru(p: vec3f) -> vec4f { return textureSampleLevel(tRui, sRep, p, 0.); }
fn alt(p: vec3f, f: f32) -> f32 { let a = ru(p * f); return a.b * .6 + a.a * .4; }
fn relieve(N: vec3f, o: vec3f, f: f32, k: f32) -> vec4f { let e = .02 / f; let h = alt(o, f); let g = (vec3f(alt(o + vec3f(e, 0., 0.), f), alt(o + vec3f(0., e, 0.), f), alt(o + vec3f(0., 0., e), f)) - h) / .02; return vec4f(normalize(N - (B.a * vec4f(g, 0.)).xyz * k / B.t.w), h); }
fn abajo(N: vec3f) -> vec3f { let c = cielo(normalize(vec3f(N.x, max(N.y, .05) + .15, N.z)), 6.); return mix(vec3f(.16, .17, .09) * lum(ESOL) * .32, c, .5 + .5 * N.y); }
@fragment fn fs(v: V) -> Sale {
  let V0 = normalize(M.cam.xyz - v.p); let z = dot(v.p - M.cam.xyz, M.f.xyz); let S = M.sol.xyz; let N0 = normalize(v.n); var N = N0; let ma = i32(v.c.a + .5); let o = v.o; let lej = sat(2. - z / (B.t.w * 45.)); let so = solPared(v.p, N0, .0004, grano(v.s.xy)) * solDragon1(v.p + N0 * .06);
  let r = max(length(o.xy), .1); let q = vec2f(atan2(o.x, o.y) * 5., o.z); let ra = (B.a * vec4f(o.xy / r, 0., 0.)).xyz / B.t.w; let ta = (B.a * vec4f(o.y / r, -o.x / r, 0., 0.)).xyz / B.t.w; let ej = B.a[2].xyz / B.t.w;
  var b: vec3f; var ru2 = .4; var me = 1.; var oc = 1.; var gl = vec3f(0.); var mus = 0.;
  if (ma <= 1) {
    let e = .03; let h = grabado(q); let g = vec2f(grabado(q + vec2f(e, 0.)) - h, grabado(q + vec2f(0., e)) - h) / e; let si = select(1., -1., ma == 1); let en = select(0., 1., o.z > .4 && o.z < 9.);
    let a1 = relieve(N, o, .16, .10 * lej); let a2 = relieve(a1.xyz, o + 3., .9, .05 * lej); let ab = relieve(a2.xyz, o * vec3f(1., 1., .3) + 7., 2.6, .02 * lej); N = normalize(ab.xyz - (ta * g.x + ej * g.y) * .11 * en * lej);      // abolladuras, picado y arañazos
    // lo que sobresale está pulido por el roce; en los huecos se queda el verdín
    let pul = sat(h * en * 1.1 + (a2.w - .5) * 1.6 + (a1.w - .5) * .9 + .30 + .5 * smoothstep(.5, .0, o.z)); let hondo = sat(1. - pul) * smoothstep(.47, .60, alt(o + 11., .11) * .7 + ab.w * .3);
    b = mix(vec3f(.21, .105, .042), vec3f(.95, .57, .21), pul * pul); b = mix(b, vec3f(.11, .23, .17), hondo * .7); ru2 = mix(.52, .24, pul) + hondo * .3; me = 1. - hondo * .7; oc = mix(.55, 1., sat(a2.w * 1.4)) * mix(1., .75, en * (1. - h) * smoothstep(.2, .8, length(g) * .2));
    mus = smoothstep(.10, .45, v.c.g + (a2.w - .5) * .5); if (ma == 1) { let f = o.z / 12.; oc *= mix(.75, .10, smoothstep(0., .35, f)); let pa = .5 + .5 * sin(q.x * .8 - o.z * .9 + B.t.x * 2.4); gl = mix(vec3f(1., .46, .12), B.col[i32(pa * 2.9 + 3.)].rgb * 1.4, .35) * (.35 + .9 * pa * pa) * smoothstep(0., .5, f) * (.6 + 1.6 * f) * B.t.z; }
  } else if (ma == 2) { let a = relieve(N, o, .8, .05 * lej); N = a.xyz; b = v.c.rgb * mix(.35, 1.1, smoothstep(.35, .6, a.w)); ru2 = .26 + .2 * a.w; }
  else { let a = relieve(N, o * vec3f(1., 1., .6), .5, .07 * lej); let a2 = relieve(a.xyz, o, 2.2, .018 * lej); N = a2.xyz; let w = abs(o.z - ${CORREA} - .10 * sin(atan2(o.x, o.y) * 3.)); let co = smoothstep(.06, .03, abs(w - .80)); let pt = smoothstep(.30, .22, abs(fract(q.x * 2.4) - .5)); b = v.c.rgb * (.35 + 1.5 * a.w * a.w + .4 * a2.w) + vec3f(.07, .035, .015) * smoothstep(.55, .75, a.w); b = mix(b, vec3f(.55, .42, .24), co * pt); b = mix(b, b * .4, co * (1. - pt)); me = 0.; ru2 = .52; mus = smoothstep(.15, .5, musgoso(o, N0)); }
  if (mus > 0.) { let a = relieve(N0, o, 2.2, .30 * lej); let p = alt(o, .7); let bm = mix(vec3f(.045, .075, .012), vec3f(.30, .29, .045), sat(a.w * 1.5 - .35 + (p - .5))); b = mix(b, bm, mus); N = normalize(mix(N, a.xyz, mus)); me *= 1. - mus; ru2 = mix(ru2, .95, mus); oc = mix(oc, .35 + .9 * a.w, mus); }
  let nv = sat(dot(N, V0)); let nl = sat(dot(N, S)); let F0 = mix(vec3f(.04), b, me); ru2 = asienta(ru2, dpdx(N), dpdy(N));
  var c = b * (1. - me) * (abajo(N) * oc + ESOL * nl * so); c += brillo(N, V0, S, ru2, F0) * ESOL * PI * so * mix(1., .2, mus);
  let R = reflect(-V0, N); c += mix(abajo(R), cielo(normalize(vec3f(R.x, abs(R.y) + .05, R.z)), 1.5 + ru2 * 6.), sat(R.y * 1.5 + .6)) * entorno(F0, ru2, nv) * oc * mix(1., .25, mus); c += b * me * ESOL * nl * so * .22; c += b * (abajo(N) + ESOL * so * .3) * pow(1. - nv, 3.) * mus * .8;
  c += gl * (b * 2. + .06); return Sale(vec4f(conBruma(c, v.s.xy * M.tam.zw, z), 1.), vec4f(v.m, 0., 1.));
}
fn musgoso(o: vec3f, N: vec3f) -> f32 { return sat((alt(o, .12) - .52) * 5.) * sat(o.y * .3 - .6); }`;

// Los hilos del remolino: salen de la boca, giran por la pared y se hunden hasta la luz del fondo. Suman luz, no tapan.
const REMOLINO = PINTADO + COMUN + /* wgsl */`
@group(2) @binding(0) var<uniform> B: Ce;
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f, @location(1) c: vec3f, @location(2) z: f32, @location(3) @interpolate(flat) k: f32 };
fn hilo(i: u32, u: f32, t: f32) -> vec3f {
  let a = azar(i + 31u); let b = azar(i + 811u); let fu = a.x * a.x; let z = mix(-7. * fu * step(.45, a.y) - .2, 12.2, u); let de = sat(z / 12.); let fe = max(-z, 0.);
  let r = mix(4.75 - 1.3 * b.x, .35 + .5 * b.y, pow(de, 1.25)) - fe * (.16 + .3 * b.z) + .22 * sin(z * 1.3 + t * 2. + b.w * 9.); let g = a.z * 6.2832 + z * (.34 + .16 * b.x) * (1. + de * 1.6) - t * (.55 + .5 * b.y);
  return vec3f(cos(g) * r, sin(g) * r - fe * fe * .035 + fe * .15 * sin(t * 1.4 + b.x * 9.), z);
}
@vertex fn vs(@builtin(vertex_index) k: u32, @builtin(instance_index) i: u32) -> V {
  let u = f32(k >> 1u) / ${TRAMO}.; let la = f32(k & 1u) * 2. - 1.; let t = B.t.x; let b = azar(i + 811u); let a = azar(i + 5u); let o = hilo(i, u, t); let p = (B.a * vec4f(o, 1.)).xyz; let d = (B.a * vec4f(hilo(i, u + .01, t) - o, 0.)).xyz; let vi = p - M.cam.xyz; let x = normalize(cross(d, vi) + 1e-5); var v: V; v.z = dot(vi, M.f.xyz);
  let an = (.018 + .10 * b.w * b.w * b.w) * B.t.w; let px = max(an, v.z * M.u.w * 1.3 / M.tam.y); v.s = M.vp * vec4f(p + x * la * px, 1.); v.q = vec2f(la, u); v.k = f32(i);
  let pul = pow(.5 + .5 * sin(u * (9. + 10. * a.x) - t * (3. + 3. * a.y) + a.z * 6.3), 5.); let col = mix(vec3f(1., .50, .13), B.col[i32(a.w * 5.99)].rgb * 1.5 + .04, step(.42, b.z)); v.c = col * (.35 + 3.2 * pul) * an / px * smoothstep(0., .22, u) * smoothstep(1., .9, u) * B.t.z; return v;
}
@fragment fn fs(v: V) -> Sale { let ze = zEscena(v.s.xy); let de = select(sat((ze - v.z) * 4.), 1., textureLoad(tPro, vec2i(v.s.xy), 0) <= 0.); let f = exp(-v.q.x * v.q.x * 3.) * de; return Sale(vec4f(v.c * f, 0.), vec4f(0.)); }
// la luz del fondo y las motas que se traga
@vertex fn vsMota(@builtin(vertex_index) k: u32, @builtin(instance_index) i: u32) -> V {
  let c = vec2f(f32(k & 1u), f32(k >> 1u)) * 2. - 1.; let a = azar(i + 4001u); let b = azar(i + 9001u); var o: vec3f; var ta: f32; var v: V; let t = B.t.x;
  if (i == 0u) { o = vec3f(0., 0., 10.4); ta = 5.4; v.c = vec3f(1., .52, .17) * 1.9; } else if (i == 1u) { o = vec3f(0., 0., 11.6); ta = 1.9; v.c = vec3f(1., .80, .50) * 9.; }
  else { let u = fract(a.x + t * (.05 + .10 * a.y)); let z = mix(-9., 12., u); let de = sat(z / 12.); let r = mix(1. + 4. * b.x, .3, de * de); let g = a.z * 6.28 + z * .4 - t * .6; o = vec3f(cos(g) * r, sin(g) * r + max(-z, 0.) * .1 * sin(t + b.y * 9.), z); ta = .02 + .05 * b.z * b.z; v.c = mix(vec3f(1., .55, .18), B.col[i % 6u].rgb, step(.7, b.w)) * (2. + 10. * a.w * a.w) * smoothstep(0., .15, u); }
  let p = (B.a * vec4f(o, 1.)).xyz; v.z = dot(p - M.cam.xyz, M.f.xyz); let px = max(ta * B.t.w, v.z * M.u.w * 1.2 / M.tam.y); v.c *= pow(ta * B.t.w / px, 2.) * B.t.z; v.s = M.vp * vec4f(p + (M.r.xyz * c.x + M.u.xyz * c.y) * px, 1.); v.q = c; v.k = f32(i); return v;
}
@fragment fn fsMota(v: V) -> Sale { let l = length(v.q); if (l > 1.) { discard; } let ze = zEscena(v.s.xy); let gr = v.k < 1.5; let de = select(sat((ze - v.z) / select(.1, 2., gr) + select(0., 1., gr)), 1., textureLoad(tPro, vec2i(v.s.xy), 0) <= 0.); let f = pow(1. - l, 2.) * (1. + l) * de; return Sale(vec4f(v.c * f, 0.), vec4f(0.)); }`;

let hecho = null;      // la forma sale una vez y vale para todas las veces que se monte
const forma3d = () => (hecho ??= malla(cuerpo, { lo: [-6.6, -6.4, -0.5], hi: [6.6, 6.8, 14.9], paso: 0.15, color: tinte }));

export async function creaCencerro(k, { pos = [0, 0, 0], giro = 0, radio = 5, luz = 1 } = {}) {
  const m = forma3d(), e = radio / 5, U = GPUBufferUsage, D = new Float32Array(60), u = k.bufer(D, U.UNIFORM), vb = k.bufer(m.datos, U.VERTEX), ib = k.bufer(m.indices, U.INDEX), f4 = (shaderLocation, offset, format) => ({ shaderLocation, offset, format }), buffers = [{ arrayStride: 40, attributes: [f4(0, 0, 'float32x3'), f4(1, 12, 'float32x3'), f4(2, 24, 'float32x4')] }];
  const L = k.forma('b', 3), g = k.grupo(L, [u]), capa = k.capa(k.L0, L), encima = k.capa(k.L0, k.Lpin, L);
  const [p, pS, pH, pM] = await Promise.all([k.pinta(CUERPO, capa, { n: 'cencerro', pro: true, cara: 'back', buffers }), k.pinta(CUERPO, capa, { n: 'cencerro, sombra', vs: 'vsSol', sin: 1, pro: true, buffers }), k.pinta(REMOLINO, encima, { n: 'remolino', tira: true, mezcla: true }), k.pinta(REMOLINO, encima, { n: 'motas del remolino', vs: 'vsMota', fs: 'fsMota', tira: true, mezcla: true })]);
  let golpe = [-99, 0], ahora = 0, puesto = false; const matriz = (t, a) => { const s = t - golpe[0], v = s >= 0 && s < 3 ? golpe[1] * exp(-s * 2.2) : 0, x = 0.012 * v * sin(s * 61), z = 0.016 * v * sin(s * 47), c = cos(giro) * e, n = sin(giro) * e; D.set([c, z * e, -n, 0, -z * c + x * n, e, z * n + x * c, 0, n, -x * e, c, 0, ...pos, 1], a); };
  for (let i = 0; i < 6; i++) D.set(LANA[i], 36 + i * 4); matriz(0, 0); matriz(0, 16); D.set([0, 0, luz, e], 32); k.G.queue.writeBuffer(u, 0, D);
  const dibuja = (q, pp) => { q.setPipeline(pp); q.setBindGroup(1, g); q.setVertexBuffer(0, vb); q.setIndexBuffer(ib, 'uint32'); q.drawIndexed(m.indices.length); };
  { const en = k.G.createCommandEncoder(); for (const s of k.sombras || []) { const q = en.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: s.vista, depthLoadOp: 'load', depthStoreOp: 'store' } }); q.setBindGroup(0, s.g0); dibuja(q, pS); q.end(); } k.G.queue.submit([en.finish()]); }
  const lejos = (f, a) => { const d = [0, 1, 2].map((i) => pos[i] - f.cam.pos[i]), z = d[0] * f.cam.f[0] + d[1] * f.cam.f[1] + d[2] * f.cam.f[2]; return z < -18 * e || largo(...d) > a; };
  return {
    nombre: 'cencerro', toca(fuerza = 1) { golpe = [ahora, fuerza]; },
    prepara(f) { ahora = f.t; matriz(f.t, 0); matriz(puesto && !f.corte ? f.tAnt : f.t, 16); puesto = true; D.set([f.t, f.tAnt, luz, e], 32); k.G.queue.writeBuffer(u, 0, D); },
    opaco(q, f) { if (lejos(f, 420)) return; dibuja(q, p); f.cuenta(m.indices.length / 3); },
    agua(q, f) { if (lejos(f, 260)) return; q.setBindGroup(2, g); q.setPipeline(pH); q.draw((TRAMO + 1) * 2, HILOS); q.setPipeline(pM); q.draw(4, MOTAS); },
  };
}
