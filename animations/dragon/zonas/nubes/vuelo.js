// Vuelo de prueba sobre las nubes: el dragón va rasante, se hunde, sale y sube. Tiene la misma forma que plano.json.
import { v } from '../../../../motor/webgpu/mates.js';
const curva = (K, t) => { const n = K.length; let i = 0; while (i < n - 2 && t > K[i + 1][0]) i++; const u = Math.min(1, Math.max(0, (t - K[i][0]) / (K[i + 1][0] - K[i][0]))), g = (j) => K[Math.min(n - 1, Math.max(0, j))][1], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return b.map((_, e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * u + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * u * u + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * u * u * u)); };
// lo que se aparta de la línea de vuelo: [segundo, [lado, altura]]
const RUTA = [[0, [0, 30]], [2, [10, 12]], [4, [22, -4]], [6, [14, -10]], [8, [-8, -26]], [9.5, [-16, -8]], [11, [-14, 30]], [13, [0, 52]], [16, [22, 60]]];
// cámara respecto al dragón: [segundo, [lado, arriba, delante]]
const CAM = [[0, [24, 9, -50]], [3, [16, 6, -36]], [6, [-14, 5, -30]], [8.5, [-34, 9, 0]], [11, [-22, 4, 40]], [14, [16, 0, 56]], [16, [30, 2, 62]]];
// «El mundo», segundos 21 a 24 del vídeo: sale de un destello y el dragón va rasante hacia el sol, abriendo surco. Hueco abajo para las letras.
const AMANECER = {
  // hunde: el surco se abre en las nubes de abajo, que quedan a más de 40 m
  dur: 3.2, fov: 40, hunde: 42, aire: [[0, { de: 'mar-al-amanecer', exposicion: 3.2 }], [0.9, 'mar-al-amanecer']],
  ruta: [[0, [0, 11]], [1.2, [2, 6]], [2.4, [6, 5]], [3.2, [9, 7]]], cam: [[0, [9, 6, -52]], [1.6, [8, 5, -48]], [3.2, [6, 5, -45]]],
  mira: (p, R, L) => [p[0] + R[0] * 60 - L[0] * 6, 3.5, p[2] + R[2] * 60 - L[2] * 6],
};
// Segunda versión: roza la cresta de una nube, abre surco y sale al vacío; la cámara arranca a su lado, se queda atrás y sube.
const RASANTE = {
  ...AMANECER, hunde: 0, rumbo: [-0.8117, 0, -0.5841], origen: [160, 0, -100], V: 28, sale: -36, libre: true,
  ruta: [[-0.6, [-3, 13]], [0, [-2, 9]], [0.8, [1, 10]], [1.6, [3, 9]], [2.4, [3, 8]], [3.2, [1, 9]]],
  cam: [[0, [15, 3, -15]], [0.9, [12, 7, -24]], [2, [5, 12, -36]], [3.2, [-3, 15, -42]]],
  mira: (p, R, L, t) => { const k = Math.min(1, t / 2.4), e = k * k * (3 - 2 * k), d = 6 + 14 * e; return [p[0] + R[0] * d, p[1] + 1 - 5 * e, p[2] + R[2] * d]; },
};
// Tercera: nubes de vídeo (ajustes.nubeFoto), con horizonte y sol de frente para que se note el tamaño. Va hacia dos torres y pasa a su lado.
const MAR = { de: 'mar-al-amanecer', cima: -395, exposicion: 0.3 };
const CRESTA = {
  ...RASANTE, rumbo: [-0.8057, 0, -0.5924], origen: [-41, 0, -248], V: 42, sale: 0, aire: [[0, { ...MAR, exposicion: 1.1 }], [0.9, MAR]],
  ruta: [[-0.6, [-8, 6]], [0, [-6, 7]], [0.8, [-3, 9]], [1.6, [1, 11]], [2.4, [4, 12]], [3.2, [6, 12]]],
  cam: [[0, [14, 5, -22]], [1, [11, 8, -31]], [2, [6, 11, -39]], [3.2, [1, 13, -44]]],
  mira: (p, R, L, t) => { const d = 50; return [p[0] + R[0] * d, p[1] - 3, p[2] + R[2] * d]; },
};
const TOMAS = { 'plano-amanecer': AMANECER, 'plano-rasante': RASANTE, 'plano-cresta': CRESTA };
export const amanecer = (cual) => { const p = TOMAS[cual] || CRESTA; return vuelo(p.aire, p.dur, 30, p); };

// «Convocados»: por encima del mar, detrás del dragón y con el sol de frente. Al final se vence y la cámara queda encima, a su lado: en el segundo 8,5 el ala tiene que verse desde donde siempre, que el paso al desierto encaja ahí.
const BAJA = [-34, 41.26, 0], ALZA = 34;      // de él a la cámara en el 8,5; y cuánto más alto va que en RUTA
// El sol, un poco más alto que en el mar de siempre, para que asome por encima de las torres, y la sombra menos morada.
export const AIRE_PELICULA = { de: 'mar-de-nubes', sol: [-0.545, 0.142, -0.826], cenit: [0.76, 0.96, 1.5], horizonte: [1.35, 1, 0.95], indirecta: [0.86, 0.72, 0.8] };
export const PELICULA = {
  libre: true, fov: 46,
  ruta: [[0, [0, 30]], [2, [10, 21]], [4, [22, 21]], ...RUTA.slice(3).map(([t, [x, y]]) => [t, [x, y + ALZA]])],
  cam: [[0, [24, 9, -50]], [2.5, [17, 7, -39]], [5, [5, 7, -37]], [6.7, [-8, 13, -36]], [8.5, BAJA], [11, [-34, 40, 10]]],
  mira(p, R, L, t) { const k = Math.min(1, Math.max(0, (t - 1) / 3)), x = Math.min(1, Math.max(0, (t - 6) / 2.5)), e = x * x * (3 - 2 * x), d = 12 + 10 * k - 20 * e; return [p[0] + R[0] * d, p[1] + (5 - 0.2 * p[1]) * (1 - e) + 9.65 * e, p[2] + R[2] * d]; },
};

export function vuelo(ambiente, dur = 16, fps = 30, plan = null) {
  const RU = plan?.ruta || RUTA, CA = plan?.cam || CAM;
  const R = plan?.rumbo || [-0.62, 0, -0.785], L = [-R[2], 0, R[0]], O = plan?.origen || [0, 0, 0], V = plan?.V || 25, s0 = plan?.sale || 0, n = dur * fps + 1, sitio = (t) => { const [s, y] = curva(RU, t); const d = s0 + V * t; return [O[0] + R[0] * d + L[0] * s, y, O[2] + R[2] * d + L[2] * s]; };
  const pos = [], quat = [], cp = [], ct = [], fov = [];
  for (let i = 0; i < n; i++) {
    const t = i / fps, p = sitio(t), a = sitio(t + 0.05), b = sitio(t - 0.05), f = v.norma(v.menos(a, b)), f2 = v.norma(v.menos(sitio(t + 0.5), sitio(t + 0.4))), gira = v.cruz(f, f2)[1], ala = Math.max(-0.7, Math.min(0.7, gira * 3.2));
    let x = v.norma(v.cruz([0, 1, 0], f)), y = v.cruz(f, x); const c = Math.cos(-ala), s = Math.sin(-ala); [x, y] = [v.mas(v.por(x, c), y, s), v.mas(v.por(y, c), x, -s)];
    // giro a partir de los ejes (delante = +z)
    const m = [x, y, f], tr = x[0] + y[1] + f[2]; let q; if (tr > 0) { const k = Math.sqrt(tr + 1) * 2; q = [(y[2] - f[1]) / k, (f[0] - x[2]) / k, (x[1] - y[0]) / k, k / 4]; } else { const j = x[0] > y[1] && x[0] > f[2] ? 0 : y[1] > f[2] ? 1 : 2, e = (j + 1) % 3, h = (j + 2) % 3, k = Math.sqrt(1 + m[j][j] - m[e][e] - m[h][h]) * 2; q = [0, 0, 0, 0]; q[j] = k / 4; q[e] = (m[j][e] + m[e][j]) / k; q[h] = (m[j][h] + m[h][j]) / k; q[3] = (m[e][h] - m[h][e]) / k; }
    pos.push(p); quat.push(q); const [cs, cy, cz] = curva(CA, t), al = plan?.libre ? p[1] : Math.max(p[1], 9);
    cp.push([p[0] + L[0] * cs + R[0] * cz, al + cy, p[2] + L[2] * cs + R[2] * cz]); const k = Math.min(1, Math.max(0, (t - 1) / 3)); ct.push(plan ? plan.mira(p, R, L, t) : [p[0] + R[0] * (12 - 10 * k), p[1] * 0.8 + 5, p[2] + R[2] * (12 - 10 * k)]); fov.push(plan?.fov || 46);
  }
  return { plano: 'vuelo de prueba', hunde: plan?.hunde || 0, fps, dur, clip: '', ambiente, camara: { pos: cp, target: ct, fov }, dragon: { pos, quat }, ritmo: new Array(n).fill(1), agua: { sombra: [1e6, 1e6], rompe: 1, centro: [0, -9999, 0], hueco_radio: [[0, 0], [1, 0]], escurre: [0, 0] } };
}
