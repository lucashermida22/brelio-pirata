// Motor gráfico propio sobre WebGPU, sin librerías. No sabe nada de dragones ni de cascadas: eso lo trae cada zona.
//   const m = await crea({ canvas, zona, avisa }); m.tam(w, h, dpr); m.cuadro(t, dt, m.cam(t)); m.fuera();
//   m.cuadro devuelve false, sin pintar, si la gráfica aún tiene dos fotogramas pendientes. El ritmo lo lleva compas.js.
//   senal (AbortSignal) lo para todo, también a medio arrancar.
//   m.estilo({ todo: 'jojo', frente: 'onda', dura: 1 }) cambia de estilo en vivo; plano.estilos lo lleva escrito (estilo/index.js)
//   await m.prepara(otra); m.lista(otra); m.entra(otra);     deja lista otra zona por detrás y pasa a ella en el fotograma siguiente; m.suelta(otra) libera su memoria
//   await m.retrato(t, { muestras, alCada })  pinta el segundo t sin prisa: resolución completa y muchas muestras, repartidas por el tiempo que el obturador está abierto. Con ajustes: MAXIMA al crear, sombras y bruma finas.
//   Para varios planos seguidos, pelicula.js.  cam.velo = [r, g, b, cuánto] funde la imagen a un color.
// Todo sale del segundo t: se puede saltar a cualquier instante.
//
// ZONA  { id, carga, monta }
//   async carga({ url, baja, foto, ajustes })  → datos: { plano, solar, esol, lejos, comun, densidad, datos, diafragma }
//       plano      cámara y ritmo por fotograma (plano.json): fps, dur, ritmo[], camara { pos[], target[], fov[] }
//       solar      desde dónde se mira para las sombras: ejes X, Y, L (hacia el sol) y topes x, y, z
//       cerca      metros alrededor del recorrido de la cámara con un segundo mapa de sombra, fino; sin él, solo el general. Quien pinte sombra fija recorre k.sombras: [{ vista, g0 }]
//       camara     o bien { blanco: ganancia de cada color, como el balance de blancos; auto: cuánto corrige el fotómetro (0 a 1); sombras y luces: cuánto se abren y se recogen; color: saturación; grano }
//       esol       luz del sol dividida por pi;  lejos: hasta dónde llega la bruma, en metros
//       camara     opcional, (segundo, ancho entre alto) → { pos, target, fov, near, far, giro, toma }: en vez de la del plano. giro, alabeo en radianes; toma, un nombre: al cambiar hay corte seco dentro de la zona
//       comun      WGSL que comparten las piezas de la zona;  densidad: WGSL con fn densidad(p: vec3f) -> f32, la bruma
//       datos      Float32Array que se lee como datosZona;  diafragma: [[segundo, exposición], …]
//   async monta(k)  → lista de piezas. Aquí se pinta una vez la sombra fija en k.tSol y se da el cielo con k.pon('cielo', textura).
//
// PIEZA  { prepara?(f), antes?(encoder, f), sombra?(pase, f), opaco?(pase, f), medio?(encoder, f), agua?(pase, f), acaba?(encoder, f), fuera?() }
//   prepara  antes de escribir los datos del fotograma: aquí se cambia f.luz, f.foco, f.pose, f.boca y f.cria
//   medio    entre lo opaco y el agua, con f.prof y f.fondo ya hechos;  acaba: después del agua y antes del suavizado, con f.color y f.mov
//   lo creado con k.bufer, k.tex y k.pila se libera con la zona; lo que compartan varias zonas, con k.deTodas.bufer, .tex y .pila
//   k.comparte(llave, hace): lo que salga en varias zonas seguidas, una sola vez; se suelta con la última.  k.aprieta(textura): la encoge a la cuarta parte cuando ya no se va a tocar
//   k = { G, L0, Lbase, Lpin, plano, datos, rit, enT, url, baja, foto, ajustes, tSol, gSS (datos fijos de la zona: para lo que se pinta una vez, al montar), gViva (los del fotograma), solVP, comun, HDR, MOV, PRO (la profundidad), SOM (la de los mapas de sombra), pon } y los útiles
//       bufer, tex, pila, niveles, forma, grupo, modulo, pinta, calcula, una, capa;  da('cielo') devuelve lo que se puso con pon;  tRui, sRep, sFij
//   f.luz = { sol, esol, lejos, exposicion, indirecta }   indirecta: factor sobre la luz de alrededor. Si cambia el sol, la sombra de la criatura le sigue; la fija, no
//   f = { t, dt, ta (segundo del agua), cam, corte, dibujo (0 foto, 1 dibujo), w, h, prof, fondo, color, mov, g0, gBase, mide, cuenta, luz, foco, pose, boca, cria }
//   En los pases, el grupo 0 (comun.wgsl.js) ya está puesto; en agua(), también el 1 (color y fondo ya pintados).
// GRUPO 0, huecos para quien los llene con k.pon(número, recurso): 11, 12 y 13 volúmenes de luz rebotada, 14 panorámica de reflejos, 15 ambiente. El 16 es el estilo y lo llena el motor.
//   Un sombreador solo declara los que usa. Los que nadie llena valen cero.
//   Hay gráficas con solo 16 texturas por sombreador, y el grupo 0 gasta 10. Quien necesite más de 6 suyas usa Lbase y f.gBase, sin los huecos 11 a 14: gasta 6.
//
// Profundidad al revés (1 cerca, 0 lejos), matrices por columnas, luz lineal: color = albedo · (indirecta + ESOL · coseno · sol).
import { camara, plana, v } from './mates.js';
import { baja as descarga } from './baja.js';
import { creaPrensa } from './aprieta.js';
import { COMUN, RUIDO, OLAS, REDUCE } from './comun.wgsl.js';
import { BRUMA } from './bruma.wgsl.js';
import { CONTACTO, REPOSA } from './contacto.wgsl.js';
import { MEMORIA, BAJA, SUBE, REVELA, RAPIDO, VECINAS, MIDE, BALDOSA } from './acabado.wgsl.js';
import { ESTILO } from './estilo/estilo.wgsl.js';
import { creaEstilo } from './estilo/index.js';

const HDR = 'rgba16float', MOV = 'rgba16float', PRO = 'depth32float', SOM = 'depth16unorm';      // MOV: xy cuánto se ha movido, z capa (0 mundo, 1 criatura, 2 ya dibujado, -1 lago)
export const MAXIMA = { sombra: 8192, sombraCriatura: 4096, bruma: [288, 160] };
const ejes = (l) => { const x = v.norma(v.cruz([0, 1, 0], l)); return [x, v.cruz(l, x), l]; };      // para mirar desde un sol que ha cambiado
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const curva = (l, t) => { const i = Math.max(1, Math.min(l.length - 1, l.findIndex((k) => k[0] > t) + (t >= l[l.length - 1][0] ? l.length : 0))), [a, x] = l[i - 1], [b, y] = l[i], k = Math.min(1, Math.max(0, (t - a) / (b - a))); return x + (y - x) * k * k * (3 - 2 * k); };

// A veces el navegador ni contesta ni falla: sin tope, la página se quedaría esperando para siempre.
const SIN = 'La gráfica no responde. Cierra el navegador del todo y vuelve a abrirlo';
const tope = (p, s, que, senal) => { let r, para; return Promise.race([p, new Promise((_, no) => {
  r = setTimeout(() => no(Object.assign(new Error(que), { sinGrafica: true })), s * 1000);
  para = () => no(senal.reason); if (senal?.aborted) para(); else senal?.addEventListener('abort', para, { once: true });
})]).finally(() => { clearTimeout(r); senal?.removeEventListener('abort', para); }); };

export async function crea({ canvas, zona, avisa = () => {}, escala = 0, ajustes = {}, senal }) {
  const A = { sombra: 4096, sombraCriatura: 1536, ruido: 128, bruma: [176, 96], textura: 2048, exposicion: 1, contacto: true, reposo: true, cerca: true, ...ajustes };
  if (!navigator.gpu) throw Object.assign(new Error('Este navegador no tiene WebGPU'), { sinGrafica: true });
  const ad = await tope(navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }), 15, SIN, senal);
  if (!ad) throw Object.assign(new Error('WebGPU no encuentra tarjeta gráfica'), { sinGrafica: true });
  const mide = ad.features.has('timestamp-query');
  const pide = ad.requestDevice({ requiredFeatures: ['timestamp-query', 'texture-compression-bc'].filter((x) => ad.features.has(x)), requiredLimits: { maxBufferSize: Math.min(ad.limits.maxBufferSize, 512 << 20) } });
  const G = await tope(pide, 15, SIN, senal).catch((e) => { pide.then((x) => x.destroy(), () => {}); throw e; });      // si llega tarde, que no se quede encendido
  let vivo = true, fallos = 0;
  G.lost.then((i) => { if (vivo) avisa(`Se ha perdido la tarjeta gráfica: ${i.message}`); vivo = false; });
  G.addEventListener('uncapturederror', (e) => { if (fallos++ < 6) { console.error(e.error.message); avisa(e.error.message.slice(0, 300)); } });
  const apaga = () => { vivo = false; G.destroy(); }; senal?.addEventListener('abort', apaga, { once: true });
  try {
  await tope(G.queue.onSubmittedWorkDone(), 15, SIN, senal);

  // ---------- útiles ----------
  const B = GPUBufferUsage, X = GPUTextureUsage, VF = 3, C = 4;
  const bufer = (d, uso) => { const b = G.createBuffer({ size: Math.ceil(d.byteLength / 4) * 4, usage: uso | B.COPY_DST }); G.queue.writeBuffer(b, 0, d.buffer || d, d.byteOffset || 0, d.byteLength); return b; };
  const modulo = (code, n) => G.createShaderModule({ code: code.replace(/\bESOL\b/g, 'M.esol.rgb').replace(/\bLEJOS\b/g, 'M.esol.a'), label: n });
  const tex = (w, h, format, usage, mas = {}) => G.createTexture({ size: [w, h, mas.capas || 1], format, usage, mipLevelCount: mas.niveles || 1, dimension: mas.dim || '2d' });
  // cada hueco: b dato, r almacén, t foto, a fotos, v volumen, p profundidad, s filtro, c filtro que compara, z foto sin filtro; w2/w3 escritura
  const que = { b: { buffer: {} }, r: { buffer: { type: 'read-only-storage' } }, t: { texture: {} }, a: { texture: { viewDimension: '2d-array' } }, v: { texture: { viewDimension: '3d' } }, p: { texture: { sampleType: 'depth' } }, pa: { texture: { sampleType: 'depth', viewDimension: '2d-array' } }, s: { sampler: {} }, c: { sampler: { type: 'comparison' } }, z: { texture: { sampleType: 'unfilterable-float' } }, w2: { storageTexture: { format: HDR } }, w3: { storageTexture: { format: HDR, viewDimension: '3d' } } };
  const forma = (s, vis) => G.createBindGroupLayout({ entries: s.split(' ').map((k, binding) => ({ binding, visibility: vis, ...que[k] })) });
  const grupo = (layout, r) => G.createBindGroup({ layout, entries: r.map((x, binding) => ({ binding, resource: x instanceof GPUBuffer ? { buffer: x } : x instanceof GPUTexture ? x.createView() : x })) });
  const capa = (...l) => G.createPipelineLayout({ bindGroupLayouts: l });
  const sRep = G.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 8 });
  const sFij = G.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' });
  const sCmp = G.createSampler({ compare: 'greater-equal', magFilter: 'linear', minFilter: 'linear' });

  const reduce = {}, aprieta = creaPrensa(G);
  const niveles = (t, format, n, capas = 1) => {
    const p = (reduce[format] ??= G.createRenderPipeline({ layout: 'auto', vertex: { module: modulo(REDUCE) }, fragment: { module: modulo(REDUCE), targets: [{ format }] } })), e = G.createCommandEncoder();
    for (let c = 0; c < capas; c++) for (let i = 1; i < n; i++) {
      const vista = (q) => t.createView({ dimension: '2d', baseMipLevel: q, mipLevelCount: 1, baseArrayLayer: c, arrayLayerCount: 1 }), q = e.beginRenderPass({ colorAttachments: [{ view: vista(i), loadOp: 'clear', storeOp: 'store' }] });
      q.setPipeline(p); q.setBindGroup(0, G.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: vista(i - 1) }, { binding: 1, resource: sFij }] })); q.draw(3); q.end();
    }
    G.queue.submit([e.finish()]);
  };
  // lo que sale en varias zonas (las fotos del dragón, las losas de cubos) está una sola vez en la gráfica: se suelta con la última zona que lo usa
  const repetidas = new Map(), comparte = (llave, hace) => {
    let r = repetidas.get(llave); if (!r) { r = { x: hace(), usos: 0 }; r.x.repetida = { destroy() { if (!--r.usos) { repetidas.delete(llave); r.x.destroy(); } } }; repetidas.set(llave, r); }
    r.usos++; return r.x;
  };
  const pila = (ims, format, comun = ims.length === 1 && ims[0].llave) => {
    const hace = () => {
      const w = ims[0].width, h = ims[0].height, n = Math.floor(Math.log2(Math.max(w, h))) + 1, t = tex(w, h, format, X.TEXTURE_BINDING | X.COPY_DST | X.RENDER_ATTACHMENT, { capas: ims.length, niveles: n });
      ims.forEach((im, i) => G.queue.copyExternalImageToTexture({ source: im }, { texture: t, origin: [0, 0, i] }, [w, h])); niveles(t, format, n, ims.length); return aprieta(t);
    }, t = comun ? comparte(`${format} ${comun}`, hace) : hace();
    for (const im of ims) if (!im.llave) im.close(); return t;
  };
  const una = (code, recursos, ...n) => { const p = G.createComputePipeline({ layout: 'auto', compute: { module: modulo(code) } }), e = G.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(p); q.setBindGroup(0, grupo(p.getBindGroupLayout(0), recursos)); q.dispatchWorkgroups(...n); q.end(); G.queue.submit([e.finish()]); };
  const PRE = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } }, PREV = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'zero' } };

  const fases = {}; let ult = performance.now(); const fase = (k) => { const a = performance.now(); fases[k] = Math.round(a - ult); ult = a; };
  let bajado = 0, total = 0; const cuenta = (n, t = 0) => { bajado += n; total += t; avisa(`Descargando ${(bajado / 1e6).toFixed(0)} de ${(total / 1e6).toFixed(0)} MB`); };
  const baja = Object.assign((u) => descarga(u, cuenta), { cuenta }), foto = async (u, mas = {}) => createImageBitmap(new Blob([await baja(u)]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...mas });

  // ---------- lo que comparten todas las zonas ----------
  const rN = A.ruido, uvw = X.TEXTURE_BINDING | X.STORAGE_BINDING, RT = X.RENDER_ATTACHMENT | X.TEXTURE_BINDING;
  const tRui = tex(rN, rN, 'rgba8unorm', uvw, { capas: rN, dim: '3d' }); una(RUIDO, [tRui], rN / 4, rN / 4, rN / 4);
  const tOla = tex(512, 512, HDR, uvw | X.RENDER_ATTACHMENT, { niveles: 10 }); una(OLAS, [tOla.createView({ mipLevelCount: 1 })], 64, 64); niveles(tOla, HDR, 10);
  const uM = G.createBuffer({ size: 16 * 4 * 6 + 16 * 19, usage: B.UNIFORM | B.COPY_DST }), dM = new Float32Array(uM.size / 4);
  const tDra = tex(A.sombraCriatura, A.sombraCriatura, SOM, RT), tNada = tex(1, 1, SOM, RT), vNadaS = tNada.createView({ dimension: '2d-array' }), vNada = tex(1, 1, HDR, X.TEXTURE_BINDING, { dim: '3d' }), cNada = tex(1, 1, HDR, X.TEXTURE_BINDING), bNada = G.createBuffer({ size: 4096, usage: B.UNIFORM });
  const huecos = 'b s s c pa p t v v t r v v v t b b'.split(' '), largo = huecos.map((_, i) => i), corto = largo.filter((i) => i < 11 || i > 14), conHuecos = (l) => G.createBindGroupLayout({ entries: l.map((binding) => ({ binding, visibility: VF | C, ...que[huecos[binding]] })) }), L0 = conHuecos(largo), Lbase = conHuecos(corto), Lpin = forma('t p', 2), Lbru = G.createBindGroupLayout({ entries: [{ binding: 0, visibility: C, ...que.w3, storageTexture: { ...que.w3.storageTexture, access: 'write-only' } }, { binding: 1, visibility: C, ...que.v }] });
  const nie = [A.bruma[0], 1, A.bruma[1]];
  const CUENTA = 'rg16float', post = (code, format, blend, otra) => { const m = modulo(code); return G.createRenderPipelineAsync({ layout: 'auto', vertex: { module: m }, fragment: { module: m, targets: [{ format, blend }, ...(otra ? [{ format: otra }] : [])] } }); };
  const fin = navigator.gpu.getPreferredCanvasFormat(), pantalla = (c) => { const x = c.getContext('webgpu'); x.configure({ device: G, format: fin, alphaMode: 'opaque' }); return x; }; let ctx = pantalla(canvas);
  const acabado = Promise.all([post(MEMORIA, HDR, undefined, CUENTA), post(BAJA, HDR), post(SUBE, HDR, { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'zero' } }), post(REVELA, fin), post(RAPIDO, HDR), post(VECINAS, HDR), post(MIDE, 'rgba16float')]);
  const est = creaEstilo({ G, L0, HDR, fin, modulo, forma, grupo, capa, tex });
  fase('arranque');

  // ---------- una zona ----------
  async function abre(z) {
    const url = (f) => new URL(z.ficheros?.[f] ?? f, new URL(z.base, location.href)).href;
    const D = { esol: [10, 7, 4.2], lejos: 1100, comun: '', densidad: 'fn densidad(p: vec3f) -> f32 { return 0.; }\n', diafragma: [[0, 1], [1, 1]], camara: {}, ...await z.carga({ url, baja, foto, ajustes: A }) };
    fase('descargar y abrir'); avisa('Preparando la gráfica');
    const { plano, solar: so } = D, nf = plano.camara.pos.length, ritmo = plano.ritmo || Array(nf).fill(1), rit = new Float32Array(nf); for (let i = 1; i < nf; i++) rit[i] = rit[i - 1] + (ritmo[i - 1] + ritmo[i]) / 2 / plano.fps;
    const enT = (l, t) => { const x = Math.min(nf - 1.001, Math.max(0, t * plano.fps)), i = Math.floor(x), k = x - i; return typeof l[i] === 'number' ? l[i] + (l[i + 1] - l[i]) * k : v.mezcla(l[i], l[i + 1], k); };
    const suyo = [], mio = (f) => (...a) => { const x = f(...a); suyo.push(x.repetida || x); return x; };      // lo que crea la zona con k se libera con ella
    const cerca = A.cerca && D.cerca, lado = D.sinSol ? 16 : cerca ? A.sombra * 0.75 : A.sombra;      // con mapa fino, los dos a tres cuartos: casi la misma memoria que uno solo entero
    const comun = COMUN + ESTILO + D.comun, solVP = plana(so.X, so.Y, so.L, so.x, so.y, so.z), mSol = tex(lado, lado, SOM, RT, { capas: cerca ? 2 : 1 }), capaSol = (i) => mSol.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1 }), tSol = { createView: () => capaSol(0) }, vSol = mSol.createView({ dimension: '2d-array' }), bDat = bufer(D.datos || new Float32Array(4), B.STORAGE);
    const pinta = (code, layout, o = {}) => { const m = modulo(comun + code, o.n); return G.createRenderPipelineAsync({ label: o.n, layout, vertex: { module: m, entryPoint: o.vs || 'vs', buffers: o.buffers || [] }, fragment: o.sin ? undefined : { module: m, entryPoint: o.fs || 'fs', targets: [{ format: HDR, blend: o.mezcla && PRE }, { format: MOV, blend: o.mezcla && PREV }] }, primitive: { topology: o.tira ? 'triangle-strip' : 'triangle-list', cullMode: o.cara || 'none' }, depthStencil: o.pro ? { format: o.sin ? SOM : PRO, depthWriteEnabled: o.pro !== 'mira', depthCompare: o.pro === 'mira' ? 'greater-equal' : 'greater', ...(o.sin ? { depthBias: -2, depthBiasSlopeScale: -1.5 } : {}) } : undefined }); };
    const calcula = (code, layout, entryPoint = 'main', n = '') => G.createComputePipelineAsync({ layout, compute: { module: modulo(comun + code, n), entryPoint } });
    const mas = { cielo: cNada, 11: vNada, 12: vNada, 13: vNada, 14: cNada, 15: bNada, 16: est.u };
    const g0 = (n, s, d, l = largo, u = uM) => { const r = [u, sRep, sFij, sCmp, s, d, mas.cielo, tRui, n, tOla, bDat, ...largo.slice(11).map((i) => mas[i])]; return G.createBindGroup({ layout: l === largo ? L0 : Lbase, entries: l.map((binding) => ({ binding, resource: r[binding] instanceof GPUBuffer ? { buffer: r[binding] } : r[binding].createView?.() ?? r[binding] })) }); };
    const gSS = g0(vNada, vNadaS, tNada);     // para pintar sombras
    dM.set(solVP, 48); dM.set(v.norma(so.L), 112); dM.set([...D.esol, D.lejos], 148); dM.fill(0, 156, 172);
    const sombras = [{ vista: capaSol(0), g0: gSS, de: [0, 0, 1, 1] }];
    if (cerca) {      // el mapa fino: los mismos ejes, solo lo que rodea a la cámara
      const e = [so.X, so.Y].map((q) => plano.camara.pos.map((p) => v.punto(q, p))).map((l) => (Math.min(...l) + Math.max(...l)) / 2), [cx, cy] = e.map((x) => [x - cerca, x + cerca]), VP = plana(so.X, so.Y, so.L, cx, cy, so.z), uC = bufer(dM, B.UNIFORM); suyo.push(uC); G.queue.writeBuffer(uC, 16 * 4 * 3, VP);
      dM.set(VP, 156); dM[159] = 0.5 / cerca; dM[163] = so.z[1] - so.z[0]; dM[171] = 1;      // la fila de abajo de la matriz no se usa: ahí van cuánto mapa es un metro, el fondo en metros y si hay
      sombras.push({ vista: capaSol(1), g0: g0(vNada, vNadaS, tNada, largo, uC), de: [(cx[0] - so.x[0]) / (so.x[1] - so.x[0]), (cy[0] - so.y[0]) / (so.y[1] - so.y[0]), (2 * cerca) / (so.x[1] - so.x[0]), (2 * cerca) / (so.y[1] - so.y[0])] });
    }
    const solC = dM.slice(156, 172), uZ = bufer(dM, B.UNIFORM), gFija = g0(vNada, vNadaS, tNada, largo, uZ); suyo.push(uZ); sombras[0].g0 = gFija;      // las sombras fijas se pintan al preparar, a veces con otra zona en pantalla: leen sus propios datos, que los de uM son de la que se ve
    { const e = G.createCommandEncoder(); for (const x of sombras) e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: x.vista, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } }).end(); G.queue.submit([e.finish()]); }
    const k = { G, L0, Lbase, Lpin, plano, datos: D, rit, enT, url, baja, foto, avisa, ajustes: A, tSol, ladoSol: lado, sombras, gSS: gFija, gViva: gSS, solVP, comun, ruido: tRui, HDR, MOV, PRO, SOM, PRE, PREV, aprieta: mio(aprieta), pon: (n, r) => { mas[n] = r; }, da: (n) => mas[n], tRui, sRep, sFij, bufer: mio(bufer), tex: mio(tex), pila: mio(pila), comparte: mio(comparte), deTodas: { bufer, tex, pila, aprieta, comparte }, niveles, forma, grupo, modulo, pinta, calcula, una, capa };
    const mCon = modulo(comun + CONTACTO, 'contacto'), mRep = modulo(comun + REPOSA, 'contacto en reposo');
    const [pCon, pRep, piezas, cIny, cInt] = await Promise.all([G.createRenderPipelineAsync({ layout: capa(L0, Lpin), vertex: { module: mCon }, fragment: { module: mCon, targets: [{ format: 'rgba8unorm' }] } }), G.createRenderPipelineAsync({ layout: capa(L0, Lpin), vertex: { module: mRep }, fragment: { module: mRep, constants: { VECINOS: A.reposo ? 2 : 0 }, targets: [{ format: HDR, blend: { color: { srcFactor: 'one', dstFactor: 'src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } }] } }), z.monta(k), ...['inyecta', 'integra'].map((e) => calcula(D.densidad + BRUMA, capa(L0, Lbru), e, 'bruma'))]);
    await tope(G.queue.onSubmittedWorkDone(), 60, 'La gráfica tarda demasiado en preparar la escena', senal); fase('sombreadores y piezas');
    return { z, D, plano, so, nf, ritmo, rit, enT, solVP, solC, vSol, g0, gSS, piezas: piezas.filter(Boolean), cIny, cInt, pCon, pRep, sol: v.norma(so.L), 
      // soltarlo todo de golpe se nota como un tirón: con otra zona en pantalla, unas pocas cosas por fotograma
      async poco() { for (const x of this.piezas) x.fuera?.(); const L = [...suyo, mSol, bDat]; while (L.length) { for (const x of L.splice(-4)) x.destroy(); await new Promise((r) => setTimeout(r, 16)); } },
      fuera() { for (const x of this.piezas) x.fuera?.(); for (const x of suyo) x.destroy(); mSol.destroy(); bDat.destroy(); } };
  }
  let cargando = 0, frenada = false;      // preparar una zona ocupa la gráfica: lo que se mide entonces no dice si la escena cabe
  const listas = new Map(), hechas = new Map(), prepara = (z) => { if (!listas.has(z)) { const p = abre(z), acaba = () => { cargando--; frenada = true; }; cargando++; p.then(acaba, acaba); p.catch(() => listas.delete(z)); listas.set(z, p); p.then((x) => { if (listas.get(z) === p) hechas.set(z, x); }, () => {}); } return listas.get(z); };
  let Z = await tope(prepara(zona), 600, SIN, senal); est.linea(Z.plano.estilos);
  const [pMem, pBaj, pSub, pRev, pRap, pVec, pMid] = await acabado; await est.lista;

  // ---------- tamaños ----------
  const PUNTOS = [1e6, 2.4e6];      // puntos internos: los menos y los más que se pintan
  let W = 0, H = 0, w = 0, h = 0, S = null, cuota = 1, esc = escala, puntos = PUNTOS[1], repaso = 0, espera = 120, quieto = 0;
  const ata = () => { if (!Z) return; S.gE = Z.g0(S.br[2], Z.vSol, tDra); S.gB = Z.g0(S.br[2], Z.vSol, tDra, corto); S.gC = Z.g0(vNada, Z.vSol, tDra); };
  function tam(cw, ch, dpr = 1) {
    const a = Math.max(64, Math.round(cw * dpr)), b = Math.max(64, Math.round(ch * dpr)); if (a === W && b === H && S) return; const mismo = S && S.W === a && S.H === b;      // si solo cambia la resolución interna se guarda la memoria del suavizado: no hay salto
    W = a; H = b; const k = esc || Math.min(1, Math.max(0.36, Math.sqrt((puntos * cuota) / (W * H)))); w = Math.max(32, Math.round(W * k)); h = Math.max(32, Math.round(H * k)); /* sin escala fija, unos 2,4 M de puntos; menos si la gráfica no llega */ if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }      // volver a ponerle la misma medida también lo tira y lo rehace
    const V = mismo ? S : null; if (S) for (const t of S.todo) if (!V || !V.dura.includes(t)) t.destroy();
    const todo = [], T = (...a2) => { const t = tex(...a2); todo.push(t); return t; };
    nie[1] = Math.max(8, Math.round((nie[0] * H) / W));
    const col = T(w, h, HDR, RT | X.COPY_SRC | X.COPY_DST), copia = T(w, h, HDR, X.TEXTURE_BINDING | X.COPY_DST), tin = T(w, h, HDR, RT), pin = T(w, h, HDR, RT), mov = T(w, h, MOV, RT | X.COPY_SRC), con = T(w, h, 'rgba8unorm', RT), med1 = T(1, 1, HDR, RT), pro = T(w, h, PRO, RT), his = V ? V.his : [T(W, H, HDR, RT), T(W, H, HDR, RT)], mem = V ? V.mem : [T(W, H, CUENTA, RT), T(W, H, CUENTA, RT)], rap = [0, 1].map(() => T(Math.ceil(w / BALDOSA), Math.ceil(h / BALDOSA), HDR, RT)), br = V ? V.br : [0, 1, 2].map(() => T(nie[0], nie[1], HDR, uvw, { capas: nie[2], dim: '3d' }));
    const bri = V ? V.bri : []; for (let i = 0, a2 = W >> 1, b2 = H >> 1; !V && i < 6; i++, a2 >>= 1, b2 >>= 1) bri.push(T(Math.max(1, a2), Math.max(1, b2), HDR, RT));
    const uP = G.createBuffer({ size: 80, usage: B.UNIFORM | B.COPY_DST }), uR = G.createBuffer({ size: 96, usage: B.UNIFORM | B.COPY_DST }); todo.push(uP, uR);
    const dura = [...his, ...mem, ...br, ...bri]; if (V) todo.push(...dura);
    const PG = (p, r) => grupo(p.getBindGroupLayout(0), r);
    S = { todo, dura, W, H, col, copia, mov, con, med1, pro, his, mem, rap, br, bri, uP, uR, turno: V ? V.turno : 0, hay: !!V && V.hay,
      gPin: grupo(Lpin, [copia, pro]), gCon: grupo(Lpin, [con, pro]), gIny: [0, 1].map((i) => grupo(Lbru, [br[i], br[1 - i]])), gInt: [0, 1].map((i) => grupo(Lbru, [br[2], br[i]])),
      tin, pin, gMem: [col, tin, pin].map((de) => [0, 1].map((i) => PG(pMem, [uP, de, mov, his[1 - i], sFij, pro, mem[1 - i]]))), gBaj: [0, 1].map((i) => bri.map((_, k) => PG(pBaj, [k ? bri[k - 1] : his[i], sFij]))), gSub: bri.slice(1).map((b2) => PG(pSub, [b2, sFij])), gRev: [0, 1].map((i) => PG(pRev, [uR, his[i], mov, bri[0], sFij, pro, rap[1]])), gRap: PG(pRap, [mov]), gMid: PG(pMid, [bri[bri.length - 1]]), gVec: PG(pVec, [mov, rap[0], med1]) };
    S.est = { col, tin, mov, pro, his, bri: bri[0], uR, s: sFij, rap: rap[1] }; est.ata(S.est); ata();
  }

  // ---------- un fotograma ----------
  const PASES = ['previo', 'sombra', 'bruma', 'escena', 'contacto', 'puntos', 'nubes', 'agua', 'estilo', 'suavizado', 'brillo', 'revelado'], nq = PASES.length * 2;
  const med = mide ? { q: G.createQuerySet({ type: 'timestamp', count: nq }), r: G.createBuffer({ size: nq * 8, usage: B.QUERY_RESOLVE | B.COPY_SRC }), l: G.createBuffer({ size: nq * 8, usage: B.COPY_DST | B.MAP_READ }), libre: true, ms: 0, de: PASES.map(() => 0) } : null;
  let usados = new Set();
  const reloj = (si, nombre, trozo = 3) => { const k = PASES.indexOf(nombre); if (!si || k < 0) return {}; usados.add(k); return { timestampWrites: { querySet: med.q, ...(trozo & 1 ? { beginningOfPassWriteIndex: k * 2 } : {}), ...(trozo & 2 ? { endOfPassWriteIndex: k * 2 + 1 } : {}) } }; };
  let cpu = 0, vuelo = { n: 0 }, n = 0, ant = null, toma, tAnt = -9, tri = 0;
  function cuadro(t, dt, cam) {
    if (!vivo || !S || !Z || vuelo.n > 1) return false;
    // por encima de 15 ms no cabe en 60 por segundo: baja la resolución interna de una vez. Cuando sobra tiempo la sube poco a poco,
    // solo si con los puntos de más seguiría por debajo de 13,5 ms; y si una subida acaba en bajada, tarda el doble en volver a probar: así no baila
    if (cargando || frenada) { repaso = n; if (med && !cargando) med.ms = 0; frenada = false; }
    if (!esc && med?.ms && n - repaso > 60) {
      const antes = puntos, cabe = PUNTOS[1]; let nuevo = puntos;
      if (med.ms > 15) { nuevo = Math.max(PUNTOS[0], puntos * Math.max(0.6, 13 / med.ms)); if (n - quieto < 600) espera = Math.min(3840, espera * 2); }
      else if (n - repaso > espera && puntos < cabe && W * H > puntos && med.ms * 1.12 < 13.5) { nuevo = Math.min(cabe, puntos * Math.min(1.5, Math.max(1.12, 12.5 / med.ms))); quieto = n; }
      if (nuevo !== antes) { puntos = nuevo; repaso = n; med.ms *= puntos / antes; const a = W, b = H; W = 0; tam(a, b); }
    }
    const c0 = performance.now(), { plano, piezas, enT, rit, so, D } = Z;
    const corte = !ant || Math.abs(t - tAnt) > 0.25 || cam.corte || cam.toma !== toma; toma = cam.toma; if (corte) S.hay = false;
    const nj = cam.suma || w >= W ? 32 : Math.min(64, Math.ceil(8 * (W / w) ** 2)), j = [halton((n % nj) + 1, 2) - 0.5, halton((n % nj) + 1, 3) - 0.5], c = camara(cam, W / H, [(2 * j[0]) / w, (-2 * j[1]) / h]), p = corte ? c : ant, ta = enT(rit, t), tb = corte ? ta - 1 / 60 : enT(rit, tAnt);
    const i = S.turno, e = G.createCommandEncoder(), lapso = med && med.libre; if (lapso) usados = new Set(); tri = 0;
    const F = { t, dt, ta, tAnt: corte ? t : tAnt, cam: c, corte, n, w, h, W, H, prof: S.pro, fondo: S.copia, color: S.col, mov: S.mov, g0: S.gE, gBase: S.gB, mide: (k, trozo) => reloj(lapso, k, trozo), cuenta: (x) => { tri += x; },
      luz: { sol: Z.sol, esol: D.esol, lejos: D.lejos, exposicion: A.exposicion * curva(D.diafragma, t), indirecta: [1, 1, 1] }, foco: { pos: [0, 0, 0], radio: 17, fondo: 22 }, pose: [0, 0, 0, 0], boca: [0, 0, 0, 0], cria: [0, 0, 0, 0] };
    for (const x of piezas) x.prepara?.(F); F.sol = F.luz.sol; const dib = est.prepara(F, enT); F.dibujo = est.dibujo;
    const [eX, eY, eL] = F.luz.sol === Z.sol ? [so.X, so.Y, so.L] : ejes(F.luz.sol), ce = [eX, eY, eL].map((q) => v.punto(q, F.foco.pos)), R = F.foco.radio, R2 = F.foco.fondo, criaVP = plana(eX, eY, eL, [ce[0] - R, ce[0] + R], [ce[1] - R, ce[1] + R], [ce[2] - R2, ce[2] + R2]);
    const sesgo = Math.log2(Math.min(1, w / W)) - (A.nitidas ?? 0.5), an = v.menos(c.pos, p.pos);      // al pintar a menos resolución, las fotos se leen un nivel más finas: la memoria del suavizado las junta (FSR 2 y Godot hacen lo mismo)
    dM.set(c.vp, 0); dM.set(c.vpN, 16); dM.set(p.vpN, 32); dM.set(Z.solVP, 48); dM.set(Z.solC, 156); dM.set(criaVP, 64);
    dM.set([...c.pos, cam.near, ...c.f, cam.far, ...c.r, c.tx, ...c.u, c.ty, ...p.pos, 0, ...p.f, 0, ...p.r, p.tx, ...p.u, p.ty, ...F.luz.sol, n, w, h, 1 / w, 1 / h, t, ta, Math.max(ta - tb, 0), enT(Z.ritmo, t) / 48, ...F.pose, ...F.boca, ...nie, S.hay ? 0.9 : 0, j[0], j[1], sesgo, 2 ** sesgo, ...F.luz.esol, F.luz.lejos, ...F.cria], 80);
    const ca = { blanco: [1, 1, 1], auto: 0.5, sombras: 0.2, luces: 0.06, color: 1.2, grano: 0.024, ...D.camara, ...A.camara };
    G.queue.writeBuffer(uM, 0, dM); G.queue.writeBuffer(S.uP, 0, new Float32Array([w, h, 1 / w, 1 / h, W, H, 1 / W, 1 / H, j[0], j[1], S.hay ? 1 : 0, S.hay ? cam.suma || 0 : cam.suma ? 1 : 0, v.punto(c.r, p.f) * c.tx, v.punto(c.u, p.f) * c.ty, v.punto(c.f, p.f), v.punto(an, p.f), cam.near, cam.far, 0, 0])); G.queue.writeBuffer(S.uR, 0, new Float32Array([W, H, 1 / W, 1 / H, F.luz.exposicion, t, S.hay && !cam.suma ? A.obturador ?? 0.5 : 0, 0.055, ...(cam.velo || [0, 0, 0, 0]), cam.suma ? 0.3 : 0.6, cam.near, cam.far, ca.grano, ...ca.blanco, ca.auto, ca.sombras, ca.luces, ca.color, 0]));
    for (const x of piezas) x.antes?.(e, F);
    { const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: tDra.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' }, ...reloj(lapso, 'sombra') }); for (const x of piezas) { q.setBindGroup(0, Z.gSS); x.sombra?.(q, F); } q.end(); }
    { const q = e.beginComputePass(reloj(lapso, 'bruma')); q.setBindGroup(0, S.gC); q.setPipeline(Z.cIny); q.setBindGroup(1, S.gIny[i]); q.dispatchWorkgroups(...nie.map((x) => Math.ceil(x / 4))); q.setPipeline(Z.cInt); q.setBindGroup(1, S.gInt[i]); q.dispatchWorkgroups(Math.ceil(nie[0] / 8), Math.ceil(nie[1] / 8)); q.end(); }
    const mira = (loadOp) => [S.col, S.mov].map((x) => ({ view: x.createView(), loadOp, storeOp: 'store' }));
    { const q = e.beginRenderPass({ colorAttachments: mira('clear'), depthStencilAttachment: { view: S.pro.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' }, ...reloj(lapso, 'escena') }); for (const x of piezas) { q.setBindGroup(0, S.gE); x.opaco?.(q, F); } q.end(); }
    if (A.contacto && !est.dibujo) { [[S.con, Z.pCon, S.gPin, 'clear', 1], [S.col, Z.pRep, S.gCon, 'load', 2]].forEach(([d, p2, gr, loadOp, cual]) => { const q = e.beginRenderPass({ colorAttachments: [{ view: d.createView(), clearValue: [1, 1, 0, 1], loadOp, storeOp: 'store' }], ...reloj(lapso, 'contacto', cual) }); q.setPipeline(p2); q.setBindGroup(0, S.gE); q.setBindGroup(1, gr); q.draw(3); q.end(); }); }
    e.copyTextureToTexture({ texture: S.col }, { texture: S.copia }, [w, h]);
    for (const x of piezas) x.medio?.(e, F);
    { const q = e.beginRenderPass({ colorAttachments: mira('load'), ...reloj(lapso, 'agua') }); for (const x of piezas) { q.setBindGroup(0, S.gE); q.setBindGroup(1, S.gPin); x.agua?.(q, F); } q.end(); }
    for (const x of piezas) x.acaba?.(e, F);
    const pasa = (view, p2, gr, carga = 'clear', mas = {}) => { const q = e.beginRenderPass({ colorAttachments: [{ view, loadOp: carga, storeOp: 'store' }], ...mas }); q.setPipeline(p2); q.setBindGroup(0, gr); q.draw(3); q.end(); };
    if (dib) { est.entinta(e, S.tin, S.gE, reloj(lapso, 'estilo', est.pincel ? 1 : 3)); if (est.pincel) est.pinta(e, S.pin, S.gE, reloj(lapso, 'estilo', 2)); }
    { const q = e.beginRenderPass({ colorAttachments: [S.his[i], S.mem[i]].map((x) => ({ view: x.createView(), loadOp: 'clear', storeOp: 'store' })), ...reloj(lapso, 'suavizado') }); q.setPipeline(pMem); q.setBindGroup(0, S.gMem[dib ? (est.pincel ? 2 : 1) : 0][i]); q.draw(3); q.end(); }
    pasa(S.rap[0].createView(), pRap, S.gRap);
    S.bri.forEach((b, k) => pasa(b.createView(), pBaj, S.gBaj[i][k], 'clear', k ? {} : reloj(lapso, 'brillo', 1))); pasa(S.med1.createView(), pMid, S.gMid); pasa(S.rap[1].createView(), pVec, S.gVec); for (let k = S.bri.length - 2; k >= 0; k--) pasa(S.bri[k].createView(), pSub, S.gSub[k], 'load', k ? {} : reloj(lapso, 'brillo', 2));
    if (dib) est.revela(e, ctx.getCurrentTexture(), S.gE, i, reloj(lapso, 'revelado')); else pasa(ctx.getCurrentTexture().createView(), pRev, S.gRev[i], 'clear', reloj(lapso, 'revelado'));
    if (lapso) { e.resolveQuerySet(med.q, 0, nq, med.r, 0); e.copyBufferToBuffer(med.r, 0, med.l, 0, nq * 8); med.libre = false; }
    G.queue.submit([e.finish()]); const mio = vuelo, llega = () => { mio.n--; }; mio.n++; G.queue.onSubmittedWorkDone().then(llega, llega);
    if (lapso) { const U = usados; med.l.mapAsync(1).then(() => { const b = new BigInt64Array(med.l.getMappedRange()), x = PASES.map((_, k) => (U.has(k) ? Math.max(0, Number(b[k * 2 + 1] - b[k * 2]) / 1e6) : 0)), ms = Math.max(0, Number(b[nq - 1] - b[Math.min(...U) * 2]) / 1e6), z = med.ms ? 0.9 : 0; med.l.unmap(); med.ms = med.ms * z + ms * (1 - z); med.de = med.de.map((a, k) => a * z + x[k] * (1 - z)); med.libre = true; }, () => {}); }
    S.hay = true; S.turno = 1 - i; ant = c; tAnt = t; n++; cpu += (performance.now() - c0 - cpu) * (n < 3 ? 1 : 0.1);
    return true;
  }
  // la media de muchas muestras: cada una con su temblor, su ruido y su instante. La bruma y el agua necesitan unas cuantas antes para coger memoria
  async function retrato(t, { muestras = 64, alCada, abierto = 1 / 48 } = {}) {
    const antes = esc, a = W, b = H; esc = 1; W = 0; tam(a, b); const cam = api.cam;
    for (let i = -6; i < muestras; i++) { const x = Math.max(0, t + (Math.max(0, i) / muestras - 0.5) * abierto); cuadro(x, 1 / 60, { ...cam(x), corte: i === -6, suma: i < 0 ? 0 : 1 / (i + 1) }); alCada?.(Math.max(0, i + 1), muestras); await G.queue.onSubmittedWorkDone(); vuelo.n = 0; if (!vivo) return; }
    esc = antes;
  }
  const entra = (z) => { const x = hechas.get(z); if (!x) throw new Error('Esa zona aún no está lista'); if (x === Z) return; Z = x; est.linea(Z.plano.estilos); ant = null; espera = 120; if (S) ata();      // lo que no cabía en la anterior puede caber en esta
    if (!esc && med && z.puntos && z.puntos !== puntos) { puntos = z.puntos; repaso = n; med.ms = 0; if (W) { const a = W, b = H; W = 0; tam(a, b); } } };      // puntos: los que ya se sabe que le caben. Ajustarlo al entrar evita el tirón de hacerlo con la escena en marcha
  // Dos escenas a la vez: cada puesto tiene su lienzo, su zona, sus tamaños y su memoria del suavizado. Todo lo de api va siempre con el puesto en que se está
  const puestos = []; let puesto = 0;
  function en(i, lienzo) {
    if (i === puesto) return; puestos[puesto] = { canvas, ctx, Z, S, W, H, w, h, cuota, ant, toma, tAnt, vuelo }; const antes = Z;
    const p = (puestos[i] ??= { canvas: lienzo, ctx: pantalla(lienzo), Z: null, S: null, W: 0, H: 0, w: 0, h: 0, cuota: 1, ant: null, toma: undefined, tAnt: -9, vuelo: { n: 0 } });
    ({ canvas, ctx, Z, S, W, H, w, h, cuota, ant, toma, tAnt, vuelo } = p); puesto = i; puestos[i] = null; if (S) est.ata(S.est); if (Z && Z !== antes) est.linea(Z.plano.estilos);
  }
  const api = {
    /** en(1, otroLienzo): lo siguiente (tam, entra, cuadro, zona, cam) va al segundo puesto; en(0) vuelve. reparte(k): qué parte de los puntos de un lienzo entero le toca a este */
    en, get puesto() { return puesto; }, reparte: (k) => { if (k === cuota) return; cuota = k; frenada = true; if (W) { const a = W, b = H; W = 0; tam(a, b); } },
    retrato, get plano() { return Z?.plano; }, get zona() { return Z?.z; }, get pintados() { return n; }, pieza: (nombre) => Z.piezas.find((x) => x.nombre === nombre), tam, cuadro, estilo: est.pon, frente: est.mueve, linea: est.linea, prepara: async (z) => { await prepara(z); },
    lista: (z) => hechas.has(z), entra, cambia: async (z) => { await prepara(z); entra(z); },
    suelta: async (z) => { const p = listas.get(z); if (!p) return; const x = await p; if (x === Z) throw new Error('Esa zona se está viendo'); for (const q of puestos) if (q?.Z === x) q.Z = q.ant = null; if (listas.get(z) !== p) return; listas.delete(z); hechas.delete(z); await G.queue.onSubmittedWorkDone(); await x.poco(); },
    cam: (t) => { if (typeof Z.D.camara === 'function') return Z.D.camara(t, W && H ? W / H : 16 / 9); const c = Z.plano.camara; return { pos: Z.enT(c.pos, t), target: Z.enT(c.target, t), fov: Z.enT(c.fov, t), near: c.near ?? 0.3, far: c.far ?? 3000 }; },
    datos: () => `${w}×${h} ampliado a ${W}×${H} · ${(tri / 1e6).toFixed(2)} M de triángulos${med?.ms ? ` · GPU ${med.ms.toFixed(1)} ms` : ''} · procesador ${cpu.toFixed(1)} ms`,
    detalle: () => ({ cpu, gpu: med ? Object.fromEntries(PASES.map((k, q) => [k, med.de[q]]).filter((x) => x[1])) : null, carga: fases }),
    escala: (x) => { esc = x; const a = W, b = H; W = 0; tam(a, b); }, espera: () => G.queue.onSubmittedWorkDone(),
    fuera: () => { vivo = false; for (const p of listas.values()) p.then((x) => { for (const y of x.piezas) y.fuera?.(); }, () => {}); senal?.removeEventListener('abort', apaga); G.destroy(); },
  };
  return api;
  } catch (e) { apaga(); throw e; }
}
