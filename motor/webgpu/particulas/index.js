// Partículas del motor: un solo sistema, y cada zona trae su lista de emisores.
//   Pieza: await crea(k, { lista, suelo }), con k el del núcleo. Para cambiarlas en marcha: mezcla([{ tipo: 'petalos', n: 40000 }, { tipo: 'luciernagas', centro: [0, 2, 0], medio: [40, 3, 40] }]);
//   suelo    { vb, ib, ni, lo, s, caja }: la malla del terreno (sitio unorm16x4 cada 20 bytes, esquina, medida y [x0, z0, x1, z1]), que se mira una vez desde arriba;
//            o { alturas, x, z, celda }: una textura r32float de alturas, su esquina y los metros por casilla.  Sin suelo, solo hay agua en y = 0
// Un emisor es una receta de TIPOS más lo que se quiera cambiar:
//   n        cuántas viven a la vez
//   donde    'camara' (caja que va con la cámara), 'caja', 'bola', 'suelo' (posadas, hasta que el aire las levanta) 'fuente' (salen de algo que se mueve)
//            o 'puntos' (cada una en un sitio de puntos: [[x, y, z], …]; si tiene levanta, colgada hasta que el aire pase de esos m/s)
//   centro   [x, y, z] o (t) => [x, y, z], con t en segundos del plano.  medio: media caja, en metros
//   fuente   (t) => [x, y, z]: por donde pasa lo que las suelta (el balón, el dragón, una bandada).  hereda: cuánto de su velocidad se llevan
//   visible  [[desde, hasta], …] en segundos del plano: fuera de ahí no nace ninguna
//   desde, dura   segundo del plano en que nacen y cuánto tardan en nacer todas: para un estallido.  Sin esto, nacen siempre
// Reciben sol, sombra y bruma. Las mueve viento() (viento.js), con la estela del dragón. Chocan con el mapa de alturas y flotan en el agua.
//
// Van a pasos fijos sobre el segundo del agua. Cada una nace en un paso que sale de su número y dura poco, así que su estado
// no depende de los fotogramas: al saltar a un instante se rehacen sus últimos segundos y sale lo mismo.
import { vientoDe, PASO } from './viento.js';
import { MUEVE, CRIBA, CUERPO, MOTA } from './particulas.wgsl.js';

const DIBUJO = { punto: 0, halo: 1, petalo: 2, hoja: 3, cubo: 4, ave: 5, farol: 6 }, DONDE = { camara: 0, caja: 0, suelo: 1, fuente: 2, bola: 3, puntos: 4 };
// caída (m/s²), frenos [de cara, de canto, aire quieto], tamaño (radio, m), color lineal
export const TIPOS = {
  petalos: { dibujo: 'petalo', n: 50000, vida: [6, 9], cae: 9.8, frena: [7.5, 1.6, 0.2], aleteo: 60, talla: [0.024, 0.046], color: [0.84, 0.48, 0.64], color2: [0.90, 0.76, 0.84], luz: 0.7, levanta: 2.6, medio: [16, 9, 16] },
  hojas: { dibujo: 'hoja', n: 12000, vida: [6, 9], cae: 9.8, frena: [4.2, 0.9, 0.12], aleteo: 42, talla: [0.045, 0.11], color: [0.42, 0.13, 0.015], color2: [0.30, 0.27, 0.03], luz: 0.55, levanta: 3.4, medio: [22, 11, 22] },
  polvo: { dibujo: 'punto', n: 14000, vida: [5, 9], cae: 0.05, frena: [1, 1, 3], talla: [0.0016, 0.005], color: [0.95, 0.85, 0.68], color2: [0.8, 0.8, 0.8], alfa: 0.7, revoloteo: [0.35, 5], medio: [13, 7, 13] },
  nieve: { dibujo: 'punto', n: 40000, vida: [6, 9], cae: 9.8, frena: [3.4, 3.4, 0.4], talla: [0.005, 0.014], color: [0.9, 0.93, 1], color2: [0.85, 0.9, 0.97], alfa: 0.95, revoloteo: [0.9, 6], medio: [26, 14, 26] },
  ceniza: { dibujo: 'petalo', n: 16000, vida: [6, 10], cae: 9.8, frena: [22, 8, 0.6], aleteo: 36, talla: [0.014, 0.045], color: [0.06, 0.055, 0.05], color2: [0.28, 0.26, 0.25], luz: 0.1, levanta: 1.4, revoloteo: [0.5, 5], medio: [18, 9, 18] },
  brasas: { dibujo: 'punto', n: 16000, vida: [1.8, 4.2], cae: -2.6, frena: [0.9, 0.9, 0.7], talla: [0.008, 0.028], color: [1, 0.36, 0.07], color2: [1, 0.2, 0.03], brillo: 120, parpadeo: 3, alfa: 1, revoloteo: [3.4, 7], medio: [15, 8, 15], impulso: 1.5 },
  luciernagas: { dibujo: 'halo', n: 700, vida: [8, 12], cae: 0, frena: [0.1, 0.1, 2.5], talla: [0.03, 0.045], color: [0.75, 1, 0.16], color2: [1, 0.85, 0.2], brillo: 46, parpadeo: 2.2, alfa: 1, revoloteo: [1.5, 4], medio: [20, 7, 20] },
  esporas: { dibujo: 'halo', n: 7000, vida: [7, 12], cae: -0.5, frena: [0.4, 0.4, 1.2], talla: [0.018, 0.05], color: [0.25, 0.8, 1], color2: [0.8, 0.45, 1], brillo: 22, parpadeo: 0.8, alfa: 1, revoloteo: [0.8, 6], medio: [20, 11, 20] },
  chispas: { dibujo: 'punto', donde: 'fuente', n: 500, vida: [0.2, 0.7], cae: 3.2, frena: [0.2, 0.2, 0.9], talla: [0.004, 0.011], color: [1, 0.72, 0.26], color2: [1, 0.5, 0.1], brillo: 60, parpadeo: 4, alfa: 1, revoloteo: [0.8, 3], medio: [0.3, 0.3, 0.3], impulso: 2.2, hereda: 0.12 },
  // la estela del balón: hilo de oro que se queda en el aire, y chispas que saltan
  oro: { dibujo: 'punto', donde: 'fuente', n: 14000, vida: [0.2, 1.1], cae: 0.1, frena: [0.03, 0.03, 0.4], talla: [0.002, 0.006], color: [1, 0.60, 0.16], color2: [1, 0.78, 0.36], brillo: 34, parpadeo: 2.5, alfa: 1, revoloteo: [0.9, 2.2], medio: [0.2, 0.2, 0.2], impulso: 0.3, hereda: 0.015 },
  cubitos: { dibujo: 'cubo', donde: 'bola', n: 900, vida: [3, 5], cae: 9.8, frena: [0.02, 0.02, 0.05], aleteo: 0.4, talla: [0.03, 0.08], color: [0.3, 0.2, 0.12], color2: [0.16, 0.34, 0.08], rebote: 0.45, levanta: 9, medio: [0.5, 0.5, 0.5], impulso: 7 },
  // agua que cuaja en cubos en el aire: nace estirada y a los 0,5 s ya es un cubo que bota
  gotascubo: { dibujo: 'cubo', donde: 'bola', n: 1600, vida: [3, 6], cae: 9.8, frena: [0.01, 0.01, 0.03], aleteo: 0.3, talla: [0.04, 0.17], color: [0.05, 0.22, 0.62], color2: [0.16, 0.45, 0.85], luz: 0.5, parpadeo: 0.5, rebote: 0.42, levanta: 9, medio: [1.5, 0.3, 1.5], impulso: 8 },
  farolillos: { dibujo: 'farol', donde: 'puntos', n: 60, vida: [12, 13], cae: 0.5, frena: [0.35, 0.35, 0.5], talla: [0.2, 0.28], color: [1, 0.36, 0.09], color2: [1, 0.47, 0.16], brillo: 5, levanta: 5.5, rebote: 0.2 },
  pajaros: { dibujo: 'ave', n: 160, vida: [40, 40], bandada: 13, talla: [0.24, 0.34], color: [0.05, 0.045, 0.045], color2: [0.16, 0.15, 0.15], luz: 0.15, medio: [9, 5, 9], huye: 1 },
};

/** La estela dorada de un balón con recorrido ({ pos, visible }, uno por fotograma). Si el plano no trae balón, no hay nada. */
const porDonde = (l, fps) => (t) => { const x = Math.min(l.length - 1.001, Math.max(0, t * fps)), i = Math.floor(x); return l[i].map((a, j) => a + (l[i + 1][j] - a) * (x - i)); };
export function estelaBalon({ balon, fps }) {
  if (!balon?.pos) return []; const fuente = porDonde(balon.pos, fps);
  return ['oro', 'chispas'].map((tipo) => ({ tipo, fuente, visible: balon.visible }));
}
/** Lo mismo sin balón: una brasa dorada que vuela sola por ese recorrido y va soltando alguna chispa. */
export function brasaSuelta({ balon, fps }) {
  if (!balon?.pos) return []; const fuente = porDonde(balon.pos, fps), visible = balon.visible;
  return [{ tipo: 'esporas', donde: 'fuente', fuente, visible, n: 14, vida: [0.05, 0.1], cae: 0, frena: [0, 0, 0], revoloteo: [0, 1], medio: [0.03, 0.03, 0.03], hereda: 1, talla: [0.05, 0.09], color: [1, 0.55, 0.14], color2: [1, 0.7, 0.3], brillo: 60, parpadeo: 0 },
    { tipo: 'chispas', fuente, visible, n: 420, vida: [0.15, 0.9], brillo: 40 }];
}

let pedido = null; const vivas = new Set();
export const vivasDe = () => [...vivas];      // para las pruebas y para leer lo que cuestan
/** Cambia lo que cae, en marcha. Lo usan las zonas al entrar. */
export function mezcla(lista, viento) { pedido = { lista, viento }; for (const p of vivas) p.pon(lista, viento); }

export async function crea(k, { lista: suya = [], suelo } = {}) {
  const { G, L0, Lpin, plano, rit, enT, bufer, modulo, pinta, capa, grupo, ajustes } = k, B = GPUBufferUsage, X = GPUTextureUsage, vi = await vientoDe(k);
  const TOPE = 420, ALTO = 256, uPaso = G.createBuffer({ size: TOPE * ALTO, usage: B.UNIFORM | B.COPY_DST }), dPaso = new ArrayBuffer(TOPE * ALTO), dP = new Float32Array(dPaso), dI = new Int32Array(dPaso);
  const uVe = G.createBuffer({ size: 80, usage: B.UNIFORM | B.COPY_DST }), uVi = G.createBuffer({ size: 16, usage: B.UNIFORM | B.COPY_DST });

  // ---------- el suelo: la roca de verdad vista desde arriba, una vez ----------
  const va = suelo?.vb ? suelo : null, dado = suelo?.alturas, nA = ajustes.alturas || 2048, [x0, z0, x1] = va?.caja || [0, 0, 0], hayA = !!va, tAlt = dado || G.createTexture({ size: [hayA ? nA : 1, hayA ? nA : 1], format: 'r32float', usage: X.TEXTURE_BINDING | X.RENDER_ATTACHMENT });
  const uZ = bufer(new Float32Array(dado ? [suelo.x, suelo.z, suelo.celda, 1] : [x0, z0, (x1 - x0) / nA, hayA ? 1 : 0]), B.UNIFORM);
  if (hayA) {
    const m = modulo(`struct R { o: vec4f, s: vec4f, z: vec4f }; @group(0) @binding(0) var<uniform> r: R; struct V { @builtin(position) s: vec4f, @location(0) y: f32 };
      @vertex fn vs(@location(0) q: vec4f) -> V { let p = r.o.xyz + q.xyz * r.s.xyz; let u = (p.xz - r.z.xy) / r.z.z; return V(vec4f(u.x * 2. - 1., 1. - u.y * 2., clamp((p.y + 60.) / 900., 0., 1.), 1.), p.y); }
      @fragment fn fs(v: V) -> @location(0) vec4f { return vec4f(v.y); }`, 'alturas');
    const p = await G.createRenderPipelineAsync({ layout: 'auto', vertex: { module: m, buffers: [{ arrayStride: 20, attributes: [{ shaderLocation: 0, offset: 0, format: 'unorm16x4' }] }] }, fragment: { module: m, targets: [{ format: 'r32float' }] }, depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } });
    const pr = G.createTexture({ size: [nA, nA], format: 'depth32float', usage: X.RENDER_ATTACHMENT }), a = bufer(va.vb, B.VERTEX), b = bufer(va.ib, B.INDEX), u = bufer(new Float32Array([...va.lo, 0, ...va.s, 0, x0, z0, x1 - x0, 0]), B.UNIFORM), e = G.createCommandEncoder();
    const q = e.beginRenderPass({ colorAttachments: [{ view: tAlt.createView(), loadOp: 'clear', clearValue: [-1e4, 0, 0, 0], storeOp: 'store' }], depthStencilAttachment: { view: pr.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' } });
    q.setPipeline(p); q.setBindGroup(0, grupo(p.getBindGroupLayout(0), [u])); q.setVertexBuffer(0, a); q.setIndexBuffer(b, 'uint32'); q.drawIndexed(va.ni); q.end(); G.queue.submit([e.finish()]); G.queue.onSubmittedWorkDone().then(() => { for (const y of [pr, a, b, u]) y.destroy(); });
  }

  // ---------- tuberías ----------
  const e = (binding, visibility, mas) => ({ binding, visibility, ...mas }), uni = { buffer: {} }, din = { buffer: { hasDynamicOffset: true, minBindingSize: 80 } }, lee = { buffer: { type: 'read-only-storage' } }, esc = { buffer: { type: 'storage' } };
  const Lm = G.createBindGroupLayout({ entries: [e(0, 4, din), e(1, 4, uni), e(2, 4, esc), e(3, 4, { texture: { sampleType: 'unfilterable-float' } }), e(4, 4, uni), e(5, 4, lee)] }), Lv = G.createBindGroupLayout({ entries: [e(0, 4, uni), e(1, 4, lee), e(2, 4, { texture: { viewDimension: '3d' } }), e(3, 4, { sampler: {} })] });
  const Lc = G.createBindGroupLayout({ entries: [e(0, 4, uni), e(1, 4, uni), e(2, 4, lee), e(3, 4, esc), e(4, 4, esc)] }), Ld = G.createBindGroupLayout({ entries: [e(0, 1, lee), e(1, 1, lee), e(2, 3, uni), e(3, 1, uni)] });
  const nada = G.createBindGroupLayout({ entries: [] }), gNada = G.createBindGroup({ layout: nada, entries: [] }), cal = (code, l, n) => G.createComputePipelineAsync({ layout: capa(...l), compute: { module: modulo(code, n), entryPoint: 'main' } });
  const [cMueve, cCriba, pCerca, pLejos, pMota] = await Promise.all([cal(MUEVE(vi.wgsl(1, 0), PASO), [Lm, Lv], 'partículas: mover'), cal(CRIBA, [Lc], 'partículas: criba'),
    pinta(CUERPO('true'), capa(L0, nada, Ld), { n: 'partículas con cuerpo', pro: 'si' }), pinta(CUERPO('false'), capa(L0, nada, Ld), { n: 'partículas lejos', pro: 'si' }), pinta(MOTA, capa(L0, Lpin, Ld), { n: 'motas', mezcla: 1, tira: 1 })]);
  const gV = G.createBindGroup({ layout: Lv, entries: vi.recursos().map((resource, binding) => ({ binding, resource })) });

  // ---------- emisores ----------
  const pasosDe = (t) => Math.ceil(enT(rit, Math.max(0, t)) / PASO), fijo = (c) => (typeof c === 'function' ? c : () => c);
  const quita = (x) => { for (const y of [x.bP, x.bL, x.bA, x.uE, x.bPt]) y.destroy(); };
  let es = [], kA = -1e9, largo = 0;
  const emisor = (o, j) => {
    const r = { donde: 'camara', cae: 0, frena: [0, 0, 0], aleteo: 0, talla: [0.01, 0.02], alfa: 1, luz: 0, brillo: 0, parpadeo: 0, revoloteo: [0, 1], impulso: 0, hereda: 0, rebote: 0, levanta: 1e6, bandada: 0, huye: 0, agua: 0, medio: [10, 10, 10], ...TIPOS[o.tipo], ...o };
    const unaVez = r.desde !== undefined, D = DIBUJO[r.dibujo], motas = D < 2, n = Math.max(1, Math.round(r.puntos && !o.n ? r.puntos.length : r.n)), ciclo = Math.ceil(r.vida[1] / PASO) + 1, k0 = unaVez ? pasosDe(r.desde) : 0, dur = unaVez ? Math.max(1, Math.round((r.dura || PASO) / PASO)) : 0;
    const uE = G.createBuffer({ size: 160, usage: B.UNIFORM | B.COPY_DST }), d = new ArrayBuffer(160), F = new Float32Array(d);
    F.set([r.cae, ...r.frena, ...r.vida, r.impulso, r.hereda, ...r.talla, r.rebote, r.levanta, ...r.revoloteo, r.aleteo, r.huye, r.brillo, D, r.bandada ? 3 : DONDE[r.donde], r.parpadeo, ...r.color, r.alfa, ...r.color2, r.luz, ...r.medio, r.agua]);
    new Uint32Array(d).set([n, ciclo, k0, dur], 32); F.set([r.bandada ? 1 : 0, r.bandada, r.semilla ?? j + 1, (r.muere ?? motas) ? 1 : 0], 36); G.queue.writeBuffer(uE, 0, d);
    const bP = G.createBuffer({ size: n * 64, usage: B.STORAGE | B.COPY_SRC }), bL = G.createBuffer({ size: n * 4, usage: B.STORAGE }), bA = G.createBuffer({ size: 32, usage: B.STORAGE | B.INDIRECT | B.COPY_DST });
    const bPt = bufer(new Float32Array((r.puntos || [[0, 0, 0]]).flatMap((x) => [...x, 0])), B.STORAGE), cam = (t) => enT(plano.camara.pos, t);
    return { r, n, motas, ciclo: r.bandada ? 240 : unaVez ? ciclo + dur : ciclo, bP, bL, bA, uE, bPt, D, centro: r.donde === 'camara' ? cam : fijo(r.centro || r.fuente || [0, 0, 0]), fuente: fijo(r.fuente || r.centro || [0, 0, 0]), fija: !unaVez, adelanta: r.donde === 'camara' ? r.vida[1] * 0.35 : 0,
      gM: null, gD: grupo(Ld, [bP, bL, uE, uVi]), gC: grupo(Lc, [uVe, uE, bP, bL, bA]), uE };
  };
  function pon(lista, viento) { es.forEach(quita); es = lista.map(emisor); es.forEach((x) => { x.gM = G.createBindGroup({ layout: Lm, entries: [{ binding: 0, resource: { buffer: uPaso, size: 80 } }, { binding: 1, resource: { buffer: x.uE } }, { binding: 2, resource: { buffer: x.bP } }, { binding: 3, resource: tAlt.createView() }, { binding: 4, resource: { buffer: uZ } }, { binding: 5, resource: { buffer: x.bPt } }] }); }); largo = Math.max(0, ...es.map((x) => x.ciclo)) + 2; kA = -1e9; if (viento) vi.pon(viento); }

  const mide = G.features.has('timestamp-query') ? { q: G.createQuerySet({ type: 'timestamp', count: 2 }), r: G.createBuffer({ size: 16, usage: B.QUERY_RESOLVE | B.COPY_SRC }), l: G.createBuffer({ size: 16, usage: B.COPY_DST | B.MAP_READ }), libre: true, ms: 0 } : null;
  const yo = {
    pon, viento: vi, ajustes, datos: () => ({ calculo: mide?.ms || 0, cuantas: es.reduce((s, x) => s + x.n, 0) }),
    // para comprobar que saltar y ver seguido dan lo mismo
    lee: async (j) => { const x = es[j], b = G.createBuffer({ size: x.n * 64, usage: B.COPY_DST | B.MAP_READ }), c = G.createCommandEncoder(); c.copyBufferToBuffer(x.bP, 0, b, 0, x.n * 64); G.queue.submit([c.finish()]); await b.mapAsync(1); return new Float32Array(b.getMappedRange().slice(0)); },
    antes(c, f) {
      if (!es.length) return;
      const kN = Math.ceil(f.ta / PASO - 1e-6), salto = kN < kA || kN - kA > 45, kI = salto ? kN - Math.min(largo, TOPE - 1) : kA + 1, pasos = kN - kI + 1;
      if (pasos > 0) {
        const tk = (q) => vi.tDe(Math.max(0, q * PASO)), dr = plano.dragon?.pos, tam = 64;
        // cada emisor tiene su centro y su fuente: se escriben por turnos
        const huecos = Math.floor(TOPE / es.length); let hecho = 0;
        while (hecho < pasos) {
          const ta = Math.min(huecos, pasos - hecho);
          for (let s = 0; s < ta; s++) { const q = kI + hecho + s, t = tk(q), t0 = tk(q - 1), dd = dr ? enT(dr, t) : [0, 0, 0];
            es.forEach((x, j) => { const o = (s * es.length + j) * tam; dI.set([q, salto && hecho + s === 0 ? 1 : 0, x.r.visible && !x.r.visible.some(([a, b]) => t0 >= a && t <= b) ? 1 : 0, 0], o); dP.set([...x.centro(Math.min(plano.dur, tk(q + x.adelanta / PASO))), 0, ...x.fuente(t0), 0, ...x.fuente(t), 0, ...dd, dr ? 1 : 0], o + 4); }); }
          const trozo = hecho + ta < pasos, e2 = trozo ? G.createCommandEncoder() : c; G.queue.writeBuffer(uPaso, 0, dPaso, 0, ta * es.length * ALTO);
          const q = e2.beginComputePass(!trozo && mide?.libre && pasos < 3 ? { timestampWrites: { querySet: mide.q, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 } } : {}); q.setPipeline(cMueve); q.setBindGroup(1, gV);
          for (let s = 0; s < ta; s++) es.forEach((x, j) => { q.setBindGroup(0, x.gM, [(s * es.length + j) * ALTO]); q.dispatchWorkgroups(Math.ceil(x.n / 64)); });
          q.end(); if (trozo) G.queue.submit([e2.finish()]); else if (mide?.libre && pasos < 3) { c.resolveQuerySet(mide.q, 0, 2, mide.r, 0); c.copyBufferToBuffer(mide.r, 0, mide.l, 0, 16); mide.libre = false; setTimeout(() => mide.l.mapAsync(1).then(() => { const b = new BigInt64Array(mide.l.getMappedRange()); const ms = Math.max(0, Number(b[1] - b[0]) / 1e6); mide.l.unmap(); mide.ms = mide.ms ? mide.ms * 0.9 + ms * 0.1 : ms; mide.libre = true; }, () => {}), 0); }
          hecho += ta;
        }
        kA = kN;
      }
      const falta = kN * PASO - f.ta, m = f.cam; G.queue.writeBuffer(uVi, 0, new Float32Array([falta, f.t, 0, 0]));
      G.queue.writeBuffer(uVe, 0, new Float32Array([...m.pos, 0, ...m.f, 0, ...m.r, m.tx, ...m.u, m.ty, falta, f.h / 2, 5, 0]));
      for (const x of es) G.queue.writeBuffer(x.bA, 0, new Uint32Array([x.D === 6 ? 144 : 36, 0, 0, 0, x.motas ? 4 : 6, 0, 0, 0]));
      const q = c.beginComputePass(); q.setPipeline(cCriba); for (const x of es) { q.setBindGroup(0, x.gC); q.dispatchWorkgroups(Math.ceil(x.n / 64)); } q.end();
    },
    opaco(q) { for (const x of es) if (!x.motas) { q.setBindGroup(1, gNada); q.setBindGroup(2, x.gD); q.setPipeline(pCerca); q.drawIndirect(x.bA, 0); q.setPipeline(pLejos); q.drawIndirect(x.bA, 16); } },
    agua(q) { q.setPipeline(pMota); for (const x of es) if (x.motas) { q.setBindGroup(2, x.gD); q.drawIndirect(x.bA, 16); } },
    fuera() { vivas.delete(yo); es.forEach(quita); vi.fuera(); },
  };
  vivas.add(yo); pon((pedido || ajustes.particulas)?.lista || ajustes.particulas || suya, pedido?.viento); return yo;
}
