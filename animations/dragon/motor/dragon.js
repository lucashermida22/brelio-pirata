// Pieza: el dragón con su piel, su pose en cada fotograma y su sombra. Vale para cualquier zona: solo pide el dragón ya leído (carga.js) y, si acaso, la luz de alrededor.
// Con mueve(f, huesos) lo lleva quien quiera, sin plano: escribe la pose en huesos y pone f.pose y f.foco.pos.
//   ambiente   WGSL con ambiente(p, N) y reflejo(p, d, rug, momento);  luz: lo que devuelve luz.js, con la oclusión y los rebotes propios
//   detalle    WGSL con detalla(o, p, c, N, rug, oc), para primeros planos: retoca color, relieve, rugosidad y surcos en el punto o de la piel en reposo
//   relleno    pantalla de cine que solo entra a contraluz;  estallido: cuánto le alumbra el agua blanca (estado);  ojos: [r, g, b], luz que solo les da a los ojos
import { AMBIENTE, PIEL, POSE, DRAGON, remate } from './escena.wgsl.js';
import { capaDe, tablaDe } from './luz.js';
import { descanso } from '../../../motor/webgpu/descanso.js';
import { enCorte } from './carga.js';

// Sin luz cocida: nada le tapa y nada rebota en él.
const suelta = (n) => { const q = new Int8Array(n * 12); for (let i = 0; i < n; i++) q[i * 12] = 127; return { nv: n, k: 12, nt: 2, fps: 1, q, tab: Float32Array.from({ length: 192 }, (_, i) => (i % 96 < 2 ? 1 : 0)) }; };

const LISO = 'fn detalla(o: vec3f, p: vec3f, c: ptr<function, vec3f>, N: ptr<function, vec3f>, rug: ptr<function, f32>, oc: ptr<function, f32>) {}\n';

// Los dos ojos, en el dragón sin pose: centro (el otro, en espejo) y radio.
const OJO = [0.296, 1.6, 6.598], RADIO = 0.126;
const enOjo = (luz) => `fn enOjo(p: vec3f) -> vec3f { return ${luz ? `vec3f(${luz.map((n) => n.toFixed(3))}) * smoothstep(${RADIO * 1.12}, ${RADIO}, distance(vec3f(abs(p.x), p.yz), vec3f(${OJO})))` : 'vec3f(0.)'}; }\n`;

export async function creaDragon(k, dr, { ambiente = AMBIENTE, detalle = LISO, estado, mueve, luz, relleno = 0, estallido = 1.1, personaje, ojos } = {}) {
  const VF = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, { G, plano, enT, forma, grupo, bufer, tex, pila, pinta, capa, L0 } = k, B = GPUBufferUsage, Lpose = forma('r r r b', VF), Lpiel = forma('t t t b', 2), nf = dr.nf;
  const vertices = bufer(new Float32Array(dr.vb), B.STORAGE), indices = bufer(dr.ib, B.INDEX), huesos = bufer(dr.H, B.STORAGE), nv = dr.vb.byteLength / 64;
  if (luz?.dragon && luz.dragon.nv !== nv) k.avisa('La luz del dragón es de otro modelo: hay que volver a cocerla (tools/luz/cuece.py)');
  const pro = luz?.dragon?.nv === nv ? luz.dragon : suelta(nv), tabla = new Float32Array(100), bTabla = bufer(tabla, B.UNIFORM), gPose = grupo(Lpose, [vertices, huesos, bufer(pro.q, B.STORAGE), bTabla]);
  const liso = (c) => { const t = tex(1, 1, 'rgba8unorm', GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST); G.queue.writeTexture({ texture: t }, new Uint8Array(c), { bytesPerRow: 4 }, [1, 1]); return t; };
  const pausa = descanso(), partes = [];
  for (const p of dr.partes) {
    const f = p.fotos; if (f.color || f.normal || f.orm) await pausa.foto(); partes.push({ i: p.i, n: p.n, g: grupo(Lpiel, [f.color ? pila([f.color], 'rgba8unorm-srgb') : liso([255, 255, 255, 255]), f.normal ? pila([f.normal], 'rgba8unorm') : liso([128, 128, 255, 255]), f.orm ? pila([f.orm], 'rgba8unorm') : liso([255, 128, 0, 255]), bufer(new Float32Array([...p.color, p.ala ? 1 : 0, f.color ? 1 : 0, p.opaca || 0, 0]), B.UNIFORM)]) });
  }
  const code = `const CAPA = ${personaje === undefined ? 1 : 10 + personaje}.;\n` + enOjo(ojos) + remate(ambiente) + ambiente + (ambiente.includes('fn piel(') ? '' : PIEL) + detalle + POSE + DRAGON, disposicion = capa(L0, Lpose, Lpiel), [piel, sombra] = await Promise.all([pinta(code, disposicion, { n: 'dragon', pro: 'si' }), pinta(code, disposicion, { n: 'dragon sombra', vs: 'vsSol', sin: 1, pro: 'si' })]);
  const traza = (q, p) => { q.setPipeline(p); q.setBindGroup(1, gPose); q.setIndexBuffer(indices, 'uint32'); for (const d of partes) { q.setBindGroup(2, d.g); q.drawIndexed(d.n, 1, d.i); } };
  const cuadro = (t) => enCorte(Math.min(nf - 1.01, Math.max(0, t * plano.fps)), plano);
  return {
    Lpose, gPose,
    prepara(f) { if (mueve) mueve(f, huesos); else { f.foco.pos = enT(plano.dragon.pos, f.t); f.pose = [cuadro(f.t), cuadro(f.tAnt), dr.nh, nf]; } if (estado) f.cria = estado(f.t); tablaDe(pro, f.t, tabla); tabla.set([luz ? capaDe(luz.reflejos, f.t) : 0, relleno, estallido], 96); G.queue.writeBuffer(bTabla, 0, tabla); },
    sombra: (q) => traza(q, sombra),
    opaco(q, f) { traza(q, piel); f.cuenta(dr.ib.length / 3); },
  };
}
