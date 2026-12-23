// Mundo grande: terreno de varios kilómetros, bosque y piedras en masa. Es una pieza del motor (motor/webgpu/index.js).
//   const mundo = await creaMundo(k, { zona });      dentro de monta(k); fabrica el relieve en envíos cortos, sin parar lo que se esté viendo
//   mundo.alto(x, z)                                 altura del suelo, para no chocar
// Para una zona hecha entera de esto, con su cielo y su aire, basta zonaMundo() de zona.js.
// El mundo lo describe un objeto con: id, sol.dir, agua (metros, o null), altura, siembra y materia (WGSL), y especies. Hay ejemplos en zonas/.
// El relieve sale de una fórmula calculada en la gráfica o, si la zona trae `mapa`, de un sitio real medido (ver zonas/yosemite.js y tools/yosemite.py). Fotos, árboles y memoria de trabajo se comparten entre zonas.
import { ALTURA, MEDIDA, JUNTA, COPAS, NORMAL, MITAD, SOMBRA, LUZ, TOPES } from './relieve.wgsl.js';
import { TERRENO, AGUA, MONTE } from './terreno.wgsl.js';
import { ELIGE, MALLA, REAL, LEJANA, RETRATO, LADO, HUECOS } from './siembra.wgsl.js';
import { modelos, hojas, arbolesReales, VARIAS } from './modelos.js';
import { FOTOS } from './fotos.js';
import { creaHierba } from './hierba.js';
import { creaMenudo } from './menudo.js';

const F32 = (...a) => new Float32Array(a), FINO = 8192, LEJOS = 32768, PARCELAS = FINO / LADO;
// Altura de los árboles, a 512 puntos: en cada uno, el más alto de su cuadro de 16 m y de los de al lado, con lo que crece de más al sembrarlo
function techoDe(foto) {
  const n = 512, L = foto.width, c = new OffscreenCanvas(L, L).getContext('2d', { willReadFrequently: true }); c.drawImage(foto, 0, 0); const d = c.getImageData(0, 0, L, L).data, w = L / n, a = new Float32Array(n * n), m = new Float32Array(n * n);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const i = Math.floor(y / w) * n + Math.floor(x / w), h = d[(y * L + x) * 4]; if (h > a[i]) a[i] = h; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let h = 0; for (let j = Math.max(0, y - 1); j <= Math.min(n - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(n - 1, x + 1); i++) h = Math.max(h, a[j * n + i]); m[y * n + x] = h < 15 ? 0 : Math.min(52, h / 5 * 1.3); } return { n, m };
}
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const AJUSTES = { n: 4096, luz: 2048, sombra: 2048, radio: 230, vista: 5200, detalle: 1.7, foto: 1024, cerca: 1500, media: 9000, lejos: 260000, pisado: 1 };      // pisado: detalle de lo que se pisa (cerca.wgsl.js); 0, sin él
const tex = (G, w, format, usage, capas = 1, niveles = 1) => G.createTexture({ size: [w, w, capas], format, usage, mipLevelCount: niveles });
const mitades = (G, p, e, t, n, capa = 0) => { const q = e.beginComputePass(); q.setPipeline(p); for (let i = 1; i < n; i++) { const v = (l) => t.createView({ dimension: '2d', baseMipLevel: l, mipLevelCount: 1, baseArrayLayer: capa, arrayLayerCount: 1 }), w = Math.ceil((t.width >> i) / 8); q.setBindGroup(0, G.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: v(i - 1) }, { binding: 1, resource: v(i) }] })); q.dispatchWorkgroups(w, w); } q.end(); };

// Lo que sirve a todas las zonas, una vez por gráfica
const hecho = new WeakMap(), comunes = (k, A) => { if (!hecho.has(k.G)) hecho.set(k.G, compartido(k, A)); return hecho.get(k.G); };
async function compartido(k, A) {
  const { G } = k, B = GPUBufferUsage, X = GPUTextureUsage, UN = B.UNIFORM | B.COPY_DST;
  const bufer = (size, usage) => G.createBuffer({ size, usage });

  const [tC, tN] = await Promise.all(['c', 'n'].map(async (q) => k.deTodas.pila(await Promise.all(FOTOS[q].map((u) => k.foto(u))), q === 'c' ? 'rgba8unorm-srgb' : 'rgba8unorm')));
  const tHo = k.deTodas.pila(hojas(), 'rgba8unorm-srgb'), MO = modelos(await arbolesReales(k, k.deTodas)), nombres = Object.keys(MO), reales = nombres.flatMap((n, i) => (MO[n][0].real ? [i] : [])), rocas = nombres.flatMap((n, i) => (n.startsWith('piedra') ? [i] : [])), familia = (n) => [n, ...(VARIAS[n] ?? [])].map((x) => nombres.indexOf(x));
  const mallas = nombres.map((n) => MO[n].map((m) => ({ vb: k.deTodas.bufer(m.vb, B.VERTEX), ib: k.deTodas.bufer(m.ib, B.INDEX), n: m.n, real: m.real, cada: m.ib.BYTES_PER_ELEMENT === 4 ? 'uint32' : 'uint16' })));
  const VM = [{ arrayStride: 24, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'snorm8x4' }, { shaderLocation: 2, offset: 16, format: 'unorm16x2' }, { shaderLocation: 3, offset: 20, format: 'uint8x4' }] }];
  const sSuave = G.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 4 });

  // cuentas de lo que se pinta: por modelo cerca y media, todas las lejanas juntas, y por modelo su sombra
  const topes = []; let base = 0; const cubo = (n, m) => { topes.push({ n, base, ...m }); base += n; };
  nombres.forEach((_, m) => { cubo(A.cerca, { m, l: 0 }); cubo(A.media, { m, l: 1 }); }); cubo(A.lejos, { lejos: true }); nombres.forEach((_, m) => cubo(9000, { m, l: MO[nombres[m]][2] ? 2 : 1, sombra: true }));
  const bSa = bufer(base * 32, B.STORAGE), bAr = bufer(topes.length * 20, B.STORAGE | B.INDIRECT | B.COPY_DST | B.COPY_SRC), bPa = bufer(16 * 8192, B.STORAGE | B.COPY_DST), dPa = new Float32Array(4 * 8192);
  const cero = new Uint32Array(topes.length * 5); topes.forEach((t, i) => { cero[i * 5] = t.lejos ? 4 : mallas[t.m][t.l].n; });

  // retratos de lejos
  const nR = Math.log2(A.foto / 8) - 1, tFo = tex(G, A.foto, 'rgba8unorm', X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, nombres.length, nR), tFn = tex(G, A.foto, 'rgba8unorm', X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, nombres.length, nR);
  const cMitad = G.createComputePipeline({ layout: 'auto', compute: { module: k.modulo(MITAD, 'mitad') } });
  {
    const m = k.modulo(RETRATO, 'retrato'), p = await G.createRenderPipelineAsync({ layout: 'auto', vertex: { module: m, buffers: VM }, fragment: { module: m, targets: [{ format: 'rgba8unorm' }, { format: 'rgba8unorm' }] }, depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } });
    const z = tex(G, A.foto, 'depth32float', X.RENDER_ATTACHMENT), e = G.createCommandEncoder(), v = (t, i) => t.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1, mipLevelCount: 1 });
    nombres.forEach((n, i) => {
      const f = MO[n][0], q = e.beginRenderPass({ colorAttachments: [{ view: v(tFo, i), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }, { view: v(tFn, i), loadOp: 'clear', storeOp: 'store', clearValue: [0.5, 0.8, 0.5, 0.7] }], depthStencilAttachment: { view: z.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' } });
      q.setPipeline(p); q.setBindGroup(0, G.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: k.deTodas.bufer(F32(0.62, i, f.real ? 1 : 0, f.real?.corteza ?? 0), B.UNIFORM) } }, { binding: 1, resource: (f.real?.color ?? tHo).createView({ dimension: '2d-array' }) }, { binding: 2, resource: sSuave }, { binding: 3, resource: (f.real?.relieve ?? tHo).createView({ dimension: '2d-array' }) }] }));
      q.setVertexBuffer(0, mallas[i][0].vb); q.setIndexBuffer(mallas[i][0].ib, mallas[i][0].cada); q.drawIndexed(f.n, 64); q.end(); mitades(G, cMitad, e, tFo, nR, i); mitades(G, cMitad, e, tFn, nR, i);
    });
    G.queue.submit([e.finish()]); G.queue.onSubmittedWorkDone().then(() => z.destroy());
  }

  const tCerca = tex(G, A.sombra, 'depth32float', X.RENDER_ATTACHMENT | X.TEXTURE_BINDING), tNada = tex(G, 1, 'depth32float', X.RENDER_ATTACHMENT | X.TEXTURE_BINDING), uE = bufer(16 * 4 + 64 + 16 * 32 + 16 + 16 * 33, UN);
  // malla de una parcela: 64 x 64 cuadros
  const ind = new Uint16Array(64 * 64 * 6); { let o = 0; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const a = y * 65 + x; ind.set((x + y) & 1 ? [a, a + 65, a + 1, a + 1, a + 65, a + 66] : [a, a + 65, a + 66, a, a + 66, a + 1], o); o += 6; } }
  const bInd = k.deTodas.bufer(ind, B.INDEX), bNod = bufer(16 * 1024, B.VERTEX | B.COPY_DST), dNod = new Float32Array(4 * 1024);
  return { tC, tN, tHo, tFo: k.deTodas.aprieta(tFo), tFn: k.deTodas.aprieta(tFn), MO, nombres, reales, rocas, familia, mallas, VM, topes, cero, bSa, bAr, bPa, dPa, cMitad, tCerca, tNada, uE, ind, bInd, bNod, dNod };
}

export async function creaMundo(k, { zona, ajustes = {} }) {
  const A = { ...AJUSTES, ...k.ajustes.mundo, ...ajustes }, { G, Lbase } = k, B = GPUBufferUsage, X = GPUTextureUsage, bufer = (size, usage) => G.createBuffer({ size, usage });
  const { tC, tN, tHo, tFo, tFn, MO, nombres, reales, rocas, familia, mallas, VM, topes, cero, bSa, bAr, bPa, dPa, cMitad, tCerca, tNada, uE, ind, bInd, bNod, dNod } = await comunes(k, A);

  // ---------- formas ----------
  const VF = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, C = GPUShaderStage.COMPUTE;
  const L1 = k.forma('b z z t t t t p a', VF | C), L2t = k.forma('a a', GPUShaderStage.FRAGMENT), L2a = k.forma('t p', GPUShaderStage.FRAGMENT), L2m = k.forma('r b a a', VF);
  const alm = (type, binding) => ({ binding, visibility: C, buffer: { type } }), L2e = G.createBindGroupLayout({ entries: [alm('read-only-storage', 0), alm('storage', 1), alm('storage', 2)] });
  const NOD = [{ arrayStride: 16, stepMode: 'instance', attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x4' }] }];
  const dE = new Float32Array(uE.size / 4), mSol = [MALLA, REAL].map((c) => k.modulo(k.comun + c, 'planta sombra'));
  const [pMalla, pReal, pLejana, pSol, pSolReal, pAgua, pMonte] = await Promise.all([
    k.pinta(MALLA, k.capa(Lbase, L1, L2m), { n: 'planta', buffers: VM, pro: 'si' }), k.pinta(REAL, k.capa(Lbase, L1, L2m), { n: 'árbol', buffers: VM, pro: 'si' }), k.pinta(LEJANA(reales, rocas), k.capa(Lbase, L1, L2m), { n: 'planta lejana', tira: 1, pro: 'si' }),
    ...mSol.map((m) => G.createRenderPipelineAsync({ label: 'planta sombra', layout: k.capa(Lbase, L1, L2m), vertex: { module: m, entryPoint: 'vsSol', buffers: VM }, fragment: { module: m, entryPoint: 'fsSol', targets: [] }, depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater', depthBias: -2, depthBiasSlopeScale: -1.5 } })),
    k.pinta(AGUA, k.capa(Lbase, L1, L2a), { n: 'agua del mundo', tira: 1, mezcla: 1 }), G.createRenderPipelineAsync({ label: 'sombra del monte', layout: 'auto', vertex: { module: k.modulo(MONTE, 'monte'), buffers: NOD }, depthStencil: { format: k.SOM, depthWriteEnabled: true, depthCompare: 'greater' } })]);
  const fotosDe = (a) => (a.real ? [a.real.color, a.real.relieve].map((x) => x.createView({ dimension: '2d-array' })) : [tHo.createView({ dimension: '2d-array' }), tC]), codigo = (f) => f[0] + 32 * (f.length - 1) + 256 * (f[1] ?? 0);
  const menu = zona.menudo && A.pisado ? await creaMenudo(k, zona, L1, { familia, mallas, pReal, pMalla, L2m, fotos: fotosDe }) : null;
  const hie = zona.hierba && A.pisado ? await creaHierba(k, zona, L1) : null;
  const gTer = k.grupo(L2t, [tC, tN]), gEli = k.grupo(L2e, [bPa, bSa, bAr]);
  const gCubo = topes.map((t) => k.grupo(L2m, [bSa, k.bufer(new Uint32Array([t.base, mallas[t.m]?.[0].real?.corteza ?? 0, 0, 0]), B.UNIFORM), ...(t.lejos ? [tFo, tFn] : fotosDe(mallas[t.m][0]))]));

  // ---------- fabricar una zona ----------
  // de uno en uno y esperando a que acabe: quien esté pintando otra zona se cuela entre medias
  const encola = async (l) => { for (const t of l) { const e = G.createCommandEncoder(); t(e); G.queue.submit([e.finish()]); await G.queue.onSubmittedWorkDone(); } };
  function ponE(pos, sol) {
    const z = viva.z, { fino, lejos } = viva; dE.set([fino.o, fino.o, FINO, fino.n, lejos.o, lejos.o, LEJOS, lejos.n, z.agua ?? -1e4, z.agua == null ? 0 : 1, A.vista, z.musgo ?? 0.6, ...pos, A.radio], 0); dE.set(sol, 16);
    z.especies.forEach((s, i) => dE.set([s.alto[0], s.alto[1], codigo(familia(s.modelo)), s.copa ?? 0, ...s.tinte, Math.min(s.vista ?? A.vista, A.vista)], 32 + i * 8)); dE.set([z.mapa ? 1 : 0, A.pisado, z.fondo ? 1 : 0, 0, ...(z.mapa?.nivel ?? [])], 160); menu?.clases.forEach((c, i) => dE.set(c, 32 + (menu.desde + i) * 8)); G.queue.writeBuffer(uE, 0, dE);
  }
  async function fabrica(z) {
    const sol = z.sol.dir, sh = Math.hypot(sol[0], sol[2]), dir = [sol[0] / sh, sol[2] / sh], cae = sol[1] / sh, U = X.TEXTURE_BINDING | X.STORAGE_BINDING;
    const compu = (code, entryPoint = 'main', n = '') => G.createComputePipelineAsync({ layout: 'auto', compute: { module: k.modulo(code, n), entryPoint } });
    const [cAlt, cNor, cSom, cLuz, cA, cB, pTer, cEli, cCie] = await Promise.all([z.mapa ? null : compu(ALTURA(z), 'main', `altura ${z.id}`), compu(NORMAL), compu(SOMBRA), compu(LUZ(z), 'main', `luz ${z.id}`), compu(TOPES, 'alturas'), compu(TOPES, 'cajas'), k.pinta(TERRENO(z), k.capa(Lbase, L1, L2t), { n: `terreno ${z.id}`, buffers: NOD, pro: 'si', cara: 'back' }), k.calcula(ELIGE(z, topes, reales), k.capa(Lbase, L1, L2e), 'elige', `elige ${z.id}`), k.calcula(ELIGE(z, topes, reales), k.capa(Lbase, L1, L2e), 'cierra')]);
    // sitio medido: fotos con el relieve, el color y los árboles
    const sSu = G.createSampler({ magFilter: 'linear', minFilter: 'linear' }), nM = z.mapa ? 2048 : 8, tMapa = tex(G, nM, 'rgba8unorm', U, 2, Math.log2(nM) - 2), med = z.mapa && await (async () => {
      const [cMed, cJun, cCop, ...f] = await Promise.all([compu(MEDIDA), compu(JUNTA), compu(COPAS), ...['alto', 'fino', 'copa', 'suelo', 'lejos', 'sueloL'].map((q) => k.foto(z.mapa[q]))]), [alto, fino, copa, suelo, lejos, sueloL] = f.map((i) => { const t = G.createTexture({ size: [i.width, i.height], format: 'rgba8unorm', usage: X.TEXTURE_BINDING | X.COPY_DST | X.RENDER_ATTACHMENT }); G.queue.copyExternalImageToTexture({ source: i }, { texture: t }, [i.width, i.height]); return t; }), nada = tex(G, 1, 'rgba8unorm', U), techo = techoDe(f[2]);
      return { cMed, cCop, techo, base: [[alto, fino, F32(-100, 1, 0, 0)], [lejos, nada, F32(-900, 0, 0, 0)]], junta: (e) => [[suelo, copa], [sueloL, nada]].forEach(([a, b], i) => { const q = e.beginComputePass(); q.setPipeline(cJun); q.setBindGroup(0, k.grupo(cJun.getBindGroupLayout(0), [a, b, sSu, tMapa.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1, mipLevelCount: 1 })])); q.dispatchWorkgroups(nM / 8, nM / 8); q.end(); mitades(G, cMitad, e, tMapa, tMapa.mipLevelCount, i); }), capa: (i) => tMapa.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1 }), fuera: () => [alto, fino, copa, suelo, lejos, sueloL, nada].forEach((t) => t.destroy()) };
    })();
    const mapa = (lado, n, nl, nA, nB, cual) => {
      const niv = Math.log2(n) - 3, m = { o: -lado / 2, lado, n, alt: tex(G, n, 'r32float', U), nor: tex(G, n, 'rgba8unorm', U, 1, niv), luz: tex(G, nl, 'rgba16float', U), nA, nB }, caja = k.bufer(F32(m.o, m.o, lado, n, dir[0], dir[1], cae, z.agua ?? -1e4, z.agua == null ? 0 : 1, 0, 0, 0), B.UNIFORM), tmp = [tex(G, nl, 'r32float', U), tex(G, nl, 'r32float', U)];
      const pon = (e, p, r, ...d) => { const q = e.beginComputePass(); q.setPipeline(p); q.setBindGroup(0, G.createBindGroup({ layout: p.getBindGroupLayout(0), entries: r.map((x, binding) => ({ binding, resource: x instanceof GPUBuffer ? { buffer: x } : x instanceof GPUTexture ? x.createView({ mipLevelCount: 1 }) : x })) })); q.dispatchWorkgroups(...d); q.end(); };
      const T = 512, l = [], u32 = (...a) => k.bufer(new Uint32Array(a), B.UNIFORM), trozos = (p, r) => { for (let y = 0; y < n; y += T) for (let x = 0; x < n; x += T) l.push((e) => pon(e, p, [...r, u32(x, y, 0, 0)], T / 8, T / 8)); };
      if (med) { const [a, b, q] = med.base[cual]; trozos(med.cMed, [caja, a, b, m.alt, k.bufer(q, B.UNIFORM)]); } else trozos(cAlt, [caja, m.alt]); trozos(cNor, [caja, m.alt, m.nor]); l.push((e) => mitades(G, cMitad, e, m.nor, niv));
      const S = 11, p0 = lado / nl, sube = (de, tmp) => { for (let i = 0; i < S; i++) l.push((e) => pon(e, cSom, [caja, i ? tmp[i % 2 ? 0 : 1] : de, tmp[i % 2], k.bufer(F32(p0 * 2 ** Math.max(0, i - 1), i ? 0 : 1, 0, 0), B.UNIFORM)], nl / 8, nl / 8)); }; sube(m.alt, tmp);
      const tmp2 = med ? [tex(G, nl, 'r32float', U), tex(G, nl, 'r32float', U)] : []; if (med) { const co = tex(G, nl, 'r32float', U); tmp2.push(co); l.push((e) => pon(e, med.cCop, [m.alt, med.capa(cual), sSu, co], nl / 8, nl / 8)); sube(co, tmp2); }
      l.push((e) => pon(e, cLuz, [caja, m.alt, (med ? tmp2 : tmp)[(S - 1) % 2], m.nor, m.luz, ...(med ? [tmp[(S - 1) % 2]] : [])], nl / 8, nl / 8));
      const bA = bufer(nA * nA * 4, B.STORAGE | B.COPY_SRC), bB = bufer(nB * nB * 8, B.STORAGE | B.COPY_SRC), lee = bufer(nA * nA * 4 + nB * nB * 8, B.MAP_READ | B.COPY_DST);
      l.push((e) => { const u = u32(nA, nB, 0, 0), q = e.beginComputePass(); for (const [p, r, d] of [[cA, [[0, m.alt], [1, bA], [3, u]], nA / 8], [cB, [[0, m.alt], [2, bB], [3, u]], nB]]) { q.setPipeline(p); q.setBindGroup(0, G.createBindGroup({ layout: p.getBindGroupLayout(0), entries: r.map(([binding, x]) => ({ binding, resource: x instanceof GPUBuffer ? { buffer: x } : x.createView() })) })); q.dispatchWorkgroups(d, d); } q.end(); e.copyBufferToBuffer(bA, 0, lee, 0, nA * nA * 4); e.copyBufferToBuffer(bB, 0, lee, nA * nA * 4, nB * nB * 8); });
      m.fin = async () => { await lee.mapAsync(1); const b = lee.getMappedRange().slice(0); lee.destroy(); bA.destroy(); bB.destroy(); [...tmp, ...tmp2].forEach((t) => t.destroy()); m.A = new Float32Array(b, 0, nA * nA); let q = new Float32Array(b, nA * nA * 4), w = nB; m.cajas = [q]; while (w > 1) { const h = w >> 1, r = new Float32Array(h * h * 2); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { let a = 1e9, c = -1e9; for (const o of [0, 1, w, w + 1]) { const s = ((y * 2) * w + x * 2 + o) * 2; a = Math.min(a, q[s]); c = Math.max(c, q[s + 1]); } r[(y * h + x) * 2] = a; r[(y * h + x) * 2 + 1] = c; } m.cajas.push(r); q = r; w = h; } };
      m.lista = l; return m;
    };
    const fino = mapa(FINO, A.n, A.luz, 1024, PARCELAS, 0), lejos = mapa(LEJOS, 1024, 512, 512, 128, 1);
    await encola([...(med ? [med.junta] : []), ...fino.lista, ...lejos.lista]); await Promise.all([fino.fin(), lejos.fin()]); if (med) med.fuera();
    const g = (c) => k.grupo(L1, [uE, fino.alt, lejos.alt, fino.nor, lejos.nor, fino.luz, lejos.luz, c, tMapa]);
    return { z, fino, lejos, techo: med?.techo, pTer, cEli, cCie, g1: g(tCerca), gS: g(tNada), fuera() { for (const m of [fino, lejos]) for (const t of [m.alt, m.nor, m.luz]) t.destroy(); tMapa.destroy(); } };
  }
  const viva = await fabrica(zona);
  { // sombra del monte en el mapa fijo de la zona: la usan el dragón, la bruma y quien la pida
    const P = 256, l = []; for (let y = -FINO / 2; y < FINO / 2; y += P) for (let x = -FINO / 2; x < FINO / 2; x += P) l.push(x, y, P, 1e6);
    const b = k.bufer(F32(...l), B.VERTEX), n = l.length / 4, T = 128, gM = k.grupo(pMonte.getBindGroupLayout(0), [k.bufer(F32(...k.solVP, viva.fino.o, viva.fino.o, FINO, viva.fino.n), B.UNIFORM), viva.fino.alt]); await encola(Array.from({ length: Math.ceil(n / T) }, (_, i) => (e) => { const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: k.tSol.createView(), depthLoadOp: 'load', depthStoreOp: 'store' } }); q.setPipeline(pMonte); q.setBindGroup(0, gM); q.setVertexBuffer(0, b); q.setIndexBuffer(bInd, 'uint16'); q.drawIndexed(ind.length, Math.min(T, n - i * T), 0, 0, i * T); q.end(); })); b.destroy();
  }
  function alto(x, y) { const lee = (m) => { const n = m.nA, u = ((x - m.o) / m.lado) * n - 0.5, v = ((y - m.o) / m.lado) * n - 0.5, i = Math.min(n - 2, Math.max(0, Math.floor(u))), j = Math.min(n - 2, Math.max(0, Math.floor(v))), f = Math.min(1, Math.max(0, u - i)), g = Math.min(1, Math.max(0, v - j)), a = m.A, o = j * n + i; return (a[o] * (1 - f) + a[o + 1] * f) * (1 - g) + (a[o + n] * (1 - f) + a[o + n + 1] * f) * g; }; return lee(Math.max(Math.abs(x), Math.abs(y)) < FINO * 0.485 ? viva.fino : viva.lejos); }

  // copa del árbol más alto de alrededor, en metros sobre el suelo, para volar por encima del bosque
  function techo(x, y) { const T = viva.techo; if (!T) return 0; const n = T.n, u = Math.min(n - 1.001, Math.max(0, (x / FINO + 0.5) * n - 0.5)), v = Math.min(n - 1.001, Math.max(0, (y / FINO + 0.5) * n - 0.5)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = T.m, o = j * n + i; return (a[o] * (1 - f) + a[o + 1] * f) * (1 - g) + (a[o + n] * (1 - f) + a[o + n + 1] * f) * g; }

  // ---------- qué trozos tocan ----------
  const topesDe = (x, y, s) => { const { fino, lejos } = viva, f = FINO / 2, dentro = x >= -f && y >= -f && x + s <= f && y + s <= f, m = dentro ? fino : lejos, paso = m.lado / m.nB, n = Math.max(0, Math.round(Math.log2(s / paso))), w = m.nB >> n, l = paso * 2 ** n, i = Math.min(w - 1, Math.floor((x - m.o) / l)), j = Math.min(w - 1, Math.floor((y - m.o) / l)), c = m.cajas[n]; let a = c[(j * w + i) * 2], b = c[(j * w + i) * 2 + 1]; if (!dentro) { a -= 40; b += 60; if (s > 2000) { const z = fino.cajas[fino.cajas.length - 1]; a = Math.min(a, z[0]); b = Math.max(b, z[1]); } } return [a - 6, b + 8]; };
  const seVe = (c, x0, y0, z0, x1, y1, z1) => { const m = [(x0 + x1) / 2 - c.pos[0], (y0 + y1) / 2 - c.pos[1], (z0 + z1) / 2 - c.pos[2]], h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2]; for (const [p, d] of c.planos) if (punto(p, m) + Math.abs(p[0]) * h[0] + Math.abs(p[1]) * h[1] + Math.abs(p[2]) * h[2] + d < 0) return false; return true; };
  const planosDe = (c) => { const s = (a, k, b) => [a[0] * k + b[0], a[1] * k + b[1], a[2] * k + b[2]]; return [[c.f, 0], [s(c.f, c.tx, c.r), 0], [s(c.f, c.tx, c.r.map((x) => -x)), 0], [s(c.f, c.ty, c.u), 0], [s(c.f, c.ty, c.u.map((x) => -x)), 0]]; };
  // ¿lo tapa un monte? Se baja un rayo desde lo más alto del trozo hasta el ojo, contra lo más bajo de cada parcela: si aun así choca, no se ve.
  const tapado = (c, x, y, h) => { const q = viva.fino.cajas[0], n = PARCELAS, [px, py, pz] = c.pos, dx = x - px, dz = y - pz, d = Math.hypot(dx, dz), pasos = Math.min(40, Math.floor(d / 48)); for (let i = 1; i < pasos; i++) { const t = i / pasos, u = Math.floor((px + dx * t + FINO / 2) / LADO), w = Math.floor((pz + dz * t + FINO / 2) / LADO); if (u >= 0 && w >= 0 && u < n && w < n && q[(w * n + u) * 2] > py + (h - py) * t + 4) return true; } return false; };
  let nNod = 0, nPar = 0; const lista = [];
  function elige(c) {
    lista.length = 0; const [px, py, pz] = c.pos;
    const va = (x, y, s) => { const [a, b] = topesDe(x, y, s), dx = Math.max(x - px, 0, px - x - s), dz = Math.max(y - pz, 0, pz - y - s), dy = Math.max(a - py, 0, py - b), d = Math.hypot(dx, dy, dz); if (zona.fondo && (x >= FINO / 2 || y >= FINO / 2 || x + s <= -FINO / 2 || y + s <= -FINO / 2)) return; if (!seVe(c, x, a, y, x + s, b, y + s)) return; if ((zona.fondo && s > FINO / 2) || s > 32 && d < s * A.detalle) { const h = s / 2; va(x, y, h); va(x + h, y, h); va(x, y + h, h); va(x + h, y + h, h); } else if (d > 300 && s <= 512 && tapado(c, x, y, b) && tapado(c, x + s, y, b) && tapado(c, x, y + s, b) && tapado(c, x + s, y + s, b) && tapado(c, x + s / 2, y + s / 2, b)) return; else lista.push([x, y, s, s * A.detalle * 2, d]); };
    va(-LEJOS / 2, -LEJOS / 2, LEJOS); lista.sort((a, b) => a[4] - b[4]); nNod = Math.min(1024, lista.length); for (let i = 0; i < nNod; i++) { dNod[i * 4] = lista[i][0]; dNod[i * 4 + 1] = lista[i][1]; dNod[i * 4 + 2] = lista[i][2]; dNod[i * 4 + 3] = lista[i][3]; } G.queue.writeBuffer(bNod, 0, dNod, 0, nNod * 4);
    nPar = 0; const R = A.vista, S = A.radio, i0 = Math.floor((px - R) / LADO), i1 = Math.floor((px + R) / LADO), j0 = Math.floor((pz - R) / LADO), j1 = Math.floor((pz + R) / LADO), lim = LEJOS / 2 - LADO * 2;      // también fuera del cuadro fino: si se siembra solo dentro, el monte se queda pelado en su borde
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = i * LADO, y = j * LADO; if (Math.abs(x) > lim || Math.abs(y) > lim) continue; const d = Math.hypot(x + LADO / 2 - px, y + LADO / 2 - pz); if (d > R + LADO) continue; const [a, b] = topesDe(x, y, LADO); if (!(Math.hypot(x + 32 - cen[0], y + 32 - cen[2]) < S * 1.5) && !seVe(c, x - 8, a, y - 8, x + LADO + 8, b + 36, y + LADO + 8)) continue; if (d > 420 && tapado(c, x, y, b + 30) && tapado(c, x + LADO, y + LADO, b + 30)) continue; if (nPar < 8192) { dPa[nPar * 4] = x; dPa[nPar * 4 + 1] = y; nPar++; } }
    if (nPar) G.queue.writeBuffer(bPa, 0, dPa, 0, nPar * 4);
  }

  // ---------- fotograma ----------
  let cen = [0, 0, 0], visto = null, gPin = null;
  const cerca = (sol, c) => {      // caja de sombra alrededor de lo que se mira, a saltos de 24 m: mientras no salta, la sombra ya dibujada vale
    const f = Math.hypot(c.f[0], c.f[2]) || 1, R = A.radio, S = 24, p = [Math.round((c.pos[0] + (c.f[0] / f) * R * 0.7) / S) * S, 0, Math.round((c.pos[2] + (c.f[2] / f) * R * 0.7) / S) * S]; p[1] = alto(p[0], p[2]); const L = sol, xl = Math.hypot(L[2], L[0]), Xx = [L[2] / xl, 0, -L[0] / xl], Y = [L[1] * Xx[2] - L[2] * Xx[1], L[2] * Xx[0] - L[0] * Xx[2], L[0] * Xx[1] - L[1] * Xx[0]], q = (2 * R) / A.sombra, x = Math.round(punto(Xx, p) / q) * q, y = Math.round(punto(Y, p) / q) * q, z = punto(L, p), sz = 1 / 1400; cen = p;
    return [Xx[0] / R, Y[0] / R, L[0] * sz, 0, Xx[1] / R, Y[1] / R, L[1] * sz, 0, Xx[2] / R, Y[2] / R, L[2] * sz, 0, -x / R, -y / R, -(z - 700) * sz, 1];
  };
  return {
    alto, techo, zona, ajustes: A,
    datos: () => ({ trozos: nNod, triangulos: nNod * 8192, parcelas: nPar }),
    async cuenta() { const b = bufer(bAr.size, B.COPY_DST | B.MAP_READ), e = G.createCommandEncoder(); e.copyBufferToBuffer(bAr, 0, b, 0, bAr.size); G.queue.submit([e.finish()]); await b.mapAsync(1); const u = new Uint32Array(b.getMappedRange()), r = topes.map((t, i) => ({ que: t.lejos ? 'lejos' : `${nombres[t.m]} ${t.sombra ? 'sombra' : t.l ? 'media' : 'cerca'}`, n: u[i * 5 + 1], tope: t.n, triangulos: (u[i * 5 + 1] * (t.lejos ? 2 : mallas[t.m][t.l].n / 3)) })); b.destroy(); return r.filter((x) => x.n); },
    antes(e, f) {
      const c = f.cam; c.planos ??= planosDe(c); ponE(c.pos, cerca(zona.sol.dir, c));
      elige(c); G.queue.writeBuffer(bAr, 0, cero);
      if (nPar) { const q = e.beginComputePass(); q.setBindGroup(0, f.gBase); q.setBindGroup(1, viva.gS); q.setBindGroup(2, gEli); q.setPipeline(viva.cEli); q.dispatchWorkgroups(nPar); q.setPipeline(viva.cCie); q.dispatchWorkgroups(1); q.end(); }
      if ((hie || menu) && A.pisado) { const q = e.beginComputePass(); q.setBindGroup(0, f.gBase); q.setBindGroup(1, viva.gS); hie?.antes(q); menu?.antes(q); q.end(); }
      const clave = `${zona.id} ${cen}`; if (tCerca.clave === clave) return; tCerca.clave = clave;      // la sombra de cerca solo se rehace cuando la caja salta
      const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: tCerca.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' }, ...f.mide('previo') }); q.setBindGroup(0, f.gBase); q.setBindGroup(1, viva.gS); topes.forEach((t, i) => { if (!t.sombra) return; const m = mallas[t.m][t.l]; q.setPipeline(m.real ? pSolReal : pSol); q.setBindGroup(2, gCubo[i]); q.setVertexBuffer(0, m.vb); q.setIndexBuffer(m.ib, m.cada); q.drawIndexedIndirect(bAr, i * 20); }); q.end();
    },
    opaco(q, f) {
      f.cuenta(nNod * 8192); q.setBindGroup(0, f.gBase); q.setBindGroup(1, viva.g1); topes.forEach((t, i) => { if (t.sombra || t.lejos) return; const m = mallas[t.m][t.l]; q.setPipeline(m.real ? pReal : pMalla); q.setBindGroup(2, gCubo[i]); q.setVertexBuffer(0, m.vb); q.setIndexBuffer(m.ib, m.cada); q.drawIndexedIndirect(bAr, i * 20); });
      q.setPipeline(viva.pTer); q.setBindGroup(2, gTer); q.setVertexBuffer(0, bNod); q.setIndexBuffer(bInd, 'uint16'); if (nNod) q.drawIndexed(ind.length, nNod);
      if (A.pisado) { menu?.opaco(q); hie?.opaco(q); }
      const i = topes.findIndex((t) => t.lejos); q.setPipeline(pLejana); q.setBindGroup(2, gCubo[i]); q.drawIndirect(bAr, i * 20);
    },
    agua(q, f) { if (zona.agua == null) return; if (visto !== f.fondo) { visto = f.fondo; gPin = k.grupo(L2a, [f.fondo, f.prof]); } q.setPipeline(pAgua); q.setBindGroup(0, f.gBase); q.setBindGroup(1, viva.g1); q.setBindGroup(2, gPin); q.draw(258); },
    fuera() { viva.fuera(); hie?.fuera(); menu?.fuera(); },
  };
}
