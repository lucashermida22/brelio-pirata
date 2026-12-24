// La arena de la reunión: anfiteatro en ruinas al atardecer, con ocho círculos de oro en el suelo. Es una zona del motor (motor/webgpu/index.js).
//   const z = zonaArena({ camara, dur, luces, golpes, mas });      m.prepara(z)
//     camara   (t, ancho entre alto) → { pos, target, fov, near, far }
//     dur      segundos del plano
//     luces    (t) → ocho números de 0 a 1: cuánto luce cada círculo. Sin esto, siete encendidos y el de Jordi latiendo
//     golpes   [{ x, z, t, fuerza }]: polvo que se levanta en ese sitio y ese segundo. 1, alguien que aterriza; 4, el puesto. Hasta 16
//     soplos   [{ pos: [x, y, z], t, fuerza, rumbo }]: resoplido, hacia cos(rumbo), sin(rumbo)
//     anillo   (t) → { x, z, radio, alto, arde, prende } o null: el anillo de fuego.  humo: [{ x, z, radio, t, fuerza }] al apagarse
//     crater   { x, z, t, radio } o hasta tres: lo que rompe un golpe gordo. En la partida, losas reventadas y cascotes que saltan
//     pisadas  (t) → [[x, z, radio, cuánto], …], hasta doce: arena hundida y a oscuras bajo lo que pesa
//     foco     (t) → { pos, radio }: qué trozo del ruedo abarca la sombra de lo que se mueve
//     cunas    (t) → ocho números: cuánto brilla cada cuña de la partida. Sin esto, lo que luzcan sus dos marcas.  publicoBota  (t) → cuánto salta el público.  puesto  de dónde se lee el de Jordi
//     estilo   'foto' o 'partida': pintada a mano, como un videojuego. Entonces, a creaPersona y creaDragon, su AMBIENTE con PARTIDA (partida.wgsl.js) detrás
//     mas      async (k) → piezas que viven en ella. Su luz: AMBIENTE para creaDragon y AMBIENTE_PERSONA, con sol: 1, para creaPersona
// Sitios de cada uno, en sitios.js. Todo sale del segundo t.
import { v } from '../../../motor/webgpu/mates.js';
import { descanso } from '../../../motor/webgpu/descanso.js';
import { PINTADO } from '../../../motor/webgpu/pintado.wgsl.js';
import { SOL, SOL_PARTIDA, BRASEROS, CIRCULOS, PUESTOS, KEBAB, VACIO, FOCO } from './sitios.js';
import { leePuesto, creaPuesto } from './puesto.js';
import { recinto, plaza, publico, dibujos } from './planta.js';
import { anfiteatro, ruedo } from './modelo.js';
import { CIELO, FONDO, AMBIENTE, PIEDRA, SUELO, CORTINA, BOCANADA, FUEGO } from './arena.wgsl.js';
import { PIEDRA_P, SUELO_P, TINTA, LLAMAS, FUEGO_P, BOCANADA_P, CASCOTES, PUBLICO, FONDO_P } from './partida.wgsl.js';
import { ficheros } from './ficheros.js';

const ESOL = [14.5, 8.0, 3.6], BOCANADAS = 90;
// el revelado; el motor lo lee de la propia función de cámara
const CAMARA = { auto: 0.15, sombras: 0.10, luces: 0.10, color: 1.08, grano: 0.018 };
const PINTADA = { auto: 0, sombras: 0, luces: 0, color: 1, grano: 0 };      // aquí el color ya viene decidido
const late = (t) => CIRCULOS.map((_, i) => (i === VACIO ? 0.75 + 0.45 * Math.sin(t * 3.1) : 0.55));

export function zonaArena({ id = 'arena', camara, dur = 9, luces = late, golpes = [], soplos = [], humo = [], anillo, crater, foco = () => FOCO, pisadas = () => [], cunas, publicoBota = () => 1, puesto = '/media/convocados/jordi/puesto.glb', mas, estilo = 'foto', exposicion = 0.72 } = {}) {
  const pintada = estilo === 'partida', L = v.norma(pintada ? SOL_PARTIDA : SOL), X = v.norma([L[2], 0, -L[0]]), Y = v.cruz(L, X); if (pintada) exposicion = 1;
  const n = Math.ceil(dur * 30) + 2, plano = { fps: 30, camara: { pos: Array(n).fill([0, 2, 6]), target: Array(n).fill([0, 2, 0]), fov: Array(n).fill(40), near: 0.1, far: 1200 } };
  const lados = [X, Y, L].map((e) => { const [ax, az, ay] = pintada ? [32, 32, 14] : [68, 60, 30], q = [-ax, ax].flatMap((x) => [-az, az].flatMap((z) => [-0.8, ay].map((y) => v.punto(e, [x, y, z])))); return [Math.min(...q), Math.max(...q)]; });
  return {
    id, base: '.', ficheros,
    async carga({ url, foto }) {
      const f = (x) => foto(url(x)), [bc, bn, gc, gn, ac, an, ci] = await Promise.all(['bloques-c', 'bloques-n', 'gastada-c', 'gastada-n', 'arena-c', 'arena-n', 'cielo'].map((x) => f(`${x}.webp`)));
      return { fotos: { bc, bn, gc, gn, ac, an, ci }, kebab: pintada ? await leePuesto(puesto) : null, plano, camara: camara && Object.assign((t, a) => camara(t, a), pintada ? PINTADA : CAMARA), solar: { X, Y, L, x: lados[0], y: lados[1], z: lados[2] }, cerca: 30, esol: ESOL, lejos: 420, comun: '', diafragma: [[0, exposicion], [1, exposicion]],
        densidad: 'fn densidad(p: vec3f) -> f32 { let n = textureSampleLevel(tRui, sRep, p / vec3f(46., 21., 46.) + vec3f(-M.t.x * .012, 0., M.t.x * .008), 0.).b; return (.0004 + .0030 * exp(-max(p.y, 0.) / 5.)) * (.25 + 1.5 * smoothstep(.3, .75, n)); }\n' };
    },
    async monta(k) {
      const { G, HDR, datos: { fotos: F, kebab }, forma, grupo, capa, bufer, pinta, L0, Lbase, Lpin } = k, U = GPUTextureUsage, B = GPUBufferUsage;
      // cielo
      const cw = F.ci.width, crudo = k.tex(cw, cw / 2, 'rgba8unorm', U.TEXTURE_BINDING | U.COPY_DST | U.RENDER_ATTACHMENT), tCielo = k.tex(cw, cw / 2, HDR, U.TEXTURE_BINDING | U.STORAGE_BINDING | U.RENDER_ATTACHMENT, { niveles: 9 });
      G.queue.copyExternalImageToTexture({ source: F.ci }, { texture: crudo }, [cw, cw / 2]); F.ci.close(); k.una(CIELO(L), [crudo, tCielo.createView({ mipLevelCount: 1 })], cw / 8, cw / 16); k.niveles(tCielo, HDR, 9); k.pon('cielo', tCielo);
      // piedra y arena
      const pausa = descanso(); await pausa.foto(); const casa = pintada ? recinto(!!kebab) : anfiteatro(); await pausa(); const piso = pintada ? plaza() : ruedo(), gente = pintada ? publico() : null, sitio = pintada ? PUESTOS : CIRCULOS, Lpi = forma('a a', 2), Lsu = forma('t t b', 2), Lci = forma('b', 3), dCi = new Float32Array(100), bCi = bufer(dCi, B.UNIFORM), dGo = new Float32Array(128), dFu = new Float32Array(8), bFu = bufer(dFu, B.UNIFORM);
      const nubes = [...golpes.map((g) => [g.x, 0, g.z, g.t, g.fuerza ?? 1, 0, 0, 0]), ...soplos.map((g) => [...g.pos, g.t, g.fuerza ?? 1, 1, g.rumbo ?? 0, 0]), ...humo.flatMap((g) => [0, 1, 2].map((i) => [g.x, 0, g.z, g.t + i * 0.12, g.fuerza ?? 1, 2, g.radio, 0]))].slice(0, 16); nubes.forEach((g, i) => dGo.set(g, i * 8));
      sitio.forEach((c, i) => dCi.set([c.pos[0], c.pos[2], 0, i === VACIO ? 1 : 0], i * 4)); const hoyos = [crater || []].flat().slice(0, 3), dCr = new Float32Array(12); hoyos.forEach((h, i) => { dCi.set([h.x, h.z, 0, h.radio ?? 2.4], i ? 80 + i * 4 : 32); dCr.set([h.x, h.z, h.t, h.radio ?? 2.4], i * 4); }); const dPu = new Float32Array(4), bPu = bufer(dPu, B.UNIFORM), Lcr = forma('b', 3), gPu = grupo(Lcr, [bPu]), bGe = gente && bufer(gente, B.VERTEX), gCr = grupo(Lcr, [bufer(dCr, B.UNIFORM)]);
      const pilas = []; for (const [f, t] of [[[F.bc, F.gc], 'rgba8unorm-srgb'], [[F.bn, F.gn], 'rgba8unorm']]) { await pausa.foto(); pilas.push(k.pila(f, t)); } await pausa.foto(); const pinto = pintada ? await createImageBitmap(dibujos(), { premultiplyAlpha: 'none' }) : F.ac; await pausa.foto();
      const gPi = grupo(Lpi, pilas.map((t) => t.createView({ dimension: '2d-array' }))), gSu = grupo(Lsu, [k.pila([pinto], pintada ? 'rgba8unorm' : 'rgba8unorm-srgb'), k.pila([F.an], 'rgba8unorm'), bCi]), gCi = grupo(Lci, [bCi]), gGo = grupo(Lci, [bufer(dGo, B.UNIFORM)]), gFu = grupo(Lci, [bFu]);
      const vb = bufer(casa.vb, B.VERTEX), ib = bufer(casa.ib, B.INDEX), sv = bufer(piso.vb, B.VERTEX), si = bufer(piso.ib, B.INDEX), ni = casa.ib.length, buffers = [{ arrayStride: 36, attributes: [['float32x3', 0], ['snorm8x4', 12], ['float32x2', 16], ['unorm8x4', 24], ['uint16x4', 28]].map(([format, offset], shaderLocation) => ({ format, offset, shaderLocation })) }];
      const [pFon, pPi, pSo, pSu, pCo, pPo, pFu, pTi, pLl, pPu, pCa, pCs, otras, elPuesto] = await Promise.all([
        pinta(pintada ? FONDO_P : FONDO, capa(L0), { n: 'cielo', pro: 'mira' }), pinta(pintada ? PIEDRA_P : AMBIENTE + PIEDRA, capa(L0, Lpi), { n: 'anfiteatro', pro: 'si', buffers }), pinta(AMBIENTE + PIEDRA, capa(L0, Lpi), { n: 'anfiteatro sombra', vs: 'vsSol', sin: 1, pro: 'si', buffers }),
        pinta(pintada ? SUELO_P : AMBIENTE + SUELO, capa(L0, Lsu), { n: 'arena', pro: 'si', buffers: [{ arrayStride: 12, attributes: [{ format: 'float32x3', offset: 0, shaderLocation: 0 }] }] }),
        pinta(PINTADO + CORTINA, capa(L0, Lpin, Lci), { n: 'cortina', mezcla: 1 }), nubes.length ? pinta(PINTADO + (pintada ? BOCANADA_P : BOCANADA)(BOCANADAS), capa(L0, Lpin, Lci), { n: 'bocanadas', mezcla: 1 }) : null, anillo ? pinta(PINTADO + (pintada ? FUEGO_P : FUEGO), capa(L0, Lpin, Lci), { n: 'anillo de fuego', mezcla: 1 }) : null,
        pintada ? pinta(PINTADO + TINTA, capa(L0, Lpin), { n: 'tinta', mezcla: 1 }) : null, pintada ? pinta(PINTADO + LLAMAS, capa(L0, Lpin), { n: 'llamas', mezcla: 1 }) : null, pintada ? pinta(PUBLICO, capa(L0, Lcr), { n: 'público', pro: 'si', buffers: [{ arrayStride: 16, stepMode: 'instance', attributes: [{ format: 'float32x4', offset: 0, shaderLocation: 0 }] }] }) : null, pintada && hoyos.length ? pinta(CASCOTES, capa(L0, Lcr), { n: 'cascotes', pro: 'si' }) : null, pintada && hoyos.length ? pinta(CASCOTES, capa(L0, Lcr), { n: 'cascotes sombra', vs: 'vsSol', sin: 1, pro: 'si' }) : null, mas ? mas(k) : [], kebab ? creaPuesto(k, kebab, KEBAB) : [],
      ]);
      let fuego = null; const casaEn = (q, p) => { q.setPipeline(p); q.setBindGroup(1, gPi); q.setVertexBuffer(0, vb); q.setIndexBuffer(ib, 'uint32'); q.drawIndexed(ni); };
      { const e = G.createCommandEncoder(); for (const x of k.sombras) { const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: x.vista, depthLoadOp: 'load', depthStoreOp: 'store' } }); q.setBindGroup(0, x.g0); casaEn(q, pSo); q.end(); } G.queue.submit([e.finish()]); }
      return [...otras, ...[elPuesto].flat(), {
        nombre: 'arena', ...(pCs ? { sombra: (q) => { q.setPipeline(pCs); q.setBindGroup(1, gCr); q.draw(36, 44 * hoyos.length); } } : {}),
        prepara(f) {
          f.foco = { ...FOCO, ...foco(f.t) };
          const l = luces(f.t), enc = [0, 2, 4, 6].map((i) => Math.min(1, l[i] + l[i + 1])).concat(0, 0, 0, 0), cu = cunas ? cunas(f.t) : enc; for (let i = 0; i < 8; i++) dCi[i * 4 + 2] = l[i] * Math.min(1, cu[i >> 1] / Math.max(enc[i >> 1], 1e-3)); dCi.set(cu, 92);      // al apagarse una cuña se apagan también sus dos círculos
          if (gente) { dPu[0] = publicoBota(f.t); G.queue.writeBuffer(bPu, 0, dPu); } hoyos.forEach((h, i) => { dCi[(i ? 80 + i * 4 : 32) + 2] = Math.min(1, Math.max(0, (f.t - h.t) * 12)); }); dCi.fill(0, 36, 84); pisadas(f.t).slice(0, 12).forEach((p, i) => dCi.set(p, 36 + i * 4)); G.queue.writeBuffer(bCi, 0, dCi);
          fuego = anillo?.(f.t); if (fuego?.arde > 0) { dFu.set([fuego.x, fuego.z, fuego.radio, fuego.alto, fuego.arde, fuego.prende ?? 1, fuego.grueso ?? 0.75, 0]); G.queue.writeBuffer(bFu, 0, dFu); f.boca = [fuego.x, fuego.z, fuego.radio, fuego.arde * (fuego.prende ?? 1)]; } else fuego = null;
        },
        opaco(q, f) {
          casaEn(q, pPi); q.setPipeline(pSu); q.setBindGroup(1, gSu); q.setVertexBuffer(0, sv); q.setIndexBuffer(si, 'uint32'); q.drawIndexed(piso.ib.length); if (pPu) { q.setPipeline(pPu); q.setBindGroup(1, gPu); q.setVertexBuffer(0, bGe); q.draw(252, gente.length / 4); f.cuenta(gente.length * 21); } if (pCa) { q.setPipeline(pCa); q.setBindGroup(1, gCr); q.draw(36, 44 * hoyos.length); } q.setPipeline(pFon); q.draw(3); f.cuenta(ni / 3);
        },
        agua(q, f) { if (pTi) { q.setPipeline(pTi); q.draw(3); q.setPipeline(pLl); q.draw(6, BRASEROS.length); } q.setPipeline(pCo); q.setBindGroup(2, gCi); q.draw(288, 8); 
          const [a, b] = nubes.reduce(([x, y], g, i) => (f.t >= g[3] && f.t < g[3] + 6 ? [Math.min(x, i), Math.max(y, i + 1)] : [x, y]), [99, 0]);
          const polvo = () => { if (b > a) { q.setPipeline(pPo); q.setBindGroup(2, gGo); q.draw(6, BOCANADAS * (b - a), 0, BOCANADAS * a); } };
          if (fuego) { q.setPipeline(pFu); q.setBindGroup(2, gFu); q.draw(3); } polvo();
        },
      }];
    },
  };
}
