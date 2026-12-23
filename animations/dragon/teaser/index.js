// Los planos propios del súper teaser: el ojo detrás del agua, el vuelo sobre el mar de nubes y el morro que gotea.
// Los dos de la cascada son los del viaje (../motor/cascada.js), sin balón. Cada zona empieza en su segundo 0.
import { v } from '../../../motor/webgpu/mates.js';
import { nubes } from '../zonas/nubes/index.js';
import { dragon } from '../motor/carga.js';
import { FPS, CABEZA, suave, escribe, estudio } from './estudio.js';
import { CUEVA, GLOBO, VELO } from './estudio.wgsl.js';

// ---------- 2: el ojo ----------
const OJO = [0.2957, 0.1505, 0.924], RADIO = 0.126;      // el ojo izquierdo, desde el hueso de la cabeza con el dragón en reposo
const abre = (t) => 0.80 * suave(0.55, 0.86, t) + 0.20 * suave(0.9, 1.5, t);
const pupila = (t) => 0.36 - 0.25 * suave(0.75, 1.25, t) + 0.02 * suave(1.6, 2.3, t);
async function piezasOjo(k, dr, cab) {
  const N = 72 * 40 * 6;      // vértices de cada malla: el globo y los dos párpados
  const { G, L0, Lpin, forma, grupo, bufer, pinta, capa } = k, U = GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST;
  const Lo = forma('b', 3), uO = bufer(new Float32Array(32), U), gO = grupo(Lo, [uO]), Lv = forma('b', 2), uV = bufer(new Float32Array(4), U), gV = grupo(Lv, [uV]);
  const [pO, pP, pV] = await Promise.all([pinta(GLOBO, capa(L0, Lo), { n: 'ojo', pro: 'si' }), pinta(GLOBO, capa(L0, Lo), { n: 'párpados', fs: 'fsParpado', pro: 'si' }), pinta(VELO, capa(L0, Lpin, Lv), { n: 'velo de agua' })]);
  return [{
    prepara(f) {
      G.queue.writeBuffer(uO, 0, new Float32Array([...cab.matriz(f.t), ...cab.matriz(f.tAnt), ...v.mas(CABEZA, OJO), RADIO * 1.1, abre(f.t), pupila(f.t), f.t, 0]));
      G.queue.writeBuffer(uV, 0, new Float32Array([1 - 0.9 * suave(0.2, 1.05, f.t), f.t, 0, 0]));
    },
    opaco(q, f) { q.setPipeline(pO); q.setBindGroup(1, gO); q.draw(N, 1); q.setPipeline(pP); q.draw(N, 2, 0, 1); f.cuenta(N); },
    agua(q) { q.setPipeline(pV); q.setBindGroup(2, gV); q.draw(3); },
  }];
}
export const ojo = (base) => {
  const camara = (cab) => (t) => { const k = suave(0, 2.5, t), e = cab.punto(t, OJO), d = 1.02 - 0.20 * k; return { pos: v.mas(e, cab.lado(1.2, [0.93, 0.10 - 0.04 * k, 0.22 + 0.10 * k]), d), target: e, fov: 24 }; };
  return estudio(base, { id: 'ojo', plano: escribe({ nombre: 'ojo', dur: 2.5, clip: 'sentado' }), camara, sol: [0.62, 0.52, 0.58], esol: [2.6, 1.75, 0.95], entorno: CUEVA, foco: { punto: OJO, radio: 1.1 }, exposicion: [[0, 1.5], [0.7, 1.5], [1.3, 1.7]], piezas: piezasOjo });
};

// ---------- 4: el mar de nubes ----------
const RUMBO = v.norma([-0.5, 0, -0.866]), COSTADO = [0.866, 0, -0.5];
function mira(f, alabeo) {      // giro del dragón (mira a +z) hacia f, inclinado
  let x = v.norma(v.cruz([0, 1, 0], f)), y = v.cruz(f, x); const c = Math.cos(alabeo), s = Math.sin(alabeo); [x, y] = [v.mas(v.por(x, c), y, s), v.mas(v.por(y, c), x, -s)];
  const m = [x, y, f], tr = x[0] + y[1] + f[2]; if (tr > 0) { const k = Math.sqrt(tr + 1) * 2; return [(y[2] - f[1]) / k, (f[0] - x[2]) / k, (x[1] - y[0]) / k, k / 4]; }
  const j = x[0] > y[1] && x[0] > f[2] ? 0 : y[1] > f[2] ? 1 : 2, e = (j + 1) % 3, h = (j + 2) % 3, k = Math.sqrt(1 + m[j][j] - m[e][e] - m[h][h]) * 2, q = [0, 0, 0, 0]; q[j] = k / 4; q[e] = (m[j][e] + m[e][j]) / k; q[h] = (m[j][h] + m[h][j]) / k; q[3] = (m[e][h] - m[h][e]) / k; return q;
}
const sitio = (t) => { const s = 16 - 9 * t + 1.1 * t * t; return [RUMBO[0] * 21 * t + COSTADO[0] * s, 27 + 1.6 * t, RUMBO[2] * 21 * t + COSTADO[2] * s]; };
export const mar = (base) => {
  const z = nubes(base), plano = { ...escribe({
    nombre: 'mar de nubes', dur: 3, clip: 'planea',
    dragon: (t) => ({ pos: sitio(t), quat: mira(v.norma(v.menos(sitio(t + 0.05), sitio(t - 0.05))), 0.42 - 0.16 * t) }),
    camara: (t) => ({ pos: [RUMBO[0] * (13 * t - 58) , 47 + 1.2 * t, RUMBO[2] * (13 * t - 58)], target: [RUMBO[0] * (13 * t + 60), 32 + 1.4 * t, RUMBO[2] * (13 * t + 60)], fov: 44 }),
  }), ambiente: 'mar-de-nubes' };
  const carga = z.carga; return { ...z, id: 'mar', carga: async (o) => { const d = await carga(o); return { ...d, plano, dr: await dragon(o.url('dragon.glb'), plano, o.baja.cuenta) }; } };
};

export { morro } from './morro.js';
