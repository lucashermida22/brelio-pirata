// Plano 3, «Cubos» (9 s): el dragón sale del estanque, mira a la oveja, se le pixela la garra y rompe el suelo.
// Tiempos y sitio, en el guion de los cuatro planos. Los datos los prepara tools/plano-cubos.mjs y no van al repo.
import { FONDO, SITIO, TIERRA, bloque, direc, hoyo, punto } from './cubos-sitio.js'
import { Vivos, ap, figura, giro, por3, recorta } from './vivos.js'
export const DUR = 9, ROMPE = 8.4
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }, mez = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
const azar = n => { let h = Math.imul(n + 1, 374761393); h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 16, 668265263); return ((h ^ h >>> 15) >>> 0) / 4294967296 }
const G = [0, 0, -1, 0, 1, 0, 1, 0, 0]      // el cuarto de vuelta del sitio, en columnas
const deQ = ([x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]
const lamina = async ruta => { const i = await createImageBitmap(await (await fetch(ruta)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return { w: i.width, d: c.getImageData(0, 0, i.width, i.height).data } }

/** V: lo que ofrece volar.js. Devuelve { DUR, pon(t) }: deja cámara, dragón y cubos en el segundo t. */
export async function cubos(V, { chispa = false } = {}) {
  const { gl, base, C, D, S, capaNueva } = V, json = f => fetch(base + f).then(r => r.json()), [rutas, entero, roto, capa, oveja, lana] = await Promise.all([json('dragon-natural-rutas.json'), json('plano3.json'), json('plano3-roto.json'), json('plano3-capas.json'), lamina(base + 'sheep.png'), lamina(base + 'sheep_wool.png')])
  const [A, B] = await Promise.all([entero, roto].map(j => V.losa(j.losas[0]))), cambia = f => V.pone(entero.losas[0].f.replace(/-plano3/, ''), f)
  // el verde de la hierba de aquí, leído del propio mundo
  let verde = [120, 180, 80]; { const q = new Uint8Array(A.d), c = capa.grass_block_top; for (let i = 0; i < q.length; i += 32) if ((q[i + 16] | q[i + 17] << 8) === c) { verde = [...q.subarray(i + 18, i + 21)]; break } }
  const liso = new Uint8Array(1024).fill(255); for (let i = 0; i < 256; i++) { const x = i & 15, y = i >> 4, k = x === 0 || y === 0 ? 255 : x === 15 || y === 15 ? 205 : 236; liso.fill(k, i * 4, i * 4 + 3) } const BLANCA = capaNueva(liso)
  const solido = new Vivos(gl, 12288, { x: SITIO.ox, z: SITIO.oz }), claro = new Vivos(gl, 8192, { claro: true, x: SITIO.ox, z: SITIO.oz })

  // oveja: medidas del juego
  const caja = (img, uv, min, tam, infla) => ({ min, tam, infla, caras: recorta(img, uv, tam, capaNueva) }), pelo = [caja(oveja, [28, 8], [-4, -10, -7], [8, 16, 6]), caja(lana, [28, 8], [-4, -10, -7], [8, 16, 6], 1.75)], pata = [caja(oveja, [0, 16], [-2, 0, -2], [4, 12, 4]), caja(lana, [0, 16], [-2, 0, -2], [4, 6, 4], .5)], cara = [caja(oveja, [0, 0], [-3, -4, -6], [6, 6, 8]), caja(lana, [0, 0], [-3, -4, -4], [6, 6, 6], .6)]
  function ponOveja(t) {
    const pace = 1 - suave(1.1, 1.7, t), alza = suave(2.9, 3.4, t), lado = suave(5.0, 5.35, t) * (1 - suave(6.6, 7, t)), salto = Math.max(0, Math.sin(Math.PI * suave(8.38, 8.82, t))) * .55, masca = pace * Math.sin(t * 9) * .06
    const m = 2 - suave(8.4, 8.7, t) * .5, R = por3(G, giro(0, m, 0)), corre = suave(8.4, 8.5, t) * Math.sin(t * 34) * .7
    figura(solido, [{ eje: [0, 5, 2], giro: [Math.PI / 2, 0, 0], cajas: pelo }, { eje: [0, 6 + pace * 6, -8], giro: [pace * .75 + masca - alza * .42, Math.sin(t * .8) * .06, lado * .42], cajas: cara }, ...[[3, 7, 1], [-3, 7, -1], [3, -5, -1], [-3, -5, 1]].map(([x, z, s]) => ({ eje: [x, 12, z], giro: [corre * s, 0, 0], cajas: pata }))], { p: punto([9.5, 1 + salto, 6]), R })
  }

  // balón de cubos
  const PENTA = []; for (const a of [-1, 1]) for (const b of [-1, 1]) PENTA.push([0, a * .5257, b * .8507], [a * .5257, b * .8507, 0], [b * .8507, 0, a * .5257])
  const LB = .15, bolas = []; { const r = 4.1, hay = (x, y, z) => Math.hypot(x, y, z) < r; for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) for (let z = -4; z <= 4; z++) { if (!hay(x, y, z)) continue; let s = 0;[[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]].forEach((d, i) => { if (!hay(x + d[0], y + d[1], z + d[2])) s |= 1 << i }); if (!s) continue; const l = Math.hypot(x, y, z), n = PENTA.some(p => (p[0] * x + p[1] * y + p[2] * z) / l > .925); bolas.push([x, y, z, s, n ? [34, 35, 40] : [238, 236, 230]]) } }
  const RB = .66, BOTES = [[.62, 1.62, [1.5, 0, 6], [4.4, 1 + RB, 14.2], 4.4], [1.62, 2.34, [4.4, 1 + RB, 14.2], [5.6, 1 + RB, 14.9], 1.5], [2.34, 2.78, [5.6, 1 + RB, 14.9], [6.2, 1 + RB, 15.2], .55]]
  function balon(t) {
    if (t < .62) return null; let p = BOTES[2][3], w = 7; for (const [a, b, o, f, h] of BOTES) if (t >= a && t < b) { const k = (t - a) / (b - a); p = mez(o, f, k); p[1] += 4 * h * k * (1 - k); w = (t - .62) * 5 } if (t >= 2.78) { const k = 1 - Math.exp(-(t - 2.78) * 2.2); p = [p[0] + k * .5, p[1], p[2] + k * .2]; w = (2.78 - .62) * 5 + k * .8 }
    const c = t - ROMPE - .16; if (c > 0) { p[1] -= 11 * c * c; w += c * 4 } return [p, w]
  }
  // en «Convocados» no hay balón: va la chispa dorada, un cubo que brilla y su reguero
  const vaChispa = t => { const k = (t - .62) / 1.95; return k < 0 ? null : [14.5 * k ** 1.3 + .5 * Math.sin(t * 6), 1.2 + 5.2 * k * (1.55 - k) + .35 * Math.sin(t * 9), 2.5 * Math.sin(k * 5) + 8 * k] }
  const ponChispa = t => { for (let i = 0; i < 26; i++) { const s = t - i * .022, q = vaChispa(s), l = i ? .17 * (1 - i / 26) : .34; if (!q) { solido.nada(solido.n + 6); continue } const R = giro(i + t, i * 2, t * 3 + i), p = punto([q[0] + Math.sin(i * 7.1) * .012 * i, q[1] - .0009 * i * i, q[2] + Math.cos(i * 5.3) * .012 * i]); solido.cubo(p, ...[0, 3, 6].map(k => R.slice(k, k + 3).map(v => v * l)), BLANCA, [255, 176, 46], 2, 255) } }
  const ponBalon = t => { if (chispa) return ponChispa(t);  const q = balon(t); if (!q) return solido.nada(solido.n + bolas.reduce((s, b) => s + [0, 1, 2, 3, 4, 5].filter(i => b[3] >> i & 1).length, 0)); const R = por3(G, giro(.3, .5, -q[1])), c = punto(q[0]), [X, Y, Z] = [0, 3, 6].map(i => R.slice(i, i + 3).map(v => v * LB)); for (const [x, y, z, s, col] of bolas) solido.cubo([0, 1, 2].map(i => c[i] + X[i] * x + Y[i] * y + Z[i] * z), X, Y, Z, BLANCA, col, 0, 240, s) }

  // gotas: salen del agua, crecen a cubito y giran; al caer desaparecen
  const N = 1150, gotas = Array.from({ length: N }, (_, i) => { const r = k => azar(i * 11 + k), chorro = i < 820, nace = chorro ? .12 + r(0) * r(1) * 1.15 : .8 + r(0) * 1.5, a = r(2) * 6.283, d = 1.2 + r(3) * 4.2, k = chorro ? 1 - nace * .35 : 0; return { nace, chorro, p: [Math.cos(a) * d, .05, Math.sin(a) * d * .8 + 1.5], v: [Math.cos(a) * (1 + r(4) * 4.2) * k, (4.5 + r(5) * 9.5) * k, Math.sin(a) * (1 + r(4) * 4.2) * k + 1.2], l: .08 + r(6) * r(7) * .34, w: [r(8) * 9 - 4.5, r(9) * 9 - 4.5, r(10) * 6 - 3], a: r(3) * 14 - 7, b: r(4) } })
  function ponGotas(t) {
    claro.empieza(); const cad = t < 3 ? ruta(t) : null
    gotas.forEach((g, i) => { const s = t - g.nace; let p, v; if (s > 0) { let o = g.p, w = g.v; if (!g.chorro) { const q = ruta(g.nace); o = [q[0] + g.a * .75, q[1] + 1.2 - g.b * 2.6, q[2] + (g.b - .5) * 3]; w = [g.a * .12, .4, .6] } p = [0, 1, 2].map(k => o[k] + w[k] * s); p[1] -= 7.5 * s * s; const enAgua = Math.abs(p[0]) < 8 && p[2] > -8 && p[2] < 8; if (p[1] < (enAgua ? 0 : 1) && s > .05) p = null }
      if (!p || !cad) return claro.nada(claro.n + 6); const l = g.l * suave(0, .3, s), R = giro(g.w[0] * s, g.w[1] * s, g.w[2] * s), f = 1 - suave(.05, .4, s), X = R.slice(0, 3).map(q => q * l), Y = R.slice(3, 6).map(q => q * l), Z = R.slice(6, 9).map(q => q * l); X[1] *= 1 + f; claro.cubo(punto(p), X, Y, Z, BLANCA, [150, 205, 255], 0, 240) })
    claro.acaba()
  }

  // garra: se vuelve de cubos desde la pezuña hacia arriba
  const LADO = .17, garraK = t => { const s = t - 6; return suave(.56, .86, s) * (1 - suave(1.08, 1.5, s)) + suave(2.03, 2.3, s) }, garraR = t => (garraK(t) * 1.35) * (1 + .45 * suave(2.2, 2.4, t - 6))
  function ponGarra(t) {
    const r = garraR(t), i = D.hu.indexOf(D.nombres.indexOf('pataBpD')); D.corta = null; if (r < .05) return; const c = D.hueso(i); D.corta = [...c, r]
    for (const [k, q] of D.cubitos(c, r, LADO, D.mano)) { const [x, y, z] = k.split(',').map(Number), n = q[3], col = q.slice(0, 3).map(v => Math.min(255, v / n * 1.35 + 6)); const l = LADO; solido.cubo([(x + .5) * l, (y + .5) * l, (z + .5) * l], [l, 0, 0], [0, l, 0], [0, 0, l], BLANCA, col, 0, 240, q[4]) }
  }

  // suelo: grietas y bloques que caen
  const losa3 = []; for (let x = -12; x <= 12; x++) for (let z = 8; z <= 20; z++) if (hoyo(x, z)) for (let y = 0; y > -4; y--) losa3.push([x, y, z])
  let pisa = null
  function ponSuelo(t) {
    const s = t - ROMPE, c = pisa || [2.6, 13]
    if (s < 0) { const g = suave(8.03, 8.38, t); if (g > 0) for (const [x, y, z] of losa3) { if (y) continue; const d = Math.hypot(x + .5 - c[0], z + .5 - c[1]), k = Math.floor((g * 1.25 - d / 8) * 13); if (k < 0) continue; const p = bloque(x, 1, z); solido.cara([p[0], p[1] + .004, p[2]], [1, 0, 0], [0, 0, 1], capa['destroy_stage_' + Math.min(9, k)], [0, 0, 16, 16], [125, 125, 125], 32) } return }
    losa3.forEach(([x, y, z], i) => { const q = k => azar(i * 7 + k), d = Math.hypot(x + .5 - c[0], z + .5 - c[1]), e = Math.max(0, s - d / 26 - q(0) * .05 + y * .012), p = bloque(x, y, z).map(v => v + .5), R = giro((q(1) - .5) * 9 * e, (q(2) - .5) * 5 * e, (q(3) - .5) * 9 * e), k = e > 0 ? .985 : 1, X = R.slice(0, 3).map(v => v * k), Y = R.slice(3, 6).map(v => v * k), Z = R.slice(6, 9).map(v => v * k); p[1] += (y ? 0 : q(4) * 4.2 * Math.exp(-d * .22)) * e - 11 * e * e; if (e <= 0) p[1] += Math.sin(t * 90 + i) * .02
      const T = TIERRA(y); if (T === 'grass_block') { solido.cubo(p, X, Y, Z, [capa.dirt, capa.grass_block_top, capa.grass_block_side], [255, 255, 255], 0, 240, 61); solido.cubo(p, X, Y, Z, capa.grass_block_top, verde, 0, 240, 2); const g = 1.004; solido.cubo(p, X.map(v => v * g), Y, Z.map(v => v * g), capa.grass_block_side_overlay, verde, 32, 240, 60) } else solido.cubo(p, X, Y, Z, capa[T] ?? capa.stone, [255, 255, 255], 0, 200) })
  }

  const CLIPS = ['asoma', 'confuso', 'garra'], ruta = t => { const i = Math.min(2, Math.floor(t / 3)), r = rutas[CLIPS[i]], f = Math.min(89.99, (t - i * 3) * 30), a = Math.floor(f); return mez(r.pos[a], r.pos[a + 1], f - a) }, gira = t => { const i = Math.min(2, Math.floor(t / 3)), r = rutas[CLIPS[i]], f = Math.min(89.99, (t - i * 3) * 30), a = Math.floor(f), q = mez(r.quat[a], r.quat[a + 1], f - a), l = Math.hypot(...q); return q.map(v => v / l) }
  // cámaras del guion, con un pulso muy leve
  const PLANOS = [[0, [15, 3, 24], [-.5, 4.6, 6], 45], [3, [8.4, 3.4, 26.5], [5.1, 4.9, 8], 33], [6, [3, 1.6, 16], [2.9, 1.7, 11], 35]]
  function camara(t) { const q = PLANOS.findLast(p => t >= p[0]), s = t - q[0], k = q[0] === 0 ? .03 + .10 * Math.exp(-Math.abs(t - 1.75) * 5) * (t > 1.7 ? 1 : 0) : q[0] === 6 ? .008 + .10 * suave(8.35, 8.5, t) : .008, m = i => k * (Math.sin(t * 2.1 + i * 2.4) + .5 * Math.sin(t * 13.7 + i * 4.1)); V.mira(punto(q[1].map((v, i) => v + m(i))), punto(q[2].map((v, i) => v + m(i + 3) + (i === 1 ? 2.3 * suave(.35, .95, t) * (1 - suave(1.35, 2.3, t)) - 1.5 * suave(8.42, 8.95, t) : 0)))); C.f = q[3] - s * .35 }

  let corte = -1, abierto = null; S.dragon = D; V.extras.push(solido.g, claro.g)
  return { DUR, ruta, balon, graba(si) { solido.g.fuera = claro.g.fuera = !si; if (!si && abierto !== null) { V.pone(entero.losas[0].f.replace(/-plano3/, ''), null); abierto = null; corte = -1; D.corta = null } }, pon(t) {
    t = Math.min(DUR - 1e-3, Math.max(0, t)); const i = Math.min(2, Math.floor(t / 3)), ab = t >= ROMPE; if (abierto !== ab) { cambia(ab ? B : A); abierto = ab }
    const c = t < 3 ? 0 : t < 6 ? 1 : 2; if (c !== corte) { corte = c; D.vivo = false; S.corta() }
    const R = por3(G, deQ(gira(t))), p = punto(ruta(t)); D.pon([[CLIPS[i], t - i * 3, 1]], [...R.slice(0, 3), 0, ...R.slice(3, 6), 0, ...R.slice(6, 9), 0, ...p, 1])
    camara(t); solido.empieza(); ponOveja(t); ponBalon(t); ponSuelo(t); ponGarra(t); solido.acaba(); ponGotas(t)
  } }
}
