#!/usr/bin/env node
// Fotos de las escenas de los memes, con sus rótulos: node animations/selecciones/tools/memes.mjs --fotos "mati#montana@5,alvaro@3.2" [--win 1] [--size 960x540] [--n 4] [--limpio 1: sin las sorpresas de fondo] [--antes 30: dibuja también los 30 fotogramas anteriores, para lo que se acumula] --out /tmp/m.jpg
//   clave#escena@segundo de la escena/segundo de la película (lo último solo importa en las que ocurren dentro del plano)
import { createServer } from 'vite'; import { execSync } from 'node:child_process'; import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const a = {}; for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) { const k = process.argv[i].slice(2), n = process.argv[i + 1]; a[k] = n === undefined || n.startsWith('--') ? '1' : (i++, n); }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), ARGS = { fotos: a.fotos.split(','), win: !!a.win, limpio: !!a.limpio, teams: a.teams, size: (a.size || '960x540').split('x').map(Number), n: +(a.n || 4), antes: +(a.antes || 0) };
let pw; try { pw = await import('playwright'); } catch { const g = execSync('npm root -g').toString().trim(); pw = await import(pathToFileURL(createRequire(g + '/x.js').resolve('playwright')).href); } pw = pw.chromium ? pw : pw.default;
const vite = await createServer({ root, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } }); await vite.listen(); const port = vite.httpServer.address().port;
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] }); let code = 0;
try {
  const p = await b.newPage({ viewport: { width: ARGS.size[0], height: ARGS.size[1] } }), vistos = new Map(); p.on('console', (m) => { const s = m.text().slice(0, 3000); if (/\[vite\]|GPU stall|favicon|404/.test(s)) return; const n = (vistos.get(s) || 0) + 1; vistos.set(s, n); if (n < 3) console.log(s); }); p.on('pageerror', (e) => console.log('ERROR ' + e.stack));
  const out = a.out || '/tmp/memes.jpg'; let i = 0; await p.exposeFunction('captura', async () => { const f = ARGS.fotos.length > 1 ? out.replace(/(\.\w+)$/, `-${++i}$1`) : out; await p.screenshot({ path: f, type: 'jpeg', quality: 88, animations: 'allow', timeout: 90000 }); });
  await p.addInitScript((x) => { window.ARGS = x; }, ARGS); await p.goto(`http://127.0.0.1:${port}/animations/selecciones/tools/memes.html`); await p.waitForFunction(() => !!window.RESULT, null, { timeout: 60000 });
  const r = await p.evaluate(() => Promise.race([window.RESULT, new Promise((f) => setTimeout(() => f({ error: 'más de 400 s' }), 400000))])); if (r.error || r.errors?.length) { console.log(r.error || r.errors); code = 1; }
} finally { await b.close(); await vite.close(); } process.exit(code);
