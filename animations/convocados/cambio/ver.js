// El cambio, suelto.  ver.html?datos  enseña los fotogramas por segundo ·  ?t=5.4  se queda en ese segundo ·  ?guion=desconectado  o  corto
import { crea } from './cambio.js';
import { compas } from '../../../motor/webgpu/compas.js';

const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), toca = compas(), lienzo = $('#c'), guion = q.get('guion') || 'arenita';
const SONIDOS = { arenita: new URL('./sonido-arenita.mp3', import.meta.url).href, desconectado: new URL('./sonido-desconectado.mp3', import.meta.url).href, corto: new URL('./sonido-corto.mp3', import.meta.url).href };
let paso = '', desde = performance.now(), cargando = true, e = null, son = null;
const di = (s) => { $('#d').textContent = s; }, falla = (x) => { cargando = false; document.body.classList.remove('solo'); $('#v').hidden = true; di(`No arranca: ${x?.message || x}`); console.error(x); };
addEventListener('error', (x) => falla(x.error || x.message)); addEventListener('unhandledrejection', (x) => falla(x.reason));
const reloj = setInterval(() => { if (!cargando) return clearInterval(reloj); const s = Math.round((performance.now() - desde) / 1000); di(`${paso} · ${s} s${s > 40 ? '\nTarda más de lo normal. Cierra Chrome del todo, ábrelo y vuelve a entrar.' : ''}`); }, 400);

const caja = () => { const w = Math.min(innerWidth, innerHeight * 16 / 9), h = w * 9 / 16; lienzo.style.width = `${w}px`; lienzo.style.height = `${h}px`; return [w, h, Math.min(devicePixelRatio, 2)]; };
const audio = new AudioContext(), pista = fetch(SONIDOS[guion]).then((r) => r.arrayBuffer()).then((b) => audio.decodeAudioData(b));
// Manda el sonido: la imagen lleva su propia cuenta, que va lisa, y se arrima a lo que se oye.
let c = 0, t0 = 0, antes = 0, corre = false, vistos = 0, cuando = 0, peor = 0;
async function ver() {
  await audio.resume(); son?.stop(); son = audio.createBufferSource(); son.buffer = await pista; son.connect(audio.destination); t0 = audio.currentTime + .15; son.start(t0);
  c = -.15; antes = 0; peor = 0; corre = true; document.body.classList.add('solo');
}
function acaba() { corre = false; document.body.classList.remove('solo'); $('#v').textContent = 'Otra vez'; di(''); $('#v').focus(); }
function va(ahora) {
  requestAnimationFrame(va); if (!corre || !toca(ahora)) return;
  const dt = antes ? (ahora - antes) / 1000 : 0; antes = ahora; const oye = audio.currentTime - t0 - (audio.outputLatency || 0), va2 = c + dt; c = Math.abs(oye - va2) > .08 ? oye : va2 + (oye - va2) * .06;
  if (c >= e.dur) return acaba();
  e.pinta(c); vistos++; if (c > .3) peor = Math.max(peor, dt);
  if (ahora - cuando > 500) { if (q.has('datos')) $('#n').textContent = `${c.toFixed(1)} s · ${Math.round(vistos * 1000 / (ahora - cuando))} fps · peor tirón ${Math.round(peor * 1000)} ms\n${e.datos()}`; vistos = 0; cuando = ahora; }
}
$('#v').addEventListener('click', () => ver().catch(falla));
try {
  const [ancho, alto, dpr] = caja(); e = await crea({ canvas: lienzo, ancho, alto, dpr, guion, avisa: (s) => { paso = s; } }); cargando = false; window.escena = e;
  addEventListener('resize', () => { e.tam(...caja()); if (!corre && q.has('t')) e.pinta(+q.get('t')); });
  if (q.has('t')) { document.body.classList.add('solo'); e.pinta(+q.get('t')); } else { di('Con sonido'); $('#v').hidden = false; $('#v').focus(); requestAnimationFrame(va); }
} catch (x) { falla(x); }
