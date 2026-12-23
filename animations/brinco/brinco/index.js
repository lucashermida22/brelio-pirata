// Pieza del motor: Brinco, el sarrio de lana, con Ana montada. El contrato, en animations/brinco/CONTRATO.md.
//   const b = await creaBrinco(k, juego, { aspecto, ambiente, capas });      y a la lista de piezas de la zona
//     juego.ve   el estado de la partida, que se lee en cada fotograma y no se toca
//     aspecto    'lana' o 'cubos' (la casa: de lana no se pinta nada, y casa/ pinta sus cubos con b.malla y b.huesos)
//     ambiente   WGSL con fn ambienteB(p: vec3f, N: vec3f) -> vec3f, la luz que llega de alrededor. Sin él, la del cielo de la zona
//   b.malla      { pos, color (0 a 1, lineal), hueso, orden, indices }: por vértice. orden: con qué ve.cubos se vuelve de cubos cada uno
//   b.huesos     { n, nombres, datos, bufer }: 3 filas x 4 por hueso, las de ahora y detrás las del fotograma anterior. Llevan de la postura de reposo al mundo
//   b.mueve      la postura (mueve.js), por si alguien quiere saber dónde está la mano de Ana: punto(b.mueve.mundo[b.mueve.I.mano0], [0, 0, 0])
import { creaMueve, NC, CURVAS, VUELTAS } from './mueve.js';
import { LANA, RESTO, TUBOS, TOQUE, AMBIENTE } from './lana.wgsl.js';
import { ficheros } from './ficheros.js';
import { creaGalletas, CUANTAS } from './galletas.js';

const PASO = 1 / 120;
/** Colores de la lana, en luz lineal: rojo, ámbar, verde, turquesa, azul y magenta. */
const HILO = [[0.55, 0.035, 0.03], [0.8, 0.36, 0.03], [0.07, 0.3, 0.06], [0.02, 0.36, 0.36], [0.03, 0.1, 0.42], [0.55, 0.04, 0.3]], CRUDO = [0.62, 0.42, 0.24];

let leido = null;
export const lee = (baja) => (leido ??= (async () => {
  const b = (await baja(ficheros['brinco.pack'])), a = b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b, n = new Uint32Array(a, 0, 1)[0], c = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 4, n))), de = 4 + n, lado = (a.byteLength - de - c.ni * 4) / c.nv;
  return { ...c, lado, vertices: new Uint8Array(a, de, c.nv * lado), indices: new Uint32Array(a.slice(de + c.nv * lado)) };
})().catch((e) => { leido = null; throw e; }));

const mallaDe = (d) => {
  const v = new DataView(d.vertices.buffer, d.vertices.byteOffset, d.vertices.byteLength), pos = new Float32Array(d.nv * 3), color = new Float32Array(d.nv * 3), hueso = new Uint8Array(d.nv), orden = new Float32Array(d.nv);
  for (let i = 0; i < d.nv; i++) { const o = i * d.lado; for (let j = 0; j < 3; j++) { pos[i * 3 + j] = v.getFloat32(o + j * 4, true); color[i * 3 + j] = (v.getUint8(o + 28 + j) / 255) ** 2.2; } orden[i] = v.getUint8(o + 33) / 255; hueso[i] = v.getUint8(o + 36); }
  return { pos, color, hueso, orden, indices: d.indices.subarray(0, d.grupos.galleta[0]) };
};

export async function creaBrinco(k, juego, { aspecto = 'lana', ambiente = AMBIENTE, capas = 0 } = {}) {
  const { G, bufer, tex, pila, pinta, capa, L0, baja, foto } = k, B = GPUBufferUsage, X = GPUTextureUsage, VF = 3;
  const [d, iLan, iTel, iMan] = await Promise.all([lee(baja), foto(ficheros['lana.webp']), foto(ficheros['telas.webp']), foto(ficheros['manta.png'])]);
  const mv = creaMueve(d.huesos), nh = mv.nh, datos = new Float32Array(nh * 24), hilos = new Float32Array(CURVAS * NC * 16 + CUANTAS * 24), nudos = CURVAS * NC * 8, U = new Float32Array(32);
  const bV = bufer(d.vertices, B.VERTEX), bI = bufer(d.indices, B.INDEX), bH = bufer(datos, B.STORAGE), bU = bufer(U, B.UNIFORM), bHi = bufer(hilos, B.STORAGE);
  const trocea = async (im, nx, ny) => { const w = im.width / nx, h = im.height / ny, l = []; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) l.push(createImageBitmap(im, x * w, y * h, w, h, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); return pila(await Promise.all(l), 'rgba8unorm'); };
  const [tLan, tTel, tMan] = await Promise.all([trocea(iLan, 4, 4), trocea(iTel, 3, 2), pila([iMan], 'rgba8unorm-srgb')]);

  // ---- tubos: 2 alambres y 2 almas de cuerno; tres cabos por hebra ----
  const LADOS = 8, TROZOS = 450, tubos = [], tubo = (cur, gira, vueltas, fase, gordo, tipo, lados, trozos, c, o) => tubos.push([cur, gira, vueltas, fase, gordo, tipo, lados, trozos, ...c, o]);
  for (let c = 0; c < 2; c++) { tubo(c, 0.84, c ? -VUELTAS : VUELTAS, 0, 1, 0, LADOS, TROZOS, [0.66, 0.40, 0.14], 0.05); tubo(c, 0, 0, 0, 0.74, 1, LADOS, 40, [0.055, 0.03, 0.018], 0.05); }
  for (let h = 2; h < CURVAS; h++) for (let i = 0; i < 3; i++) tubo(h, 0.62, 5.5, i / 3, 0.72, 2, 5, 60, HILO[(h - 2) % 6], 0.97);
  const dT = new Float32Array(tubos.flat()), bT = bufer(dT, B.STORAGE);

  const e = (binding, visibility, x) => ({ binding, visibility, ...x }), ro = { buffer: { type: 'read-only-storage' } };
  const Lb = G.createBindGroupLayout({ entries: [e(0, VF, ro), e(1, VF, { buffer: {} }), e(2, 2, { texture: { viewDimension: '2d-array' } }), e(3, 2, { texture: { viewDimension: '2d-array' } }), e(4, 2, { texture: {} }), e(5, VF, ro), e(6, VF, ro)] });
  const g1 = G.createBindGroup({ layout: Lb, entries: [bH, bU, tLan, tTel, tMan, bHi, bT].map((r, binding) => ({ binding, resource: r instanceof GPUBuffer ? { buffer: r } : r.createView(binding < 4 ? { dimension: '2d-array' } : {}) })) });
  const buffers = [{ arrayStride: d.lado, attributes: ['float32x3', 'snorm16x4', 'snorm8x4', 'snorm8x4', 'unorm8x4', 'uint8x4', 'uint8x4', 'unorm8x4'].map((format, shaderLocation) => ({ format, shaderLocation, offset: [0, 12, 20, 24, 28, 32, 36, 40][shaderLocation] })) }];
  const cab = ambiente + TOQUE, dis = capa(L0, Lb), restoW = RESTO.replace('GALLETAS', nudos / 2), tubosW = TUBOS.replace('NUDOS', NC).replaceAll('CUANTAS', CURVAS), sin = { sin: 1, pro: 'si', vs: 'vsSol' };
  const [pL, pR, pT, sL, sR, sT, pG, sG] = await Promise.all([pinta(cab + LANA, dis, { n: 'lana', buffers, pro: 'si' }), pinta(cab + restoW, dis, { n: 'brinco', buffers, pro: 'si' }), pinta(cab + tubosW, dis, { n: 'tubos', pro: 'si' }), pinta(cab + LANA, dis, { n: 'lana sombra', buffers, ...sin }), pinta(cab + restoW, dis, { n: 'brinco sombra', buffers, ...sin }), pinta(cab + tubosW, dis, { n: 'tubos sombra', ...sin }), pinta(cab + restoW, dis, { n: 'galletas', buffers, pro: 'si', vs: 'vsGa' }), pinta(cab + restoW, dis, { n: 'galletas sombra', buffers, ...sin, vs: 'vsGaSol' })]);

  const gal = creaGalletas(mv, hilos.subarray(nudos * 2)), calla = juego.oye?.((ev) => { if (ev.que === 'galleta') gal.tira(3 + Math.round(3 * (juego.ve?.salto || 0.7))); });
  let resto = 0, pintado = -1, n = 24; const gl = d.grupos;
  const visto = () => aspecto !== 'cubos' || (juego.ve.cubos ?? 1) < 1;
  // tonos de la cola: las tres primeras hebras, de lana cruda; las demás, según lo que se va cogiendo
  const tine = (ve) => { const m = ve.madejas || []; const l = []; m.forEach((c, i) => { for (let j = 0; j < Math.ceil(c / 3.2); j++) l.push([j, i]); }); l.sort((a, b) => a[0] - b[0]); for (let h = 0; h < CURVAS - 2; h++) { const c = h < 3 ? (l.length > 9 && l[h + 9] ? HILO[l[h + 9][1]] : CRUDO) : HILO[l.length ? l[(h - 3) % l.length][1] : h % 6]; for (let i = 0; i < 3; i++) dT.set(c.map((x) => x * (0.86 + 0.14 * i)), (4 + h * 3 + i) * 12 + 8); } G.queue.writeBuffer(bT, 0, dT); };
  let tono = '';
  return {
    nombre: 'brinco', mueve: mv, get malla() { return (this._m ??= mallaDe(d)); }, huesos: { n: nh, nombres: d.huesos.map((h) => h[0]), datos, bufer: bH },
    prepara(f) {
      const ve = juego.ve, corte = f.corte || pintado < 0; resto = Math.min(resto + Math.max(0, Math.min(f.dt, 0.1)), 0.1); const pasos = Math.floor(resto / PASO + 1e-6); resto -= pasos * PASO;
      if (pintado < 0) { for (let i = 0; i < 90; i++) mv.paso(ve, PASO); } else if (pasos) { const z = ve.zancada, za = this.z ?? z; for (let i = 1; i <= pasos; i++) mv.paso(pasos > 1 ? { ...ve, zancada: za + ((z - za) * i) / pasos } : ve, PASO); } else mv.paso(ve, 1e-5); this.z = ve.zancada; pintado = f.n;
      datos.copyWithin(nh * 12, 0, nh * 12); datos.set(mv.mat); hilos.copyWithin(nudos, 0, nudos); hilos.set(mv.hilos); gal.paso(ve, Math.min(f.dt, 0.05)); if (corte) { datos.copyWithin(nh * 12, 0, nh * 12); hilos.copyWithin(nudos, 0, nudos); }
      const q = f.cam.pos, dis2 = Math.hypot(q[0] - ve.pos[0], q[1] - ve.pos[1] - 1.2, q[2] - ve.pos[2]); n = capas || Math.round(Math.max(8, Math.min(26, 31 - dis2 * 2.5)));
      U.set([...mv.gesto.viento, n, ...mv.gesto.ojos, ...mv.gesto.ojosAna, nh, ve.cubos || 0, mv.gesto.mareo, mv.tiempo]); G.queue.writeBuffer(bH, 0, datos); G.queue.writeBuffer(bU, 0, U); G.queue.writeBuffer(bHi, 0, hilos);
      const t = (ve.madejas || []).join(); if (t !== tono) { tono = t; tine(ve); }
      f.foco = { pos: [ve.pos[0], ve.pos[1] + 1.2, ve.pos[2]], radio: 4, fondo: 12 };
    },
    fuera() { calla?.(); },
    sombra(q) { if (!visto()) return; q.setBindGroup(1, g1); q.setVertexBuffer(0, bV); q.setIndexBuffer(bI, 'uint32'); q.setPipeline(sL); q.drawIndexed(gl.lana[1], 1, gl.lana[0]); q.setPipeline(sR); q.drawIndexed(gl.resto[1], 1, gl.resto[0]); if (gal.n) { q.setPipeline(sG); q.drawIndexed(gl.galleta[1], gal.n, gl.galleta[0]); } tira(q, sT); },
    opaco(q, f) {
      if (!visto()) return; q.setBindGroup(1, g1); q.setVertexBuffer(0, bV); q.setIndexBuffer(bI, 'uint32'); q.setPipeline(pR); q.drawIndexed(gl.resto[1], 1, gl.resto[0]); if (gal.n) { q.setPipeline(pG); q.drawIndexed(gl.galleta[1], gal.n, gl.galleta[0]); } tira(q, pT);
      q.setPipeline(pL); q.drawIndexed(gl.lana[1], n + 1, gl.lana[0]); f.cuenta((gl.resto[1] + gl.lana[1] * (n + 1)) / 3 + 25000);
    },
  };
  function tira(q, p) { q.setPipeline(p); q.draw(LADOS * TROZOS * 6, 1, 0, 0); q.draw(LADOS * 40 * 6, 1, 0, 1); q.draw(LADOS * TROZOS * 6, 1, 0, 2); q.draw(LADOS * 40 * 6, 1, 0, 3); q.draw(5 * 60 * 6, (CURVAS - 2) * 3, 0, 4); }
}
