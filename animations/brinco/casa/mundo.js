// Pieza: el mundo de la casa. Pinta lo que cuece.js ha levantado: caras quietas que aparecen cuando llega su bloque, los cubos de lana que vuelan hasta su sitio, agua y cristales.
import { MUNDO, AGUA, VUELO } from './cubos.wgsl.js';
import { OLA } from './camino.js';

const GRUPO = 32;
/** Las caras, en un hilo aparte */
export const levanta = () => new Promise((si, no) => { const w = new Worker(new URL('./obrero.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { w.terminate(); if (data.fallo) no(Error(data.fallo)); else { rellena(data.tex); si(data); } }; w.onerror = (e) => { w.terminate(); no(Error(e.message || 'No se ha podido levantar el mundo')); }; w.postMessage(0); });
// El color de los agujeros se rellena con el medio, para que de lejos no salgan bordes negros
function rellena(t) {
  for (let c = 0; c < t.length; c += 1024) { const s = [0, 0, 0]; let n = 0; for (let i = c; i < c + 1024; i += 4) if (t[i + 3] > 12) { for (let k = 0; k < 3; k++) s[k] += t[i + k]; n++; } if (n && n < 256) for (let i = c; i < c + 1024; i += 4) if (t[i + 3] <= 12) for (let k = 0; k < 3; k++) t[i + k] = s[k] / n; }
  return t;
}
// Dieciséis dibujos por capa, cada uno con sus propios niveles.
function atlas(k, t) {
  const { G, tex } = k, n = t.length / 1024, capas = Math.ceil(n / 16), T = tex(64, 64, 'rgba8unorm-srgb', GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST, { capas, niveles: 5 });
  const lin = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2), pon = (cual, d) => {
    let a = d, l = 16; const c = cual & 15, x = c & 3, y = c >> 2;
    for (let m = 0; m < 5; m++) {
      G.queue.writeTexture({ texture: T, mipLevel: m, origin: [x * l, y * l, cual >> 4] }, a, { bytesPerRow: l * 4, rowsPerImage: l }, [l, l]);
      if (l === 1) break; const h = l / 2, b = new Uint8Array(h * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < h; i++) for (let q = 0; q < 4; q++) { const s = [0, 1, l, l + 1].map((e) => a[((j * l + i) * 2 + e) * 4 + q]); b[(j * h + i) * 4 + q] = q < 3 ? 255 * ((lin[s[0]] + lin[s[1]] + lin[s[2]] + lin[s[3]]) / 4) ** (1 / 2.2) : (s[0] + s[1] + s[2] + s[3]) / 4; } a = b; l = h;
    }
  };
  for (let c = 0; c < t.length / 1024; c++) pon(c, t.subarray(c * 1024, c * 1024 + 1024));
  return T;
}
/** Manchas de cuadros que se repiten cada 256: las nubes y su sombra */
export function mapaDeNubes(k) {
  const N = 256, d = new Uint8Array(N * N), h = (x, y, p) => { x = ((x % p) + p) % p; y = ((y % p) + p) % p; let q = Math.imul(x + 17, 374761393) ^ Math.imul(y + 31, 668265263) ^ (p * 7919); q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; }, s = (t) => t * t * (3 - 2 * t), r = (x, y, p) => { x *= p / N; y *= p / N; const i = Math.floor(x), j = Math.floor(y), u = s(x - i), v = s(y - j); return (h(i, j, p) * (1 - u) + h(i + 1, j, p) * u) * (1 - v) + (h(i, j + 1, p) * (1 - u) + h(i + 1, j + 1, p) * u) * v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d[y * N + x] = r(x, y, 16) * 0.5 + r(x, y, 40) * 0.36 + r(x, y, 100) * 0.14 > 0.565 ? 255 : 0;
  const t = k.tex(N, N, 'r8unorm', GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT, { niveles: 6 }); k.G.queue.writeTexture({ texture: t }, d, { bytesPerRow: N }, [N, N]); k.niveles(t, 'r8unorm', 6); return t;
}

// En cada grupo las caras van ordenadas: seis orientaciones, torcidas, plantas y hojas tapadas por hojas. Solo se pintan los tramos que pueden verse.
function* tramos(g, mira) { let a = 0, i0 = -1; const n = g.nd.length; for (let i = 0; i <= n; i++) { if (i < n && !g.nd[i]) continue; const si = i < n && (mira >> i) & 1; if (si && i0 < 0) i0 = a; if (!si && i0 >= 0) { yield [i0, a - i0]; i0 = -1; } if (i < n) a += g.nd[i]; } }
const seVe = (g, o) => { const l = Math.hypot(Math.max(g.x - o[0], 0, o[0] - g.x - g.l), Math.max(g.z - o[2], 0, o[2] - g.z - g.l)); return 64 | (l < 120 ? 128 : 0) | (l < 64 ? 256 : 0) | (o[1] < g.y1 ? 1 : 0) | (o[1] > g.y0 ? 2 : 0) | (o[2] < g.z + g.l ? 4 : 0) | (o[2] > g.z ? 8 : 0) | (o[0] < g.x + g.l ? 16 : 0) | (o[0] > g.x ? 32 : 0); };
const haciaSol = (s) => 64 | 128 | (s[1] < 0 ? 1 : 2) | (s[2] < 0 ? 4 : 8) | (s[0] < 0 ? 16 : 32);
// los cuatro costados de la cámara: fuera si las ocho esquinas quedan al otro lado de alguno
function dentro(g, { pos: o, f, r, u, tx, ty }) {
  const x0 = g.x - o[0], y0 = g.y0 - o[1], z0 = g.z - o[2], x1 = x0 + g.l, y1 = g.y1 - o[1], z1 = z0 + g.l;
  const queda = (a, b, c) => Math.max(a * x0, a * x1) + Math.max(b * y0, b * y1) + Math.max(c * z0, c * z1) > 0;
  for (const s of [1, -1]) if (!queda(...f.map((q, i) => q * tx + s * r[i])) || !queda(...f.map((q, i) => q * ty + s * u[i]))) return false; return queda(...f);
}


export async function creaMundo(k, { caras, grupos: todos, tex: dibujos, vuelan }, sol) {
  const { G, L0, Lpin, PRO, forma, grupo, bufer, capa, pinta, modulo, comun, tSol, gSS } = k, B = GPUBufferUsage, L = forma('r r a s', 3), La = forma('r r a s p', 3), Lv = forma('r a s', 3);
  const T = atlas(k, dibujos), s = G.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' }), vT = () => T.createView({ dimension: '2d-array' });
  todos.forEach((g, i) => { g.k = i; g.l = GRUPO * g.esc; });
  const r = [bufer(new Uint8Array(caras), B.STORAGE), bufer(new Float32Array(todos.flatMap((g) => [g.x, g.z, g.esc, 0])), B.STORAGE), vT(), s], gM = grupo(L, r), nV = vuelan.byteLength / 8, gV = grupo(Lv, [bufer(new Uint8Array(vuelan), B.STORAGE), vT(), s]);
  const m = modulo(comun + MUNDO, 'casa sombra'), hueca = (mas) => G.createRenderPipelineAsync({ layout: capa(L0, L), primitive: { cullMode: 'front' }, ...mas });
  const [pMun, pVue, pSol, pHondo, pAgua] = await Promise.all([pinta(MUNDO, capa(L0, L), { n: 'casa', pro: 'si', cara: 'front' }), pinta(VUELO, capa(L0, Lv), { n: 'cubos que vuelan', pro: 'si' }),
    hueca({ vertex: { module: m, entryPoint: 'vsSol' }, fragment: { module: m, entryPoint: 'fsSol', targets: [] }, depthStencil: { format: PRO, depthWriteEnabled: true, depthCompare: 'greater', depthBias: -2, depthBiasSlopeScale: -1.5 } }),
    hueca({ vertex: { module: m, entryPoint: 'vs' }, depthStencil: { format: PRO, depthWriteEnabled: true, depthCompare: 'greater' } }),
    pinta(k.pintado + AGUA, capa(L0, Lpin, La), { n: 'agua de la casa', cara: 'front', mezcla: 1 })]);
  const traza = (q, lista, que) => { for (const g of lista) for (const [a, n] of que(g)) q.draw(n * 6, 1, (g.o + a) * 6, g.k); }, cerca = todos.filter((g) => g.esc === 1), mira = haciaSol(sol);
  let vistos = [], mojados = [], tAg = null, gA = null, sombraDe = -1; const liquido = (g) => [[g.n, g.nt]];
  return {
    T, s,
    // mientras el mundo se monta, la sombra fija se repinta: cada bloque da sombra desde que está puesto
    antes(e, { t }) {
      const cual = t >= OLA[1] ? 1e9 : Math.floor(t * 30); if (cual === sombraDe) return; sombraDe = cual;
      const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: tSol.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } }); q.setPipeline(pSol); q.setBindGroup(0, gSS); q.setBindGroup(1, gM); traza(q, cerca, (g) => tramos(g, mira)); q.end();
    },
    prepara(f) { const o = f.cam.pos; vistos = todos.filter((g) => dentro(g, f.cam)); for (const g of vistos) g.d = Math.hypot(g.x + g.l / 2 - o[0], (g.y0 + g.y1) / 2 - o[1], g.z + g.l / 2 - o[2]); vistos.sort((a, b) => a.d - b.d); mojados = vistos.filter((g) => g.nt); },
    opaco(q, f) { const o = f.cam.pos; let n = 0; q.setPipeline(pMun); q.setBindGroup(1, gM); traza(q, vistos, function* (g) { for (const t of tramos(g, seVe(g, o))) { n += t[1]; yield t; } }); if (f.t < OLA[1]) { q.setPipeline(pVue); q.setBindGroup(1, gV); q.draw(36, nV); n += nV * 6; } f.cuenta(n * 2); },
    // la profundidad de la primera cara de agua o cristal, para no pintar las que tapa
    medio(e, f) {
      if (!mojados.length) return;
      if (!tAg || tAg.width !== f.w || tAg.height !== f.h) { tAg?.destroy(); tAg = G.createTexture({ size: [f.w, f.h], format: PRO, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING }); gA = grupo(La, [...r, tAg]); }
      const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: tAg.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } }); q.setPipeline(pHondo); q.setBindGroup(0, f.g0); q.setBindGroup(1, gM); traza(q, mojados, liquido); q.end();
    },
    agua(q) { if (!mojados.length) return; q.setPipeline(pAgua); q.setBindGroup(2, gA); traza(q, mojados, liquido); },
    fuera() { tAg?.destroy(); },
  };
}
