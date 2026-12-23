// El paisaje del prado: suelo y senda, valle con ibón, hierba de lana y el Pirineo al fondo, hecho fieltro. La forma del suelo sale de alto(x, z) y camino(z).
//   const p = creaPaisaje({ alto, camino, LARGO });   en carga(): return { plano, ...p.datos };   en monta(k): [..., ...await p.monta(k, juego)]
// Hay que montarlo antes que lo demás que haga sombra fija: también pone el cielo.
import { v } from '../../../motor/webgpu/mates.js';
import { CIELO } from '../../../motor/webgpu/mundo/cielo.wgsl.js';
import { SUELO, HIERBA, CORDON, AGUA, TECHO } from './paisaje.wgsl.js';
import { PUNTADAS } from './puntadas.wgsl.js';
import { creaBultos } from './bultos.js';
import { IBON, suave } from './monte.js';
import { ficheros } from './ficheros.js';

const L = v.norma([-0.60, 0.58, -0.52]), X = v.norma([L[2], 0, -L[0]]), Y = v.cruz(L, X), SOL = [8.2, 6.9, 5.2], EXPO = 0.62;
const LADO = 10, SENDA = 7.5, CERCA = 21;                                      // vértice: sitio, normal, [lado de la senda, hueco, sol, metro]
const M_PUNTO = 28.07 / 4, SUBE = 0.36, FONDO_VALLE = 940;       // el Pirineo, a escala: 7 m del juego por cada 28 de verdad, y algo más alto

/** El relieve de verdad, desde pirineo.webp: metros del juego en cualquier punto. */
async function pirineo(k) {
  const im = await k.foto(ficheros['pirineo.webp']), n = im.width, c = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true }); c.drawImage(im, 0, 0); const d = c.getImageData(0, 0, n, n).data, H = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) H[i] = (500 + (d[i * 4] * 256 + d[i * 4 + 1]) / 20 - FONDO_VALLE) * SUBE + IBON;
  return (x, z) => { const a = Math.min(n - 1.01, Math.max(0, 460 - x / M_PUNTO)), b = Math.min(n - 1.01, Math.max(0, 711 - z / M_PUNTO)), i = a | 0, j = b | 0, f = a - i, g = b - j, o = j * n + i; return (H[o] * (1 - f) + H[o + 1] * f) * (1 - g) + (H[o + n] * (1 - f) + H[o + n + 1] * f) * g; };
}

export function creaPaisaje({ alto, camino, LARGO, BARRANCO }) {
  const Z0 = -44, Z1 = LARGO + 76, ANCHO = 132;
  const topes = [X, Y, L].map((e) => { const p = [-165, 165].flatMap((x) => [Z0 - 6, Z1 + 6].flatMap((z) => [0, 190].map((y) => v.punto(e, [x, y, z])))); return [Math.min(...p), Math.max(...p)]; });

  // rejilla de cerca: filas a lo ancho de la senda, más apretadas en el centro
  function cerca() {
    const xs = [0]; for (let x = 0, p = 0.55; x < ANCHO;) { p = x < 15 ? 0.55 : x < 62 ? Math.min(1.15, p * 1.04) : Math.min(4, p * 1.07); x = Math.min(ANCHO, x + p); xs.push(x); xs.unshift(-x); }
    const zs = []; for (let z = Z0; z <= Z1 + 0.01; z += 0.8) zs.push(z); const n = xs.length, m = zs.length, H = new Float32Array(n * m), D = new Float32Array(n * m * LADO);
    zs.forEach((z, j) => { const c = camino(z); for (let i = 0; i < n; i++) H[j * n + i] = alto(c + xs[i], z); });
    zs.forEach((z, j) => { const c = camino(z), dc = (camino(z + 0.4) - camino(z - 0.4)) / 0.8; for (let i = 0; i < n; i++) {
      const o = j * n + i, a = i ? o - 1 : o, b = i < n - 1 ? o + 1 : o, e = j ? o - n : o, f = j < m - 1 ? o + n : o, gx = (H[b] - H[a]) / (xs[b - j * n] - xs[a - j * n]), gz = (H[f] - H[e]) / (f - e ? ((f - e) / n) * 0.8 : 1) - gx * dc, k = Math.hypot(gx, 1, gz);
      const w = 4, h = (H[j * n + Math.max(0, i - w)] + H[j * n + Math.min(n - 1, i + w)] + H[Math.max(0, j - w) * n + i] + H[Math.min(m - 1, j + w) * n + i]) / 4;
      D.set([c + xs[i], H[o], z, -gx / k, 1 / k, -gz / k, xs[i], Math.max(-6, Math.min(6, H[o] - h)), 1, z], o * LADO);
    } });
    // por trozos; de lejos, celdas de 2 y de 4, con los bordes siempre enteros para que no se abra ninguna grieta
    const T = 48, trozos = [], I = [], nivel = (j0, j1, s) => { const de = I.length; for (let j = j0; j < j1; j += s) { const f = Math.min(j1, j + s), abajo = s > 1 && j === j0, arriba = s > 1 && f === j1; for (let i = 0; i < n - 1; i += s) { const e = Math.min(n - 1, i + s), a = j * n, b = f * n; if (!abajo && !arriba) { I.push(a + i, b + i, a + e, a + e, b + i, b + e); continue; } const A = [], B = []; for (let x = i; x <= e; x += abajo ? 1 : e - i) A.push(a + x); for (let x = i; x <= e; x += arriba ? 1 : e - i) B.push(b + x); for (let x = 1; x < A.length; x++) I.push(A[x - 1], B[0], A[x]); for (let x = 1; x < B.length; x++) I.push(A[A.length - 1], B[x - 1], B[x]); } } return [de, I.length - de]; };
    for (let j0 = 0; j0 < m - 1; j0 += T) { const j1 = Math.min(m - 1, j0 + T), zc = zs[Math.min(m - 1, j0 + T / 2)]; trozos.push([...nivel(j0, j1, 1), [camino(zc), alto(camino(zc), zc), zc], ANCHO + 75, [zs[j0], zs[j1]], nivel(j0, j1, 2), nivel(j0, j1, 4)]); }
    return { D, I: new Uint32Array(I), trozos };
  }

  // corona de lejos: sale del borde de la de cerca y se abre hasta el horizonte, con el relieve de verdad
  function lejos(monte) {
    const H = (x, z, d) => { const k = suave(20, 420, d), a = k < 1 ? alto(x, z) : 0; return a + (Math.max(IBON - 4, monte(x, z)) - a) * k; }, P = [], mete = (x, z, a) => P.push([x, z, Math.cos(a), Math.sin(a)]), Q = Math.PI / 2;
    const lado = (s, de, a) => { for (let i = 0; i < 100; i++) { const z = de + (a - de) * (i / 100); mete(camino(z) + s * ANCHO, z, s > 0 ? 0 : 2 * Q); } }, esquina = (x, z, a, n) => { for (let i = 0; i < n; i++) mete(x, z, a + (i / n) * Q); };
    lado(1, Z0, Z1); esquina(camino(Z1) + ANCHO, Z1, 0, 380); for (let i = 0; i < 60; i++) mete(camino(Z1) + ANCHO - (i / 60) * 2 * ANCHO, Z1, Q); esquina(camino(Z1) - ANCHO, Z1, Q, 380); lado(-1, Z1, Z0); esquina(camino(Z0) - ANCHO, Z0, 2 * Q, 70); for (let i = 0; i < 40; i++) mete(camino(Z0) - ANCHO + (i / 40) * 2 * ANCHO, Z0, 3 * Q); esquina(camino(Z0) + ANCHO, Z0, 3 * Q, 70);
    const ds = [-5, 0]; for (let d = 0, p = 3; d < 3300;) { p = Math.min(26, p * 1.022); d += p; ds.push(d); } const n = P.length, m = ds.length, D = new Float32Array(n * m * LADO), C = new Float32Array(n * m);
    ds.forEach((d, j) => P.forEach(([x, z, a, b], i) => { C[j * n + i] = H(x + a * d, z + b * d, Math.max(0, d)); }));
    // cuánto sol llega: se camina hacia él sobre una rejilla gruesa
    const G = 512, E = 14.2, R = new Float32Array(G * G), gx = -(G * E) / 2, gz = LARGO / 2 - (G * E) / 2; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) R[j * G + i] = monte(gx + i * E, gz + j * E); const rej = (x, z) => { const i = Math.round((x - gx) / E), j = Math.round((z - gz) / E); return i < 0 || j < 0 || i >= G || j >= G ? -1e9 : R[j * G + i]; };
    const sol = (x, y, z) => { let s = 1; for (let t = 30, i = 0; i < 26; i++, t *= 1.16) { const q = y + L[1] * 2 * t - rej(x + L[0] * t, z + L[2] * t); s = Math.min(s, 0.5 + q / (t * 0.10)); if (s <= 0) return 0; } return Math.max(0, s); };
    ds.forEach((d, j) => P.forEach(([px, pz, ca, sa], i) => {
      const o = j * n + i, x = px + ca * d, z = pz + sa * d, y = C[o], i0 = j * n + ((i + n - 1) % n), i1 = j * n + ((i + 1) % n), j0 = Math.max(0, j - 1), j1 = Math.min(m - 1, j + 1), pt = (b, e) => { const [a, c, u, w] = P[b % n]; return [a + u * e, C[Math.floor(b / n) * n + (b % n)], c + w * e]; };
      const a = v.menos(pt(i1, d), pt(i0, d)), b = v.menos(pt(j1 * n + i, ds[j1]), pt(j0 * n + i, ds[j0])); let N = v.norma(v.cruz(a, b)); if (N[1] < 0) N = v.por(N, -1);
      const w = 3, h = (C[Math.max(0, j - w) * n + i] + C[Math.min(m - 1, j + w) * n + i] + C[j * n + ((i + n - w) % n)] + C[j * n + ((i + w) % n)]) / 4;
      D.set([x, y - (d < 0 ? 3 : 0), z, ...N, x - camino(z), Math.max(-6, Math.min(6, (y - h) * 0.4)), 2 + (d < 60 ? 1 : sol(x, y + 4, z)), z < -40 || z > Z1 ? -999 : z], o * LADO);
    }));
    const T = 40, trozos = [], I = [], J = ds.findIndex((d) => d > 560);      // en las esquinas las columnas salen muy juntas: hasta la fila J, una de cada dos
    for (let i0 = 0; i0 < n; i0 += T) { const de = I.length, junto = (i0 >= 120 && i0 < 480) || (i0 >= 560 && i0 < 920), x = [1e9, -1e9], z = [1e9, -1e9]; for (let i = i0; i < Math.min(n, i0 + T); i++) { const e = (i + 1) % n; for (const j of [0, m - 1]) for (const b of [i, e]) { const o = (j * n + b) * LADO; x[0] = Math.min(x[0], D[o]); x[1] = Math.max(x[1], D[o]); z[0] = Math.min(z[0], D[o + 2]); z[1] = Math.max(z[1], D[o + 2]); } for (let j = 0; j < m - 1; j++) { const p = j * n + i, r = j * n + e; if (!junto || j >= J) { I.push(p, r, p + n, p + n, r, r + n); continue; } if (i % 2) continue; const w = j * n + ((i + 2) % n); if (j < J - 1) I.push(p, w, p + n, p + n, w, w + n); else I.push(p, w, r + n, p, r + n, p + n, w, w + n, r + n); } }
      trozos.push([de, I.length - de, [(x[0] + x[1]) / 2, 200, (z[0] + z[1]) / 2], Math.hypot(x[1] - x[0], z[1] - z[0], 700) / 2]); }
    return { D, I: new Uint32Array(I), trozos };
  }

  return {
    L, SOL, EXPO,
    datos: { solar: { X, Y, L, x: topes[0], y: topes[1], z: topes[2] }, esol: SOL, lejos: 1500, diafragma: [[0, EXPO], [1, EXPO]], densidad: `fn densidad(p: vec3f) -> f32 { return .00020 + .0042 * exp(-max(p.y - ${IBON}., 0.) / 13.); }` },
    async monta(k, juego) {
      const { G, HDR } = k, T = GPUTextureUsage, U = GPUBufferUsage, VF = 3, cw = 2048, t = k.tex(cw, cw / 2, HDR, T.TEXTURE_BINDING | T.STORAGE_BINDING | T.RENDER_ATTACHMENT, { niveles: 10 }), s = G.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat', magFilter: 'linear', minFilter: 'linear' });
      const trocea = async (im) => { const w = im.width / 3, h = im.height / 2; return k.pila(await Promise.all([0, 1, 2, 3, 4, 5].map((i) => createImageBitmap(im, (i % 3) * w, Math.floor(i / 3) * h, w, h, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))), 'rgba8unorm'); };
      const [monte, tTel] = await Promise.all([pirineo(k), k.foto(ficheros['telas.webp']).then(trocea)]), mallas = [cerca(), lejos(monte)].map((m) => ({ ...m, bV: k.bufer(m.D, U.VERTEX), bI: k.bufer(m.I, U.INDEX) }));
      const datos = new Float32Array([IBON, -205, LARGO * 0.55, 0, SENDA, 104, LARGO + 4, 0, 0, 0, 0, CERCA]), bP = k.bufer(datos, U.UNIFORM), e = (binding, x) => ({ binding, visibility: VF, ...x });
      const L1 = G.createBindGroupLayout({ entries: [e(0, { texture: { viewDimension: '2d-array' } }), e(1, { buffer: {} })] }), g1 = G.createBindGroup({ layout: L1, entries: [{ binding: 0, resource: tTel.createView({ dimension: '2d-array' }) }, { binding: 1, resource: { buffer: bP } }] });
      // mapa del suelo para la hierba: alto, lado de la senda y cuánto mira hacia arriba
      const paso = 0.6, x0 = -150, nx = 500, nz = Math.ceil((Z1 - Z0) / paso) + 2, A = new Float32Array(nx * nz * 4); for (let j = 0; j < nz; j++) { const z = Z0 + j * paso, c = camino(z); for (let i = 0; i < nx; i++) A[(j * nx + i) * 4] = Math.abs(x0 + i * paso - c) < 118 ? alto(x0 + i * paso, z) : -99; for (let i = 0; i < nx; i++) A[(j * nx + i) * 4 + 1] = x0 + i * paso - c; }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = (j * nx + i) * 4, a = A[(j * nx + Math.min(nx - 1, i + 1)) * 4] - A[(j * nx + Math.max(0, i - 1)) * 4], b = A[(Math.min(nz - 1, j + 1) * nx + i) * 4] - A[(Math.max(0, j - 1) * nx + i) * 4]; A[o + 2] = 1 / Math.hypot(a / paso / 2, b / paso / 2, 1); }
      const tA = k.tex(nx, nz, 'rgba32float', T.TEXTURE_BINDING | T.COPY_DST); G.queue.writeTexture({ texture: tA }, A, { bytesPerRow: nx * 16 }, [nx, nz]);
      const BAL = 8, TUPE = [[15, 36], [32, 26], [62, 16], [104, 9]], CUANTAS = 260, L2 = G.createBindGroupLayout({ entries: [e(0, { texture: { sampleType: 'unfilterable-float' } }), e(1, { buffer: { type: 'read-only-storage' } }), e(2, { buffer: {} })] });
      const matas = TUPE.map(([, n]) => { const D = new Float32Array(CUANTAS * 4), b = k.bufer(D, U.STORAGE); return { n: n * n, lado: n, D, b, cuantas: 0, g: k.grupo(L2, [tA, b, k.bufer(new Float32Array([x0, Z0, paso, n * n]), U.UNIFORM)]) }; });
      const buffers = [{ arrayStride: LADO * 4, attributes: [[0, 0, 'float32x3'], [1, 12, 'float32x3'], [2, 24, 'float32x4']].map(([shaderLocation, offset, format]) => ({ shaderLocation, offset, format })) }], c1 = k.capa(k.L0, L1), c2 = k.capa(k.L0, L1, L2);
      const [cCie, pFon, pSue, pSol, pHie, pAgu] = await Promise.all([G.createComputePipelineAsync({ layout: 'auto', compute: { module: k.modulo(CIELO, 'cielo del prado') } }), k.pinta(TECHO, k.capa(k.Lbase), { n: 'cielo del prado', pro: 'mira' }), k.pinta(SUELO, c1, { n: 'prado', pro: 'si', buffers }), k.pinta(SUELO, c1, { n: 'prado sombra', vs: 'vsSol', sin: 1, pro: 'si', buffers }), k.pinta(HIERBA, c2, { n: 'hierba', pro: 'si', tira: 1 }), k.pinta(AGUA, c1, { n: 'ibón', pro: 'si', tira: 1 })]);
      for (let y = 0; y < cw / 2; y += 256) for (let x = 0; x < cw; x += 256) { const c = G.createCommandEncoder(), q = c.beginComputePass(); q.setPipeline(cCie); q.setBindGroup(0, k.grupo(cCie.getBindGroupLayout(0), [t.createView({ mipLevelCount: 1 }), k.ruido, s, k.bufer(new Float32Array([...L, 0, ...SOL, 26, 0.12, 1.6, 0, 0, x, y, 0, 0]), U.UNIFORM)])); q.dispatchWorkgroups(32, 32); q.end(); G.queue.submit([c.finish()]); await G.queue.onSubmittedWorkDone(); }
      k.niveles(t, HDR, 10); k.pon('cielo', t);
      const dibuja = (q, m, cam) => { q.setVertexBuffer(0, m.bV); q.setIndexBuffer(m.bI, 'uint32'); let n = 0; for (const [de0, c0, p, r, zz, medio, lejos] of m.trozos) { if (cam && !seVe(cam, p, r)) continue; const d = cam && zz ? Math.max(0, zz[0] - cam.pos[2], cam.pos[2] - zz[1]) : 0, [de, c] = d > 230 ? lejos : d > 75 ? medio : [de0, c0]; q.drawIndexed(c, 1, de); n += c / 3; } return n; };
      const alLado = (x, z) => { const d = Math.max(0, Math.hypot(Math.max(0, Math.abs(x - camino(Math.min(Z1, Math.max(Z0, z)))) - ANCHO), Math.max(0, Z0 - z, z - Z1))), q = suave(20, 420, d), a = q < 1 ? alto(x, z) : 0; return a + (Math.max(IBON - 4, monte(x, z)) - a) * q; };
      const bultos = await creaBultos(k, { alto, camino, lejos: alLado, LARGO, BARRANCO, L1, g1, Z0, Z1 });
      { const c = G.createCommandEncoder(); for (const x of k.sombras) { const q = c.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: x.vista, depthLoadOp: 'load', depthStoreOp: 'store' } }); q.setBindGroup(0, x.g0); q.setBindGroup(1, g1); q.setPipeline(pSol); dibuja(q, mallas[0]); bultos.sombra(q); q.end(); } G.queue.submit([c.finish()]); }
      const eje = new Float32Array(Math.ceil(LARGO + 20 - Z0) * 4); for (let i = 0; i * 4 < eje.length; i++) { const z = Z0 + i, c = camino(z), y = alto(c, z); eje[i * 4] = c; eje[i * 4 + 1] = Math.max(...[-14, -9, -5, 5, 9, 14].map((d) => Math.min(alto(c, z + d) - y, alto(c, z - Math.sign(d) * 22) - y))) > 5 ? 1 : 0; } const bE = k.bufer(eje, U.STORAGE), g3 = k.grupo(L2, [tA, bE, k.bufer(new Float32Array([x0, Z0, paso, 0]), U.UNIFORM)]), [pCor, pPun] = await Promise.all(['vs', 'vsPun'].map((vs) => k.pinta(CORDON, c2, { n: 'cordón', vs, pro: 'si' })));
      // las puntadas con volumen: dos detalles, por baldosas de 8 x 8 puntos de la senda y del prado
      const L5 = G.createBindGroupLayout({ entries: [e(0, { texture: { sampleType: 'unfilterable-float' } }), e(1, { buffer: { type: 'read-only-storage' } }), e(2, { buffer: {} }), e(3, { buffer: { type: 'read-only-storage' } })] }), bM = k.bufer(new Float32Array([x0, Z0, paso, CERCA]), U.UNIFORM), CABEN = 420, puntos = [[6.5, 8, 7], [13, 5, 5], [CERCA, 4, 3]].map(([hasta, tr, ca]) => { const D = new Float32Array(CABEN * 4), b = k.bufer(D, U.STORAGE); return { hasta, D, b, cuantas: 0, v: tr * ca * 6, bI: k.bufer(Uint16Array.from({ length: tr * ca * 6 }, (_, i) => { const q = Math.floor(i / 6), o = [0, 1, ca + 1, ca + 1, 1, ca + 2][i % 6]; return Math.floor(q / ca) * (ca + 1) + (q % ca) + o; }), U.INDEX), g: k.grupo(L5, [tA, b, bM, bE]), tr, ca }; }), mP = k.modulo(k.comun + PUNTADAS, 'puntadas');
      const teje = (p, vs, fs) => { const fin = fs !== 'fsFondo', mez = fs === 'fsPelo'; return G.createRenderPipelineAsync({ label: `puntadas ${fs}`, layout: fin ? k.capa(k.L0, L1, L5, k.Lpin) : k.capa(k.L0, L1, L5), vertex: { module: mP, entryPoint: vs, constants: vs === 'vs' ? { TR: p.tr, CA: p.ca } : {} }, fragment: { module: mP, entryPoint: fs, targets: [{ format: HDR, blend: mez ? k.PRE : undefined }, { format: k.MOV, blend: mez ? k.PREV : undefined }] }, primitive: { topology: mez ? 'triangle-strip' : 'triangle-list' }, depthStencil: fin ? undefined : { format: k.PRO, depthWriteEnabled: true, depthCompare: 'greater' } }); };
      for (const p of puntos) [p.fondo, p.color] = await Promise.all([teje(p, 'vs', 'fsFondo'), teje(p, 'vs', 'fs')]); const pPel = await teje(puntos[0], 'vsPelo', 'fsPelo');
      return [{
        cuentas: bultos.cuentas,
        prepara(f) {
          const p = juego.ve.pos; datos.set([p[0], p[1], p[2], CERCA], 8); for (const m of puntos) m.cuantas = 0; G.queue.writeBuffer(bP, 0, datos); for (const m of matas) m.cuantas = 0; this.baldosas(f.cam); const c = f.cam, R = 104, l = [];
          for (let j = Math.floor((c.pos[2] - R) / BAL); j * BAL < c.pos[2] + R; j++) { const z = j * BAL; if (z < Z0 || z > Z1 - BAL) continue; const s = camino(z + BAL / 2); for (let i = Math.floor((c.pos[0] - R) / BAL); i * BAL < c.pos[0] + R; i++) { const x = i * BAL; if (Math.abs(x + 4 - s) > 60) continue; const y = alto(x + 4, z + 4), d = Math.hypot(x + 4 - c.pos[0], y - c.pos[1], z + 4 - c.pos[2]); if (d > R || !seVe(c, [x + 4, y, z + 4], 8)) continue; l.push([d, x, z]); } }
          for (const [d, x, z] of l) { const i = TUPE.findIndex(([a]) => d < a), m = matas[i]; if (m && m.cuantas < CUANTAS) m.D.set([x, z, BAL, m.lado], m.cuantas++ * 4); } for (const m of matas) if (m.cuantas) G.queue.writeBuffer(m.b, 0, m.D, 0, m.cuantas * 4);
        },
        baldosas(c) {
          for (const senda of [0, 1]) {
            const T = 8 * (senda ? 0.44 : 0.32), R = T * 0.75, j0 = Math.floor((c.pos[2] - CERCA) / T), j1 = Math.ceil((c.pos[2] + CERCA) / T);
            for (let j = j0; j < j1; j++) {
              const z = (j + 0.5) * T; if (z < Z0 + 3 || z > Z1 - 3) continue; const s = camino(z), i0 = senda ? -Math.ceil((SENDA + 1.4) / T) : Math.floor((c.pos[0] - CERCA) / T), i1 = senda ? -i0 : Math.ceil((c.pos[0] + CERCA) / T);
              for (let i = i0; i < i1; i++) { const u = (i + 0.5) * T, x = senda ? s + u : u; if (!senda && Math.abs(x - s) < SENDA - 1.3 - R) continue; const y = alto(x, z), d = Math.hypot(x - c.pos[0], y - c.pos[1], z - c.pos[2]) - R; if (d > CERCA || !seVe(c, [x, y, z], R + 0.4)) continue; const m = puntos.find((q) => d < q.hasta); if (m.cuantas < CABEN) m.D.set([i * 8, j * 8, senda, 0], m.cuantas++ * 4); }
            }
          } for (const m of puntos) if (m.cuantas) G.queue.writeBuffer(m.b, 0, m.D, 0, m.cuantas * 4);
        },
        agua(q, f) {
          bultos.nubes(q); const m = puntos[0]; if (this.prof !== f.prof) { this.prof = f.prof; this.gP = k.grupo(k.Lpin, [f.fondo, f.prof]); }
          q.setBindGroup(1, g1); q.setBindGroup(3, this.gP); for (const p of puntos) if (p.cuantas) { q.setBindGroup(2, p.g); q.setPipeline(p.color); q.setIndexBuffer(p.bI, 'uint16'); q.drawIndexed(p.v, p.cuantas * 128); } if (m.cuantas) { q.setBindGroup(2, m.g); q.setPipeline(pPel); q.draw(6, m.cuantas * 128 * 32); f.cuenta(m.cuantas * 128 * 32 * 4); } q.setBindGroup(1, this.gP);      // el 1 vuelve a ser el del motor
        },
        opaco(q, f) {
          q.setBindGroup(1, g1); for (const m of puntos) if (m.cuantas) { q.setBindGroup(2, m.g); q.setPipeline(m.fondo); q.setIndexBuffer(m.bI, 'uint16'); q.drawIndexed(m.v, m.cuantas * 128); f.cuenta(m.cuantas * 128 * m.v / 1.5); } q.setPipeline(pHie); for (const m of matas) if (m.cuantas) { q.setBindGroup(2, m.g); q.draw(18, m.cuantas * m.n); f.cuenta(m.cuantas * m.n * 16); }
          const zc = f.cam.pos[2], t0 = Math.max(0, Math.floor((zc - 4) / 16)), t1 = Math.min(Math.floor(LARGO / 16), t0 + 14), n0 = Math.max(0, Math.floor((zc - 4) / 1.3)), n1 = Math.min(Math.floor(LARGO / 1.3), n0 + 84); q.setBindGroup(2, g3); if (t1 > t0) { q.setPipeline(pCor); q.draw(64 * 8 * 6, (t1 - t0) * 2, 0, t0 * 2); q.setPipeline(pPun); q.draw(8 * 6 * 6, (n1 - n0) * 2, 0, n0 * 2); }
          bultos.pinta(q, f, seVe); q.setBindGroup(1, g1); q.setPipeline(pSue); f.cuenta(dibuja(q, mallas[0], f.cam)); f.cuenta(dibuja(q, mallas[1], f.cam)); q.setPipeline(pAgu); q.draw(4); q.setPipeline(pFon); q.setBindGroup(0, f.gBase); q.draw(3);
        },
      }];
    },
  };
}
// ¿cae una bola dentro de lo que ve la cámara?
function seVe(c, p, r) { const d = v.menos(p, c.pos), z = v.punto(d, c.f); if (z < -r) return false; const x = Math.abs(v.punto(d, c.r)), y = Math.abs(v.punto(d, c.u)); return x < z * c.tx + r * Math.hypot(1, c.tx) && y < z * c.ty + r * Math.hypot(1, c.ty); }
