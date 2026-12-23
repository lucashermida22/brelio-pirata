// Guion de la escena de cubos de «Convocados» (18 s), sin nada de gráfica: dónde están la cámara, el dragón y las figuras en cada segundo.
// P es el plano.json de la escena (cámara y vuelo desde el segundo P.desde). Lo usan convocados.js (WebGL2) y zonas/cubos (motor común).
const lados = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const mezcla = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
export const giro = g => [0, Math.sin(g / 2), 0, Math.cos(g / 2)]
const POL = { desde: 3.8, hasta: 5, clip: .5, p: [8.5, 194, -7.5] }, PASILLO = { p: [13.57, 101, 36], ana: [14.1, 101, 34.3] }, CASA = { p: [146.6, 135, 1120.2], g: .38 }
/** El dragón, sentado detrás del ciervo */
export const SENTADO = { p: [124.5, 131.6, 1117.5], q: [0, .8, 0, .6], lado: .28 }
// Tomas que no están en el plano: cerca de cada uno, para que se le vea. pos y mira van de a a b.
const TOMAS = [
  { desde: 3.8, hasta: 5, pos: [[12.6, 196.9, -.6], [11.6, 196.4, -1.8]], mira: [[8.4, 195.6, -7.4], [8.4, 195.4, -7.2]], f: [52, 50] },
  { desde: 9, hasta: 12, pos: [[15.6, 104.4, 50], [14.7, 103.2, 41]], mira: [[14.8, 103.4, 30], [14.6, 102.9, 30]], f: [60, 58] }]
export const cortes = P => [...new Set([0, 3.8, ...P.cortes_secos])].sort((a, b) => a - b)
const cuadro = (P, t) => Math.min(P.camara.pos.length - 1, Math.max(0, Math.round((t - P.desde) * P.fps)))

/** [ojo, a dónde mira, ángulo vertical en grados] */
export function camara(P, t) {
  const f = cuadro(P, t), q = [P.camara.pos[f], P.camara.target[f], P.camara.fov[f]], T = TOMAS.find(q => t >= q.desde - 1e-6 && t < q.hasta - 1e-6)
  if (T) { const k = (t - T.desde) / (T.hasta - T.desde), e = k * (2 - k); return [mezcla(...T.pos, e), mezcla(...T.mira, e), T.f[0] + (T.f[1] - T.f[0]) * e] }
  if (t >= 12) { const e = lados(12.15, 13.7, t), l = lados(13.4, 18, t); return [mezcla(q[0], mezcla([154.3, 138.2, 1116.6], [153.7, 138, 1116.9], l), e), mezcla(q[1], [146.6, 137, 1119.9], e), q[2] + (56 - q[2]) * e] }
  return q
}
/** Quién sale: [quién, clip, segundo del clip, sitio, giro, segundo del clip en que desaparece] */
export function figuras(t) {
  if (t >= POL.desde && t < POL.hasta) return [['pol', 'pone', t - POL.desde + POL.clip, POL.p, 0]]
  if (t >= 9 && t < 12) return [['joan', 'pica', t - 9, PASILLO.p, 0], ['ana', 'señala', t - 9, PASILLO.ana, 0]]
  if (t >= 12) { const s = Math.min(5.97, t - 12), [x, y, z] = CASA.p; return [['ciervo', 'engorda', s, CASA.p, CASA.g, 4.5], ['ana', 'galletas', s, [x + 1.75 * Math.sin(CASA.g), y, z + 1.75 * Math.cos(CASA.g)], CASA.g + Math.PI]] }
  return []
}
/** El dragón, o null: { p, q, clip, s, lado } y hasta, por dónde va el cambio (lado 0: con su piel; hasta 99: todo él en cubos de ese lado) */
export function dragon(P, t, casa = SENTADO) {
  const f = cuadro(P, t); let p = P.dragon.pos[f], q = P.dragon.quat[f], clip = 'vuela', s = t - 3, lado = 0
  if (t >= 12) { p = casa.p; q = casa.q; clip = 'sentado'; s = t - 12; lado = casa.lado }
  else if (t >= 10.1) { clip = 'ruge'; s = t - 10.1 + .2; lado = .16; const k = 1 - (1 - Math.min(1, s / 1.3)) ** 3; p = [p[0] + .6, p[1], -8 + 31 * k] }
  else if (p && t >= 6.4) { lado = .4; const k = (t - 6.4) / 1.4; p = [p[0] + 12, p[1] - 4 + 16 * k, p[2] - 3] }
  else if (p && t >= 5) lado = .42
  else if (t >= 3.8) { const k = (t - 3.8) / 1.2; p = [-22 + 50 * k, 199 + 3 * k, -46 + 4 * k]; q = giro(Math.PI / 2 - .1) }
  return p ? { p, q, clip, s, lado, hasta: t >= 5 && t < 6.4 ? -11 + 21 * lados(5.1, 6.2, t) : 99 } : null
}
