// Desierto de dunas reales, sin mallas: cada punto de la imagen lanza un rayo contra el relieve medido, así que no hay niveles de detalle que cambien.
//   const d = await creaDesierto(k, { base, sol, viento, arena, orilla, fondo })     sin base, las dunas de assets/; dentro de monta(k), con el cielo ya puesto; es una pieza del motor
//   d.alto(x, z)      altura del suelo
//   surcos            algo escrito en la arena (surcos.js)
//   centro            [x, z] de lo que se ve: ahí las sombras de las dunas salen exactas, sin borde en sierra. Con surcos, el suyo
//   orilla            dónde se acaba la arena (campo.wgsl.js);  fondo: la pieza de lejos/ que asoma ahí
// De dónde sale cada cosa, en LEEME.md.
import { CAMPO, LADO, PASO, ALZA, SUBE, VUELTA, MITADES, CIMAS, SOMBRA, REBOTE, PROYECTA, ondaJS } from './campo.wgsl.js';
import { AVANCE, ARENA } from './arena.wgsl.js';
import { creaMatas } from './matas.js';
import { buscaFilos, creaVuela } from './vuela.js';
import { creaSurcos } from './surcos.js';
import { RELIEVE } from '../lejos/index.js';

const N = 2048, respira = () => new Promise((r) => setTimeout(r));

// Abre assets/dunas.bin: lo escribe tools/dunas.py
async function abre(bin) {
  const c = new Float32Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + 20)), n = c[0], [, , lo, ea, eb] = c, q = n * n;
  const b = new Uint8Array(await new Response(new Blob([bin.subarray(20)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  const h = new Float32Array(q * 2), A = new Int32Array(n), z = (v) => (v >>> 1) ^ -(v & 1);
  let t = performance.now();
  for (let y = 0; y < n; y++) {
    let r = 0, d = 0;       // cada punto venía como diferencia con el de la izquierda y el de arriba
    for (let x = 0, i = y * n; x < n; x++, i++) { r += z(b[i] | (b[q + i] << 8)); A[x] += r; d += z(b[2 * q + i] | (b[3 * q + i] << 8)); const a = (A[x] * ea + lo + SUBE / ALZA) * ALZA; h[i * 2] = a; h[i * 2 + 1] = a + d * eb * ALZA; }
    if (performance.now() - t > 12) { await respira(); t = performance.now(); }
  }
  return h;
}

export async function creaDesierto(k, { base, sol, viento = [0.95, -0.31], arena = [0.49, 0.225, 0.098], cenital = [1, 1.3, 1.8], cupula = [cenital, [0, 0, 0], [0, 0, 0]], orilla = null, fondo = null, surcos = null, centro = surcos?.centro, tope = 30000 }) {
  const { G, Lbase } = k, B = GPUBufferUsage, X = GPUTextureUsage, VF = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, C = GPUShaderStage.COMPUTE, U = X.TEXTURE_BINDING | X.STORAGE_BINDING;
  const H = await abre(await k.baja(base ? `${base}/dunas.bin` : new URL('./assets/dunas.bin', import.meta.url).href)); const suelto = [], tex = (n, format, usage, niveles = 1) => { const t = G.createTexture({ size: [n, n], format, usage, mipLevelCount: niveles }); suelto.push(t); return t; };
  const tDun = tex(LADO, 'rg32float', U | X.COPY_DST, 8), tCima = tex(1024, 'r32float', U, 10), tPla = tex(1024, 'r32float', U, 10), tSom = [0, 1].map(() => tex(N, 'rgba16float', U)), tReb = [0, 1].map(() => tex(1024, 'rgba16float', U));
  for (let y = 0; y < LADO; y += 512) G.queue.writeTexture({ texture: tDun, origin: [0, y, 0] }, H, { offset: y * LADO * 8, bytesPerRow: LADO * 8 }, [LADO, 512]);

  // ---------- lo que se calcula una vez, en envíos cortos ----------
  const compu = (code, entryPoint = 'main') => G.createComputePipelineAsync({ layout: 'auto', compute: { module: k.modulo(code, 'desierto'), entryPoint } });
  const [cMit, cPri, cMed, cVec, cSom, cReb] = await Promise.all([compu(MITADES), compu(CIMAS, 'primera'), compu(CIMAS, 'mitad'), compu(CIMAS, 'vecinos'), compu(SOMBRA(centro && orilla, centro)), compu(REBOTE(centro && orilla, centro))]);
  const nivel = (t, l) => t.createView({ baseMipLevel: l, mipLevelCount: 1 }), dato = (...a) => k.bufer(new Float32Array(a), B.UNIFORM);
  const pon = async (p, r, n) => { const e = G.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(p); q.setBindGroup(0, G.createBindGroup({ layout: p.getBindGroupLayout(0), entries: r.map((x, binding) => ({ binding, resource: x instanceof GPUBuffer ? { buffer: x } : x })) })); q.dispatchWorkgroups(n, n); q.end(); G.queue.submit([e.finish()]); await G.queue.onSubmittedWorkDone(); };
  for (let l = 1; l < 8; l++) await pon(cMit, [nivel(tDun, l - 1), nivel(tDun, l)], (LADO >> l) / 8);
  await pon(cPri, [nivel(tDun, 0), nivel(tPla, 0)], 128); for (let l = 1; l < 10; l++) await pon(cMed, [nivel(tPla, l - 1), nivel(tPla, l)], Math.max(1, (1024 >> l) / 8)); for (let l = 0; l < 10; l++) await pon(cVec, [nivel(tPla, l), nivel(tCima, l)], Math.max(1, (1024 >> l) / 8));
  const sh = Math.hypot(sol[0], sol[2]), dir = [sol[0] / sh, sol[2] / sh], cae = sol[1] / sh, p0 = VUELTA / N; let s = 0;
  for (let i = 0; i < 10; i++) { await pon(cSom, [tDun.createView(), dato(...dir, cae, i ? p0 * 2 ** (i - 1) : -p0), tSom[s].createView(), tSom[1 - s].createView()], N / 8); s = 1 - s; }
  const D = k.datos, luz = dato(...sol, 0, ...D.esol, 0, ...cenital, 0, ...arena, 0); let r = 0;
  for (let i = 0; i < (k.ajustes.rebotes || 3); i++) { await pon(cReb, [tDun.createView(), luz, tSom[s].createView(), tReb[r].createView(), tReb[1 - r].createView()], 128); r = 1 - r; }

  { // sombra de las dunas en el mapa fijo de la zona
    const m = k.modulo(PROYECTA(orilla), 'dunas desde el sol'), p = await G.createRenderPipelineAsync({ layout: 'auto', vertex: { module: m }, depthStencil: { format: k.SOM, depthWriteEnabled: true, depthCompare: 'greater' } }), n = Math.round(1024 / 128), lado = 9000, e = G.createCommandEncoder(), q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: k.tSol.createView(), depthLoadOp: 'load', depthStoreOp: 'store' } });
    q.setPipeline(p); q.setBindGroup(0, G.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: tDun.createView() }, { binding: 1, resource: { buffer: dato(...k.solVP, -lado / 2, -lado / 2, n, lado / 1024) } }] })); q.draw(128 * 128 * 6, n * n); q.end(); G.queue.submit([e.finish()]);
  }

  // ---------- cada fotograma ----------
  const vis = VF | C, L1 = G.createBindGroupLayout({ entries: [...[0, 1].map((binding) => ({ binding, visibility: vis, texture: { sampleType: 'unfilterable-float' } })), ...[2, 3].map((binding) => ({ binding, visibility: vis, texture: {} })), { binding: 4, visibility: vis, buffer: {} }, ...(surcos ? [{ binding: 5, visibility: vis, texture: {} }, { binding: 6, visibility: vis, buffer: {} }] : [])] }), sur = surcos && await creaSurcos(k, surcos);
  const Lav = G.createBindGroupLayout({ entries: [{ binding: 0, visibility: C, storageTexture: { format: 'r32float' } }] }), Lle = k.forma('z', GPUShaderStage.FRAGMENT);
  const uD = dato(...arena, 0, ...viento, 0, 0, tope, 0, 0, 0, ...cupula.flatMap((c) => [...c, 0])), g1 = G.createBindGroup({ layout: L1, entries: [tDun, tCima, tSom[s], tReb[r]].map((t, binding) => ({ binding, resource: t.createView() })).concat({ binding: 4, resource: { buffer: uD } }, sur ? [{ binding: 5, resource: sur.vista }, { binding: 6, resource: { buffer: sur.dato } }] : []) });
  const mA = k.modulo(k.comun + ARENA(orilla, fondo && RELIEVE(3), surcos, centro), 'arena');
  const [cAva, pAre] = await Promise.all([k.calcula(AVANCE(orilla), k.capa(Lbase, L1, Lav), 'avance', 'avance'), G.createRenderPipelineAsync({ label: 'arena', layout: k.capa(Lbase, L1, Lle, ...(fondo ? [fondo.capa] : [])), vertex: { module: mA }, fragment: { module: mA, targets: [{ format: k.HDR }, { format: k.MOV }] }, depthStencil: { format: k.PRO, depthWriteEnabled: true, depthCompare: 'greater' } })]);
  tPla.destroy(); tSom[1 - s].destroy(); tReb[1 - r].destroy();
  let tAv = null, gAv, gLe;
  const filos = buscaFilos(H, LADO, PASO, viento, sol), vuela = await creaVuela(k, { filos, viento, orilla });
  const m = LADO - 1, en = (i, j) => { const o = ((j & m) * LADO + (i & m)) * 2; return Math.min(H[o], H[o + 1]); };
  const suelo = (x, z) => { const u = x / PASO - 0.5, v = z / PASO - 0.5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j; return (en(i, j) * (1 - f) + en(i + 1, j) * f) * (1 - g) + (en(i, j + 1) * (1 - f) + en(i + 1, j + 1) * f) * g ; }, alto = (x, z) => suelo(x, z) + ondaJS(x, z, orilla);
  const matas = await creaMatas(k, { alto, hoya: suelo, viento, quita: sur?.dentro });
  return {
    alto,
    prepara(f) { matas.prepara(f); vuela.prepara(f); },
    agua(q) { matas.agua(q); vuela.agua(q); },
    antes(e, f) {
      const w = Math.ceil(f.w / 8), h = Math.ceil(f.h / 8);
      if (!tAv || tAv.width !== w || tAv.height !== h) { tAv?.destroy(); tAv = G.createTexture({ size: [w, h], format: 'r32float', usage: U }); gAv = k.grupo(Lav, [tAv]); gLe = k.grupo(Lle, [tAv]); }
      const q = e.beginComputePass(f.mide('previo')); q.setPipeline(cAva); q.setBindGroup(0, f.gBase); q.setBindGroup(1, g1); q.setBindGroup(2, gAv); q.dispatchWorkgroups(Math.ceil(w / 8), Math.ceil(h / 8)); q.end();
    },
    opaco(q, f) { q.setPipeline(pAre); q.setBindGroup(0, f.gBase); q.setBindGroup(1, g1); q.setBindGroup(2, gLe); if (fondo) q.setBindGroup(3, fondo.grupo); q.draw(3); matas.opaco(q, f); },
    fuera() { for (const t of suelto) t.destroy(); tAv?.destroy(); vuela.fuera(); sur?.fuera(); matas.fuera(); },
  };
}
