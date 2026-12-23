#!/usr/bin/env node
// Vídeo de una escena secreta entera, fotograma a fotograma y con sus rótulos, sin cargar el partido. Con --gpu 1 usa el Chrome y la gráfica del ordenador; sin él, va por programa.
// node animations/selecciones/tools/grabar-escena.mjs --a 131.15 [--de 0] [--mod galletas/galletas.js] [--tecla ana] [--fps 30] [--size 1280x720] [--escala 1] [--hilos 3] [--gpu 1] --out /tmp/escena
// Deja NNNNN.jpg en la carpeta, numerados desde el segundo 0, y no repite los que ya están.
// Después: ffmpeg -framerate 30 -i /tmp/escena/%05d.jpg -i media/selecciones/galletas.mp3 -c:v libx264 -crf 21 -preset slow -pix_fmt yuv420p -c:a aac -b:a 160k -shortest -movflags +faststart escena.mp4
import { createServer } from 'vite'; import { execSync } from 'node:child_process'; import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';

const a = {}; for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) { const k = process.argv[i].slice(2), n = process.argv[i + 1]; a[k] = n === undefined || n.startsWith('--') ? '1' : (i++, n); }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), [w, h] = (a.size || '1280x720').split('x').map(Number), fps = +(a.fps || 30), out = a.out || '/tmp/escena', hilos = +(a.hilos || 3), PREVIOS = 6, T0 = Date.now();
fs.mkdirSync(out, { recursive: true }); const fichero = (i) => path.join(out, String(i).padStart(5, '0') + '.jpg'), faltan = [];
for (let i = Math.round(+(a.de || 0) * fps); i < Math.round(+a.a * fps); i++) if (!fs.existsSync(fichero(i))) faltan.push(i);
const trozos = []; for (let i = 0; i < faltan.length; i += 48) trozos.push(faltan.slice(i, i + 48));
let pw; try { pw = await import('playwright'); } catch { const g = execSync('npm root -g').toString().trim(); pw = await import(pathToFileURL(createRequire(g + '/x.js').resolve('playwright')).href); } pw = pw.chromium ? pw : pw.default;
const base = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers'; let exe; try { exe = fs.readdirSync(base).filter((d) => /^chromium-/.test(d)).map((d) => ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((x) => path.join(base, d, x)).find(fs.existsSync)).find(Boolean); } catch {}

const HTML = `<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">${(fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<link[^>]+fonts\.googleapis[^>]+>/g) || []).join('')}<style>html,body{margin:0;background:#000;overflow:hidden}canvas{display:block}#e{position:absolute;inset:0}</style><canvas id="c" style="width:${w}px;height:${h}px"></canvas><div id="e"></div><script type="module">
import { createEngine } from '/animations/selecciones/engine/index.js'; import '/animations/selecciones/hud/hud.css';
try {
  const E = createEngine(document.getElementById('c'), { quality: 'high', preserve: true, scale: ${+(a.escala || 1)}, maxPixels: 1e8 }); E.resize(${w}, ${h}, 1); E.setEnv('studio'); E.envSetup?.();
  const m = await import('/animations/selecciones/${a.mod || 'galletas/galletas.js'}'), e = await m.crear({ E, M: {}, S: { t: 24, mods: {} }, X: {}, ctx: { fx: document.getElementById('e') }, au: null, url: (p) => '/media/' + p, solo: 'x' }), dt = ${1 / fps}, nace = new WeakMap();
  E.scene.add(e.root); e.entra(24, '${a.tecla || 'ana'}'); await document.fonts.ready;
  // las animaciones de los rótulos van con el reloj de la escena y no con el de la pared
  const rotulos = (u) => { for (const x of document.getAnimations()) { if (!nace.has(x)) { nace.set(x, u); x.pause(); } x.currentTime = (u - nace.get(x)) * 1000; } };
  window.pinta = (u, n) => { for (let i = n; i >= 0; i--) { const s = Math.max(0, u - i * dt); e.paso(s, dt, 24); Object.assign(E.cam, { roll: 0, focus: 0, aperture: 0, up: undefined }, e.camara(s)); E.cam.up = E.cam.up || [0, 1, 0]; E.frame(24 + s); e.despues?.(); rotulos(s); } return new Promise((r) => requestAnimationFrame(() => r(E.errors.length))); };
  window.LISTA = 1;
} catch (x) { console.error(x.stack); window.LISTA = 2; }</script>`;
const vite = await createServer({ root, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] }, plugins: [{ name: 'escena', configureServer(s) { s.middlewares.use('/escena.html', (q, r) => { r.setHeader('content-type', 'text/html'); r.end(HTML); }); } }] });
await vite.listen(); const url = `http://127.0.0.1:${vite.httpServer.address().port}/escena.html`; let hechos = 0;

async function hilo(q) {
  const b = await pw.chromium.launch(a.gpu ? { channel: 'chrome', args: ['--ignore-gpu-blocklist', '--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] } : { executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  try {
    const p = await b.newPage({ viewport: { width: w, height: h } }), vistos = new Set(); p.setDefaultTimeout(180000);
    p.on('console', (m) => { const s = m.text().slice(0, 500); if (m.type() !== 'error' || /favicon|Failed to load/.test(s) || vistos.has(s)) return; vistos.add(s); console.log(`[${q}] ${s}`); }); p.on('pageerror', (e) => console.log(`[${q}] ERROR ${e.stack.slice(0, 900)}`));
    await p.goto(url); await p.waitForFunction(() => window.LISTA); if (await p.evaluate(() => window.LISTA) !== 1) throw new Error('la escena no arranca');
    if (!q) console.log(await p.evaluate(() => { const g = window.document.getElementById('c').getContext('webgl2'), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '?'; }));
    let ultimo = -99;
    for (let L; (L = trozos.shift());) { for (const i of L) { const err = await p.evaluate(([u, n]) => window.pinta(u, n), [i / fps, i === ultimo + 1 ? 0 : PREVIOS]); ultimo = i; if (err) throw new Error(`errores del motor en ${i / fps} s`); await p.screenshot({ path: fichero(i), type: 'jpeg', quality: 92 }); hechos++; } console.log(`${((Date.now() - T0) / 1000).toFixed(0)} s · ${hechos} de ${faltan.length} · va por ${(ultimo / fps).toFixed(1)}`); }
  } finally { await b.close(); }
}
let fallo = 0; try { await Promise.all(Array.from({ length: Math.min(hilos, trozos.length) }, (_, q) => hilo(q))); } catch (e) { console.log(e.stack); fallo = 1; } await vite.close();
console.log(`${hechos} fotogramas en ${((Date.now() - T0) / 1000).toFixed(0)} s · ${out}`); process.exit(fallo);
