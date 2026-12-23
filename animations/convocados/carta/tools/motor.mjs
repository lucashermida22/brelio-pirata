// Abre esculpe.html en un Chromium sin ventana y le pide relieves. Con playwright instalado; sirve la raíz del repo.
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { createRequire } from 'node:module'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), RAIZ = path.resolve(import.meta.dirname, '../../../..'), TIPO = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.css': 'text/css', '.json': 'application/json' };
export async function abre(pagina = '/animations/convocados/carta/tools/esculpe.html', vista = { width: 800, height: 600 }) {
  const s = createServer(async (q, a) => { try { const f = path.join(RAIZ, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(RAIZ)) throw 0; const b = await readFile(f); a.setHeader('content-type', TIPO[path.extname(f)] || 'application/octet-stream'); a.end(b); } catch { a.statusCode = 404; a.end(); } }).listen(0, '127.0.0.1'); await new Promise((o) => s.once('listening', o));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: vista }); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text()) && console.log(m.text().slice(0, 600))); p.on('pageerror', (e) => console.log('' + e));
  await p.goto(`http://127.0.0.1:${s.address().port}${pagina}`); await p.waitForFunction(() => window.listo, null, { timeout: 60000 });
  return { p, cierra: async () => { await b.close(); s.close(); } };
}
