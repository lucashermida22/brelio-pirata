// Juega una partida entera sin manos, la graba sin altavoces y mide.  BASE=http://localhost:5199 node animations/brinco/sonido/prueba.mjs [salida.wav] [carpeta de fotogramas]
// SOLO=efectos,campana deja oír solo esos grupos, para medir uno sin los demás.
import { createRequire } from 'node:module'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'), B = process.env.BASE || 'http://localhost:5173', [wav, fot] = process.argv.slice(2), DUR = 107;
const nav = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await nav.newPage({ viewport: { width: 1280, height: 720 } }); let mal = 0; const di = (n, ok, d = '') => { console.log(ok ? 'bien' : 'MAL ', n, d); if (!ok) mal++; };
p.on('pageerror', (e) => di('sin errores en la página', false, e.message)); p.on('console', (m) => /error|warn/.test(m.type()) && di('consola', false, m.text()));
if (fot) { fs.mkdirSync(fot, { recursive: true }); await p.exposeFunction('guarda', (i, d) => fs.writeFileSync(`${fot}/${String(i).padStart(5, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64'))); }
await p.goto(`${B}/animations/brinco/sonido/oye.html?quieta`); await p.waitForFunction(() => window.prueba);
const R = await p.evaluate(async ({ DUR, fot, solo }) => {
  const S = 48000, { creaSonido, creaFalsa, creaSola, pinta, pon } = window.prueba, ac = new OfflineAudioContext(2, S * DUR, S), juego = creaFalsa(), son = creaSonido(juego, { ac }), L = [], capas = [], N = DUR * 60; await son.arranca(); if (solo) for (const g of ['ambiente', 'gigante', 'efectos', 'musica', 'campana', 'voz', 'eco']) if (!solo.includes(g)) son.motor.grupo(g, 0, 0); pon(juego, son); const pend = [], sola = creaSola(); let fin = null, tT = 0;
  juego.oye((e) => { L.push({ que: e.que, x: e.tramo ?? e.estilo ?? e.vueltas ?? e.fuerza ?? e.total ?? '', t: ac.currentTime }); if (e.que === 'fin') fin = ac.currentTime; });
  for (let i = 0; i < N; i++) ac.suspend(i / 60).then(async () => {
    juego.paso(1 / 60, sola(juego.ve)); son.cuadro(1 / 60); await son.espera(); await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); if (i % 6 === 0) { const v = juego.ve; if (v.turbo > 0) tT = i / 60; capas.push({ t: ac.currentTime, turbo: v.turbo, sinTurbo: i / 60 - tT, lejos: v.caza?.lejos, ...son.mira() }); }
    if (fot && i % 2 === 0) { pinta(1 / 30, 1280, 720, 1); pend.push(window.guarda(i / 2, document.querySelector('#c').toDataURL('image/jpeg', .9))); } ac.resume();
  });
  const b = await ac.startRendering(); await Promise.all(pend); const x = [b.getChannelData(0), b.getChannelData(1)], pcm = new Int16Array(b.length * 2); let max = 0; for (let i = 0; i < b.length; i++) for (const c of [0, 1]) { const v = x[c][i]; max = Math.max(max, Math.abs(v)); pcm[i * 2 + c] = Math.round(Math.max(-1, Math.min(1, v)) * 32767); }
  let s = ''; const u = new Uint8Array(pcm.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { L, capas, max, fin, pcm: btoa(s), dichas: son.mira().dichas };
}, { DUR, fot: !!fot, solo: process.env.SOLO?.split(',') });
const pcm = Buffer.from(R.pcm, 'base64'); if (wav) { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); fs.writeFileSync(wav, Buffer.concat([h, pcm])); fs.writeFileSync(wav + '.json', JSON.stringify({ L: R.L, capas: R.capas })); }
const en = (que, x) => R.L.find((e) => e.que === que && (x === undefined || e.x === x))?.t, capa = (t) => { const c = R.capas.filter((c) => c.t <= t).pop()?.sec; return c ? Object.keys(c.capas).filter((k) => c.capas[k] > .3) : []; };
di('la partida llega al final', !!R.fin, R.fin?.toFixed(2)); di('nada pasa del techo', R.max <= .875, `${(20 * Math.log10(R.max)).toFixed(2)} dB`);
const n = (t) => capa(t).length; di('la música crece con las madejas', n(4) < n(en('puerta', 'prado') - .2), `${capa(4)} → ${capa(en('puerta', 'prado') - .2)}`);
for (const [e, k] of [['manga', 'tinta'], ['neon', 'neon'], ['grabado', 'grabado'], ['foto', 'lana']]) di(`dibujo ${e}`, capa(en('estilo', e) + .4)[0] === k, capa(en('estilo', e) + .4).join(' '));
for (const [t, k] of [['torre', 'torre'], ['nether', 'nether'], ['casa', 'prado-base']]) di(t, capa(en('entra', t) + 1.2).includes(k), capa(en('entra', t) + 1.2).join(' '));
const deTurbo = R.L.filter((e) => e.que === 'turbo').map((e) => capa(e.t + .35).some((k) => k.endsWith('-turbo'))); di('el turbo sube la música', deTurbo.every(Boolean), `${deTurbo.filter(Boolean).length} de ${deTurbo.length}`); const sin = R.capas.filter((c) => c.turbo === 0 && c.sinTurbo > 1.2); di('y al acabar baja', sin.every((c) => !Object.entries(c.sec?.capas || {}).some(([k, v]) => k.endsWith('-turbo') && v > .05)), `${sin.length} ratos`);
const cerca = R.L.filter((e) => e.que === 'peligro').map((e) => R.capas.find((c) => c.t > e.t + .3)?.sec?.capas.peligro); di('la madeja encima mete miedo', cerca.length > 0 && cerca.every((v) => v > .25), cerca.join(' ')); di('Ana habla', R.dichas.length > 5, R.dichas.join(' '));
await nav.close(); process.exit(mal ? 1 : 0);
