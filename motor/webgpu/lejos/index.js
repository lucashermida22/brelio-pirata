// Fondo lejano de verdad: relieve medido y color de satélite de un sitio real, hasta unos 95 km de la cámara. Vale para cualquier zona del motor.
//   carga:  datos.sitio = await cargaFondo({ baja, foto }, 'monumento')      se baja con lo demás de la zona
//   monta:  const f = await creaFondo(k, datos.sitio, { sol, centro: [x, z], cero: 1590 });  y va en la lista de piezas
//     sol      hacia dónde está el sol, normalizado: el de la zona
//     centro   dónde cae el centro del sitio en metros de la zona (x al este, z al sur)
//     cero     qué altura sobre el mar es y = 0;  escala: 1, tamaño real
//     error    cuántos puntos de pantalla puede equivocarse la silueta;  tope: trozos por fotograma (2.312 triángulos cada uno), y si no caben sube el error
//     matas    false si la vegetación de cerca la pone otra pieza
//     hueco    [x0, z0, x1, z1] en metros de la zona: cuadro que pinta otra pieza;  los trozos que lo pisan a medias se parten
//     desde    no se pinta más cerca de estos metros, si ahí manda otra pieza
//   f.alto(x, z)            altura del fondo en JS, para choques o cámara
//   f.capa, f.grupo         grupo de WebGPU para leerlo desde otra pieza: RELIEVE(g) en su WGSL da fondoAlto(xz) y fondoColor(xz, dFdx, dFdy)
// La zona tiene que llevar aire({...}) de aire.wgsl.js en su `comun`. Fuentes y papers, en LEEME.md.
import { N, relieve, color, LUZ, PINTA, ELIGE_MATAS, PINTA_MATAS, FONDO, ABRE_CIELO } from './lejos.wgsl.js';
import { v } from '../mates.js';
import monumento, { matas as mM } from './lugares/monumento.js';
import yosemite, { matas as mY } from './lugares/yosemite.js';
export { aire } from './aire.wgsl.js';

const FICHEROS = import.meta.glob('./assets/**/*.{json,bin,pack,webp}', { eager: true, query: '?url', import: 'default' }), LUGARES = { monumento, yosemite }, MATAS = { monumento: mM, yosemite: mY }, PLANTAS = 8, DETALLE = ['columnas', 'estratos', 'bloques', 'granito'];
export const RELIEVE = (g) => relieve(g, 0) + color(g, 2);

async function abre(bytes) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
// Alturas: diferencias con los tres vecinos ya leídos, en dos planos de bytes
function alturas(b) {
  const o = new Uint16Array(N * N), M = N * N; let fila = 0;
  for (let y = 0, i = 0; y < N; y++) { fila = 0; for (let x = 0; x < N; x++, i++) { const z = b[i] | (b[M + i] << 8), d = z & 1 ? -((z + 1) >> 1) : z >> 1;
    if (y === 0) { fila += d; o[i] = fila; } else if (x === 0) o[i] = o[i - N] + d; else o[i] = o[i - 1] + o[i - N] - o[i - N - 1] + d; } }
  return o;
}
export async function cargaFondo({ baja, foto }, lugar = 'monumento') {
  const u = (f) => FICHEROS[`./assets/${lugar}/${f}`], tres = (f) => Promise.all([0, 1, 2].map(f));
  const [info, arbol, alto, col, ver] = await Promise.all([baja(u('lugar.json')).then((b) => JSON.parse(new TextDecoder().decode(b))), baja(u('arbol.bin')), tres(async (i) => alturas(await abre(await baja(u(`alto${i}.pack`))))), tres((i) => foto(u(`color${i}.webp`))), tres((i) => foto(u(`cielo${i}.webp`)))]), deta = await Promise.all(DETALLE.map((n) => foto(FICHEROS[`./assets/detalle/${n}.webp`])));
  const mt = MATAS[lugar], lam = mt && await Promise.all(['color', 'normal'].map(async (f) => { const im = await foto(FICHEROS[`./assets/plantas/${mt.lamina}-${f}.webp`]), w = im.width / PLANTAS; return Promise.all(Array.from({ length: PLANTAS }, (_, i) => createImageBitmap(im, i * w, 0, w, im.height, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))); }));
  return { ...info, lam, deta, arbol: new Uint16Array(arbol.buffer ? arbol.slice().buffer : arbol), alto, col, ver, materia: LUGARES[lugar], matas: MATAS[lugar] };
}
export async function cargaCielo({ baja, foto }, cual) {
  const u = (f) => FICHEROS[`./assets/cielos/${cual}.${f}`], [info, im] = await Promise.all([baja(u('json')).then((b) => JSON.parse(new TextDecoder().decode(b))), foto(u('webp'))]); return { ...info, im };
}
/** Hacia dónde queda el sol de esa foto si se gira para que caiga en el rumbo `az` (radianes, de x hacia z). */
export const solDe = (c, az) => { const h = Math.hypot(c.sol[0], c.sol[2]); return [Math.cos(az) * h, c.sol[1], Math.sin(az) * h]; };

/** Cielo de foto con el sol en `sol`. Lo deja en k.pon('cielo') y devuelve la pieza que lo pinta. */
export async function creaCielo(k, c, sol, fuerza = 1) {
  const { G, HDR } = k, U = GPUTextureUsage, w = k.ajustes.cielo || c.im.width, t = k.tex(w, w / 2, HDR, U.TEXTURE_BINDING | U.STORAGE_BINDING | U.RENDER_ATTACHMENT, { niveles: 9 }), o = k.pila([c.im], 'rgba8unorm');
  const s = G.createSampler({ addressModeU: 'repeat', magFilter: 'linear', minFilter: 'linear' }), giro = (Math.atan2(sol[2], sol[0]) - Math.atan2(c.sol[2], c.sol[0])) / (2 * Math.PI);
  k.una(ABRE_CIELO, [t.createView({ mipLevelCount: 1 }), o.createView({ dimension: '2d', arrayLayerCount: 1 }), s, k.bufer(new Float32Array([giro, c.lo, c.hi, fuerza]), GPUBufferUsage.UNIFORM)], Math.ceil(w / 8), Math.ceil(w / 16));
  k.niveles(t, HDR, 9); k.pon('cielo', t); const p = await k.pinta(FONDO, k.capa(k.Lbase), { n: 'cielo de foto', pro: 'mira' });
  return { opaco(q, f) { q.setPipeline(p); q.setBindGroup(0, f.gBase); q.draw(3); } };
}

const MAX = 3000, MATAS_MAX = 120000;
export async function creaFondo(k, D, { sol, centro = [0, 0], cero = 1560, escala = 1, desde = 0, hueco, error = 1.5, tope = 420, matas = D.matas } = {}) {
  const { G } = k, B = GPUBufferUsage, X = GPUTextureUsage, VF = 3, L = v.norma(sol), nL = Math.min(N, k.ajustes.lejos || N), niv = D.niveles, topeAlto = Math.max(...niv.map((x) => x.max));
  // ---------- datos en la gráfica ----------
  const tAlt = k.tex(N, N, 'r16uint', X.TEXTURE_BINDING | X.COPY_DST, { capas: 3 }); D.alto.forEach((a, i) => G.queue.writeTexture({ texture: tAlt, origin: [0, 0, i] }, a, { bytesPerRow: N * 2 }, [N, N]));
  const arr = (ims, format) => k.pila(ims, format), tCol = arr(D.col, 'rgba8unorm-srgb'), tVer = arr(D.ver, 'rgba8unorm'), tDet = arr(D.deta, 'rgba8unorm');
  const afila = 0.6, uLu = k.bufer(new Float32Array([...niv.flatMap((x) => [x.m, x.min, x.paso, 0]), ...centro, cero, escala, nL, 0, topeAlto, afila]), B.UNIFORM);
  // ---------- luz: una vez, a trozos cortos para no parar lo que se esté viendo ----------
  const nN = Math.floor(Math.log2(nL)) + 1; let tLuz = k.tex(nL, nL, 'rgba8unorm', X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { capas: 3, niveles: nN }); const A2 = { viewDimension: '2d-array' };
  const Lz = G.createBindGroupLayout({ entries: [{ binding: 0, visibility: 4, buffer: {} }, { binding: 1, visibility: 4, texture: { sampleType: 'uint', ...A2 } }, { binding: 2, visibility: 4, texture: A2 }, { binding: 3, visibility: 4, sampler: {} }, { binding: 4, visibility: 4, storageTexture: { format: 'rgba8unorm', ...A2 } }, { binding: 5, visibility: 4, buffer: {} }] });
  const cLuz = await G.createComputePipelineAsync({ layout: k.capa(Lz), compute: { module: k.modulo(LUZ, 'luz de lo lejano') } }), sF = G.createSampler({ magFilter: 'linear', minFilter: 'linear' }), PT = 512, uT = k.bufer(new Float32Array(8), B.UNIFORM), arrT = (t) => t.createView({ dimension: '2d-array' });
  const gT = G.createBindGroup({ layout: Lz, entries: [{ buffer: uLu }, arrT(tAlt), arrT(tVer), sF, tLuz.createView({ dimension: '2d-array', mipLevelCount: 1 }), { buffer: uT }].map((resource, binding) => ({ binding, resource })) });
  for (let i = 0; i < 3; i++) for (let y = 0; y < nL; y += PT) for (let x = 0; x < nL; x += PT) {
    const d = new ArrayBuffer(32); new Float32Array(d, 0, 4).set([...L, 0]); new Uint32Array(d, 16).set([x, y, i, nL]); G.queue.writeBuffer(uT, 0, d);
    const e = G.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(cLuz); q.setBindGroup(0, gT); q.dispatchWorkgroups(PT / 8, PT / 8); q.end(); G.queue.submit([e.finish()]); if ((x / PT) % 3 === 2) await G.queue.onSubmittedWorkDone();
  }
  k.niveles(tLuz, 'rgba8unorm', nN, 3); tLuz = k.aprieta(tLuz);
  // ---------- trozos ----------
  const bTr = G.createBuffer({ size: MAX * 32, usage: B.STORAGE | B.COPY_DST }), dTr = new Float32Array(MAX * 8), idx = []; for (let y = 0; y < 34; y++) for (let x = 0; x < 34; x++) { const a = y * 35 + x; idx.push(a, a + 35, a + 1, a + 1, a + 35, a + 36); }
  const bIdx = k.bufer(new Uint16Array(idx), B.INDEX), tex2 = (binding, mas = {}) => ({ binding, visibility: VF, texture: { ...A2, ...mas } }), L1 = G.createBindGroupLayout({ entries: [{ binding: 0, visibility: VF, buffer: {} }, tex2(1, { sampleType: 'uint' }), tex2(2), { binding: 3, visibility: 1, buffer: { type: 'read-only-storage' } }, tex2(4), tex2(5), tex2(6)] });
  const g1 = G.createBindGroup({ layout: L1, entries: [{ buffer: uLu }, arrT(tAlt), arrT(tCol), { buffer: bTr }, arrT(tLuz), arrT(tVer), arrT(tDet)].map((resource, binding) => ({ binding, resource })) });
  const capa = G.createBindGroupLayout({ entries: [{ binding: 0, visibility: VF | 4, buffer: {} }, { ...tex2(1, { sampleType: 'uint' }), visibility: VF | 4 }, { ...tex2(2), visibility: VF | 4 }] }), grupo = G.createBindGroup({ layout: capa, entries: [{ buffer: uLu }, arrT(tAlt), arrT(tCol)].map((resource, binding) => ({ binding, resource })) });
  const pipe = await k.pinta(PINTA(D.materia, matas), k.capa(k.Lbase, L1), { n: 'lejos', pro: true });
  // Matas: la gráfica elige las que se ven y deja escrito cuántas pintar
  let pMat, cMat, gMat, gEli, bOrd; if (matas) {
    const bMat = k.bufer(new Float32Array(MATAS_MAX * 8), B.STORAGE), buf = (binding, visibility, type) => ({ binding, visibility, buffer: { type } }); bOrd = k.bufer(new Uint32Array([4, 0, 0, 0]), B.STORAGE | B.INDIRECT | B.COPY_DST);
    const LE = G.createBindGroupLayout({ entries: [buf(0, 4, 'uniform'), { ...tex2(1, { sampleType: 'uint' }), visibility: 4 }, buf(3, 4, 'storage'), { ...tex2(4), visibility: 4 }, { ...tex2(5), visibility: 4 }, buf(7, 4, 'storage')] }), LM = G.createBindGroupLayout({ entries: [buf(0, 1, 'read-only-storage'), { ...tex2(1), visibility: 2 }, { ...tex2(2), visibility: 2 }] });
    gEli = G.createBindGroup({ layout: LE, entries: [[0, { buffer: uLu }], [1, arrT(tAlt)], [3, { buffer: bMat }], [4, arrT(tLuz)], [5, arrT(tVer)], [7, { buffer: bOrd }]].map(([binding, resource]) => ({ binding, resource })) }); gMat = G.createBindGroup({ layout: LM, entries: [{ binding: 0, resource: { buffer: bMat } }, { binding: 1, resource: arrT(k.pila(D.lam[0], 'rgba8unorm-srgb')) }, { binding: 2, resource: arrT(k.pila(D.lam[1], 'rgba8unorm')) }] });
    [cMat, pMat] = await Promise.all([k.calcula(ELIGE_MATAS(matas), k.capa(k.Lbase, LE), 'main', 'elige matas'), k.pinta(PINTA_MATAS(matas), k.capa(k.Lbase, LM), { n: 'matas', pro: true, tira: true })]);
  }
  const quita = {}, ladoM = matas && Math.ceil(Math.max(...matas.clases.map((x) => x[1])) / 4);
  const tam = D.trozos, ini = tam.map((_, i) => tam.slice(0, i).reduce((a, n) => a + n * n * 3, 0)); let cuantos = 0; const lista = [];
  function elige(c, alto, error) {
    cuantos = 0; const cx = (c.pos[0] - centro[0]) / escala, cz = (c.pos[2] - centro[1]) / escala, cy = c.pos[1] / escala + cero, per = alto / (2 * c.ty) / error, nx = Math.hypot(1, c.tx), ny = Math.hypot(1, c.ty), { f, r, u } = c;
    const mira = (l, ix, iy) => {
      const lado = 128 * 2 ** l, me = tam[l] / 2, x0 = (ix - me) * lado, z0 = (iy - me) * lado, o = ini[l] + (iy * tam[l] + ix) * 3, er = D.arbol[o] / 10, y0 = D.arbol[o + 1] - 1000, y1 = D.arbol[o + 2] - 1000;
      const X0 = x0 + lado / 2 - cx, Z0 = z0 + lado / 2 - cz, dx = Math.max(Math.abs(X0) - lado / 2, 0), dz = Math.max(Math.abs(Z0) - lado / 2, 0), hor = X0 * X0 + Z0 * Z0, cae = hor * 6.8e-8 * escala, Y0 = (y0 + y1) / 2 - cae - cy, my = (y1 - y0) / 2 + 8, dy = Math.max(Math.abs(Y0) - my, 0), dis = Math.hypot(dx, dy, dz);
      if (desde && Math.hypot(Math.abs(X0) + lado / 2, Math.abs(Z0) + lado / 2) * escala < desde) return;
      let parte = false; if (hueco) { const a = x0 * escala + centro[0], b = z0 * escala + centro[1], s = lado * escala; if (a >= hueco[0] && b >= hueco[1] && a + s <= hueco[2] && b + s <= hueco[3]) return; parte = a < hueco[2] && b < hueco[3] && a + s > hueco[0] && b + s > hueco[1]; }
      const ra = Math.hypot(lado * 0.7072, my), zf = X0 * f[0] + Y0 * f[1] + Z0 * f[2]; if (zf < -ra) return;
      if (Math.abs(X0 * r[0] + Y0 * r[1] + Z0 * r[2]) - zf * c.tx > ra * nx || Math.abs(X0 * u[0] + Y0 * u[1] + Z0 * u[2]) - zf * c.ty > ra * ny) return;
      if (l > 0 && (parte || er * per > Math.max(dis, 1))) { const a = (ix - me) * 2 + tam[l - 1] / 2, b = (iy - me) * 2 + tam[l - 1] / 2; if (a >= 0 && b >= 0 && a < tam[l - 1] && b < tam[l - 1]) { for (let j = 0; j < 4; j++) mira(l - 1, a + (j & 1), b + (j >> 1)); return; } }
      if (cuantos < MAX) lista[cuantos++] = [x0, z0, lado / 32, er * 1.5 + lado / 64, dis];
    };
    const u0 = tam.length - 1; for (let y = 0; y < tam[u0]; y++) for (let x = 0; x < tam[u0]; x++) mira(u0, x, y);
  }
  const celda = (i, x, y) => D.alto[i][Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))] * niv[i].paso + niv[i].min;
  const enNivel = (i, x, z) => { const a = x / niv[i].m + N / 2 - 0.5, b = z / niv[i].m + N / 2 - 0.5, X1 = Math.floor(a), Y1 = Math.floor(b), p = a - X1, q = b - Y1; return (celda(i, X1, Y1) * (1 - p) + celda(i, X1 + 1, Y1) * p) * (1 - q) + (celda(i, X1, Y1 + 1) * (1 - p) + celda(i, X1 + 1, Y1 + 1) * p) * q; };
  const peso = (i, x, z) => { const l = N * niv[i].m, e = Math.min(1, Math.max(0, (l / 2 - Math.max(Math.abs(x), Math.abs(z))) / l / 0.06)); return e * e * (3 - 2 * e); };
  return {
    capa, grupo, get trozos() { return cuantos; },
    alto(x, z) { const a = (x - centro[0]) / escala, b = (z - centro[1]) / escala; let h = enNivel(2, a, b); for (const i of [1, 0]) { const p = peso(i, a, b); if (p > 0) h += (enNivel(i, a, b) - h) * p; } return (h - cero) * escala; },
    prepara(f) {
      for (let e = error, i = 0; i < 12; i++, e *= 1.25) { elige(f.cam, f.h, e); if (cuantos <= tope) break; }
      lista.length = cuantos; lista.sort((a, b) => a[4] - b[4]).forEach((x, i) => dTr.set(x, i * 8));      // de cerca a lejos: lo tapado no se llega a pintar
      if (cuantos) G.queue.writeBuffer(bTr, 0, dTr, 0, cuantos * 8); f.cuenta(cuantos * 2312); },
    quita,      // { suelo, matas }: para medir cuánto cuesta cada cosa
    antes(e, f) { if (!pMat || quita.matas) return; G.queue.writeBuffer(bOrd, 4, new Uint32Array(1)); const q = e.beginComputePass(f.mide('previo')); q.setPipeline(cMat); q.setBindGroup(0, f.gBase); q.setBindGroup(1, gEli); q.dispatchWorkgroups(ladoM, ladoM, matas.clases.length); q.end(); },
    opaco(q, f) { if (!cuantos || quita.suelo) return; q.setPipeline(pipe); q.setBindGroup(0, f.gBase); q.setBindGroup(1, g1); q.setIndexBuffer(bIdx, 'uint16'); q.drawIndexed(idx.length, cuantos); if (pMat && !quita.matas) { q.setPipeline(pMat); q.setBindGroup(1, gMat); q.drawIndirect(bOrd, 0); } },
    fuera() { bTr.destroy(); },
  };
}
