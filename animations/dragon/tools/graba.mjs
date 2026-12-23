// Graba un plano fotograma a fotograma, cada uno con la media de muchas muestras. No necesita instalar nada: solo Node, Chrome y ffmpeg.
//   node animations/dragon/tools/graba.mjs --solo Cascada --balon chispa --sale ~/toma/cascada
//   y abrir en Chrome la dirección que escribe. Deja los JPEG en la carpeta y, al acabar, un MP4 al lado.
// Opciones: --ancho 1920 --alto 1080 --muestras 64 --fps 30 --desde 0 --hasta (el final) --cola 0 (fotogramas de más, con el movimiento siguiendo) --puerto 5320
// Si se corta, se repite la misma orden: los fotogramas ya hechos se saltan. Con dos tramos distintos, dos ventanas pueden ir a la vez.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), o = { solo: 'Cascada', ancho: 1920, alto: 1080, muestras: 64, fps: 30, desde: 0, cola: 0, puerto: 5320 };
for (let i = 2; i < process.argv.length; i += 2) o[process.argv[i].slice(2)] = process.argv[i + 1];
if (!o.sale) { console.error('Falta --sale CARPETA'); process.exit(1); }
const sale = path.resolve(o.sale), foto = (i) => path.join(sale, `${String(i).padStart(5, '0')}.jpg`); fs.mkdirSync(sale, { recursive: true });
const TIPO = { '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp' };
const PAGINA = `<!doctype html><meta charset="utf-8"><title>Grabando</title><style>body{background:#111;color:#eee;font:16px system-ui}canvas{width:80vw;display:block}</style><p id="d">Cargando</p><canvas id="c"></canvas><script type="module">
const o = ${JSON.stringify(o)}, di = (s) => { document.querySelector('#d').textContent = s; fetch('/dice', { method: 'POST', body: s }); }, c = document.querySelector('#c');
addEventListener('error', (e) => di('ERROR ' + e.message)); addEventListener('unhandledrejection', (e) => di('ERROR ' + (e.reason?.message || e.reason)));
const { crea } = await import('/animations/dragon/motor/index.js'), m = await crea({ canvas: c, avisa: di, escala: 1, fina: true, solo: o.solo, ajustes: { ...(o.balon && { balon: o.balon }), ...(+o.cola && { cola: o.cola / o.fps }) } });
m.tam(+o.ancho, +o.alto, 1); const todo = m.dur + o.cola / o.fps, fin = Math.min(+(o.hasta ?? todo), todo), T = performance.now(); let n = 0;
for (let i = Math.round(o.desde * o.fps); i < Math.round(fin * o.fps); i++) {
  if ((await fetch('/hay?' + i)).status === 200) continue;
  let blob; await m.retrato(i / o.fps, { muestras: +o.muestras, alCada: (a, b) => { if (a === b) { const x = document.createElement('canvas'); x.width = c.width; x.height = c.height; x.getContext('2d').drawImage(c, 0, 0); blob = new Promise((r) => x.toBlob(r, 'image/jpeg', .98)); } } });
  await fetch('/foto?' + i, { method: 'POST', body: await blob }); n++; di('Fotograma ' + i + ' de ' + Math.round(fin * o.fps) + ' · ' + ((performance.now() - T) / 1000 / n).toFixed(2) + ' s cada uno');
}
await fetch('/fin', { method: 'POST' }); di('Hecho');
</script>`;
const junta = async (q) => { const l = []; for await (const x of q) l.push(x); return Buffer.concat(l); };
http.createServer(async (q, r) => {
  const [ruta, i] = q.url.split('?');
  if (ruta === '/') { r.setHeader('content-type', 'text/html'); return r.end(PAGINA); }
  if (ruta === '/hay') { r.statusCode = fs.existsSync(foto(i)) ? 200 : 204; return r.end(); }
  if (ruta === '/dice') { console.log(String(await junta(q))); return r.end(); }
  if (ruta === '/foto' && /^\d+$/.test(i)) { const b = await junta(q); fs.writeFileSync(foto(i) + '.tmp', b); fs.renameSync(foto(i) + '.tmp', foto(i)); return r.end(); }
  if (ruta === '/fin') {
    r.end(); const l = fs.readdirSync(sale).filter((f) => /^\d+\.jpg$/.test(f)).sort(), a = parseInt(l[0]), hueco = parseInt(l[l.length - 1]) - a + 1 - l.length;
    if (hueco) return console.log(`Faltan ${hueco} fotogramas: el vídeo se monta cuando estén todos`);
    const x = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(o.fps), '-start_number', String(a), '-i', path.join(sale, '%05d.jpg'), '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${sale}.mp4`], { stdio: 'inherit' });
    console.log(x.status === 0 ? `Listo: ${sale}.mp4` : 'ffmpeg ha fallado; los fotogramas están bien'); return process.exit(x.status || 0);
  }
  const f = path.join(raiz, path.normalize(decodeURIComponent(ruta))); if (!f.startsWith(raiz + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', TIPO[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r);
}).listen(+o.puerto, '127.0.0.1', () => console.log(`Abre en Chrome: http://localhost:${o.puerto}/`));
