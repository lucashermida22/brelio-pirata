// De un estado de bloque a sus caras, leyendo un paquete de recursos con el formato del juego (blockstates, models/block, textures/block).
// El paquete no está en el repo: se pasa su carpeta. Vale cualquiera con el mismo formato, así que las texturas se pueden cambiar.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

/** PNG de 8 bits o menos → { w, h, d (RGBA) } */
export function png(ruta) {
  const b = fs.readFileSync(ruta), dat = []; let w, h, bits, tipo, pal, tr
  for (let o = 8; o < b.length;) { const n = b.readUInt32BE(o), t = b.toString('latin1', o + 4, o + 8), c = b.subarray(o + 8, o + 8 + n); o += 12 + n; if (t === 'IHDR') { w = c.readUInt32BE(0); h = c.readUInt32BE(4); bits = c[8]; tipo = c[9]; if (c[12] || bits > 8) throw Error('PNG no admitido: ' + ruta) } else if (t === 'PLTE') pal = c; else if (t === 'tRNS') tr = c; else if (t === 'IDAT') dat.push(c) }
  const q = zlib.inflateSync(Buffer.concat(dat)), can = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[tipo], paso = Math.ceil(w * can * bits / 8), bp = Math.max(1, can * bits >> 3), d = new Uint8Array(w * h * 4); let ant = new Uint8Array(paso)
  for (let y = 0; y < h; y++) {
    const f = q[y * (paso + 1)], l = Uint8Array.from(q.subarray(y * (paso + 1) + 1, (y + 1) * (paso + 1)))
    for (let i = 0; i < paso; i++) { const a = i >= bp ? l[i - bp] : 0, u = ant[i], c = i >= bp ? ant[i - bp] : 0; let p = 0; if (f === 1) p = a; else if (f === 2) p = u; else if (f === 3) p = a + u >> 1; else if (f === 4) { const e = a + u - c, x = Math.abs(e - a), y2 = Math.abs(e - u), z = Math.abs(e - c); p = x <= y2 && x <= z ? a : y2 <= z ? u : c } l[i] += p }
    for (let x = 0; x < w; x++) {
      const v = k => bits === 8 ? l[x * can + k] : l[x * bits >> 3] >> 8 - bits - (x * bits & 7) & (1 << bits) - 1, o = (y * w + x) * 4, e = 255 / ((1 << bits) - 1)
      if (tipo === 3) { const i = v(0); d.set([pal[i * 3], pal[i * 3 + 1], pal[i * 3 + 2], tr && i < tr.length ? tr[i] : 255], o) }
      else if (tipo === 0 || tipo === 4) { const g = v(0); d.set([g * e, g * e, g * e, tipo === 4 ? v(1) : tr && g === tr.readUInt16BE(0) ? 0 : 255], o) }
      else d.set([v(0), v(1), v(2), tipo === 6 ? v(3) : 255], o)
    }
    ant = l
  }
  return { w, h, d }
}

const corto = s => s.replace(/^minecraft:/, '')
export const DIRS = { down: 0, up: 1, north: 2, south: 3, west: 4, east: 5 }
export const NORMAL = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]]
const ESQ = { down: '001 000 100 101', up: '010 011 111 110', north: '110 100 000 010', south: '011 001 101 111', west: '010 000 001 011', east: '111 101 100 110' }
const plana = (d, [x, y, z]) => d === 0 ? [x, 16 - z] : d === 1 ? [x, z] : d === 2 ? [16 - x, 16 - y] : d === 3 ? [x, 16 - y] : d === 4 ? [z, 16 - y] : [16 - z, 16 - y]
const cual = n => { let m = 0, r = 0; NORMAL.forEach((q, i) => { const v = q[0] * n[0] + q[1] * n[1] + q[2] * n[2]; if (v > m + 1e-4) { m = v; r = i } }); return r }
const caja = (from, to, texture, tintindex) => ({ from, to, faces: Object.fromEntries(Object.keys(DIRS).map(d => [d, { texture, tintindex }])) })

export class Recursos {
  constructor(raiz) {
    this.raiz = fs.existsSync(path.join(raiz, 'assets/minecraft')) ? path.join(raiz, 'assets/minecraft') : raiz
    this.nombres = fs.readdirSync(path.join(this.raiz, 'textures/block')).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4)).sort()
    this.capa = new Map(this.nombres.map((n, i) => [n, i])); this.memo = new Map(); this.modelos = new Map(); this.clase = new Map()
  }
  json(r) { try { return JSON.parse(fs.readFileSync(path.join(this.raiz, r + '.json'), 'utf8')) } catch { return null } }
  textura(n) { return png(path.join(this.raiz, 'textures/block', n + '.png')) }
  /** Las capas a 16 × 16 en RGBA, una detrás de otra (el primer fotograma de las animadas). */
  capas() {
    const r = new Uint8Array(this.nombres.length * 1024)
    this.nombres.forEach((n, i) => { const { w, d } = this.textura(n), k = w / 16; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const o = (Math.floor(y * k) * w + Math.floor(x * k)) * 4; r.set(d.subarray(o, o + 4), i * 1024 + (y * 16 + x) * 4) } }); return r
  }
  /** 0 maciza, 1 con agujeros, 2 transparente */
  hueco(n) { let v = this.clase.get(n); if (v === undefined) { v = 0; try { const { w, d } = this.textura(n); for (let i = 3; i < w * w * 4; i += 4) { if (d[i] > 12 && d[i] < 243) { v = 2; break } if (d[i] <= 12) v = 1 } } catch {} this.clase.set(n, v) } return v }
  modelo(nom) {
    nom = corto(nom); let m = this.modelos.get(nom); if (m) return m
    const j = this.json('models/' + nom) || {}, p = j.parent && !/builtin/.test(j.parent) ? this.modelo(j.parent) : { textures: {}, elements: null }
    m = { textures: { ...p.textures, ...j.textures }, elements: j.elements || p.elements }; this.modelos.set(nom, m); return m
  }
  partes(n, p, az) {      // [{ model, x, y, uvlock }]
    const b = this.json('blockstates/' + n); if (!b) return null
    const uno = v => { if (!Array.isArray(v)) return v; const t = v.reduce((s, q) => s + (q.weight || 1), 0); let k = az * t; for (const q of v) if ((k -= q.weight || 1) < 0) return q; return v[0] }
    if (b.variants) { for (const [k, v] of Object.entries(b.variants)) if (!k || k.split(',').every(q => { const [a, c] = q.split('='); return p[a] === undefined || p[a] === c })) return [uno(v)]; return [uno(Object.values(b.variants)[0])] }
    const va = w => !w ? true : w.OR ? w.OR.some(va) : w.AND ? w.AND.every(va) : Object.entries(w).every(([k, v]) => String(v).split('|').includes(p[k]))
    return (b.multipart || []).filter(q => va(q.when)).map(q => uno(q.apply))
  }
  /** Caras de un estado: [{ p (origen), u, v (lados, en bloques), uv: [u0, v0, u1, v1], cruza, capa, hueco, tinte, dir, tapa (dirección en la que la tapa el vecino o -1) }] */
  caras(estado, az = 0) {
    const clave = estado + '#' + Math.floor(az * 4); let r = this.memo.get(clave); if (r) return r
    const [n, ps] = estado.split('|'), p = Object.fromEntries((ps || '').split(',').filter(Boolean).map(q => q.split('='))); r = []; this.memo.set(clave, r)
    let partes = this.partes(n, p, az), cambia = null
    if (!partes) {      // bloque más nuevo que el paquete: el que más se le parece
      const m = /^(.*)_(stairs|slab|wall|fence|leaves)$/.exec(n); if (!m) { partes = this.partes('stone', {}, 0); this.falta = (this.falta || new Set()).add(n) }
      else { cambia = m[2] === 'leaves' ? 'oak_leaves' : [m[1], m[1] + '_planks', m[1] + '_block', m[1] + 's'].find(q => this.capa.has(q)) || 'stone'; partes = this.partes({ stairs: 'oak_stairs', slab: 'oak_slab', wall: 'cobblestone_wall', fence: 'oak_fence', leaves: 'oak_leaves' }[m[2]], p, az) }
    }
    const raro = this.aMano(n, p)
    for (const parte of raro ? [{ raro, y: { east: 90, south: 180, west: 270 }[p.facing] || 0 }] : partes) {
      const m = parte.raro ? { textures: {}, elements: parte.raro } : this.modelo(parte.model)
      const tex = t => { for (let i = 0; i < 9 && t && String(t.sprite || t)[0] === '#'; i++) t = m.textures[String(t.sprite || t).slice(1)]; const s = corto(String(t?.sprite || t || 'missing')).replace(/^block\//, ''); return [cambia || s, !!t?.force_translucent] }
      const gx = (parte.x || 0) / 90, gy = (parte.y || 0) / 90
      const gira = ([x, y, z]) => { for (let i = 0; i < gx; i++) [y, z] = [z, -y]; for (let i = 0; i < gy; i++) [x, z] = [-z, x]; return [x, y, z] }, punto = q => gira(q.map(v => v - 8)).map(v => v + 8)
      for (const e of m.elements || []) for (const [dn, f] of Object.entries(e.faces)) {
        const d = DIRS[dn], [nom, fuerza] = tex(f.texture), capa = this.capa.get(nom); if (capa === undefined) continue
        let q = ESQ[dn].split(' ').map(s => [0, 1, 2].map(i => (s[i] === '1' ? e.to : e.from)[i]))
        const a = plana(d, q[0]), c = plana(d, q[2]), [u1, v1, u2, v2] = f.uv || [a[0], a[1], c[0], c[1]], rot = (f.rotation || 0) / 90; let uv = [0, 1, 2, 3].map(i => [[u1, v1], [u1, v2], [u2, v2], [u2, v1]][(i + rot) % 4])
        if (e.rotation) {
          const o = e.rotation.origin || [8, 8, 8], ejes = e.rotation.axis ? [[e.rotation.axis, e.rotation.angle]] : ['x', 'y', 'z'].map(k => [k, e.rotation[k] || 0])
          for (const [eje, an] of ejes) { if (!an) continue; const i = 'xyz'.indexOf(eje), j = (i + 1) % 3, k = (i + 2) % 3, s = Math.sin(an * Math.PI / 180), co = Math.cos(an * Math.PI / 180), z = e.rotation.rescale ? 1 / Math.max(Math.abs(co), Math.abs(s)) : 1; q = q.map(v => { const r2 = [...v], y = (v[j] - o[j]) * z, w = (v[k] - o[k]) * z; r2[j] = o[j] + y * co - w * s; r2[k] = o[k] + y * s + w * co; return r2 }) }
        }
        q = q.map(punto); const l1 = [0, 1, 2].map(i => q[3][i] - q[0][i]), l2 = [0, 1, 2].map(i => q[1][i] - q[0][i]), nor = [l2[1] * l1[2] - l2[2] * l1[1], l2[2] * l1[0] - l2[0] * l1[2], l2[0] * l1[1] - l2[1] * l1[0]], dir = cual(nor)
        if (parte.uvlock && !e.rotation) uv = q.map(v => plana(dir, v))
        const hueco = fuerza ? 2 : this.hueco(nom), tapa = f.cullface ? cual(gira(NORMAL[DIRS[f.cullface === 'bottom' ? 'down' : f.cullface] ?? d])) : -1, recta = Math.max(...nor.map(Math.abs)) > .999 * Math.hypot(...nor)
        const eje = dir >> 1 === 0 ? 1 : dir >> 1 === 1 ? 2 : 0, borde = recta && Math.abs(q[0][eje] - (dir & 1 ? 16 : 0)) < .01, llena = borde && Math.abs(Math.hypot(...nor) - 256) < 1
        r.push({ p: q[0].map(v => v / 16), u: l1.map(v => v / 16), v: l2.map(v => v / 16), uv: [uv[0][0], uv[0][1], uv[2][0], uv[2][1]], cruza: Math.abs(uv[3][0] - uv[0][0]) < 1e-3 && Math.abs(uv[1][0] - uv[0][0]) > 1e-3 ? 1 : 0, capa, hueco, tinte: f.tintindex ?? -1, dir, tapa, recta, llena, sombra: e.shade !== false, luz: e.light_emission || 0 })
      }
    }
    return r
  }
  aMano(n, p) {      // los que el juego dibuja aparte, con cajas
    if (/^(trapped_|ender_)?chest$|copper_chest$/.test(n)) { const t = n === 'ender_chest' ? 'obsidian' : /copper/.test(n) ? 'copper_block' : 'spruce_planks', iz = p.type === 'left' ? 1 : 0, de = p.type === 'right' ? 1 : 0; return [caja([1 - de, 0, 1], [15 + iz, 14, 15], t), caja([de ? -1 : iz ? 15 : 7, 7, 0], [de ? 1 : iz ? 17 : 9, 11, 1], 'iron_block')] }
    if (/shulker_box$/.test(n)) return [caja([0, 0, 0], [16, 16, 16], n)]
    if (/_wall_banner$/.test(n)) return [caja([1, -12, 14.5], [15, 14, 15.5], n.replace('_wall_banner', '_wool'))]
    if (/_banner$/.test(n)) return [caja([7.3, 0, 7.3], [8.7, 28, 8.7], 'oak_planks'), caja([1, 2, 6.3], [15, 28, 7.3], n.replace('_banner', '_wool'))]
    if (/(_skull|_head)$/.test(n) && !/piston/.test(n)) return [caja(/wall/.test(n) ? [4, 4, 8] : [4, 0, 4], /wall/.test(n) ? [12, 12, 16] : [12, 8, 12], /wither/.test(n) ? 'coal_block' : /creeper/.test(n) ? 'lime_concrete' : /zombie/.test(n) ? 'green_terracotta' : /player/.test(n) ? 'brown_terracotta' : 'bone_block_side')]
    if (n === 'decorated_pot') return [caja([1, 0, 1], [15, 16, 15], 'terracotta'), caja([5, 16, 5], [11, 20, 11], 'terracotta')]
    if (n === 'conduit') return [caja([5, 5, 5], [11, 11, 11], 'prismarine')]
    return null
  }
}

const CON_LUZ = [[/froglight$|^(glowstone|sea_lantern|shroomlight|lava|fire|jack_o_lantern|lantern|beacon|end_portal)$/, 15], [/copper_lantern$/, 15], [/^(torch|wall_torch|end_rod|copper_torch|copper_wall_torch)$/, 14], [/^nether_portal$/, 11], [/^(soul_\w*torch|soul_lantern|soul_fire|crying_obsidian)$/, 10], [/^(redstone_torch|redstone_wall_torch)$/, 7], [/^glow_lichen$/, 7], [/^(magma_block)$/, 3], [/^amethyst_cluster$/, 5]]
export function luz(estado) {
  const n = estado.split('|')[0]
  if (/^redstone_(wall_)?torch$/.test(n) && /lit=false/.test(estado)) return 0
  for (const [r, v] of CON_LUZ) if (r.test(n)) return v
  if (/lit=true/.test(estado)) return /candle/.test(n) ? 3 * +(/candles=(\d)/.exec(estado)?.[1] || 1) : /furnace|smoker/.test(n) ? 13 : /soul/.test(n) ? 10 : /_ore$/.test(n) ? 9 : 15
  if (/berries=true/.test(estado)) return 14
  if (n === 'sea_pickle' && !/waterlogged=false/.test(estado)) return 3 + 3 * +(/pickles=(\d)/.exec(estado)?.[1] || 1)
  return 0
}
