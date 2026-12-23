// Página para escuchar el dragón: una sola pista o cada cosa por su sitio, en el mismo segundo. Y para moverse por el valle mientras suena.
import { creaSonidoDragon } from './index.js';
import { trackGain } from '../../../app/volume.js';
import { avanza, latencia, freno, sonando } from '../../selecciones/reloj.js';
const $ = (s) => document.querySelector(s), c = $('#c'), x = c.getContext('2d'), quieta = new URLSearchParams(location.search).has('quieta');
let son = null, corre = false, t = 0, antes = 0, yo = null, meta = null, W = 0, H = 0, k = 1, dpr = 1, sola = false, arrastra = false;
const NOMBRE = { cabeza: ['Rugido', 'rugido'], alaI: ['Ala', 'alaI'], alaD: ['Ala', 'alaD'], cola: ['Cola', 'rafaga'], cuerpo: ['Aire', 'aire'], aguaI: ['', 'aguaI'], aguaC: ['Cascada', 'aguaC'], aguaD: ['', 'aguaD'] }, X0 = -18, Z0 = -388;
const aX = (p) => W / 2 + (p[0] - X0) * k, aY = (p) => H * .5 + (p[2] - Z0) * k, donde = (q) => (yo ? { ...son.guion.donde(q), camara: { pos: yo, target: son.guion.donde(q).cabeza.pos } } : son.guion.donde(q));
function mide() { const r = c.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio); W = r.width; H = r.height; k = Math.min(W / 210, H / 205); c.width = W * dpr; c.height = H * dpr; }
function di() { $('#tit').textContent = sola ? 'Una sola pista' : yo ? 'Estás donde has pulsado' : 'Fuentes separadas'; $('#sub').textContent = sola ? 'La mezcla ya hecha. Suena igual estés donde estés.' : yo ? 'Arrastra para moverte por el valle mientras suena.' : 'Cada cosa suena desde su sitio. Pulsa en el mapa para ponerte ahí.'; $('#v').hidden = !yo; }

function pinta() {
  x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); if (!son) return; const s = donde(t), C = s.camara, F = son.motor.niveles();
  x.strokeStyle = '#1b2529'; x.lineWidth = 1; for (let r = 20; r < 300; r += 20) { x.beginPath(); x.arc(aX(C.pos), aY(C.pos), r * k, 0, 7); x.stroke(); }
  x.fillStyle = '#5c6b6d'; x.font = '12px system-ui'; x.textAlign = 'left'; for (let r = 20; r < 90; r += 20) x.fillText(`${r} m`, aX(C.pos) + r * k + 4, aY(C.pos) + 4);
  x.strokeStyle = '#6fb7c9'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(aX([-31]), aY([0, 0, -428])); x.lineTo(aX([-5]), aY([0, 0, -428])); x.stroke();
  const onda = (g) => (sola || !F[g] ? 0 : Math.max(0, Math.min(1, (F[g][0] + 48) / 36)));
  const punto = (p, col, r, brilla) => { x.globalAlpha = .2; x.fillStyle = col; x.beginPath(); x.arc(aX(p), aY(p), r + 30 * brilla, 0, 7); x.fill(); x.globalAlpha = 1; x.beginPath(); x.arc(aX(p), aY(p), r, 0, 7); x.fill(); };
  // el dragón: cola, cuerpo y cabeza unidos, y las dos alas
  x.strokeStyle = '#a8431f'; x.lineWidth = 7; x.lineJoin = 'round'; x.beginPath(); for (const n of ['cola', 'cuerpo', 'cabeza']) x.lineTo(aX(s[n].pos), aY(s[n].pos)); x.stroke(); x.lineWidth = 3; x.beginPath(); for (const n of ['alaI', 'cuerpo', 'alaD']) x.lineTo(aX(s[n].pos), aY(s[n].pos)); x.stroke();
  for (const n in NOMBRE) { const p = s[n].pos, agua = n.startsWith('agua'); punto(p, agua ? '#6fb7c9' : '#e8842a', n === 'cabeza' ? 7 : 4, onda(agua ? 'ambiente' : 'criatura') * (n === 'cabeza' || agua ? 1 : .4)); if (n === 'cabeza' || n === 'aguaC') { x.fillStyle = '#e9ecea'; x.font = '600 14px system-ui'; x.fillText(n === 'cabeza' ? 'Dragón' : 'Cascada', aX(p) + 14, aY(p) - 10); } }
  const a = Math.atan2(C.target[2] - C.pos[2], C.target[0] - C.pos[0]); x.save(); x.translate(aX(C.pos), aY(C.pos)); x.rotate(a); x.fillStyle = '#fff'; x.globalAlpha = .12; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 60, -.6, .6); x.fill(); x.globalAlpha = 1; x.beginPath(); x.moveTo(11, 0); x.lineTo(-7, 7); x.lineTo(-3, 0); x.lineTo(-7, -7); x.fill(); x.restore(); x.fillStyle = '#fff'; x.font = '600 14px system-ui'; x.fillText(yo ? 'Tú' : 'Cámara', aX(C.pos) + 14, aY(C.pos) + 20);
}
function va(n) {
  requestAnimationFrame(va); const real = (n - (antes || n)) / 1000; antes = n; if (yo) { const d = meta.map((v, i) => v - yo[i]), q = Math.min(1, 45 * Math.min(real, .1) / (Math.hypot(...d) || 1)); yo = yo.map((v, i) => v + d[i] * q); } if (corre && son) { const q = avanza(real, t, son.oye()); if (son.ac.state === 'running') t += q.dt; if (t >= 12) { t = 0; son.entra(); } son.paso(t); $('#b').value = t; } pinta();
}
const marcha = (v) => { corre = v; $('#p').textContent = v ? 'Pausa' : 'Escuchar'; if (v) son.entra(); else son.sal(); };
const compara = (v) => { sola = v; son?.compara(v); $('#uno').classList.toggle('si', v); $('#sep').classList.toggle('si', !v); $('#uno').setAttribute('aria-pressed', v); $('#sep').setAttribute('aria-pressed', !v); $('#mu').disabled = v; di(); };
$('#p').addEventListener('click', () => marcha(!corre)); $('#uno').addEventListener('click', () => compara(true)); $('#sep').addEventListener('click', () => compara(false));
$('#b').addEventListener('input', (e) => { t = +e.target.value; if (corre) son?.ve(t); }); $('#h').addEventListener('change', (e) => son?.salida(e.target.checked ? 'auriculares' : 'altavoces')); $('#mu').addEventListener('change', (e) => son?.calla('musica', !e.target.checked));
// pulsar te pone allí; al arrastrar vas andando deprisa (45 m/s): más rápido, el Doppler sería un chirrido
const ponte = (e, salta) => { const r = c.getBoundingClientRect(); meta = [(e.clientX - r.left - W / 2) / k + X0, son.guion.donde(t).camara.pos[1], (e.clientY - r.top - H * .5) / k + Z0]; if (salta) { yo = meta; son.manda(donde); } if (sola) compara(false); di(); };
c.addEventListener('pointerdown', (e) => { if (!son) return; arrastra = true; c.setPointerCapture(e.pointerId); ponte(e, true); }); c.addEventListener('pointermove', (e) => arrastra && ponte(e)); c.addEventListener('pointerup', () => { arrastra = false; }); c.addEventListener('pointercancel', () => { arrastra = false; });
$('#v').addEventListener('click', () => { yo = null; son.manda(null); di(); });
addEventListener('keydown', (e) => { if (e.code === 'Space' && son && e.target.tagName !== 'BUTTON') { e.preventDefault(); marcha(!corre); } }); addEventListener('resize', mide); mide();
if (!quieta) { requestAnimationFrame(va); try { son = await creaSonidoDragon({ volumen: trackGain, reloj: { latencia, freno, sonando }, unica: new URL('./assets/mezcla-unica.mp3', import.meta.url).href }); window.son = son; $('#p').disabled = false; compara(sola); if ($('#h').checked) son.salida('auriculares'); } catch (e) { console.error(e); $('#tit').textContent = 'No se ha podido cargar el sonido'; $('#sub').textContent = e.message; } }
