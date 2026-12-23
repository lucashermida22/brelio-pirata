// Zona: el valle de la gran cascada. Roca, lago, cascadas pequeñas y cielo; las plantas y el agua que revienta llegan por piezas.js.
import { alarga } from './cola.js';
import { v } from '../../../motor/webgpu/mates.js';
import { valle, sombra, dragon } from './carga.js';
import { CASCADA, CIELO, SOMBRA0 } from './comun.wgsl.js';
import { ROCA, FONDO, PINTADO, LAGO } from './escena.wgsl.js';
import { DENSIDAD, CORTINA } from './agua.wgsl.js';
import { LAMINITAS, COLS, FILAS, CAPAS } from './caidas.wgsl.js';
import { creaDragon } from './dragon.js';
import { PIEZAS } from './piezas.js';
import { FICHEROS } from '../ficheros.js';
import { crea as creaAire } from '../../../motor/webgpu/ambiente/index.js';
import { luz, LUZ, AMBIENTE_LUZ, enchufa } from './luz.js';
import { guion } from './caida.js';

const sube = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
// Casi fija, como la de una cámara de verdad: solo baja un pelo al mirar al sol. [segundo, exposición]
const DIAFRAGMA = [[0, 1], [3.4, 1], [4.2, 1.22], [5.4, 1.22], [7, 0.7], [12, 0.66]];
const VERTICE = [{ arrayStride: 20, attributes: [{ shaderLocation: 0, offset: 0, format: 'unorm16x4' }, { shaderLocation: 1, offset: 8, format: 'snorm16x2' }, { shaderLocation: 2, offset: 12, format: 'unorm8x4' }, { shaderLocation: 3, offset: 16, format: 'unorm8x4' }] }];

// Radio del agujero que abre el dragón en la cortina, según el segundo del agua (100 por segundo).
function agujero(plano) {
  const nf = plano.ritmo.length, rit = [0]; for (let i = 1; i < nf; i++) rit[i] = rit[i - 1] + (plano.ritmo[i - 1] + plano.ritmo[i]) / 2 / plano.fps;
  const clip = (ta) => { let a = 0, b = nf - 1; while (b - a > 1) { const m = (a + b) >> 1; if (rit[m] <= ta) a = m; else b = m; } return (a + Math.min(1, Math.max(0, (ta - rit[a]) / (rit[b] - rit[a] || 1)))) / plano.fps; };
  const radio = (t) => { const h = plano.agua.hueco_radio; if (t <= h[0][0] || t >= h[h.length - 1][0]) return 0; const i = h.findIndex((q) => q[0] > t), a = h[i - 1], b = h[i]; return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]); };
  const x = Math.min(nf - 1.001, plano.agua.rompe * plano.fps), i = Math.floor(x), c = plano.agua.centro;
  return { radio, rompe: rit[i] + (rit[i + 1] - rit[i]) * (x - i), centro: [c.x, c.y, c.z].map((q, j) => (typeof q === 'number' ? q : c[j])), datos: Float32Array.from({ length: Math.ceil((rit[nf - 1] + 1) * 100) }, (_, j) => radio(clip(j / 100))) };
}

// Sin más, el plano 1. Con carpeta, el mismo valle visto por otra cámara: de ahí salen plano, roca, plantas y movimiento, y lo demás se comparte.
// Ahí el dragón no rompe el agua: no hay agujero en la cascada.
//   propios: qué trae la carpeta, si no lo trae todo;  prepara(plano, dragón): lo que falte del guion;  oculto: el dragón se mueve, pero no se pinta ni da sombra
export const cascada = (base, { id = 'cascada', carpeta = '', propios, prepara = guion, oculto = false, piezas = PIEZAS, diafragma = DIAFRAGMA } = {}) => { const de = (f) => (carpeta && (!propios || propios.includes(f)) ? carpeta + f : f); return {
  id, base: base || import.meta.url.replace(/motor\/[^/]*$/, 'assets/'), ficheros: base ? null : FICHEROS,
  async carga({ url, baja, foto, ajustes }) {
    const plano = JSON.parse(new TextDecoder().decode(await baja(url(de('plano.json'))))), cuenta = baja.cuenta, lado = ajustes.textura < 2048 ? { resizeWidth: ajustes.textura, resizeHeight: ajustes.textura } : {};
    if (ajustes.cola) { if (!plano.tramos) plano.sigue = 262 / 30; alarga(plano, ajustes.cola); }
    const [lu, va, ac, so, dr, rocas, cielo] = await Promise.all([luz(url, cuenta), valle(url(de('valle.pack')), cuenta), ajustes.escaneos === false || (carpeta && !propios) ? null : valle(url(de('acantilados.pack')), cuenta), sombra(url('sombra.pack'), cuenta), dragon(url(de('dragon.glb')), plano, cuenta, de('dragon.glb') !== 'dragon.glb' && url('dragon.glb')), Promise.all(['c', 'n'].flatMap((q) => [0, 1, 2, 3].map((i) => foto(url(`roca${i}-${q}.webp`), lado)))), Promise.all(['cielo.webp', 'sierra.webp'].map((f) => foto(url(f))))]);
    if (carpeta) prepara?.(plano, dr);
    const ag = plano.agua ? agujero(plano) : { radio: () => 0, rompe: 1e4, centro: [0, 0, 0], datos: new Float32Array(4) };
    const ambiente = ajustes.ambiente ?? plano.ambiente; if (ambiente) plano.ambiente = ambiente;      // sin receta no hay pieza de aire ni gasta nada
    return { plano, lu, va, ac, so, dr, rocas, cielo, ag, solar: so, cerca: 75, esol: [10, 7, 4.2], lejos: 1100, camara: { blanco: [1, 1.02, 0.99], auto: 0.15, sombras: 0 }, comun: `${CASCADA}${LUZ(lu)}const ROMPE = ${ag.rompe.toFixed(4)};\n`, densidad: DENSIDAD, datos: ag.datos, diafragma };
  },
  async monta(k) {
    const { G, L0, Lpin, HDR, PRO, ajustes: A, tex, bufer, forma, grupo, capa, pinta, modulo, una, niveles, pila, sombras } = k, { lu, va, ac, so, dr, rocas, cielo, ag } = k.datos, B = GPUBufferUsage, X = GPUTextureUsage;
    const [tCi, tMo] = cielo.map((im) => { const t = tex(im.width, im.height, 'rgba8unorm', X.TEXTURE_BINDING | X.COPY_DST | X.RENDER_ATTACHMENT); G.queue.copyExternalImageToTexture({ source: im }, { texture: t }, [im.width, im.height]); im.close(); return k.aprieta(t); });
    const tCie = tex(1024, 512, HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { niveles: 8 }), sRep = G.createSampler({ addressModeU: 'repeat', magFilter: 'linear', minFilter: 'linear' });
    una(CIELO, [tCie.createView({ mipLevelCount: 1 }), tCi, tMo, sRep, bufer(new Float32Array([...v.norma(so.L), 0]), B.UNIFORM)], 128, 64); niveles(tCie, HDR, 8); k.pon('cielo', tCie); enchufa(k, lu);

    const Lroca = forma('a a b', 3), Lfon = forma('t t', 2), gFon = grupo(Lfon, [tCi, tMo]), tRo = [pila(rocas.slice(0, 4), 'rgba8unorm-srgb'), pila(rocas.slice(4), 'rgba8unorm')];
    // el valle y, encima, los acantilados escaneados: misma roca, dos mallas
    const muros = [va, ac].filter(Boolean).map((m) => ({ ni: m.ni, vb: bufer(m.vb, B.VERTEX), ib: bufer(m.ib, B.INDEX), g: grupo(Lroca, [...tRo, bufer(new Float32Array([...m.lo, m.lmax, ...m.s, 0]), B.UNIFORM)]) }));
    const trozos = [va, ac].filter(Boolean).flatMap((m, i) => m.trozos.map((z) => ({ ...z, m: muros[i] }))), usa = (q, m) => { q.setBindGroup(1, m.g); q.setVertexBuffer(0, m.vb); q.setIndexBuffer(m.ib, 'uint32'); };
    const [pRoca, pRocaS, pFon, pLago, pCor, criatura] = await Promise.all([
      pinta(ROCA, capa(L0, Lroca), { n: 'roca', buffers: VERTICE, pro: 'si' }), pinta(ROCA, capa(L0, Lroca), { n: 'roca sombra', buffers: VERTICE, vs: 'vsSol', sin: 1, pro: 'si' }),
      pinta(FONDO, capa(L0, Lfon), { n: 'fondo', pro: 'mira' }), pinta(PINTADO + LAGO, capa(L0, Lpin), { n: 'lago' }), pinta(PINTADO + CORTINA, capa(L0, Lpin), { n: 'cortina', mezcla: 1, cara: 'front' }),
      // empapado al romper el agua, hasta que escurre; y el agua blanca que estalla alrededor también lo alumbra
      creaDragon(k, dr, { ambiente: AMBIENTE_LUZ, luz: carpeta ? { ...lu, dragon: null } : lu, relleno: 1.5, estallido: .3, estado: carpeta ? null : (t) => [sube(3.3, 3.8, t) * (1 - 0.6 * sube(5.8, 8.5, t)), sube(3.4, 4.6, t) * (1 - sube(6.6, 8, t)), 0, 0] })]);

    { // sombra de la montaña: lo cocido y, encima, la roca con todo su detalle
      const t = tex(so.n, so.n, 'r16uint', X.TEXTURE_BINDING | X.COPY_DST); G.queue.writeTexture({ texture: t }, so.d, { bytesPerRow: so.n * 2 }, [so.n, so.n]);
      const e = G.createCommandEncoder(); for (const x of sombras) { const m = modulo(SOMBRA0.replaceAll('ANCHO', `${k.ladoSol}.`).replace('ORIGEN', `vec2f(${x.de[0].toFixed(6)}, ${x.de[1].toFixed(6)})`).replace('TROZO', `vec2f(${x.de[2].toFixed(6)}, ${x.de[3].toFixed(6)})`).replace('ATRAS', x === sombras[0] ? '.0006' : '.0016')), p = G.createRenderPipeline({ layout: 'auto', vertex: { module: m }, fragment: { module: m, targets: [] }, depthStencil: { format: k.SOM, depthWriteEnabled: true, depthCompare: 'always' } });
      const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: x.vista, depthLoadOp: 'load', depthStoreOp: 'store' } });
      q.setPipeline(p); q.setBindGroup(0, grupo(p.getBindGroupLayout(0), [t])); q.draw(3);
      q.setPipeline(pRocaS); q.setBindGroup(0, x.g0); for (const m of muros) { usa(q, m); q.drawIndexed(m.ni); } q.end(); } G.queue.submit([e.finish()]);
    }

    const roca = { opaco(q, f) {
      const c = f.cam; let puesto = null; q.setPipeline(pRoca);
      if (f.n % 8 === 0 || f.corte) { for (const z of trozos) z.lej = Math.hypot(...[0, 1, 2].map((a) => (z.lo[a] + z.hi[a]) / 2 - c.pos[a])); trozos.sort((a, b) => a.lej - b.lej); }      // de cerca a lejos: lo tapado no se pinta
      for (const o of trozos) { // solo los trozos que caen en la imagen
        const m = [0, 1, 2].map((a) => (o.lo[a] + o.hi[a]) / 2), r = Math.hypot(...[0, 1, 2].map((a) => o.hi[a] - o.lo[a])) / 2, d = v.menos(m, c.pos), z = v.punto(d, c.f), x = Math.abs(v.punto(d, c.r)), y = Math.abs(v.punto(d, c.u));
        if (z < -r || x > z * c.tx + r * Math.hypot(1, c.tx) || y > z * c.ty + r * Math.hypot(1, c.ty)) continue; if (o.m !== puesto) usa(q, puesto = o.m); q.drawIndexed(o.n, 1, o.i); f.cuenta(o.n / 3); }
    } };
    const fondo = { opaco(q) { q.setPipeline(pFon); q.setBindGroup(1, gFon); q.draw(3); } };
    // cascadas pequeñas: láminas con la textura de hilos
    const foto = await k.foto(k.url('hilos.webp')), tHi = tex(foto.width, foto.height, 'rgba8unorm', X.TEXTURE_BINDING | X.COPY_DST | X.RENDER_ATTACHMENT, { niveles: 9 }); G.queue.copyExternalImageToTexture({ source: foto }, { texture: tHi }, [foto.width, foto.height]); foto.close(); niveles(tHi, 'rgba8unorm', 9);
    const Lhi = forma('t', 2), gHi = grupo(Lhi, [tHi]), pCai = await pinta(PINTADO + LAMINITAS, capa(L0, Lpin, Lhi), { n: 'cascadas pequeñas', mezcla: 1 });
    const uno = A.cortinaPuntos === false ? 0 : 1, agua = { prepara(f) { f.boca = [...ag.centro, ag.radio(f.t)]; }, agua(q) { q.setPipeline(pLago); q.draw(6); if (!uno) { q.setPipeline(pCor); q.draw(36, 1); } q.setPipeline(pCai); q.setBindGroup(2, gHi); q.draw(COLS * FILAS * 6, 4 * CAPAS); } };      // la grande la hace ../agua
    const mas = await Promise.all(piezas.map(async (abre) => { try { return await (await abre()).crea({ ...k, url: (f) => k.url(f === 'plantas.pack' ? de(f) : f), dr, va, Lpose: criatura.Lpose, gPose: criatura.gPose }); } catch (e) { console.error(e); k.avisa(`Falta una pieza: ${e.message}`); return null; } }));
    const aire = k.plano.ambiente ? await creaAire(k, { estela: (t) => k.enT(k.plano.dragon.pos, t) }) : null;      // sus nubes tapan el lago y quedan detrás de las gotas
    return [oculto ? { prepara: criatura.prepara } : criatura, roca, agua, aire, ...mas, fondo];      // el fondo, al final: solo se pinta donde no hay nada
  },
}; };
