// Ver la escena 4: play, pausa y barra. Espacio pausa. WebGPU si lo hay (?webgl lo evita); ?quieta no arranca sola.
// ?graba prepara la grabación: await window.graba(i), con i de 0 a 269, devuelve el fotograma i (30 por segundo) a 1920×1080 como dirección data: en PNG.
// Cada fotograma se dibuja al doble de tamaño (&doble=1 para no hacerlo) y es la media de 8 instantes de medio fotograma (&tomas=8): así se emborrona todo lo que se mueve.
import { crea } from './three/escena.js'; import { guion, TOTAL, AVISO } from './tiempos.js';
import { grabadora } from './grabadora.js';
const $ = (i) => document.getElementById(i), q = new URLSearchParams(location.search), cv = document.querySelector('canvas');
// en un Chrome abierto desde hace días, requestAdapter puede no contestar nunca
const hayGPU = async () => !q.has('webgl') && !!navigator.gpu && !!await Promise.race([navigator.gpu.requestAdapter().catch(() => null), new Promise((r) => setTimeout(r, 3000))]);
try {
  const e = await crea({ canvas: cv, webgpu: await hayGPU() }), gr = q.has('graba'), tam = () => !gr && e.tam(innerWidth, innerHeight, q.has('quieta') ? 1 : Math.min(devicePixelRatio, Math.sqrt(3.7e6 / (innerWidth * innerHeight)))); tam(); addEventListener('resize', tam);
  if (gr) window.graba = grabadora(e, cv, { doble: +q.get('doble') || 2, tomas: +q.get('tomas') || 8 });
  let s = 0, anda = !q.has('quieta') && !gr, ult = 0, n = 0, t0 = performance.now(), quieto = 0; await e.calienta({ avisa: (k) => { $('a').textContent = `Montando la calle… ${Math.round(k * 100)} %`; } }); e.pinta(0); $('a').textContent = ''; t0 = performance.now();
  const boton = () => { $('p').textContent = anda ? 'Pausa' : 'Seguir'; }; $('p').onclick = () => { anda = !anda; boton(); }; $('o').onclick = () => { s = 0; anda = true; boton(); }; $('t').oninput = () => { s = +$('t').value; anda = false; boton(); }; addEventListener('keydown', (k) => { if (k.code === 'Space') { k.preventDefault(); $('p').onclick(); } }); addEventListener('pointermove', () => { quieto = 0; $('m').className = ''; });
  const pon = (t) => { const s = guion(t).s; e.pinta(s); const a = $('v'), si = s >= AVISO.sube; a.style.opacity = s >= AVISO.sale && s < AVISO.fuera ? 1 : 0; a.style.transform = `scale(${1 + .22 * Math.exp(-Math.max(0, s - (si ? AVISO.sube : AVISO.sale)) * 9)})`; a.lastChild.textContent = `${si ? AVISO.a : AVISO.de}/${AVISO.total}`; };
  window.pinta = (x, c) => e.pinta(x, c); window.guion = pon; window.escena = e; window.listo = true;
  if (!q.has('quieta') && !gr) (function f(t) { requestAnimationFrame(f); if (t - ult < 15.5) return; const d = Math.min(.1, (t - ult) / 1000); ult = t; if (anda) s = (s + d) % (TOTAL + .2); if ((quieto += d) > 2.5 && anda) $('m').className = 'no'; $('t').value = s; pon(s); if (++n === 60) { const a = performance.now(); $('d').textContent = `${s.toFixed(1)} s · ${Math.round(60000 / (a - t0))} fps`; t0 = a; n = 0; } })(0);
} catch (x) { $('a').textContent = `No ha arrancado: ${x.message}`; console.error(x); }
