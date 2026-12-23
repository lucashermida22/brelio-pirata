// Banco de pruebas de la zona, mientras el motor no cargue zonas: el mismo fotograma y los mismos sombreadores que motor/index.js, con el cielo, el sol y las piezas de la zona.
import { camara, plana, v } from '../../motor/mates.js';
import { dragon } from '../../motor/carga.js';
import { COMUN, RUIDO, OLAS, REDUCE } from '../../../../motor/webgpu/comun.wgsl.js';
import { POSE, DRAGON, PINTADO } from '../../motor/escena.wgsl.js';
import { MEMORIA, BAJA, SUBE, REVELA } from '../../motor/acabado.wgsl.js';
import { CIELO, FONDO, AMBIENTE } from './bloques.wgsl.js';
import { posa } from './poses.js';
import { SALE } from './guion.js';
import zona from './index.js';

const HDR = 'rgba16float', MOV = 'rg16float', PRO = 'depth32float';
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const cambia = (s, a, b) => { if (typeof a === 'string' ? !s.includes(a) : !a.test(s)) throw new Error(`El motor ha cambiado y el banco no encuentra: ${String(a).slice(0, 60)}`); return s.replace(a, b); };

export async function crea({ canvas, base, avisa = () => {}, escala = 0, ajustes = {} }) {
  const A = { sombra: 4096, sombraDragon: 2048, rayos: 64, ...ajustes };
  const ad = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); if (!ad) throw new Error('Este navegador no tiene WebGPU');
  const mide = ad.features.has('timestamp-query'), G = await ad.requestDevice({ requiredFeatures: mide ? ['timestamp-query'] : [], requiredLimits: { maxBufferSize: Math.min(ad.limits.maxBufferSize, 512 << 20) } }); let vivo = true, fallos = 0;
  G.lost.then((i) => { if (vivo) avisa(`Se ha perdido la tarjeta gráfica: ${i.message}`); vivo = false; }); G.addEventListener('uncapturederror', (e) => { if (fallos++ < 6) { console.error(e.error.message); avisa(e.error.message.slice(0, 300)); } });
  const B = GPUBufferUsage, X = GPUTextureUsage, VF = 3, C = 4, t0 = performance.now();
  const bufer = (d, uso) => { const b = G.createBuffer({ size: Math.max(16, Math.ceil(d.byteLength / 4) * 4), usage: uso | B.COPY_DST }); G.queue.writeBuffer(b, 0, d.buffer || d, d.byteOffset || 0, d.byteLength); return b; };
  const modulo = (code, label) => G.createShaderModule({ code, label }), tex = (w, h, format, usage, m = {}) => G.createTexture({ size: [w, h, m.capas || 1], format, usage, mipLevelCount: m.niveles || 1, dimension: m.dim || '2d' });
  const que = { b: { buffer: {} }, r: { buffer: { type: 'read-only-storage' } }, t: { texture: {} }, a: { texture: { viewDimension: '2d-array' } }, v: { texture: { viewDimension: '3d' } }, p: { texture: { sampleType: 'depth' } }, s: { sampler: {} }, c: { sampler: { type: 'comparison' } } };
  const forma = (s, vis) => G.createBindGroupLayout({ entries: s.split(' ').map((k, binding) => ({ binding, visibility: vis, ...que[k] })) }), grupo = (layout, r) => G.createBindGroup({ layout, entries: r.map((x, binding) => ({ binding, resource: x instanceof GPUBuffer ? { buffer: x } : x instanceof GPUTexture ? x.createView() : x })) }), capa = (...l) => G.createPipelineLayout({ bindGroupLayouts: l });
  const lin = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' }, sRep = G.createSampler({ ...lin, addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat', maxAnisotropy: 8 }), sFij = G.createSampler(lin), sCmp = G.createSampler({ compare: 'greater-equal', magFilter: 'linear', minFilter: 'linear' });
  const reduce = {}, niveles = (t, format, n, capas = 1) => { const p = (reduce[format] ??= G.createRenderPipeline({ layout: 'auto', vertex: { module: modulo(REDUCE) }, fragment: { module: modulo(REDUCE), targets: [{ format }] } })), e = G.createCommandEncoder(); for (let c = 0; c < capas; c++) for (let i = 1; i < n; i++) { const vi = (q) => t.createView({ dimension: '2d', baseMipLevel: q, mipLevelCount: 1, baseArrayLayer: c, arrayLayerCount: 1 }), q = e.beginRenderPass({ colorAttachments: [{ view: vi(i), loadOp: 'clear', storeOp: 'store' }] }); q.setPipeline(p); q.setBindGroup(0, G.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: vi(i - 1) }, { binding: 1, resource: sFij }] })); q.draw(3); q.end(); } G.queue.submit([e.finish()]); };
  const pila = (ims, format) => { const w = ims[0].width, h = ims[0].height, n = Math.floor(Math.log2(Math.max(w, h))) + 1, t = tex(w, h, format, X.TEXTURE_BINDING | X.COPY_DST | X.RENDER_ATTACHMENT, { capas: ims.length, niveles: n }); ims.forEach((im, i) => { G.queue.copyExternalImageToTexture({ source: im }, { texture: t, origin: [0, 0, i] }, [w, h]); im.close(); }); niveles(t, format, n, ims.length); return t; };
  const una = (code, recursos, ...n) => { const p = G.createComputePipeline({ layout: 'auto', compute: { module: modulo(code) } }), e = G.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(p); q.setBindGroup(0, grupo(p.getBindGroupLayout(0), recursos)); q.dispatchWorkgroups(...n); q.end(); G.queue.submit([e.finish()]); };

  // ---------- lo que la zona cambia del motor: sol, bruma y luz ambiente ----------
  const sol = v.norma(zona.sol.dir), V3 = (a) => `vec3f(${a.map((x) => x.toFixed(5)).join(', ')})`, solz = `const SOL = ${V3(sol)};\n`, esol = `const ESOL = ${V3(zona.sol.color)};\n`;
  let comun = cambia(COMUN, /const ESOL = .*\n/, esol); comun = cambia(comun, /fn conBruma\(.*\n/, `fn conBruma(c: vec3f, uv: vec2f, z: f32) -> vec3f { let q = uv * vec2f(2., -2.) + vec2f(-1., 1.); let d = normalize(M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w); let a = exp(-max(z - 6., 0.) * ${zona.bruma.densidad}); let mu = clamp(dot(d, M.sol.xyz), 0., 1.); return c * a + (vec3f(.95, 1.42, 2.05) + vec3f(1.6, 1.2, .7) * pow(mu, 6.)) * (1. - a); }\n`) + solz;
  let piel = cambia(DRAGON, /let am = mix\(vec3f\([^;]*;/, 'let am = ambiente(v.p + v.n * .4, N) * mix(.5, 1., oc);'); piel = cambia(piel, /let est = [^;]*;/, 'let est = 0.;'); piel = cambia(piel, '(.42 + .35 *', '(.20 + .22 *'); piel = cambia(piel, /let moj = [^;]*;/, `let moj = 1. - .7 * smoothstep(1.4, 5., M.t.x);`);
  // el sol de esta zona no lleva la sombra de la montaña fuera de su mapa: lo de fuera está al sol
  comun = comun.replaceAll('any(q.xy > vec2f(1.))) { return 0.; }', 'any(q.xy > vec2f(1.))) { return 1.; }');

  avisa('Descargando el dragón'); const plano = { fps: 30, dur: zona.dur, clip: 'cascada', dragon: { pos: [[0, 0, 0]], quat: [[0, 0, 0, 1]] } };
  const glb = new Uint8Array(await (await fetch(`${base}dragon.glb`)).arrayBuffer()), dir = URL.createObjectURL(new Blob([glb])); const js = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + new DataView(glb.buffer).getUint32(12, true))));
  const dr = await dragon(dir, plano, () => {}); URL.revokeObjectURL(dir); const nf = Math.round(plano.dur * plano.fps) + 1; plano.dragon.pos = Array.from({ length: nf }, () => [0, 0, 0]); posa(dr, js, plano);

  avisa('Levantando el mundo'); const tRui = tex(128, 128, 'rgba8unorm', X.TEXTURE_BINDING | X.STORAGE_BINDING, { capas: 128, dim: '3d' }); una(RUIDO, [tRui], 32, 32, 32);
  const tOla = tex(512, 512, HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { niveles: 10 }); una(OLAS, [tOla.createView({ mipLevelCount: 1 })], 64, 64); niveles(tOla, HDR, 10);
  const tCie = tex(1024, 512, HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { niveles: 8 }); una(solz + CIELO, [tCie.createView({ mipLevelCount: 1 })], 128, 64); niveles(tCie, HDR, 8);
  const uM = G.createBuffer({ size: 16 * 4 * 5 + 16 * 17, usage: B.UNIFORM | B.COPY_DST }), dM = new Float32Array(uM.size / 4), bHue = bufer(new Float32Array(4), B.STORAGE), bDV = bufer(new Float32Array(dr.vb), B.STORAGE), bDI = bufer(dr.ib, B.INDEX), bHu = bufer(dr.H, B.STORAGE);
  const R = X.RENDER_ATTACHMENT | X.TEXTURE_BINDING, tSol = tex(A.sombra, A.sombra, PRO, R), tDra = tex(A.sombraDragon, A.sombraDragon, PRO, R), tNada = tex(1, 1, PRO, R), vNada = tex(1, 1, HDR, X.TEXTURE_BINDING, { dim: '3d' });
  const L0 = forma('b s s c p p t v v t r', VF | C), Lpose = forma('r r', 1), Ldra = forma('t t t b', 2), Lpin = forma('t p', 2), Lamb = G.createBindGroupLayout({ entries: [{ binding: 0, visibility: 2, ...que.v }] });
  const PRE = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' };
  const pinta = (code, layout, o = {}) => { const m = modulo(comun + code, o.n); return G.createRenderPipelineAsync({ label: o.n, layout, vertex: { module: m, entryPoint: o.vs || 'vs' }, fragment: o.sin ? undefined : { module: m, entryPoint: o.fsSol ? 'fsSol' : 'fs', targets: o.fsSol ? [] : [{ format: HDR, blend: o.mezcla && { color: PRE, alpha: PRE } }, { format: MOV }] }, primitive: { topology: 'triangle-list', cullMode: o.cara || 'none' }, depthStencil: o.pro ? { format: PRO, depthWriteEnabled: o.pro !== 'mira', depthCompare: o.pro === 'mira' ? 'greater-equal' : 'greater', ...(o.sin || o.fsSol ? { depthBias: -2, depthBiasSlopeScale: -1.5 } : {}) } : undefined }); };
  const g0 = (s, d) => grupo(L0, [uM, sRep, sFij, sCmp, s, d, tCie, tRui, vNada, tOla, bHue]), gSS = g0(tNada, tNada), gE = g0(tSol, tDra), gPose = grupo(Lpose, [bDV, bHu]);
  const X1 = v.norma(v.cruz([0, 1, 0], sol)), Y1 = v.cruz(sol, X1), caja = (c, r, h) => { const p = [X1, Y1, sol].map((e) => v.punto(e, c)); return plana(X1, Y1, sol, [p[0] - r, p[0] + r], [p[1] - r, p[1] + r], [p[2] - h, p[2] + h]); }, solVP = caja(zona.sombra.centro, zona.sombra.radio, zona.sombra.hondo);
  const gris = async (c) => { const t = tex(1, 1, 'rgba8unorm', X.TEXTURE_BINDING | X.COPY_DST); G.queue.writeTexture({ texture: t }, new Uint8Array(c), { bytesPerRow: 4 }, [1, 1]); return t; };
  for (const p of dr.partes) { const f = p.fotos; p.g = grupo(Ldra, [f.color ? pila([f.color], 'rgba8unorm-srgb') : await gris([255, 255, 255, 255]), f.normal ? pila([f.normal], 'rgba8unorm') : await gris([128, 128, 255, 255]), f.orm ? pila([f.orm], 'rgba8unorm') : await gris([255, 128, 0, 255]), bufer(new Float32Array([...p.color, p.ala ? 1 : 0, f.color ? 1 : 0, 0, 0]), B.UNIFORM)]); }

  const fijas = [], k = { G, L0, Lpin, Lpose, gPose, plano, dr, bufer, tex, pila, forma, grupo, modulo, pinta, capa, PINTADO, constantes: esol + solz, ajustes: A, sombraFija: (f) => fijas.push(f) };
  const z = await zona.prepara(k); k.z = { ...z, constantes: z.constantes.replace(esol, '').replace(solz, '') }; avisa('Preparando la gráfica');
  const tierra = await Promise.all(zona.piezas.map(async (a) => (await a()).crea(k)));
  const codD = POSE + piel + AMBIENTE(3, 0), gAmb = grupo(Lamb, [z.tAmb]), lyD = capa(L0, Lpose, Ldra, Lamb);
  const [pDra, pDraS, pFon] = await Promise.all([pinta(codD, lyD, { n: 'dragon', pro: 'si' }), pinta(codD, lyD, { n: 'dragon sombra', vs: 'vsSol', sin: 1, pro: 'si' }), pinta(FONDO, capa(L0), { n: 'fondo', pro: 'mira' })]);
  const post = (code, format, blend) => { const m = modulo(code); return G.createRenderPipelineAsync({ layout: 'auto', vertex: { module: m }, fragment: { module: m, targets: [{ format, blend }] } }); }, ctx = canvas.getContext('webgpu'), fin = navigator.gpu.getPreferredCanvasFormat(); ctx.configure({ device: G, format: fin, alphaMode: 'opaque' });
  const uno = { srcFactor: 'one', dstFactor: 'one' }, [pMem, pBaj, pSub, pRev] = await Promise.all([post(MEMORIA, HDR), post(BAJA, HDR), post(SUBE, HDR, { color: uno, alpha: { srcFactor: 'one', dstFactor: 'zero' } }), post(REVELA, fin)]);
  { dM.set(solVP, 48); G.queue.writeBuffer(uM, 0, dM); const e = G.createCommandEncoder(), q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: tSol.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } }); q.setBindGroup(0, gSS); for (const f of fijas) f(q); q.end(); G.queue.submit([e.finish()]); }
  await G.queue.onSubmittedWorkDone(); const carga = Math.round(performance.now() - t0);

  let W = 0, H = 0, w = 0, h = 0, S = null;
  function tam(cw, ch, dpr = 1) {
    const a = Math.max(64, Math.round(cw * dpr)), b = Math.max(64, Math.round(ch * dpr)); if (a === W && b === H) return; W = a; H = b; const q = escala || Math.min(0.8, Math.max(0.45, Math.sqrt(1.35e6 / (W * H)))); w = Math.round(W * q); h = Math.round(H * q); canvas.width = W; canvas.height = H; if (S) for (const t of S.todo) t.destroy();
    const todo = [], T = (...x) => { const t = tex(...x); todo.push(t); return t; }, col = T(w, h, HDR, R | X.COPY_SRC), copia = T(w, h, HDR, X.TEXTURE_BINDING | X.COPY_DST), mov = T(w, h, MOV, R), pro = T(w, h, PRO, R), his = [T(W, H, HDR, R), T(W, H, HDR, R)], bri = []; for (let i = 0, x = W >> 1, y = H >> 1; i < 6; i++, x >>= 1, y >>= 1) bri.push(T(Math.max(1, x), Math.max(1, y), HDR, R));
    const uP = G.createBuffer({ size: 48, usage: B.UNIFORM | B.COPY_DST }), uR = G.createBuffer({ size: 32, usage: B.UNIFORM | B.COPY_DST }), PG = (p, r) => grupo(p.getBindGroupLayout(0), r); todo.push(uP, uR);
    S = { todo, col, copia, mov, pro, his, bri, uP, uR, turno: 0, hay: false, gPin: grupo(Lpin, [copia, pro]), gMem: [0, 1].map((i) => PG(pMem, [uP, col, mov, his[1 - i], sFij, pro])), gBaj: [0, 1].map((i) => bri.map((_, q2) => PG(pBaj, [q2 ? bri[q2 - 1] : his[i], sFij]))), gSub: bri.slice(1).map((b2) => PG(pSub, [b2, sFij])), gRev: [0, 1].map((i) => PG(pRev, [uR, his[i], mov, bri[0], sFij])) };
  }
  const PASES = ['sombra', 'escena', 'agua', 'suavizado', 'brillo', 'revelado'], nq = PASES.length * 2, med = mide ? { q: G.createQuerySet({ type: 'timestamp', count: nq }), r: G.createBuffer({ size: nq * 8, usage: B.QUERY_RESOLVE | B.COPY_SRC }), l: G.createBuffer({ size: nq * 8, usage: B.COPY_DST | B.MAP_READ }), libre: true, de: PASES.map(() => 0), ms: 0 } : null;
  const reloj = (si, n, tr = 3) => { if (!si) return {}; const q = PASES.indexOf(n) * 2; return { timestampWrites: { querySet: med.q, ...(tr & 1 ? { beginningOfPassWriteIndex: q } : {}), ...(tr & 2 ? { endOfPassWriteIndex: q + 1 } : {}) } }; };
  let n = 0, ant = null, tAnt = -9, cpu = 0;
  function cuadro(t, dt, cam) {
    if (!vivo || !S) return; const c0 = performance.now(), corte = !ant || cam.corte || Math.abs(t - tAnt) > 0.25; if (corte) S.hay = false;
    const j = [halton((n % 32) + 1, 2) - 0.5, halton((n % 32) + 1, 3) - 0.5], c = camara(cam, W / H, [(2 * j[0]) / w, (-2 * j[1]) / h]), p = corte ? c : ant, fr = Math.min(nf - 1.01, Math.max(0, t * plano.fps)), fb = corte ? fr : Math.min(nf - 1.01, Math.max(0, tAnt * plano.fps)), dp = plano.dragon.pos[Math.floor(fr)], paso = corte ? 0 : t - tAnt;
    let o = 80; const pon = (...a) => { for (const x of a) dM[o++] = x; }; dM.set(c.vp, 0); dM.set(c.vpN, 16); dM.set(p.vpN, 32); dM.set(solVP, 48); dM.set(caja([dp[0], Math.max(dp[1], 0), dp[2]], 16, 40), 64);
    pon(...c.pos, cam.near, ...c.f, cam.far, ...c.r, c.tx, ...c.u, c.ty, ...p.pos, 0, ...p.f, 0, ...p.r, p.tx, ...p.u, p.ty, ...sol, n, w, h, 1 / w, 1 / h, t, t, paso, 1 / 48, fr, fb, dr.nh, nf, 0, 1.5, SALE, 1, 1, 1, 1, 0, j[0], j[1], 0, 0);
    const D = zona.diafragma, ex = D[Math.max(0, D.findLastIndex((q) => q[0] <= t))][1]; G.queue.writeBuffer(uM, 0, dM); G.queue.writeBuffer(S.uP, 0, new Float32Array([w, h, 1 / w, 1 / h, W, H, 1 / W, 1 / H, j[0], j[1], S.hay ? 1 : 0, 0])); G.queue.writeBuffer(S.uR, 0, new Float32Array([W, H, 1 / W, 1 / H, ex, t, Math.min(1, 1 / 48 / Math.max(dt || 1 / 60, 1 / 240)) * (S.hay ? 0.8 : 0), 0.05]));
    const i = S.turno, e = G.createCommandEncoder(), la = med?.libre, F = { t, dt: paso, ta: t, cam: c, corte }; for (const x of tierra) x.antes?.(e, F);
    const pd = (q, pi) => { q.setPipeline(pi); q.setBindGroup(1, gPose); q.setBindGroup(3, gAmb); q.setIndexBuffer(bDI, 'uint32'); for (const d of dr.partes) { q.setBindGroup(2, d.g); q.drawIndexed(d.n, 1, d.i); } };
    { const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: tDra.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' }, ...reloj(la, 'sombra') }); q.setBindGroup(0, gSS); pd(q, pDraS); for (const x of tierra) x.sombra?.(q, F); q.end(); }
    { const q = e.beginRenderPass({ colorAttachments: [S.col, S.mov].map((x) => ({ view: x.createView(), loadOp: 'clear', storeOp: 'store' })), depthStencilAttachment: { view: S.pro.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' }, ...reloj(la, 'escena') }); q.setBindGroup(0, gE); pd(q, pDra); for (const x of tierra) x.opaco?.(q, F); q.setPipeline(pFon); q.draw(3); q.end(); }
    e.copyTextureToTexture({ texture: S.col }, { texture: S.copia }, [w, h]);
    { const q = e.beginRenderPass({ colorAttachments: [S.col, S.mov].map((x) => ({ view: x.createView(), loadOp: 'load', storeOp: 'store' })), ...reloj(la, 'agua') }); q.setBindGroup(0, gE); q.setBindGroup(1, S.gPin); for (const x of tierra) x.agua?.(q, F); q.end(); }
    const pasa = (view, p2, gr, loadOp = 'clear', mas = {}) => { const q = e.beginRenderPass({ colorAttachments: [{ view, loadOp, storeOp: 'store' }], ...mas }); q.setPipeline(p2); q.setBindGroup(0, gr); q.draw(3); q.end(); };
    pasa(S.his[i].createView(), pMem, S.gMem[i], 'clear', reloj(la, 'suavizado')); S.bri.forEach((b, q) => pasa(b.createView(), pBaj, S.gBaj[i][q], 'clear', q ? {} : reloj(la, 'brillo', 1))); for (let q = S.bri.length - 2; q >= 0; q--) pasa(S.bri[q].createView(), pSub, S.gSub[q], 'load', q ? {} : reloj(la, 'brillo', 2)); pasa(ctx.getCurrentTexture().createView(), pRev, S.gRev[i], 'clear', reloj(la, 'revelado'));
    if (la) { e.resolveQuerySet(med.q, 0, nq, med.r, 0); e.copyBufferToBuffer(med.r, 0, med.l, 0, nq * 8); med.libre = false; } G.queue.submit([e.finish()]);
    if (la) med.l.mapAsync(1).then(() => { const b = new BigInt64Array(med.l.getMappedRange()), x = PASES.map((_, q) => Math.max(0, Number(b[q * 2 + 1] - b[q * 2]) / 1e6)), ms = Math.max(0, Number(b[nq - 1] - b[0]) / 1e6), y = med.ms ? 0.9 : 0; med.l.unmap(); med.ms = med.ms * y + ms * (1 - y); med.de = med.de.map((a, q) => a * y + x[q] * (1 - y)); med.libre = true; }, () => {});
    S.hay = true; S.turno = 1 - i; ant = c; tAnt = t; n++; cpu += (performance.now() - c0 - cpu) * (n < 3 ? 1 : 0.1);
  }
  const cam = (t) => { const l = zona.camaras, i = Math.max(0, l.findLastIndex((q) => q.t <= t)); return { ...l[i], near: 0.2, far: 3000, i }; };
  return { dur: zona.dur, tam, cuadro, cam, espera: () => G.queue.onSubmittedWorkDone(), datos: () => `${w}×${h} a ${W}×${H} · ${(tierra.reduce((s, x) => s + (x.datos?.() || 0), 0) / 1e6).toFixed(2)} M de triángulos · procesador ${cpu.toFixed(1)} ms${med?.ms ? ` · GPU ${med.ms.toFixed(1)} ms (${PASES.map((x, q) => `${x} ${med.de[q].toFixed(1)}`).join(', ')})` : ''} · carga ${(carga / 1000).toFixed(1)} s`, fuera: () => { vivo = false; G.destroy(); } };
}
