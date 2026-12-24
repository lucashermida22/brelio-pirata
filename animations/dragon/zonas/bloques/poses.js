// Poses provisionales del dragón para encuadrar, hasta que dragon.glb traiga los clips asoma, sentado, confuso y garra.
// Los huesos no tienen giro de reposo: cada pose son grados (x, y, z) por hueso sobre los ejes del mundo.
import { mult, trs } from '../../motor/mates.js';
const rad = Math.PI / 180, Q = ([x, y, z]) => { const a = x * rad / 2, b = y * rad / 2, c = z * rad / 2, A = Math.cos(a), B = Math.cos(b), D = Math.cos(c), p = Math.sin(a), q = Math.sin(b), r = Math.sin(c); return [p * B * D + A * q * r, A * q * D - p * B * r, A * B * r - p * q * D, A * B * D + p * q * r]; };
const suave = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const mez = (a, b, k) => { const o = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) o[n] = [0, 1, 2].map((i) => (a[n]?.[i] || 0) * (1 - k) + (b[n]?.[i] || 0) * k); return o; };
/** Copia al otro lado: y y z cambian de signo. */
const par = (o) => { const r = { ...o }; for (const [n, v] of Object.entries(o)) if (n.endsWith('I')) r[`${n.slice(0, -1)}D`] ??= [v[0], -v[1], -v[2]]; return r; };

const plegadas = { hombroI: [0, 42, 22], codoI: [0, -108, 6], manoI: [0, 150, 0], dedo1aI: [0, 6, 0], dedo2aI: [0, -14, 0], dedo3aI: [0, -34, 0], dedo4aI: [0, -56, 0] };
const abiertas = { hombroI: [-14, 10, 38], codoI: [0, -34, -10], manoI: [0, 22, -14], dedo2aI: [0, -3, 0], dedo3aI: [0, -8, 0], dedo4aI: [0, -14, 0] };
const sentado = par({ raiz: [-52, 0, 0], cadera: [6, 0, 0], pecho: [6, 0, 0], cuello1: [-8, 0, 0], cuello2: [2, 0, 0], cuello3: [16, 0, 0], cuello4: [24, 0, 0], cabeza: [30, 0, 0], cola1: [30, 0, 0], cola2: [18, 8, 0], cola3: [6, 14, 0], cola4: [0, 18, 0], cola5: [0, 18, 0], cola6: [0, 18, 0], cola7: [0, 18, 0], pataT1I: [-8, 22, 0], pataT2I: [36, 0, 0], pataT3I: [-26, 0, 0], pataTpI: [46, 0, 0], pataB1I: [24, 0, -3], pataB2I: [30, 0, 0], pataB3I: [-8, 0, 0], pataBpI: [0, 0, 0], ...plegadas });
const erguido = par({ raiz: [-66, 0, 0], pecho: [8, 0, 0], cuello1: [2, 0, 0], cuello2: [10, 0, 0], cuello3: [18, 0, 0], cuello4: [20, 0, 0], cabeza: [18, 0, 0], mandibula: [22, 0, 0], cola1: [-10, 0, 0], pataB1I: [-12, 0, 10], pataB2I: [58, 0, 0], pataB3I: [-50, 0, 0], pataBpI: [30, 0, 0], ...abiertas });

/** Sitio de la raíz y giros en el segundo t. */
export function pose(t) {
  if (t < 3) {
    const s = suave(0.2, 1.05, t), b = Math.sin(t * 2.4) * 5, y = -13 + 16.6 * s - 0.5 * suave(1.1, 1.7, t) + Math.sin(t * 1.7) * 0.12, g = { ...erguido };
    g.hombroI = [g.hombroI[0], g.hombroI[1], g.hombroI[2] + b - 26 * (1 - s)]; g.hombroD = [g.hombroI[0], -g.hombroI[1], -g.hombroI[2]];
    const m = suave(1.5, 2.1, t); g.cabeza = [g.cabeza[0], 26 * m, 0]; g.cuello4 = [g.cuello4[0], 14 * m, 0]; g.mandibula = [28 * (1 - suave(1.2, 2.4, t) * 0.7), 0, 0]; return { pos: [0, y, 1.5], rumbo: 22, g };
  }
  const res = Math.sin(t * 1.9), g = mez(sentado, {}, 0), mira = suave(3.1, 3.5, t), lad = suave(4.5, 4.9, t) - 2 * suave(5.3, 5.6, t) + suave(6.2, 6.5, t);
  g.pecho = [g.pecho[0] + res, 0, 0]; g.cuello3 = [g.cuello3[0] + 6 * mira, 10 * mira, 0]; g.cuello4 = [g.cuello4[0] + 6 * mira, 12 * mira, 9 * lad]; g.cabeza = [g.cabeza[0] + 8 * mira, 14 * mira, 24 * lad]; g.cola5 = [0, 18 + 14 * Math.sin(t * 1.3), 0]; g.cola6 = [0, 18 + 18 * Math.sin(t * 1.3 - 0.6), 0];
  const alza = Math.max(1 - suave(6.1, 6.5, t), suave(7, 7.12, t) * (1 - suave(7.75, 8.05, t))) * (t > 5.9 ? 1 : 0); if (alza) { g.pataB1I = [g.pataB1I[0] - 34 * alza, 0, 0]; g.pataB2I = [g.pataB2I[0] + 26 * alza, 0, 0]; g.pataBpI = [22 * alza, 0, 0]; }
  const c = Math.max(0, t - 8.5); return { pos: [0, 4.05 - 4.905 * c * c, 10], rumbo: 26, g };
}
/** Llena dr.H con las poses de todo el plano. js: la cabecera del GLB. */
export function posa(dr, js, plano) {
  const S = js.skins[0], pa = new Map(); js.nodes.forEach((n, i) => (n.children || []).forEach((c) => pa.set(c, i))); const nh = S.joints.length, nf = plano.dragon.pos.length, H = new Float32Array(nf * nh * 12), idx = new Map(S.joints.map((j, k) => [j, k])), orden = [];
  const baja = (j) => { orden.push(j); (js.nodes[j].children || []).forEach((c) => idx.has(c) && baja(c)); }; S.joints.filter((j) => !idx.has(pa.get(j))).forEach(baja);
  const rep = []; for (const j of orden) { const t = js.nodes[j].translation || [0, 0, 0], p = rep[pa.get(j)] || [0, 0, 0]; rep[j] = t.map((x, i) => x + p[i]); }
  for (let f = 0; f < nf; f++) {
    const { pos, rumbo, g } = pose(f / plano.fps), M = []; plano.dragon.pos[f] = [pos[0], pos[1], pos[2]]; const raiz = trs(pos, Q([0, rumbo, 0]), [1, 1, 1]);
    for (const j of orden) { const n = js.nodes[j], p = pa.get(j), m = trs(n.translation || [0, 0, 0], Q(g[n.name] || [0, 0, 0]), [1, 1, 1]); M[j] = mult(idx.has(p) ? M[p] : raiz, m); const w = rep[j], o = (f * nh + idx.get(j)) * 12, q = M[j]; for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) H[o + r * 4 + c] = q[c * 4 + r]; H[o + r * 4 + 3] = q[12 + r] - (q[r] * w[0] + q[4 + r] * w[1] + q[8 + r] * w[2]); } }
  }
  return Object.assign(dr, { H, nh, nf });
}
