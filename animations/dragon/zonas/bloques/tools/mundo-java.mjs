// Lee los trozos de un mundo de Minecraft Java (.mca) sin dependencias. Solo terreno: ni seres, ni cofres, ni jugadores.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const FIJO = { 1: 1, 2: 2, 3: 4, 4: 8, 5: 4, 6: 8 }, POR = { 7: 1, 11: 4, 12: 8 }

class Nbt {
  constructor(b) { this.b = b; this.o = 0 }
  u8() { return this.b[this.o++] }
  texto() { const n = this.b.readUInt16BE(this.o), s = this.b.toString('utf8', this.o + 2, this.o + 2 + n); this.o += 2 + n; return s }
  largo() { const n = this.b.readInt32BE(this.o); this.o += 4; if (n < 0 || n > this.b.length) throw Error('NBT dañado'); return n }
  salta(t, h = 0) {
    if (h > 64) throw Error('NBT demasiado hondo')
    if (FIJO[t]) this.o += FIJO[t]
    else if (t === 8) this.o += 2 + this.b.readUInt16BE(this.o)
    else if (POR[t]) { const n = this.largo(); this.o += n * POR[t] }
    else if (t === 9) {
      const s = this.u8(), n = this.largo()
      if (FIJO[s]) this.o += FIJO[s] * n
      else if (s) for (let i = 0; i < n; i++) this.salta(s, h + 1)
    } else if (t === 10) { for (let s; (s = this.u8());) { this.o += 2 + this.b.readUInt16BE(this.o); this.salta(s, h + 1) } }
    else throw Error('NBT: tipo ' + t)
  }
  // Recorre un compuesto: `fn(clave, tipo)` lee el valor y devuelve true, o no hace nada y se salta.
  campos(fn) { for (let t; (t = this.u8());) { const k = this.texto(), o = this.o; if (fn(k, t) !== true) { this.o = o; this.salta(t) } } }
  lista(fn) { const s = this.u8(), n = this.largo(); for (let i = 0; i < n; i++) fn(s, i) }
  entero(t) { const o = this.o; this.o += FIJO[t]; return t === 1 ? this.b.readInt8(o) : t === 2 ? this.b.readInt16BE(o) : t === 3 ? this.b.readInt32BE(o) : Number(this.b.readBigInt64BE(o)) }
  textos(t, r) {      // todos los textos que haya dentro, en orden
    if (t === 8) r.push(this.texto())
    else if (t === 9) this.lista(s => this.textos(s, r))
    else if (t === 10) this.campos((k, s) => k === 'text' || k === 'extra' || k === '' ? (this.textos(s, r), true) : false)
    else this.salta(t)
  }
}

const llano = s => {      // un renglón de cartel: texto suelto o JSON
  if (!/^[[{"]/.test(s)) return s
  try { const f = v => typeof v === 'string' ? v : Array.isArray(v) ? v.map(f).join('') : v ? (v.text ?? '') + f(v.extra ?? '') : ''; return f(JSON.parse(s)) } catch { return s }
}

function lz4(b) {      // los bloques «LZ4Block» de Java
  const sal = []
  for (let o = 0; o + 21 <= b.length && b.toString('latin1', o, o + 8) === 'LZ4Block';) {
    const modo = b[o + 8] & 0xf0, nc = b.readInt32LE(o + 9), nd = b.readInt32LE(o + 13); o += 21
    if (!nd) break
    const t = b.subarray(o, o + nc); o += nc
    if (modo === 0x10) { sal.push(t); continue }
    const r = Buffer.alloc(nd); let i = 0, p = 0
    const suma = n => { if (n === 15) { let x; do { x = t[i++]; n += x } while (x === 255) } return n }
    while (i < t.length) {
      const k = t[i++], n = suma(k >> 4); t.copy(r, p, i, i + n); i += n; p += n
      if (i >= t.length) break
      const d = t[i] | t[i + 1] << 8; i += 2; const m = suma(k & 15) + 4
      if (!d || d > p || p + m > nd) throw Error('LZ4 dañado')
      for (let q = 0; q < m; q++, p++) r[p] = r[p - d]
    }
    sal.push(r)
  }
  return Buffer.concat(sal)
}

// Los índices de una sección: se leen de uno en uno, sin desempaquetar los 4096 si no hace falta.
class Seccion {
  constructor(y, pal, b, o, n, pisa) { this.y = y; this.pal = pal; this.b = b; this.o = o; this.n = n; this.pisa = pisa; this.bits = Math.max(4, 32 - Math.clz32(pal.length - 1)); this.por = Math.floor(64 / this.bits); this.masc = (1 << this.bits) - 1 }
  // `i` = y·256 + z·16 + x. Cada número de 64 bits son dos de 32: primero el alto.
  de(i) {
    if (!this.n) return 0
    let q, s; const { b, o, bits } = this
    if (this.pisa) { q = i * bits; s = q & 63; q >>= 6 } else { q = Math.floor(i / this.por); s = (i - q * this.por) * bits }
    const pon = o + q * 8, alto = b.readUInt32BE(pon), bajo = b.readUInt32BE(pon + 4)
    let v = s >= 32 ? alto >>> s - 32 : s ? bajo >>> s | alto << 32 - s : bajo
    if (s + bits > 64) v = (v & (1 << 64 - s) - 1) | b.readUInt32BE(pon + 12) << 64 - s
    v &= this.masc; return v < this.pal.length ? v : 0
  }
}

const biomas = (q, b) => { const bits = q.pal.length > 1 ? 32 - Math.clz32(q.pal.length - 1) : 0, por = bits ? Math.floor(64 / bits) : 1; return Array.from({ length: 64 }, (_, i) => bits && q.n ? q.pal[Number(b.readBigUInt64BE(q.o + Math.floor(i / por) * 8) >> BigInt(i % por * bits) & BigInt((1 << bits) - 1))] || q.pal[0] : q.pal[0]) }      // 4 × 4 × 4, en orden y, z, x

const suelo = s => s.startsWith('minecraft:') ? s.slice(10) : s

/** Un trozo: { version, estado, segundos, estructuras, carteles, secciones (de abajo arriba) }, o null si es de antes de la 1.13. */
export function trozo(b, conCarteles, conBiomas) {
  const n = new Nbt(b), r = { version: 0, estado: '', segundos: 0, estructuras: [], carteles: [], secciones: [] }, crudas = []; let viejo = false
  const estructuras = () => n.campos((k, t) => {
    if (!/^references$/i.test(k) || t !== 10) return
    n.campos((k2, t2) => { if (t2 !== 12) return; const l = n.largo(); n.o += l * 8; if (l) r.estructuras.push(suelo(k2).toLowerCase()); return true }); return true
  })
  const seccion = () => {
    let y = 0, pal = null, o = 0, l = 0, bio = null
    const paleta = () => { pal = []; n.lista(s => { let nom = 'air', p = ''; if (s === 8) { pal.push(suelo(n.texto())); return }      // desde la 26.3, sin propiedades va el nombre suelto
      n.campos((k, t) => { if ((k === 'Name' || k === 'id' || k === '') && t === 8) { nom = suelo(n.texto()); return true } if ((k === 'Properties' || k === 'properties') && t === 10) { n.campos((k2, t2) => { if (t2 !== 8) return; p += (p ? ',' : '|') + k2 + '=' + n.texto(); return true }); return true } }); pal.push(nom + p) }) }
    const datos = () => { l = n.largo(); o = n.o; n.o += l * 8 }
    n.campos((k, t) => {
      if (k === 'Y') { y = n.entero(t); return true }
      if (k === 'Palette' || k === 'BlockStates') { k === 'Palette' ? paleta() : datos(); return true }
      if (k === 'biomes' && t === 10 && conBiomas) { const q = { pal: [], o: 0, n: 0 }; n.campos((k2, t2) => { if (k2 === 'palette') { n.lista(s => { if (s === 8) q.pal.push(suelo(n.texto())); else n.salta(s) }); return true } if (k2 === 'data' && t2 === 12) { q.n = n.largo(); q.o = n.o; n.o += q.n * 8; return true } }); bio = q; return true }
      if (k === 'Blocks') viejo = true
      if (k === 'block_states' && t === 10) { n.campos((k2) => { if (k2 === 'palette') { paleta(); return true } if (k2 === 'data') { datos(); return true } }); return true }
    })
    if (pal?.length) crudas.push([y, pal, o, l, bio])
  }
  const cartel = () => {
    let id = '', x = 0, y = 0, z = 0; const s = []
    n.campos((k, t) => {
      if (k === 'id' && t === 8) { id = n.texto(); return true }
      if ((k === 'x' || k === 'y' || k === 'z') && t === 3) { const v = n.entero(t); if (k === 'x') x = v; else if (k === 'y') y = v; else z = v; return true }
      if (/^Text[1-4]$/.test(k) && t === 8) { s.push(n.texto()); return true }
      if ((k === 'front_text' || k === 'back_text') && t === 10) { n.campos((k2, t2) => { if (k2 !== 'messages') return; n.textos(t2, s); return true }); return true }
    })
    const texto = s.map(llano).map(q => q.trim()).filter(Boolean).join(' / ')
    if (/sign$/i.test(id) && texto) r.carteles.push([x, y, z, texto])
  }
  const cuerpo = (k, t) => {
    if (k === 'DataVersion') { r.version = n.entero(t); return true }
    if (k === 'Level' && t === 10) { n.campos(cuerpo); return true }
    if (k === 'Status' && t === 8) { r.estado = suelo(n.texto()); return true }
    if (k === 'InhabitedTime') { r.segundos = Math.round(n.entero(t) / 20); return true }
    if ((k === 'structures' || k === 'Structures') && t === 10) { estructuras(); return true }
    if ((k === 'sections' || k === 'Sections') && t === 9) { n.lista(s => s === 10 ? seccion() : n.salta(s)); return true }
    if (conCarteles && (k === 'block_entities' || k === 'TileEntities') && t === 9) { n.lista(s => s === 10 ? cartel() : n.salta(s)); return true }
  }
  n.u8(); n.texto(); n.campos(cuerpo)
  if (viejo && !crudas.length) return null
  r.secciones = crudas.map(([y, pal, o, l, bio]) => { const s = new Seccion(y, pal, b, o, l, r.version < 2529); if (bio?.pal.length) s.bio = biomas(bio, b); return s }).sort((a, c) => a.y - c.y)      // hasta la 1.16 un índice podía ir a caballo entre dos números
  return r
}

/** Recorre los trozos de un fichero de región. `quiere(cx, cz)` elige; `fn(cx, cz, bytes)` los recibe. Devuelve cuántos no se han podido leer. */
export function region(ruta, quiere, fn) {
  const m = /r\.(-?\d+)\.(-?\d+)\.mca$/.exec(ruta), rx = +m[1] * 32, rz = +m[2] * 32, f = fs.openSync(ruta, 'r'); let mal = 0
  try {
    const tam = fs.fstatSync(f).size; if (tam < 8192) return 0
    const lee = (o, n) => { const b = Buffer.allocUnsafe(n), q = fs.readSync(f, b, 0, n, o); return b.subarray(0, q) }, cab = lee(0, 4096)
    for (let i = 0; i < 1024; i++) {
      const o = cab.readUIntBE(i * 4, 3) * 4096, sec = cab[i * 4 + 3], cx = rx + i % 32, cz = rz + (i >> 5)
      if (!o || o + 5 > tam || !quiere(cx, cz)) continue
      try {
        let b = lee(o, sec * 4096); const n = b.readUInt32BE(0), c = b[4]
        b = c & 128 ? fs.readFileSync(path.join(path.dirname(ruta), `c.${cx}.${cz}.mcc`)) : n - 1 > b.length - 5 ? lee(o + 5, n - 1) : b.subarray(5, 4 + n)
        const que = c & 127; fn(cx, cz, que === 2 ? zlib.inflateSync(b) : que === 1 ? zlib.gunzipSync(b) : que === 4 ? lz4(b) : b)
      } catch (e) { mal++ }
    }
  } finally { fs.closeSync(f) }
  return mal
}

const NO_ENTRES = /^(playerdata|stats|advancements|data|datapacks|entities|poi|logs|config|mods|plugins|crash-reports|backups?|resourcepacks|shaderpacks|\..*)$/i

/** Las carpetas con terreno que hay dentro de otra, con cualquiera de las disposiciones (region/, DIM-1/region/, dimensions/minecraft/overworld/region/ o ficheros sueltos): [{ dim, carpeta, ficheros: [{ rx, rz, ruta, bytes }] }]. */
export function regiones(raiz) {
  const r = []
  const mira = (d, h) => {
    const ficheros = []
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const q = path.join(d, e.name), m = /^r\.(-?\d+)\.(-?\d+)\.mca$/.exec(e.name)
      if (e.isDirectory()) { if (h < 8 && !NO_ENTRES.test(e.name)) mira(q, h + 1) }
      else if (m && e.isFile()) { const bytes = fs.statSync(q).size; if (bytes > 8192) ficheros.push({ rx: +m[1], rz: +m[2], ruta: q, bytes }) }
    }
    const de = path.relative(path.dirname(raiz), d).toLowerCase()
    if (ficheros.length) r.push({ dim: /dim-1|nether/.test(de) ? 'nether' : /dim1|the_end|(^|[\\/])end([\\/]|$)/.test(de) ? 'end' : 'normal', carpeta: d, ficheros })
  }
  mira(raiz, 0); return r
}
