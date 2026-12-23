// El último plano: el morro que gotea al amanecer, y una gota que de lejos es como las demás y de cerca resulta ser un cubo. La cámara baja con ella.
import { v } from '../../../motor/webgpu/mates.js';
import { FPS, CABEZA, suave, escribe, estudio } from './estudio.js';
import { AMANECER, PIEL, GOTAS } from './morro.wgsl.js';

const CUBO = { t: 0.62, z: 0.55, cambia: [1.40, 1.72] }, LENTE = 0.034;      // cuándo se suelta, de dónde cuelga y entre qué segundos se cuadra; radio del objetivo, en metros
const cae = (t, t0) => { const d = Math.max(0, t - t0); return 0.62 * d * d + 0.10 * d; };      // a cámara lenta
const cuadra = (t) => { const [a, b] = CUBO.cambia, k = suave(a, b, t); return t <= a ? 0 : k + 0.10 * Math.sin((t - a) * 21) * Math.exp(-(t - a) * 6) * k; };      // se pasa un poco y vuelve, como gelatina
const BULTO = [[[0, -0.02, -0.35], [0, 0.02, 0.55], 0.36], [[0, 0, 0.5], [0, -0.06, 1.35], 0.21], [[0, -0.15, -0.35], [0, -1.6, -0.9], 0.42]];      // el dragón visto desde una gota: cabeza, morro y cuello

async function piezas(k, dr, cab) {
  const { G, L0, Lpin, forma, grupo, bufer, pinta, capa } = k, Lg = forma('r', 3), gotas = goteo(dr), D = new Float32Array((gotas.length + BULTO.length) * 12), uG = bufer(D, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST), gG = grupo(Lg, [uG]), p = await pinta(GOTAS, capa(L0, Lpin, Lg), { n: 'gotas', tira: 1 });
  return [{
    prepara(f) {
      gotas.forEach((g, i) => {
        const sale = Math.min(f.t, g.t), crece = suave(g.t - 0.9, g.t - 0.05, f.t), y = cae(f.t, g.t), y0 = cae(f.tAnt, g.t), p0 = dr.pose(g.i, Math.min(dr.nf - 2, Math.round(sale * FPS))), s = Math.max(0, f.t - g.t), w = 0.34 / g.r;      // al soltarse tiembla: más deprisa cuanto más pequeña
        const oval = s ? 0.17 * Math.cos(w * s) * Math.exp(-0.35 * s) : 0.15 * crece, punta = 0.17 * crece * Math.exp(-7 * s) * Math.cos(1.9 * w * s);
        D.set([p0[0] + (g.dx ?? 0), p0[1] - g.r * (0.1 + 0.95 * crece) - y, p0[2], g.r * Math.max(crece, 0.02), oval, g.cubo ? cuadra(f.t) : 0, 1.14 + 0.45 * f.t, punta, g.t * 9, y0 - y, 0, 0], i * 12);
      });
      BULTO.forEach(([a, b, r], i) => D.set([...cab.punto(f.t, a), r, ...cab.punto(f.t, b), 0, 0, 0, 0, 0], (gotas.length + i) * 12));
      G.queue.writeBuffer(uG, 0, D);
    },
    agua(q) { q.setPipeline(p); q.setBindGroup(2, gG); q.draw(4, gotas.length); },
  }];
}

/** De qué puntos de la barbilla cuelga cada gota y cuándo se suelta. */
function goteo(dr) {
  const F = new Float32Array(dr.vb), bajo = new Map();
  for (let i = 0; i < dr.nv; i++) { const [x, y, z] = [F[i * 16], F[i * 16 + 1], F[i * 16 + 2] - CABEZA[2]]; if (Math.abs(x) > 0.3 || z < -0.2 || z > 1.5) continue; const c = Math.floor(z / 0.05); if (!bajo.has(c) || F[bajo.get(c) * 16 + 1] > y) bajo.set(c, i); }
  const en = (z) => bajo.get(Math.floor(z / 0.05)) ?? [...bajo.values()][0], azar = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  const l = [{ i: en(CUBO.z), t: CUBO.t, r: 0.058, cubo: true }];
  for (let n = 0; n < 34; n++) l.push({ i: en(-0.15 + 1.5 * azar(n + 1)), t: -0.9 + 3.6 * azar(n + 40), r: 0.010 + 0.030 * azar(n + 80) ** 2 });
  for (let n = 0; n < 22; n++) l.push({ i: en(CUBO.z + (azar(n + 200) < 0.5 ? -1 : 1) * (0.08 + 0.2 * azar(n + 215))), t: CUBO.t - 0.16 + 0.34 * azar(n + 230), r: 0.005 + 0.022 * azar(n + 260) ** 2, dx: 2.4 * (azar(n + 290) - 0.5) ** 3 * 4 });      // las que caen con el cubo
  // en pantalla no se amontonan: de las que caen con el cubo, fuera las que acaban pegadas a otra
  const cerca = ({ i, t }) => [F[i * 16 + 2], F[i * 16 + 1] - cae(1.9, t)], libres = [];
  for (const g of l) { const [z, y] = cerca(g); if (g.dx === undefined || libres.every((o) => { const [a, b] = cerca(o); return Math.hypot(z - a, y - b) > 2.2 * (g.r + o.r); })) libres.push(g); }
  return libres;
}

export const morro = (base) => {
  let mira;
  const camara = (cab) => (mira = [[0, -0.55, 0.15], [0, -0.45, 0.6], [0, -0.3, 1.2], [0, 0, 0.6]].map((p) => cab.punto(0.6, p)), (t) => { const c = cab.punto(0.6, [0, -0.30, 0.62]), k = suave(0.75, 1.75, t), y = cae(t, CUBO.t); return { pos: v.mas(c, [-5.2 + 0.5 * k, -0.05 - (y + 0.42) * k - 0.10 * k, 0.1 - 0.78 * k]), target: v.mas(c, [0, -0.10 * (1 - k) - (0.42 + y) * k, 0.02 * k]), fov: 25 - 20.2 * k }; });      // acaba casi a contraluz: el sol queda justo fuera, arriba a la derecha
  const z = estudio(base, { id: 'morro', plano: escribe({ nombre: 'morro', dur: 2, clip: 'sentado' }), camara, sol: [0.9653, 0.072, 0.251], esol: [6.2, 3.9, 1.9], entorno: AMANECER, detalle: PIEL, mojado: 0, cielo: '../teaser/assets/amanecer.bin', piel: '../teaser/assets/piel.glb', foco: { punto: [0, -0.2, 0.6], radio: 2.6 }, exposicion: [[0, 0.66], [0.8, 0.62], [1.6, 0.40]], piezas });
  // cuánto corre la imagen entre dos instantes, en alturas de pantalla: el modo foto pide más muestras donde corre, para que el barrido no salga a rayas
  const corre = (c, d) => { const ve = ({ pos, target, fov }, p) => { const f = v.norma(v.menos(target, pos)), x = v.norma(v.cruz(f, [0, 1, 0])), y = v.cruz(x, f), q = v.menos(p, pos), k = 2 * Math.tan((fov * Math.PI) / 360) * v.punto(q, f); return [v.punto(q, x) / k, v.punto(q, y) / k]; }; return Math.max(...[...mira, ...[[0, 0.17, 0.2], [0, 0.17, -0.2], [0, -0.1, 0]].map((p) => v.mas(c.target, p))].map((p) => { const a = ve(c, p), b = ve(d, p); return Math.abs(a[0]) < 1 && Math.abs(a[1]) < 0.7 ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0; })); };
  return { ...z, lente: LENTE, corre };
};
