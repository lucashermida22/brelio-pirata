// La escena de cubos de «Convocados» (18 s): el dragón sale del agua, cruza por las construcciones volviéndose de cubos, Pol pone su último bloque,
// el dragón no cabe en el pasillo donde pica Joan y acaba sentado junto a la casa, mirando cómo Ana ceba al ciervo.
// Cámara y vuelo vienen de un plano.json, y las figuras (pol-cubos.glb…), que se dejan en los datos; no van al repo.
import { cubos } from './cubos.js'
import { Dragon } from './dragon.js'
import { Vivos } from './vivos.js'
const lados = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const mezcla = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
const matriz = (p, [x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, ...p, 1]
const giro = g => [0, Math.sin(g / 2), 0, Math.cos(g / 2)]
// Tomas que no están en el plano: cerca de cada uno, para que se le vea. pos y mira van de a a b.
const POL = { desde: 3.8, hasta: 5, clip: .5, p: [8.5, 194, -7.5] }, PASILLO = { desde: 9, p: [13.57, 101, 36], ana: [14.1, 101, 34.3] }, CASA = { desde: 12, p: [146.6, 135, 1120.2], g: .38 }
const TOMAS = [
  { desde: 3.8, hasta: 5, pos: [[12.6, 196.9, -.6], [11.6, 196.4, -1.8]], mira: [[8.4, 195.6, -7.4], [8.4, 195.4, -7.2]], f: [52, 50] },
  { desde: 9, hasta: 12, pos: [[15.6, 104.4, 50], [14.7, 103.2, 41]], mira: [[14.8, 103.4, 30], [14.6, 102.9, 30]], f: [60, 58] }]
export async function convocados(V, P, casa) {
  const { D, S, C, gl, base } = V, K = await cubos(V, { chispa: true }), blanca = V.capaNueva(new Uint8Array(1024).map((_, i) => i % 4 === 3 ? 255 : (i >> 2 & 15) === 15 || i >> 6 === 15 ? 205 : 240)), piel = new Vivos(gl, 65536), otro = new Vivos(gl, 65536); V.extras.push(piel.g)
  const [pol, joan, ana, ciervo] = await Promise.all(['pol', 'joan', 'ana', 'ciervo'].map(n => Dragon.trae(`${base}${n}-cubos.glb`, S, true)))
  const agua = P.agua.tomas, corte = [...new Set([0, 3.8, ...P.cortes_secos])].sort((a, b) => a - b); let ant = -1
  const camara = t => {
    const f = Math.min(P.camara.pos.length - 1, Math.max(0, Math.round((t - P.desde) * P.fps))), q = [P.camara.pos[f], P.camara.target[f], P.camara.fov[f]], T = TOMAS.find(q => t >= q.desde - 1e-6 && t < q.hasta - 1e-6)
    if (T) { const k = (t - T.desde) / (T.hasta - T.desde), e = k * (2 - k); return [mezcla(...T.pos, e), mezcla(...T.mira, e), T.f[0] + (T.f[1] - T.f[0]) * e] }
    if (t >= 12) { const e = lados(12.15, 13.7, t), l = lados(13.4, 18, t); return [mezcla(q[0], mezcla([154.3, 138.2, 1116.6], [153.7, 138, 1116.9], l), e), mezcla(q[1], [146.6, 137, 1119.9], e), q[2] + (56 - q[2]) * e] }
    return q
  }
  const figuras = t => {
    const r = []; if (t >= 3.8 && t < 5) r.push([pol, 'pone', t - POL.desde + POL.clip, POL.p, 0])
    if (t >= 9 && t < 12) r.push([joan, 'pica', t - 9, PASILLO.p, 0], [ana, 'señala', t - 9, PASILLO.ana, 0])
    if (t >= 12) { const s = Math.min(5.97, t - 12), [x, y, z] = CASA.p; r.push([ciervo, 'engorda', s, CASA.p, CASA.g], [ana, 'galletas', s, [x + 1.75 * Math.sin(CASA.g), y, z + 1.75 * Math.cos(CASA.g)], CASA.g + Math.PI]) }
    return r
  }
  const pon = t => {
    const f = Math.min(P.camara.pos.length - 1, Math.max(0, Math.round((t - P.desde) * P.fps))), c = corte.findLast(q => t >= q - 1e-6); if (c !== ant) { ant = c; for (const d of [D, pol, joan, ana, ciervo]) d.vivo = false; S.corta() }
    D.desde = null; D.oculto = false; S.dragon = D; S.gente = []; piel.empieza(); otro.empieza(); const T = agua.find(q => t >= q.desde && t < q.hasta - 1e-6)
    K.graba(!!T); if (T) { const [a, b] = T['segundo_de_plano-04']; K.pon(a + (t - T.desde) / (T.hasta - T.desde) * (b - a)); piel.acaba(); return }
    const [ojo, mira, fov] = camara(t); V.mira(ojo, mira); C.f = fov; for (const [d, clip, s, p, g] of figuras(t)) { d.claro = t >= 9 && t < 12 ? 2.4 : 1; d.pon([[clip, s, 1]], matriz(p, giro(g))); S.gente.push(d) }
    let p = P.dragon.pos[f], q = P.dragon.quat[f], cl = 'vuela', s = t - 3, l = 0
    if (t >= 12) { p = casa.p; q = casa.q; cl = 'sentado'; s = t - 12; l = casa.lado || .3 } else if (t >= 10.1) { cl = 'ruge'; s = t - 10.1 + .2; l = .16; const k = 1 - (1 - Math.min(1, s / 1.3)) ** 3; p = [p[0] + .6, p[1], -8 + 31 * k] } else if (p && t >= 6.4) { l = .4; const k = (t - 6.4) / 1.4; p = [p[0] + 12, p[1] - 4 + 16 * k, p[2] - 3] } else if (p && t >= 5) l = .42
    else if (t >= 3.8) { const k = (t - 3.8) / 1.2; p = [-22 + 50 * k, 199 + 3 * k, -46 + 4 * k]; q = giro(Math.PI / 2 - .1) }
    if (p) {
      D.pon([[cl, s, 1]], matriz(p, q)); piel.g.x = otro.g.x = Math.round(p[0]); piel.g.z = otro.g.z = Math.round(p[2])
      if (l) { const z = t >= 5 && t < 6.4 ? -11 + 21 * lados(5.1, 6.2, t) : 99; if (z > 90) D.oculto = true; else D.desde = z; D.enCubos(piel, otro, l, blanca, z, t >= 9 && t < 12 ? 3.2 : 2) }
    } else { S.dragon = null; piel.g.x = otro.g.x = Math.round(ojo[0]); piel.g.z = otro.g.z = Math.round(ojo[2]) }
    if (t >= 9 && t < 12) for (const [x, y] of [[12, 0], [13, 0]]) for (const v of [piel, otro]) v.cubo([x + .5, 101.5 + y, 37.9], [1, 0, 0], [0, 1, 0], [0, 0, 1], P.pared ?? blanca, [205, 92, 88], 0, 240)
    piel.acaba(otro)
  }
  return { DUR: P.dur, pon, camara }
}
