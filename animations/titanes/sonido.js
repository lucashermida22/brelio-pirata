// Voces y efectos grabados: dos tiras de sonido cortadas por mapa-sonido.js, con posición y subtítulo.
import { trackGain } from '../../app/volume.js';
import { MAPA, TEXTO } from './mapa-sonido.js';
export function makeSound(X, sub) {
  let ctx, out, B = {}, dead = false; const live = new Set();
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createDynamicsCompressor(); const g = trackGain(ctx.createGain(), .85); out.connect(g).connect(ctx.destination); } catch (e) { ctx = null; }
  if (ctx) for (const k of ['efectos', 'voces']) fetch(`/media/titanes/${k}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))).then((b) => ctx.decodeAudioData(b)).then((b) => { B[k] = b; }).catch(() => {});
  X.onClose(() => { dead = true; if (ctx) { live.forEach((s) => { try { s.stop(); } catch (e) { /* ya parado */ } }); ctx.close().catch(() => {}); } });
  const put = (k, n, { gain = 1, rate = 1, pan = 0, delay = 0 } = {}) => { const m = MAPA[k][n]; if (!ctx || dead || !B[k] || !m) return null; if (ctx.state === 'suspended') ctx.resume().catch(() => {}); const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = B[k]; s.playbackRate.value = rate; g.gain.value = gain; let d = g; if (pan && ctx.createStereoPanner) { d = ctx.createStereoPanner(); d.pan.value = pan; g.connect(d); } s.connect(g); d.connect(out); s.start(ctx.currentTime + delay, m[0] + .02, m[1] + .1); live.add(s); s.onended = () => live.delete(s); return { stop(f = .1) { g.gain.setTargetAtTime(0, ctx.currentTime, f / 3); try { s.stop(ctx.currentTime + f * 2); } catch (e) { /* ya parado */ } } }; };
  let tm = 0; return { fx: (n, o) => put('efectos', n, o),
    say(n, o = {}) { put('voces', n, { gain: 1.1, ...o }); if (!sub || !TEXTO[n] || dead) return; sub.textContent = TEXTO[n]; sub.classList.add('on'); clearTimeout(tm); tm = setTimeout(() => sub.classList.remove('on'), Math.max(1500, MAPA.voces[n][1] * 1000 - 500)); } };
}
