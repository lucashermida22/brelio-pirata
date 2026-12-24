// El ojo solo, en directo. ?datos enseña lo que tarda cada fotograma; ?t=3.2 lo deja quieto en ese segundo. Con el teclado: espacio, pausa; flechas, un poco atrás o adelante.
import { crea } from '../../../../motor/webgpu/index.js';
import { compas } from '../../../../motor/webgpu/compas.js';
import { ojo } from './zona.js';
import { sonidoOjo } from './sonido.js';
import { DUR } from './guion.js';

const $ = (i) => document.getElementById(i), q = new URLSearchParams(location.search), NEGRO = 3;      // los tres segundos de negro que lleva delante en la película
const toca = compas(60); let m, son, ac, t = -NEGRO, corre = false, antes = 0, salta = true, peor = 0, n = 0, cuando = 0;
const mide = () => { const w = Math.min(innerWidth, innerHeight * 16 / 9), h = w * 9 / 16; $('c').style.width = `${w}px`; $('c').style.height = `${h}px`; m.tam(w, h, Math.min(devicePixelRatio || 1, 2)); salta = true; };
const suena = () => { clearTimeout(suena.id); son?.para(); if (!corre || !son) return; if (t < 0) suena.id = setTimeout(() => son.toca(Math.max(0, t)), -t * 1000); else son.toca(t); };
const marcha = (si) => { corre = si; antes = 0; $('s').hidden = si; if (si) ac?.resume(); suena(); };
function va(ahora) {
  requestAnimationFrame(va); if (!toca(ahora)) return; const dt = antes ? Math.min(0.1, (ahora - antes) / 1000) : 1 / 60; antes = ahora; if (!corre && !salta) return;
  if (corre) { t += dt; peor = Math.max(peor, dt); n++; if (t >= DUR) { t = -NEGRO; $('t').textContent = ''; $('b').textContent = 'Otra vez'; $('b').hidden = false; marcha(false); salta = true; return; } }
  const s = Math.max(0, t); $('c').style.visibility = t < 0 ? 'hidden' : ''; if (m.cuadro(s, dt, { ...m.cam(s), corte: salta })) salta = false;
  if (q.has('datos') && ahora - cuando > 500) { $('d').textContent = `${t.toFixed(1)} s · ${(n * 1000 / (ahora - cuando)).toFixed(0)} fps · el peor, ${(peor * 1000).toFixed(0)} ms\n${m.datos()}`; n = 0; peor = 0; cuando = ahora; }
}
try {
  m = await crea({ canvas: $('c'), zona: ojo(), escala: +(q.get('escala') || 0), ajustes: { sombra: 256, sombraCriatura: 64, bruma: [16, 16] }, avisa: (x) => { $('t').textContent = x; } }); mide(); addEventListener('resize', mide);
  for (const s of [0.6, 2, 3.4, 6, 8]) { m.cuadro(s, 1 / 60, { ...m.cam(s), corte: true }); await m.espera(); }      // un vistazo a cada momento, para que luego no haya tirones
  const quieto = q.get('t'); if (quieto) { t = +quieto; $('s').hidden = true; } else { $('t').textContent = ''; $('b').hidden = false; $('b').focus(); }
  $('b').onclick = async () => { ac ??= new AudioContext(); son ??= await sonidoOjo(ac).catch(() => null); marcha(true); };
  addEventListener('keydown', (e) => { if (e.code === 'Space' && e.target !== $('b')) { e.preventDefault(); marcha(!corre); $('s').hidden = true; } const d = { ArrowLeft: -0.25, ArrowRight: 0.25 }[e.key]; if (d) { t = Math.max(-NEGRO, Math.min(DUR - 0.05, t + d)); salta = true; suena(); } });
  requestAnimationFrame(va); window.OJO = { m, ve: (x) => { t = x; salta = true; }, marcha };
} catch (e) { $('t').textContent = `El ojo no se puede dibujar aquí: ${e.message}`; console.error(e); }
