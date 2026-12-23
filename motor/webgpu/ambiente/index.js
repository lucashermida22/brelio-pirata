// Aire del mundo, pieza para cualquier zona: niebla con sitio, aire lejano, nubes que se atraviesan, cielo según la hora, lluvia, nieve y rayos.
// En monta(k), después de k.pon('cielo', …) si la zona trae cielo:  await crea(k, { estela, suelo })  y a la lista, detrás del agua y delante de partículas.
//   estela(t): sitio de lo que abre surco en las nubes;  suelo: altura a la que caen los rayos.  Sin cielo propio, creaFondo(k) pinta el calculado.
// El ambiente sale del segundo t:  plano.ambiente = 'tormenta'  o  [[0, 'cascada'], [6, 'cascada'], [9, 'tormenta']]  (entre dos claves se mezcla).
// A mano:  pieza.pon('tormenta', 3)  va hasta ese aire en 3 segundos;  pieza.pon(null)  vuelve al plano.
// Las recetas, en recetas.js. Lo que ven todos los sombreadores (Am y sus funciones), en AIRE de ambiente.wgsl.js.
import { v } from '../mates.js';
import { receta, mezcla } from './recetas.js';
import { PINTADO } from '../comun.wgsl.js';
import { SURCO, LUZ, NUBES, SUMA, PONE, FIRMAMENTO, CAE, RAYO, HALO, FONDO } from './ambiente.wgsl.js';
import { NUBES_FOTO, TAL_CUAL, PONE_TAL_CUAL } from './foto.wgsl.js';

// Faroles con halo en la niebla: plano.faroles = [[x, y, z, alcance, r, g, b], ...]; a mano, pieza.faroles(lista).
const LARGO_AIRE = 14 * 16;      // bytes del uniforme Am

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const suave = (k) => k * k * (3 - 2 * k), azar = (n) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

/** Receta en el segundo t. */
export function enSegundo(claves, t) {
  if (!Array.isArray(claves)) return receta(claves);
  const i = claves.findIndex((c) => c[0] > t); if (i === 0) return receta(claves[0][1]); if (i < 0) return receta(claves.at(-1)[1]);
  const [a, x] = claves[i - 1], [b, y] = claves[i]; return x === y ? receta(x) : mezcla(receta(x), receta(y), suave((t - a) / (b - a)));
}

/** Relámpago: cada tanda de unos segundos trae uno, con dos o tres parpadeos. Devuelve sitio, fuerza y azar. */
export function relampago(t, cuanto, cam) {
  if (cuanto <= 0) return [0, 0, 0, 0, 0];
  const tanda = 2.7, n = Math.floor(t / tanda), x = t - n * tanda - azar(n) * 1.6, s = azar(n + 50);
  const f = x < 0 || x > 0.75 ? 0 : (Math.exp(-x * 26) + 0.75 * Math.exp(-Math.abs(x - 0.13) * 34) + 0.4 * Math.exp(-Math.abs(x - 0.3) * 20) * (s > 0.4 ? 1 : 0));
  const lejos = 420 + 700 * azar(n + 9), g = (azar(n + 21) - 0.5) * 1.3, d = [cam.f[0] * Math.cos(g) - cam.f[2] * Math.sin(g), 0, cam.f[0] * Math.sin(g) + cam.f[2] * Math.cos(g)];
  return [cam.pos[0] + d[0] * lejos, cam.pos[2] + d[2] * lejos, f * cuanto, s, lejos];
}

/** disco: el sol, redondo a cualquier resolución, en vez del de la foto del cielo. Entonces, crea() también con disco: true */
export async function creaFondo(k, { disco = false } = {}) { const p = await k.pinta(FONDO.replace('DISCO', disco || k.ajustes.nubeFoto ? '1.' : '0.'), k.capa(k.L0), { n: 'fondo', pro: 'mira' }); return { opaco(q) { q.setPipeline(p); q.draw(3); } }; }

export async function crea(k, { estela = null, suelo = 0, disco = false } = {}) {
  const { G, L0, Lpin, plano, tex, grupo, bufer, modulo, calcula, pinta, capa, tRui, sRep, ajustes } = k, uAm = G.createBuffer({ size: LARGO_AIRE, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }); k.pon(15, uAm);
  const B = GPUBufferUsage, X = GPUTextureUsage, HDR = 'rgba16float', PASO = ajustes.nubePaso || 3, CUANTOS = ajustes.nubePasos || 64, REJA = ajustes.nubeLuz || [96, 40, 64], NE = 40, dA = new Float32Array(LARGO_AIRE / 4);
  const FOTO = ajustes.nubeFoto && { ...ajustes.nubeFoto };      // nubes para vídeo: foto.wgsl.js
  const pon = (s) => s.replaceAll('PASO', PASO.toFixed(1)).replaceAll('CUANTOS', String(CUANTOS)).replaceAll('SUELO', suelo.toFixed(1)).replaceAll('VAHO', FOTO?.vaho ?? '.0012').replaceAll('SOLF', FOTO?.sol ?? '2.1').replaceAll('CIELOF', FOTO?.cielo ?? '.55');
  const forma = (entries) => G.createBindGroupLayout({ entries: entries.map((e, binding) => ({ binding, ...e })) });
  const Lsur = forma([{ visibility: 4, storageTexture: { format: HDR } }, { visibility: 4, buffer: { type: 'read-only-storage' } }]), Lest = forma([{ visibility: 4, texture: {} }]), Lvol = forma([{ visibility: 4, storageTexture: { format: HDR, viewDimension: '3d' } }]), Lnub = forma([{ visibility: 2, texture: {} }, { visibility: 2, texture: { viewDimension: '3d' } }]), Lpon = forma([{ visibility: 2, texture: {} }, { visibility: 2, texture: { sampleType: 'unfilterable-float' } }]), Lsum = forma([{ visibility: 2, texture: {} }, { visibility: 2, texture: { sampleType: 'unfilterable-float' } }, { visibility: 2, texture: {} }]);
  const tEst = tex(256, 256, HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING), bCa = bufer(new Float32Array(NE * 4), B.STORAGE), gSur = grupo(Lsur, [tEst, bCa]), tLuz = tex(REJA[0], REJA[1], HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING, { capas: REJA[2], dim: '3d' }), gVol = grupo(Lvol, [tLuz]), gMap = grupo(Lest, [tEst]), gEst = grupo(Lnub, [tEst, tLuz]);
  const media = (code, ultima, formatos, label) => { const m = modulo(k.comun + PINTADO + pon(code), label); return G.createRenderPipelineAsync({ label, layout: capa(L0, Lpin, ultima), vertex: { module: m }, fragment: { module: m, targets: formatos.map((format) => ({ format })) } }); };
  const [pNub, pSum] = await Promise.all([media(FOTO ? NUBES_FOTO : NUBES, Lnub, [HDR, 'rg32float'], 'nubes'), media(FOTO ? TAL_CUAL : SUMA, Lsum, [HDR], 'sumar nubes')]);
  const [cSur, cLuz, pPon, pLlu, pNie, pRay] = await Promise.all([calcula(SURCO, capa(L0, Lsur), 'main', 'surco'), calcula(LUZ, capa(L0, Lvol, Lest), 'main', 'luz de las nubes'), pinta(PINTADO + pon(FOTO ? PONE_TAL_CUAL : PONE), capa(L0, Lpin, Lpon), { n: 'poner nubes', mezcla: 1 }),
    ...[0, 1].map((n) => pinta(PINTADO + CAE.replaceAll('NIEVE', String(n)), capa(L0, Lpin), { n: n ? 'nieve' : 'lluvia', mezcla: 1, tira: 1 })), pinta(PINTADO + pon(RAYO), capa(L0, Lpin), { n: 'rayo', mezcla: 1, tira: 1 })]);

  // cielo: el de la zona se queda como está, y encima va uno propio que se vuelve a pintar solo cuando cambia
  const foto = k.da('cielo'), tCie = tex(1024, 512, HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { niveles: 8 }); k.pon('cielo', tCie);
  const cCie = await G.createComputePipelineAsync({ layout: 'auto', compute: { module: modulo(FIRMAMENTO, 'cielo') } }), uCi = G.createBuffer({ size: 80, usage: B.UNIFORM | B.COPY_DST });
  const gCi = G.createBindGroup({ layout: cCie.getBindGroupLayout(0), entries: [tCie.createView({ mipLevelCount: 1 }), foto.createView(), tRui.createView(), sRep, { buffer: uCi }].map((resource, binding) => ({ binding, resource })) });
  let cieloHecho = '';
  const pintaCielo = (r, sol, ya) => {
    const d = new Float32Array([...sol, r.intensidad, ...r.cenit, r.turbio, ...r.horizonte, r.velo, ...v.norma(r.luna), r.noche, r.cielo, 0, FOTO || disco ? 0 : 80, r.cubierto]), firma = r.cielo ? d.join() : '0'; if (firma === cieloHecho || (cieloHecho && !ya)) return; cieloHecho = firma;
    G.queue.writeBuffer(uCi, 0, d); const e = G.createCommandEncoder(), q = e.beginComputePass(); q.setPipeline(cCie); q.setBindGroup(0, gCi); q.dispatchWorkgroups(128, 64); q.end(); G.queue.submit([e.finish()]); k.niveles(tCie, HDR, 8);
  };

  // a mano
  let mano = null, ultimo = receta(null); const pide = (nombre, seg = 2) => { mano = { de: ultimo, a: nombre === null ? null : receta(nombre), seg, k: 0 }; };
  let S = null; const tam = ({ w, h, fondo, prof }) => { if (S?.prof === prof) return; S?.todo.forEach((x) => x.destroy()); pasado = false; const a = Math.ceil(w / PASO), b = Math.ceil(h / PASO), u = X.RENDER_ATTACHMENT | X.TEXTURE_BINDING, n = tex(a, b, HDR, u), z = tex(a, b, 'rg32float', u), an = [tex(a, b, HDR, u), tex(a, b, HDR, u)]; S = { prof, pin: grupo(Lpin, [fondo, prof]), n, z, an, todo: [n, z, ...an], sum: [0, 1].map((i) => grupo(Lsum, [n, z, an[1 - i]])), g: an.map((x) => grupo(Lpon, [x, z])) }; };
  const Lhal = forma([{ visibility: 3, buffer: { type: 'read-only-storage' } }]); let pHal = null, gHal = null, nHal = 0;
  const faroles = async (l) => { nHal = 0; if (!l?.length) return; const b = bufer(new Float32Array(l.flatMap(([x, y, z, a, R, V, A]) => [x, y, z, a, R, V, A, 0])), B.STORAGE); gHal = grupo(Lhal, [b]); pHal ??= await pinta(PINTADO + HALO, capa(L0, Lpin, Lhal), { n: 'halos', mezcla: 1, tira: 1 }); nHal = l.length; };
  await faroles(plano.faroles);
  let r = ultimo, hay = false, nf = 0, pasado = false, turno = 0;
  // cuánto ha corrido el aire hasta t: se suma el viento de cada momento, para que las nubes no salten al cambiar de zona
  const nv = Math.ceil(plano.dur * 10) + 2, va = new Float32Array(nv * 3); for (let i = 1; i < nv; i++) { const w = enSegundo(plano.ambiente, (i - 0.5) / 10).viento; for (let a = 0; a < 3; a++) va[i * 3 + a] = va[(i - 1) * 3 + a] + w[a] / 10; }
  const corrido = (t) => { const x = Math.min(nv - 1.001, Math.max(0, t * 10)), i = Math.floor(x), f = x - i; return [0, 1, 2].map((a) => va[i * 3 + a] * (1 - f) + va[i * 3 + 3 + a] * f + extra[a]); }, extra = [0, 0, 0];

  return {
    nombre: 'ambiente', pon: pide, receta: () => r, faroles,
    /** Antes de escribir los datos del fotograma: fija sol, exposición y todo Am. */
    prepara(f) {
      r = enSegundo(plano.ambiente, f.t); const w0 = r.viento;
      if (mano) { mano.k = Math.min(1, mano.k + (mano.seg ? f.dt / mano.seg : 1)); r = mezcla(mano.de, mano.a || r, suave(mano.k)); if (mano.k >= 1 && !mano.a) mano = null; }
      if (mano) for (let a = 0; a < 3; a++) extra[a] += (r.viento[a] - w0[a]) * Math.min(f.dt, 0.1);
      const corre = corrido(f.t); ultimo = r; const L = f.luz, suyo = r.sol && v.norma(r.sol), mapa = !suyo || v.punto(suyo, L.sol) > 0.9998; if (!mapa) L.sol = suyo; L.indirecta = r.indirecta; f.cria = [Math.max(f.cria[0] * r.cascada, r.mojado), f.cria[1] * r.cascada, f.cria[2], f.cria[3]]; if (r.esol) L.esol = r.esol; L.exposicion *= r.exposicion; if (r.lejos) L.lejos = r.lejos; pintaCielo(r, L.sol, f.corte || nf % 3 === 0);      // mientras cambia, uno de cada tres
      const ra = relampago(f.t, r.rayos, f.cam), base = r.nubes ? (r.mar > 0.5 ? r.cima - 20 : r.base + 30) : 320; hay = r.nubes > 1e-4;
      // rastro del dragón: dónde ha estado los últimos segundos
      const c = new Float32Array(NE * 4), ds = 0.2; let lo = [1e9, 1e9], hi = [-1e9, -1e9]; if (estela && hay) for (let i = 0; i < NE; i++) { const e = i * ds, t = f.t - e, p = estela(Math.max(0, t)); if (t < 0) { const q = estela(0.1), o = estela(0); for (let a = 0; a < 3; a++) p[a] = o[a] + ((q[a] - o[a]) / 0.1) * t; } c.set([p[0] + r.viento[0] * e * 0.5, p[1], p[2] + r.viento[2] * e * 0.5, e], i * 4); lo = [Math.min(lo[0], p[0]), Math.min(lo[1], p[2])]; hi = [Math.max(hi[0], p[0]), Math.max(hi[1], p[2])]; }
      if (lo[0] > hi[0]) lo = hi = [0, 0]; const lado = Math.max(hi[0] - lo[0], hi[1] - lo[1]) / 2 + 45; if (estela && hay) G.queue.writeBuffer(bCa, 0, c);
      nf++; if (f.corte) pasado = false; const tie = [halton(nf % 16 + 1, 2) - 0.5, halton(nf % 16 + 1, 3) - 0.5, nf % 1024, pasado ? 1 : 0];
      dA.set([...r.indirecta.map((x) => x + 0.5 * ra[2]), r.mojado, ...r.viento, r.nevado, r.niebla, r.techo, Math.max(r.deshace, 0.1), r.jirones, r.tamJirones, r.aire, r.cascada, f.t + 40, ...r.polvo, r.sombraNubes, r.nubes, r.base, r.cima, r.relieve, r.mar > 0.5 ? 1 : 0, r.tamNubes, r.cubre, mapa ? 1 : 0, ...r.colorNubes, r.rayos, ra[0], base, ra[1], ra[2], (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lado, estela ? 1 : 0, r.lluvia, r.nieve, ra[2], ra[3], ...tie, ...corre, 0, 1, r.cielo, Math.max(0, f.t - f.tAnt), 0]);
      G.queue.writeBuffer(uAm, 0, dA);
    },
    antes(e, f) { if (!hay || !estela) return; const q = e.beginComputePass(); q.setBindGroup(0, f.g0); q.setPipeline(cSur); q.setBindGroup(1, gSur); q.dispatchWorkgroups(32, 32); q.end(); },
    medio(e, f) {
      if (!hay) { pasado = false; return; } tam(f);
      if (!FOTO) { const q = e.beginComputePass(f.mide('nubes', 1)); q.setPipeline(cLuz); q.setBindGroup(0, f.g0); q.setBindGroup(1, gVol); q.setBindGroup(2, gMap); q.dispatchWorkgroups(...REJA.map((x) => Math.ceil(x / 4))); q.end(); }
      const q = e.beginRenderPass({ colorAttachments: [S.n, S.z].map((t) => ({ view: t.createView(), loadOp: 'clear', storeOp: 'store' })), ...f.mide('nubes', 2) }); q.setPipeline(pNub); q.setBindGroup(0, f.g0); q.setBindGroup(1, S.pin); q.setBindGroup(2, gEst); q.draw(3); q.end();
      turno = 1 - turno; const s = e.beginRenderPass({ colorAttachments: [{ view: S.an[turno].createView(), loadOp: 'clear', storeOp: 'store' }] }); s.setPipeline(pSum); s.setBindGroup(0, f.g0); s.setBindGroup(1, S.pin); s.setBindGroup(2, S.sum[turno]); s.draw(3); s.end(); pasado = true;
    },
    agua(q) {
      if (nHal) { q.setPipeline(pHal); q.setBindGroup(2, gHal); q.draw(4, nHal); }
      if (r.rayos > 0 && dA[35] > 0.001) { q.setPipeline(pRay); q.draw(194, 3); }
      if (hay && S) { q.setPipeline(pPon); q.setBindGroup(2, S.g[turno]); q.draw(3); }
      if (r.lluvia > 0.001) { q.setPipeline(pLlu); q.draw(4, 14000); } if (r.nieve > 0.001) { q.setPipeline(pNie); q.draw(4, 24000); }
    },
    fuera() { S?.todo.forEach((x) => x.destroy()); S = null; tCie.destroy(); tEst.destroy(); tLuz.destroy(); uAm.destroy(); },
  };
}
