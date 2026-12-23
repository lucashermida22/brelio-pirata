// Graba una toma de toma.html:  node animations/dragon/tools/toma.mjs http://localhost:PUERTO/animations/dragon/toma.html?plano=plano-rasante salida.mp4 [fotogramas=90] [desde=0]
// Necesita Playwright y ffmpeg. CHROME=ruta usa ese Chrome y su gráfica. Los fotogramas quedan en salida.mp4.d; los que ya están no se repiten.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.NODE_PATH?.split(':')[0] || process.cwd()}/`)('playwright');
const [, , url, sale, cuantos = 90, desde = 0] = process.argv, dir = `${sale}.d`, fps = 30; mkdirSync(dir, { recursive: true });
const soft = process.env.SIN_GRAFICA ? ['--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader'] : [];
const b = await chromium.launch({ headless: !process.env.CHROME, ...(process.env.CHROME && { executablePath: process.env.CHROME }), args: ['--enable-unsafe-webgpu', ...soft] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.on('pageerror', (e) => console.log(e.message));
await p.goto(url); await p.waitForFunction('window.lista || window.falla', null, { timeout: 300000 }); const mal = await p.evaluate('window.falla'); if (mal) { console.log(mal); process.exit(1); }
const T = Date.now(); let hechos = 0;
for (let i = +desde; i < +cuantos; i++) {
  const f = `${dir}/${String(i).padStart(4, '0')}.jpg`; if (existsSync(f)) continue;
  writeFileSync(f, Buffer.from(await p.evaluate(([k, r]) => window.toma(k, r), [i, fps]), 'base64')); hechos++;
  if (hechos === 1 || hechos % 10 === 0) console.log(`fotograma ${i + 1} de ${cuantos}, ${((Date.now() - T) / hechos / 1000).toFixed(1)} s cada uno`);
}
await b.close();
// sale de un blanco dorado, como acaba la cascada
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fps), '-start_number', String(desde), '-i', `${dir}/%04d.jpg`, '-vf', 'fade=in:0:14:color=0xFFF0CC,format=yuv420p', '-c:v', 'libx264', '-crf', '12', '-preset', 'slow', '-r', String(fps), '-movflags', '+faststart', '-an', sale]);
console.log(`listo: ${sale}`);
