// Cosas del prado en masa, de la misma lana y el mismo fieltro que Brinco. Dos piezas del motor:
//   const c = await creaCosas(k, { fijas, tope });   fijas: no se mueven, y dejan su sombra en el mapa fijo.  c.pon(lista) cambia las que se mueven (hasta tope), en prepara.  c.quita(i, si) esconde una fija
//     COSA  { que, pos, giro?, tam?, color?, azar?, m? (matriz 4×4 por columnas, en vez de pos, giro y tam), antes? (la m del fotograma anterior), capa? (1 si se mueve), lejos? }
//     que   pino0, pino1, pino2, copa, mata, piedra0, piedra1, piedra2, marga, edel, gen, seta, almiar, aguja, teja, ovillo, giganta
//   const h = await creaHilos(k, { tope, nudos, trozos, lados });   h.pon([{ p: [[x, y, z], …], r: grueso o [r…], color, de? (metros ya gastados), clave? }])  clave: para saber cuál era en el fotograma anterior
// Cada cosa elige sola su malla y sus capas de lana por lo que ocupa en pantalla.
import { v } from '../../../motor/webgpu/mates.js';
import { ficheros as deBrinco } from '../brinco/ficheros.js';
import { LANA } from '../lana.js';
import { ficheros } from './ficheros.js';
import { COSAS, HILOS, SOL_BOLA } from './cosas.wgsl.js';

export { SOL_BOLA };
const FL = 32, CAPAS = 9, cabe = (n) => Math.max(1, n);

let leido = null;
const lee = (baja) => (leido ??= (async () => {
  const b = await baja(ficheros['cosas.pack']), a = b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b, n = new Uint32Array(a, 0, 1)[0], c = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 4, n))), de = 4 + n;
  return { ...c, vertices: new Uint8Array(a, de, c.nv * 36), indices: new Uint32Array(a.slice(de + c.nv * 36)) };
})().catch((e) => { leido = null; throw e; }));

/** Matriz por columnas: sitio, giro alrededor de Y y tamaño (número o tres). Con tumba = [eje, ángulo], además se ladea. */
export function ponla(pos, giro = 0, tam = 1, tumba) {
  const t = Array.isArray(tam) ? tam : [tam, tam, tam], c = Math.cos(giro), s = Math.sin(giro); let X = [c, 0, -s], Y = [0, 1, 0], Z = [s, 0, c];
  if (tumba) { const [e, a] = tumba, co = Math.cos(a), se = Math.sin(a), g = (q) => { const x = v.cruz(e, q), d = v.punto(e, q) * (1 - co); return q.map((w, i) => w * co + x[i] * se + e[i] * d); }; X = g(X); Y = g(Y); Z = g(Z); }
  return [...X.map((x) => x * t[0]), 0, ...Y.map((x) => x * t[1]), 0, ...Z.map((x) => x * t[2]), 0, ...pos, 1];
}

/** Las fotos se comparten entre las piezas de la misma zona. */
const fotos = new WeakMap();
const trae = (k) => {
  if (!fotos.has(k)) fotos.set(k, (async () => {
    const corta = async (url, nx, ny) => { const im = await k.foto(url), w = im.width / nx, h = im.height / ny, l = []; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) l.push(createImageBitmap(im, x * w, y * h, w, h, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); return k.pila(await Promise.all(l), 'rgba8unorm'); };
    const [lan, tel, ovi, gig] = await Promise.all([corta(deBrinco['lana.webp'], 4, 4), corta(deBrinco['telas.webp'], 3, 2), corta(ficheros['ovillo.webp'], 1, 2), corta(ficheros['giganta.webp'], 1, 2)]); return { lan, tel, ovi, gig };
  })());
  return fotos.get(k);
};
const enLista = (t) => t.createView({ dimension: '2d-array' });
const PALETA = `array<vec3f, 6>(${LANA.map((c) => `vec3f(${c.map((x) => x.toFixed(3)).join()})`).join()})`;

export async function creaCosas(k, { fijas = [], tope = 0 } = {}) {
  const { G, bufer, capa, pinta, L0 } = k, U = GPUBufferUsage, [d, im] = await Promise.all([lee(k.baja), trae(k)]), NOM = Object.keys(d.modelos), modelos = NOM.map((n) => d.modelos[n]), total = fijas.length + tope;
  const D = new Float32Array(cabe(total) * FL), O = new Uint32Array(cabe(fijas.length + tope) * (CAPAS + 1) + 64), mo = new Float32Array(NOM.length * 4); modelos.forEach((m, i) => mo.set([m.largo, m.trama, m.viento, m.radio], i * 4));
  const bV = bufer(d.vertices, U.VERTEX), bI = bufer(d.indices, U.INDEX), bC = bufer(D, U.STORAGE), bO = bufer(O, U.STORAGE), bS = bufer(O, U.STORAGE), bM = bufer(mo, U.STORAGE);
  const ro = { buffer: { type: 'read-only-storage' } }, te = { texture: { viewDimension: '2d-array' } }, Lb = G.createBindGroupLayout({ entries: [ro, ro, ro, te, te, te].map((x, binding) => ({ binding, visibility: binding < 3 ? 3 : 2, ...x })) });
  const grupo = (o, t) => G.createBindGroup({ layout: Lb, entries: [{ buffer: bC }, { buffer: o }, { buffer: bM }, enLista(im.lan), enLista(im.tel), enLista(t)].map((resource, binding) => ({ binding, resource })) }), g1 = grupo(bO, im.ovi), g2 = grupo(bO, im.gig), gs = grupo(bS, im.ovi);
  const buffers = [{ arrayStride: 36, attributes: ['float32x3', 'snorm8x4', 'snorm8x4', 'unorm8x4', 'uint8x4', 'float32x2'].map((format, shaderLocation) => ({ format, shaderLocation, offset: [0, 12, 16, 20, 24, 28][shaderLocation] })) }], W = SOL_BOLA + COSAS.replace('PALETA[k]', `${PALETA}[k]`), dis = capa(L0, Lb);
  const [pP, pS, pC] = await Promise.all([pinta(W, dis, { n: 'cosas', buffers, pro: 'si' }), pinta(W, dis, { n: 'cosas sombra', buffers, vs: 'vsSol', sin: 1, pro: 'si' }), pinta(W, dis, { n: 'cosas sombra viva', buffers, vs: 'vsCria', sin: 1, pro: 'si' })]);
  const todas = new Array(total), fuera = new Set(); let vivas = 0, cambia = true, tandas = [], cria = [];
  const escribe = (i, c) => {
    const id = NOM.indexOf(c.que); if (id < 0) throw new Error(`No hay ningún modelo «${c.que}»`); const m = c.m || ponla(c.pos, c.giro, c.tam), a = c.antes || m, o = i * FL; for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) { D[o + r * 4 + q] = m[q * 4 + r]; D[o + 12 + r * 4 + q] = a[q * 4 + r]; }
    D.set(c.color || [1, 1, 1], o + 24); D[o + 27] = c.azar ?? (Math.sin(m[12] * 12.99 + m[14] * 78.2) * 43758.5) % 1; D[o + 28] = id; D[o + 29] = c.que === 'giganta' ? 1 : 0; D[o + 30] = c.capa || 0;
    const e = Math.hypot(m[0], m[1], m[2]), r = modelos[id].radio * Math.max(e, Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10])); todas[i] = { id, x: m[12], y: m[13], z: m[14], r, l: modelos[id].largo * e, lejos: c.lejos || 1e4 };
  };
  fijas.forEach((c, i) => escribe(i, c)); G.queue.writeBuffer(bC, 0, D);
  const pon = (q, p, g) => { q.setPipeline(p); q.setBindGroup(1, g); q.setVertexBuffer(0, bV); q.setIndexBuffer(bI, 'uint32'); };
  // la sombra de lo fijo, una sola vez
  if (fijas.length) {
    const por = NOM.map(() => []); fijas.forEach((_, i) => por[todas[i].id].push(i)); const S = new Uint32Array(fijas.length), l = []; let n = 0; por.forEach((x, id) => { if (!x.length) return; S.set(x, n); l.push([modelos[id].niveles[Math.min(1, modelos[id].niveles.length - 1)], n, x.length]); n += x.length; }); const b = bufer(S, U.STORAGE), g = grupo(b, im.ovi);
    const e = G.createCommandEncoder(); for (const s of k.sombras) { const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: s.vista, depthLoadOp: 'load', depthStoreOp: 'store' } }); q.setBindGroup(0, s.g0); pon(q, pS, g); for (const [[a, c], i, m] of l) q.drawIndexed(c, m, a, 0, i); q.end(); } G.queue.submit([e.finish()]);
  }
  const cubos = new Map();
  return {
    pon(lista) { if (lista.length > tope) throw new Error(`Caben ${tope} cosas y llegan ${lista.length}`); lista.forEach((c, i) => escribe(fijas.length + i, c)); vivas = lista.length; cambia = true; },
    quita(i, si = true) { if (si) fuera.add(i); else fuera.delete(i); },
    // qué se ve, con qué malla y con cuántas capas
    prepara(f) {
      if (cambia && vivas) G.queue.writeBuffer(bC, fijas.length * FL * 4, D, fijas.length * FL, vivas * FL); cambia = false;
      const c = f.cam, P = c.pos, F = c.f, R = c.r, Up = c.u, tx = c.tx, ty = c.ty, kx = Math.hypot(1, tx), ky = Math.hypot(1, ty), foco = (f.H || 1080) / 2 / ty; cubos.clear();
      for (let i = 0, n = fijas.length + vivas; i < n; i++) {
        const o = todas[i]; if (fuera.has(i)) continue; const x = o.x - P[0], y = o.y - P[1], z = o.z - P[2], r = o.r, fo = x * F[0] + y * F[1] + z * F[2]; if (fo < -r || fo > o.lejos) continue; if (Math.abs(x * R[0] + y * R[1] + z * R[2]) > fo * tx + r * kx || Math.abs(x * Up[0] + y * Up[1] + z * Up[2]) > fo * ty + r * ky) continue;
        const dis = Math.max(Math.hypot(x, y, z) - r * 0.5, 0.3), px = (r / dis) * foco, lp = (o.l / dis) * foco; if (px < 1.2) continue; const ni = px > 210 ? 0 : px > 55 ? 1 : 2, nc = lp < 2.2 ? 0 : Math.max(2, Math.min(CAPAS, Math.round(1.5 + lp / 3.4))), q = o.id * 1024 + ni * 32 + nc; let l = cubos.get(q); if (!l) cubos.set(q, (l = [])); l.push(i);
      }
      tandas = []; let n = 0; for (const [q, l] of cubos) { const id = q >> 10, nc = q & 31, [a, c] = modelos[id].niveles[Math.min((q >> 5) & 31, modelos[id].niveles.length - 1)], de = n; for (let h = 0; h <= nc; h++) for (const i of l) O[n++] = (i | (h << 20) | (nc << 26)) >>> 0; tandas.push([c, n - de, a, de, NOM[id] === 'giganta']); }
      if (n) G.queue.writeBuffer(bO, 0, O, 0, n); cria = [];
      if (vivas) { const S = new Uint32Array(vivas); let m = 0; for (let i = fijas.length; i < fijas.length + vivas; i++) if (NOM[todas[i].id] !== 'giganta') { S[m] = i; const [a, c] = modelos[todas[i].id].niveles[1]; cria.push([c, 1, a, m++]); } if (m) G.queue.writeBuffer(bS, 0, S, 0, m); }
    },
    sombra(q) { if (!cria.length) return; pon(q, pC, gs); for (const [c, n, a, i] of cria) q.drawIndexed(c, n, a, 0, i); },
    opaco(q, f) { if (!tandas.length) return; pon(q, pP, g1); let t = 0, ya = false; for (const [c, n, a, i, gig] of tandas) { if (gig !== ya) { q.setBindGroup(1, gig ? g2 : g1); ya = gig; } q.drawIndexed(c, n, a, 0, i); t += (c / 3) * n; } this.triangulos = t; f.cuenta(t); },
  };
}

export async function creaHilos(k, { tope = 32, nudos = 14, trozos = 40, lados = 6 } = {}) {
  const { G, bufer, capa, pinta, L0 } = k, U = GPUBufferUsage, im = await trae(k), POR = nudos * 12, D = new Float32Array(tope * POR * 2), bN = bufer(D, U.STORAGE);
  const Lb = G.createBindGroupLayout({ entries: [{ binding: 0, visibility: 3, buffer: { type: 'read-only-storage' } }, { binding: 1, visibility: 2, texture: { viewDimension: '2d-array' } }] }), g1 = G.createBindGroup({ layout: Lb, entries: [{ binding: 0, resource: { buffer: bN } }, { binding: 1, resource: enLista(im.tel) }] });
  const W = SOL_BOLA + HILOS.replace('NUDOS', nudos).replace('TROZOS', trozos).replace('LADOS', lados).replace('ATRAS', (tope * POR) / 4), dis = capa(L0, Lb), [pP, pC] = await Promise.all([pinta(W, dis, { n: 'hilos', pro: 'si' }), pinta(W, dis, { n: 'hilos sombra', vs: 'vsCria', sin: 1, pro: 'si' })]);
  let n = 0, antes = new Map();
  return {
    nudos,
    pon(lista) {
      const ahora = new Map(); n = Math.min(lista.length, tope);
      for (let j = 0; j < n; j++) {
        const h = lista[j], o = j * POR, A = tope * POR + o; let l = h.de || 0, X = null;
        for (let i = 0; i < nudos; i++) { const p = h.p[i], a = h.p[Math.max(0, i - 1)], b = h.p[Math.min(nudos - 1, i + 1)], t = v.norma([b[0] - a[0] + 1e-6, b[1] - a[1], b[2] - a[2]]); if (i) l += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]); if (!X) X = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; const e = v.punto(X, t); X = v.norma([X[0] - t[0] * e, X[1] - t[1] * e + 1e-7, X[2] - t[2] * e]); D.set(p, o + i * 12); D[o + i * 12 + 3] = Array.isArray(h.r) ? h.r[i] : h.r; D.set(h.color, o + i * 12 + 4); D[o + i * 12 + 7] = l; D.set(X, o + i * 12 + 8); }
        const v0 = h.clave === undefined ? null : antes.get(h.clave); if (v0) D.set(v0, A); else D.copyWithin(A, o, o + POR); if (h.clave !== undefined) ahora.set(h.clave, D.slice(o, o + POR));
      }
      antes = ahora; if (n) { G.queue.writeBuffer(bN, 0, D, 0, n * POR); G.queue.writeBuffer(bN, tope * POR * 4, D, tope * POR, n * POR); }
    },
    sombra(q) { if (n) { q.setPipeline(pC); q.setBindGroup(1, g1); q.draw(lados * trozos * 6, n); } },
    opaco(q, f) { if (n) { q.setPipeline(pP); q.setBindGroup(1, g1); q.draw(lados * trozos * 6, n); f.cuenta(lados * trozos * 2 * n); } },
  };
}
