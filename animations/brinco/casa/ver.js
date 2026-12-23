// Página de pruebas de los tramos de cubos, sin el resto del juego: corre solo. ver.html?tramo=torre|nether|casa   ?quieto deja el reloj parado para pintar fotogramas sueltos con window.pinta(t, cámara).
import { crea } from '../../../motor/webgpu/index.js';
import { creaPartida } from './prueba.js';
import { creaBrinco } from '../brinco/index.js';

const TRAMOS = { torre: () => [import('../torre/zona.js'), import('../torre/forma.js')], nether: () => [import('../nether/zona.js'), import('../nether/forma.js')], casa: () => [import('./zona.js'), import('./forma.js')] };
const [{ zona }, { forma }] = await Promise.all((TRAMOS[new URLSearchParams(location.search).get('tramo')] || TRAMOS.casa)());
const c = document.querySelector('canvas'), d = document.querySelector('#d'), q = new URLSearchParams(location.search), di = (x) => { d.textContent = x; }, P = creaPartida(forma); P.juego.brinco = (k) => creaBrinco(k, P.juego, { aspecto: 'cubos' });
try {
  const m = await crea({ canvas: c, zona: zona(P.juego), avisa: di, escala: +q.get('escala') || 0, ajustes: q.has('ligera') ? { sombra: 2048, ruido: 32, bruma: [32, 32] } : {} }), mide = () => m.tam(innerWidth, innerHeight, devicePixelRatio); mide(); addEventListener('resize', mide);
  if (q.has('quieto')) {
    window.pinta = async (t, cam, muestras = 6) => { P.hasta(t); for (let i = 0; i < muestras; i++) { while (!m.cuadro(t, 1 / 60, cam || P.camara())) await new Promise((r) => setTimeout(r, 5)); await m.espera(); } return P.juego.ve.pos; }; di('');
  } else {
    let a = performance.now(), n = 0, suma = 0; const va = (b) => { requestAnimationFrame(va); const dt = (b - a) / 1000; if (dt < 0.0155) return; a = b; P.avanza(Math.min(0.1, dt)); if (P.acabado && P.juego.ve.s > 45) P.nace(); m.cuadro(P.juego.ve.s, dt, P.camara()); suma += dt; if (++n === 60) { di(`${Math.round(60 / suma)} fotogramas por segundo`); n = suma = 0; } }; requestAnimationFrame(va);
  }
  window.motor = m; window.listo = 1;
} catch (e) { console.error(e); di(e.message); window.fallo = e.stack; }
