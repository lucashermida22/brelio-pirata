// Pieza del pueblo japonés: lee japon.pack y pinta terreno, casas, árboles, farolillos y telas. Contrato de piezas en motor/webgpu/index.js.
import { BASE, CONSTRUIDO, TERRENO, MADERA, HOJAS, FAROL, TELA } from './pueblo.wgsl.js';

/** Pinos y cerezos los pinta motor/webgpu/arboles; aquí se quedan bambúes, arces y matas. */
export const esArbol = ([m]) => m.startsWith('pino') || m.startsWith('cerezo');
export const delMonte = (p) => p[0].startsWith('pino') && (Math.abs(p[1]) > 45 || p[3] < -660);

/** Abre japon.pack, ya bajado. */
export async function abre(b) {
  if (b[0] === 31 && b[1] === 139) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = new DataView(b.buffer, b.byteOffset).getUint32(4, true), J = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))), T = { u1: Uint8Array, u2: Uint16Array, u4: Uint32Array };
  const lee = (k) => {      // columnas con diferencias y los bytes separados
    const { o, n: f, c, t, d } = J[k], w = +t[1], N = f * c, s = new T[t](N), q = b.subarray(8 + n + o, 8 + n + o + N * w), m = w === 1 ? 0xff : w === 2 ? 0xffff : 0xffffffff;
    for (let a = 0; a < c; a++) { let v = 0; for (let i = 0, p = a * f; i < f; i++, p++) { let x = q[p]; for (let y = 1; y < w; y++) x += q[p + y * N] * 2 ** (8 * y); v = d ? (v + x) & m : x; s[i * c + a] = v; } }
    return s;
  };
  return { J, lee };
}

export async function creaPueblo(k) {
  const { G } = k, B = GPUBufferUsage, X = GPUTextureUsage, { pack: { J, lee }, fotos: [c, n, hc, hn] } = k.datos;
  const parte = (im) => Promise.all(Array.from({ length: 16 }, (_, i) => createImageBitmap(im, (i % 4) * 1024, (i >> 2) * 1024, 1024, 1024, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })));
  const [cs, ns] = await Promise.all([parte(c), parte(n)]);
  // luces por tramos de la calle: las 16 que más cuentan en cada uno
  const z0 = -724, paso = 4, nt = 61, Lu = new Float32Array(nt * 64);
  for (let t = 0; t < nt; t++) { const z = z0 + (t + 0.5) * paso; J.luces.map((l) => [l, l[3] / ((l[2] - z) ** 2 + 12) * (Math.abs(l[0]) < 14 ? 2 : 1)]).sort((a, b) => b[1] - a[1]).slice(0, 16).forEach(([l], i) => Lu.set(l, (t * 16 + i) * 4)); }
  const [mx, my, mz] = J.celdas, luz = lee('luz'), tLuz = G.createTexture({ size: [mx, my, mz], dimension: '3d', format: 'rg8unorm', usage: X.TEXTURE_BINDING | X.COPY_DST }); G.queue.writeTexture({ texture: tLuz }, luz, { bytesPerRow: mx * 2, rowsPerImage: my }, [mx, my, mz]); k.pon(11, tLuz);
  const caja = (o, a = 0, b = 0) => [...o.lo, a, ...o.s, b], D = new Float32Array([...caja(J.pueblo), ...caja(J.terreno), ...caja(J.arbol), ...caja(J.farolillo), ...J.caja[0], J.lc, ...J.caja[1], J.lf, z0, paso, nt, 0, ...new Array(20).fill(0)]);
  const L1 = G.createBindGroupLayout({ entries: [{ viewDimension: '2d-array' }, { viewDimension: '2d-array' }, {}, {}].map((texture, binding) => ({ binding, visibility: 3, texture })).concat([{ binding: 4, visibility: 3, buffer: { type: 'read-only-storage' } }, { binding: 5, visibility: 3, buffer: {} }]) });
  const bD = k.bufer(D, B.UNIFORM), SOPLO = [[0, 1], [0.3, 0.5], [0.65, -0.55], [1.05, -0.25], [1.5, 0.3]], dra = new Float32Array(20);      // [segundos atrás, empuje]
  const g1 = k.grupo(L1, [k.pila(cs, 'rgba8unorm-srgb', 'japon'), k.pila(ns, 'rgba8unorm', 'japon'), k.pila([hc], 'rgba8unorm-srgb', 'japon hojas'), k.pila([hn], 'rgba8unorm', 'japon hojas'), k.bufer(Lu, B.STORAGE), bD]);
  const V = { arrayStride: 20, attributes: [{ shaderLocation: 0, offset: 0, format: 'uint16x4' }, { shaderLocation: 1, offset: 8, format: 'snorm16x2' }, { shaderLocation: 2, offset: 12, format: 'unorm16x2' }, { shaderLocation: 3, offset: 16, format: 'unorm8x4' }] }, I = { arrayStride: 32, stepMode: 'instance', attributes: [{ shaderLocation: 4, offset: 0, format: 'float32x4' }, { shaderLocation: 5, offset: 16, format: 'float32x4' }] };
  const L = k.capa(k.L0, L1), P = (code, n2, o) => k.pinta(BASE + code, L, { n: n2, ...o });
  const [pCon, pTer, pMad, pHoj, pFar, pTel] = await Promise.all([P(CONSTRUIDO, 'pueblo', { buffers: [V], cara: 'back', pro: 'si' }), P(TERRENO, 'terreno', { buffers: [V], cara: 'back', pro: 'si' }), P(MADERA, 'troncos', { buffers: [V, I], cara: 'back', pro: 'si' }), P(HOJAS, 'hojas', { buffers: [V, I], pro: 'si' }), P(FAROL, 'farolillos', { buffers: [V, I], cara: 'back', pro: 'si' }), P(TELA, 'telas', { buffers: [I], pro: 'si' })]);
  const vb = (x) => k.bufer(lee(x), B.VERTEX), ib = (x) => k.bufer(lee(x), B.INDEX), b = { pv: vb('pv'), pi: ib('pi'), tv: vb('tv'), ti: ib('ti'), av: vb('av'), ai: ib('ai'), hv: vb('hv'), hi: ib('hi'), fv: vb('fv'), fi: ib('fi') };
  // plantas juntas por modelo; en cada fotograma se quedan las que se ven
  const mods = J.arbol.modelos, por = Object.keys(mods).map((m) => ({ ...mods[m], l: J.plantas.filter((p) => p[0] === m && !esArbol(p)) })), nP = J.plantas.length, dP = new Float32Array(nP * 8), bP = G.createBuffer({ size: nP * 32, usage: B.VERTEX | B.COPY_DST });
  const fa = J.farolillo.sitios, bF = k.bufer(new Float32Array(fa.flatMap(([x, y, z, e, t], i) => [x, y, z, e, (i * 0.618034) % 1, t, 0, 0])), B.VERTEX), bT = k.bufer(new Float32Array(J.telas.flatMap(([a, y, z, x, w, q, h, t]) => [a, y, z, h, x, w, q, t])), B.VERTEX);
  const ve = (cam, m, r) => { const d = [m[0] - cam.pos[0], m[1] - cam.pos[1], m[2] - cam.pos[2]], en = (e) => d[0] * e[0] + d[1] * e[1] + d[2] * e[2], z = en(cam.f); return z > -r && Math.abs(en(cam.r)) < z * cam.tx + r * Math.hypot(1, cam.tx) && Math.abs(en(cam.u)) < z * cam.ty + r * Math.hypot(1, cam.ty) ? z : null; };
  const medio = (t) => [0, 1, 2].map((a) => (t.lo[a] + t.hi[a]) / 2), radio = (t) => Math.hypot(...[0, 1, 2].map((a) => t.hi[a] - t.lo[a])) / 2; for (const t of [...J.pueblo.trozos, ...J.terreno.trozos]) { t.m = medio(t); t.r = radio(t); }
  let tri = 0;
  return {
    antes(e, f) {
      const ruta = k.plano.dragon?.pos; if (ruta) { SOPLO.forEach(([hace, w], i) => dra.set([...k.enT(ruta, Math.max(0, f.t - hace)), f.t < hace ? 0 : w], i * 4)); G.queue.writeBuffer(bD, D.byteLength - dra.byteLength, dra); }
      let o = 0; for (const m of por) { m.i0 = o; for (const p of m.l) if (ve(f.cam, [p[1], p[2] + 4, p[3]], m.r * p[5]) !== null) { dP.set([p[1], p[2], p[3], p[5], Math.cos(p[4]), Math.sin(p[4]), (p[4] * 7.13) % 1, 0], o * 8); o++; } m.k = o - m.i0; } if (o) G.queue.writeBuffer(bP, 0, dP, 0, o * 8);
    },
    opaco(q, f) {
      tri = 0; q.setBindGroup(1, g1); const malla = (p, v, i) => { q.setPipeline(p); q.setVertexBuffer(0, v); q.setIndexBuffer(i, 'uint32'); }, trozos = (l) => { for (const t of l.map((x) => [ve(f.cam, x.m, x.r), x]).filter((x) => x[0] !== null).sort((x, y) => x[0] - y[0])) { q.drawIndexed(t[1].n, 1, t[1].i); tri += t[1].n / 3; } };
      malla(pCon, b.pv, b.pi); trozos(J.pueblo.trozos); malla(pFar, b.fv, b.fi); q.setVertexBuffer(1, bF); q.drawIndexed(J.fi.n, fa.length); tri += J.fi.n / 3 * fa.length;
      malla(pMad, b.av, b.ai); q.setVertexBuffer(1, bP); for (const m of por) if (m.k) { q.drawIndexed(m.n, m.k, m.i, 0, m.i0); tri += m.n / 3 * m.k; }
      malla(pHoj, b.hv, b.hi); q.setVertexBuffer(1, bP); for (const m of por) if (m.k) { q.drawIndexed(m.hn, m.k, m.hi, 0, m.i0); tri += m.hn / 3 * m.k; }
      q.setPipeline(pTel); q.setVertexBuffer(0, bT); q.draw(672, J.telas.length); malla(pTer, b.tv, b.ti); trozos(J.terreno.trozos); f.cuenta(tri);
    },
  };
}
