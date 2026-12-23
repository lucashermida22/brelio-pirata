// Motor propio sobre WebGPU, sin librerías. Dibuja el plano del dragón y la cascada.
//   const m = await crea({ canvas, base, avisa }); m.tam(w, h); m.cuadro(t, dt, cam); m.datos(); m.fuera();
// Todo sale del segundo t: se puede saltar a cualquier instante.
//
// Piezas: ficheros aparte que pintan algo dentro del mismo fotograma (piezas.js los lista). Cada una exporta
//   async crea(k) → { antes?(encoder, f), sombra?(pase, f), opaco?(pase, f), agua?(pase, f), fuera?() }
// k trae G (GPUDevice), L0, Lpin y Lpose con su grupo gPose, plano, rit, enT, dr, va, url y los útiles bufer, tex, pila, forma, grupo, modulo, pinta y calcula.
// f = { t, dt, ta (segundo del agua), cam, corte }. Al entrar, el grupo 0 (comun.wgsl.js) ya está puesto; en agua(), también el 1 (PINTADO: color y fondo ya pintados).
// Profundidad al revés (1 cerca, 0 lejos), matrices por columnas, luz lineal: color = albedo · (indirecta + ESOL · coseno · sol).
import { camara, plana, v } from './mates.js';
import { baja, valle, sombra, dragon } from './carga.js';
import { COMUN, RUIDO, OLAS, CIELO, REDUCE, SOMBRA0 } from './comun.wgsl.js';
import { ROCA, POSE, DRAGON, FONDO, PINTADO, LAGO } from './escena.wgsl.js';
import { BRUMA, CORTINA, GOTAS } from './agua.wgsl.js';
import { PIEZAS } from './piezas.js';
import { MEMORIA, BAJA, SUBE, REVELA, BASE_REVELA } from './acabado.wgsl.js';
import { ESTILO, TINTA, REVELA_E } from './estilo.wgsl.js';
import { crea as creaEstilo } from './estilo.js';

const HDR = 'rgba16float', MOV = 'rgba16float', PRO = 'depth32float';
// Diafragma del plano: fijo, y se cierra al girar hacia el sol. [segundo, exposición]
const DIAFRAGMA = [[0, 0.72], [4.4, 0.74], [5.6, 0.6], [6.6, 0.42], [8.2, 0.42], [10, 0.58], [12, 0.58]];
const diafragma = (t) => { const i = Math.max(1, DIAFRAGMA.findIndex((k) => k[0] > t)), [a, x] = DIAFRAGMA[i - 1], [b, y] = DIAFRAGMA[i], k = Math.min(1, Math.max(0, (t - a) / (b - a))); return x + (y - x) * k * k * (3 - 2 * k); };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export async function crea({ canvas, base, avisa = () => {}, escala = 0, ajustes = {} }) {
  const A = { sombra: 4096, sombraDragon: 1536, ruido: 128, bruma: [176, 96], gotas: 110000, nubes: 5000, escurre: 60000, textura: 2048, exposicion: 1, ...ajustes };
  if (!navigator.gpu) throw new Error('Este navegador no tiene WebGPU');
  const ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!ad) throw new Error('WebGPU no encuentra tarjeta gráfica');
  const mide = ad.features.has('timestamp-query');
  const G = await ad.requestDevice({ requiredFeatures: mide ? ['timestamp-query'] : [], requiredLimits: { maxBufferSize: Math.min(ad.limits.maxBufferSize, 512 << 20) } });
  let vivo = true, fallos = 0;
  G.lost.then((i) => { if (vivo) avisa(`Se ha perdido la tarjeta gráfica: ${i.message}`); vivo = false; });
  G.addEventListener('uncapturederror', (e) => { if (fallos++ < 6) { console.error(e.error.message); avisa(e.error.message.slice(0, 300)); } });
  const url = (f) => new URL(f, new URL(base, location.href)).href;

  const fases = {}; let ult = performance.now(); const fase = (k) => { const a = performance.now(); fases[k] = Math.round(a - ult); ult = a; };
  let bajado = 0, total = 0; const cuenta = (n, t = 0) => { bajado += n; total += t; avisa(`Descargando ${(bajado / 1e6).toFixed(0)} de ${(total / 1e6).toFixed(0)} MB`); };
  avisa('Descargando');
  const plano = await (await fetch(url('plano.json'))).json();
  const foto = async (f) => createImageBitmap(await new Blob([await baja(url(f), cuenta)]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...(A.textura < 2048 ? { resizeWidth: A.textura, resizeHeight: A.textura } : {}) });
  const [va, so, dr, ...fo] = await Promise.all([valle(url('valle.pack'), cuenta), sombra(url('sombra.pack'), cuenta), dragon(url('dragon.glb'), plano, cuenta), ...[0, 1, 2, 3].flatMap((i) => [foto(`roca${i}-c.webp`), foto(`roca${i}-n.webp`)])]);
  fase('descargar y abrir'); avisa('Preparando texturas');

  // ---------- útiles ----------
  const B = GPUBufferUsage, X = GPUTextureUsage, VF = 3, C = 4;
  const bufer = (d, uso) => { const b = G.createBuffer({ size: Math.ceil(d.byteLength / 4) * 4, usage: uso | B.COPY_DST }); G.queue.writeBuffer(b, 0, d.buffer || d, d.byteOffset || 0, d.byteLength); return b; };
  const modulo = (code, n) => G.createShaderModule({ code, label: n });
  const tex = (w, h, format, usage, mas = {}) => G.createTexture({ size: [w, h, mas.capas || 1], format, usage, mipLevelCount: mas.niveles || 1, dimension: mas.dim || '2d' });
  // cada hueco: b dato, r almacén, t foto, a fotos, v volumen, p profundidad, s filtro, c filtro que compara, z foto sin filtro; w2/w3 escritura
  const que = { b: { buffer: {} }, r: { buffer: { type: 'read-only-storage' } }, t: { texture: {} }, a: { texture: { viewDimension: '2d-array' } }, v: { texture: { viewDimension: '3d' } }, p: { texture: { sampleType: 'depth' } }, s: { sampler: {} }, c: { sampler: { type: 'comparison' } }, z: { texture: { sampleType: 'unfilterable-float' } }, w3: { storageTexture: { format: HDR, viewDimension: '3d' } } };
  const forma = (s, vis, mas = []) => G.createBindGroupLayout({ entries: [...s.split(' ').map((k, binding) => ({ binding, visibility: vis, ...que[k] })), ...mas] });
  const grupo = (layout, r, mas = []) => G.createBindGroup({ layout, entries: [...r.map((x, binding) => ({ binding, resource: x instanceof GPUBuffer ? { buffer: x } : x instanceof GPUTexture ? x.createView() : x })), ...mas] });
  const sRep = G.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 8 });
  const sFij = G.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' });
  const sCmp = G.createSampler({ compare: 'greater-equal', magFilter: 'linear', minFilter: 'linear' });

  const reduce = {};
  const niveles = (t, format, n, capas = 1) => {
    const p = (reduce[format] ??= G.createRenderPipeline({ layout: 'auto', vertex: { module: modulo(REDUCE) }, fragment: { module: modulo(REDUCE), targets: [{ format }] } })), e = G.createCommandEncoder();
    for (let c = 0; c < capas; c++) for (let i = 1; i < n; i++) {
      const vista = (q) => t.createView({ dimension: '2d', baseMipLevel: q, mipLevelCount: 1, baseArrayLayer: c, arrayLayerCount: 1 }), q = e.beginRenderPass({ colorAttachments: [{ view: vista(i), loadOp: 'clear', storeOp: 'store' }] });
      q.setPipeline(p); q.setBindGroup(0, G.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: vista(i - 1) }, { binding: 1, resource: sFij }] })); q.draw(3); q.end();
    }
    G.queue.submit([e.finish()]);
  };
  const pila = (ims, format) => {
    const w = ims[0].width, h = ims[0].height, n = Math.floor(Math.log2(Math.max(w, h))) + 1, t = tex(w, h, format, X.TEXTURE_BINDING | X.COPY_DST | X.RENDER_ATTACHMENT, { capas: ims.length, niveles: n });
    ims.forEach((im, i) => { G.queue.copyExternalImageToTexture({ source: im }, { texture: t, origin: [0, 0, i] }, [w, h]); im.close(); });
    niveles(t, format, n, ims.length); return t;
  };

  // ---------- lo que se calcula una vez ----------
  const una = (code, layout, recursos, ...n) => { const p = G.createComputePipeline({ layout: 'auto', compute: { module: modulo(code) } }), e = G.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(p); q.setBindGroup(0, grupo(p.getBindGroupLayout(0), recursos)); q.dispatchWorkgroups(...n); q.end(); G.queue.submit([e.finish()]); };
  const sol = v.norma(so.L), rN = A.ruido;
  const tRui = tex(rN, rN, 'rgba8unorm', X.TEXTURE_BINDING | X.STORAGE_BINDING, { capas: rN, dim: '3d' }); una(RUIDO, 0, [tRui], rN / 4, rN / 4, rN / 4);
  const tOla = tex(512, 512, HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { niveles: 10 }); una(OLAS, 0, [tOla.createView({ mipLevelCount: 1 })], 64, 64); niveles(tOla, HDR, 10);
  const tCie = tex(1024, 512, HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { niveles: 8 }); una(CIELO, 0, [tCie.createView({ mipLevelCount: 1 }), tRui.createView(), sRep, bufer(new Float32Array([...sol, 0]), B.UNIFORM)], 128, 64); niveles(tCie, HDR, 8);
  const tC = pila(fo.filter((_, i) => i % 2 === 0), 'rgba8unorm-srgb'), tN = pila(fo.filter((_, i) => i % 2 === 1), 'rgba8unorm');

  fase('texturas');
  // ---------- tiempo del agua ----------
  const nf = plano.ritmo.length, rit = new Float32Array(nf); for (let i = 1; i < nf; i++) rit[i] = rit[i - 1] + (plano.ritmo[i - 1] + plano.ritmo[i]) / 2 / plano.fps;
  const enT = (l, t) => { const x = Math.min(nf - 1.001, Math.max(0, t * plano.fps)), i = Math.floor(x), k = x - i; return typeof l[i] === 'number' ? l[i] + (l[i + 1] - l[i]) * k : v.mezcla(l[i], l[i + 1], k); };
  const tClip = (ta) => { let a = 0, b = nf - 1; while (b - a > 1) { const m = (a + b) >> 1; if (rit[m] <= ta) a = m; else b = m; } return (a + Math.min(1, Math.max(0, (ta - rit[a]) / (rit[b] - rit[a] || 1)))) / plano.fps; };
  const radio = (t) => { const h = plano.agua.hueco_radio; if (t <= h[0][0] || t >= h[h.length - 1][0]) return 0; const i = h.findIndex((q) => q[0] > t), a = h[i - 1], b = h[i]; return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]); };
  const hue = new Float32Array(Math.ceil((rit[nf - 1] + 1) * 100)); for (let i = 0; i < hue.length; i++) hue[i] = radio(tClip(i / 100));
  const rompe = enT(rit, plano.agua.rompe), centro = [plano.agua.centro.x, plano.agua.centro.y, plano.agua.centro.z].map((q, i) => (typeof q === 'number' ? q : plano.agua.centro[i]));

  // puntos de la piel, y cuándo atraviesa cada uno la cortina
  const VT = 34, g = 9.81, tCae = (d) => { const e = Math.exp((d * g) / (VT * VT)); return (VT / g) * Math.log(e + Math.sqrt(e * e - 1)); };
  const sal = []; let al = 7; const azar = () => (al = (al * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 4200; k++) {
    const p = dr.partes[k % 5 < 2 ? 0 : dr.partes.length - 1], i = p.v + Math.floor(azar() * p.nv), z0 = (f) => { const q = dr.pose(i, f); return [q[2] - (-430 + tCae(182 - q[1])), q]; };
    let a = 60, b = 0; if (z0(a)[0] > 0) continue; for (let f = 66; f < nf - 1; f += 6) if (z0(f)[0] > 0) { b = f; break; } if (!b) continue; a = b - 6;
    while (b - a > 1) { const m = (a + b) >> 1; if (z0(m)[0] > 0) b = m; else a = m; }
    const [da, qa] = z0(a), [db, qb] = z0(b), h = da / (da - db), q = v.mezcla(qa, qb, h), ta = rit[a] + (rit[b] - rit[a]) * h, dt = Math.max(rit[b] - rit[a], 0.004);
    sal.push(...q, ta, ...v.por(v.menos(qb, qa), 1 / dt), i);
  }
  if (!sal.length) sal.push(0, -999, 0, 1e6, 0, 0, 0, 0);

  fase('puntos del dragón'); avisa('Preparando la gráfica');
  // ---------- memoria de la escena ----------
  const uM = G.createBuffer({ size: 16 * 4 * 5 + 16 * 17, usage: B.UNIFORM | B.COPY_DST }), dM = new Float32Array(uM.size / 4);
  const bRV = bufer(va.vb, B.VERTEX), bRI = bufer(va.ib, B.INDEX), bR = bufer(new Float32Array([...va.lo, va.lmax, ...va.s, 0]), B.UNIFORM);
  const bDV = bufer(new Float32Array(dr.vb), B.STORAGE), bDI = bufer(dr.ib, B.INDEX), bHu = bufer(dr.H, B.STORAGE), bHue = bufer(hue, B.STORAGE), bSa = bufer(new Float32Array(sal), B.STORAGE), bRit = bufer(rit, B.STORAGE);
  const tSol = tex(A.sombra, A.sombra, PRO, X.RENDER_ATTACHMENT | X.TEXTURE_BINDING), tDra = tex(A.sombraDragon, A.sombraDragon, PRO, X.RENDER_ATTACHMENT | X.TEXTURE_BINDING), tNada = tex(1, 1, PRO, X.RENDER_ATTACHMENT | X.TEXTURE_BINDING), vNada = tex(1, 1, HDR, X.TEXTURE_BINDING, { dim: '3d' });
  const nie = [A.bruma[0], 1, A.bruma[1]];

  const L0 = forma('b s s c p p t v v t r', VF | C, [{ binding: 16, visibility: VF | C, buffer: {} }]), Lroca = forma('a a b', VF), Lpose = forma('r r', 1), Ldra = forma('t t t b', 2), Lpin = forma('t p', 2), Lbru = G.createBindGroupLayout({ entries: [{ binding: 0, visibility: C, ...que.w3, storageTexture: { ...que.w3.storageTexture, access: 'write-only' } }, { binding: 1, visibility: C, ...que.v }] }), Lsal = forma('r r', 1);
  const capa = (...l) => G.createPipelineLayout({ bindGroupLayouts: l });
  const est = creaEstilo({ G, plano, enT, dr, nf });
  const comun = COMUN + ESTILO + `const ROMPE = ${rompe.toFixed(4)};\n`;
  const PRE = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } }, PREV = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'zero' } };
  const pinta = (code, layout, o = {}) => { const m = modulo(comun + code, o.n); return G.createRenderPipelineAsync({ label: o.n, layout, vertex: { module: m, entryPoint: o.vs || 'vs', buffers: o.buffers || [] }, fragment: o.sin ? undefined : { module: m, entryPoint: 'fs', targets: [{ format: HDR, blend: o.mezcla && PRE }, { format: MOV, blend: o.mezcla && PREV }] }, primitive: { topology: o.tira ? 'triangle-strip' : 'triangle-list', cullMode: o.cara || 'none' }, depthStencil: o.pro ? { format: PRO, depthWriteEnabled: o.pro !== 'mira', depthCompare: o.pro === 'mira' ? 'greater-equal' : 'greater', ...(o.sin ? { depthBias: -2, depthBiasSlopeScale: -1.5 } : {}) } : undefined }); };
  const VR = [{ arrayStride: 20, attributes: [{ shaderLocation: 0, offset: 0, format: 'unorm16x4' }, { shaderLocation: 1, offset: 8, format: 'snorm16x2' }, { shaderLocation: 2, offset: 12, format: 'unorm8x4' }, { shaderLocation: 3, offset: 16, format: 'unorm8x4' }] }];
  const pose3 = POSE.replaceAll('@group(1)', '@group(3)'), gota = (c) => pinta(PINTADO + pose3 + GOTAS.replaceAll('CLASE', String(c)), capa(L0, Lpin, Lsal, Lpose), { n: `gotas ${c}`, mezcla: 1, tira: 1 });
  const compu = (e) => G.createComputePipelineAsync({ layout: capa(L0, Lbru), compute: { module: modulo(comun + BRUMA, 'bruma'), entryPoint: e } });
  const [pRoca, pRocaS, pDra, pDraS, pFon, pLago, pCor, pG0, pG1, pG2, cIny, cInt] = await Promise.all([
    pinta(ROCA, capa(L0, Lroca), { n: 'roca', buffers: VR, cara: 'back', pro: 'si' }), pinta(ROCA, capa(L0, Lroca), { n: 'roca sombra', buffers: VR, vs: 'vsSol', sin: 1, pro: 'si' }),
    pinta(POSE + DRAGON, capa(L0, Lpose, Ldra), { n: 'dragon', pro: 'si' }), pinta(POSE + DRAGON, capa(L0, Lpose, Ldra), { n: 'dragon sombra', vs: 'vsSol', sin: 1, pro: 'si' }),
    pinta(FONDO, capa(L0), { n: 'fondo', pro: 'mira' }), pinta(PINTADO + LAGO, capa(L0, Lpin), { n: 'lago' }), pinta(PINTADO + CORTINA, capa(L0, Lpin), { n: 'cortina', mezcla: 1, cara: 'front' }), gota(0), gota(1), gota(2), compu('inyecta'), compu('integra')]);
  const post = (code, format) => { const m = modulo(code); return G.createRenderPipelineAsync({ layout: 'auto', vertex: { module: m }, fragment: { module: m, targets: [{ format }] } }); };
  const ctx = canvas.getContext('webgpu'), fin = navigator.gpu.getPreferredCanvasFormat(); ctx.configure({ device: G, format: fin, alphaMode: 'opaque' });
  const [pMem, pBaj, pSub, pRev] = await Promise.all([post(MEMORIA, HDR), post(BAJA, HDR), G.createRenderPipelineAsync({ layout: 'auto', vertex: { module: modulo(SUBE) }, fragment: { module: modulo(SUBE), targets: [{ format: HDR, blend: { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'zero' } } }] } }), post(REVELA, fin)]);

  // estilos: aplanar y entintar antes del suavizado, y un revelado que sabe de estilos. Solo se usan cuando hay alguno a la vista
  const Ltin = forma('t p t', 2), Lrev = forma('b t t t s p t', 2), postE = (code, l, format) => { const m = modulo(comun + code, 'estilo'); return G.createRenderPipelineAsync({ layout: capa(L0, l), vertex: { module: m }, fragment: { module: m, entryPoint: 'fs', targets: [{ format }] } }); };
  const [pTin, pRevE] = await Promise.all([postE(PINTADO + TINTA, Ltin, HDR), postE(BASE_REVELA.replaceAll('@group(0)', '@group(1)') + REVELA_E, Lrev, fin)]);

  fase('sombreadores'); avisa('Primera luz');
  const g0 = (n, s, d) => grupo(L0, [uM, sRep, sFij, sCmp, s, d, tCie, tRui, n, tOla, bHue], [{ binding: 16, resource: { buffer: est.u } }]);
  const gRoca = grupo(Lroca, [tC, tN, bR]), gPose = grupo(Lpose, [bDV, bHu]), gSal = grupo(Lsal, [bSa, bRit]);
  const gris = async (c) => { const t = tex(1, 1, 'rgba8unorm', X.TEXTURE_BINDING | X.COPY_DST); G.queue.writeTexture({ texture: t }, new Uint8Array(c), { bytesPerRow: 4 }, [1, 1]); return t; };
  for (const p of dr.partes) { const f = p.fotos; p.g = grupo(Ldra, [f.color ? pila([f.color], 'rgba8unorm-srgb') : await gris([255, 255, 255, 255]), f.normal ? pila([f.normal], 'rgba8unorm') : await gris([128, 128, 255, 255]), f.orm ? pila([f.orm], 'rgba8unorm') : await gris([255, 128, 0, 255]), bufer(new Float32Array([...p.color, p.ala ? 1 : 0, f.color ? 1 : 0, 0, 0]), B.UNIFORM)]); }

  const solVP = plana(so.X, so.Y, so.L, so.x, so.y, so.z);
  const gSS = g0(vNada, tNada, tNada);     // para pintar sombras
  { // sombra de la montaña: lo cocido y, encima, la roca con todo su detalle
    dM.set(solVP, 48); G.queue.writeBuffer(uM, 0, dM);
    const t = tex(so.n, so.n, 'r16uint', X.TEXTURE_BINDING | X.COPY_DST); G.queue.writeTexture({ texture: t }, so.d, { bytesPerRow: so.n * 2 }, [so.n, so.n]);
    const m = modulo(SOMBRA0.replaceAll('ANCHO', `${A.sombra}.`)), p = G.createRenderPipeline({ layout: 'auto', vertex: { module: m }, fragment: { module: m, targets: [] }, depthStencil: { format: PRO, depthWriteEnabled: true, depthCompare: 'always' } });
    const e = G.createCommandEncoder(), q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: tSol.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } });
    q.setPipeline(p); q.setBindGroup(0, grupo(p.getBindGroupLayout(0), [t])); q.draw(3);
    q.setPipeline(pRocaS); q.setBindGroup(0, gSS); q.setBindGroup(1, gRoca); q.setVertexBuffer(0, bRV); q.setIndexBuffer(bRI, 'uint32'); q.drawIndexed(va.ni); q.end(); G.queue.submit([e.finish()]);
  }

  const calcula = (code, layout, entryPoint = 'main', n = '') => G.createComputePipelineAsync({ layout, compute: { module: modulo(comun + code, n), entryPoint } });
  const piezas = (await Promise.all(PIEZAS.map(async (abre) => { try { return await (await abre()).crea({ G, L0, Lpin, Lpose, gPose, plano, rit, enT, dr, va, url, ajustes: A, bufer, tex, pila, forma, grupo, modulo, pinta, calcula, capa }); } catch (e) { console.error(e); avisa(`Falta una pieza: ${e.message}`); return null; } }))).filter(Boolean);

  await G.queue.onSubmittedWorkDone(); fase('primera sombra y piezas');
  // ---------- tamaños ----------
  let W = 0, H = 0, w = 0, h = 0, S = null, esc = escala;
  function tam(cw, ch, dpr = 1) {
    const a = Math.max(64, Math.round(cw * dpr)), b = Math.max(64, Math.round(ch * dpr)); if (a === W && b === H && S) return;
    W = a; H = b; const k = esc || Math.min(0.8, Math.max(0.45, Math.sqrt(1.35e6 / (W * H)))); w = Math.max(32, Math.round(W * k)); h = Math.max(32, Math.round(H * k)); /* sin escala fija, unos 1,35 M de puntos */ canvas.width = W; canvas.height = H;
    if (S) for (const t of S.todo) t.destroy();
    const R = X.RENDER_ATTACHMENT | X.TEXTURE_BINDING, todo = [], T = (...a2) => { const t = tex(...a2); todo.push(t); return t; };
    nie[1] = Math.max(8, Math.round((nie[0] * H) / W));
    const col = T(w, h, HDR, R | X.COPY_SRC), copia = T(w, h, HDR, X.TEXTURE_BINDING | X.COPY_DST), tin = T(w, h, HDR, R), mov = T(w, h, MOV, R), pro = T(w, h, PRO, R), his = [T(W, H, HDR, R), T(W, H, HDR, R)], uv = X.TEXTURE_BINDING | X.STORAGE_BINDING, br = [0, 1, 2].map(() => T(nie[0], nie[1], HDR, uv, { capas: nie[2], dim: '3d' }));
    const bri = []; for (let i = 0, a2 = W >> 1, b2 = H >> 1; i < 6; i++, a2 >>= 1, b2 >>= 1) bri.push(T(Math.max(1, a2), Math.max(1, b2), HDR, R));
    const uP = G.createBuffer({ size: 48, usage: B.UNIFORM | B.COPY_DST }), uR = G.createBuffer({ size: 32, usage: B.UNIFORM | B.COPY_DST }); todo.push(uP, uR);
    const PG = (p, r) => grupo(p.getBindGroupLayout(0), r);
    S = { todo, col, copia, mov, pro, his, br, bri, uP, uR, turno: 0, hay: false,
      gE: g0(br[2], tSol, tDra), gC: g0(vNada, tSol, tDra), gPin: grupo(Lpin, [copia, pro]), gIny: [0, 1].map((i) => grupo(Lbru, [br[i], br[1 - i]])), gInt: [0, 1].map((i) => grupo(Lbru, [br[2], br[i]])),
      tin, gTin: grupo(Ltin, [col, pro, mov]), gMem: [col, tin].map((de) => [0, 1].map((i) => PG(pMem, [uP, de, mov, his[1 - i], sFij, pro]))), gRevE: [0, 1].map((i) => grupo(Lrev, [uR, his[i], mov, bri[0], sFij, pro, est.tLet])), gBaj: [0, 1].map((i) => bri.map((_, k) => PG(pBaj, [k ? bri[k - 1] : his[i], sFij]))), gSub: bri.slice(1).map((b2) => PG(pSub, [b2, sFij])), gRev: [0, 1].map((i) => PG(pRev, [uR, his[i], mov, bri[0], sFij])) };
  }

  // ---------- un fotograma ----------
  const PASES = ['sombra', 'bruma', 'escena', 'agua', 'tinta', 'suavizado', 'brillo', 'revelado'], nq = PASES.length * 2;
  const med = mide ? { q: G.createQuerySet({ type: 'timestamp', count: nq }), r: G.createBuffer({ size: nq * 8, usage: B.QUERY_RESOLVE | B.COPY_SRC }), l: G.createBuffer({ size: nq * 8, usage: B.COPY_DST | B.MAP_READ }), libre: true, ms: 0, de: PASES.map(() => 0) } : null;
  const reloj = (si, nombre, trozo = 3) => { if (!si) return {}; const k = PASES.indexOf(nombre) * 2; return { timestampWrites: { querySet: med.q, ...(trozo & 1 ? { beginningOfPassWriteIndex: k } : {}), ...(trozo & 2 ? { endOfPassWriteIndex: k + 1 } : {}) } }; };
  let cpu = 0;
  let n = 0, ant = null, tAnt = -9, trz = 0;
  function cuadro(t, dt, cam) {
    if (!vivo || !S) return;
    const c0 = performance.now();
    const corte = !ant || Math.abs(t - tAnt) > 0.25 || cam.corte; if (corte) S.hay = false;
    const j = S.sinTemblor ? [0, 0] : [halton((n % 32) + 1, 2) - 0.5, halton((n % 32) + 1, 3) - 0.5], c = camara(cam, W / H, [(2 * j[0]) / w, (-2 * j[1]) / h]), p = corte ? c : ant, ta = enT(rit, t), tb = corte ? ta - 1 / 60 : enT(rit, tAnt), fr = Math.min(nf - 1.01, Math.max(0, t * plano.fps)), fb = corte ? fr : Math.min(nf - 1.01, Math.max(0, tAnt * plano.fps));
    const dp = enT(plano.dragon.pos, t), ce = [so.X, so.Y, so.L].map((q) => v.punto(q, dp)), R = 17, draVP = plana(so.X, so.Y, so.L, [ce[0] - R, ce[0] + R], [ce[1] - R, ce[1] + R], [ce[2] - 22, ce[2] + 22]);
    const expo = A.exposicion * diafragma(Math.min(t, 11.99)), dib = est.prepara(t, dt, c, W / H, expo);
    let o = 0; const pon = (...a) => { for (const x of a) { dM[o++] = x; } };
    dM.set(c.vp, 0); dM.set(c.vpN, 16); dM.set(p.vpN, 32); dM.set(solVP, 48); dM.set(draVP, 64); o = 80;
    pon(...c.pos, cam.near, ...c.f, cam.far, ...c.r, c.tx, ...c.u, c.ty, ...p.pos, 0, ...p.f, 0, ...p.r, p.tx, ...p.u, p.ty, ...sol, n, w, h, 1 / w, 1 / h, t, ta, Math.max(ta - tb, 0), enT(plano.ritmo, t) / 48, fr, fb, dr.nh, nf, centro[0], centro[1], centro[2], radio(t), ...nie, S.hay ? 0.9 : 0, j[0], j[1], 0, 0);
    G.queue.writeBuffer(uM, 0, dM); G.queue.writeBuffer(S.uP, 0, new Float32Array([w, h, 1 / w, 1 / h, W, H, 1 / W, 1 / H, j[0], j[1], S.hay ? 1 : 0, 0])); G.queue.writeBuffer(S.uR, 0, new Float32Array([W, H, 1 / W, 1 / H, expo, t, Math.min(1, 1 / 48 / Math.max(dt || 1 / 60, 1 / 240)) * (S.hay ? 0.8 : 0), 0.055]));
    const i = S.turno, e = G.createCommandEncoder(), lapso = med && med.libre, F = { t, dt, ta, cam: c, corte }; for (const x of piezas) x.antes?.(e, F);
    { const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: tDra.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' }, ...reloj(lapso, 'sombra') }); q.setPipeline(pDraS); q.setBindGroup(0, gSS); q.setBindGroup(1, gPose); q.setIndexBuffer(bDI, 'uint32'); for (const d of dr.partes) { q.setBindGroup(2, d.g); q.drawIndexed(d.n, 1, d.i); } for (const x of piezas) { q.setBindGroup(0, gSS); x.sombra?.(q, F); } q.end(); }
    { const q = e.beginComputePass(reloj(lapso, 'bruma')); q.setBindGroup(0, S.gC); q.setPipeline(cIny); q.setBindGroup(1, S.gIny[i]); q.dispatchWorkgroups(...nie.map((x) => Math.ceil(x / 4))); q.setPipeline(cInt); q.setBindGroup(1, S.gInt[i]); q.dispatchWorkgroups(Math.ceil(nie[0] / 8), Math.ceil(nie[1] / 8)); q.end(); }
    { const q = e.beginRenderPass({ colorAttachments: [{ view: S.col.createView(), loadOp: 'clear', storeOp: 'store' }, { view: S.mov.createView(), loadOp: 'clear', storeOp: 'store' }], depthStencilAttachment: { view: S.pro.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' }, ...reloj(lapso, 'escena') });
      q.setBindGroup(0, S.gE); q.setPipeline(pDra); q.setBindGroup(1, gPose); q.setIndexBuffer(bDI, 'uint32'); for (const d of dr.partes) { q.setBindGroup(2, d.g); q.drawIndexed(d.n, 1, d.i); }
      q.setPipeline(pRoca); q.setBindGroup(1, gRoca); q.setVertexBuffer(0, bRV); q.setIndexBuffer(bRI, 'uint32'); trz = 0;
      const lejania = (k) => Math.hypot(...[0, 1, 2].map((a) => (k.lo[a] + k.hi[a]) / 2 - c.pos[a]));      // de cerca a lejos: lo tapado no se pinta
      if (n % 8 === 0 || corte) { for (const k of va.trozos) k.lej = lejania(k); va.trozos.sort((a, b) => a.lej - b.lej); }
      for (const k of va.trozos) { // solo los trozos que caen en la imagen
        const m = [0, 1, 2].map((a) => (k.lo[a] + k.hi[a]) / 2), r = Math.hypot(...[0, 1, 2].map((a) => k.hi[a] - k.lo[a])) / 2, d = v.menos(m, c.pos), z = v.punto(d, c.f), x = Math.abs(v.punto(d, c.r)), y = Math.abs(v.punto(d, c.u));
        if (z < -r || x > z * c.tx + r * Math.hypot(1, c.tx) || y > z * c.ty + r * Math.hypot(1, c.ty)) continue; q.drawIndexed(k.n, 1, k.i); trz += k.n / 3; }
      for (const x of piezas) { q.setBindGroup(0, S.gE); x.opaco?.(q, F); } q.setBindGroup(0, S.gE);
      q.setPipeline(pFon); q.draw(3); q.end(); }
    e.copyTextureToTexture({ texture: S.col }, { texture: S.copia }, [w, h]);
    { const q = e.beginRenderPass({ colorAttachments: [{ view: S.col.createView(), loadOp: 'load', storeOp: 'store' }, { view: S.mov.createView(), loadOp: 'load', storeOp: 'store' }], ...reloj(lapso, 'agua') });
      q.setBindGroup(0, S.gE); q.setBindGroup(1, S.gPin); q.setPipeline(pLago); q.draw(6); q.setPipeline(pCor); q.draw(36, 5);
      q.setBindGroup(2, gSal); q.setBindGroup(3, gPose); if (t > plano.agua.sombra[0]) { q.setPipeline(pG1); const po = 1 - 0.88 * est.dibujo; /* en dibujo, menos gotas: si no, son ruido */ q.draw(4, A.nubes); q.setPipeline(pG0); q.draw(4, Math.round(A.gotas * po)); q.setPipeline(pG2); q.draw(4, Math.round(A.escurre * po)); } for (const x of piezas) { q.setBindGroup(0, S.gE); q.setBindGroup(1, S.gPin); x.agua?.(q, F); } q.end(); }
    const pasa = (view, p2, gr, carga = 'clear', mas = {}) => { const q = e.beginRenderPass({ colorAttachments: [{ view, loadOp: carga, storeOp: 'store' }], ...mas }); q.setPipeline(p2); q.setBindGroup(0, gr); q.draw(3); q.end(); };
    if (dib) { const q = e.beginRenderPass({ colorAttachments: [{ view: S.tin.createView(), loadOp: 'clear', storeOp: 'store' }], ...reloj(lapso, 'tinta') }); q.setPipeline(pTin); q.setBindGroup(0, S.gE); q.setBindGroup(1, S.gTin); q.draw(3); q.end(); }
    pasa(S.his[i].createView(), pMem, S.gMem[dib ? 1 : 0][i], 'clear', reloj(lapso, 'suavizado')); S.bri.forEach((b, k) => pasa(b.createView(), pBaj, S.gBaj[i][k], 'clear', k ? {} : reloj(lapso, 'brillo', 1))); for (let k = S.bri.length - 2; k >= 0; k--) pasa(S.bri[k].createView(), pSub, S.gSub[k], 'load', k ? {} : reloj(lapso, 'brillo', 2));
    if (dib) { const q = e.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' }], ...reloj(lapso, 'revelado') }); q.setPipeline(pRevE); q.setBindGroup(0, S.gE); q.setBindGroup(1, S.gRevE[i]); q.draw(3); q.end(); }
    else pasa(ctx.getCurrentTexture().createView(), pRev, S.gRev[i], 'clear', reloj(lapso, 'revelado'));
    if (lapso) { e.resolveQuerySet(med.q, 0, nq, med.r, 0); e.copyBufferToBuffer(med.r, 0, med.l, 0, nq * 8); med.libre = false; }
    G.queue.submit([e.finish()]);
    if (lapso) med.l.mapAsync(1).then(() => { const b = new BigInt64Array(med.l.getMappedRange()); const x = PASES.map((_, k) => Math.max(0, Number(b[k * 2 + 1] - b[k * 2]) / 1e6)), ms = Math.max(0, Number(b[nq - 1] - b[0]) / 1e6), z = med.ms ? 0.9 : 0; med.l.unmap(); med.ms = med.ms * z + ms * (1 - z); med.de = med.de.map((a, k) => a * z + x[k] * (1 - z)); med.libre = true; }, () => {});
    S.hay = true; S.turno = 1 - i; ant = c; tAnt = t; n++; cpu += (performance.now() - c0 - cpu) * (n < 3 ? 1 : 0.1);
  }
  return {
    plano, tam, cuadro, estilo: (k) => est.pon(k), frente: (p) => est.mueve(p),
    cam: (t) => ({ pos: enT(plano.camara.pos, t), target: enT(plano.camara.target, t), fov: enT(plano.camara.fov, t), near: 0.3, far: 3000 }),
    datos: () => `${w}×${h} ampliado a ${W}×${H} · ${(trz / 1e6).toFixed(2)} M de triángulos${med?.ms ? ` · GPU ${med.ms.toFixed(1)} ms` : ''} · procesador ${cpu.toFixed(1)} ms`,
    detalle: () => ({ cpu, gpu: med ? Object.fromEntries(PASES.map((k, q) => [k, med.de[q]])) : null, carga: fases }),
    escala: (x) => { esc = x; const a = W, b = H; W = 0; tam(a, b); }, espera: () => G.queue.onSubmittedWorkDone(),
    fuera: () => { vivo = false; for (const x of piezas) x.fuera?.(); est.fuera(); G.destroy(); },
  };
}
