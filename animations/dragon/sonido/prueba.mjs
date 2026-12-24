// Pasa la escena entera por el motor sin esperar a que suene y guarda el resultado, para medirlo:  node animations/dragon/sonido/prueba.mjs [carpeta] [--que fuentes,unica] [--solo rugido+aire] [--salida auriculares|envolvente|5.1|7.1] [--sin-eco] [--viaje] [--sin balon+lente]
// Necesita el servidor de desarrollo en marcha (BASE, por defecto http://localhost:5173) y Playwright.
import { createRequire } from 'node:module'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'), a = process.argv.slice(2), op = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : ''), dir = a[0] && !a[0].startsWith('--') ? a[0] : '/tmp', B = process.env.BASE || 'http://localhost:5173';
const nav = await chromium.launch(), p = await nav.newPage(); p.on('console', (m) => console.log(m.type(), m.text())); p.on('pageerror', (e) => console.log('ERROR', e.message)); await p.goto(`${B}/animations/dragon/sonido/oye.html?quieta=1`);
for (const que of (op('--que') || 'fuentes,unica').split(',')) {
  const r = await p.evaluate(async ({ que, solo, salida, sinEco, viaje, sin }) => {
    const { creaSonidoDragon } = await import('/animations/dragon/sonido/index.js'), zonas = viaje ? (await import('/animations/dragon/sonido/mundos.js')).mundos : [], canales = { '5.1': 6, '7.1': 8, '7.1.4': 12 }[salida] || 2, ac = new OfflineAudioContext(canales, (viaje ? 35 : 12) * 48000, 48000), son = await creaSonidoDragon({ ac, salida: salida || 'altavoces', unica: '/animations/dragon/sonido/assets/mezcla-unica.mp3', solo: solo ? solo.split('+') : null, sinEco, zonas, sin: sin ? sin.split('+') : [] });
    son.compara(que === 'unica');
    const t0 = performance.now(); son.entero(); const armar = performance.now() - t0, b = await ac.startRendering(), x = new Int16Array(b.length * canales);
    for (let c = 0; c < canales; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) x[i * canales + c] = Math.max(-32768, Math.min(32767, Math.round(d[i] * 32767))); }
    let s = ''; const u = new Uint8Array(x.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { ms: performance.now() - t0, armar, pcm: btoa(s) };
  }, { que, solo: op('--solo'), salida: op('--salida'), sinEco: a.includes('--sin-eco'), viaje: a.includes('--viaje'), sin: op('--sin') });
  const f = `${dir}/dragon-${que}${op('--solo') ? '-' + op('--solo') : ''}.pcm`; fs.writeFileSync(f, Buffer.from(r.pcm, 'base64')); console.log(f, `calcularlo ha costado ${Math.round(r.ms)} ms (${Math.round(r.armar)} de programar)`);
}
await nav.close();
