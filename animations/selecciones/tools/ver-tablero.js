// El tablero de Ana en tiempo real y con sus marcadores (npm run dev → /animations/selecciones/tools/ver-tablero.html). Espacio: pausa. ?baja: calidad baja · ?lleno: sin barra, a toda la ventana · ?t=38: quieto en ese segundo
import { createEngine } from '../engine/index.js';
import { loadFont } from '../people/kits.js';
import { monta } from './prueba-tablero.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), fijo = Q.has('t'); document.documentElement.classList.toggle('lleno', Q.has('lleno'));
const E = createEngine($('c'), { quality: Q.has('baja') ? 'low' : 'high', preserve: fijo }), mide = () => { const r = $('marco').getBoundingClientRect(); E.resize(Math.round(r.width), Math.round(r.height), fijo ? 1 : Math.min(devicePixelRatio || 1, 1.5)); };
let u = 34, anda = false, antes = 0, n = 0, t0 = 0, peor = 0, M = null;
const pinta = (quieta) => { M.pon(u); if (quieta) E.still(u, +Q.get('n') || 4); else E.frame(u); M.Tb.rotula(u); $('barra').value = u; };
const cuadro = (t) => { requestAnimationFrame(cuadro); const d = t - antes; antes = t; if (!anda) return; peor = Math.max(peor, d); u += Math.min(.1, d / 1000); if (u >= 45) { u = 44.99; anda = false; } pinta(); n++; if (t - t0 > 500) { $('fps').textContent = `${Math.round(n * 1000 / (t - t0))} fps · peor ${Math.round(peor)} ms · ${E.stats.draws} dibujos`; n = peor = 0; t0 = t; } };
try {
  mide(); await loadFont?.(); M = await monta(E, { capa: $('capa'), q: Q.has('baja') ? .5 : 1 }); E.scene.add(M.root); if (!fijo) { await E.calienta(M.root, { tope: 20000 }); for (const s of [34, 36.3, 40.7, 44]) { u = s; pinta(); await new Promise(requestAnimationFrame); } }
  $('aviso').hidden = true; window.VER = { E, M, ir: (t) => { anda = false; u = t; pinta(true); } }; u = +(Q.get('t') || 34); E.cut(); await document.fonts.ready; pinta(true);
  $('ve').disabled = false; $('ve').onclick = () => { u = 34; anda = true; E.cut(); $('ve').blur(); }; $('barra').oninput = () => { anda = false; u = +$('barra').value; E.cut(); pinta(true); }; addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); anda = !anda; } }); addEventListener('resize', () => { mide(); if (!anda) pinta(true); }); requestAnimationFrame(cuadro);
} catch (e) { $('aviso').textContent = 'No ha podido arrancar: ' + e.message; console.error(e); }
