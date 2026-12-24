// Pieza: el mundo de cubos hecho con zonas/bloques/tools/malla.mjs. Lee sus losas de una carpeta de datos, que no va al repo.
import { descanso } from '../../../../motor/webgpu/descanso.js';
import { v } from '../../../../motor/webgpu/mates.js';
import { MUNDO, AGUA, SUELTO } from './cubos.wgsl.js';

const LADO = 128, GRUPO = 32;
/** Las losas que se ven desde algún ojo, a menos de ver metros. cambios: { fichero: losa que va en su lugar } */
export async function leeMundo({ url, baja }, dim, ojos, ver, cambios = {}) {
  const [info, tex] = await Promise.all([baja(url(`${dim}.json`)).then((b) => JSON.parse(new TextDecoder().decode(b))), baja(url('texturas.bin'))]);
  const lejos = (x, z, l) => Math.min(...ojos.map((o) => Math.hypot(Math.max(x - o[0], 0, o[0] - x - l), Math.max(z - o[2], 0, o[2] - z - l))));
  const cerca = info.losas.filter(({ g: [g] }) => lejos(Math.floor(g.x / LADO) * LADO, Math.floor(g.z / LADO) * LADO, LADO) < ver);
  const losas = await Promise.all(cerca.map((l) => cambios[l.f] || l).map(async (l) => {
    const d = new Uint32Array(await new Response(new Blob([await baja(url(l.f))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    let o = 0; const g = l.g.map((q) => { const r = { ...q, o }; o += q.n + q.nt; return r; }).filter((q) => lejos(q.x, q.z, GRUPO) < ver); return { f: url(l.f), d, g };
  }));
  return { losas, tex: rellena(tex) };
}
// El color de los agujeros se rellena con el medio, para que de lejos no salgan bordes negros
function rellena(t) {
  for (let c = 0; c < t.length; c += 1024) { const s = [0, 0, 0]; let n = 0; for (let i = c; i < c + 1024; i += 4) if (t[i + 3] > 12) { for (let k = 0; k < 3; k++) s[k] += t[i + k]; n++; } if (n && n < 256) for (let i = c; i < c + 1024; i += 4) if (t[i + 3] <= 12) for (let k = 0; k < 3; k++) t[i + k] = s[k] / n; }
  return t;
}
// Las gráficas aseguran 256 capas y hay más de mil dibujos: van de dieciséis en dieciséis, y cada uno con sus propios niveles.
async function atlas(k, t, sueltas) {
  const { G, tex } = k, n = t.length / 1024 + sueltas, capas = Math.ceil(n / 16), T = tex(64, 64, 'rgba8unorm-srgb', GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST, { capas, niveles: 5 });
  const lin = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2), pon = (cual, d) => {
    let a = d, l = 16; const c = cual & 15, x = c & 3, y = c >> 2;
    for (let m = 0; m < 5; m++) {
      G.queue.writeTexture({ texture: T, mipLevel: m, origin: [x * l, y * l, cual >> 4] }, a, { bytesPerRow: l * 4, rowsPerImage: l }, [l, l]);
      if (l === 1) break; const h = l / 2, b = new Uint8Array(h * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < h; i++) for (let q = 0; q < 4; q++) { const s = [0, 1, l, l + 1].map((e) => a[((j * l + i) * 2 + e) * 4 + q]); b[(j * h + i) * 4 + q] = q < 3 ? 255 * ((lin[s[0]] + lin[s[1]] + lin[s[2]] + lin[s[3]]) / 4) ** (1 / 2.2) : (s[0] + s[1] + s[2] + s[3]) / 4; } a = b; l = h;
    }
  };
  const pausa = descanso(); for (let c = 0; c < t.length / 1024; c++) { if (pausa.toca) await pausa(); pon(c, t.subarray(c * 1024, c * 1024 + 1024)); }
  let suelta = t.length / 1024; return { T, nueva: (d) => { pon(suelta, d); return suelta++; } };
}
/** Manchas de cuadros que se repiten cada 256: las nubes y su sombra */
export function mapaDeNubes(k) {
  const N = 256, d = new Uint8Array(N * N), h = (x, y, p) => { x = ((x % p) + p) % p; y = ((y % p) + p) % p; let q = Math.imul(x + 17, 374761393) ^ Math.imul(y + 31, 668265263) ^ (p * 7919); q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; }, s = (t) => t * t * (3 - 2 * t), r = (x, y, p) => { x *= p / N; y *= p / N; const i = Math.floor(x), j = Math.floor(y), u = s(x - i), v = s(y - j); return (h(i, j, p) * (1 - u) + h(i + 1, j, p) * u) * (1 - v) + (h(i, j + 1, p) * (1 - u) + h(i + 1, j + 1, p) * u) * v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d[y * N + x] = r(x, y, 16) * 0.5 + r(x, y, 40) * 0.36 + r(x, y, 100) * 0.14 > 0.565 ? 255 : 0;
  const t = k.tex(N, N, 'r8unorm', GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT, { niveles: 6 }); k.G.queue.writeTexture({ texture: t }, d, { bytesPerRow: N }, [N, N]); k.niveles(t, 'r8unorm', 6); return t;
}

// En cada grupo las caras van ordenadas: seis orientaciones, torcidas, plantas y hojas tapadas por hojas. Solo se pintan los tramos que pueden verse.
function* tramos(g, mira) { let a = 0, i0 = -1; const n = g.nd.length; for (let i = 0; i <= n; i++) { if (i < n && !g.nd[i]) continue; const si = i < n && (mira >> i) & 1; if (si && i0 < 0) i0 = a; if (!si && i0 >= 0) { yield [i0, a - i0]; i0 = -1; } if (i < n) a += g.nd[i]; } }
const seVe = (g, o) => { const l = Math.hypot(Math.max(g.x - o[0], 0, o[0] - g.x - GRUPO), Math.max(g.z - o[2], 0, o[2] - g.z - GRUPO)); return 64 | (l < 140 ? 128 : 0) | (l < 64 ? 256 : 0) | (o[1] < g.y1 ? 1 : 0) | (o[1] > g.y0 ? 2 : 0) | (o[2] < g.z + GRUPO ? 4 : 0) | (o[2] > g.z ? 8 : 0) | (o[0] < g.x + GRUPO ? 16 : 0) | (o[0] > g.x ? 32 : 0); };
const haciaSol = (s) => 64 | 128 | (s[1] < 0 ? 1 : 2) | (s[2] < 0 ? 4 : 8) | (s[0] < 0 ? 16 : 32);
// los cuatro costados de la cámara: fuera si las ocho esquinas quedan al otro lado de alguno
function dentro(g, { pos: o, f, r, u, tx, ty }) {
  const x0 = g.x - o[0], y0 = g.y0 - o[1], z0 = g.z - o[2], x1 = x0 + GRUPO, y1 = g.y1 - o[1], z1 = z0 + GRUPO;
  const queda = (a, b, c) => Math.max(a * x0, a * x1) + Math.max(b * y0, b * y1) + Math.max(c * z0, c * z1) > 0;
  for (const s of [1, -1]) if (!queda(...f.map((q, i) => q * tx + s * r[i])) || !queda(...f.map((q, i) => q * ty + s * u[i]))) return false; return queda(...f);
}

/** Desde dónde se miran las sombras fijas: alrededor de lo que ve la cámara */
export function alrededor(sol, { pos, target }, R = 210) {
  const L = v.norma(sol), X = v.norma(v.cruz([0, 1, 0], [L[0], 0.001, L[2] || 1])), Y = v.cruz(L, X), c = [0, 1, 2].map((i) => pos.concat(target).reduce((s, p) => s + p[i], 0) / pos.length / 2), en = [X, Y].map((e) => v.punto(e, c));
  return { X, Y, L, x: [en[0] - R, en[0] + R], y: [en[1] - R, en[1] + R], z: [v.punto(L, c) - 600, v.punto(L, c) + 600] };
}
/** suelto y claro: sitio para caras que cambian en cada fotograma, macizas y de cristal. */
export async function creaMundo(k, { losas, tex: dibujos }, sol, suelto = 0, claro = 0) {
  const { G, L0, Lpin, PRO, forma, grupo, bufer, capa, pinta, modulo, comun, tSol, gSS, SOM } = k, B = GPUBufferUsage, L = forma('r r a s', 3), La = forma('r r a s p', 3);
  const { T, nueva } = await atlas(k, dibujos, 96), s = G.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' });
  const cosas = losas.map((l, i) => { const Q = k.comparte(`losa ${l.f}`, () => k.deTodas.bufer(l.d, B.STORAGE)), Gr = bufer(new Float32Array(l.g.flatMap((g) => [g.x, g.z, 0, 0])), B.STORAGE); l.d = null; l.g.forEach((g, n) => { g.i = i; g.k = n; }); return { r: [Q, Gr, T.createView({ dimension: '2d-array' }), s], g: grupo(L, [Q, Gr, T.createView({ dimension: '2d-array' }), s]), agua: null }; }), todos = losas.flatMap((l) => l.g);
  const sitio = (n) => { const Q = bufer(new Uint8Array(n * 64), B.STORAGE), Gr = bufer(new Float32Array(4), B.STORAGE), r = [Q, Gr, T.createView({ dimension: '2d-array' }), s]; return { n: 0, r, g: grupo(L, r), pon(xz, ahora, antes) { G.queue.writeBuffer(Gr, 0, new Float32Array([...xz, 0, 0])); G.queue.writeBuffer(Q, 0, ahora); G.queue.writeBuffer(Q, n * 32, antes); } }; };
  const S = suelto ? sitio(suelto) : null, Cl = claro ? sitio(claro) : null;
  if (S) { const code = SUELTO(suelto), [pS, pSS] = await Promise.all([pinta(code, capa(L0, L), { n: 'cubos sueltos', pro: 'si', cara: 'front' }), pinta(code, capa(L0, L), { n: 'cubos sueltos sombra', vs: 'vsDra', sin: 1, pro: 'si', cara: 'front' })]), va = (p) => (q, n) => { q.setPipeline(p); q.setBindGroup(1, S.g); q.draw(n * 6); }; S.opaco = va(pS); S.sombra = va(pSS); }
  const m = modulo(comun + MUNDO, 'cubos sombra'), hueca = (mas) => G.createRenderPipelineAsync({ layout: capa(L0, L), primitive: { cullMode: 'front' }, ...mas });
  const [pMun, pSol, pHondo, pAgua] = await Promise.all([pinta(MUNDO, capa(L0, L), { n: 'cubos', pro: 'si', cara: 'front' }),
    hueca({ vertex: { module: m, entryPoint: 'vsSol' }, fragment: { module: m, entryPoint: 'fsSol', targets: [] }, depthStencil: { format: SOM, depthWriteEnabled: true, depthCompare: 'greater', depthBias: -2, depthBiasSlopeScale: -1.5 } }),
    hueca({ vertex: { module: m, entryPoint: 'vs' }, depthStencil: { format: PRO, depthWriteEnabled: true, depthCompare: 'greater' } }),
    pinta(k.pintado + AGUA, capa(L0, Lpin, La), { n: 'agua de cubos', cara: 'front', mezcla: 1 })]);
  const traza = (q, lista, h, que, donde = 'g') => { let i = -1; for (const g of lista) for (const [a, n] of que(g)) { if (g.i !== i) { i = g.i; q.setBindGroup(h, cosas[i][donde]); } q.draw(n * 6, 1, (g.o + a) * 6, g.k); } };
  { const e = G.createCommandEncoder(), q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: tSol.createView(), depthClearValue: sol ? 0 : 1, depthLoadOp: 'clear', depthStoreOp: 'store' } }); if (sol) { q.setPipeline(pSol); q.setBindGroup(0, gSS); const mira = haciaSol(sol); traza(q, todos, 1, (g) => tramos(g, mira)); } q.end(); G.queue.submit([e.finish()]); }
  let vistos = [], mojados = [], tAg = null; const liquido = (g) => [[g.n, g.nt]];
  return {
    nueva, suelto: S, claro: Cl,
    prepara(f) { const o = f.cam.pos; vistos = todos.filter((g) => dentro(g, f.cam)); for (const g of vistos) g.d = Math.hypot(g.x + GRUPO / 2 - o[0], (g.y0 + g.y1) / 2 - o[1], g.z + GRUPO / 2 - o[2]); vistos.sort((a, b) => a.d - b.d); mojados = vistos.filter((g) => g.nt); },
    opaco(q, f) { const o = f.cam.pos; let n = 0; q.setPipeline(pMun); traza(q, vistos, 1, function* (g) { for (const t of tramos(g, seVe(g, o))) { n += t[1]; yield t; } }); f.cuenta(n * 2); },
    // la profundidad de la primera cara de agua o cristal, para no pintar las que tapa
    medio(e, f) {
      if (!mojados.length) return;
      if (!tAg || tAg.width !== f.w || tAg.height !== f.h) { tAg?.destroy(); tAg = G.createTexture({ size: [f.w, f.h], format: PRO, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING }); for (const c of cosas) c.agua = grupo(La, [...c.r, tAg]); if (Cl) Cl.agua = grupo(La, [...Cl.r, tAg]); }
      const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: tAg.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } }); q.setPipeline(pHondo); q.setBindGroup(0, f.g0); traza(q, mojados, 1, liquido); q.end();
    },
    agua(q) { if (!mojados.length) return; q.setPipeline(pAgua); traza(q, mojados, 2, liquido, 'agua'); if (Cl?.n) { q.setBindGroup(2, Cl.agua); q.draw(Cl.n * 6); } },
    fuera() { tAg?.destroy(); },
  };
}
