// Página para escuchar el viaje entero, 35 s y cuatro mundos, mientras llegan las imágenes de los tres últimos. Arriba dice qué está pasando.
import { creaSonidoDragon } from './index.js';
import { mundos } from './mundos.js';
import { trackGain } from '../../../app/volume.js';
import { avanza, latencia, freno, sonando } from '../../selecciones/reloj.js';
const $ = (s) => document.querySelector(s), c = $('#c'), x = c.getContext('2d');
let son = null, corre = false, t = 0, antes = 0, W = 0, H = 0, dpr = 1, radio = 60;
const MUNDOS = [['Cascada', 0, 60], ['Pueblo japonés', 12, 70], ['Cubos', 19, 28], ['JoJo', 28, 60]];
const PASA = [[0, 'Algo respira detrás del agua'], [3.4, 'El dragón rompe la cascada'], [4, 'Ruge'], [7.4, 'Pasa por encima de la cámara'], [8.5, 'Se aleja y da la vuelta'], [10.4, 'Viene de cara, con el balón delante'], [11.8, 'El balón da en el objetivo'], [12, 'El balón baja las escaleras a botes'], [15.5, 'El balón pasa rozando'], [16.5, 'El dragón viene detrás'], [17, 'Pasa por encima y la cámara se gira'], [18.4, 'Se tira de cabeza a la poza'], [19, 'Sale del agua'], [20, 'Las gotas se vuelven cubitos'], [21.2, 'Se posa, y el balón cuadrado bota a su lado'], [22, 'El dragón y una oveja se miran. Silencio'], [23.6, 'La oveja dice algo'], [25, 'Apoya la garra y se le pixela'], [26.7, 'La vuelve a apoyar'], [27.4, 'Se rompe el suelo'], [28, 'Cae al valle'], [29.2, 'Se para el tiempo y crece la tinta'], [31, 'Todo quieto. Aquí irá la música'], [33.8, 'Muerde el balón'], [34.2, 'Negro']];
const NOMBRE = { cabeza: 'Dragón', aire: 'Dragón', boca: 'Dragón', balon: 'Balón', aguaC: 'Cascada', agua: 'Cascada', farolI: 'Farolillos', farolD: 'Farolillos', poza: 'Poza', oveja: 'Oveja', garra: 'Garra' };
const cual = (q) => MUNDOS.findLastIndex((m) => m[1] <= q);
function mide() { const r = c.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio); W = r.width; H = r.height; c.width = W * dpr; c.height = H * dpr; }

function pinta() {
  x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); if (!son) return; const i = cual(t), s = son.guion.donde(t), C = s.camara, a = Math.atan2(C.target[0] - C.pos[0], -(C.target[2] - C.pos[2])), F = son.motor.niveles(), cx = W / 2, cy = H * .62; radio += (MUNDOS[i][2] - radio) * .2; const k = Math.min(W, H) * .5 / radio;
  $('#tit').textContent = MUNDOS[i][0]; $('#sub').textContent = PASA.findLast((p) => p[0] <= t)[1]; [...$('#z').children].forEach((b, j) => { b.classList.toggle('si', j === i); b.setAttribute('aria-pressed', j === i); });
  x.strokeStyle = '#1b2529'; x.lineWidth = 1; x.fillStyle = '#5c6b6d'; x.font = '12px system-ui'; const paso = radio > 40 ? 20 : 10; for (let r = paso; r <= radio * 1.6; r += paso) { x.beginPath(); x.arc(cx, cy, r * k, 0, 7); x.stroke(); x.fillText(`${r} m`, cx + r * k + 4, cy + 4); }
  // lo de delante de la cámara, arriba; el tamaño del halo es lo que suena su grupo
  const vistos = new Set(), letras = []; for (const q in s) { const n = q.split('/')[1], p = s[q]; if (!p.pos || !NOMBRE[n]) continue; const dx = p.pos[0] - C.pos[0], dz = p.pos[2] - C.pos[2], X = cx + (dx * Math.cos(a) + dz * Math.sin(a)) * k, Y = cy + (-dx * Math.sin(a) + dz * Math.cos(a)) * k, g = F[son.guion.fuentes[q]?.grupo ?? 'criatura'], o = g ? Math.max(0, Math.min(1, (g[0] + 48) / 36)) : 0, col = NOMBRE[n] === 'Dragón' || n === 'garra' ? '#e8842a' : NOMBRE[n] === 'Balón' ? '#f3d36b' : '#6fb7c9';
    x.fillStyle = col; x.globalAlpha = .2; x.beginPath(); x.arc(X, Y, 6 + 26 * o, 0, 7); x.fill(); x.globalAlpha = 1; x.beginPath(); x.arc(X, Y, 6, 0, 7); x.fill(); if (!vistos.has(NOMBRE[n])) { vistos.add(NOMBRE[n]); x.fillStyle = '#e9ecea'; x.font = '600 14px system-ui'; let ly = Y - 9; while (letras.some(([u, v]) => Math.abs(u - X) < 80 && Math.abs(v - ly) < 16)) ly += 17; letras.push([X, ly]); x.fillText(NOMBRE[n], X + 13, ly); } }
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(cx, cy - 11); x.lineTo(cx + 7, cy + 7); x.lineTo(cx, cy + 3); x.lineTo(cx - 7, cy + 7); x.fill(); x.font = '600 14px system-ui'; x.fillText('Cámara', cx + 13, cy + 18);
}
function va(n) {
  requestAnimationFrame(va); const real = (n - (antes || n)) / 1000; antes = n; if (corre && son) { const q = avanza(real, t, son.oye()); if (son.ac.state === 'running') t += q.dt; if (t >= son.guion.dur) { t = 0; marcha(false); } else son.paso(t); $('#b').value = t; } pinta();
}
const marcha = (v) => { corre = v; $('#p').textContent = v ? 'Pausa' : 'Escuchar'; if (v) son.entra(); else son.sal(); }, salta = (q) => { t = q; $('#b').value = t; if (corre) son.ve(t); };
MUNDOS.forEach(([n, en]) => { const b = document.createElement('button'); b.textContent = n; b.disabled = true; b.addEventListener('click', () => { salta(en); if (!corre) marcha(true); }); $('#z').append(b); });
$('#p').addEventListener('click', () => marcha(!corre)); $('#b').addEventListener('input', (e) => salta(+e.target.value)); $('#h').addEventListener('change', (e) => son?.salida(e.target.checked ? 'auriculares' : 'altavoces'));
addEventListener('keydown', (e) => { if (e.code === 'Space' && son && e.target.tagName !== 'BUTTON') { e.preventDefault(); marcha(!corre); } }); addEventListener('resize', mide); mide(); requestAnimationFrame(va);
try { son = await creaSonidoDragon({ volumen: trackGain, reloj: { latencia, freno, sonando }, zonas: mundos }); window.son = son; document.querySelectorAll('button').forEach((b) => { b.disabled = false; }); if ($('#h').checked) son.salida('auriculares'); } catch (e) { console.error(e); $('#tit').textContent = 'No se ha podido cargar el sonido'; $('#sub').textContent = e.message; }
