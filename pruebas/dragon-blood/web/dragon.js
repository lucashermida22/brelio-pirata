// El dragón, en WebGPU a pelo. ?banco=1 mide sin ventana; ?t=2.2&foto=1 deja un fotograma quieto; ?n=20 dibuja 20 dragones.
const q = new URLSearchParams(location.search), nota = document.getElementById('n'), lienzo = document.getElementById('c');
const T0 = performance.now(), num = (k, d) => (q.has(k) ? +q.get(k) : d);
const resta = (a, b) => a.map((x, i) => x - b[i]), punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], uni = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); }, cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }), reloj = ad.features.has('timestamp-query');
const G = await ad.requestDevice({ requiredFeatures: ['texture-compression-bc', ...(reloj ? ['timestamp-query'] : [])] }), U = GPUBufferUsage, X = GPUTextureUsage;
G.addEventListener('uncapturederror', (e) => { nota.textContent = e.error.message; console.error(e.error.message); });

const pak = await (await fetch('dragon.pak')).arrayBuffer(), h = new Uint32Array(pak, 0, 64), hf = new Float32Array(pak, 0, 64);
const [, nv, ni, nh, nf, fps, i0, tam, niv, ew, eh, eniv] = h, of = h.subarray(13, 23), sol = [...hf.subarray(24, 27)], esol = [...hf.subarray(28, 31)];
const sh = new Float32Array(pak, h[23], 36);
const bufer = (o, n, usage) => { const b = G.createBuffer({ size: n, usage: usage | U.COPY_DST }); G.queue.writeBuffer(b, 0, pak, o, n); return b; };
const bV = bufer(of[0], nv * 64, U.STORAGE), bI = bufer(of[1], ni * 4, U.INDEX), bH = bufer(of[2], nf * nh * 48, U.STORAGE), bM = G.createBuffer({ size: 384, usage: U.UNIFORM | U.COPY_DST });
const foto = (o, w, a, niveles, format, bloque, bytes) => {
  const t = G.createTexture({ size: [w, a], mipLevelCount: niveles, format, usage: X.TEXTURE_BINDING | X.COPY_DST });
  for (let m = 0; m < niveles; m++) { const x = w >> m, y = a >> m, fila = (x / bloque) * bytes; G.queue.writeTexture({ texture: t, mipLevel: m }, pak, { offset: o, bytesPerRow: fila }, [x, y]); o += fila * (y / bloque); }
  return t;
};
const fotos = [0, 1, 2, 3, 4, 5].map((i) => foto(of[3 + i], tam, tam, niv, i % 3 ? 'bc7-rgba-unorm' : 'bc7-rgba-unorm-srgb', 4, 16)), env = foto(of[9], ew, eh, eniv, 'rgb9e5ufloat', 1, 4);

const mod = G.createShaderModule({ code: await (await fetch('dragon.wgsl')).text() }), VF = GPUShaderStage.VERTEX, F = GPUShaderStage.FRAGMENT;
const L = [
  [{ binding: 0, visibility: VF | F, buffer: {} }, { binding: 1, visibility: VF, buffer: { type: 'read-only-storage' } }, { binding: 2, visibility: VF, buffer: { type: 'read-only-storage' } }],
  [{ binding: 0, visibility: F, texture: {} }, { binding: 1, visibility: F, texture: { sampleType: 'depth' } }, { binding: 2, visibility: F, sampler: {} }, { binding: 3, visibility: F, sampler: { type: 'comparison' } }],
  [0, 1, 2].map((binding) => ({ binding, visibility: F, texture: {} })), [{ binding: 0, visibility: F, texture: { sampleType: 'unfilterable-float' } }], [],
].map((entries) => G.createBindGroupLayout({ entries })), disp = (...i) => G.createPipelineLayout({ bindGroupLayouts: i.map((k) => L[k]) });
const formato = navigator.gpu.getPreferredCanvasFormat(), PZ = { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' };
const tubo = (vs, fs, layout, destino, muestras, depthStencil, cullMode = 'none') => G.createRenderPipelineAsync({ layout, vertex: { module: mod, entryPoint: vs }, ...(fs && { fragment: { module: mod, entryPoint: fs, targets: [{ format: destino }] } }), primitive: { cullMode }, multisample: { count: muestras }, ...(depthStencil && { depthStencil }) });
const [pSom, pCue, pAla, pFon, pFin] = await Promise.all([
  tubo('vsSombra', null, disp(0), null, 1, { ...PZ, depthBias: 2, depthBiasSlopeScale: 2 }), tubo('vs', 'fsCuerpo', disp(0, 1, 2), 'rgba16float', 4, PZ, 'back'), tubo('vs', 'fsAla', disp(0, 1, 2), 'rgba16float', 4, PZ),
  tubo('vsPantalla', 'fsFondo', disp(0, 1), 'rgba16float', 4, { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'less-equal' }), tubo('vsPantalla', 'fsFinal', disp(4, 4, 4, 3), formato, 1),
]);
const tex = (w, a, format, usage, sampleCount = 1) => G.createTexture({ size: [w, a], format, usage, sampleCount }), v = (t) => t.createView();
const som = tex(4096, 4096, 'depth32float', X.RENDER_ATTACHMENT | X.TEXTURE_BINDING), vSom = v(som), grupo = (k, r) => G.createBindGroup({ layout: L[k], entries: r.map((resource, binding) => ({ binding, resource })) });
const g0 = grupo(0, [{ buffer: bM }, { buffer: bV }, { buffer: bH }]), g1 = grupo(1, [v(env), vSom, G.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 8 }), G.createSampler({ compare: 'less-equal', magFilter: 'linear', minFilter: 'linear' })]), gC = grupo(2, fotos.slice(0, 3).map(v)), gA = grupo(2, fotos.slice(3).map(v)), g4 = grupo(4, []);

let W = 0, A = 0, hdr, ms, pz, vHdr, gF;
function medida(w, a) { if (w === W && a === A) return; W = w; A = a; for (const t of [hdr, ms, pz]) t?.destroy(); hdr = tex(w, a, 'rgba16float', X.RENDER_ATTACHMENT | X.TEXTURE_BINDING); const M4 = X.RENDER_ATTACHMENT | (X.TRANSIENT_ATTACHMENT || 0); ms = tex(w, a, 'rgba16float', M4, 4); pz = tex(w, a, 'depth32float', M4, 4); vHdr = v(hdr); gF = grupo(3, [vHdr]); ms.v = v(ms); pz.v = v(pz); }
const M = new Float32Array(96);
function marco(t, n) {
  const an = .75 + t * .22, R = n > 1 ? 34 + 16 * Math.sqrt(n) : 25, cam = [Math.cos(an) * R, 1.5 + (n > 1 ? 14 : 0), Math.sin(an) * R], ty = Math.tan(.33), tx = ty * W / A;
  const mira = (o, a) => { const f = uni(resta(a, o)), r = uni(cruz(f, [0, 1, 0])); return [f, r, cruz(r, f)]; };
  const [f, r, u] = mira(cam, [0, 2.2, 0]), z = 1000 / 999.5, fila = (i, o, a, k, d) => { M[o + i] = a[0] * k; M[o + 4 + i] = a[1] * k; M[o + 8 + i] = a[2] * k; M[o + 12 + i] = d; };
  fila(0, 0, r, 1 / tx, -punto(r, cam) / tx); fila(1, 0, u, 1 / ty, -punto(u, cam) / ty); fila(2, 0, f, z, -punto(f, cam) * z - .5 * z); fila(3, 0, f, 1, -punto(f, cam));
  const S = 15 + (n > 1 ? 26 * Math.sqrt(n) : 0), D = 2 * S + 20, c = [0, 2, 0], o = c.map((x, i) => x + sol[i] * D / 2), [sf, sr, su] = mira(o, c);
  fila(0, 16, sr, 1 / S, -punto(sr, o) / S); fila(1, 16, su, 1 / S, -punto(su, o) / S); fila(2, 16, sf, 1 / D, -punto(sf, o) / D); fila(3, 16, [0, 0, 0], 0, 1);
  M.set([...cam, 0, ...r, tx, ...u, ty, ...f, 0, ...sol, 0, ...esol, 0, (t * fps) % (nf - 1.001), nh, 0, 0], 32); M.set(sh, 60);
}
const NQ = 64, qs = reloj && G.createQuerySet({ type: 'timestamp', count: 2 }), qr = reloj && G.createBuffer({ size: 256, usage: U.QUERY_RESOLVE | U.COPY_SRC }), libres = []; let gpuSuma = 0, gpuN = 0;
function pinta(t, n, salida) {
  marco(t, n); G.queue.writeBuffer(bM, 0, M); const e = G.createCommandEncoder();
  const carne = (p, a, b, conPiel) => { p.setBindGroup(0, g0); p.setIndexBuffer(bI, 'uint32'); p.setPipeline(a); if (conPiel) { p.setBindGroup(1, g1); p.setBindGroup(2, gC); } for (let k = 0; k < n; k++) p.drawIndexed(i0, 1, 0, 0, k); if (conPiel) { p.setPipeline(b); p.setBindGroup(2, gA); } for (let k = 0; k < n; k++) p.drawIndexed(ni - i0, 1, i0, 0, k); };
  let p = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: vSom, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' }, ...(qs && { timestampWrites: { querySet: qs, beginningOfPassWriteIndex: 0 } }) }); carne(p, pSom, pSom, false); p.end();
  p = e.beginRenderPass({ colorAttachments: [{ view: ms.v, resolveTarget: vHdr, loadOp: 'clear', storeOp: 'discard' }], depthStencilAttachment: { view: pz.v, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'discard' } }); carne(p, pCue, pAla, true); p.setPipeline(pFon); p.draw(3); p.end();
  p = e.beginRenderPass({ colorAttachments: [{ view: salida, loadOp: 'clear', storeOp: 'store' }], ...(qs && { timestampWrites: { querySet: qs, endOfPassWriteIndex: 1 } }) }); p.setPipeline(pFin); p.setBindGroup(0, g4); p.setBindGroup(1, g4); p.setBindGroup(2, g4); p.setBindGroup(3, gF); p.draw(3); p.end();
  let l; if (qs) { l = libres.pop() || G.createBuffer({ size: 16, usage: U.MAP_READ | U.COPY_DST }); e.resolveQuerySet(qs, 0, 2, qr, 0); e.copyBufferToBuffer(qr, 0, l, 0, 16); }
  G.queue.submit([e.finish()]);
  if (l) l.mapAsync(GPUMapMode.READ).then(() => { const x = new BigUint64Array(l.getMappedRange()); const d = Number(x[1] - x[0]) / 1e6; if (d > 0 && d < 1e4) { gpuSuma += d; gpuN++; } l.unmap(); libres.push(l); });
}
async function banco() {
  medida(2560, 1440); const s = tex(W, A, formato, X.RENDER_ATTACHMENT | X.COPY_SRC), vs = v(s), res = { arranque_ms: 0 };
  pinta(0, 1, vs); await G.queue.onSubmittedWorkDone(); res.arranque_ms = +(performance.now() - T0).toFixed(1);
  for (const [n, N] of [[1, num('cuadros', 900)], [20, num('cuadros', 900) / 3]]) {
    for (let i = 0; i < 60 && !q.has('corto'); i++) { pinta(i / 60, n, vs); if (i % 2) await G.queue.onSubmittedWorkDone(); }
    await G.queue.onSubmittedWorkDone(); gpuSuma = gpuN = 0; let cpu = 0; const cola = [], a = performance.now();
    for (let i = 0; i < N; i++) { const b = performance.now(); pinta(i / 60, n, vs); cpu += performance.now() - b; cola.push(G.queue.onSubmittedWorkDone()); if (cola.length > 1) await cola.shift(); }
    await Promise.all(cola); res[`${n}_dragones`] = { ms_por_imagen: +((performance.now() - a) / N).toFixed(3), procesador_ms: +(cpu / N).toFixed(4), grafica_ms: gpuN ? +(gpuSuma / gpuN).toFixed(3) : null };
  }
  nota.textContent = JSON.stringify(res, null, 1); document.title = 'BANCO ' + JSON.stringify(res); window.res = res; if (q.has('avisa')) fetch('/res', { method: 'POST', body: JSON.stringify(res) });
}
if (q.has('banco')) await banco();
else {
  const c = lienzo.getContext('webgpu'), n = num('n', 1); c.configure({ device: G, format: formato, alphaMode: 'opaque' });
  const mide = () => { if (q.has('avisa')) { lienzo.width = 2560; lienzo.height = 1440; return; } const d = q.has('foto') ? 1 : devicePixelRatio; lienzo.width = Math.round(innerWidth * d); lienzo.height = Math.round(innerHeight * d); }; mide(); addEventListener('resize', mide);
  let antes = 0, cuenta = 0, cpu = 0, ult = performance.now(); nota.textContent = '';
  const paso = (ahora) => { if (!q.has('foto')) requestAnimationFrame(paso); if (ahora - antes < 1000 / 60 - 1.5) return; antes = ahora; const a = performance.now(); medida(lienzo.width, lienzo.height); pinta(num('t', ahora / 1000), n, c.getCurrentTexture().createView()); cpu += performance.now() - a; cuenta++; if (a - ult > 1000) { nota.textContent = `Web (Chrome)   ${Math.round(cuenta * 1000 / (a - ult))} fps   procesador ${(cpu / cuenta).toFixed(2)} ms   gráfica ${gpuN ? (gpuSuma / gpuN).toFixed(2) : '?'} ms`; cuenta = cpu = gpuSuma = gpuN = 0; ult = a; } window.hecho = 1; if (q.has('avisa')) lienzo.toBlob((b) => fetch('/res', { method: 'POST', body: b })); };
  requestAnimationFrame(paso);
}
