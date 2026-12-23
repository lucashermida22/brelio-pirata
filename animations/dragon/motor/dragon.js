// Pieza: el dragón con su piel, su pose en cada fotograma y su sombra. Vale para cualquier zona: solo pide el dragón ya leído (carga.js) y, si acaso, la luz de alrededor.
// Con mueve(f, huesos) lo lleva quien quiera, sin plano: escribe la pose en huesos y pone f.pose y f.foco.pos.
import { AMBIENTE, POSE, DRAGON } from './escena.wgsl.js';

export async function creaDragon(k, dr, { ambiente = AMBIENTE, estado, mueve } = {}) {
  const { G, plano, enT, forma, grupo, bufer, tex, pila, pinta, capa, L0 } = k, B = GPUBufferUsage, Lpose = forma('r r', 1), Lpiel = forma('t t t b', 2), nf = dr.nf;
  const vertices = bufer(new Float32Array(dr.vb), B.STORAGE), indices = bufer(dr.ib, B.INDEX), huesos = bufer(dr.H, B.STORAGE), gPose = grupo(Lpose, [vertices, huesos]);
  const liso = (c) => { const t = tex(1, 1, 'rgba8unorm', GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST); G.queue.writeTexture({ texture: t }, new Uint8Array(c), { bytesPerRow: 4 }, [1, 1]); return t; };
  const partes = dr.partes.map((p) => {
    const f = p.fotos; return { i: p.i, n: p.n, g: grupo(Lpiel, [f.color ? pila([f.color], 'rgba8unorm-srgb') : liso([255, 255, 255, 255]), f.normal ? pila([f.normal], 'rgba8unorm') : liso([128, 128, 255, 255]), f.orm ? pila([f.orm], 'rgba8unorm') : liso([255, 128, 0, 255]), bufer(new Float32Array([...p.color, p.ala ? 1 : 0, f.color ? 1 : 0, 0, 0]), B.UNIFORM)]) };
  });
  const code = ambiente + POSE + DRAGON, disposicion = capa(L0, Lpose, Lpiel), [piel, sombra] = await Promise.all([pinta(code, disposicion, { n: 'dragon', pro: 'si' }), pinta(code, disposicion, { n: 'dragon sombra', vs: 'vsSol', sin: 1, pro: 'si' })]);
  const traza = (q, p) => { q.setPipeline(p); q.setBindGroup(1, gPose); q.setIndexBuffer(indices, 'uint32'); for (const d of partes) { q.setBindGroup(2, d.g); q.drawIndexed(d.n, 1, d.i); } };
  const cuadro = (t) => Math.min(nf - 1.01, Math.max(0, t * plano.fps));
  return {
    Lpose, gPose,
    prepara(f) { if (mueve) mueve(f, huesos); else { f.foco.pos = enT(plano.dragon.pos, f.t); f.pose = [cuadro(f.t), cuadro(f.tAnt), dr.nh, nf]; } if (estado) f.cria = estado(f.t); },
    sombra: (q) => traza(q, sombra),
    opaco(q, f) { traza(q, piel); f.cuenta(dr.ib.length / 3); },
  };
}
