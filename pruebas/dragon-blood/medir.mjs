// Mide las dos versiones por turnos, en la misma máquina: node medir.mjs [vueltas]. Deja resultado.json, nativo.raw (BGRA 2560x1440) y web.png.
// Abre un Chrome propio, sin ventana y con perfil temporal; solo cierra ese. node medir.mjs sirve   deja la página en http://localhost:5405
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn, execFileSync } from 'node:child_process';
const A = import.meta.dirname, PAK = path.join(A, 'dragon.pak'), P = +(process.env.PUERTO || 5405), CH = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'; let llega;
const tipo = { '.html': 'text/html', '.js': 'text/javascript', '.wgsl': 'text/plain' };
http.createServer((q, r) => {
  if (q.method === 'POST') { const b = []; q.on('data', (x) => b.push(x)).on('end', () => { r.end(); llega?.(Buffer.concat(b)); }); return; }
  const n = new URL(q.url, 'http://x').pathname.slice(1) || 'index.html', f = n === 'dragon.pak' ? PAK : ['index.html', 'dragon.js', 'dragon.wgsl'].includes(n) ? path.join(A, 'web', n) : null;
  if (!f) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': tipo[path.extname(f)] || 'application/octet-stream', 'content-length': fs.statSync(f).size }); fs.createReadStream(f).pipe(r);
}).listen(P, '127.0.0.1');
if (process.argv[2] === 'sirve') console.log(`http://localhost:${P}`); else {
  const arbol = (id) => { const t = execFileSync('ps', ['-axo', 'pid=,ppid=,rss=']).toString().trim().split('\n').map((l) => l.trim().split(/\s+/).map(Number)), mios = new Set([id]); let s = 0; for (let k = 0; k < 4; k++) for (const [p, pp] of t) if (mios.has(pp)) mios.add(p); for (const [p, , m] of t) if (mios.has(p)) s += m; return s / 1024; };
  const vigila = (id) => { let pico = 0; const r = setInterval(() => { try { pico = Math.max(pico, arbol(id)); } catch {} }, 250); return () => { clearInterval(r); return Math.round(pico); }; };
  const nativo = (...a) => new Promise((ok, no) => { const h = spawn('./dragon', a, { cwd: path.join(A, 'nativo') }), v = vigila(h.pid); let s = ''; h.stdout.on('data', (x) => { s += x; }); h.stderr.on('data', (x) => process.stderr.write(x)); h.on('exit', (c) => (c ? no(new Error(`nativo: ${c}`)) : ok({ s, memoria_MB: v() }))); });
  const chrome = (url) => new Promise((ok, no) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'dragon-')), h = spawn(CH, ['--headless=new', `--user-data-dir=${d}`, '--no-first-run', '--window-size=2560,1440', '--force-device-scale-factor=1', ...(process.env.CHROME_MAS || '').split(' ').filter(Boolean), `http://localhost:${P}/?avisa=1&${url}`], { stdio: 'ignore' }), v = vigila(h.pid);
    const fin = (f) => { clearTimeout(tope); llega = null; const memoria_MB = v(); h.on('exit', () => { fs.rmSync(d, { recursive: true, force: true, maxRetries: 9, retryDelay: 300 }); f(memoria_MB); }); h.kill(); }; const tope = setTimeout(() => fin(() => no(new Error('Chrome no contesta'))), 150000); llega = (b) => fin((m) => ok({ b, memoria_MB: m }));
  });
  const N = +(process.argv[2] || 3), todo = { nativo: [], web: [] };
  for (let k = 0; k < N; k++) {
    if (!process.env.SOLO_WEB) { const n = await nativo('banco'), r = { memoria_MB: n.memoria_MB }; for (const l of n.s.trim().split('\n')) { const [a, ...x] = l.split(' '); if (x.length === 1) r[a] = +x[0]; else { r[a] = {}; for (let i = 0; i < x.length; i += 2) r[a][x[i]] = +x[i + 1]; } } todo.nativo.push(r); console.log('nativo', JSON.stringify(r)); }
    const w = await chrome('banco=1' + (process.env.CORTO || '')), r = { memoria_MB: w.memoria_MB, ...JSON.parse(w.b) }; todo.web.push(r); console.log('web   ', JSON.stringify(r));
  }
  fs.writeFileSync(path.join(A, 'resultado.json'), JSON.stringify(todo, null, 1));
  if (!process.env.SOLO_WEB) await nativo('foto', '2.35', '../nativo.raw'); fs.writeFileSync(path.join(A, 'web.png'), (await chrome('foto=1&t=2.35')).b); process.exit();
}
