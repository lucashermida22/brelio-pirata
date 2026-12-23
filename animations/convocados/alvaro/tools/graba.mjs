// Dibuja un tramo de la escena sin tarjeta gráfica, con varios navegadores a la vez. Si se corta, se repite la orden y sigue donde iba.
//   node animations/convocados/alvaro/tools/graba.mjs CARPETA 0-53 [navegadores=4] [tomas=16] [doble=1]
import { createServer } from 'vite'; import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const [dir, tramo, nav = 4, tomas = 16, doble = 1] = process.argv.slice(2), [a, b] = tramo.split('-').map(Number), ruta = (i) => path.join(dir, `${String(i).padStart(4, '0')}.png`);
fs.mkdirSync(dir, { recursive: true }); const faltan = []; for (let i = a; i <= b; i++) if (!fs.existsSync(ruta(i))) faltan.push(i);
const total = faltan.length, t0 = Date.now(); let hechos = 0;
// sin recarga en vivo: un fichero tocado a medias no debe cambiar la mitad de los fotogramas
const vite = await createServer({ server: { port: 5391, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await vite.listen(); const url = `http://127.0.0.1:${vite.httpServer.address().port}/animations/convocados/alvaro/ver.html?graba&doble=${doble}&tomas=${tomas}`;
async function trabaja() {
  const n = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await n.newPage({ viewport: { width: 1920, height: 1080 } }); p.setDefaultTimeout(0);
  p.on('pageerror', (e) => { console.error('ERROR', e.message); process.exitCode = 1; }); await p.goto(url); await p.waitForFunction('window.listo === true', null, { timeout: 300000 });
  while (faltan.length) { const i = faltan.shift(), t = Date.now(), d = await p.evaluate((k) => window.graba(k), i); fs.writeFileSync(ruta(i) + '.tmp', Buffer.from(d.split(',')[1], 'base64')); fs.renameSync(ruta(i) + '.tmp', ruta(i)); hechos++; console.log(`${i} ${((Date.now() - t) / 1000).toFixed(0)} s · ${hechos}/${total} · ${((Date.now() - t0) / 60000).toFixed(1)} min`); }
  await n.close();
}
await Promise.all(Array.from({ length: Math.min(+nav, total) }, trabaja)); await vite.close(); console.log('FIN', tramo);
