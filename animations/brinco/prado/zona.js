// El prado de lana: ladera tejida, matas de hebra, pinos de fieltro, muros, casetas y almiares; el cencerro es del túnel. La forma, en forma.js.
import { v } from '../../../motor/webgpu/mates.js';
import { CIELO } from '../../../motor/webgpu/mundo/cielo.wgsl.js';
import { creaFormas, pone, QUIETA, LUZ } from '../formas.js';
import { creaCencerro } from '../tunel/cencerro.js';
import { creaCosas, creaHilos, SOL_BOLA } from '../cosas/index.js';
import { creaMadejas } from '../cosas/ovillos.js';
import { creaGiganta } from '../cosas/giganta.js';
import { creaCarrera } from '../cosas/carrera.js';
import { siembra } from '../cosas/prado.js';
import { alto, camino, BARRANCO, LARGO, partes, cencerro, forma } from './forma.js';

const L = v.norma([-0.55, 0.62, 0.42]), X = v.norma([L[2], 0, -L[0]]), Y = v.cruz(L, X), SOL = [7.6, 6.3, 4.5], EXPO = 0.72;
const azar = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gira = (q, m) => { const [a, b, c, d] = q; return [[1 - 2 * (b * b + c * c), 2 * (a * b + c * d), 2 * (a * c - b * d)], [2 * (a * b - c * d), 1 - 2 * (a * a + c * c), 2 * (b * c + a * d)], [2 * (a * c + b * d), 2 * (b * c - a * d), 1 - 2 * (a * a + b * b)]].reduce((o, e, i) => { o.set(e.map((x) => x * m[i]), i * 4); return o; }, new Float32Array(16)); };
const tumba = (pos, q, tam) => { const m = gira(q, tam); m[12] = pos[0]; m[13] = pos[1]; m[14] = pos[2]; m[15] = 1; return m; };
const eje = ([x, y, z], a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };

const SUELO = SOL_BOLA + LUZ + /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) l: f32 };
@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) l: f32) -> V { return V(M.vp * vec4f(p, 1.), p, n, l); }
@vertex fn vsSol(@location(0) p: vec3f) -> @builtin(position) vec4f { return M.solVP * vec4f(p, 1.); }
@fragment fn fs(v: V) -> Sale {
  let N0 = normalize(v.n); let z = dot(v.p - M.cam.xyz, M.f.xyz); let V0 = normalize(M.cam.xyz - v.p);
  let r1 = textureSampleLevel(tRui, sRep, v.p / 41., 0.); let r2 = textureSampleLevel(tRui, sRep, v.p / 9., 0.); let r3 = textureSampleLevel(tRui, sRep, v.p / 1.7, 0.);
  // el punto de jersey, por vueltas a lo ancho; en lo muy empinado se teje de lado
  let q = select(v.p.xz * 3.4, vec2f(v.p.x + v.p.z, v.p.y * 1.3) * 2.6, N0.y < .55); let fw = max(length(fwidth(q)), .0001); let k = smoothstep(.7, .18, fw); let u = punto(q); let hebra = fract(sin(dot(floor(q), vec2f(12.99, 78.2))) * 43758.5);
  let verde = mix(vec3f(.075, .20, .025), vec3f(.20, .31, .04), smoothstep(.35, .65, r1.b)); let ocre = vec3f(.42, .29, .07);
  var c = mix(verde, ocre, smoothstep(.55, .72, r2.b) * .55); c = mix(c, vec3f(.05, .11, .035), smoothstep(.5, .7, r2.a) * .5);
  let senda = smoothstep(6.5, 4.6, v.l + (r2.b - .5) * 2.6 + (r3.b - .5)) * step(v.p.z, 596.); c = mix(c, vec3f(.50, .35, .19), senda);
  let roca = smoothstep(.72, .5, N0.y + (r3.b - .5) * .2); c = mix(c, mix(vec3f(.17, .15, .14), vec3f(.34, .29, .24), r3.a), roca);
  c *= mix(1., .72 + hebra * .56, k) * mix(1., .38 + .85 * u.z, k); var N = normalize(N0 + vec3f(u.x, 0., u.y) * -.55 * k + (vec3f(r3.b, r3.a, r2.a) - .5) * .35);
  let so = solPared(v.p, N0, .0004, grano(v.s.xy)) * solDragon1(v.p + N0 * .05) * solBola(v.p); let dif = sat((dot(N, M.sol.xyz) + .25) / 1.25);
  var L = c * (deDonde(N) * tapaBola(v.p, N0) * mix(1., .55 + .5 * u.z, k) + ESOL * dif * so); L += c * pow(1. - sat(dot(N0, V0)), 4.) * (deDonde(N0) + ESOL * so * .25) * .8;
  return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.p), 0., 1.));
}`;
// Cielo y sierra de fieltro: cuatro cordales por capas, con nieve arriba y calima entre uno y otro
const FONDO = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), q); }
fn ru(p: vec3f) -> f32 { return textureSampleLevel(tRui, sRep, p, 0.).b; }
fn carena(q: vec3f) -> f32 { var a = .5; var s = 0.; var p = q; var w = 1.; for (var i = 0; i < 5; i++) { var n = 1. - abs(ru(p) - .5) * 4.2; n = max(n, 0.); n *= n * w; w = clamp(n * 1.6, 0., 1.); s += n * a; a *= .52; p = p * 2.03 + .17; } return s; }
fn cordal(a: f32, s: f32) -> f32 { let q = vec3f(cos(a) * s, 0., sin(a) * s); return carena(q * .10 + s * .37) * .55 + ru(q * .21 + s) * .75 + carena(q * .33) * .16 - .1; }
@fragment fn fs(v: V) -> Sale {
  let d = normalize(M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w); let p = M.cam.xyz + d * 60000.; var c = cielo(vec3f(d.x, max(d.y, 0.), d.z), 0.); let a = atan2(d.z, d.x); let y = d.y / max(length(d.xz), .001);
  let calima = cielo(normalize(vec3f(d.x, .06, d.z)), 5.);
  for (var i = 0; i < 4; i++) { let f = f32(i); let s = 1.7 + f * 1.1; let t = (.30 - f * .055) * cordal(a, s) + .10 - f * .025;
    if (y < t) {      // la ladera: el mismo relieve leído en ángulo y altura, para sacar aristas y canales que bajan
      let o = vec3f(a * 1.9 + f, (y - t) * 1.5, f * .31); let e = .012; let h = carena(o); let g = vec2f(carena(o + vec3f(e, 0., 0.)) - h, carena(o + vec3f(0., e, 0.)) - h) / e;
      let N = normalize(vec3f(-cos(a), 1., -sin(a)) + vec3f(-sin(a), 0., cos(a)) * clamp(-g.x * .30, -1.6, 1.6) + vec3f(0., clamp(-g.y * .12, -.7, .7), 0.)); let nieve = smoothstep(.13, .17, y + (h - .4) * .06) * smoothstep(.12, .42, N.y) * step(f, 2.5);
      let b = mix(mix(vec3f(.17, .16, .19), vec3f(.05, .085, .05), f / 3.) * (.6 + h * .8), vec3f(.80, .84, .92), nieve); let lu = b * (cielo(vec3f(0., 1., 0.), 6.) * 1.1 + ESOL * sat(dot(N, M.sol.xyz) + .1)); c = mix(lu, calima, clamp(.42 - f * .08 + smoothstep(.12, .0, y) * .3, 0., .8)); } }
  return Sale(vec4f(c, 1.), vec4f(vel(p, p), 0., 1.));
}`;

function malla() {
  const xs = [], zs = []; for (let x = -24; x <= 24; x += 0.5) xs.push(x); for (let x = 25.5, d = 1.5; x < 170; d *= 1.09, x += d) { xs.push(x); xs.unshift(-x); }
  for (let z = -60; z < LARGO + 90; z += z > -8 && z < LARGO + 4 ? (z > BARRANCO[0] - 3 && z < BARRANCO[1] + 3 ? 0.25 : 0.5) : 2) zs.push(z);
  const n = xs.length, V = new Float32Array(n * zs.length * 7), I = new Uint32Array((n - 1) * (zs.length - 1) * 6); let o = 0, i = 0;
  for (const z of zs) for (const l of xs) { const c = camino(z), x = c + l, e = 0.2, dx = (alto(x + e, z) - alto(x - e, z)) / (2 * e), dz = (alto(x, z + e) - alto(x, z - e)) / (2 * e), k = Math.hypot(dx, 1, dz); V.set([x, alto(x, z), z, -dx / k, 1 / k, -dz / k, Math.abs(l)], o); o += 7; }
  for (let b = 0; b < zs.length - 1; b++) for (let a = 0; a < n - 1; a++) { const p = b * n + a; I.set([p, p + n, p + 1, p + 1, p + n, p + n + 1], i); i += 6; }
  return { V, I };
}

function briznas() {
  const l = [], r = azar(7), pon = (que, m, color, tipo = 'lana', lejos) => l.push({ que, m, color, tipo, lejos }), varia = (c, k = 0.3) => { const f = 1 - k / 2 + r() * k; return c.map((x) => x * f); };
  // matas de hebra y flores: tupidas junto a la senda
  for (let i = 0; i < 30000; i++) { const z = -12 + r() * (LARGO + 30), la = (r() < 0.5 ? -1 : 1) * (2 + r() ** 1.7 * 24), x = camino(z) + la; if (z > BARRANCO[0] - 1.2 && z < BARRANCO[1] + 1.2) continue; const y = alto(x, z), h = 0.14 + r() * 0.3 + Math.min(0.2, Math.abs(la) * 0.02), t = eje(v.norma([r() - 0.5, 0, r() - 0.5]), 0.1 + r() * 0.5); pon('brizna', tumba([x, y - 0.03, z], t, [0.045, h, 0.045]), varia(r() < 0.2 ? [0.40, 0.30, 0.06] : [0.13, 0.27, 0.04], 0.7), 'lana', 55); }
  return l;
}
const libre = (x, z, m) => forma.cajas.every((c) => x < c.min[0] - m || x > c.max[0] + m || z < c.min[2] - m || z > c.max[2] + m);

export const zona = (juego, base) => ({
  id: 'prado', base,
  async carga() {
    const lados = [X, Y, L].map((e) => { const p = [-85, 85].flatMap((x) => [-50, LARGO + 45].flatMap((z) => [-105, 50].map((y) => v.punto(e, [x, y, z])))); return [Math.min(...p), Math.max(...p)]; });
    return { plano: QUIETA, solar: { X, Y, L, x: lados[0], y: lados[1], z: lados[2] }, esol: SOL, lejos: 700, diafragma: [[0, EXPO], [1, EXPO]], densidad: 'fn densidad(p: vec3f) -> f32 { return .0009 + .006 * exp(-max(p.y + 100., 0.) / 9.); }' };
  },
  async monta(k) {
    const { G, HDR } = k, T = GPUTextureUsage, U = GPUBufferUsage, cw = 1024, t = k.tex(cw, cw / 2, HDR, T.TEXTURE_BINDING | T.STORAGE_BINDING | T.RENDER_ATTACHMENT, { niveles: 9 }), s = G.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat', magFilter: 'linear', minFilter: 'linear' });
    const { V, I } = malla(), bV = k.bufer(V, U.VERTEX), bI = k.bufer(I, U.INDEX), buffers = [{ arrayStride: 28, attributes: [[0, 0, 'float32x3'], [1, 12, 'float32x3'], [2, 24, 'float32']].map(([shaderLocation, offset, format]) => ({ shaderLocation, offset, format })) }];
    const [cCie, pFon, pSue, pSol] = await Promise.all([G.createComputePipelineAsync({ layout: 'auto', compute: { module: k.modulo(CIELO, 'cielo del prado') } }), k.pinta(FONDO, k.capa(k.Lbase), { n: 'sierra', pro: 'mira' }), k.pinta(SUELO, k.capa(k.L0), { n: 'prado', pro: 'si', buffers }), k.pinta(SUELO, k.capa(k.L0), { n: 'prado sombra', vs: 'vsSol', sin: 1, pro: 'si', buffers })]);
    for (let y = 0; y < cw / 2; y += 256) for (let x = 0; x < cw; x += 256) { const e = G.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(cCie); q.setBindGroup(0, k.grupo(cCie.getBindGroupLayout(0), [t.createView({ mipLevelCount: 1 }), k.ruido, s, k.bufer(new Float32Array([...L, 0, ...SOL, 26, 0.5, 1.6, 0, 0, x, y, 0, 0]), U.UNIFORM)])); q.dispatchWorkgroups(32, 32); q.end(); G.queue.submit([e.finish()]); await G.queue.onSubmittedWorkDone(); }
    k.niveles(t, HDR, 9); k.pon('cielo', t);
    const dibuja = (q, p) => { q.setPipeline(p); q.setVertexBuffer(0, bV); q.setIndexBuffer(bI, 'uint32'); q.drawIndexed(I.length); };
    { const e = G.createCommandEncoder(); for (const x of k.sombras) { const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: x.vista, depthLoadOp: 'load', depthStoreOp: 'store' } }); q.setBindGroup(0, x.g0); dibuja(q, pSol); q.end(); } G.queue.submit([e.finish()]); }
    const { cosas, cuerdas } = siembra({ alto, camino, libre, LARGO, partes, hueco: BARRANCO });
    const [ad, ma, gi, ca, co, cu, bicho, cen] = await Promise.all([creaFormas(k, { fijas: briznas() }), creaMadejas(k, juego, { sitios: forma.madejas }), creaGiganta(k, juego, { suelo: alto }), creaCarrera(k, juego, forma), creaCosas(k, { fijas: cosas }), creaHilos(k, { tope: cuerdas.length, nudos: 8, trozos: 14, lados: 5 }), juego.brinco(k), creaCencerro(k, { pos: [cencerro.pos[0], cencerro.pos[1] + 2.6, cencerro.pos[2] - 2], radio: 5 })]);
    cu.pon(cuerdas); const { sombra: _, ...vallas } = cu;
    return [bicho, ma, gi, ca, co, vallas, ad, cen, { opaco(q, f) { dibuja(q, pSue); f.cuenta(I.length / 3); q.setPipeline(pFon); q.setBindGroup(0, f.gBase); q.draw(3); } }];
  },
});
