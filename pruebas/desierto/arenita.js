// ARENITA escrito en las dunas, en directo y en bucle.  /pruebas/desierto/arenita.html
//   espacio para, flechas de lado avanzan o retroceden una décima   ?datos enseña fotogramas por segundo   ?quieto y window.pinta(segundo) para sacar fotos
import { crea, MAXIMA } from '../../motor/webgpu/index.js';
import { creaArenita, PLANO } from './arenita-zona.js';

const q = new URLSearchParams(location.search), num = (n, d) => (q.has(n) ? +q.get(n) : d), canvas = document.createElement('canvas'), quieto = q.has('quieto'), cartel = document.querySelector('#d'); document.body.prepend(canvas); document.body.classList.toggle('fijo', quieto);
const plano = Object.fromEntries(Object.keys(PLANO).filter((n) => q.has(n)).map((n) => [n, Array.isArray(PLANO[n]) ? q.get(n).split(',').map(Number) : +q.get(n)]));      // cualquier medida del plano se puede probar desde la dirección
const { zona, camara, TOTAL } = creaArenita({ plano, base: new URL('../../motor/webgpu/desierto/assets', location.href).href });
try {
  const m = await crea({ canvas, zona, escala: num('escala', 1), ajustes: q.has('foto') ? { ...MAXIMA, lejos: 2048, cielo: 4096, rebotes: 3 } : { sombra: 2048, lejos: num('luz', 1024), cielo: num('cielo', 2048), rebotes: num('rebotes', 2) } });
  const mide = () => { const p = Math.min(devicePixelRatio, 2); if (quieto) m.tam(num('w', 1280), num('h', 720), 1); else { const w = Math.min(innerWidth, (innerHeight * 16) / 9); m.tam(w, (w * 9) / 16, p); } }; mide(); if (!quieto) addEventListener('resize', mide);
  window.pinta = async (t, dt = 1 / 60, corte = false) => { while (!m.cuadro(t + 10, dt, { ...camara(t), corte })) await m.espera(); await m.espera(); };
  m.cam = (t) => camara(t - 10); window.retrata = (i, muestras = 48) => m.retrato(i / 30 + 10, { muestras }); window.foto = (c = 0.95) => canvas.toDataURL('image/jpeg', c); window.listo = true;
  if (!quieto) {
    let t = 0, antes = 0, para = false, n = 0, desde = 0, peor = 0, toca = 0;
    addEventListener('keydown', (e) => { if (e.key === ' ') { para = !para; e.preventDefault(); } const d = { ArrowRight: 0.1, ArrowLeft: -0.1 }[e.key]; if (d) { para = true; t = Math.min(TOTAL, Math.max(0, t + d)); } });
    const va = (a) => {
      requestAnimationFrame(va); if (a < toca - 1) return; toca = Math.max(toca + 1000 / 60, a - 4);      // 60 por segundo también en pantallas de 360 Hz
      const dt = Math.min(0.1, (a - antes) / 1000 || 1 / 60), previo = t; antes = a; if (!para) t = (t + dt) % TOTAL; m.cuadro(t + 10, dt, { ...camara(t), corte: t < previo - 0.5 });
      n++; peor = Math.max(peor, dt); if (a - desde > 1000) { if (q.has('datos')) cartel.textContent = `${Math.round((n * 1000) / (a - desde))} fps, peor ${Math.round(peor * 1000)} ms, ${canvas.width} x ${canvas.height}`; n = 0; peor = 0; desde = a; }
    }; requestAnimationFrame(va);
  }
} catch (e) { console.error(e); window.fallo = String(e.stack || e); }
