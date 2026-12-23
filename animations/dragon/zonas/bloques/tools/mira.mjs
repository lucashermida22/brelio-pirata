#!/usr/bin/env node
// Busca lo que ha construido la gente en un mundo de Minecraft Java. Solo lee el mundo; escribe en la carpeta de salida.
//   node mira.mjs <carpeta del mundo> <carpeta de salida>                 todo: lista, mapa y trozos
//   node mira.mjs <mundo> <salida> --caja normal,x0,y0,z0,nx,ny,nz        un trozo suelto
// Si se corta, al lanzarlo otra vez sigue por donde iba. No abre datos de jugadores, registros ni configuración.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import v8 from 'node:v8'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { regiones, region, trozo } from './mundo-java.mjs'
import { duda, peso } from './gente.mjs'

const AIRE = /^(cave_|void_)?air$/, LADO = 4, div = Math.floor      // celdas de 4 × 4 bloques

// ---------- una región: lo puesto por gente, el suelo visto desde arriba y los carteles ----------
function escanea({ ruta, dim, sale }) {
  const noms = [], num = new Map(), nom = s => { const n = s.split('|', 1)[0]; let i = num.get(n); if (i === undefined) { num.set(n, i = noms.length); noms.push(n) } return i }
  const r = { mapa: [], celdas: [], cuentas: new Map(), carteles: [], horas: [], version: [Infinity, 0], trozos: 0, viejos: 0, mal: 0, noms }
  r.mal = region(ruta, () => true, (cx, cz, b) => {
    const t = trozo(b, true); if (!t) { r.viejos++; return }
    if (t.estado && !/full|postprocess|heightmaps|spawn|light/.test(t.estado)) return
    r.trozos++; r.version = [Math.min(r.version[0], t.version), Math.max(r.version[1], t.version)]
    for (const c of t.carteles) r.carteles.push(c)
    if (t.segundos >= 600) r.horas.push([cx, cz, t.segundos])
    // desde arriba, un punto cada dos bloques (en el Nether taparía el techo: no se hace)
    if (dim === 'normal') { r.mapa.push(cx, cz); for (let c = 0; c < 64; c++) {
      const x = (c & 7) * 2, z = (c >> 3) * 2
      let y = -999, que = 0
      busca: for (let s = t.secciones.length - 1; s >= 0; s--) {
        const q = t.secciones[s]; if (q.pal.length === 1 && AIRE.test(q.pal[0])) continue
        for (let j = 15; j >= 0; j--) { const e = q.pal[q.de(j << 8 | z << 4 | x)]; if (!AIRE.test(e)) { y = q.y * 16 + j; que = nom(e); break busca } }
      }
      r.mapa.push(y, que)
    } }
    const fe = duda(t.estructuras, dim), cel = new Map()
    for (const q of t.secciones) {
      const p = q.pal.map(e => peso(e, dim)); if (!p.some(v => v)) continue
      const f = fe(q.y * 16 + 8), u = p.map(v => v === 1 ? 1 : v * f); if (!u.some(v => v)) continue
      for (let i = 0; i < 4096; i++) {
        const k = q.de(i), v = u[k]; if (!v) continue
        const x = i & 15, z = i >> 4 & 15, y = q.y * 16 + (i >> 8), c = (z >> 2) * 4 + (x >> 2); let a = cel.get(c)
        if (!a) cel.set(c, a = { peso: 0, n: 0, y0: y, y1: y, que: new Map() })
        a.peso += v; a.n++; if (y < a.y0) a.y0 = y; if (y > a.y1) a.y1 = y
        const e = nom(q.pal[k]); a.que.set(e, (a.que.get(e) || 0) + 1)
      }
    }
    for (const [c, a] of cel) r.celdas.push([cx * 4 + (c & 3), cz * 4 + (c >> 2), a.peso, a.n, a.y0, a.y1, t.segundos, [...a.que], t.estructuras])
  })
  const tmp = sale + '.a-medias'; fs.writeFileSync(tmp, zlib.gzipSync(v8.serialize(r), { level: 1 })); fs.renameSync(tmp, sale)
  return { trozos: r.trozos, celdas: r.celdas.length }
}

// ---------- los bloques de una caja, en un fichero pequeño ----------
// gzip de: u32 con el largo de la cabecera, cabecera JSON { x0, y0, z0, nx, ny, nz, pal } y un u16 por bloque en orden y, z, x.
function corta({ ficheros, caja, sale }) {
  const { x0, y0, z0, nx, ny, nz } = caja, g = new Uint16Array(nx * ny * nz), pal = ['air'], num = new Map([['air', 0], ['cave_air', 0], ['void_air', 0]])
  const toca = (cx, cz) => cx * 16 < x0 + nx && cx * 16 + 16 > x0 && cz * 16 < z0 + nz && cz * 16 + 16 > z0
  for (const f of ficheros) region(f, toca, (cx, cz, b) => {
    const t = trozo(b, false); if (!t) return
    for (const q of t.secciones) {
      if (q.y * 16 >= y0 + ny || q.y * 16 + 16 <= y0) continue
      const m = q.pal.map(e => { let i = num.get(e); if (i === undefined) { num.set(e, i = pal.length); pal.push(e) } return i }); if (!m.some(v => v)) continue
      for (let i = 0; i < 4096; i++) {
        const x = cx * 16 + (i & 15) - x0, z = cz * 16 + (i >> 4 & 15) - z0, y = q.y * 16 + (i >> 8) - y0
        if (x >= 0 && x < nx && z >= 0 && z < nz && y >= 0 && y < ny) g[(y * nz + z) * nx + x] = m[q.de(i)]
      }
    }
  })
  const h = Buffer.from(JSON.stringify({ ...caja, pal })), l = Buffer.alloc(4); l.writeUInt32LE(h.length)
  const b = zlib.gzipSync(Buffer.concat([l, h, Buffer.from(g.buffer)]), { level: 9 }); fs.writeFileSync(sale, b); return { bytes: b.length }
}

if (!isMainThread) parentPort.on('message', m => { try { parentPort.postMessage({ i: m.i, r: m.que === 'corta' ? corta(m) : escanea(m) }) } catch (e) { parentPort.postMessage({ i: m.i, error: e.message }) } })

/** Reparte tareas entre hilos; `hecho(i, r, error)` según acaban. */
function reparte(tareas, hecho) {
  if (!tareas.length) return
  const n = Math.min(tareas.length, Math.max(1, div(os.cpus().length / 2))); let sig = 0
  return Promise.all(Array.from({ length: n }, () => new Promise((si, no) => {
    const w = new Worker(fileURLToPath(import.meta.url)), da = () => sig < tareas.length ? w.postMessage({ i: sig, ...tareas[sig++] }) : w.terminate().then(si)
    w.on('message', m => { hecho(m.i, m.r, m.error); da() }); w.on('error', no); da()
  })))
}

// ---------- juntar celdas en construcciones ----------
const clave = (x, z) => (x + 8388608) * 16777216 + (z + 8388608)
function junta(cs, d) {
  const m = new Map(cs.map(c => [clave(c.x, c.z), c])), r = [], vista = new Set()
  for (const c0 of cs) {
    if (vista.has(c0)) continue
    const g = [c0]; vista.add(c0)
    for (let i = 0; i < g.length; i++) for (let a = -d; a <= d; a++) for (let b = -d; b <= d; b++) { const v = m.get(clave(g[i].x + a, g[i].z + b)); if (v && !vista.has(v)) { vista.add(v); g.push(v) } }
    r.push(g)
  }
  return r
}
const lados = g => { let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (const q of g) { a = Math.min(a, q.x); b = Math.max(b, q.x); c = Math.min(c, q.z); d = Math.max(d, q.z) } return [a, b, c, d] }
const TOPE = 40      // celdas: 160 bloques
function parte(g, d) {      // lo que ocupa demasiado se separa por sus huecos y, si no los tiene, en cuadros
  const [a, b, c, e] = lados(g); if (b - a < TOPE && e - c < TOPE) return [g]
  if (d > 0) return junta(g, d).flatMap(q => parte(q, d - 1))
  const m = new Map(); for (const q of g) { const k = div((q.x - a) / TOPE) + ',' + div((q.z - c) / TOPE); if (!m.has(k)) m.set(k, []); m.get(k).push(q) } return [...m.values()]
}

async function principal() {
  const [mundo, salida, op, val] = process.argv.slice(2)
  if (!mundo || !salida) { console.log('Uso: node mira.mjs <carpeta del mundo> <carpeta de salida> [--caja dim,x0,y0,z0,nx,ny,nz]'); process.exit(1) }
  try { os.setPriority(10) } catch {}
  const dims = regiones(path.resolve(mundo)).filter(d => d.dim !== 'end')
  if (!dims.length) { console.log('Ahí no hay ningún mundo de Java: no encuentro ficheros r.X.Z.mca'); process.exit(1) }
  const mundos = dims.filter(d => d.dim === 'normal'); if (mundos.length > 1) { console.log('Hay varios mundos ahí dentro. Lánzalo con la carpeta de uno:\n' + mundos.map(d => '  ' + d.carpeta).join('\n')); process.exit(1) }
  fs.mkdirSync(path.join(salida, 'partes'), { recursive: true }); fs.mkdirSync(path.join(salida, 'trozos'), { recursive: true })
  const MB = n => (n / 1048576).toFixed(n < 1e7 ? 1 : 0) + ' MB'
  const para = (dim, caja, nombre) => ({ que: 'corta', caja, sale: path.join(salida, 'trozos', nombre + '.gz'), ficheros: dims.filter(d => d.dim === dim).flatMap(d => d.ficheros).filter(f => f.rx * 512 < caja.x0 + caja.nx && f.rx * 512 + 512 > caja.x0 && f.rz * 512 < caja.z0 + caja.nz && f.rz * 512 + 512 > caja.z0).map(f => f.ruta) })
  if (op === '--caja') {
    const [dim, ...n] = val.split(','), [x0, y0, z0, nx, ny, nz] = n.map(Number); if (![x0, y0, z0, nx, ny, nz].every(Number.isInteger) || nx * ny * nz > 3e8) { console.log('Caja mal escrita o demasiado grande'); process.exit(1) }
    await reparte([para(dim, { x0, y0, z0, nx, ny, nz }, `caja_${dim}_${x0}_${y0}_${z0}`)], (i, r, e) => console.log(e ? 'Error: ' + e : 'Hecho: ' + MB(r.bytes))); return
  }

  // 1. leer
  const todo = dims.flatMap(d => d.ficheros.map(f => ({ ...f, dim: d.dim, sale: path.join(salida, 'partes', `${d.dim}.${f.rx}.${f.rz}.gz`) }))).sort((a, b) => Math.hypot(a.rx, a.rz) - Math.hypot(b.rx, b.rz))
  const faltan = todo.filter(f => !fs.existsSync(f.sale)), total = faltan.reduce((s, f) => s + f.bytes, 0), t0 = Date.now(); let van = 0, bytes = 0, dicho = 0; const fallos = []
  console.log(`${todo.length} ficheros de terreno, ${MB(todo.reduce((s, f) => s + f.bytes, 0))}. ${todo.length - faltan.length} ya estaban leídos.`)
  await reparte(faltan, (i, r, e) => {
    van++; bytes += faltan[i].bytes; if (e) fallos.push(path.basename(faltan[i].ruta) + ': ' + e)
    const s = (Date.now() - t0) / 1000; if (s - dicho > 5 || van === faltan.length) { dicho = s; console.log(`${van} de ${faltan.length} ficheros, ${MB(bytes)} de ${MB(total)}, quedan unos ${Math.round(s / bytes * (total - bytes))} s`) }
  })

  // 2. juntar
  const celdas = { normal: [], nether: [] }, noms = [], num = new Map(), carteles = [], horas = [], mapa = []; let puntos = 0, trozos = 0, viejos = 0, mal = 0, v0 = Infinity, v1 = 0
  for (const f of todo) {
    if (!fs.existsSync(f.sale)) continue
    const r = v8.deserialize(zlib.gunzipSync(fs.readFileSync(f.sale))), m = r.noms.map(n => { let i = num.get(n); if (i === undefined) { num.set(n, i = noms.length); noms.push(n) } return i })
    trozos += r.trozos; viejos += r.viejos; mal += r.mal; v0 = Math.min(v0, r.version[0]); v1 = Math.max(v1, r.version[1])
    for (const [x, z, p, n, y0, y1, seg, que, est] of r.celdas) celdas[f.dim].push({ x, z, p, n, y0, y1, seg, est, que: que.map(([a, b]) => [m[a], b]) })
    for (const c of r.carteles) carteles.push({ dim: f.dim, x: c[0], y: c[1], z: c[2], texto: c[3] })
    for (const h of r.horas) horas.push({ dim: f.dim, x: h[0] * 16 + 8, z: h[1] * 16 + 8, minutos: Math.round(h[2] / 60) })
    const q = Int16Array.from(r.mapa); for (let i = 0; i < q.length; i += 130) for (let j = 3; j < 130; j += 2) q[i + j] = m[q[i + j]]
    mapa.push(Buffer.from(q.buffer)); puntos += q.length / 130
  }
  const obras = []
  for (const dim of ['normal', 'nether']) for (const g of junta(celdas[dim], 2).filter(g => g.reduce((s, c) => s + c.p, 0) >= 60).flatMap(g => parte(g, 1))) {
    const p = g.reduce((s, c) => s + c.p, 0), n = g.reduce((s, c) => s + c.n, 0); if (p < 60) continue
    const [a, b, c, d] = lados(g), que = new Map(), est = new Set(); let seg = 0
    for (const q of g) { seg = Math.max(seg, q.seg); q.est.forEach(e => est.add(e)); for (const [k, v] of q.que) que.set(k, (que.get(k) || 0) + v) }
    const bajo = g.map(q => q.y0).sort((x, y) => x - y)[div(g.length * .05)], alto = Math.max(...g.map(q => q.y1))
    obras.push({ dim, x: (a + b + 1) * LADO / 2, y: bajo, z: (c + d + 1) * LADO / 2, x0: a * LADO, z0: c * LADO, ancho: (b - a + 1) * LADO, fondo: (d - c + 1) * LADO, alto: alto - bajo + 1, puestos: n, puntos: Math.round(p), minutos: Math.round(seg / 60), ranaluz: [...que].reduce((s, [k, v]) => s + (noms[k].endsWith('froglight') ? v : 0), 0), delJuego: [...est], bloques: [...que].sort((x, y) => y[1] - x[1]).slice(0, 10).map(([k, v]) => [noms[k], v]) })
  }
  // primero lo que más se ha trabajado y pisado; en las dos dimensiones por separado
  const nota = o => o.puntos * (1 + Math.min(o.minutos, 600) / 60); obras.sort((a, b) => nota(b) - nota(a)); const cu = { normal: 0, nether: 0 }
  for (const o of obras) o.id = (o.dim === 'normal' ? 'N' : 'H') + String(++cu[o.dim]).padStart(3, '0')
  for (const o of obras) o.carteles = carteles.filter(c => c.dim === o.dim && c.x >= o.x0 - 8 && c.x < o.x0 + o.ancho + 8 && c.z >= o.z0 - 8 && c.z < o.z0 + o.fondo + 8).length
  horas.sort((a, b) => b.minutos - a.minutos)
  fs.writeFileSync(path.join(salida, 'construcciones.json'), JSON.stringify({ versiones: [v0, v1], trozos, viejos, ilegibles: mal, fallos, total: cu, masPisado: horas.slice(0, 200), obras: obras.slice(0, 1500) }, null, 1))
  fs.writeFileSync(path.join(salida, 'PRIVADO-carteles.json'), JSON.stringify(carteles, null, 1))
  const l = Buffer.alloc(4), h = Buffer.from(JSON.stringify({ noms, trozos: puntos })); l.writeUInt32LE(h.length)
  fs.writeFileSync(path.join(salida, 'mapa.gz'), zlib.gzipSync(Buffer.concat([l, h, ...mapa])))      // por trozo: cx, cz y 64 × (altura, bloque), en i16

  // 3. sacar los trozos, con terreno alrededor
  const elegidas = [...obras.filter(o => o.dim === 'normal' && (+o.id.slice(1) <= 70 || o.ranaluz >= 100)), ...obras.filter(o => o.dim === 'nether').slice(0, 12)], AIRE_ = { normal: 28, nether: 12 }; let suma = 0, hechas = 0
  await reparte(elegidas.map(o => { const m = AIRE_[o.dim]; return para(o.dim, { x0: o.x0 - m, y0: o.y - 14, z0: o.z0 - m, nx: o.ancho + 2 * m, ny: Math.min(o.alto + 24, 384), nz: o.fondo + 2 * m }, o.id) }), (i, r, e) => { hechas++; if (e) console.log(`${elegidas[i].id}: ${e}`); else suma += r.bytes })
  console.log(`\n${trozos} trozos leídos (${viejos} de versiones antiguas y ${mal} ilegibles, sin leer). Construcciones: ${cu.normal} en el mundo normal, ${cu.nether} en el Nether.`)
  for (const o of [...obras.filter(o => o.dim === 'normal').slice(0, 25), ...obras.filter(o => o.dim === 'nether').slice(0, 5)]) console.log(`${o.id}  x ${o.x} y ${o.y} z ${o.z}  ${o.ancho}×${o.fondo}×${o.alto}  ${o.puestos} bloques  ${o.minutos} min  ${o.bloques.slice(0, 4).map(b => b[0]).join(', ')}`)
  const rana = obras.filter(o => o.ranaluz >= 20).sort((a, b) => b.ranaluz - a.ranaluz).slice(0, 8); if (rana.length) console.log('Con más ranaluz: ' + rana.map(o => `${o.id} (${o.ranaluz}, x ${o.x} z ${o.z}, alto ${o.alto})`).join('; '))
  console.log(`\nListo en ${salida}: construcciones.json, mapa.gz, trozos/ (${hechas}, ${MB(suma)}) y PRIVADO-carteles.json, que no se publica. La carpeta partes/ es para poder seguir y no hace falta copiarla.`)
}

if (isMainThread) await principal()
