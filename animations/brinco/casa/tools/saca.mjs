#!/usr/bin/env node
// Saca la casa del mundo del servidor y la deja en ../casa.js: solo bloques, alrededor de (0, 0, 0). Ni coordenadas, ni carteles, ni cofres, ni jugadores.
//   node saca.mjs <mundo-java.mjs> <región.mca> x0,y0,z0,x1,y1,z1 ox,oy,oz
// mundo-java.mjs es el lector de animations/dragon/zonas/bloques/tools/. La región no va al repo.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
const [lector, mca, caja, origen] = process.argv.slice(2)
if (!origen) { console.log('Uso: node saca.mjs <mundo-java.mjs> <región.mca> x0,y0,z0,x1,y1,z1 ox,oy,oz'); process.exit(1) }
const { region, trozo } = await import(pathToFileURL(path.resolve(lector)))
const [x0, y0, z0, x1, y1, z1] = caja.split(',').map(Number), O = origen.split(',').map(Number), W = x1 - x0, H = y1 - y0, D = z1 - z0
const g = Array(W * H * D).fill('air')
region(mca, (cx, cz) => cx * 16 > x0 - 16 && cx * 16 < x1 && cz * 16 > z0 - 16 && cz * 16 < z1, (cx, cz, b) => {
  for (const s of trozo(b, false, false).secciones) for (let i = 0; i < 4096; i++) {
    const x = cx * 16 + (i & 15) - x0, y = s.y * 16 + (i >> 8) - y0, z = cz * 16 + (i >> 4 & 15) - z0
    if (x >= 0 && x < W && y >= 0 && y < H && z >= 0 && z < D) g[(y * D + z) * W + x] = s.pal[s.de(i)]
  }
})
const TIERRA = /^(grass_block|dirt|stone|diorite|andesite|granite|gravel|calcite|coal_ore|iron_ore|dripstone_block)$/      // calcita: en la casa es pared
const FUERA = /^((cave_)?air|tripwire.*|glow_lichen|.*sign|cobweb|redstone_wire|.*rail)$/
const SOBRA = new Set(['waterlogged=false', 'powered=false', 'occupied=false', 'persistent=true', 'persistent=false', 'signal_fire=false', 'in_wall=false', 'lit=false', 'has_book=false', 'half=bottom', 'open=false', 'shape=straight', 'berries=false'])
const corto = (e) => { const [n, p] = e.split('|'), q = (p || '').split(',').filter((s) => s && !SOBRA.has(s) && !/^(distance|age|slot_|powered|cracked|side_chain|natural|tip)/.test(s)); return n + (q.length ? '|' + q.join(',') : '') }
const suelo = [], pal = [], num = new Map(), lista = []
for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
  let t = -1; const q = (y) => g[(y * D + z) * W + x], n = (y) => q(y).split('|')[0]
  for (let y = 0; y < H; y++) if (TIERRA.test(n(y)) && !(n(y) === 'calcite' && y + y0 >= O[1])) t = y
  let casa = false; for (let y = O[1] - y0; y < H; y++) if (!TIERRA.test(n(y)) && !FUERA.test(n(y)) && !/grass|flower|dandelion|orchid|bush|torch/.test(n(y))) casa = true
  if (casa) t = Math.max(t, O[1] - y0 - 2)                       // debajo hay un sótano, que no se ve
  suelo.push(t + y0 - O[1])
  for (let y = t + 1; y < H; y++) { if (FUERA.test(n(y))) continue; const e = corto(q(y)); let i = num.get(e); if (i === undefined) { i = pal.length; num.set(e, i); pal.push(e) } lista.push([x, y, z, i]) }
}
lista.sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0])
// cada bloque: x, y, z y su número en la paleta, en un octeto cada uno
const bytes = Buffer.from(lista.flat()); if (pal.length > 255) throw Error('Paleta demasiado larga')
fs.writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../casa.js'), `// Lo escribe tools/saca.mjs: la casa bloque a bloque, y el alto del suelo del jardín. No se toca a mano.
export const de = ${JSON.stringify([x0 - O[0], y0 - O[1], z0 - O[2]])}, lado = ${JSON.stringify([W, H, D])};
export const paleta = ${JSON.stringify(pal)};
export const suelo = ${JSON.stringify(suelo)};
export const bloques = '${bytes.toString('base64')}';
`)
console.log(lista.length, 'bloques,', pal.length, 'estados'); console.log(pal.join('\n'))
