// Banco de pruebas del mundo grande, mientras llega el núcleo común de motor/webgpu/: enciende la gráfica, pone cielo, aire, dragón, suavizado y revelado, y llama al mundo como a cualquier pieza.
// Cuando el núcleo esté, este fichero sobra.
import { camara, plana, trs, mult, v } from '../../animations/dragon/motor/mates.js';
import { COMUN, RUIDO, OLAS, REDUCE } from '../../animations/dragon/motor/comun.wgsl.js';
import { POSE, DRAGON, PINTADO } from '../../animations/dragon/motor/escena.wgsl.js';
import { MEMORIA, BAJA, SUBE, REVELA } from '../../animations/dragon/motor/acabado.wgsl.js';
import { dragon as abreDragon } from '../../animations/dragon/motor/carga.js';
import { creaMundo } from '../../motor/webgpu/mundo/index.js';

const HDR = 'rgba16float', MOV = 'rg16float', PRO = 'depth32float';
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
// lo mismo que COMUN, con sol y aire por zona. La sombra de la montaña sale del mapa del mundo.
const quita = (s, ...n) => n.reduce((a, f) => { const i = a.indexOf(`fn ${f}(`); if (i < 0) return a; let j = a.indexOf('{', i), h = 0; do { if (a[j] === '{') h++; if (a[j] === '}') h--; j++; } while (h); return a.slice(0, i) + a.slice(j); }, s);
const COM = quita(COMUN, 'bruma', 'conBruma', 'solMontana', 'solMontana1').replace(/const ESOL = [^;]*;/, '').replace(/(jit: vec4f,[^\n]*\n)/, '$1  esol: vec4f, aire: vec4f, tinte: vec4f, caja: vec4f,\n') + /* wgsl */`
@group(0) @binding(11) var tSuelo: texture_2d<f32>;
fn conBruma(c: vec3f, uv: vec2f, z: f32) -> vec3f {      // aire más denso abajo, azul por lejanía y encendido hacia el sol
  let q = uv * vec2f(2., -2.) + vec2f(-1., 1.); let d0 = M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w; let l = length(d0); let d = d0 / l; let s = z * l; let H = M.aire.y; let k = d.y / H * s; let y0 = max(M.cam.y, 0.);
  let dens = M.aire.x * exp(-y0 / H) * s * select((1. - exp(-k)) / k, 1., abs(k) < 1e-3); let ex = exp(-(dens * vec3f(1., 1.05, 1.12) + s * vec3f(4e-6, 9e-6, 2.1e-5))); let mu = sat(dot(d, M.sol.xyz));
  let lejos = cielo(normalize(vec3f(d.x, max(d.y, 0.) + .035, d.z)), 5.); return c * ex + (lejos * M.tinte.rgb + M.esol.xyz * (pow(mu, 8.) * .10 + pow(mu, 40.) * .2)) * (1. - ex);
}
fn bruma(uv: vec2f, z: f32) -> vec4f { return vec4f(0., 0., 0., 1.); }
fn solMontana1(p: vec3f) -> f32 { let q = (p.xz - M.caja.xy) / M.caja.z; return smoothstep(-3., 5., p.y - textureSampleLevel(tSuelo, sFij, q, 0.).x); }
fn solMontana(p: vec3f, r: f32, g: f32) -> f32 { return solMontana1(p); }
`;
const conSol = (s) => s.replace(/\bESOL\b/g, 'M.esol.xyz').replace(/const LEJOS = [^;]*;/, 'const LEJOS = 20000.;');

// Cielo de cada zona: aire de verdad (azul y halo) y nubes en volumen, pintado una vez a tiras.
const CIELO = /* wgsl */`
struct Z { sol: vec4f, col: vec4f, nub: vec4f, tira: vec4f };
@group(0) @binding(0) var sale: texture_storage_2d<rgba16float, write>; @group(0) @binding(1) var ruido: texture_3d<f32>; @group(0) @binding(2) var s: sampler; @group(0) @binding(3) var<uniform> U: Z;
const PI = 3.14159265; const RT = 6360e3; const RA = 6420e3; const BR = vec3f(5.8e-6, 13.5e-6, 33.1e-6); const BM = 7e-6;
fn sale_(o: vec3f, d: vec3f, r: f32) -> f32 { let b = dot(o, d); return -b + sqrt(max(b * b - dot(o, o) + r * r, 0.)); }
fn hg(m: f32, g: f32) -> f32 { return (1. - g * g) / (4. * PI * pow(1. + g * g - 2. * g * m, 1.5)); }
fn aire(d: vec3f, tope: f32) -> array<vec3f, 2> {
  let o = vec3f(0., RT + 200., 0.); let l = min(sale_(o, d, RA), tope); let n = 20; var r = vec3f(0.); var m = vec3f(0.); var pr = 0.; var pm = 0.; let L = U.sol.xyz;
  for (var i = 0; i < n; i++) { let a = f32(i) / f32(n); let b = f32(i + 1) / f32(n); let t0 = a * a * l; let t1 = b * b * l; let p = o + d * (t0 + t1) * .5; let y = length(p) - RT; let dr = exp(-y / 8000.) * (t1 - t0); let dm = exp(-y / 1200.) * (t1 - t0); pr += dr; pm += dm; let q = sale_(p, L, RA); var sr = 0.; var sm = 0.; for (var j = 0; j < 6; j++) { let w = p + L * q * (f32(j) + .5) / 6.; let h = max(length(w) - RT, 0.); sr += exp(-h / 8000.) * q / 6.; sm += exp(-h / 1200.) * q / 6.; } let e = exp(-(BR * (pr + sr) + BM * 1.1 * (pm + sm))); r += dr * e; m += dm * e; }
  let mu = dot(d, L); return array<vec3f, 2>((r * BR * 3. / (16. * PI) * (1. + mu * mu) + m * BM * hg(mu, .76) + r * BR * .03), exp(-(BR * pr + BM * 1.1 * pm)));
}
fn f3(p: vec3f) -> f32 { let a = textureSampleLevel(ruido, s, p, 0.); let b = textureSampleLevel(ruido, s, p * 3.1 + .3, 0.); let c = textureSampleLevel(ruido, s, p * 9.7 + .7, 0.); return a.b * .55 + a.a * .25 + b.a * .16 + c.a * .07; }
fn nube(p: vec3f) -> f32 { let h = (p.y - 1500.) / 1500.; if (h < 0. || h > 1.) { return 0.; } let co = textureSampleLevel(ruido, s, vec3f(p.xz / 31000., .37), 0.).b; let u = U.nub.x + (co - .5) * .55; let f = f3(p / vec3f(9200., 7400., 9200.)); return max(f - (1. - u) * .92 - h * h * .22 - (1. - smoothstep(0., .12, h)) * .2, 0.) * .05; }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = vec2f(textureDimensions(sale)); let i = g.xy + vec2u(U.tira.xy); let uv = (vec2f(i) + .5) / n; let a = (uv.x - .5) * 2. * PI; let b = uv.y * PI; var d = vec3f(cos(a) * sin(b), cos(b), sin(a) * sin(b)); let L = U.sol.xyz; let bajo = d.y < 0.; d = normalize(vec3f(d.x, max(d.y, .004), d.z)); let mu = dot(d, L);
  let ai = aire(d, 1e9); var c = ai[0] * U.col.w; c += U.col.rgb * (smoothstep(.99994, .99998, mu) * 260. + pow(max(mu, 0.), 900.) * 5.) * select(1., 0., bajo);
  if (!bajo && d.y > .02) {
    let t0 = 1500. / d.y; let t1 = min(3000. / d.y, t0 + 14000.); let N = 44; let dt = (t1 - t0) / f32(N); var T = 1.; var l = vec3f(0.); let j = fract(52.9829189 * fract(dot(vec2f(i), vec2f(.06711056, .00583715)))); var dm = 0.;
    for (var k = 0; k < N; k++) { let p = d * (t0 + dt * (f32(k) + j)); let q = nube(p); if (q > 1e-5) { var o = 0.; for (var m = 0; m < 5; m++) { o += nube(p + L * (90. + 210. * f32(m) + 60. * f32(m * m))) * (150. + 110. * f32(m)); } let ph = hg(mu, .72) * .75 + hg(mu, -.2) * .35; let lz = U.col.rgb * PI * ph * (exp(-o) + .28 * exp(-o * .22)) * 1.25 * (1. - .7 * exp(-q * 380.)) + vec3f(.42, .55, .8) * U.nub.y * (.55 + .45 * (p.y - 1500.) / 1500.); let e = exp(-q * dt); l += T * (1. - e) * lz; dm += T * (1. - e) * t0; T *= e; if (T < .01) { break; } } }
    if (T < .999) { let ve = aire(d, dm / max(1. - T, .001)); c = c * T + l * ve[1] + ve[0] * U.col.w * (1. - T) * 1.2; }
  }
  if (bajo) { c *= .55; } textureStore(sale, i, vec4f(max(c, vec3f(0.)), 1.));
}`;
const FONDO = /* wgsl */`
struct V { @builtin(position) s: vec4f, @location(0) q: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2. - 1.; return V(vec4f(q, 0., 1.), q); }
@fragment fn fs(v: V) -> Sale { let d = normalize(M.f.xyz + M.r.xyz * v.q.x * M.r.w + M.u.xyz * v.q.y * M.u.w); let p = M.cam.xyz + d * 60000.; return Sale(vec4f(cielo(vec3f(d.x, max(d.y, .0), d.z), 0.), 1.), vec4f(vel(p, p), 0., 1.)); }`;

export async function crea({ canvas, avisa = () => {}, ajustes = {}, escala = 0, dragonUrl, suelos }) {
  if (!navigator.gpu) throw new Error('Este navegador no tiene WebGPU');
  const ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }); if (!ad) throw new Error('WebGPU no encuentra tarjeta gráfica');
  const mide = ad.features.has('timestamp-query'), G = await ad.requestDevice({ requiredFeatures: mide ? ['timestamp-query'] : [] }); let vivo = true, fallos = 0; const errores = [];
  G.lost.then((i) => { if (vivo) avisa(`Se ha perdido la gráfica: ${i.message}`); vivo = false; }); G.addEventListener('uncapturederror', (e) => { errores.push(e.error.message); if (fallos++ < 8) { console.error(e.error.message); avisa(e.error.message.slice(0, 300)); } });
  const B = GPUBufferUsage, X = GPUTextureUsage, VF = 3, C = 4;
  const bufer = (d, uso) => { const b = G.createBuffer({ size: Math.ceil(d.byteLength / 4) * 4, usage: uso | B.COPY_DST }); G.queue.writeBuffer(b, 0, d.buffer || d, d.byteOffset || 0, d.byteLength); return b; };
  const modulo = (code, n) => G.createShaderModule({ code: conSol(code), label: n });
  const tex = (w, h, format, usage, mas = {}) => G.createTexture({ size: [w, h, mas.capas || 1], format, usage, mipLevelCount: mas.niveles || 1, dimension: mas.dim || '2d' });
  const que = { b: { buffer: {} }, r: { buffer: { type: 'read-only-storage' } }, t: { texture: {} }, a: { texture: { viewDimension: '2d-array' } }, v: { texture: { viewDimension: '3d' } }, p: { texture: { sampleType: 'depth' } }, s: { sampler: {} }, c: { sampler: { type: 'comparison' } }, z: { texture: { sampleType: 'unfilterable-float' } } };
  const forma = (s, vis) => G.createBindGroupLayout({ entries: s.split(' ').map((k, binding) => ({ binding, visibility: vis, ...que[k] })) });
  const grupo = (layout, r) => G.createBindGroup({ layout, entries: r.map((x, binding) => ({ binding, resource: x instanceof GPUBuffer ? { buffer: x } : x instanceof GPUTexture ? x.createView() : x })) });
  const sRep = G.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 4 }), sFij = G.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' }), sCmp = G.createSampler({ compare: 'greater-equal', magFilter: 'linear', minFilter: 'linear' });
  const reduce = {}; const niveles = (t, format, n, capas = 1) => { const p = (reduce[format] ??= G.createRenderPipeline({ layout: 'auto', vertex: { module: modulo(REDUCE) }, fragment: { module: modulo(REDUCE), targets: [{ format }] } })), e = G.createCommandEncoder(); for (let c = 0; c < capas; c++) for (let i = 1; i < n; i++) { const vista = (q) => t.createView({ dimension: '2d', baseMipLevel: q, mipLevelCount: 1, baseArrayLayer: c, arrayLayerCount: 1 }), q = e.beginRenderPass({ colorAttachments: [{ view: vista(i), loadOp: 'clear', storeOp: 'store' }] }); q.setPipeline(p); q.setBindGroup(0, G.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: vista(i - 1) }, { binding: 1, resource: sFij }] })); q.draw(3); q.end(); } G.queue.submit([e.finish()]); };
  const pila = (ims, format) => { const w = ims[0].width, h = ims[0].height, n = Math.floor(Math.log2(Math.max(w, h))) + 1, t = tex(w, h, format, X.TEXTURE_BINDING | X.COPY_DST | X.RENDER_ATTACHMENT, { capas: ims.length, niveles: n }); ims.forEach((im, i) => { G.queue.copyExternalImageToTexture({ source: im }, { texture: t, origin: [0, 0, i] }, [w, h]); im.close(); }); niveles(t, format, n, ims.length); return t; };
  const una = (code, r, ...n) => { const p = G.createComputePipeline({ layout: 'auto', compute: { module: modulo(code) } }), e = G.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(p); q.setBindGroup(0, grupo(p.getBindGroupLayout(0), r)); q.dispatchWorkgroups(...n); q.end(); G.queue.submit([e.finish()]); };
  const tRui = tex(128, 128, 'rgba8unorm', X.TEXTURE_BINDING | X.STORAGE_BINDING, { capas: 128, dim: '3d' }); una(RUIDO, [tRui], 32, 32, 32);
  const tOla = tex(512, 512, HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { niveles: 10 }); una(OLAS, [tOla.createView({ mipLevelCount: 1 })], 64, 64); niveles(tOla, HDR, 10);

  const L0 = forma('b s s c p p t v v t r t', VF | C), Lpin = forma('t p', 2), Lpose = forma('r r', 1), Ldra = forma('t t t b', 2), capa = (...l) => G.createPipelineLayout({ bindGroupLayouts: l });
  const PRE = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } }, PREV = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'zero' } };
  const pinta = (code, layout, o = {}) => { const m = modulo(COM + code, o.n); return G.createRenderPipelineAsync({ label: o.n, layout, vertex: { module: m, entryPoint: o.vs || 'vs', buffers: o.buffers || [] }, fragment: o.sin ? undefined : { module: m, entryPoint: 'fs', targets: [{ format: HDR, blend: o.mezcla && PRE }, { format: MOV, blend: o.mezcla && PREV }] }, primitive: { topology: o.tira ? 'triangle-strip' : 'triangle-list', cullMode: o.cara || 'none' }, depthStencil: o.pro ? { format: PRO, depthWriteEnabled: o.pro !== 'mira', depthCompare: o.pro === 'mira' ? 'greater-equal' : 'greater', ...(o.sin ? { depthBias: -2, depthBiasSlopeScale: -1.5 } : {}) } : undefined }); };
  const calcula = (code, layout, entryPoint = 'main', n = '') => G.createComputePipelineAsync({ layout, compute: { module: modulo(COM + code, n), entryPoint } });

  avisa('Preparando árboles y suelos');
  const mundo = await creaMundo({ G, L0, COMUN: COM, bufer, tex, pila, forma, grupo, modulo, pinta, calcula, capa }, { fotos: suelos, PINTADO, ajustes });
  avisa('Despertando al dragón');
  const nfC = 78, dr = dragonUrl && await abreDragon(dragonUrl, { fps: 30, clip: 'vuela', dragon: { pos: Array.from({ length: nfC }, () => [0, 0, 0]), quat: Array.from({ length: nfC }, () => [0, 0, 0, 1]) } });
  const uM = G.createBuffer({ size: 16 * 4 * 5 + 16 * 19, usage: B.UNIFORM | B.COPY_DST }), dM = new Float32Array(uM.size / 4), tDra = tex(1536, 1536, PRO, X.RENDER_ATTACHMENT | X.TEXTURE_BINDING), tNada = tex(1, 1, PRO, X.RENDER_ATTACHMENT | X.TEXTURE_BINDING), vNada = tex(1, 1, HDR, X.TEXTURE_BINDING, { dim: '3d' }), bHue = bufer(new Float32Array(4), B.STORAGE);
  let bDV, bDI, bHu, dH, gPose, pDra, pDraS;
  if (dr) {
    bDV = bufer(new Float32Array(dr.vb), B.STORAGE); bDI = bufer(dr.ib, B.INDEX); dH = new Float32Array(dr.nh * 12 * 3); bHu = bufer(dH, B.STORAGE); gPose = grupo(Lpose, [bDV, bHu]);
    [pDra, pDraS] = await Promise.all([pinta(POSE + DRAGON, capa(L0, Lpose, Ldra), { n: 'dragon', pro: 'si' }), pinta(POSE + DRAGON, capa(L0, Lpose, Ldra), { n: 'dragon sombra', vs: 'vsSol', sin: 1, pro: 'si' })]);
    const gris = (c) => { const t = tex(1, 1, 'rgba8unorm', X.TEXTURE_BINDING | X.COPY_DST); G.queue.writeTexture({ texture: t }, new Uint8Array(c), { bytesPerRow: 4 }, [1, 1]); return t; };
    for (const p of dr.partes) { const f = p.fotos; p.g = grupo(Ldra, [f.color ? pila([f.color], 'rgba8unorm-srgb') : gris([255, 255, 255, 255]), f.normal ? pila([f.normal], 'rgba8unorm') : gris([128, 128, 255, 255]), f.orm ? pila([f.orm], 'rgba8unorm') : gris([255, 128, 0, 255]), bufer(new Float32Array([...p.color, p.ala ? 1 : 0, f.color ? 1 : 0, 0, 0]), B.UNIFORM)]); }
  }
  const post = (code, format, blend) => { const m = modulo(code); return G.createRenderPipelineAsync({ layout: 'auto', vertex: { module: m }, fragment: { module: m, targets: [{ format, blend }] } }); }, ctx = canvas.getContext('webgpu'), fin = navigator.gpu.getPreferredCanvasFormat(); ctx.configure({ device: G, format: fin, alphaMode: 'opaque' });
  const [pFon, pMem, pBaj, pSub, pRev, cCie] = await Promise.all([pinta(FONDO, capa(L0), { n: 'fondo', pro: 'mira' }), post(MEMORIA, HDR), post(BAJA, HDR), post(SUBE, HDR, { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'zero' } }), post(REVELA, fin), G.createComputePipelineAsync({ layout: 'auto', compute: { module: modulo(CIELO) } })]);

  // ---------- zonas ----------
  const zonas = {}; let z = null, S = null, W = 0, H = 0, w = 0, h = 0; const trabajo = [];
  async function prepara(def, deprisa) {
    if (zonas[def.id]) return zonas[def.id].fin; const cw = ajustes.cielo || 2048, t = tex(cw, cw / 2, HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { niveles: 9 }), sol = v.norma(def.sol.dir), ta = 256, o = (zonas[def.id] = { def: { ...def, sol: { ...def.sol, dir: sol } }, cie: t });
    o.fin = (async () => { await Promise.all([mundo.prepara(o.def, { deprisa }), new Promise((si) => { for (let y = 0; y < cw / 2; y += ta) for (let x = 0; x < cw; x += ta) trabajo.push(() => { const e = G.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(cCie); q.setBindGroup(0, grupo(cCie.getBindGroupLayout(0), [t.createView({ mipLevelCount: 1 }), tRui, sRep, bufer(new Float32Array([...sol, 0, ...def.sol.color, 26, def.aire.nubes, 1.6, 0, 0, x, y, 0, 0]), B.UNIFORM)])); q.dispatchWorkgroups(ta / 8, ta / 8); q.end(); G.queue.submit([e.finish()]); }); trabajo.push(() => { niveles(t, HDR, 9); si(); }); if (deprisa) while (trabajo.length) trabajo.shift()(); })]); o.ya = true; })(); return o.fin;
  }
  function entra(id) { const o = zonas[id]; if (!o?.ya || !mundo.entra(id)) return false; z = o; o.luz = mundo.luz(); grupos(); return true; }
  function grupos() { if (!z || !S) return; const g = (d) => grupo(L0, [uM, sRep, sFij, sCmp, tNada, d, z.cie, tRui, vNada, tOla, bHue, z.luz]); S.gE = g(tDra); S.gS = g(tNada); S.hay = false; }
  function tam(cw, ch, dpr = 1) {
    const a = Math.max(64, Math.round(cw * dpr)), b = Math.max(64, Math.round(ch * dpr)); if (a === W && b === H && S) return; W = a; H = b; const k = escala || Math.min(0.8, Math.max(0.45, Math.sqrt(1.35e6 / (W * H)))); w = Math.max(32, Math.round(W * k)); h = Math.max(32, Math.round(H * k)); canvas.width = W; canvas.height = H; if (S) for (const t of S.todo) t.destroy();
    const R = X.RENDER_ATTACHMENT | X.TEXTURE_BINDING, todo = [], T = (...q) => { const t = tex(...q); todo.push(t); return t; }, col = T(w, h, HDR, R | X.COPY_SRC), copia = T(w, h, HDR, X.TEXTURE_BINDING | X.COPY_DST), mov = T(w, h, MOV, R), pro = T(w, h, PRO, R), his = [T(W, H, HDR, R), T(W, H, HDR, R)], bri = []; for (let i = 0, a2 = W >> 1, b2 = H >> 1; i < 6; i++, a2 >>= 1, b2 >>= 1) bri.push(T(Math.max(1, a2), Math.max(1, b2), HDR, R));
    const uP = G.createBuffer({ size: 48, usage: B.UNIFORM | B.COPY_DST }), uR = G.createBuffer({ size: 32, usage: B.UNIFORM | B.COPY_DST }), PG = (p, r) => grupo(p.getBindGroupLayout(0), r); todo.push(uP, uR);
    S = { todo, col, copia, mov, pro, his, bri, uP, uR, turno: 0, hay: false, gPin: grupo(Lpin, [copia, pro]), gMem: [0, 1].map((i) => PG(pMem, [uP, col, mov, his[1 - i], sFij, pro])), gBaj: [0, 1].map((i) => bri.map((_, k2) => PG(pBaj, [k2 ? bri[k2 - 1] : his[i], sFij]))), gSub: bri.slice(1).map((b2) => PG(pSub, [b2, sFij])), gRev: [0, 1].map((i) => PG(pRev, [uR, his[i], mov, bri[0], sFij])) }; grupos();
  }
  const PASES = ['mundo', 'escena', 'agua', 'acabado'], nq = 8, med = mide ? { q: G.createQuerySet({ type: 'timestamp', count: nq }), r: G.createBuffer({ size: 64, usage: B.QUERY_RESOLVE | B.COPY_SRC }), l: G.createBuffer({ size: 64, usage: B.COPY_DST | B.MAP_READ }), libre: true, ms: 0 } : null;
  let n = 0, ant = null, cpu = 0, posAnt = null;
  // dragón: { pos, quat, fase } en el mundo
  const poneHuesos = (o, d, f0) => { const r = trs(d.pos, d.quat, [1, 1, 1]), a = Math.floor(f0), k = f0 - a, nh = dr.nh, m = new Float32Array(16); m[15] = 1; for (let j = 0; j < nh; j++) { const p = (a * nh + j) * 12, q = (((a + 1) % (nfC - 1)) * nh + j) * 12; for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) m[x * 4 + y] = dr.H[p + y * 4 + x] * (1 - k) + dr.H[q + y * 4 + x] * k; const s = mult(r, m); for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) dH[o + j * 12 + y * 4 + x] = s[x * 4 + y]; } };
  function cuadro(t, dt, cam, drag) {
    for (let i = 0; i < 2 && trabajo.length; i++) trabajo.shift()(); if (!vivo || !S || !z) return; const c0 = performance.now(), d = z.def, corte = !ant || cam.corte; if (corte) S.hay = false;
    const j = [halton((n % 32) + 1, 2) - 0.5, halton((n % 32) + 1, 3) - 0.5], c = camara({ near: 0.5, far: 40000, ...cam }, W / H, [(2 * j[0]) / w, (-2 * j[1]) / h]), p = corte ? c : ant, L = d.sol.dir, xl = Math.hypot(L[0], L[2]), Xx = [L[2] / xl, 0, -L[0] / xl], Y = v.cruz(L, Xx), dp = drag?.pos || [0, -1e4, 0], ce = [Xx, Y, L].map((q) => v.punto(q, dp)), draVP = plana(Xx, Y, L, [ce[0] - 17, ce[0] + 17], [ce[1] - 17, ce[1] + 17], [ce[2] - 22, ce[2] + 22]);
    let o = 80; const pon = (...a) => { for (const x of a) dM[o++] = x; }; dM.set(c.vp, 0); dM.set(c.vpN, 16); dM.set(p.vpN, 32); dM.set(draVP, 64);
    pon(...c.pos, 0.5, ...c.f, 40000, ...c.r, c.tx, ...c.u, c.ty, ...p.pos, 0, ...p.f, 0, ...p.r, p.tx, ...p.u, p.ty, ...L, n, w, h, 1 / w, 1 / h, 0, t, corte ? 0.016 : dt, dt, 1, 0, dr?.nh || 0, 3, 0, 0, 0, 0, 1, 1, 1, 0, j[0], j[1], 0, 0, ...d.sol.color, 0, d.aire.densidad, d.aire.alto, 0, 0, ...d.aire.color, 0, -4096, -4096, 8192, 0);
    G.queue.writeBuffer(uM, 0, dM); G.queue.writeBuffer(S.uP, 0, new Float32Array([w, h, 1 / w, 1 / h, W, H, 1 / W, 1 / H, j[0], j[1], S.hay ? 1 : 0, 0])); G.queue.writeBuffer(S.uR, 0, new Float32Array([W, H, 1 / W, 1 / H, d.exposicion ?? 0.55, t, S.hay ? Math.min(1, 1 / 48 / Math.max(dt, 1 / 240)) * 0.6 : 0, 0.05]));
    if (dr && drag) { poneHuesos(0, posAnt && !corte ? posAnt : drag, (posAnt && !corte ? posAnt : drag).fase * (nfC - 1.001)); poneHuesos(dr.nh * 12, drag, drag.fase * (nfC - 1.001)); dH.copyWithin(dr.nh * 24, dr.nh * 12, dr.nh * 24); G.queue.writeBuffer(bHu, 0, dH); posAnt = { ...drag, pos: [...drag.pos], quat: [...drag.quat] }; }
    const i = S.turno, e = G.createCommandEncoder(), lapso = med && med.libre, reloj = (k, tr = 3) => (lapso ? { timestampWrites: { querySet: med.q, ...(tr & 1 ? { beginningOfPassWriteIndex: k * 2 } : {}), ...(tr & 2 ? { endOfPassWriteIndex: k * 2 + 1 } : {}) } } : {}), F = { t, dt, ta: t, cam: c, corte, g0: S.gS, gPin: S.gPin };
    if (lapso) e.beginComputePass(reloj(0, 1)).end(); mundo.antes(e, F);
    { const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: tDra.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' }, ...reloj(0, 2) }); if (dr && drag) { q.setPipeline(pDraS); q.setBindGroup(0, S.gS); q.setBindGroup(1, gPose); q.setIndexBuffer(bDI, 'uint32'); for (const x of dr.partes) { q.setBindGroup(2, x.g); q.drawIndexed(x.n, 1, x.i); } } q.end(); }
    { const q = e.beginRenderPass({ colorAttachments: [{ view: S.col.createView(), loadOp: 'clear', storeOp: 'store' }, { view: S.mov.createView(), loadOp: 'clear', storeOp: 'store' }], depthStencilAttachment: { view: S.pro.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' }, ...reloj(1) }); q.setBindGroup(0, S.gE); if (dr && drag) { q.setPipeline(pDra); q.setBindGroup(1, gPose); q.setIndexBuffer(bDI, 'uint32'); for (const x of dr.partes) { q.setBindGroup(2, x.g); q.drawIndexed(x.n, 1, x.i); } } mundo.opaco(q, F); q.setPipeline(pFon); q.draw(3); q.end(); }
    e.copyTextureToTexture({ texture: S.col }, { texture: S.copia }, [w, h]);
    { const q = e.beginRenderPass({ colorAttachments: [{ view: S.col.createView(), loadOp: 'load', storeOp: 'store' }, { view: S.mov.createView(), loadOp: 'load', storeOp: 'store' }], ...reloj(2) }); q.setBindGroup(0, S.gE); mundo.agua(q, F); q.end(); }
    const pasa = (view, p2, gr, carga = 'clear', mas = {}) => { const q = e.beginRenderPass({ colorAttachments: [{ view, loadOp: carga, storeOp: 'store' }], ...mas }); q.setPipeline(p2); q.setBindGroup(0, gr); q.draw(3); q.end(); };
    pasa(S.his[i].createView(), pMem, S.gMem[i], 'clear', reloj(3, 1)); S.bri.forEach((b, k) => pasa(b.createView(), pBaj, S.gBaj[i][k])); for (let k = S.bri.length - 2; k >= 0; k--) pasa(S.bri[k].createView(), pSub, S.gSub[k], 'load'); pasa(ctx.getCurrentTexture().createView(), pRev, S.gRev[i], 'clear', reloj(3, 2));
    if (lapso) { e.resolveQuerySet(med.q, 0, nq, med.r, 0); e.copyBufferToBuffer(med.r, 0, med.l, 0, 64); med.libre = false; } G.queue.submit([e.finish()]);
    if (lapso) med.l.mapAsync(1).then(() => { const b = new BigInt64Array(med.l.getMappedRange()), ms = Number(b[7] - b[0]) / 1e6; med.l.unmap(); if (ms > 0 && ms < 1000) med.ms = med.ms ? med.ms * 0.92 + ms * 0.08 : ms; med.libre = true; }, () => {});
    S.hay = true; S.turno = 1 - i; ant = c; n++; cpu += (performance.now() - c0 - cpu) * 0.08;
  }
  return { G, mundo, prepara, entra, tam, cuadro, errores, dur: 2.6, datos: () => ({ gpu: med?.ms, cpu, ancho: w, alto: h, ...mundo.datos() }), fuera() { vivo = false; G.destroy(); } };
}
