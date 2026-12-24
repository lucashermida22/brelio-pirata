#!/usr/bin/env node
// Saca del mundo una construcción para poder tirarla: bloque a bloque, con todas sus caras, y el parche que deja el hueco en su sitio.
//   node derrumbe.mjs <mundo> <recursos> <salida> '{ "cajas": [[x0, y0, z0, x1, y1, z1], …], "menos": [[…]], "huecos": [[…]], "sueltos": { "arena": "sand" } }'
//   node malla.mjs <mundo> <recursos> <salida> --parche <salida>/derrumbe-parche.json --nombre torre
// huecos: cajas que se vacían sin más, como un pozo. Escribe derrumbe.json: { bloques: [[x, y, z, caja, estado]], caras: [cada estado, sus caras: [p, u, v, uv, dibujo, marcas]], sueltos }. Lleva vuestro mundo: no va al repo.
import fs from 'node:fs'
import path from 'node:path'
import { regiones, region, trozo } from './mundo-java.mjs'
import { Recursos, luz } from './modelos.mjs'

const [mundo, recursos, salida, pide] = process.argv.slice(2), { cajas, menos = [], huecos = [], sueltos = {} } = JSON.parse(pide), R = new Recursos(recursos), en = ([a, b, c, d, e, f], x, y, z) => x >= a && x <= d && y >= b && y <= e && z >= c && z <= f
const caras = (e) => R.caras(e, 0).filter((f) => f.hueco !== 2).map((f) => [f.p, f.u, f.v, f.uv, f.capa, f.cruza | (luz(e) >= 7 ? 2 : 0) | (f.hueco ? 32 : 0)])
const lim = [0, 1, 2].map((i) => Math.min(...cajas.map((c) => c[i]))).concat([3, 4, 5].map((i) => Math.max(...cajas.map((c) => c[i])))), bloques = [], estados = new Map()
for (const { ruta, rx, rz } of regiones(path.resolve(mundo)).filter((d) => d.dim === 'normal').flatMap((d) => d.ficheros)) {
  if (rx * 512 > lim[3] || rx * 512 + 511 < lim[0] || rz * 512 > lim[5] || rz * 512 + 511 < lim[2]) continue
  region(ruta, (cx, cz) => cx * 16 <= lim[3] && cx * 16 + 15 >= lim[0] && cz * 16 <= lim[5] && cz * 16 + 15 >= lim[2], (cx, cz, b) => {
    for (const q of trozo(b, false, true)?.secciones || []) for (let i = 0; i < 4096; i++) {
      const x = cx * 16 + (i & 15), y = q.y * 16 + (i >> 8), z = cz * 16 + (i >> 4 & 15), caja = cajas.findIndex((c) => en(c, x, y, z)); if (caja < 0 || menos.some((c) => en(c, x, y, z))) continue
      const e = q.pal[q.de(i)]; if (/^(cave_|void_)?air$|^light(\||$)/.test(e)) continue; if (!estados.has(e)) estados.set(e, estados.size); bloques.push([x, y, z, caja, estados.get(e)])
    }
  })
}
fs.mkdirSync(salida, { recursive: true }); fs.writeFileSync(path.join(salida, 'derrumbe.json'), JSON.stringify({ bloques, caras: [...estados.keys()].map(caras), sueltos: Object.fromEntries(Object.entries(sueltos).map(([n, e]) => [n, caras(e)])) }))
fs.writeFileSync(path.join(salida, 'derrumbe-parche.json'), JSON.stringify([...bloques.map(([x, y, z]) => [x, y, z, x, y, z]), ...huecos].map((c) => [...c, 'air']))); console.log(`${bloques.length} bloques, ${estados.size} distintos`)
