// Página de prueba del minijuego. ?prueba deja el bucle parado y el juego en window.b, para fotos; ?provisional usa el Brinco de bolas; ?desde=tunel empieza ahí
import { creaBrincoJuego } from './index.js';
const q = new URLSearchParams(location.search), $ = (x) => document.getElementById(x);
const cuenta = (n, de) => { $('n').textContent = `🧶 ${n}/${de}`; };
try {
  const b = await creaBrincoJuego({
    canvas: $('c'), manual: q.has('prueba'), provisional: q.has('provisional'), desde: q.get('desde') || 'prado', avisa: (x) => { if (!window.b) $('a').textContent = x; else console.warn(x); },
    ajustes: q.has('prueba') ? { sombra: 2048, sombraCriatura: 1024 } : {}, escala: Number(q.get('escala')) || 0,
    oye: (ev) => { if (ev.que === 'madeja') cuenta(ev.total, window.b.partida.e.de); if (ev.que === 'salta' && ev.fuerza > 0.3) $('t').style.opacity = 0; if (ev.que === 'entra' && window.b) cuenta(window.b.partida.e.total, window.b.partida.e.de); },
  });
  window.b = b; cuenta(0, b.partida.e.de); $('a').remove(); $('t').style.opacity = 1;
} catch (e) { console.error(e); $('a').textContent = e.sinGrafica ? `${e.message}\n\nPrueba con Chrome al día.` : `No ha podido arrancar: ${e.message}`; }
