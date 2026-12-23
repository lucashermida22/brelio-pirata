// Graba un plano del pueblo en modo foto con la gráfica de este ordenador y lo deja en mp4. No instala nada: usa Chrome y ffmpeg.
//   node animations/dragon/zonas/japon/tools/graba.mjs pueblo|alex salida.mp4 [muestras=32] [desde=0] [hasta]
// Si se corta, la misma orden sigue por donde iba: los fotogramas quedan en la carpeta «salida.mp4.fotogramas».
// PUERTO=5310 elige puerto. ABRE=0 no abre el navegador: enseña la dirección para abrirla a mano.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..'), [plano, salida, muestras = '32', desde = '0', hasta = ''] = process.argv.slice(2);
if (!['pueblo', 'alex'].includes(plano) || !salida) { console.error('Uso: graba.mjs pueblo|alex salida.mp4 [muestras] [desde] [hasta]'); process.exit(1); }
const FOTOS = `${path.resolve(salida)}.fotogramas`, TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp' }, nombre = (i) => path.join(FOTOS, `${String(i).padStart(4, '0')}.jpg`);
fs.mkdirSync(FOTOS, { recursive: true });
const cuerpo = async (q) => { const l = []; for await (const x of q) l.push(x); return Buffer.concat(l); };

const servidor = http.createServer(async (q, r) => {
  const ruta = decodeURIComponent(q.url.split('?')[0]);
  if (q.method === 'POST') {
    const b = await cuerpo(q), i = ruta.match(/^\/fotograma\/(\d{1,5})$/)?.[1];
    if (i) { fs.writeFileSync(`${nombre(i)}.tmp`, b); fs.renameSync(`${nombre(i)}.tmp`, nombre(i)); process.stdout.write(`\rfotograma ${i}   `); }
    r.end(); if (ruta === '/fin') monta(); if (ruta === '/falla') { console.error(`\n${b}`); process.exit(1); } return;
  }
  if (ruta === '/hechos') { r.setHeader('content-type', 'application/json'); return r.end(JSON.stringify(fs.readdirSync(FOTOS).filter((f) => f.endsWith('.jpg')).map((f) => parseInt(f, 10)))); }
  const f = path.join(RAIZ, ruta); if (!f.startsWith(RAIZ + path.sep)) { r.statusCode = 403; return r.end(); }
  fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TIPOS[path.extname(f)] || 'application/octet-stream'); r.end(b); });
});

function monta() {
  const orden = ['-y', '-loglevel', 'error', '-framerate', '30', '-start_number', desde, '-i', path.join(FOTOS, '%04d.jpg'), '-c:v', 'libx264', '-preset', 'slow', '-crf', '12', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.resolve(salida)];
  const x = spawnSync('ffmpeg', orden, { stdio: 'inherit' }); console.log(x.status === 0 ? `\nHecho: ${path.resolve(salida)}` : `\nLos fotogramas están en ${FOTOS}. Falta montarlos: ffmpeg ${orden.join(' ')}`); process.exit(x.status ?? 1);
}

servidor.listen(+(process.env.PUERTO || 5310), '127.0.0.1', () => {
  const dir = `http://localhost:${servidor.address().port}/animations/dragon/zonas/japon/graba.html?plano=${plano}&muestras=${muestras}&desde=${desde}${hasta && `&hasta=${hasta}`}`; console.log(dir);
  if (process.env.ABRE !== '0') spawn(...(process.platform === 'darwin' ? ['open', ['-na', 'Google Chrome', '--args', '--new-window', dir]] : ['xdg-open', [dir]]), { stdio: 'ignore', detached: true }).on('error', () => console.log('Abre esa dirección en Chrome.')).unref();
});
