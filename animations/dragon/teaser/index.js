// Los planos propios del súper teaser: el ojo detrás del agua, el vuelo sobre el mar de nubes y el morro que gotea.
// Los dos de la cascada son los del viaje (../motor/cascada.js), sin balón. Cada zona empieza en su segundo 0.
import { v } from '../../../motor/webgpu/mates.js';
import { nubes } from '../zonas/nubes/index.js';
import { dragon } from '../motor/carga.js';
import { creaDragon } from '../motor/dragon.js';
import { CUEVA, MANANA, TELON, GLOBO, VELO, GOTAS } from './estudio.wgsl.js';

const FPS = 30, CABEZA = [0, 1.45, 5.7], CEJA = [0, 0.3168, 0.792], OJO = [0.2957, 0.1505, 0.924], RADIO = 0.126;      // con el dragón en reposo: el hueso de la cabeza y, desde él, el de la ceja y el ojo izquierdo
const suave = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const cada = (dur, f) => Array.from({ length: Math.round(dur * FPS) + 1 }, (_, i) => f(i / FPS));

/** Plano con la forma de plano.json a partir de funciones del segundo. */
function escribe({ nombre, dur, clip, camara = () => ({ pos: [0, 0, 1], target: [0, 0, 0], fov: 30 }), dragon: d = () => ({ pos: [0, 0, 0], quat: [0, 0, 0, 1] }) }) {
  const c = cada(dur, camara), b = cada(dur, d);
  return { plano: nombre, fps: FPS, dur, clip, camara: { pos: c.map((x) => x.pos), target: c.map((x) => x.target), fov: c.map((x) => x.fov) }, dragon: { pos: b.map((x) => x.pos), quat: b.map((x) => x.quat) }, ritmo: c.map(() => 1) };
}

/** Lleva puntos de la cabeza (en reposo, desde su hueso) al mundo. */
export function cabeza(dr, plano) {
  const { H, nh, nf } = dr, h = dr.hueso('cabeza')(0), h2 = dr.hueso('ceja')(0); let k = 0, mejor = 1e9;      // la matriz de la cabeza es la que deja en su sitio los dos huesos: el suyo solo no basta, el cuello también lo cumple
  const lleva = (m, p) => [0, 1, 2].map((a) => m[a * 4] * p[0] + m[a * 4 + 1] * p[1] + m[a * 4 + 2] * p[2] + m[a * 4 + 3]);
  for (let i = 0; i < nh; i++) { const m = H.subarray(i * 12, i * 12 + 12), d = Math.hypot(...v.menos(lleva(m, CABEZA), h)) + Math.hypot(...v.menos(lleva(m, v.mas(CABEZA, CEJA)), h2)); if (d < mejor - 1e-4) { mejor = d; k = i; } }
  const matriz = (t) => { const x = Math.min(nf - 1.001, Math.max(0, t * plano.fps)), i = Math.floor(x), a = (i * nh + k) * 12, b = a + nh * 12; return Array.from({ length: 12 }, (_, c) => H[a + c] + (H[b + c] - H[a + c]) * (x - i)); };
  return { matriz, punto: (t, p) => lleva(matriz(t), v.mas(CABEZA, p)), lado: (t, d) => { const m = matriz(t); return v.norma([0, 1, 2].map((a) => m[a * 4] * d[0] + m[a * 4 + 1] * d[1] + m[a * 4 + 2] * d[2])); } };
}

/** Zona de primer plano: el dragón solo, con la luz que diga `entorno` y un telón desenfocado detrás. */
const estudio = (base, { id, plano, camara, sol, esol, entorno, foco, exposicion, piezas }) => ({
  id, base,
  async carga({ url, baja }) {
    const L = v.norma(sol), X = v.norma(v.cruz([0, 1, 0], L)), T = [-60, 60];
    const dr = await dragon(url('dragon.glb'), plano, baja.cuenta), c = cada(plano.dur, camara(cabeza(dr, plano)));
    plano.camara = { pos: c.map((x) => x.pos), target: c.map((x) => x.target), fov: c.map((x) => x.fov) };      // la cámara se pone respecto a la cabeza, que ya está posada
    return { plano, dr, solar: { X, Y: v.cruz(L, X), L, x: T, y: T, z: T }, esol, lejos: 200, comun: entorno, diafragma: exposicion };
  },
  async monta(k) {
    const { dr } = k.datos, cab = cabeza(dr, plano), telon = await k.pinta(TELON, k.capa(k.L0), { n: 'telón', pro: 'mira' });
    const bicho = await creaDragon(k, dr, { ambiente: '\n', estado: () => [0.8, 0, 0, 0] });      // la luz ya viene en lo común de la zona
    return [bicho, { prepara(f) { Object.assign(f.foco, { pos: cab.punto(f.t, foco.punto), radio: foco.radio, fondo: 6 }); } }, ...await piezas(k, dr, cab), { opaco(q) { q.setPipeline(telon); q.draw(3); } }];
  },
});

// ---------- 2: el ojo ----------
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

// ---------- 5: el morro y la gota que es un cubo ----------
const CUBO = { t: 0.62, z: 0.55 };
const cae = (t, t0) => { const d = Math.max(0, t - t0); return 0.62 * d * d + 0.10 * d; };      // a cámara lenta
async function piezasMorro(k, dr, cab) {
  const { G, L0, Lpin, forma, grupo, bufer, pinta, capa } = k, Lg = forma('r', 3), gotas = goteo(dr), D = new Float32Array(gotas.length * 12), uG = bufer(D, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST), gG = grupo(Lg, [uG]), p = await pinta(GOTAS, capa(L0, Lpin, Lg), { n: 'gotas', tira: 1 });
  return [{
    prepara(f) {
      gotas.forEach((g, i) => {
        const sale = Math.min(f.t, g.t), crece = suave(g.t - 0.9, g.t - 0.05, f.t), y = cae(f.t, g.t), y0 = cae(f.tAnt, g.t), p0 = dr.pose(g.i, Math.min(dr.nf - 2, Math.round(sale * FPS)));
        D.set([p0[0], p0[1] - g.r * (0.2 + 0.9 * crece) - y, p0[2], g.r * crece, Math.min(0.5, y * 0.7) * (g.cubo ? 0 : 1), g.cubo ? 1 : 0, 0.5 + 0.9 * f.t, f.t < g.t ? 1 : Math.max(0, 1 - (f.t - g.t) * 3), g.t * 9, y0 - y, 0, 0], i * 12);
      });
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
  for (let n = 0; n < 26; n++) l.push({ i: en(-0.15 + 1.5 * azar(n + 1)), t: -0.9 + 3.6 * azar(n + 40), r: 0.022 + 0.026 * azar(n + 80) });
  return l;
}
export const morro = (base) => {
  const camara = (cab) => (t) => { const c = cab.punto(0.6, [0, -0.30, 0.62]), k = suave(0.75, 1.75, t), y = cae(t, CUBO.t); return { pos: v.mas(c, [-5.2, -0.05 - y * 0.8 * k, 0.1]), target: v.mas(c, [0, -0.10 * (1 - k) - (0.42 + y) * k, -0.02 * k]), fov: 25 - 19 * k }; };
  return estudio(base, { id: 'morro', plano: escribe({ nombre: 'morro', dur: 2, clip: 'sentado' }), camara, sol: [1, 0.16, 0.26], esol: [7, 4.4, 2.2], entorno: MANANA, foco: { punto: [0, -0.2, 0.6], radio: 2.6 }, exposicion: [[0, 0.62], [2, 0.62]], piezas: piezasMorro });
};
