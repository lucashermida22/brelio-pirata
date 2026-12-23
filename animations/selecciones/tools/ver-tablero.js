// El tramo del tablero de «No vendemos galletas» en tiempo real, con la escena entera y sus marcadores (npm run dev → /animations/selecciones/tools/ver-tablero.html). Espacio: pausa. ?baja: calidad baja · ?lleno: sin barra, a toda la ventana · ?t=38: quieto en ese segundo
import { createEngine } from '../engine/index.js';
import { crear } from '../galletas/galletas.js';
import { ES } from '../galletas/reloj.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), fijo = Q.has('t'), [A, B] = ES.tablero; document.documentElement.classList.toggle('lleno', Q.has('lleno'));
const E = createEngine($('c'), { quality: Q.has('baja') ? 'low' : 'high', preserve: fijo }), mide = () => { const r = $('marco').getBoundingClientRect(); E.resize(Math.round(r.width), Math.round(r.height), fijo ? 1 : Math.min(devicePixelRatio || 1, 1.5)); };
let u = A, anda = false, antes = 0, n = 0, t0 = 0, peor = 0, M = null; $('barra').min = A; $('barra').max = B;
const pinta = (quieta) => { M.paso(u, 1 / 60); Object.assign(E.cam, M.camara()); if (quieta) E.still(u, +Q.get('n') || 4); else E.frame(u); $('barra').value = u; };
const cuadro = (t) => { requestAnimationFrame(cuadro); const d = t - antes; antes = t; if (!anda) return; peor = Math.max(peor, d); u += Math.min(.1, d / 1000); if (u >= B) { u = B - .01; anda = false; } pinta(); n++; if (t - t0 > 500) { $('fps').textContent = `${Math.round(n * 1000 / (t - t0))} fps · peor ${Math.round(peor)} ms · ${E.stats.draws} dibujos`; n = peor = 0; t0 = t; } };
try {
  mide(); M = await crear({ E, X: {}, ctx: { fx: $('capa'), stage: $('capa') }, url: (f) => '/media/' + f, solo: 'tablero' }); E.scene.add(M.root); M.entra(0, 'ana'); if (!fijo) { await E.calienta(M.root, { tope: 20000 }); for (const s of [A, 35, 40.7, 52, 62]) { u = s; pinta(); await new Promise(requestAnimationFrame); } }
  $('aviso').hidden = true; window.VER = { E, M, ir: (t) => { anda = false; u = t; E.cut(); pinta(true); M.paso(u, 1 / 60); } }; u = +(Q.get('t') || A); E.cut(); await document.fonts.ready; pinta(true);
  $('ve').disabled = false; $('ve').onclick = () => { u = A; anda = true; E.cut(); $('ve').blur(); }; $('barra').oninput = () => { anda = false; u = +$('barra').value; E.cut(); pinta(true); }; addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); anda = !anda; } }); addEventListener('resize', () => { mide(); if (!anda) pinta(true); }); requestAnimationFrame(cuadro);
} catch (e) { $('aviso').textContent = 'No ha podido arrancar: ' + e.message; console.error(e); }
