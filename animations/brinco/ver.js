// Página de prueba del minijuego. ?prueba deja el bucle parado y el juego en window.b, para fotos; ?provisional usa el Brinco de bolas; ?desde=tunel empieza ahí
import { creaBrincoJuego } from './index.js';
const q = new URLSearchParams(location.search), $ = (x) => document.getElementById(x);
const cuenta = (n, de) => { $('n').textContent = de ? `🧶 ${n}/${de}` : ''; };
let quita; const teclas = (tramo) => { for (const x of document.querySelectorAll('.libre')) x.hidden = tramo === 'tunel'; $('que').textContent = { tunel: 'moverte', casa: 'baja del tejado y llama a la puerta' }[tramo] || 'correr'; $('t').style.opacity = 1; clearTimeout(quita); quita = setTimeout(() => { $('t').style.opacity = 0; }, tramo === 'casa' ? 16000 : 9000); };
try {
  const b = await creaBrincoJuego({
    canvas: $('c'), manual: q.has('prueba'), provisional: q.has('provisional'), desde: q.get('desde') || 'prado', avisa: (x) => { if (!window.b) $('a').textContent = x; else console.warn(x); },
    ajustes: q.has('prueba') ? { sombra: 2048, sombraCriatura: 1024 } : {}, escala: Number(q.get('escala')) || 0,
    oye: (ev) => { if (ev.que === 'madeja') cuenta(ev.total, window.b.partida.e.de); if (ev.que === 'entra' && window.b) { cuenta(ev.total, ev.de); teclas(ev.tramo); } },
  });
  window.b = b; cuenta(0, b.partida.e.de); $('a').remove(); teclas(b.tramo);
} catch (e) { console.error(e); $('a').textContent = e.sinGrafica ? `${e.message}\n\nPrueba con Chrome al día.` : `No ha podido arrancar: ${e.message}`; }
