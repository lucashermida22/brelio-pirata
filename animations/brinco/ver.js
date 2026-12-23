// Página de prueba del minijuego. ?prueba deja el bucle parado y el juego en window.b, para fotos; ?provisional usa el Brinco de bolas; ?desde=tunel empieza ahí; ?ritmo=0.4 es lo despacio que va el paseo; ?modo=carrera, la carrera de siempre
import { creaBrincoJuego } from './index.js';
const q = new URLSearchParams(location.search), $ = (x) => document.getElementById(x);
try {
  const b = await creaBrincoJuego({
    canvas: $('c'), manual: q.has('prueba'), provisional: q.has('provisional'), desde: q.get('desde') || 'prado', ritmo: Math.min(2, Math.max(0.1, Number(q.get('ritmo')) || 0.4)), calma: q.get('modo') !== 'carrera', avisa: (x) => { if (!window.b) $('a').textContent = x; else console.warn(x); },
    ajustes: q.has('prueba') ? { sombra: 2048, sombraCriatura: 1024 } : {}, escala: Number(q.get('escala')) || 0,
  });
  window.b = b; $('a').remove();
} catch (e) { console.error(e); $('a').textContent = e.sinGrafica ? `${e.message}\n\nPrueba con Chrome al día.` : `No ha podido arrancar: ${e.message}`; }
