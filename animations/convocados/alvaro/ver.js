// Ver la escena 4: play, pausa y barra. Espacio pausa. ?webgpu usa WebGPU; ?quieta no arranca sola.
// ?graba prepara la grabación: await window.graba(i), con i de 0 a 269, devuelve el fotograma i (30 por segundo) a 1920×1080 como dirección data: en PNG.
// Cada fotograma se dibuja al doble de tamaño (&doble=1 para no hacerlo) y es la media de 8 instantes de medio fotograma (&tomas=8): así se emborrona todo lo que se mueve.
import { crea } from './three/escena.js'; import { guion, TOTAL } from './tiempos.js';
import { grabadora } from './grabadora.js';
const $ = (i) => document.getElementById(i), q = new URLSearchParams(location.search), cv = document.querySelector('canvas');
try {
  const e = await crea({ canvas: cv, webgpu: q.has('webgpu') }), gr = q.has('graba'), tam = () => !gr && e.tam(innerWidth, innerHeight, q.has('quieta') ? 1 : Math.min(devicePixelRatio, Math.sqrt(3.7e6 / (innerWidth * innerHeight)))); tam(); addEventListener('resize', tam);
  if (gr) window.graba = grabadora(e, cv, { doble: +q.get('doble') || 2, tomas: +q.get('tomas') || 8 });
  let s = 0, anda = !q.has('quieta') && !gr, ult = 0, n = 0, t0 = performance.now(), quieto = 0; e.pinta(0); $('a').textContent = '';
  const boton = () => { $('p').textContent = anda ? 'Pausa' : 'Seguir'; }; $('p').onclick = () => { anda = !anda; boton(); }; $('o').onclick = () => { s = 0; anda = true; boton(); }; $('t').oninput = () => { s = +$('t').value; anda = false; boton(); }; addEventListener('keydown', (k) => { if (k.code === 'Space') { k.preventDefault(); $('p').onclick(); } }); addEventListener('pointermove', () => { quieto = 0; $('m').className = ''; });
  window.pinta = (x, c) => e.pinta(x, c); window.guion = (t) => { const g = guion(t); e.pinta(g.s, g.cam); }; window.escena = e; window.listo = true;
  if (!q.has('quieta') && !gr) (function f(t) { requestAnimationFrame(f); if (t - ult < 15.5) return; const d = Math.min(.1, (t - ult) / 1000); ult = t; if (anda) s = (s + d) % (TOTAL + .2); if ((quieto += d) > 2.5 && anda) $('m').className = 'no'; $('t').value = s; { const g = guion(s); e.pinta(g.s, g.cam); } if (++n === 60) { const a = performance.now(); $('d').textContent = `${s.toFixed(1)} s · ${Math.round(60000 / (a - t0))} fps`; t0 = a; n = 0; } })(0);
} catch (x) { $('a').textContent = `No ha arrancado: ${x.message}`; console.error(x); }
