#!/usr/bin/env node
// Graba la película en la app de verdad, fotograma a fotograma (sin tarjeta gráfica) y con rótulos. Reparte los tramos entre varios navegadores.
// node animations/selecciones/tools/grabar.mjs --de 0 --a 25 [--win 1] [--size 1280x720] [--fps 30] [--escala .75] [--hilos 3] [--teams 2x5] [--paises España,Argentina] [--salto 1] --out /tmp/cine
// Deja NNNNN.jpg en la carpeta; si un fotograma ya existe, no lo repite. --salto 15: solo uno de cada 15.
// --solo-sonido 1: no dibuja; apunta lo que la película pide al audio en cada instante y deja la mezcla en sonido.wav.
// --clave sagrada: en vez de la película, graba la escena secreta de esa palabra; los segundos son los de la escena (el fotograma 0 no sale) y su sonido es media/selecciones/<clave>.mp3 si lo tiene.
// --gpu 1: con el Chrome y la tarjeta gráfica del ordenador (en un Mac, minutos en vez de horas; con --hilos 1).
// Después: ffmpeg -framerate 30 -i /tmp/cine/%05d.jpg -i /tmp/cine/sonido.wav -c:v libx264 -crf 20 -pix_fmt yuv420p -c:a aac -shortest cine.mp4
import { createServer } from 'vite'; import { execSync } from 'node:child_process'; import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';

const a = {};
for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) { const k = process.argv[i].slice(2), n = process.argv[i + 1]; a[k] = n === undefined || n.startsWith('--') ? '1' : (i++, n); }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), [w, h] = (a.size || '1280x720').split('x').map(Number), [nt, np] = (a.teams || '2x5').split('x').map(Number);
const fps = +(a.fps || 30), out = a.out || '/tmp/cine', salto = +(a.salto || 1), mudo = !!a['solo-sonido'], hilos = mudo ? 1 : +(a.hilos || 3);
const de = Math.round(+(a.de || 0) * fps), hasta = Math.round(+(a.a || 25) * fps), TROZO = 60, PREVIOS = 8, clave = a.clave || '';
fs.mkdirSync(out, { recursive: true });
const fichero = (i) => path.join(out, String(i).padStart(5, '0') + '.jpg');

let pw; try { pw = await import('playwright'); } catch { const g = execSync('npm root -g').toString().trim(); pw = await import(pathToFileURL(createRequire(g + '/x.js').resolve('playwright')).href); } pw = pw.chromium ? pw : pw.default;
const base = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers'; let exe; try { exe = fs.readdirSync(base).filter((d) => /^chromium-/.test(d)).map((d) => ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((x) => path.join(base, d, x)).find(fs.existsSync)).find(Boolean); } catch {}
// audio.js, con un apuntador delante que guarda cada llamada y su instante
const apuntador = { name: 'apuntador', transform(c, id) { if (id.split('?')[0].endsWith('/selecciones/audio/audio.js')) return c.replace('export function createAudio(', 'export function createAudio(...x) { const r = createAudio0(...x), { F, paises, larga, win, gana } = x[1]; window.__pide = { F, paises, larga, win, gana }; return new Proxy(r, { get: (o, k) => typeof o[k] === "function" ? (...y) => { if (k !== "load") (window.__son ||= []).push([window.__vt || 0, k, y]); return o[k](...y); } : o[k] }); }\nfunction createAudio0('); } };
// nombres y dorsales salen de un azar aparte: así todos los navegadores sacan los mismos aunque carguen en otro orden
const reparto = { name: 'reparto', transform(c, id) { if (id.split('?')[0].endsWith('/selecciones/pelicula.js')) { if (!c.includes('rnd = Math.random')) throw new Error('pelicula.js ya no recibe rnd: revisa grabar.mjs'); return c.replace('rnd = Math.random', 'rnd = window.__reparto'); } } };
// el segundo de la escena secreta que está en pantalla (-1: ninguna)
const reloj = { name: 'reloj', transform(c, id) { if (id.split('?')[0].endsWith('/selecciones/play.js')) { if (!c.includes('get t() { return t; }')) throw new Error('play.js ha cambiado: revisa grabar.mjs'); return c.replace('get t() { return t; }', 'get u() { return modo ? modo.t : -1; }, get t() { return t; }'); } } };
const vite = await createServer({ root, logLevel: 'error', plugins: [apuntador, reparto, reloj], server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } }); await vite.listen();
const navegador = { ...(a.gpu ? { channel: 'chrome' } : { executablePath: exe }), args: [...(a.gpu ? ['--ignore-gpu-blocklist', '--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']), '--autoplay-policy=no-user-gesture-required', '--mute-audio'] };
const url = `http://127.0.0.1:${vite.httpServer.address().port}/`;

// Se ejecuta antes que la página: azar repetible, y reloj propio para requestAnimationFrame, setTimeout y las animaciones CSS.
function preparaPagina() {
  const azar = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; Math.random = azar(20261222); window.__reparto = azar(7);
  const raf = window.requestAnimationFrame.bind(window), st = window.setTimeout.bind(window), ct = window.clearTimeout.bind(window);
  let mano = false, vt = 0, id = 1e6, cuadros = [], relojes = []; const inicio = new WeakMap();
  window.requestAnimationFrame = (f) => { if (f.name === 'cuadro') { window.__lista = true; return 0; } if (!mano) return raf(f); cuadros.push(f); return ++id; };
  window.setTimeout = (f, ms = 0, ...r) => { if (!mano) return st(f, ms, ...r); relojes.push({ id: ++id, t: vt + ms / 1000, f: () => f(...r) }); return id; };
  window.clearTimeout = (i) => { if (i > 1e6) relojes = relojes.filter((x) => x.id !== i); else ct(i); };
  const anima = () => { for (const x of document.getAnimations()) { if (!inicio.has(x)) { inicio.set(x, vt); x.pause(); } x.currentTime = (vt - inicio.get(x)) * 1000; } };
  window.__cine = {
    empieza() { mano = true; window.__son = []; const E = window.__sel.M.E; this.dibuja = E.frame; E.setScale = () => {}; window.__sel.para(); },
    paso(dt, ver) {
      const E = window.__sel.M.E; E.frame = ver ? this.dibuja : () => {}; vt += dt; window.__vt = vt;
      const v = relojes.filter((x) => x.t <= vt).sort((p, q) => p.t - q.t); relojes = relojes.filter((x) => x.t > vt); v.forEach((x) => x.f());
      window.__sel.avanza(dt); const c = cuadros; cuadros = []; c.forEach((f) => f(vt * 1000)); anima(); return window.__cineEscena ? window.__sel.u : window.__sel.t;
    },
    salta(n, dt) { for (let i = 0; i < n; i++) this.paso(dt, false); },
    async quieto() { await Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r; }))); await new Promise((r) => raf(() => raf(r))); },
  };
}

// Repite las llamadas apuntadas sobre un audio sin tiempo real. La página ya tiene el reloj a mano, así que se usa un marco limpio.
async function mezcla([son, seg, pide]) {
  const m = document.createElement('iframe'); m.src = '/robots.txt'; document.body.append(m); await new Promise((r) => { m.onload = r; }); const W = m.contentWindow;
  W.eval('window.__trae = () => import("/animations/selecciones/audio/audio.js?limpio")'); const { createAudio } = await W.__trae();
  const SR = 44100, ac = new W.OfflineAudioContext(2, Math.round(seg * SR), SR), au = createAudio({ url: (k) => '/media/' + k }, { ...pide, ac }); await au.load();
  const por = new Map(); for (const x of son) { const i = Math.max(1, Math.round(x[0] * 30)); por.has(i) ? por.get(i).push(x) : por.set(i, [x]); }
  for (const [i, L] of por) if (i / 30 < seg) ac.suspend(i / 30).then(() => { for (const [, k, y] of L) au[k]?.(...y); ac.resume(); });
  const b = await ac.startRendering(), I = b.getChannelData(0), D = b.getChannelData(1), o = new Int16Array(I.length * 2), q = (v) => Math.max(-1, Math.min(1, v)) * 32767; for (let i = 0; i < I.length; i++) { o[2 * i] = q(I[i]); o[2 * i + 1] = q(D[i]); }
  const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s);
}
function wav(b64) { const d = Buffer.from(b64, 'base64'), c = Buffer.alloc(44); c.write('RIFF', 0); c.writeUInt32LE(36 + d.length, 4); c.write('WAVEfmt ', 8); c.writeUInt32LE(16, 16); c.writeUInt16LE(1, 20); c.writeUInt16LE(2, 22); c.writeUInt32LE(44100, 24); c.writeUInt32LE(176400, 28); c.writeUInt16LE(4, 32); c.writeUInt16LE(16, 34); c.write('data', 36); c.writeUInt32LE(d.length, 40); return Buffer.concat([c, d]); }

const trozos = []; for (let i = de; i < hasta; i += TROZO) { const L = []; for (let k = i; k < Math.min(hasta, i + TROZO); k++) if (!(clave && k === 0) && k % salto === 0 && !fs.existsSync(fichero(k))) L.push(k); if (L.length) trozos.push(L); }
const total = trozos.reduce((n, L) => n + L.length, 0), T0 = Date.now(); let hechos = 0, elenco = '';
async function hilo(q) {
  const b = await pw.chromium.launch(navegador);
  try {
    const p = await b.newPage({ viewport: { width: w, height: h } }), vistos = new Set(); let resto = false; p.on('console', (m) => { if (/: resto/.test(m.text())) resto = true; }); p.setDefaultTimeout(180000);
    p.on('console', (m) => { const s = m.text().slice(0, 500); if (m.type() !== 'error' && m.type() !== 'warning' || /GPU stall|Failed to load resource/.test(s) || vistos.has(s)) return; vistos.add(s); console.log(`[${q}] ${s}`); }); p.on('pageerror', (e) => console.log(`[${q}] ERROR ${e.stack.slice(0, 900)}`));
    await p.addInitScript(preparaPagina); await p.goto(url); await p.waitForTimeout(500);
    await p.evaluate(async ([win, nt, np, paises]) => {
      const R = await import('/app/versus/runtime.js'); if (!Object.keys(R.registry).length) await R.loadAnimations();
      const NN = ['Joan', 'Lucas', 'Mati', 'Álvaro', 'Pau', 'Marc', 'Jorge', 'Dani', 'Carlos', 'Sergio', 'Marta', 'Iker', 'Laia', 'Nico', 'Hugo', 'Ana', 'Raúl', 'Bruno', 'Víctor', 'Óscar']; let k = 0;
      const all = Array.from({ length: nt }, (_, i) => ({ name: 'Equipo ' + (i + 1), bar: '#c33', members: Array.from({ length: np }, () => ({ name: NN[k++ % NN.length] })) }));
      R.registry.selecciones.rename = (L) => L.forEach((x, i) => { x.name = paises[i % paises.length] + (i >= paises.length ? ' B' : ''); }); R.registry.selecciones.rename(all); R.play(win ? [all[0]] : all, () => {}, { anim: 'selecciones', win, all, winIdx: 0 });
    }, [!!a.win, nt, np, (a.paises || 'España,Argentina,Brasil,Francia,Portugal,Italia').split(',')]);
    await p.waitForFunction(() => window.__lista && window.__sel, null, { timeout: 180000 });
    await p.addStyleTag({ content: '#vsSkip{display:none!important}' });   // el botón de salir no pinta nada en un vídeo
    await p.evaluate(async (escala) => { await window.__sel.M.completa(); await document.fonts.ready; window.__sel.M.E.setScale(escala); }, +(a.escala || 1));
    if (clave) {      // la escena se monta con el reloj de verdad; a partir de la cortina, a mano
      await p.evaluate(async () => { const S = window.__sel; window.__cineEscena = true; S.para(); S.t = 20; await new Promise((f) => setTimeout(f, 80)); S.avanza(.03); }); await p.keyboard.type(clave);
      await p.waitForFunction(() => window.__sel.escena(), null, { timeout: 180000 }); for (let i = 0; i < 180 && !resto && clave === 'sagrada'; i++) await p.waitForTimeout(500);      // sagrada sigue calentando con la escena en marcha
    }
    await p.evaluate(() => window.__cine.empieza());
    if (mudo) { await p.evaluate(([n, dt]) => window.__cine.salta(n, dt), [hasta, 1 / fps]); const [son, pide] = await p.evaluate(() => [window.__son, window.__pide]); fs.writeFileSync(path.join(out, 'sonido.json'), JSON.stringify(son)); fs.writeFileSync(path.join(out, 'sonido.wav'), wav(await p.evaluate(mezcla, [son, hasta / fps, pide]))); return; }
    const quien = await p.evaluate(() => JSON.stringify(window.__sel.M.gente.map((g) => [g.alias || g.shirt || g.name, g.num ?? g.number ?? g.dorsal]))); elenco ||= quien; if (quien !== elenco) throw new Error('este navegador ha sorteado otros nombres'); if (!q) console.log(quien);
    console.log(`[${q}] lista en ${((Date.now() - T0) / 1000).toFixed(0)} s`);
    let hecho = 0; if (clave) { const u = await p.evaluate((dt) => { let u = -1; for (let i = 0; i < 300 && u < 0; i++) u = window.__cine.paso(dt, true); return u; }, 1 / fps); if (u < 0) throw new Error('la escena no ha empezado'); hecho = 1; }                                                                                                            // pasos dados; el fotograma i enseña t = (i + 1) / fps
    for (let L; (L = trozos.shift());) for (const i of L) {
      const previos = Math.min(PREVIOS, i - hecho), n = i - previos - hecho; if (n > 0) await p.evaluate(([n, dt]) => window.__cine.salta(n, dt), [n, 1 / fps]);
      const t = await p.evaluate(async ([previos, dt]) => { let t; for (let k = 0; k <= previos; k++) t = window.__cine.paso(dt, true); await window.__cine.quieto(); return t; }, [i - hecho - Math.max(0, n), 1 / fps]); hecho = i + 1;
      if (Math.abs(t - hecho / fps) > .002) throw new Error(`desfase: fotograma ${i} en t=${t}`);
      await p.screenshot({ path: fichero(i) + '.tmp', type: 'jpeg', quality: 95 }); fs.renameSync(fichero(i) + '.tmp', fichero(i));
      if (++hechos % 30 === 0) { const s = (Date.now() - T0) / 1000; console.log(`${hechos}/${total} · ${(s / hechos).toFixed(2)} s por fotograma · quedan ${((total - hechos) * s / hechos / 60).toFixed(1)} min`); }
    }
  } finally { await b.close(); }
}
let fallo = 0;
await Promise.all(Array.from({ length: Math.min(hilos, mudo ? 1 : trozos.length) }, (_, q) => hilo(q).catch((e) => { fallo = 1; console.log(`[${q}] ${e.stack.slice(0, 900)}`); })));
await vite.close(); console.log(`${hechos} fotogramas en ${((Date.now() - T0) / 1000).toFixed(0)} s`); process.exit(fallo);
