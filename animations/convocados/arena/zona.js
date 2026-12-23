// La arena de la reunión: anfiteatro en ruinas al atardecer, con ocho círculos de oro en el suelo. Es una zona del motor (motor/webgpu/index.js).
//   const z = zonaArena({ camara, dur, luces, golpes, mas });      m.prepara(z)
//     camara   (t, ancho entre alto) → { pos, target, fov, near, far }
//     dur      segundos del plano
//     luces    (t) → ocho números de 0 a 1: cuánto luce cada círculo. Sin esto, siete encendidos y el de Jordi latiendo
//     golpes   [{ x, z, t, fuerza }]: polvo que se levanta en ese sitio y ese segundo. 1, alguien que aterriza; 4, el puesto. Hasta 16
//     crater   { x, z, t, radio }: la arena hundida que queda tras el golpe gordo
//     foco     (t) → { pos, radio }: qué trozo del ruedo abarca la sombra de lo que se mueve
//     mas      async (k) → piezas que viven en ella. Su luz: AMBIENTE para creaDragon y AMBIENTE_PERSONA, con sol: 1, para creaPersona
// Sitios de cada uno, en sitios.js. Todo sale del segundo t.
import { v } from '../../../motor/webgpu/mates.js';
import { PINTADO } from '../../../motor/webgpu/pintado.wgsl.js';
import { SOL, CIRCULOS, VACIO, FOCO } from './sitios.js';
import { anfiteatro, ruedo } from './modelo.js';
import { CIELO, FONDO, AMBIENTE, PIEDRA, SUELO, CORTINA, POLVO } from './arena.wgsl.js';
import { ficheros } from './ficheros.js';

const L = v.norma(SOL), X = v.norma([L[2], 0, -L[0]]), Y = v.cruz(L, X), ESOL = [14.5, 8.0, 3.6], BOCANADAS = 90;
// el revelado; el motor lo lee de la propia función de cámara
const CAMARA = { auto: 0.15, sombras: 0.10, luces: 0.10, color: 1.08, grano: 0.018 };
const late = (t) => CIRCULOS.map((_, i) => (i === VACIO ? 0.75 + 0.45 * Math.sin(t * 3.1) : 0.55));

export function zonaArena({ id = 'arena', camara, dur = 9, luces = late, golpes = [], crater, foco = () => FOCO, mas, exposicion = 0.72 } = {}) {
  const n = Math.ceil(dur * 30) + 2, plano = { fps: 30, camara: { pos: Array(n).fill([0, 2, 6]), target: Array(n).fill([0, 2, 0]), fov: Array(n).fill(40), near: 0.1, far: 1200 } };
  const lados = [X, Y, L].map((e) => { const q = [-68, 68].flatMap((x) => [-60, 60].flatMap((z) => [-0.5, 30].map((y) => v.punto(e, [x, y, z])))); return [Math.min(...q), Math.max(...q)]; });
  return {
    id, base: '.', ficheros,
    async carga({ url, foto }) {
      const f = (x) => foto(url(x)), [bc, bn, gc, gn, ac, an, ci] = await Promise.all(['bloques-c', 'bloques-n', 'gastada-c', 'gastada-n', 'arena-c', 'arena-n', 'cielo'].map((x) => f(`${x}.webp`)));
      return { fotos: { bc, bn, gc, gn, ac, an, ci }, plano, camara: camara && Object.assign((t, a) => camara(t, a), CAMARA), solar: { X, Y, L, x: lados[0], y: lados[1], z: lados[2] }, cerca: 30, esol: ESOL, lejos: 420, comun: '', diafragma: [[0, exposicion], [1, exposicion]],
        densidad: 'fn densidad(p: vec3f) -> f32 { let n = textureSampleLevel(tRui, sRep, p / vec3f(46., 21., 46.) + vec3f(-M.t.x * .012, 0., M.t.x * .008), 0.).b; return (.0004 + .0030 * exp(-max(p.y, 0.) / 5.)) * (.25 + 1.5 * smoothstep(.3, .75, n)); }\n' };
    },
    async monta(k) {
      const { G, HDR, datos: { fotos: F }, forma, grupo, capa, bufer, pinta, L0, Lbase, Lpin } = k, U = GPUTextureUsage, B = GPUBufferUsage;
      // cielo
      const cw = F.ci.width, crudo = k.tex(cw, cw / 2, 'rgba8unorm', U.TEXTURE_BINDING | U.COPY_DST | U.RENDER_ATTACHMENT), tCielo = k.tex(cw, cw / 2, HDR, U.TEXTURE_BINDING | U.STORAGE_BINDING | U.RENDER_ATTACHMENT, { niveles: 9 });
      G.queue.copyExternalImageToTexture({ source: F.ci }, { texture: crudo }, [cw, cw / 2]); F.ci.close(); k.una(CIELO(L), [crudo, tCielo.createView({ mipLevelCount: 1 })], cw / 8, cw / 16); k.niveles(tCielo, HDR, 9); k.pon('cielo', tCielo);
      // piedra y arena
      const casa = anfiteatro(), piso = ruedo(), Lpi = forma('a a', 2), Lsu = forma('t t b', 2), Lci = forma('b', 3), dCi = new Float32Array(36), bCi = bufer(dCi, B.UNIFORM), dGo = new Float32Array(64); golpes.slice(0, 16).forEach((g, i) => dGo.set([g.x, g.z, g.t, g.fuerza ?? 1], i * 4));
      CIRCULOS.forEach((c, i) => dCi.set([c.pos[0], c.pos[2], 0, i === VACIO ? 1 : 0], i * 4)); if (crater) dCi.set([crater.x, crater.z, 0, crater.radio ?? 2.4], 32);
      const gPi = grupo(Lpi, [k.pila([F.bc, F.gc], 'rgba8unorm-srgb'), k.pila([F.bn, F.gn], 'rgba8unorm')].map((t) => t.createView({ dimension: '2d-array' }))), gSu = grupo(Lsu, [k.pila([F.ac], 'rgba8unorm-srgb'), k.pila([F.an], 'rgba8unorm'), bCi]), gCi = grupo(Lci, [bCi]), gGo = grupo(Lci, [bufer(dGo, B.UNIFORM)]);
      const vb = bufer(casa.vb, B.VERTEX), ib = bufer(casa.ib, B.INDEX), sv = bufer(piso.vb, B.VERTEX), si = bufer(piso.ib, B.INDEX), ni = casa.ib.length, buffers = [{ arrayStride: 28, attributes: [['float32x3', 0], ['snorm8x4', 12], ['float32x2', 16], ['unorm8x4', 24]].map(([format, offset], shaderLocation) => ({ format, offset, shaderLocation })) }];
      const [pFon, pPi, pSo, pSu, pCo, pPo, otras] = await Promise.all([
        pinta(FONDO, capa(L0), { n: 'cielo', pro: 'mira' }), pinta(AMBIENTE + PIEDRA, capa(L0, Lpi), { n: 'anfiteatro', pro: 'si', buffers }), pinta(AMBIENTE + PIEDRA, capa(L0, Lpi), { n: 'anfiteatro sombra', vs: 'vsSol', sin: 1, pro: 'si', buffers }),
        pinta(AMBIENTE + SUELO, capa(L0, Lsu), { n: 'arena', pro: 'si', buffers: [{ arrayStride: 12, attributes: [{ format: 'float32x3', offset: 0, shaderLocation: 0 }] }] }),
        pinta(PINTADO + CORTINA, capa(L0, Lpin, Lci), { n: 'cortina', mezcla: 1 }), golpes.length ? pinta(PINTADO + AMBIENTE + POLVO(BOCANADAS), capa(L0, Lpin, Lci), { n: 'polvo de los golpes', mezcla: 1 }) : null,
        mas ? mas(k) : [],
      ]);
      const casaEn = (q, p) => { q.setPipeline(p); q.setBindGroup(1, gPi); q.setVertexBuffer(0, vb); q.setIndexBuffer(ib, 'uint32'); q.drawIndexed(ni); };
      { const e = G.createCommandEncoder(); for (const x of k.sombras) { const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: x.vista, depthLoadOp: 'load', depthStoreOp: 'store' } }); q.setBindGroup(0, x.g0); casaEn(q, pSo); q.end(); } G.queue.submit([e.finish()]); }
      return [...otras, {
        nombre: 'arena',
        prepara(f) {
          f.foco = { ...FOCO, ...foco(f.t) }; const l = luces(f.t); for (let i = 0; i < 8; i++) dCi[i * 4 + 2] = l[i]; if (crater) dCi[34] = Math.min(1, Math.max(0, (f.t - crater.t) * 12)); G.queue.writeBuffer(bCi, 0, dCi);
        },
        opaco(q, f) {
          casaEn(q, pPi); q.setPipeline(pSu); q.setBindGroup(1, gSu); q.setVertexBuffer(0, sv); q.setIndexBuffer(si, 'uint32'); q.drawIndexed(piso.ib.length); q.setPipeline(pFon); q.draw(3); f.cuenta(ni / 3);
        },
        agua(q, f) { q.setPipeline(pCo); q.setBindGroup(2, gCi); q.draw(288, 8); if (pPo && golpes.some((g) => f.t >= g.t && f.t < g.t + 9)) { q.setPipeline(pPo); q.setBindGroup(2, gGo); q.draw(6, BOCANADAS * Math.min(16, golpes.length)); } },
      }];
    },
  };
}
