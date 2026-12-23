// Página para probar los altavoces de verdad: un botón por altavoz, un sonido que da vueltas y el viaje del dragón. Dice cuántos canales da la salida elegida en el ordenador.
import { creaMotor, EQUIPOS } from '../../../motor/sonido/index.js';
import { creaSonidoDragon } from './index.js';
import { mundos } from './mundos.js';
import { trackGain } from '../../../app/volume.js';
import { avanza, latencia, freno, sonando } from '../../selecciones/reloj.js';
const $ = (s) => document.querySelector(s), di = (a, b = '') => { $('#tit').textContent = a; $('#sub').textContent = b; };
const NOMBRES = { '5.1': ['Delante izquierda', 'Delante derecha', 'Centro', 'Subwoofer', 'Detrás izquierda', 'Detrás derecha'], '7.1': ['Delante izquierda', 'Delante derecha', 'Centro', 'Subwoofer', 'Detrás izquierda', 'Detrás derecha', 'Lado izquierdo', 'Lado derecho'] };
const MODOS = [['7.1', '7.1'], ['5.1', '5.1'], ['altavoces', 'Dos altavoces'], ['auriculares', 'Auriculares']], CAMARA = { pos: [0, 0, 0], target: [0, 0, -1] };
let ac, motor, bola, ruido, modo, vuelta = null, son = null, t = 0, antes = 0;

// ruido rosa suave a golpes, que se sitúa bien de oído; para el subwoofer, un tono grave
function pulsos(seg, grave) {
  const b = ac.createBuffer(1, seg * ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); let p = 0, q = 0;
  for (let i = 0; i < d.length; i++) { const s = i / ac.sampleRate, u = s % .5, e = Math.min(1, u / .02, Math.max(0, (.32 - u) / .06)); if (grave) d[i] = Math.sin(2 * Math.PI * 45 * s) * Math.min(1, s / .1, (seg - s) / .2) * .3; else { const w = Math.random() * 2 - 1; p += (w - p) * .25; q += (p - q) * .02; d[i] = (p - q) * e * .35; } }
  return b;
}
function para() { vuelta = null; $('#gira').classList.remove('si'); $('#bola').style.display = 'none'; for (const v of [...bola.voces]) v.calla(); if (son) { son.sal(); $('#viaje').classList.remove('si'); $('#viaje').textContent = 'Viaje del dragón'; } corre = false; }
let corre = false;

function solo(i) {
  para(); const n = EQUIPOS[modo].length, s = ac.createBufferSource(), m = ac.createChannelMerger(n), v = ac.createGain(); s.buffer = pulsos(1.5, !EQUIPOS[modo][i]); s.connect(v).connect(m, 0, i); m.connect(ac.destination); s.onended = () => m.disconnect(); s.start(); di(NOMBRES[modo][i], 'Solo tiene que sonar ese.');
}
function sala() {
  const s = $('#sala'); s.querySelectorAll('button').forEach((b) => b.remove()); s.hidden = !EQUIPOS[modo] && modo !== 'altavoces' && modo !== 'auriculares';
  (EQUIPOS[modo] || []).forEach((e, i) => { const b = document.createElement('button'), a = (e ? e[0] : 0) * Math.PI / 180; b.textContent = NOMBRES[modo][i]; b.style.left = `${e ? 50 + 38 * Math.sin(a) : 26}%`; b.style.top = `${e ? 56 - 44 * Math.cos(a) : 32}%`; b.addEventListener('click', () => solo(i)); s.append(b); });
}
function pon(v) { para(); if (!motor.salida(v)) return; son?.salida(v); modo = v; $('#modo').value = v; sala(); canales(); }
function canales() { const n = ac.destination.maxChannelCount, r = Math.round((ac.outputLatency || 0) * 1000); di(`Esta salida da ${n} canales`, `${n >= 8 ? 'Puedes probar 7.1 y 5.1.' : n >= 6 ? 'Puedes probar 5.1.' : 'Con dos canales solo hay izquierda y derecha. Para más, conecta el Mac por HDMI y elige 7.1 en Configuración de Audio MIDI; luego recarga la página.'}${r ? ` Retraso: ${r} ms.` : ''}`); }

$('#empieza').addEventListener('click', async () => {
  $('#empieza').disabled = true; try {
    ac = new AudioContext({ latencyHint: 'playback' }); await ac.resume(); const maximo = ac.destination.maxChannelCount; motor = await creaMotor({ ac, salida: maximo >= 8 ? '7.1' : maximo >= 6 ? '5.1' : 'altavoces' });
    bola = motor.fuente({ grupo: 'ambiente', ref: 3, aire: 0, eco: 0, retraso: 0 }); ruido = pulsos(4); motor.oyente(CAMARA, 0, false); bola.pon({ pos: [0, 0, -3] }, 0, false);
    for (const [v, n] of MODOS) { const o = new Option(n, v); o.disabled = !motor.cabe(v); $('#modo').add(o); } document.querySelectorAll('#m button, #m select').forEach((b) => { b.disabled = b.id === 'empieza'; }); $('#empieza').remove(); pon(motor.modo); window.motor = motor;
  } catch (e) { console.error(e); di('No se ha podido preparar el sonido', e.message); $('#empieza').disabled = false; }
});
$('#modo').addEventListener('change', (e) => pon(e.target.value));
$('#gira').addEventListener('click', () => { const v = !vuelta; para(); if (!v) return canales(); vuelta = ac.currentTime + .1; bola.toca(ruido, { bucle: true }); $('#gira').classList.add('si'); $('#bola').style.display = 'block'; di('Da una vuelta cada 8 segundos', 'Tiene que pasar por delante, por la derecha, por detrás y por la izquierda.'); });
$('#viaje').addEventListener('click', async () => {
  if (corre) { para(); return canales(); } para(); const b = $('#viaje'); b.disabled = true; try {
    if (!son) { di('Cargando el viaje'); son = window.son = await creaSonidoDragon({ ac, salida: modo, volumen: trackGain, reloj: { latencia, freno, sonando }, zonas: mundos }); }
    corre = true; t = 0; son.entra(); son.ve(0); b.classList.add('si'); b.textContent = 'Parar'; di('El viaje del dragón', 'Dura 35 segundos. A los 7 pasa por encima.');
  } catch (e) { console.error(e); di('No se ha podido cargar el viaje', e.message); } b.disabled = false;
});
function va(n) {
  requestAnimationFrame(va); const real = (n - (antes || n)) / 1000; antes = n;
  if (vuelta) { const en = ac.currentTime + .05, a = (en - vuelta) / 8 * 2 * Math.PI, lat = latencia(ac)(), v = a - lat / 8 * 2 * Math.PI; bola.pon({ pos: [3 * Math.sin(a), 0, -3 * Math.cos(a)] }, en); $('#bola').style.left = `${50 + 28 * Math.sin(v)}%`; $('#bola').style.top = `${56 - 32 * Math.cos(v)}%`; }
  if (corre && son) { const q = avanza(real, t, son.oye()); if (ac.state === 'running') t += q.dt; if (t >= son.guion.dur) { para(); canales(); } else son.paso(t); }
}
requestAnimationFrame(va);
