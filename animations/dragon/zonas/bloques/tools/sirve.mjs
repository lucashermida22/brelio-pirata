#!/usr/bin/env node
// Página para volar por el mundo, solo en este ordenador:  node sirve.mjs <carpeta de malla.mjs> [puerto] [carpeta de fotogramas]
//   Para grabar (graba.js) hace falta la tercera; ahí van quedando 0000.jpg, 0001.jpg…
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const datos = path.resolve(process.argv[2] || '.'), puerto = +(process.argv[3] || 5250), tomas = process.argv[4] && path.resolve(process.argv[4]), aqui = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json' }, PAGINA = { '/': 'volar.html', '/volar.html': 'volar.html', '/volar.js': 'volar.js', '/sombreado.js': 'sombreado.js', '/dragon.js': 'dragon.js', '/cubos.js': 'cubos.js', '/cubos-sitio.js': 'cubos-sitio.js', '/vivos.js': 'vivos.js', '/convocados.js': 'convocados.js', '/graba.js': 'graba.js', '/convocados-guion.js': 'convocados-guion.js' }
if (tomas) fs.mkdirSync(tomas, { recursive: true })
http.createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), toma = tomas && u.match(/^\/fotogramas\/(\d{4}\.jpg)?$/)
  if (toma && q.method === 'GET') { r.writeHead(200, { 'content-type': TIPO['.json'] }); r.end(JSON.stringify(fs.readdirSync(tomas).filter(f => /^\d{4}\.jpg$/.test(f)))); return }
  if (toma?.[1] && q.method === 'POST' && q.headers.origin === `http://${q.headers.host}`) { const f = path.join(tomas, toma[1]), s = fs.createWriteStream(`${f}.parte`); q.pipe(s); s.on('finish', () => { fs.renameSync(`${f}.parte`, f); r.end('ok') }); return }
  const f = PAGINA[u] ? path.join(aqui, PAGINA[u]) : /^\/datos\/[\w.-]+$/.test(u) ? path.join(datos, u.slice(7)) : null
  if (!f || !fs.existsSync(f)) { r.writeHead(404); r.end(); return }
  r.writeHead(200, { 'content-type': TIPO[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); fs.createReadStream(f).pipe(r)
}).listen(puerto, '127.0.0.1', () => console.log(`http://localhost:${puerto}/`))
