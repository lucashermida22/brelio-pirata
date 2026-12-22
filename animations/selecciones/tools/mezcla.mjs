#!/usr/bin/env node
// Graba a WAV la mezcla que haría audio.js, más rápido que en tiempo real (OfflineAudioContext en Chromium).
//   node animations/selecciones/tools/mezcla.mjs --acto at|win|dep --seg 30 --paises es,br --larga 1 --jugadores 5 --out /tmp/mezcla.wav
// Simula lo que pone la dirección: helicóptero, fichas de jugador (las de formacion()) y la secuencia «dep».
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const acto = arg('acto', 'at'), seg = +arg('seg', 30), out = arg('out', '/tmp/mezcla.wav'), paises = arg('paises', 'es,ar').split(','), larga = arg('larga', '0') === '1', porEquipo = +arg('jugadores', 5);
let chromium; try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire('/opt/')('playwright')); }
process.chdir(new URL('../../..', import.meta.url).pathname);
const srv = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' }); await srv.listen();
const url = srv.resolvedUrls.local[0], nav = await chromium.launch(), pag = await nav.newPage();
pag.on('console', (m) => console.log('[página]', m.text())); pag.on('pageerror', (e) => console.log('[error]', e.message));
await pag.route('**/vacia.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>x</title>' }));
await pag.goto(url + 'vacia.html');
const res = await pag.evaluate(async ({ acto, seg, paises, larga, porEquipo, gana }) => {
  const { createAudio } = await import('/animations/selecciones/audio/audio.js'), { formacion } = await import('/animations/selecciones/camaras.js');
  const F = formacion(paises.map(() => ({ members: Array(porEquipo).fill({}) })), { larga }), fichas = F.cards.map((q) => q.a); console.log(JSON.stringify({ himnos: F.himnos, bloques: F.bloques, fin: F.tFinal }));
  const SR = 44100, ac = new OfflineAudioContext(2, seg * SR, SR), paso = 1 / 30;
  const au = createAudio({ url: (k) => '/media/' + k, win: acto === 'win', opts: { winIdx: gana } }, { ac, F, paises, larga, win: acto === 'win' });
  await au.load(); if (acto === 'dep') { au.music('dep', { gain: 0 }); await new Promise((r) => setTimeout(r, 1500)); au.stopAll(.01); }
  let carta = 0, err = null, corte = false;
  const cuadro = (t) => {
    if (acto === 'at') {
      au.at(t);
      if (t < 12.5) { const z = t < 3.3 ? (t - 1.7) * 60 : t < 8.3 ? 30 : (t - 10.4) * 40; au.heli({ dist: Math.hypot(z, 9), pan: Math.max(-1, Math.min(1, z / 30)), vel: t < 3.3 ? (z < 0 ? 60 : -60) * Math.min(1, Math.abs(z) / 20) : 0 }); }
      while (t >= fichas[carta]) { au.play('carta'); carta++; }
    } else if (acto === 'win') au.win(t);
    else if (!corte) { corte = true; au.stopAll(.15); au.play('focos_off'); au.music('dep'); }
  };
  cuadro(0);
  for (let i = 1; i * paso < seg; i++) ac.suspend(i * paso).then(() => { try { cuadro(ac.currentTime); } catch (e) { err = e.stack; } ac.resume(); });
  const b = await ac.startRendering(); if (err) console.log(err);
  const L = b.getChannelData(0), R = b.getChannelData(1), o = new Float32Array(L.length * 2); for (let i = 0; i < L.length; i++) { o[2 * i] = L[i]; o[2 * i + 1] = R[i]; }
  const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s);
}, { acto, seg, paises, larga, porEquipo, gana: +arg('gana', 0) });
await nav.close(); await srv.close();
const pcm = Buffer.from(res, 'base64'), h = Buffer.alloc(44);
h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(352800, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
fs.writeFileSync(out, Buffer.concat([h, pcm])); console.log(out, seg + ' s'); process.exit(0);
