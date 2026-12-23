// La escena de cubos de «Convocados» (18 s): el dragón sale del agua, cruza por las construcciones volviéndose de cubos, Pol pone su último bloque,
// el dragón no cabe en el pasillo donde pica Joan y acaba sentado junto a la casa, mirando cómo Ana ceba al ciervo.
// Cámara y vuelo vienen de un plano.json, y las figuras (pol-cubos.glb…), que se dejan en los datos; no van al repo.
import { cubos } from './cubos.js'
import { Dragon } from './dragon.js'
import { SENTADO, camara, cortes, dragon, figuras, giro } from './convocados-guion.js'
import { Vivos } from './vivos.js'
const matriz = (p, [x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, ...p, 1]
export async function convocados(V, P, casa = SENTADO) {
  const { D, S, C, gl, base } = V, K = await cubos(V, { chispa: true }), blanca = V.capaNueva(new Uint8Array(1024).map((_, i) => i % 4 === 3 ? 255 : (i >> 2 & 15) === 15 || i >> 6 === 15 ? 205 : 240)), piel = new Vivos(gl, 65536), otro = new Vivos(gl, 65536); V.extras.push(piel.g)
  const [pol, joan, ana, ciervo] = await Promise.all(['pol', 'joan', 'ana', 'ciervo'].map(n => Dragon.trae(`${base}${n}-cubos.glb`, S, true)))
  const agua = P.agua.tomas, corte = cortes(P); let ant = -1
  const quien = { pol, joan, ana, ciervo }
  const pon = t => {
    const c = corte.findLast(q => t >= q - 1e-6); if (c !== ant) { ant = c; for (const d of [D, pol, joan, ana, ciervo]) d.vivo = false; S.corta() }
    D.desde = null; D.oculto = false; S.dragon = D; S.gente = []; piel.empieza(); otro.empieza(); const T = agua.find(q => t >= q.desde && t < q.hasta - 1e-6)
    K.graba(!!T); if (T) { const [a, b] = T['segundo_de_plano-04']; K.pon(a + (t - T.desde) / (T.hasta - T.desde) * (b - a)); piel.acaba(); return }
    const [ojo, mira, fov] = camara(P, t); V.mira(ojo, mira); C.f = fov; for (const [n, clip, s, p, g] of figuras(t)) { const d = quien[n]; d.claro = t >= 9 && t < 12 ? 2.4 : 1; d.pon([[clip, s, 1]], matriz(p, giro(g))); S.gente.push(d) }
    const d = dragon(P, t, casa)
    if (d) {
      const { p, lado, hasta } = d; D.pon([[d.clip, d.s, 1]], matriz(p, d.q)); piel.g.x = otro.g.x = Math.round(p[0]); piel.g.z = otro.g.z = Math.round(p[2])
      if (lado) { if (hasta > 90) D.oculto = true; else D.desde = hasta; D.enCubos(piel, otro, lado, blanca, hasta, t >= 9 && t < 12 ? 3.2 : 2) }
    } else { S.dragon = null; piel.g.x = otro.g.x = Math.round(ojo[0]); piel.g.z = otro.g.z = Math.round(ojo[2]) }
    if (t >= 9 && t < 12) for (const [x, y] of [[12, 0], [13, 0]]) for (const v of [piel, otro]) v.cubo([x + .5, 101.5 + y, 37.9], [1, 0, 0], [0, 1, 0], [0, 0, 1], P.pared ?? blanca, [205, 92, 88], 0, 240)
    piel.acaba(otro)
  }
  return { DUR: P.dur, pon, cortes: corte, camara: t => camara(P, t) }
}
