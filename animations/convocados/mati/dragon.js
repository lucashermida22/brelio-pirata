// El dragón que asoma detrás del Stand, para el motor propio. Lee assets/dragon-tinta.bin (tools/hornea-dragon.mjs).
//   const d = await dragon(k, datos, Lacto); en la zona: d.pon(s, sP, cámara, alto) y, al pintar, d.pinta(q, gActo, cuenta)
import * as A from './acto.js';
import { DRAGON as COLOR, lineal } from './paletas.js';
import { DRAGON } from './zona.wgsl.js';
export const BIN = new URL('./assets/dragon-tinta.bin', import.meta.url).href;

export async function abre(u8) {
  const ab = u8.buffer ? u8.buffer : u8, o = u8.byteOffset || 0, n = new DataView(ab).getUint32(o, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, o + 4, n))), T = Object.fromEntries(Object.entries(J.trozos).map(([k, [a, l]]) => [k, new Uint8Array(ab, o + 4 + n + a, l)]));
  return { ...J, ...T, im: await createImageBitmap(new Blob([T.im], { type: 'image/webp' }), { colorSpaceConversion: 'none' }) };
}
export async function dragon(k, X, Lacto) {
  const { G, L0 } = k, B = GPUBufferUsage, L = k.forma('r b t', 3), u = new Float32Array(16 + 13 * 4), bU = k.bufer(u, B.UNIFORM), vV = k.bufer(X.v, B.VERTEX), vF = k.bufer(X.filo, B.VERTEX), iB = k.bufer(X.i, B.INDEX), g = k.grupo(L, [k.bufer(X.h, B.STORAGE), bU, k.pila([X.im], 'rgba8unorm')]);
  COLOR.forEach((c, i) => { if (i === 6) u.set(lineal(c), 16 + 48); else { u.set(lineal(c[0]), 16 + i * 4); u.set(lineal(c[1]), 16 + (i + 6) * 4); } });
  const mas = { pro: 'si', buffers: [{ arrayStride: 28, attributes: [[0, 'float32x3'], [12, 'snorm8x4'], [16, 'unorm16x2'], [20, 'uint8x4'], [24, 'unorm8x4']].map(([offset, format], shaderLocation) => ({ shaderLocation, offset, format })) }, { arrayStride: 4, attributes: [{ shaderLocation: 5, offset: 0, format: 'float32' }] }] };
  const [piel, tinta] = await Promise.all([k.pinta(DRAGON, k.capa(L0, Lacto, L), { n: 'dragón', ...mas }), k.pinta(DRAGON, k.capa(L0, Lacto, L), { n: 'tinta del dragón', vs: 'vsTinta', fs: 'fsTinta', cara: 'front', ...mas })]);
  const cual = (c) => { const x = Math.min(X.nf - 1.001, Math.max(0, (c - X.desde) * X.fps)); return [Math.floor(x), x % 1]; }; let hay = false;
  return {
    pon(s, sP, c) {
      const d = A.dragon(s), p = (A.plano(sP) === A.plano(s) && A.dragon(sP)) || d; hay = !!d; if (!d) return; const lejos = Math.hypot(...d.pos.map((x, i) => x - c.pos[i])), { talla } = A.DRAGON, { mira } = d;
      u.set([...d.pos, talla, ...p.pos, d.velo, ...cual(d.clip), Math.cos(mira), Math.sin(mira), ...cual(p.clip), X.nh, lejos * c.ty * .0042], 0); G.queue.writeBuffer(bU, 0, u);
    },
    pinta(q, cuenta) { if (!hay) return; q.setBindGroup(2, g); q.setVertexBuffer(0, vV); q.setVertexBuffer(1, vF); q.setIndexBuffer(iB, 'uint32'); for (const p of [piel, tinta]) { q.setPipeline(p); q.drawIndexed(X.ni); } cuenta(X.ni * 2 / 3); },
  };
}
