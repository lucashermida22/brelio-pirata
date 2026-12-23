// Lo que el esqueleto del dragón no sabe hacer solo: cerrar la mano derecha, bajar el cuello y mover el brazo por su cuenta.
//   const g = gestos(dragon)      dragon, de carga.js con el recorrido PLANO: primero vuela y luego los clips del suelo. Le añade ocho huesos, dos por dedo
//   g.pose(e) → Float32Array      los huesos (3 filas por hueso) de este momento, sin poner aún en el mundo
//      e.cuerpo, e.otro, e.pasa   fotograma, otro fotograma y cuánto se pasa al otro, de 0 a 1
//      e.brazo, e.suelto          fotograma del que sale el brazo derecho y cuánto manda, de 0 a 1
//      e.cuello [baja, gira, cabeza]   en radianes, repartidos por el cuello; cabeza, solo ella: en negativo levanta el morro;  e.puno  de 0, mano abierta, a 1, puño
//   g.palma(H)                    dónde queda el centro de la mano y hacia dónde miran sus ejes
import { mult, trs } from '../../motor/webgpu/mates.js';

export const VUELO = 2.6, SUELO = { garra: 2.7 }, DEDOS = 8;
export const PLANO = (() => { const n = Math.ceil((SUELO.garra + 3.05) * 30); return { fps: 30, clip: 'vuela', tramos: [{ desde: 0, clip: 'vuela' }, { desde: SUELO.garra, clip: 'garra' }], dragon: { pos: Array(n).fill([0, 0, 0]), quat: Array(n).fill([0, 0, 0, 1]) } }; })();

// Huesos por su número: el pecho, el cuello hasta la cabeza y lo que cuelga de ella, y el brazo derecho
const PECHO = 18, CUELLO = [19, 20, 21, 22, 23], CABEZA = [24, 25, 26], BRAZO = [31, 32, 33, 34], MANO = 34;
const MUNECA = [-0.96, -2.72, 1.42];      // la muñeca en reposo; los dedos se miden desde ella
const DEDO = [[[-0.17, 0, 0.22], [-0.43, 0.9]], [[-0.02, 0, 0.26], [0, 1]], [[0.15, 0, 0.22], [0.42, 0.91]], [[-0.11, -0.02, -0.2], [-0.14, -0.99]]].map(([p, d]) => ({ p, d, l: d[1] > 0 ? 0.27 : 0.17, w: d[1] > 0 ? [0.95, 1.25] : [0.8, 0.9] }));
export const PALMA = [-0.98, -2.96, 1.68];
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// girar un ángulo alrededor de un eje que pasa por un punto
const gira = (p, e, a) => { const s = Math.sin(a / 2), m = trs([0, 0, 0], [e[0] * s, e[1] * s, e[2] * s, Math.cos(a / 2)], [1, 1, 1]); for (let i = 0; i < 3; i++) m[12 + i] = p[i] - m[i] * p[0] - m[4 + i] * p[1] - m[8 + i] * p[2]; return m; };
const llena = (H, o) => new Float32Array([H[o], H[o + 4], H[o + 8], 0, H[o + 1], H[o + 5], H[o + 9], 0, H[o + 2], H[o + 6], H[o + 10], 0, H[o + 3], H[o + 7], H[o + 11], 1]);
const guarda = (m, H, o) => { for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) H[o + y * 4 + x] = m[x * 4 + y]; };
const inversa = (m) => { const o = new Float32Array(16); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[j * 4 + i] = m[i * 4 + j]; for (let i = 0; i < 3; i++) o[12 + i] = -(o[i] * m[12] + o[4 + i] * m[13] + o[8 + i] * m[14]); o[15] = 1; return o; };      // de un giro con su sitio

export function gestos(d) {
  const { nh } = d, F = new Float32Array(d.vb), U = new Uint32Array(d.vb), fin = d.H.length / 12 / nh - 1.001;
  // cada punto de la mano reparte su peso entre la palma y los dedos que tiene cerca
  for (let i = 0; i < d.nv; i++) {
    const o = i * 16, j = [U[o + 12] & 65535, U[o + 12] >>> 16, U[o + 13] & 65535, U[o + 13] >>> 16], w = [U[o + 14] & 65535, U[o + 14] >>> 16, U[o + 15] & 65535, U[o + 15] >>> 16], k = j.findIndex((x, q) => x === MANO && w[q] > 30000); if (k < 0) continue;
    const q = [0, 1, 2].map((a) => F[o + a] - MUNECA[a]), c = DEDO.map((e, n) => { const x = q[0] - e.p[0], z = q[2] - e.p[2], t = x * e.d[0] + z * e.d[1], l = x * e.d[1] - z * e.d[0]; return { n, t, l, k: t < -0.08 ? 0 : Math.exp(-(l * l) / 0.004) + 1e-9 }; }), s = c.reduce((a, x) => a + x.k, 0); if (s < 1e-6) continue;
    const v = []; let palma = 1; for (const x of c) { const m = x.k / s, a = suave(-0.05, 0.12, x.t) * m, b = suave(DEDO[x.n].l - 0.08, DEDO[x.n].l + 0.08, x.t) * a; palma -= a; v.push([nh + x.n * 2, a - b], [nh + x.n * 2 + 1, b]); }
    v.push([MANO, palma]); v.sort((a, b) => b[1] - a[1]); v.length = 4; const total = v.reduce((a, x) => a + x[1], 0), e = v.map((x) => Math.round((x[1] / total) * 65535));
    U[o + 12] = v[0][0] | (v[1][0] << 16); U[o + 13] = v[2][0] | (v[3][0] << 16); U[o + 14] = e[0] | (e[1] << 16); U[o + 15] = e[2] | (e[3] << 16);
  }
  const S = new Float32Array((nh + DEDOS) * 12), N = CUELLO.map((j) => ['cuello1', 'cuello2', 'cuello3', 'cuello4', 'cabeza'][j - 19]).map((n) => d.hueso(n)), lee = (f, j) => { const a = Math.min(fin, Math.max(0, f)), i = Math.floor(a), q = a - i, o = (i * nh + j) * 12, r = new Float32Array(12); for (let x = 0; x < 12; x++) r[x] = d.H[o + x] * (1 - q) + d.H[o + nh * 12 + x] * q; return r; };
  const reposo = N.map((h) => { const p = h(0), j = CUELLO[N.indexOf(h)]; return [p, inversa(llena(d.H, j * 12))].reduce((a, m) => [0, 1, 2].map((i) => m[i] * a[0] + m[4 + i] * a[1] + m[8 + i] * a[2] + m[12 + i])); });      // dónde está cada hueso del cuello sin doblar
  const en = (m, p) => [0, 1, 2].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]);
  return {
    nh: nh + DEDOS,
    pose({ cuerpo, otro = cuerpo, pasa = 0, brazo = cuerpo, suelto = 0, cuello = [0, 0], puno = 0 }) {
      for (let j = 0; j < nh; j++) { const a = lee(cuerpo, j); if (pasa > 0) { const b = lee(otro, j); for (let x = 0; x < 12; x++) a[x] += (b[x] - a[x]) * pasa; } S.set(a, j * 12); }
      if (suelto > 0) { const lleva = mult(llena(S, PECHO * 12), inversa(llena(lee(brazo, PECHO), 0))); for (const j of BRAZO) { const m = mult(lleva, llena(lee(brazo, j), 0)); for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) { const o = j * 12 + y * 4 + x; S[o] += (m[x * 4 + y] - S[o]) * suelto; } } }
      if (cuello.some(Boolean)) CUELLO.forEach((j, n) => { const p = en(llena(S, j * 12), reposo[n]), w = 1 / CUELLO.length, g = mult(gira(p, [0, 1, 0], cuello[1] * w), gira(p, [1, 0, 0], cuello[0] * w + (j === 23 ? cuello[2] || 0 : j === 22 ? (cuello[2] || 0) * 0.35 : 0))); for (const x of [...CUELLO.slice(n), ...CABEZA]) guarda(mult(g, llena(S, x * 12)), S, x * 12); });
      const mano = llena(S, MANO * 12); DEDO.forEach((e, n) => { const eje = [e.d[1], 0, -e.d[0]], p = e.p.map((x, i) => x + MUNECA[i]), q = [p[0] + e.d[0] * e.l, p[1] - 0.03, p[2] + e.d[1] * e.l], a = mult(mano, gira(p, eje, e.w[0] * puno)); guarda(a, S, (nh + n * 2) * 12); guarda(mult(a, gira(q, eje, e.w[1] * puno)), S, (nh + n * 2 + 1) * 12); });
      return S;
    },
  };
}
