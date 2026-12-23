#!/usr/bin/env node
// Mide el desfase entre lo que se ve y lo que se oye en la app de verdad, provocando tirones. Sin tarjeta gráfica no se dibuja (las órdenes de pintar se anulan), así que el ritmo es el de un ordenador normal y los tirones los pone la prueba.
// node animations/selecciones/tools/desfase.mjs --keys corona [--anim selecciones] [--seg 30] [--tirones 300] [--cada 1500] [--fijo 0] [--tapa 0] [--raiz .]
//   --tirones ms que se queda bloqueada la página, --cada cuántos ms · --fijo ms de trabajo en todos los fotogramas · --tapa 1: a mitad, esconde la pestaña tres segundos · --previa sagrada: con la película y esa escena (su id en secretos/index.js) montadas de antemano
//   --hz 360: hace como que la pantalla va a esos hercios, y cuenta cuántos fotogramas se pintan y si salen parejos
// El segundo que se oye se calcula espiando a Web Audio y a los <audio>, sin preguntar al código que se prueba. Positivo: la imagen va por detrás del sonido.
import { createServer } from 'vite'; import { createRequire } from 'node:module'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const a = {}; for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) { const k = process.argv[i].slice(2), n = process.argv[i + 1]; a[k] = n === undefined || n.startsWith('--') ? '1' : (i++, n); }
const root = path.resolve(a.raiz || path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..')); let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/')('playwright'); }
const vite = await createServer({ root, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null } }); await vite.listen();
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 480, height: 270 } }); let malas = 0;
p.on('pageerror', (e) => { malas++; console.log('ERROR', e.stack.slice(0, 600)); }); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load|GPU stall/.test(m.text())) { malas++; console.log('[error]', m.text().slice(0, 400)); } });
await p.addInitScript(({ fijo, hz }) => {
  const G = WebGL2RenderingContext.prototype; window.__nada = false; const L = window.__pintados = []; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const f = G[k]; G[k] = function (...x) { if (window.__pasada !== L[L.length - 1]) L.push(window.__pasada); if (!window.__nada) return f.apply(this, x); }; }
  const P = window.__puestas = [], S = AudioBufferSourceNode.prototype, st = S.start, sp = S.stop; S.start = function (w = 0, off = 0, ...r) { P.push({ s: this, ac: this.context, w: Math.max(w, this.context.currentTime), off, d: this.buffer?.duration || 0, loop: r.length > 0 || (this.loop && this.buffer.duration > 30 && this.loopEnd > 0 && this.loopEnd - this.loopStart < .5 * this.buffer.duration) }); return st.call(this, w, off, ...r); }; S.stop = function (w = 0) { const q = P.find((x) => x.s === this); if (q) q.fin = Math.min(q.fin ?? 1e9, this.context.currentTime); return sp.call(this, w); };
  window.__au = []; const pl = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!window.__au.includes(this)) window.__au.push(this); return pl.call(this); };
  let raf = window.requestAnimationFrame.bind(window);
  if (hz) {
    const T = 1000 / hz, C = new MessageChannel(); let cola = [], sig = 0; C.port2.start();
    raf = (f) => cola.push(f); C.port1.onmessage = () => { const n = performance.now(); if (n >= sig) { const v = window.__pasada = Math.floor(n / T) * T; sig = v + T; const F = cola; cola = []; for (const f of F) f(v); } C.port2.postMessage(0); }; C.port2.postMessage(0);
  } window.requestAnimationFrame = (f) => raf((n) => { if (window.__tapada) return void (window.__cola = f); const t = performance.now() + (window.__atasco || 0) + fijo; window.__atasco = 0; while (performance.now() < t); f(n); });
}, { fijo: +(a.fijo || 0), hz: +(a.hz || 0) });
await p.goto(`http://127.0.0.1:${vite.httpServer.address().port}/`); await p.waitForTimeout(1500);
await p.evaluate(async ({ anim, previa }) => { const R = await import('/app/versus/runtime.js'); if (!Object.keys(R.registry).length) await R.loadAnimations(); const T = [0, 1].map((i) => ({ name: 'Equipo ' + i, bar: '#e33', members: ['Joan', 'Lucas', 'Mati', 'Álvaro', 'Pau', 'Marc'].slice(i * 3, i * 3 + 3).map((name) => ({ name })) })); window.__V = (await import('/app/versus/state.js')).vs; let mano = null;
  if (previa) { window.__nada = true; localStorage.setItem('selecciones-escenas', JSON.stringify([previa])); const kit = { ...await import('/app/versus/kit.js'), dom: (await import('/app/versus/dom.js')).dom }, { urlOf, loadAudio } = await import('/app/media.js'); R.registry[anim].rename?.(T); mano = await R.registry[anim].prepara({ id: anim, teams: T, win: false, opts: {}, kit, url: urlOf, audio: loadAudio }, { espera: async () => {}, cuantas: 1 }); await mano.fin; }
  R.play(T, () => {}, { anim, previa: mano }); }, { anim: a.anim || 'selecciones', previa: a.previa });
await p.waitForFunction(() => !document.querySelector('#vsLayer').classList.contains('loading') && window.__sel, null, { timeout: 240000 }); if (a.keys) await p.evaluate(() => window.__sel.M.completa());
await p.evaluate(() => { window.__nada = true; window.__pintados.length = 0; });
if (a.keys) { await p.keyboard.type(a.keys); await p.waitForFunction(() => window.__sel.u !== null && window.__sel.u > .02, null, { timeout: 500000 }); }
const res = await p.evaluate(async ({ seg, tirones, cada, tapa, escena }) => {
  const M = [], t0 = performance.now(); let sig = t0 + cada, tapado = !tapa, base = null;
  const largas = () => { const L = window.__puestas.filter((q) => q.fin === undefined && q.d > 5.5 && !q.loop); return L[L.length - 1]; };
  while (performance.now() - t0 < seg * 1000) {
    await new Promise((r) => setTimeout(r, 40)); const n = performance.now(), S = window.__sel; if (escena && S.u === null) break;
    if (tirones && n > sig) { sig = n + cada; window.__atasco = tirones; continue; }
    if (!tapado && n - t0 > seg * 500) { tapado = true; window.__tapada = true; Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); await new Promise((r) => setTimeout(r, 3000)); Object.defineProperty(document, 'hidden', { value: false, configurable: true }); window.__tapada = false; document.dispatchEvent(new Event('visibilitychange')); requestAnimationFrame(window.__cola); await new Promise((r) => setTimeout(r, 300)); continue; }
    let oye = null; if (escena) { const q = largas(), h = window.__au.filter((x) => !x.paused && x.duration > 5.5 && /banda|tema_|media\//.test(x.src)).pop(); if (q && q.ac.state === 'running') { oye = q.ac.currentTime - (q.ac.outputLatency || 0) - q.w + q.off; } else if (h) oye = h.currentTime; } else if (S.au.t0 !== null) oye = S.au.ac.currentTime - (S.au.ac.outputLatency || 0) - S.au.t0;
    if (oye === null) continue; const v = escena ? S.u : S.t; if (window.__relativo && base === null) base = oye - v; M.push([v, oye - v - (base || 0), window.__puestas.length]);
  } return { M, saltos: window.__puestas.filter((q) => q.d > 5.5 && !q.loop).length, lat: window.__sel.au?.ac?.outputLatency };
}, { seg: +(a.seg || 30), tirones: +(a.tirones ?? 300), cada: +(a.cada || 1500), tapa: +(a.tapa || 0), escena: !!a.keys });
const E = res.M.map((x) => x[1] * 1000), A = E.map(Math.abs).sort((x, y) => x - y), q = (k) => Math.round(A[Math.min(A.length - 1, Math.floor(A.length * k))]);
console.log(JSON.stringify({ que: a.keys || a.anim || 'partido', muestras: E.length, llego: +(res.M.at(-1)?.[0] || 0).toFixed(1), mediana: q(.5), p95: q(.95), peor: q(1), final: Math.round(E.at(-1)), arranquesDePista: res.saltos, latencia: res.lat, errores: malas }));
if (a.hz) {
  const P = (await p.evaluate(() => window.__pintados)).slice(-600), I = P.slice(1).map((x, i) => x - P[i]).sort((x, y) => x - y), m = I.reduce((x, y) => x + y, 0) / I.length, c = I[I.length >> 1];
  console.log(`pantalla de ${a.hz} Hz: ${(1000 / m).toFixed(1)} fotogramas pintados por segundo · un hueco normal, ${c.toFixed(1)} ms · iguales a ese, ${Math.round(I.filter((x) => Math.abs(x - c) < 1).length / I.length * 100)} %`);
}
if (a.ver) console.log(res.M.filter((_, i) => i % 15 === 0).map((x) => `${x[0].toFixed(1)}:${Math.round(x[1] * 1000)}`).join(' '));
await b.close(); await vite.close(); process.exit(0);
