// Página suelta del chat, con su sonido. ?t=12 enseña ese segundo quieto; ?final, el chat de cuando acaba la película (sin sonido)
import { grupo } from './grupo.js';
import { FINAL, MARCAS_FINAL } from './marcas.js';
const $ = (s) => document.querySelector(s), c = $('#c'), q = new URLSearchParams(location.search), final = q.has('final'), caja = () => { const w = Math.min(innerWidth, innerHeight * 16 / 9); c.style.width = `${w}px`; c.style.height = `${w * 9 / 16}px`; return [w, w * 9 / 16, Math.min(devicePixelRatio, 2)]; };
const [ancho, alto, dpr] = caja(), e = await grupo(c, { ancho, alto, dpr }); window.escena = e;
const cero = final ? FINAL : 0, dur = final ? MARCAS_FINAL.fin : e.dur, audio = new AudioContext(), pista = final ? null : fetch(new URL('./sonido.mp3', import.meta.url)).then((r) => r.arrayBuffer()).then((b) => audio.decodeAudioData(b));
let s = +(q.get('t') || 0), t0 = 0, antes = 0;
function va(t) {      // manda el sonido
  s = Math.max(0, audio.currentTime - t0 - (audio.outputLatency || 0)); const fin = s >= dur; if (fin) s = dur;
  if (fin || t - antes > 15) { antes = t; e.pinta(cero + s); } if (fin) { $('#v').textContent = 'Otra vez'; $('#v').hidden = false; } else requestAnimationFrame(va);
}
$('#v').addEventListener('click', async () => { $('#v').hidden = true; await audio.resume(); const p = await pista; t0 = audio.currentTime + 0.1; if (p) { const n = audio.createBufferSource(); n.buffer = p; n.connect(audio.destination); n.start(t0); } requestAnimationFrame(va); });
addEventListener('resize', () => { e.tam(...caja()); e.pinta(cero + s); }); e.pinta(cero + s); $('#v').hidden = q.has('t');
