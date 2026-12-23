// La arena sola, en vivo. Arrastra para mirar alrededor; rueda para acercarte.  ?quieto no la pone en marcha (pruebas);  ?w=&h=&escala= tamaño
import { crea } from '../../../motor/webgpu/index.js';
import { zonaArena } from './zona.js';
import { dragonSentado } from './dragon.js';
import { CIRCULOS, VACIO } from './sitios.js';

const q = new URLSearchParams(location.search), canvas = document.createElement('canvas'), letrero = document.querySelector('p'); document.body.prepend(canvas);
const TOTAL = 9, quieto = q.has('quieto'), hueco = CIRCULOS[VACIO].pos, ojo = { gira: 0, alto: 0, lejos: 1, puesto: null };
const camara = (t) => {
  if (ojo.puesto) return { near: 0.1, far: 1200, ...ojo.puesto };
  const a = ojo.gira - 0.10 + 0.012 * t, r = 25 * ojo.lejos, c = [0.5, 2.6, -2]; return { pos: [c[0] + Math.sin(a) * r, Math.max(0.3, 2.3 + ojo.alto - 0.03 * t), c[2] + Math.cos(a) * r], target: [c[0], 3.9 - ojo.alto * 0.35, c[2]], fov: 46, near: 0.1, far: 1200 };
};
try {
  const zona = zonaArena({ camara, dur: TOTAL, golpes: [{ x: hueco[0], z: hueco[2], t: 5, fuerza: 4 }], mas: async (k) => (q.has('solo') ? [] : [await dragonSentado(k, { dur: TOTAL })]) });
  const m = await crea({ canvas, zona, escala: +(q.get('escala') || 0), avisa: (x) => { letrero.textContent = x; } });
  const mide = () => (q.has('w') ? m.tam(+q.get('w'), +q.get('h'), 1) : m.tam(innerWidth, innerHeight, Math.min(2, devicePixelRatio))); mide(); addEventListener('resize', mide);
  let toca = null; canvas.addEventListener('pointerdown', (e) => { toca = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); }); canvas.addEventListener('pointerup', () => { toca = null; });
  canvas.addEventListener('pointermove', (e) => { if (!toca) return; ojo.gira -= (e.clientX - toca[0]) * 0.004; ojo.alto = Math.min(24, Math.max(-1.8, ojo.alto + (e.clientY - toca[1]) * 0.03)); toca = [e.clientX, e.clientY]; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); ojo.lejos = Math.min(1.3, Math.max(0.3, ojo.lejos * Math.exp(e.deltaY * 0.001))); }, { passive: false });
  window.mira = (c) => { ojo.puesto = c; }; window.motor = m; window.pinta = async (t, dt = 1 / 30, corte = false) => { while (!m.cuadro(t, dt, { ...m.cam(t), corte })) await m.espera(); await m.espera(); }; window.foto = (c = 0.95) => canvas.toDataURL('image/jpeg', c); window.listo = true; letrero.textContent = '';
  if (!quieto) { const t0 = performance.now(); let a = 0, u = 0; const va = (h) => { requestAnimationFrame(va); if (h - u < 15.5) return; u = h; const t = ((performance.now() - t0) / 1000) % TOTAL; m.cuadro(t, 1 / 60, { ...m.cam(t), corte: t < a }); a = t; if (q.has('datos')) letrero.textContent = m.datos(); }; va(performance.now()); }
} catch (e) { console.error(e); window.fallo = String(e.stack || e); letrero.textContent = e.message; }
