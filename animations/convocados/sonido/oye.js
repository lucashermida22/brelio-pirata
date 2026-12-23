// Página para escuchar «Convocados» por el motor de sonido, con cada cosa en su sitio, antes de que exista la imagen.
import { creaSonidoConvocados } from './index.js';
import { trackGain } from '../../../app/volume.js';
import { avanza, latencia, freno, sonando } from '../../selecciones/reloj.js';
const $ = (s) => document.querySelector(s), quieta = new URLSearchParams(location.search).has('quieta'), NOMBRE = { arranque: 'De 8 bits a real', valle: 'El valle', ojo: 'El ojo', cascada: 'La cascada', mundo: 'El mundo', pueblo: 'El pueblo', alex: 'Alex y la gota', cubos: 'Hecho cubos', vuelo: 'Las construcciones', nether: 'El pasillo', ciervo: 'El ciervo', alvaro: 'Álvaro', mati: 'Mati', lucas: 'Lucas', jordi: 'Jordi', juntan: 'Se juntan', arena: 'Falta Jordi', contodo: '¿Con todo?', ocho: 'Ocho de ocho', fin: 'Jordi se ha desconectado', continuara: 'El ojo' };
let son = null, corre = false, t = 0, antes = 0, escenas = [];
const di = () => { const e = escenas.findLast(([, a]) => a <= t) || escenas[0]; $('#tit').textContent = NOMBRE[e[0]]; $('#que').textContent = `Segundo ${t.toFixed(1).replace('.', ',')} de ${String(son.guion.dur).replace('.', ',')}`; $('#b').value = t; };
const marcha = (v) => { corre = v; $('#p').textContent = v ? 'Pausa' : 'Escuchar'; if (v) son.entra(); else son.sal(); }, salta = (v) => { t = v; if (corre) son.ve(t); di(); };
function va(n) { requestAnimationFrame(va); const real = (n - (antes || n)) / 1000; antes = n; if (!corre) return; const q = avanza(real, t, son.oye()); if (son.ac.state === 'running') t += q.dt; if (t >= son.guion.dur) { t = 0; marcha(false); } else son.paso(t); di(); }
$('#p').addEventListener('click', () => marcha(!corre)); $('#b').addEventListener('input', (e) => son && salta(+e.target.value)); $('#h').addEventListener('change', (e) => son?.salida(e.target.checked ? 'auriculares' : 'altavoces')); $('#mu').addEventListener('change', (e) => son?.calla('musica', !e.target.checked));
if (!quieta) try {
  son = await creaSonidoConvocados({ volumen: trackGain, reloj: { latencia, freno, sonando } }); window.son = son; escenas = Object.entries(son.tiempos.escenas); $('#b').max = son.guion.dur;
  for (const [k, a] of escenas) { const b = document.createElement('button'); b.textContent = NOMBRE[k]; b.addEventListener('click', () => { salta(a); if (!corre) marcha(true); }); $('#esc').append(b); } $('#p').disabled = false; di(); requestAnimationFrame(va);
} catch (e) { console.error(e); $('#tit').textContent = 'No se ha podido cargar el sonido'; $('#que').textContent = e.message; }
