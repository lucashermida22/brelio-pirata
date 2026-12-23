#!/usr/bin/env node
// Saca una construcción del mundo del servidor y la deja en un fichero .js: solo los bloques que se ven desde fuera, girada y alrededor de (0, 0, 0). Ni coordenadas, ni carteles, ni cofres, ni jugadores.
//   node saca-sitio.mjs <mundo-java.mjs> <carpeta de regiones> <salida.js> '<json>'
// json: { cajas: [[x0,y0,z0,x1,y1,z1]…], origen: [x,y,z], vueltas: 0-3 (cuartos de vuelta: +x pasa a +z), fuera: 'expresión', cambia: { bloque: otro }, desde: [[x,y,z]…] puntos de aire desde los que se mira; sin ellos, todo el borde }
// mundo-java.mjs es el lector de animations/dragon/zonas/bloques/tools/. Las regiones y las coordenadas no van al repo.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const [lector, carpeta, salida, json] = process.argv.slice(2)
if (!json) { console.log("Uso: node saca-sitio.mjs <mundo-java.mjs> <carpeta de regiones> <salida.js> '<json>'"); process.exit(1) }
const { region, trozo } = await import(pathToFileURL(path.resolve(lector))), o = JSON.parse(json), n4 = (o.vueltas || 0) & 3, FUERA = new RegExp(`^(${o.fuera || '$^'})$`)
const NUNCA = /^((cave_)?air|tripwire.*|glow_lichen|.*sign|cobweb|redstone.*|repeater|comparator|.*rail|hopper|.*chest|shulker_box|lever|.*button|observer|.*piston.*|dispenser|dropper|crafter|note_block|target|tnt|water|bubble_column|lava|fire)$/, DEJA = /^((cave_)?air|.*(pane|vine|vines|carpet|torch|fence|wall|bars|chain|lantern|banner|trapdoor|candle|button|sign|rail|roots|rod|plant|flower|tulip|bush|grass|litter|fan|petals|flowers|slab|stairs|candles)|lever|tripwire.*|water|lava|glow_lichen|cobweb|scaffolding|short_grass|poppy|dandelion|allium|repeater|hopper|chest)$/
const GIRO = { north: 'east', east: 'south', south: 'west', west: 'north' }, EJE = { x: 'z', z: 'x' }
const SOBRA = new Set(['waterlogged=false', 'powered=false', 'occupied=false', 'persistent=true', 'persistent=false', 'signal_fire=false', 'in_wall=false', 'lit=false', 'has_book=false', 'half=bottom', 'open=false', 'shape=straight', 'berries=false', 'snowy=false', 'axis=y', 'layers=1', 'north=false', 'south=false', 'east=false', 'west=false', 'north=none', 'south=none', 'east=none', 'west=none', 'up=false', 'hanging=false'])
const corto = (e) => {
  let [n, p] = e.split('|'), q = (p || '').split(',').filter((s) => s && !SOBRA.has(s) && !/^(distance|age|slot_|powered|cracked|side_chain|natural|tip|level|level_|honey|bites|charges|thickness|vertical|attached|delay|locked|mode|triggered|enabled|waterlogged)/.test(s))
  for (let i = 0; i < n4; i++) q = q.map((s) => { let [k, v] = s.split('='); if (k === 'facing') v = GIRO[v] || v; else if (k === 'axis') v = EJE[v] || v; else if (k === 'rotation') v = (+v + 4) % 16; else if (GIRO[k]) k = GIRO[k]; return `${k}=${v}` }).filter((s) => s !== 'axis=y')
  n = o.cambia?.[n] || n; return n + (q.length ? '|' + q.sort().join(',') : '')
}
const gira = (x, z) => { for (let i = 0; i < n4; i++) [x, z] = [-z, x]; return [x, z] }, sale = new Map()
o.cajas.forEach((caja, cual) => {
  const [x0, y0, z0, x1, y1, z1] = caja, W = x1 - x0, H = y1 - y0, D = z1 - z0, g = Array(W * H * D).fill('air'), K = (x, y, z) => (y * D + z) * W + x
  for (let rx = x0 >> 9; rx <= (x1 - 1) >> 9; rx++) for (let rz = z0 >> 9; rz <= (z1 - 1) >> 9; rz++) region(path.join(carpeta, `r.${rx}.${rz}.mca`), (cx, cz) => cx * 16 > x0 - 16 && cx * 16 < x1 && cz * 16 > z0 - 16 && cz * 16 < z1, (cx, cz, b) => {
    for (const s of trozo(b, false, false).secciones) { if (s.y * 16 >= y1 || s.y * 16 + 16 <= y0) continue; for (let i = 0; i < 4096; i++) { const x = cx * 16 + (i & 15) - x0, y = s.y * 16 + (i >> 8) - y0, z = cz * 16 + (i >> 4 & 15) - z0; if (x >= 0 && x < W && y >= 0 && y < H && z >= 0 && z < D) g[K(x, y, z)] = s.pal[s.de(i)] } }
  })
  const n = g.map((e) => e.split('|')[0]), pasa = n.map((e) => DEJA.test(e) || FUERA.test(e)), v = new Uint8Array(g.length), cola = []
  const mete = (x, y, z) => { const k = K(x, y, z); if (v[k] || !pasa[k]) return; v[k] = 1; cola.push([x, y, z]) }
  if (o.desde) for (const [x, y, z] of o.desde) mete(x - x0, y - y0, z - z0); else for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (!x || !z || x === W - 1 || z === D - 1 || y === H - 1) mete(x, y, z)
  const L = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], ve = new Uint8Array(g.length)
  for (let i = 0; i < cola.length; i++) { const [x, y, z] = cola[i]; ve[K(x, y, z)] = 1; for (const [a, b, c] of L) { const X = x + a, Y = y + b, Z = z + c; if (X < 0 || Y < 0 || Z < 0 || X >= W || Y >= H || Z >= D) continue; ve[K(X, Y, Z)] = 1; mete(X, Y, Z) } }
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const k = K(x, y, z); if (!ve[k] || NUNCA.test(n[k]) || FUERA.test(n[k])) continue; const [X, Z] = gira(x + x0 - o.origen[0], z + z0 - o.origen[2]); sale.set([X, y + y0 - o.origen[1], Z].join(), corto(g[k])) }
})
const l = [...sale].map(([k, e]) => [...k.split(',').map(Number), e]), min = [0, 1, 2].map((i) => l.reduce((m, q) => Math.min(m, q[i]), 1e9)), lado = [0, 1, 2].map((i) => l.reduce((m, q) => Math.max(m, q[i]), -1e9) - min[i] + 1), cuenta = new Map()
for (const q of l) cuenta.set(q[3], (cuenta.get(q[3]) || 0) + 1); const paleta = [...cuenta].sort((a, b) => b[1] - a[1]).map(([e]) => e), num = new Map(paleta.map((e, i) => [e, i])); l.sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0])
if (Math.max(...lado) > 255) throw Error('Demasiado grande'); const bytes = Buffer.from(l.flatMap(([x, y, z, e]) => [x - min[0], y - min[1], z - min[2], num.get(e) & 255, num.get(e) >> 8]))
fs.writeFileSync(salida, `// Lo escribe casa/tools/saca-sitio.mjs: los bloques que se ven, uno a uno. No se toca a mano.\nexport const de = ${JSON.stringify(min)}, lado = ${JSON.stringify(lado)}, octetos = 5;\nexport const paleta = ${JSON.stringify(paleta)};\nexport const bloques = '${bytes.toString('base64')}';\n`)
console.log(path.basename(salida), l.length, 'bloques,', paleta.length, 'estados, de', min.join(), 'lado', lado.join()); const t = new Map(); for (const [e, c] of cuenta) { const q = e.split('|')[0]; t.set(q, (t.get(q) || 0) + c) } console.log([...t].sort((a, b) => b[1] - a[1]).map(([a, b]) => a + ':' + b).join(' '))
