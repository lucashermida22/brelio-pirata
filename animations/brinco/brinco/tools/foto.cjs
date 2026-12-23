// node foto.cjs salida.png "guion=corre&t=2&lado=.7" [ancho alto]      con t=1,1.2,1.4 salen salida-0.png, salida-1.png...
//      foto de la página de prueba, sin tarjeta gráfica
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const raiz = path.resolve(__dirname, '../../../..'), TIPO = { js: 'text/javascript', html: 'text/html', webp: 'image/webp', png: 'image/png' };
  const s = http.createServer((q, r) => { const f = path.join(raiz, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': TIPO[f.split('.').pop()] || 'application/octet-stream', 'content-length': b.length }); r.end(b); } }); }).listen(0);
  await new Promise((r) => s.on('listening', r)); const [sale, consulta, w = 960, h = 600] = process.argv.slice(2), ts = (new URLSearchParams(consulta).get('t') || '0').split(',').map(Number);
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader'] }), p = await b.newPage({ viewport: { width: +w, height: +h } }); let errores = 0;
  p.on('console', (m) => { if (m.type() === 'error' && errores++ < 5) console.log(m.text().slice(0, 900)); }); p.on('pageerror', (e) => console.log('PAGINA', e.message));
  const c0 = Date.now(); await p.goto(`http://localhost:${s.address().port}/animations/brinco/brinco/prueba/index.html?escala=1&${consulta}`); await p.waitForFunction('window.listo||window.fallo', null, { timeout: 120000 }); const c1 = Date.now();
  if (await p.evaluate('window.fallo||""')) console.log('FALLO', await p.evaluate('window.fallo')); else { await p.evaluate(`document.querySelector('#m').remove()`); for (const [i, t] of ts.entries()) { await p.evaluate(`salta(${t}, ${process.env.ULT || 10})`); await p.screenshot({ path: ts.length > 1 ? sale.replace(/\.(\w+)$/, `-${i}.$1`) : sale }); } console.log(sale, 'arranca', c1 - c0, 'pinta', Date.now() - c1); }
  await b.close(); s.close();
})();
