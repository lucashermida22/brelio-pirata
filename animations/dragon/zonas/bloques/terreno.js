// Terreno, agua y luz rebotada del mundo de cubos. Se levanta y se ilumina una vez, al cargar.
import { levanta, CARAS } from './mundo.js';
import { pinta as pintaTexturas, L } from './texturas.js';
import { TERRENO, AGUA, LUZ_CARAS, LUZ_AIRE, VOL } from './bloques.wgsl.js';
import { ROTURAS } from './guion.js';

/** Lo que comparten las piezas de la zona: cubos, texturas y luz. */
export async function prepara({ G, tex, bufer, modulo, forma, grupo, pila, constantes, ajustes = {} }) {
  const w = levanta(ROTURAS), { fotos, media } = pintaTexturas(), B = GPUBufferUsage, X = GPUTextureUsage, rayos = ajustes.rayos || 64;
  const ims = await Promise.all(fotos.map((d) => createImageBitmap(new ImageData(d, L, L), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })));
  const tTex = pila(ims, 'rgba8unorm-srgb'), n = w.caras.length / 2, bCaras = bufer(w.caras, B.STORAGE), bLuz = G.createBuffer({ size: n * 16, usage: B.STORAGE }), bVox = bufer(w.vox, B.STORAGE), bDes = bufer(w.despues, B.STORAGE), bVida = bufer(w.vida, B.STORAGE);
  const tono = CARAS.map(([a]) => media[a]), tAmb = tex(VOL.n[0], VOL.n[1] * 6, 'rgba16float', X.TEXTURE_BINDING | X.STORAGE_BINDING, { capas: VOL.n[2], dim: '3d' });
  // a tandas: ninguna entrega tarda tanto como para que el navegador la corte
  const p = await G.createComputePipelineAsync({ layout: 'auto', compute: { module: modulo(constantes + LUZ_CARAS(tono, rayos), 'luz de las caras') } }), TANDA = 16 * 1024;
  const cuece = (vox, desde, hasta) => { for (let i = desde; i < hasta; i += TANDA) { const u = bufer(new Uint32Array([i, hasta, 0, 0]), B.UNIFORM), e = G.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(p); q.setBindGroup(0, grupo(p.getBindGroupLayout(0), [vox, u, bCaras, bLuz])); q.dispatchWorkgroups(Math.ceil(Math.min(TANDA, hasta - i) / 16)); q.end(); G.queue.submit([e.finish()]); } };
  cuece(bVox, 0, w.nf + w.na);
  cuece(bVox, w.nf + w.na, w.nf + w.na + w.ne0); cuece(bDes, w.nf + w.na + w.ne0, w.nf + w.na + w.ne);      // las que se rompen, y las que quedan al aire con el agujero ya abierto
  const pa = await G.createComputePipelineAsync({ layout: 'auto', compute: { module: modulo(constantes + LUZ_AIRE(tono, Math.round(rayos * 0.75)), 'luz del aire') } });
  { const e = G.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(pa); q.setBindGroup(0, G.createBindGroup({ layout: pa.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: bVox } }, { binding: 2, resource: tAmb.createView() }] })); q.dispatchWorkgroups(...VOL.n.map((x) => Math.ceil(x / 4))); q.end(); G.queue.submit([e.finish()]); }
  return { ...w, tTex, bCaras, bLuz, bVox, bVida, tAmb, tono, constantes: constantes + `const EFI = ${w.nf + w.na}u;\n` };
}

export async function crea(k) {
  const { G, L0, Lpin, z, forma, grupo, pinta, capa } = k, L1 = forma('r r a r v r r', GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT), Lbase = [L0, L1];
  const nada = k.bufer(new Float32Array(36), GPUBufferUsage.STORAGE), g1 = grupo(L1, [z.bCaras, z.bLuz, z.tTex, z.bVox, z.tAmb, nada, z.bVida]);
  const en = (s, i) => z.constantes + s.replaceAll('MIO', i);
  const [pT, pS, pA] = await Promise.all([
    pinta(en(TERRENO, '1'), capa(...Lbase), { n: 'cubos', cara: 'back', pro: 'si' }), pinta(en(TERRENO, '1'), capa(...Lbase), { n: 'cubos sombra', vs: 'vsSol', fsSol: 1, pro: 'si' }),
    pinta(k.PINTADO + en(AGUA(z.tono), '2'), capa(L0, Lpin, L1), { n: 'agua de cubos' })]);
  k.sombraFija((q) => { q.setPipeline(pS); q.setBindGroup(1, g1); q.draw(6, z.nf); q.draw(6, z.ne0, 0, z.nf + z.na); });
  const DIRE = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]; let pintadas = 0;
  /** Trozos que caen en la imagen, con lo lejos que están. */
  const ve = (l, c) => l.map((t) => { const m = [0, 1, 2].map((a) => (t.lo[a] + t.hi[a]) / 2 - c.pos[a]), r = Math.hypot(...[0, 1, 2].map((a) => t.hi[a] - t.lo[a])) / 2, p = (e) => m[0] * e[0] + m[1] * e[1] + m[2] * e[2], f = p(c.f); return f < -r || Math.abs(p(c.r)) > f * c.tx + r * Math.hypot(1, c.tx) || Math.abs(p(c.u)) > f * c.ty + r * Math.hypot(1, c.ty) ? null : { t, l: Math.hypot(...m) }; }).filter(Boolean);
  return {
    opaco(q, { cam }) {
      q.setPipeline(pT); q.setBindGroup(1, g1); pintadas = 0;
      for (const { t } of ve(z.trozos, cam).sort((a, b) => a.l - b.l)) t.d.forEach(([i, n], d) => { const [e, s] = DIRE[d]; if (!n || (s > 0 ? cam.pos[e] < t.lo[e] : cam.pos[e] > t.hi[e])) return; q.draw(6, n, 0, i); pintadas += n * 2; });
      q.draw(6, z.ne, 0, z.nf + z.na); pintadas += z.ne * 2;
    },
    agua(q, { cam }) { q.setPipeline(pA); q.setBindGroup(2, g1); for (const { t } of ve(z.charcos, cam).sort((a, b) => b.l - a.l)) q.draw(6, t.n, 0, t.i); },
    datos: () => pintadas,
  };
}
