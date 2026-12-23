// Página de prueba del sonido de Brinco: se juega con dos teclas y se ve qué capas suenan. «Partida sola» la juega entera.
import { creaSonido } from './index.js';
import { creaFalsa, SOLA } from './falsa.js';
const $ = (q) => document.querySelector(q), lienzo = $('#c'), c = lienzo.getContext('2d'), COL = ['#e2453c', '#f2a93b', '#5fb35a', '#35b8b0', '#4a78d8', '#d34fa6'];
const NOMBRE = { 'prado-base': 'Prado', 'prado-melodia': 'Melodía', 'prado-ritmo': 'Ritmo', 'prado-contra': 'Segunda voz', 'prado-fiesta': 'Fiesta', lana: 'Lana', tinta: 'Tinta', neon: 'Neón', grabado: 'Grabado', cubos: 'Cubos', casa: 'Casa' };
const FONDO = { prado: ['#8fc4e8', '#7fae5a'], foto: ['#2a1450', '#c86bd0'], manga: ['#f4f1ea', '#222'], neon: ['#0a0618', '#19e3ff'], grabado: ['#e9d9b4', '#2d5a86'], casa: ['#9fd0ef', '#8a6a42'] };
const DICE = { pisa: 0, carga: 'muelle', salta: 'salto', cae: 'caída', madeja: 'madeja', galleta: 'galletas', vuelve: 'vuelve', puerta: 'puerta', roza: 'campana', estilo: 'cambia el dibujo', entra: 0, fin: 'fin' };
let juego, son, avisos = [], hilo = [];

function nueva() { son?.para(); juego = creaFalsa(); juego.oye((e) => { if (DICE[e.que]) avisos.unshift({ x: e.que === 'puerta' && e.tramo === 'prado' ? '¡tolón!' : DICE[e.que], t: 0 }); if (e.que === 'madeja') hilo.push({ c: e.color, t: 0 }); avisos.length = Math.min(avisos.length, 5); }); }
export function pinta(dt = 1 / 60, W = lienzo.clientWidth, H = lienzo.clientHeight, k = devicePixelRatio || 1) {
  if (lienzo.width !== Math.round(W * k)) lienzo.width = Math.round(W * k); if (lienzo.height !== Math.round(H * k)) lienzo.height = Math.round(H * k); c.setTransform(k, 0, 0, k, 0, 0);
  const v = juego.ve, tun = v.tramo === 'tunel', est = tun ? v.estilo || 'foto' : v.tramo, [cielo, suelo] = FONDO[est], y0 = H * .74, x0 = W * .4, m = H / 11, z = v.pos[2], oscuro = est === 'foto' || est === 'neon', tinta = oscuro ? '#fff' : '#1b1420';
  c.fillStyle = cielo; c.fillRect(0, 0, W, H); c.fillStyle = suelo;
  if (tun) { for (let i = 0; i < 6; i++) { c.fillStyle = est === 'manga' ? (i % 2 ? '#222' : '#999') : COL[i]; for (let q = -1; q < W / 26 + 1; q++) c.fillRect(q * 26 - (z * m) % 26, y0 + i * 13 + 3 * Math.sin((q + i) * 1.1), 20, 9); } for (const [i, d] of [35, 105, 175, 245, 315, 330, 345].entries()) { const x = x0 + (d - v.d) * m * .8; if (x > -90 && x < W + 90) { c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(x, H * (.26 + .08 * (i % 2)), 36, 0, 7); c.fill(); } } }
  else { c.fillRect(0, y0, W, H); c.fillStyle = 'rgba(0,0,0,.13)'; for (let q = Math.floor(z / 4) - 4; q < z / 4 + 8; q++) c.fillRect(x0 + (q * 4 - z) * m, y0, 9, 26 + 10 * (q & 1)); if (v.aPuerta !== undefined) { const x = x0 + (v.aPuerta + 2) * m; c.fillStyle = '#9a6a2c'; c.beginPath(); c.moveTo(x, y0); c.lineTo(x + m * 1.2, y0 - m * 5); c.lineTo(x + m * 4, y0 - m * 5); c.lineTo(x + m * 5.2, y0); c.fill(); } if (v.tramo === 'casa') { const x = x0 + (25 - z) * m; c.fillStyle = '#6b4423'; c.fillRect(x, y0 - m * 3.4, m * 1.8, m * 3.4); } }
  // Brinco
  const enc = v.estado === 'carga' ? v.muelle : 0, by = y0 - (v.tramo === 'casa' && v.cubos < 1 ? 3 + 1.2 * Math.sin(v.s * 3) : Math.min(v.pos[1], 6)) * m - m * (.95 - .35 * enc), cub = v.cubos ?? 0, bota = v.suelo ? Math.abs(Math.sin(v.zancada * 1.8)) * 5 * Math.min(1, v.rapidez / 4) : 0;
  c.save(); c.translate(x0, by - bota); c.fillStyle = '#c9743a'; if (cub > .5 || v.tramo === 'casa' && cub >= 1) c.fillRect(-m * 1.1, -m * .7, m * 2.2, m * 1.3); else { c.beginPath(); c.ellipse(0, 0, m * 1.15, m * (.75 - .15 * enc), 0, 0, 7); c.fill(); } c.fillRect(m * .8, -m * .95, m * .6, m * .7);
  c.fillStyle = '#4b2c1a'; for (let i = 0; i < 4; i++) c.fillRect(-m * .85 + i * m * .5, m * .45, m * .17, m * (.5 - .3 * enc) * (v.suelo ? .75 + .25 * Math.sin(v.zancada * 3.6 + i * 1.6) : .7)); c.strokeStyle = '#7a5a30'; c.lineWidth = 5; c.beginPath(); for (let i = 0; i <= 30; i++) { const a = i / 30; c.lineTo(m * (1.05 - .25 * a) + Math.sin(a * 28) * 8, -m * .9 - a * m * (1.1 - .75 * enc)); } c.stroke();
  c.fillStyle = '#e0a02e'; c.fillRect(-m * .35, -m * 1.4, m * .45, m * .75); c.fillStyle = '#f1c9a5'; c.beginPath(); c.arc(-m * .12, -m * 1.65, m * .28, 0, 7); c.fill(); hilo = hilo.filter((h) => (h.t += dt) < .5); for (const h of hilo) { c.fillStyle = COL[h.c]; c.beginPath(); c.arc(m * (1.6 - 3 * h.t), -m * .2 - 30 * Math.sin(h.t * 6), 13 * (1 - h.t), 0, 7); c.fill(); } for (let i = 0; i < Math.min(v.total, 30); i++) { c.fillStyle = COL[i % 6]; c.fillRect(-m * 1.15 - 7 * (1 + Math.floor(i / 6)), -m * .3 + (i % 6) * 6 + 3 * Math.sin(v.s * 9 + i), 7, 4); } c.restore();
  // qué suena
  const mira = son?.mira?.(), capas = mira?.sec ? Object.entries(mira.sec.capas).filter(([n]) => !n.endsWith('-extra')) : [], pul = son?.pulso?.(), late = pul ? Math.max(0, 1 - (pul.fase * 4 % 1) * 2.2) : 0; c.font = '600 17px system-ui'; c.textBaseline = 'middle';
  capas.forEach(([n, q], i) => { const y = 34 + i * 31, x = mira.sec.capas[n + '-extra'], on = Math.min(1, Math.max(q, 0)); c.fillStyle = oscuro ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.12)'; c.fillRect(24, y - 10, 170, 20); c.fillStyle = COL[(i + 1) % 6]; c.globalAlpha = .75 + .25 * late; c.fillRect(24, y - 10, 170 * on * (x === undefined ? 1 : .4 + .6 * x), 20); c.globalAlpha = 1; c.fillStyle = tinta; c.fillText(NOMBRE[n] || n, 206, y); });
  c.textAlign = 'right'; c.font = '700 30px system-ui'; c.fillStyle = tinta; c.fillText(`${v.total} madejas`, W - 24, 40); avisos.forEach((a, i) => { a.t += dt; c.globalAlpha = Math.max(0, 1 - a.t / 1.6); c.font = `600 ${i ? 19 : 24}px system-ui`; c.fillText(a.x, W - 24, 82 + i * 30); }); c.globalAlpha = 1; c.textAlign = 'left';
}
nueva(); pinta();

if (new URLSearchParams(location.search).has('quieta')) window.prueba = { creaSonido, creaFalsa, SOLA, pinta, pon: (j, s) => { juego = j; son = s; avisos = []; hilo = []; j.oye((e) => { if (DICE[e.que]) avisos.unshift({ x: e.que === 'puerta' && e.tramo === 'prado' ? '¡tolón!' : DICE[e.que], t: 0 }); if (e.que === 'madeja') hilo.push({ c: e.color, t: 0 }); avisos.length = Math.min(avisos.length, 5); }); } };
else {
  const m = { corre: false, muelle: false }; let sola = false, s = 0, ult = 0, resto = 0;
  const suena = () => { if (!son) { son = creaSonido(juego); son.arranca(); } }, para = () => { sola = false; $('#sola').classList.remove('si'); };
  $('#sola').onclick = () => { nueva(); son = null; suena(); sola = true; s = 0; $('#sola').classList.add('si'); };
  for (const [id, k, t] of [['#corre', 'corre', ['KeyD', 'ArrowRight']], ['#muelle', 'muelle', ['Space']]]) {
    const b = $(id), pon = (v) => { if (v) { suena(); para(); } m[k] = v; b.classList.toggle('si', v); }; b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); pon(true); }; b.onpointerup = b.onpointercancel = () => pon(false);
    addEventListener('keydown', (e) => { if (t.includes(e.code)) { e.preventDefault(); if (!e.repeat) pon(true); } }); addEventListener('keyup', (e) => { if (t.includes(e.code)) { e.preventDefault(); pon(false); } });
  }
  document.querySelectorAll('[data-ir]').forEach((b) => { b.onclick = () => { suena(); para(); juego.ir(b.dataset.ir); }; }); $('#n').oninput = (e) => { suena(); juego.total(+e.target.value); };
  const gira = (ms) => { requestAnimationFrame(gira); if (ms - ult < 15) return; const dt = Math.min(.1, (ms - ult) / 1000); ult = ms; if (son?.listo) { resto += dt; while (resto >= 1 / 60) { resto -= 1 / 60; s += 1 / 60; juego.paso(1 / 60, sola ? SOLA(s, juego.ve) : m); } son.cuadro(dt); } if (document.activeElement !== $('#n')) $('#n').value = juego.ve.total; pinta(dt); };
  requestAnimationFrame(gira);
}
