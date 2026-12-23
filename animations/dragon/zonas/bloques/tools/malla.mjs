#!/usr/bin/env node
// Convierte un trozo del mundo en mallas para volar por él (volar.html).
//   node malla.mjs <carpeta del mundo> <carpeta de recursos> <salida> --centro x,z [--radio r] [--dim normal|nether] [--alto y0,y1]
//   node malla.mjs <carpeta del mundo> <carpeta de recursos> <salida> --sitios sitios.json [--radio r] [--dim …]
// sitios.json: [{ nombre, dim, desde: [x, y, z], hacia: [x, y, z], f }]; hace el mundo alrededor de cada uno y la página les pone un botón.
//   … --parche parche.json --nombre plano3   cambia bloques y rehace solo las losas tocadas, sin pisar las de siempre: [[x0, y0, z0, x1, y1, z1, estado], …]
// La salida lleva las texturas del paquete y vuestro mundo: no va al repo.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { regiones, region, trozo } from './mundo-java.mjs'
import { NORMAL, Recursos, luz } from './modelos.mjs'

const T = 128, MG = 16, GR = 32, CARA = 32      // losa, margen para la luz, grupo que se dibuja junto y bytes por cara
// clima de cada bioma (temperatura, humedad) para el color de la hierba; o los colores puestos a mano
const CLIMA = { plains: [.8, .4], sunflower_plains: [.8, .4], beach: [.8, .4], snowy_plains: [0, .5], ice_spikes: [0, .5], desert: [2, 0], forest: [.7, .8], flower_forest: [.7, .8], birch_forest: [.6, .6], old_growth_birch_forest: [.6, .6], dark_forest: [.7, .8], pale_garden: [.7, .8], taiga: [.25, .8], snowy_taiga: [-.5, .4], old_growth_pine_taiga: [.3, .8], old_growth_spruce_taiga: [.25, .8], savanna: [2, 0], savanna_plateau: [2, 0], windswept_savanna: [2, 0], windswept_hills: [.2, .3], windswept_gravelly_hills: [.2, .3], windswept_forest: [.2, .3], jungle: [.95, .9], sparse_jungle: [.95, .8], bamboo_jungle: [.95, .9], meadow: [.5, .8], cherry_grove: [.5, .8], grove: [-.2, .8], snowy_slopes: [-.3, .9], frozen_peaks: [-.7, .9], jagged_peaks: [-.7, .9], stony_peaks: [1, .3], mushroom_fields: [.9, 1], badlands: [2, 0], wooded_badlands: [2, 0], eroded_badlands: [2, 0], swamp: [.8, .9], mangrove_swamp: [.8, .9], stony_shore: [.2, .3], lush_caves: [.5, .5] }
const FIJA = { swamp: ['6a7039', '6a7039', '617b64'], mangrove_swamp: ['6a7039', '8db127', '3a7a6a'], cherry_grove: ['b6db61', 'b6db61', '5db7ef'], badlands: ['90814d', '9e814d'], wooded_badlands: ['90814d', '9e814d'], eroded_badlands: ['90814d', '9e814d'], pale_garden: ['778272', '878d76', '76889d'], meadow: [, , '0e4ecf'], warm_ocean: [, , '43d5ee'], lukewarm_ocean: [, , '45adf2'], cold_ocean: [, , '3d57d6'], frozen_ocean: [, , '3938c9'], frozen_river: [, , '3938c9'] }
const TINTADAS = /^(grass_block|short_grass|tall_grass|grass|fern|large_fern|potted_fern|bush|sugar_cane|vine|water|bubble_column|water_cauldron|pink_petals|wildflowers|(oak|jungle|acacia|dark_oak|mangrove)_leaves)$/
// color de la luz de cada bloque que alumbra; el resto, cálida como una antorcha
const LUCES = [[/ochre_froglight|glowstone/, 'ffc878'], [/verdant_froglight/, 'b4ff9a'], [/pearlescent_froglight/, 'ffb0f0'], [/^soul|crying/, '40d0ff'], [/^redstone|_ore$/, 'ff3018'], [/lava|magma|fire$/, 'ff7024'], [/sea_lantern|beacon|conduit/, 'a8ecff'], [/end_rod|end_portal/, 'ffeaff'], [/portal/, 'a040ff'], [/shroomlight|jack_o/, 'ff9a4c'], [/glow_lichen|sea_pickle|copper_(wall_)?torch|copper_lantern/, '8cffb0'], [/amethyst/, 'd090ff'], [/./, 'ffa85c']]
const LISO = /ice$|glass|^(iron|gold|diamond|emerald|lapis|quartz|netherite|copper|cut_copper|amethyst)_?(block)?|polished_|smooth_quartz|quartz_|waxed_|copper|_glazed_|prismarine|obsidian/
const hex = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)), az3 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 }

const TONO = LUCES.map(q => { const [r, g, b] = hex(q[1]); return r >> 3 << 11 | g >> 2 << 5 | b >> 3 })
class Mallador {
  constructor({ recursos, dim, y0, y1, ficheros, todo, parche }) {
    Object.assign(this, { dim, y0, ny: y1 - y0, ficheros, todo, parche }); this.r = new Recursos(recursos); this.est = [null]; this.num = new Map()
    const cm = n => { try { return png2(this.r, n) } catch { return null } }; this.cm = { hierba: cm('grass'), hoja: cm('foliage') }; this.colores = new Map()
    this.agua = this.r.capa.get('water_still'); this.lava = this.r.capa.get('lava_still')
  }
  // lo que hay que saber de cada estado
  estado(e) {
    let i = this.num.get(e); if (i !== undefined) return i
    const n = e.split('|')[0]; if (/^((cave_|void_)?air|barrier|light|structure_void|moving_piston)$/.test(n)) { this.num.set(e, 0); return 0 }
    const c = this.r.caras(e, 0); let tapa = 0; for (const f of c) if (f.llena && !f.hueco) tapa |= 1 << f.dir
    const agua = /^(water|bubble_column|seagrass|tall_seagrass|kelp|kelp_plant)$/.test(n) || /waterlogged=true/.test(e), niv = n === 'water' || n === 'lava' ? +(/level=(\d+)/.exec(e)?.[1] || 0) : 0
    i = this.est.length; this.est.push({ e, n, tapa, macizo: tapa === 63, luz: luz(e), agua, lava: n === 'lava', alto: niv >= 8 ? 1 : (8 - niv) / 9, frena: agua || /leaves|cobweb|ice$/.test(n) ? 1 : 0, liquido: n === 'water' || n === 'lava' || n === 'bubble_column', igual: /glass|ice$|slime|honey|portal|grate/.test(n), hoja: /leaves$/.test(n), liso: LISO.test(n), tono: LUCES.findIndex(q => q[0].test(n)), planta: c.length && c.every(f => !f.recta), corre: /grass$|fern|poppy|dandelion|tulip|orchid|allium|bluet|daisy|cornflower|lily_of|bush$|roots$|fungus|eyeblossom/.test(n), varia: /^(grass_block|dirt|stone|sand|netherrack|bedrock|deepslate|podzol|coarse_dirt|red_sand|dirt_path|lily_pad|pink_petals|wildflowers|leaf_litter|\w+_leaves)$/.test(n) })
    this.num.set(e, i); return i
  }
  color(bio, que) {      // 0 hierba, 1 hoja, 2 agua
    const k = bio + que; let c = this.colores.get(k); if (c) return c
    const f = FIJA[bio]?.[que]; if (f) c = hex(f); else if (que === 2) c = hex('3f76e4')
    else { const [t0, h0] = CLIMA[bio] || [.8, .4], t = Math.min(1, Math.max(0, t0)), h = Math.min(1, Math.max(0, h0)) * t, m = this.cm[que ? 'hoja' : 'hierba'], o = m ? ((Math.floor((1 - h) * 255) * 256 + Math.floor((1 - t) * 255)) * 4) : 0; c = m ? [...m.d.subarray(o, o + 3)] : hex(que ? '59ae30' : '91bd59'); if (bio === 'dark_forest' && !que) c = [(c[0] + 0x28) >> 1, (c[1] + 0x34) >> 1, (c[2] + 0x0a) >> 1] }
    this.colores.set(k, c); return c
  }
  tinte(s, idx, x, y, z) {
    if (idx < 0) return [255, 255, 255]
    const { n } = s; if (n === 'spruce_leaves') return hex('619961'); if (n === 'birch_leaves') return hex('80a755'); if (n === 'lily_pad') return hex('208030'); if (n === 'redstone_wire') return hex('b00000'); if (/stem$/.test(n)) return hex('a0c020'); if (n === 'orange_poplar_leaves') return hex('e08a30'); if (/poplar_leaves/.test(n)) return hex('d8b23a'); if (n === 'leaf_litter') return hex('a5744a')
    if (/pink_petals|wildflowers/.test(n) && idx === 0) return [255, 255, 255]
    if (!TINTADAS.test(n)) return [255, 255, 255]      // cerezo, roble pálido, azalea…: el modelo lo pide, pero el juego no las tiñe
    return this.media(/leaves$|^vine$/.test(n) ? 1 : /water|cauldron/.test(n) ? 2 : 0, x, y, z)
  }
  media(que, x, y, z) { const r = [0, 0, 0]; for (const [a, b] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) { const c = this.color(this.bioma(x + a, y, z + b), que); for (let i = 0; i < 3; i++) r[i] += c[i] / 5 } return r }
  bioma(x, y, z) { const q = Math.min(this.nb - 1, Math.max(0, x >> 2)), w = Math.min(this.nb - 1, Math.max(0, z >> 2)); return this.bio[((y >> 2) * this.nb + w) * this.nb + q] || 'plains' }

  losa(X, Z) {
    const W = T + 2 * MG, H = this.ny, { y0, est } = this, ox = X - MG, oz = Z - MG, g = new Uint16Array(W * W * H); this.nb = W >> 2; this.bio = new Array(this.nb * this.nb * (H >> 2)); let hay = 0
    for (const f of this.ficheros) { if (f.rx * 512 >= ox + W || f.rx * 512 + 512 <= ox || f.rz * 512 >= oz + W || f.rz * 512 + 512 <= oz) continue
      region(f.ruta, (cx, cz) => cx * 16 >= ox && cx * 16 < ox + W && cz * 16 >= oz && cz * 16 < oz + W, (cx, cz, b) => {
        const t = trozo(b, false, true); if (!t) return; hay++; const bx = cx * 16 - ox, bz = cz * 16 - oz
        for (const q of t.secciones) {
          const by = q.y * 16 - y0; if (by <= -16 || by >= H) continue
          if (q.bio) for (let i = 0; i < 64; i++) { const y = by + (i >> 4) * 4; if (y >= 0 && y < H) this.bio[((y >> 2) * this.nb + (bz >> 2) + (i >> 2 & 3)) * this.nb + (bx >> 2) + (i & 3)] = q.bio[i] }
          const m = q.pal.map(e => this.estado(e)); if (!m.some(v => v)) continue
          for (let i = 0; i < 4096; i++) { const y = by + (i >> 8); if (y >= 0 && y < H) g[(y * W + bz + (i >> 4 & 15)) * W + bx + (i & 15)] = m[q.de(i)] }
        }
      }) }
    if (!hay) return null
    for (const [ax, ay, az, bx, by, bz, e] of this.parche || []) { const v = this.estado(e); for (let y = Math.max(ay - y0, 0); y <= Math.min(by - y0, H - 1); y++) for (let z = Math.max(az - oz, 0); z <= Math.min(bz - oz, W - 1); z++) for (let x = Math.max(ax - ox, 0); x <= Math.min(bx - ox, W - 1); x++) g[(y * W + z) * W + x] = v }
    // luz: del cielo hacia abajo y de cada lámpara, perdiendo uno por bloque, como en el juego
    const N = g.length, PY = W * W, cielo = new Uint8Array(N), lamp = new Uint8Array(N), tono = new Uint8Array(N), mac = new Uint8Array(est.length), fre = new Uint8Array(est.length), luc = new Uint8Array(est.length)
    est.forEach((s, i) => { if (s) { mac[i] = s.macizo ? 1 : 0; fre[i] = s.frena; luc[i] = s.luz } })
    const cola = new Int32Array(N * 2), llena = (L, n) => { let i = 0; const M = cola.length; while (i !== n) { const c = cola[i]; i = (i + 1) % M; const v = L[c]; if (v < 2) continue; const x = c % W, r = c - x, z = r / W % W, y = Math.floor(c / PY); for (let d = 0; d < 6; d++) { let k; if (d === 0) { if (!y) continue; k = c - PY } else if (d === 1) { if (y === H - 1) continue; k = c + PY } else if (d === 2) { if (!z) continue; k = c - W } else if (d === 3) { if (z === W - 1) continue; k = c + W } else if (d === 4) { if (!x) continue; k = c - 1 } else { if (x === W - 1) continue; k = c + 1 } const e = g[k]; if (mac[e]) continue; const w = v - 1 - fre[e]; if (w > L[k]) { L[k] = w; if (L === lamp) tono[k] = tono[c]; cola[n] = k; n = (n + 1) % M } } } }
    let n = 0
    if (this.dim === 'normal') {
      const pie = new Int32Array(PY)
      for (let c = 0; c < PY; c++) { let v = 15, y = H - 1; for (; y >= 0; y--) { const k = y * PY + c, e = g[k]; if (mac[e]) break; v -= fre[e]; if (v <= 0) break; cielo[k] = v } pie[c] = y }
      for (let c = 0; c < PY; c++) { const x = c % W, z = (c - x) / W; let h = pie[c] + 1; for (const v of [x ? c - 1 : c, x < W - 1 ? c + 1 : c, z ? c - W : c, z < W - 1 ? c + W : c]) h = Math.max(h, pie[v] + 1); h = Math.min(H - 1, h + 1); for (let y = Math.max(0, pie[c] + 1); y <= h; y++) { cola[n++] = y * PY + c } }
      llena(cielo, n)
    }
    n = 0; for (let k = 0; k < N; k++) if (luc[g[k]]) { lamp[k] = luc[g[k]]; tono[k] = est[g[k]].tono; cola[n++] = k } llena(lamp, n)

    // caras
    const fondo = Math.max(0, 40 - y0), grupos = [], est0 = { macizo: false, tapa: 0 }, S = i => est[i] || est0, PASO = [-PY, PY, -W, W, -1, 1]
    for (let gz = 0; gz < T; gz += GR) for (let gx = 0; gx < T; gx += GR) {
      let cap = 4096, bufs = [Buffer.alloc(cap * CARA), Buffer.alloc(cap * CARA)], cu = [0, 0], cub = [], a0 = H, a1 = 0
      const pon = (cx, y, cz, p, u, v, uv, capa, col, fl, pase, dir, recta, propia, dentro) => {
        if (cu[pase] * CARA >= bufs[pase].length) bufs[pase] = Buffer.concat([bufs[pase], Buffer.alloc(bufs[pase].length)])
        const b = bufs[pase], o = cu[pase] * CARA, L = [0, 0, 0, 0], A = [255, 255, 255, 255], nn = NORMAL[dir], ej = dir < 2 ? 1 : dir < 4 ? 2 : 0; let algo = this.todo ? 1 : 0, ml = 0, mt = 0
        if (!recta || propia) { const k = (y * W + cz) * W + cx; L.fill(cielo[k] << 4 | lamp[k]); mt = tono[k]; if (cielo[k] || lamp[k] && y >= fondo) algo = 1 }
        else for (let i = 0; i < 4; i++) {
          const q = [cx, y, cz].map((c, j) => c + p[j] + (i === 1 || i === 3 ? u[j] : 0) + (i > 1 ? v[j] : 0)), capa2 = Math.floor(q[ej] + nn[ej] * .49), j1 = (ej + 1) % 3, j2 = (ej + 2) % 3, f1 = q[j1] - .5, f2 = q[j2] - .5, b1 = Math.floor(f1 + 1e-4), b2 = Math.floor(f2 + 1e-4), w1 = Math.max(0, f1 - b1), w2 = Math.max(0, f2 - b2); let s = 0, l = 0, w = 0, tapado = 0
          for (let h = 0; h < 4; h++) { const pe = (h & 1 ? w1 : 1 - w1) * (h & 2 ? w2 : 1 - w2); if (pe < .001) continue; const t = [0, 0, 0]; t[ej] = capa2; t[j1] = b1 + (h & 1); t[j2] = b2 + (h >> 1); if (t[1] >= H) { s += 15 * pe; w += pe; continue } if (t[1] < 0) { tapado += pe; continue } const k = (t[1] * W + t[2]) * W + t[0]; if (mac[g[k]]) { tapado += pe; continue } s += cielo[k] * pe; l += lamp[k] * pe; if (lamp[k] > ml) { ml = lamp[k]; mt = tono[k] } w += pe }
          if (w > 0) { s /= w; l /= w } if (s > .3 || l > .3 && y >= fondo) algo = 1
          L[i] = Math.round(s) << 4 | Math.round(l); A[i] = Math.round(255 * (1 - tapado * .8))
        }
        if (!algo) return
        for (let i = 0; i < 3; i++) { b.writeInt16LE(Math.round((p[i] + [cx - MG - gx, y + y0, cz - MG - gz][i]) * 64), o + i * 2); b.writeInt8(Math.max(-127, Math.min(127, Math.round(u[i] * 64))), o + 6 + i); b.writeInt8(Math.max(-127, Math.min(127, Math.round(v[i] * 64))), o + 9 + i); b[o + 18 + i] = col[i]; }
        for (let i = 0; i < 4; i++) { b[o + 12 + i] = Math.max(0, Math.min(255, Math.round(uv[i] * 8))); b[o + 22 + i] = L[i]; b[o + 26 + i] = A[i] }
        b.writeUInt16LE(TONO[mt], o + 30); b.writeUInt16LE(capa, o + 16); b[o + 21] = fl; if (!pase) cub.push(dentro ? 8 : fl & 8 ? 7 : recta ? dir : 6); cu[pase]++; if (y < a0) a0 = y; if (y > a1) a1 = y
      }
      for (let y = 0; y < H; y++) for (let z = MG + gz; z < MG + gz + GR; z++) for (let x = MG + gx; x < MG + gx + GR; x++) {
        const k = (y * W + z) * W + x, i = g[k]; if (!i) continue; const s = est[i], ve = d => d === 0 && !y ? est0 : d === 1 && y === H - 1 ? est0 : S(g[k + PASO[d]])
        if (s.macizo) { let t = 1; for (let d = 0; d < 6 && t; d++) if (!(ve(d).tapa >> (d ^ 1) & 1)) t = 0; if (t || y === 0 && ve(1).macizo) continue }
        if (s.agua || s.lava) {      // líquidos: superficie y lados
          const mio = q => s.lava ? q.lava : q.agua, arr = mio(ve(1)), h = arr ? 1 : s.liquido ? s.alto : 8 / 9, col = s.lava ? [255, 255, 255] : this.media(2, x, y, z), capa = s.lava ? this.lava : this.agua, fl = s.lava ? 2 : 4, pase = s.lava ? 0 : 1
          if (!arr && !(ve(1).tapa & 1 && h === 1)) pon(x, y, z, [0, h, 0], [1, 0, 0], [0, 0, 1], [0, 0, 16, 16], capa, col, fl, pase, 1, true, true)
          for (const [d, p, u] of [[2, [1, h, 0], [-1, 0, 0]], [3, [0, h, 1], [1, 0, 0]], [4, [0, h, 0], [0, 0, 1]], [5, [1, h, 1], [0, 0, -1]]]) { const q = ve(d); if (mio(q) || q.tapa >> (d ^ 1) & 1 || s.tapa >> d & 1) continue; pon(x, y, z, p, u, [0, -h, 0], [0, 16 - h * 16, 16, 16], capa, col, fl, pase, d, true, true) }
          if (s.liquido) continue
        }
        const az = s.varia ? az3(x + ox, y + y0, z + oz) : 0, dx = s.corre ? (az3(x + ox, 7, z + oz) - .5) * .5 : 0, dz = s.corre ? (az3(x + ox, 11, z + oz) - .5) * .5 : 0
        for (const f of this.r.caras(s.e, az)) {
          let dentro = false
          if (f.tapa >= 0) { const q = ve(f.tapa); if (q.tapa >> (f.tapa ^ 1) & 1 || s.igual && q.n === s.n || s.hoja && q.hoja && !(cielo[k] > 9)) continue; dentro = s.hoja && q.hoja }
          pon(x, y, z, dx || dz ? [f.p[0] + dx, f.p[1], f.p[2] + dz] : f.p, f.u, f.v, f.uv, f.capa, this.tinte(s, f.tinte, x, y, z), f.cruza | (s.luz >= 7 ? 2 : 0) | (s.planta ? 8 : 0) | (s.hoja ? 16 : 0) | (f.hueco ? 32 : 0) | (s.liso ? 64 : 0), f.hueco === 2 ? 1 : 0, f.dir, f.recta, false, dentro)
        }
      }
      const orden = Array.from({ length: 9 }, () => []); cub.forEach((q, i) => orden[q].push(i)); const op = Buffer.alloc(cu[0] * CARA); let po = 0; for (const i of orden.flat()) { bufs[0].copy(op, po, i * CARA, i * CARA + CARA); po += CARA }      // por orientación, luego torcidas, plantas y hojas tapadas por hojas: así se salta lo que no se ve
      if (cu[0] + cu[1]) grupos.push({ x: X + gx, z: Z + gz, y0: a0 + y0, y1: a1 + y0 + 1, n: cu[0], nd: orden.map(q => q.length), nt: cu[1], b: Buffer.concat([op, bufs[1].subarray(0, cu[1] * CARA)]) })
    }
    return grupos
  }
}
const png2 = (r, n) => { const f = path.join(r.raiz, 'textures/colormap', n + '.png'); return leePng(f) }
import { png as leePng } from './modelos.mjs'

if (!isMainThread) {
  const m = new Mallador(workerData)
  parentPort.on('message', ({ i, X, Z, sale }) => { try { const g = m.losa(X, Z); if (g?.length) fs.writeFileSync(sale, zlib.gzipSync(Buffer.concat(g.map(q => q.b)), { level: 5 })); parentPort.postMessage({ i, g: g?.map(({ b, ...q }) => q) || [], falta: [...m.r.falta || []] }) } catch (e) { parentPort.postMessage({ i, error: e.stack }) } })
} else {
  const [mundo, recursos, salida, ...op] = process.argv.slice(2), o = {}; for (let i = 0; i < op.length; i++) if (op[i].startsWith('--')) o[op[i].slice(2)] = op[i + 1]?.startsWith('--') || op[i + 1] === undefined ? true : op[++i]
  if (!salida) { console.log('Uso: node malla.mjs <mundo> <recursos> <salida> --centro x,z --radio r [--dim normal|nether] [--alto y0,y1]'); process.exit(1) }
  try { os.setPriority(10) } catch {}
  const parche = o.parche ? JSON.parse(fs.readFileSync(o.parche, 'utf8')) : null, radio = +(o.radio || 256), dim = o.dim || 'normal', sitios = o.sitios ? JSON.parse(fs.readFileSync(o.sitios, 'utf8')) : null, centros = sitios ? sitios.filter(s => (s.dim || 'normal') === dim).map(s => [s.hacia[0], s.hacia[2]]) : [String(o.centro || '0,0').split(',').map(Number)], [y0, y1] = String(o.alto || (dim === 'normal' ? '0,320' : '0,128')).split(',').map(Number)
  const ficheros = regiones(path.resolve(mundo)).filter(d => d.dim === dim).flatMap(d => d.ficheros); fs.mkdirSync(salida, { recursive: true })
  const R = new Recursos(recursos); fs.writeFileSync(path.join(salida, 'texturas.bin'), R.capas())
  if (sitios) fs.writeFileSync(path.join(salida, 'sitios.json'), JSON.stringify(sitios))
  const todas = new Map(), lejos = l => Math.min(...centros.map(([x, z]) => Math.hypot(l.X + T / 2 - x, l.Z + T / 2 - z))); for (const [cx, cz] of centros) for (let Z = Math.floor((cz - radio) / T) * T; Z < cz + radio; Z += T) for (let X = Math.floor((cx - radio) / T) * T; X < cx + radio; X += T) todas.set(X + '_' + Z, { X, Z, sale: path.join(salida, `${dim}_${X}_${Z}.gz`) })
  if (parche) { todas.clear(); for (const [ax, , az, bx, , bz] of parche) for (let Z = Math.floor(az / T) * T; Z <= bz; Z += T) for (let X = Math.floor(ax / T) * T; X <= bx; X += T) todas.set(X + '_' + Z, { X, Z, sale: path.join(salida, `${dim}_${X}_${Z}-${o.nombre || 'parche'}.gz`) }) }
  const losas = [...todas.values()].sort((a, b) => lejos(a) - lejos(b)); const res = [], falta = new Set(), t0 = Date.now(); let sig = 0, van = 0
  await Promise.all(Array.from({ length: Math.min(losas.length, +(o.hilos || Math.max(1, os.cpus().length >> 1))) }, () => new Promise((si, no) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { recursos, dim, y0, y1, ficheros, parche, todo: !!o.todo } }), da = () => sig < losas.length ? w.postMessage({ i: sig, ...losas[sig++] }) : w.terminate().then(si)
    w.on('error', no); w.on('message', m => { van++; if (m.error) console.log('Error en una losa: ' + m.error); else { m.falta.forEach(f => falta.add(f)); if (m.g.length) res[m.i] = { f: path.basename(losas[m.i].sale), g: m.g } } console.log(`${van} de ${losas.length} losas, ${Math.round((Date.now() - t0) / 1000)} s`); da() }); da()
  })))
  const buenas = res.filter(Boolean), caras = buenas.reduce((s, l) => s + l.g.reduce((a, q) => a + q.n + q.nt, 0), 0)
  fs.writeFileSync(path.join(salida, `${parche ? o.nombre || 'parche' : dim}.json`), JSON.stringify({ dim, capas: R.nombres.length, caras, agua: R.capa.get('water_still'), losas: buenas }))
  console.log(`Listo: ${caras} caras, ${(buenas.reduce((s, l) => s + fs.statSync(path.join(salida, l.f)).size, 0) / 1048576).toFixed(1)} MB.${falta.size ? ' Sin modelo: ' + [...falta].join(', ') : ''}`)
}
