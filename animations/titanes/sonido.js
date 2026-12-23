// Efectos de sonido: una tira (media/titanes/efectos.mp3) cortada por mapa-sonido.js, con bus de eco,
// bucles y bajada breve de la canción en los golpes grandes. Sin voces.
//   au.fx('choque', { gain, rate, pan, delay })  → { stop(f) } o null     ('tajo', 'pasada' y 'acero' eligen toma al azar)
//   au.loop('viento', gain, fade)                → gain 0 lo apaga
import { trackGain, contextoComun } from '../../app/volume.js';
import { urlOf } from '../../app/media.js';
import { MAPA, MARCA } from './mapa-sonido.js';

const VARIAS = { tajo: 3, pasada: 3, acero: 3 }, MAX = 40, prev = {};
const toma = (k) => { if (!VARIAS[k]) return k; let i; do i = 1 + (Math.random() * VARIAS[k] | 0); while (i === prev[k]); prev[k] = i; return k + i; };

export function makeSound(X) {
  let ctx = null, salida = null, seco, eco, buf = null, off = 0, dead = false; const live = new Set(), camas = {};
  const nodo = (v, a) => { const g = ctx.createGain(); g.gain.value = v; g.connect(a); return g; };

  // ---- salida: seco + eco (patio de piedra: rebotes de la muralla y cola) → limitador → volumen de la app ----
  try {
    ctx = contextoComun(); if (!ctx) throw 0;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 4; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .14;
    salida = trackGain(ctx.createGain(), .82); lim.connect(salida).connect(ctx.destination); seco = nodo(1, lim);
    const s = ctx.sampleRate, n = s * 2.3 | 0, ir = ctx.createBuffer(2, n, s);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let l = 0, h = 0;
      for (let i = s * .018 | 0; i < n; i++) { const t = i / s, w = (Math.random() * 2 - 1) * Math.exp(-t * 3.1), k = .62 * Math.exp(-t * 1.6) + .05; l += (w - l) * k; h += (l - h) * .025; d[i] = l - h; }
      for (const [t, g] of [[.061, .5], [.137, .34], [.243, .22]]) { const o = (t + c * .009) * s | 0; for (let i = 0; i < 90; i++) d[o + i] += (Math.random() * 2 - 1) * g * (1 - i / 90); }
    }
    const cv = ctx.createConvolver(); cv.buffer = ir; cv.connect(nodo(2.2, lim)); eco = nodo(1, cv);
  } catch (e) { ctx = null; }

  if (ctx) fetch(urlOf('titanes/efectos.mp3')).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
    .then((b) => new Promise((ok, ko) => { const p = ctx.decodeAudioData(b, ok, ko); if (p && p.catch) p.catch(ko); }))
    .then((b) => {
      if (dead) return; const d = b.getChannelData(0), m = Math.min(d.length, b.sampleRate * .28 | 0); let p = 0, i0 = 0;
      for (let i = 0; i < m; i++) { const a = Math.abs(d[i]); if (a > p) { p = a; i0 = i; } }      // clic de sincronía: cada navegador recorta el mp3 a su manera
      off = p > .1 ? i0 / b.sampleRate - MARCA : 0; buf = b; for (const k in camas) cama(k);
    }).catch((e) => console.warn('Titanes: sin efectos', e.message || e));

  // ---- el navegador puede exigir un gesto ----
  const GES = ['pointerdown', 'keydown', 'touchend'], gesto = () => { if (ctx && !dead && ctx.state !== 'running') ctx.resume().catch(() => {}); };
  if (ctx) { gesto(); GES.forEach((e) => addEventListener(e, gesto, true)); }

  // ---- la canción se aparta un instante ----
  // el máster llega a -4 LUFS y +2 dBFS: a 1 ya satura solo. Un poco más baja deja sitio a los golpes (el runtime la repone a 1 al salir)
  if (X.song) X.song.volume = .72;
  let bajas = [], iv = 0, base = 1, puesto = -1;
  const mus = () => {
    const a = X.song; if (!a || dead) { clearInterval(iv); iv = 0; return; }
    if (a.dataset.v) { a.dataset.v = base; a.volume = base * .3; bajas = []; clearInterval(iv); iv = 0; return; }   // el huevo del baile manda sobre la canción
    if (puesto >= 0 && Math.abs(a.volume - puesto) > .002) base = a.volume;                                    // otro la ha tocado: ese es el nuevo nivel
    const t = performance.now() / 1000; let f = 1; bajas = bajas.filter((b) => t < b.t + b.s + .45);
    for (const b of bajas) { const u = t - b.t; f = Math.min(f, u < .03 ? 1 - (1 - b.v) * Math.max(0, u / .03) : u < b.s ? b.v : b.v + (1 - b.v) * ((u - b.s) / .45) ** 1.5); }
    a.volume = puesto = base * f; if (!bajas.length) { a.volume = base; clearInterval(iv); iv = 0; }
  };
  const duck = (v, s, delay = 0) => { const a = X.song; if (!a || dead || a.dataset.v) return; if (!iv) { base = a.volume; puesto = -1; iv = setInterval(mus, 25); } bajas.push({ v, s, t: performance.now() / 1000 + delay }); };

  // ---- una toma ----
  function suena(k, m, { gain = 1, rate = 1, pan = 0, delay = 0, duck: dk }) {
    if (dead || !buf || live.size >= MAX) return null;
    const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + delay; let sal = g; s.buffer = buf; s.playbackRate.value = rate; s.connect(g); g.gain.value = gain;
    if (pan && ctx.createStereoPanner) { sal = ctx.createStereoPanner(); sal.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(sal); }
    sal.connect(seco); const r = ctx.createGain(); r.gain.value = m[2]; sal.connect(r).connect(eco);
    s.start(t, m[0] + off, m[1]); const h = { stop(f = .1) { const n = ctx.currentTime; g.gain.setTargetAtTime(0, n, f / 3); try { s.stop(n + f * 2); } catch (e) { /* ya parado */ } }, s };
    live.add(h); s.onended = () => { live.delete(h); g.disconnect(); sal.disconnect(); r.disconnect(); };
    const b = dk === undefined ? m[3] : dk; if (Array.isArray(b) && gain >= .5) duck(1 - (1 - b[0]) * Math.min(1, gain), b[1], delay);
    return h;
  }
  function fx(n, o = {}) {
    const k = toma(n), m = MAPA[k]; if (!ctx || dead || !m) return null;
    if (ctx.state === 'running') return suena(k, m, o);
    const t = performance.now(); let h = null, no = false;                                                       // dormido: si despierta enseguida suena; si no, no se acumula
    ctx.resume().then(() => { if (!no && performance.now() - t < 150) h = suena(k, m, o); }).catch(() => {}); return { stop(f) { no = true; h && h.stop(f); } };
  }

  // ---- bucles ----
  function cama(k) {
    const c = camas[k], m = MAPA[k]; if (!c || !ctx || dead || !buf || !m) return;
    if (!c.s) {
      if (c.v <= 0) { delete camas[k]; return; }
      c.s = ctx.createBufferSource(); c.g = ctx.createGain(); c.g.gain.value = 0; c.s.buffer = buf; c.s.loop = true; c.s.loopStart = m[0] + off; c.s.loopEnd = m[0] + off + m[1];
      c.s.connect(c.g); c.g.connect(seco); const r = ctx.createGain(); r.gain.value = m[2]; c.g.connect(r).connect(eco); c.r = r; c.s.start(0, m[0] + off);
    }
    const n = ctx.currentTime; c.g.gain.cancelScheduledValues(n); c.g.gain.setTargetAtTime(c.v, n, c.f / 3 + .005);
    if (c.v <= 0) { c.s.stop(n + c.f * 1.7 + .05); c.s.onended = () => { c.g.disconnect(); c.r.disconnect(); }; delete camas[k]; }
  }
  function loop(k, gain = 1, fade = .4) { if (dead || !ctx || (!camas[k] && gain <= 0)) return; const c = camas[k] || (camas[k] = {}); c.v = gain; c.f = fade; if (buf) cama(k); else if (gain <= 0) delete camas[k]; }

  X.onClose(() => { dead = true; clearInterval(iv); GES.forEach((e) => removeEventListener(e, gesto, true)); live.forEach((h) => h.stop(.15)); for (const k in camas) { try { camas[k].s && camas[k].s.stop(); } catch (e) { /* parado */ } } setTimeout(() => { try { salida && salida.disconnect(); } catch (e) { /* nada */ } }, 500); });
  return { fx, loop };
}
