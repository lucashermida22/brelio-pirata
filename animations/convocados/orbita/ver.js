// Página de prueba de la escena 8: /animations/convocados/orbita/ver.html. ?s=2.4 se queda en ese segundo.
import { crea } from './escena-three.js';
import * as A from './acto.js';
const $ = (i) => document.getElementById(i), Q = new URLSearchParams(location.search), fps = 60;
let s = +(Q.get('s') ?? 0), corre = !Q.has('s'), ant = 0, sobra = 0;
try {
  const M = await crea({ canvas: $('c'), avisa: (t) => { $('aviso').textContent = t; } });
  const tam = () => M.tam(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2));
  const pon = async () => { await M.cuadro(s); $('s').value = s; $('n').textContent = s.toFixed(1).replace('.', ',') + ' s'; $('frase').textContent = A.FRASE; $('frase').hidden = s < A.MARCA.frase || s > A.MARCA.calla + .3; };
  window.PON = async (x) => { corre = false; s = x; await pon(); }; window.M = M;
  tam(); await pon(); $('aviso').hidden = true; window.LISTO = true;
  const marca = () => { $('para').textContent = corre ? 'Parar' : 'Seguir'; }; marca(); $('para').onclick = () => { corre = !corre; marca(); }; $('s').oninput = (e) => { corre = false; s = +e.target.value; marca(); pon(); };
  addEventListener('resize', () => { tam(); if (!corre) pon(); });
  // tope de 60 imágenes por segundo: hay monitores que piden 360 y no se nota
  requestAnimationFrame(function bucle(ms) { requestAnimationFrame(bucle); if (!corre) { ant = ms; return; } sobra += Math.min(100, ms - ant); ant = ms; if (sobra < 1000 / fps - 1) return; s = (s + sobra / 1000) % A.DURA; sobra = 0; pon(); });
} catch (e) { console.error(e); $('aviso').hidden = false; $('aviso').textContent = 'No ha podido arrancar: ' + e.message; }
