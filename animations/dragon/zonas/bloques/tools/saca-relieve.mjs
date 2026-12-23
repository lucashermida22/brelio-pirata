#!/usr/bin/env node
// Saca el relieve de los alrededores de un sitio para pintarlo hasta el horizonte: por anillos, cada vez más gruesos. Solo terreno: alturas, agua, superficie, color y copas de los árboles.
//   node saca-relieve.mjs <mundo-java.mjs> <carpeta de regiones> <salida.gz> '{ "origen": [x, y, z], "vueltas": 0, "radio": 1280 }'
// vueltas: cuartos de vuelta, +x pasa a +z, como en saca-sitio.mjs. El fichero va en local, con el origen restado: ni coordenadas, ni construcciones, ni carteles, ni jugadores. Las regiones y el relieve no van al repo. Lo lee ../relieve.js.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { pathToFileURL } from 'node:url'
import { TIPOS, NADA } from '../relieve.js'

const [lector, carpeta, salida, pide] = process.argv.slice(2)
if (!pide) { console.log("Uso: node saca-relieve.mjs <mundo-java.mjs> <carpeta de regiones> <salida.gz> '{ \"origen\": [x, y, z], \"vueltas\": 0, \"radio\": 1280 }'"); process.exit(1) }
const { region, trozo } = await import(pathToFileURL(path.resolve(lector))), { origen: [OX, OY, OZ], vueltas = 0, radio = 1280 } = JSON.parse(pide)
const MAR = 62, BORDE = 4, ANILLOS = [[1, 128], [2, 256], [4, 640], [8, 1280], [16, 2048]].filter(([, r], i, l) => !i || l[i - 1][1] < radio).map(([s, r]) => [s, Math.min(r, radio)])
const hex = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)), tinta = (a, b) => a.map((v, i) => v * b[i] / 255), mapa = (o) => new Map(Object.entries(o).flatMap(([c, l]) => l.split(' ').map((n) => [n, c])))

// ---------- qué es cada bloque ----------
const SUELO = mapa({ hierba: 'grass_block dirt_path farmland moss_block pale_moss_block podzol mycelium', tierra: 'dirt coarse_dirt rooted_dirt mud muddy_mangrove_roots clay soul_soil soul_sand', arena: 'sand sandstone', roja: 'red_sand red_sandstone terracotta orange_terracotta light_gray_terracotta red_terracotta white_terracotta yellow_terracotta brown_terracotta', grava: 'gravel', nieve: 'snow_block powder_snow', hielo: 'ice packed_ice blue_ice', piedra: 'stone andesite tuff deepslate coal_ore iron_ore copper_ore gold_ore emerald_ore infested_stone lava bedrock', clara: 'calcite diorite', parda: 'granite dripstone_block sulfur cinnabar' })
const COLOR = { podzol: '5f4118', mycelium: '706366', moss_block: '5b6f2e', pale_moss_block: '6c726a', dirt: '8a6346', rooted_dirt: '8a6346', coarse_dirt: '7d5a3f', mud: '3d3a3d', clay: 'a1a7b4', arena: 'dbd0a4', red_sand: 'bf6722', red_sandstone: 'b66220', terracotta: '985e44', orange_terracotta: 'a25426', light_gray_terracotta: '876b62', red_terracotta: '8f3d2f', white_terracotta: 'd2b2a1', yellow_terracotta: 'ba8523', brown_terracotta: '4d3324', gravel: '858180', nieve: 'f9fefe', hielo: '8eb4fb', deepslate: '535355', tuff: '6f6f69', piedra: '7e7e7e', calcite: 'e0e1de', diorite: 'c0c0c1', granite: '986a59', dripstone_block: '886e5e', tierra: '8a6346', parda: '986a59' }
// hierba y hojas de cada bioma
const BIOMA = { plains: '91bd59 77ab2f', sunflower_plains: '91bd59 77ab2f', beach: '91bd59 77ab2f', snowy_plains: '80b497 60a17b', ice_spikes: '80b497 60a17b', desert: 'bfb755 aea42a', forest: '79c05a 59ae30', flower_forest: '79c05a 59ae30', birch_forest: '88bb67 6ba941', old_growth_birch_forest: '88bb67 6ba941', dark_forest: '507a32 59ae30', pale_garden: '778272 878d76', taiga: '86b783 68a464', snowy_taiga: '80b497 60a17b', old_growth_pine_taiga: '86b87f 68a55f', old_growth_spruce_taiga: '86b783 68a464', savanna: 'bfb755 aea42a', savanna_plateau: 'bfb755 aea42a', windswept_savanna: 'bfb755 aea42a', windswept_hills: '8ab689 6da36b', windswept_gravelly_hills: '8ab689 6da36b', windswept_forest: '8ab689 6da36b', jungle: '59c93c 30bb0b', sparse_jungle: '64c73f 3eb80f', bamboo_jungle: '59c93c 30bb0b', meadow: '83bb6d 64a948', cherry_grove: 'b6db61 b6db61', grove: '80b497 60a17b', snowy_slopes: '80b497 60a17b', frozen_peaks: '80b497 60a17b', jagged_peaks: '80b497 60a17b', stony_peaks: '9abe4b 82ac1e', mushroom_fields: '55c93f 2bbb0f', badlands: '90814d 9e814d', wooded_badlands: '90814d 9e814d', eroded_badlands: '90814d 9e814d', swamp: '6a7039 6a7039', mangrove_swamp: '6a7039 8db127', stony_shore: '8ab689 6da36b', lush_caves: '8eb971 71a74d' }
// copas: el dibujo, y si lo tiñe el bioma
const COPA = { oak_leaves: ['949594', 1], dark_oak_leaves: ['9a9a9a', 1], jungle_leaves: ['a09d94', 1], acacia_leaves: ['989797', 1], mangrove_leaves: ['878686', 1], birch_leaves: ['425632'], spruce_leaves: ['324e32'], cherry_leaves: ['e9b1cc'], pale_oak_leaves: ['7a7f77'], azalea_leaves: ['5d762c'], flowering_azalea_leaves: ['6f7040'], red_mushroom_block: ['c93938'], brown_mushroom_block: ['957051'], bamboo: ['619324'] }
const MOJA = /^(water|bubble_column|seagrass|tall_seagrass|kelp|kelp_plant)$/, clase = new Map(), colores = [], num = new Map()
const que = (e) => {      // [suelo, copa, agua, nieve fina, nombre]
  let q = clase.get(e); if (q) return q; const n = e.split('|')[0]; q = { n, suelo: SUELO.get(n), copa: COPA[n] && !/persistent=true/.test(e) ? n : null, agua: MOJA.test(n), nieve: n === 'snow', obra: /terracotta$/.test(n), nada: /^((cave_|void_)?air|light)$/.test(n) }; clase.set(e, q); return q
}
const color = (n, tipo, bio) => { const k = n + '|' + bio; let i = num.get(k); if (i !== undefined) return i; const [h, f] = (BIOMA[bio] || BIOMA.plains).split(' ').map(hex), c = COPA[n], r = c ? (c[1] ? tinta(hex(c[0]), f) : hex(c[0])) : /^(grass_block|dirt_path|farmland)$/.test(n) ? tinta([0x95, 0x95, 0x95], h) : hex(COLOR[n] || COLOR[tipo]); i = colores.length; colores.push(r); num.set(k, i); return i }

// ---------- el mundo, columna a columna, ya en local ----------
const M = Math.max(...ANILLOS.map(([s, r]) => r + BORDE * s)), L = 2 * M, alto = new Int16Array(L * L).fill(NADA), agua = new Int16Array(L * L).fill(NADA), copa = new Int16Array(L * L).fill(NADA), tipo = new Uint8Array(L * L), tono = new Uint16Array(L * L), hoja = new Uint16Array(L * L)
const gira = (x, z) => { for (let i = 0; i < (vueltas & 3); i++) [x, z] = [-z, x]; return [x, z] }
const cerca = (cx, cz) => { const x = cx * 16 + 8 - OX, z = cz * 16 + 8 - OZ; return Math.abs(x) < M + 16 && Math.abs(z) < M + 16 }, faltan = []
for (let rz = (OZ - M) >> 9; rz <= (OZ + M) >> 9; rz++) for (let rx = (OX - M) >> 9; rx <= (OX + M) >> 9; rx++) {
  const f = path.join(carpeta, `r.${rx}.${rz}.mca`); if (!fs.existsSync(f)) { faltan.push(path.basename(f)); continue }
  region(f, cerca, (cx, cz, b) => {
    const t = trozo(b, false, true); if (!t || t.estado !== 'full') return; const S = t.secciones.map((s) => ({ s, q: s.pal.map(que) })).filter(({ q }) => !q.every((e) => e.nada)).reverse()
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const [u, v] = gira(cx * 16 + x - OX, cz * 16 + z - OZ), k = (v + M) * L + u + M; if (u < -M || v < -M || u >= M || v >= M) continue; let nieve = false
      baja: for (const { s, q } of S) for (let y = 15; y >= 0; y--) {
        const e = q[s.de(y * 256 + z * 16 + x)]; if (e.nada) continue; const Y = s.y * 16 + y - OY, bio = () => s.bio?.[(y >> 2) * 16 + (z >> 2) * 4 + (x >> 2)] || 'plains'
        if (e.nieve) nieve = true
        else if (e.agua) { if (agua[k] === NADA) agua[k] = Y }
        else if (e.copa) { if (copa[k] === NADA && agua[k] === NADA) { copa[k] = Y; hoja[k] = nieve ? color('snow_block', 'nieve', '') : color(e.n, null, bio()) } }
        else if (e.suelo && !(e.obra && !/badlands/.test(bio()))) { const c = nieve && copa[k] === NADA ? 'nieve' : e.suelo; alto[k] = Y; tipo[k] = TIPOS.indexOf(c); tono[k] = c === e.suelo ? color(e.n, c, e.suelo === 'hierba' ? bio() : '') : color('snow_block', 'nieve', ''); break baja }
      }
    }
  })
}
// donde no hay región, lo de al lado en espejo: provisional, pero con sus montes y sin escalón
let huecos = 0; const hay = new Uint8Array(L * L).map((_, i) => (alto[i] === NADA ? 0 : 1)), todo = [alto, agua, copa, tipo, tono, hoja]
for (const paso of [L, 1]) for (let a = 0; a < L; a++) { const K = (i) => (paso === L ? i * L + a : a * L + i); let d = 0, h = L - 1; while (d < L && !hay[K(d)]) d++; if (d === L) continue; while (!hay[K(h)]) h--; for (let i = 0; i < L; i++) { if (i >= d && i <= h) continue; const j = i < d ? 2 * d - i : 2 * h - i, k = K(Math.min(h, Math.max(d, j))); if (!hay[k]) continue; huecos++; for (const c of todo) c[K(i)] = c[k] } for (let i = 0; i < L; i++) if (i < d || i > h) hay[K(i)] = 2 }

// los pilares y torres hechos con piedra o tierra: lo que sube más de 5 bloques y no llega a 5 de ancho. Los picos de hielo se quedan
{
  const pasa = (t, f) => { for (const [a, b] of [[1, L], [L, 1]]) { const o = t.slice(); for (let j = 0; j < L; j++) for (let i = 2; i < L - 2; i++) { const k = j * b + i * a; o[k] = f(t[k - 2 * a], t[k - a], t[k], t[k + a], t[k + 2 * a]) } t = o } return t }
  const llano = pasa(pasa(alto, Math.min), Math.max), hielo = TIPOS.indexOf('hielo')
  for (let k = 0; k < L * L; k++) if (alto[k] - llano[k] > 5 && tipo[k] !== hielo) { let j = k; for (const d of [3, -3, 3 * L, -3 * L, 5, -5]) if (alto[k + d] !== undefined && Math.abs(alto[k + d] - llano[k]) < 3) { j = k + d; break } alto[k] = llano[k]; tipo[k] = tipo[j]; tono[k] = tono[j] }
}

// ---------- los anillos ----------
const partes = [], cabeza = { mar: MAR - OY, anillos: [], provisional: faltan.length > 0 }, q565 = (r, g, b) => ((r + 4) >> 3 > 31 ? 31 : (r + 4) >> 3) << 11 | ((g + 2) >> 2 > 63 ? 63 : (g + 2) >> 2) << 5 | ((b + 4) >> 3 > 31 ? 31 : (b + 4) >> 3)
for (const [s, r] of ANILLOS) {
  const n = 2 * (r / s + BORDE), N = n * n, A = new Int16Array(N), W = new Int16Array(N).fill(NADA), C = new Uint16Array(N), T = new Uint8Array(N), B = new Uint8Array(N), F = new Uint16Array(N), cuenta = new Uint16Array(TIPOS.length)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x0 = (i - n / 2) * s + M, z0 = (j - n / 2) * s + M, k = j * n + i, c = [0, 0, 0], h = [0, 0, 0]; let a = 0, w = 0, nw = 0, b = 0, nb = 0; cuenta.fill(0)
    for (let z = z0; z < z0 + s; z++) for (let x = x0; x < x0 + s; x++) { const q = z * L + x, p = colores[tono[q]] || [126, 126, 126]; a += alto[q] === NADA ? 0 : alto[q]; cuenta[tipo[q]]++; for (let e = 0; e < 3; e++) c[e] += p[e] ** 2; if (agua[q] !== NADA) { w += agua[q]; nw++ } else if (copa[q] !== NADA) { b += copa[q] - alto[q]; nb++; const p = colores[hoja[q]]; for (let e = 0; e < 3; e++) h[e] += p[e] ** 2 } }
    const m = s * s; A[k] = Math.round(a / m * 8); T[k] = cuenta.indexOf(Math.max(...cuenta)); C[k] = q565(...c.map((v) => Math.sqrt(v / m))); if (nw * 2 >= m) W[k] = Math.round(w / nw * 8); else if (nb * 3 >= m) { B[k] = Math.max(1, Math.min(255, Math.round(b / nb))); F[k] = q565(...h.map((v) => Math.sqrt(v / nb))) }
  }
  // cada número, como diferencia con el de su izquierda: así se comprime a menos de la mitad
  const resta = (t) => { const o = new t.constructor(t.length); for (let i = 0; i < t.length; i++) o[i] = i % n ? t[i] - t[i - 1] : t[i]; const b = new Uint8Array(o.buffer); if (t.BYTES_PER_ELEMENT === 1) return b; const p = new Uint8Array(b.length); for (let i = 0; i < o.length; i++) { p[i] = b[i * 2]; p[i + o.length] = b[i * 2 + 1] } return p }
  cabeza.anillos.push({ s, r, n }); partes.push(...[A, W, C, F, T, B].map(resta))
}
const texto = Buffer.from(JSON.stringify(cabeza)), largo = Buffer.alloc(4); largo.writeUInt32LE(texto.length); const b = zlib.gzipSync(Buffer.concat([largo, texto, ...partes]), { level: 9 })
fs.mkdirSync(path.dirname(path.resolve(salida)), { recursive: true }); fs.writeFileSync(salida, b)
console.log(`${path.basename(salida)}: ${(b.length / 1e6).toFixed(2)} MB, radio ${radio}; ${faltan.length ? `faltan ${faltan.join(' ')}, ${(huecos / L / L * 100).toFixed(1)} % en espejo` : 'completo'}`)
