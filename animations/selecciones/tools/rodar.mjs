#!/usr/bin/env node
// Vídeo de una página de pruebas (las de shot.mjs), fotograma a fotograma y con el desenfoque de movimiento de verdad. Sin tarjeta gráfica.
// node animations/selecciones/tools/rodar.mjs --mod tools/prueba-ana-apertura.js --fn apertura --de 14.1 --a 22 [--fps 24] [--size 960x540] [--hilos 4] [--salto 1] [--opts '{}'] --out /tmp/r
// Deja NNNNN.jpg en la carpeta y no repite los que ya están. --salto 12: solo uno de cada 12.
// Después: ffmpeg -framerate 24 -i /tmp/r/%05d.jpg -c:v libx264 -crf 19 -pix_fmt yuv420p r.mp4
import { createServer } from 'vite'; import { execSync } from 'node:child_process'; import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';

const a = {}; for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) { const k = process.argv[i].slice(2), n = process.argv[i + 1]; a[k] = n === undefined || n.startsWith('--') ? '1' : (i++, n); }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), size = (a.size || '960x540').split('x').map(Number), de = +(a.de || 0), fps = +(a.fps || 24), salto = +(a.salto || 1), hilos = +(a.hilos || 4), out = a.out || '/tmp/rodar', PREVIOS = 6;
fs.mkdirSync(out, { recursive: true }); const fichero = (i) => path.join(out, String(i).padStart(5, '0') + '.jpg');
const faltan = []; for (let i = 0; i < Math.round((+a.a - de) * fps); i++) if (i % salto === 0 && !fs.existsSync(fichero(i))) faltan.push(i);
// trozos cortos y seguidos: los primeros planos cuestan más que los generales, así ningún navegador se queda sin trabajo
const trozos = []; for (let i = 0; i < faltan.length; i += 24) trozos.push(faltan.slice(i, i + 24));
let pw; try { pw = await import('playwright'); } catch { const g = execSync('npm root -g').toString().trim(); pw = await import(pathToFileURL(createRequire(g + '/x.js').resolve('playwright')).href); } pw = pw.chromium ? pw : pw.default;
const base = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers'; let exe; try { exe = fs.readdirSync(base).filter((d) => /^chromium-/.test(d)).map((d) => ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((x) => path.join(base, d, x)).find(fs.existsSync)).find(Boolean); } catch {}
const vite = await createServer({ root, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } }); await vite.listen(); const url = `http://127.0.0.1:${vite.httpServer.address().port}/animations/selecciones/tools/shot.html`, T0 = Date.now(); let hechos = 0;

async function hilo(q) {
  const b = await pw.chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  try {
    const p = await b.newPage({ viewport: { width: size[0], height: size[1] } }), vistos = new Set(); p.setDefaultTimeout(180000);
    p.on('console', (m) => { const s = m.text().slice(0, 500); if (m.type() !== 'error' || /favicon/.test(s) || vistos.has(s)) return; vistos.add(s); console.log(`[${q}] ${s}`); }); p.on('pageerror', (e) => console.log(`[${q}] ERROR ${e.stack.slice(0, 900)}`));
    await p.addInitScript((x) => { window.ARGS = x; }, { mods: [`${a.mod}:${a.fn || 'default'}`], cams: ['0,2,8>0,1,0@40'], t: [de], size, env: a.env || 'night', lights: 0, n: 1, steps: 1, near: .1, opts: a.opts ? JSON.parse(a.opts) : undefined });
    await p.goto(url); await p.waitForFunction(() => !!window.RESULT); const r = await p.evaluate(() => window.RESULT.then((x) => x.error)); if (r) throw new Error(r);
    let ultimo = -99;
    for (let L; (L = trozos.shift());) for (const i of L) {
      const previos = i === ultimo + 1 ? 0 : PREVIOS; ultimo = i;                                                            // si no viene seguido, unos cuantos antes para llenar el historial
      const d = await p.evaluate(([t, dt, n]) => { const E = window.E; for (let k = n; k >= 0; k--) E.frame(Math.max(0, t - k * dt)); return document.getElementById('c').toDataURL('image/jpeg', .93); }, [de + i / fps, 1 / fps, previos]);
      fs.writeFileSync(fichero(i), Buffer.from(d.split(',')[1], 'base64')); hechos++;
    }
  } finally { await b.close(); }
}
let fallo = 0; try { await Promise.all(Array.from({ length: Math.min(hilos, trozos.length) }, (_, q) => hilo(q))); } catch (e) { console.log(e.stack); fallo = 1; } await vite.close();
console.log(`${hechos} fotogramas en ${((Date.now() - T0) / 1000).toFixed(0)} s · ${out}`); process.exit(fallo);
