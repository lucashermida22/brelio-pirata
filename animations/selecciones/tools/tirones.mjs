// Tirones de la portada mientras se monta por adelantado (previa.js): carga la web, no toca nada y dice cada bloqueo de más de --min ms con las funciones que lo causan, y la memoria al acabar.
// node animations/selecciones/tools/tirones.mjs [--gpu 1] [--min 50] [--seg 40] [--size 1280x800] [--escenas sagrada,galletas] [--dibuja 1]
// --gpu 1: con el Chrome y la gráfica del ordenador (lo que cuenta). Sin él va por programa y no dibuja: sirve para lo que cuesta el código, no la tarjeta.
import { build, preview } from 'vite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const a = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || '1']; }));
let pw; try { pw = await import('playwright'); } catch { pw = await import('/opt/node22/lib/node_modules/playwright/index.mjs'); } const { chromium } = pw.default || pw;
const min = +(a.min || 50), seg = +(a.seg || 40), [width, height] = (a.size || '1280x800').split('x').map(Number), sinDibujar = !a.gpu && !a.dibuja, dir = mkdtempSync(join(tmpdir(), 'tirones-'));
await build({ logLevel: 'error', build: { outDir: dir, emptyOutDir: true, minify: false } });      // sin comprimir, para que las funciones tengan nombre
const srv = await preview({ logLevel: 'error', build: { outDir: dir }, preview: { port: 0, host: '127.0.0.1' } }), url = `http://127.0.0.1:${srv.httpServer.address().port}/`;
const b = await chromium.launch(a.gpu ? { channel: 'chrome', args: ['--ignore-gpu-blocklist', '--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] } : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width, height } }), t0 = Date.now(); p.on('console', (m) => { if (/por adelantado/.test(m.text()) || m.type() === 'error' || m.type() === 'warning' && !/GPU stall/.test(m.text())) console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s', m.text().slice(0, 400)); }); p.on('pageerror', (e) => console.log('ERROR', e.message));
await p.addInitScript(({ sinDibujar, escenas }) => {
  const G = WebGL2RenderingContext.prototype; if (sinDibujar) for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) G[k] = () => {};
  if (escenas) localStorage.setItem('selecciones-escenas', JSON.stringify(escenas.split(',')));
  window.__largas = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) __largas.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true });
}, { sinDibujar, escenas: a.escenas || '' });
const c = await p.context().newCDPSession(p); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 1000 });
await p.goto(url); await p.waitForFunction(() => document.querySelector('#toggleBulk')); await p.waitForTimeout(500); await c.send('Profiler.start');
await p.evaluate(() => document.querySelector('#toggleBulk').click()); await p.fill('#bulkText', ['Joan', 'Lucas', 'Mati', 'Pau', 'Marc', 'Jorge', 'Dani', 'Carlos', 'Sergio', 'Marta'].join('\n')); await p.evaluate(() => document.querySelector('#bulkAdd').click()); await p.selectOption('#animSel', 'selecciones');
await p.waitForTimeout(seg * 1000); const { profile: P } = await c.send('Profiler.stop'), largas = await p.evaluate(() => __largas), info = await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g.getExtension('WEBGL_debug_renderer_info'); return { memoria: navigator.deviceMemory, gpu: x && g.getParameter(x.UNMASKED_RENDERER_WEBGL), paralelo: !!g.getExtension('KHR_parallel_shader_compile') }; });
const U = await c.send('Runtime.getHeapUsage');
const N = new Map(P.nodes.map((n) => [n.id, n])); for (const n of P.nodes) for (const h of n.children || []) N.get(h).pa = n;
const camino = (n) => { const L = []; for (; n && n.callFrame.functionName !== '(root)'; n = n.pa) L.unshift(n.callFrame.functionName || '?:' + (n.callFrame.lineNumber + 1)); return L; };
// un bloqueo: muestras seguidas sin que el navegador quede libre
let tm = P.startTime, cur = null; const T = []; P.samples.forEach((id, i) => { const d = P.timeDeltas[i] / 1000; tm += P.timeDeltas[i]; const n = N.get(id), f = n.callFrame.functionName; if (f === '(idle)') { cur = null; return; } if (f === '(program)') { if (cur) cur.prog += d; return; } const L = camino(n); if (!cur || cur.r !== L[0]) T.push(cur = { r: L[0], t: tm, ms: 0, prog: 0, h: new Map() }); cur.ms += d; for (const k of new Set(L)) cur.h.set(k, (cur.h.get(k) || 0) + d); });
T.sort((x, y) => y.ms - x.ms); const L = T.filter((x) => x.ms > min);
console.log(JSON.stringify(info)); console.log(`tareas largas según el navegador: ${largas.length}, la peor ${Math.max(0, ...largas.map((x) => x[1]))} ms · ${largas.map((x) => (x[0] / 1000).toFixed(1) + 's:' + x[1]).join(' ')}`);
console.log(`memoria de la página: ${Math.round(U.usedSize / 1e6)} MB de objetos y ${Math.round((U.backingStorageSize || 0) / 1e6)} MB de datos sueltos`); console.log(`más de ${min} ms: ${L.length}`);
for (const x of L.slice(0, 60)) console.log(`${Math.round(x.ms)} ms (${((x.t - P.startTime) / 1e6).toFixed(1)} s)  ` + [...x.h].sort((m, n) => n[1] - m[1]).filter(([, v]) => v > x.ms * .12).slice(0, 12).map(([k, v]) => k + ' ' + Math.round(v)).join(' · '));
await b.close(); await srv.httpServer.close(); rmSync(dir, { recursive: true, force: true }); process.exit(0);
