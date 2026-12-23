// El dragón sobrevuela el desierto, en directo y en bucle.  /pruebas/desierto/plano.html
//   ?datos enseña fotogramas por segundo   ?quieto y window.pinta(segundo) para sacarlo fotograma a fotograma
import { crea, MAXIMA } from '../../motor/webgpu/index.js';
import { creaVuelo } from './vuelo-zona.js';

const q = new URLSearchParams(location.search), num = (n, d) => (q.has(n) ? +q.get(n) : d), quieto = q.has('quieto'), canvas = document.createElement('canvas'); document.body.prepend(canvas);
const { zona, camara, INICIO, TOTAL, ANTES } = creaVuelo({ base: new URL('../../motor/webgpu/desierto/assets', location.href).href });
try {
  const m = await crea({ canvas, zona, escala: num('escala', quieto ? 1 : 0), ajustes: q.has('foto') ? { ...MAXIMA, lejos: 2048, cielo: 4096, rebotes: 3 } : { sombra: 2048, lejos: num('luz', 1024), cielo: num('cielo', 1024), rebotes: num('rebotes', 2) } });
  const mide = () => { if (quieto) return m.tam(num('w', 1280), num('h', 720), 1); const w = Math.min(innerWidth, (innerHeight * 16) / 9); m.tam(w, (w * 9) / 16, Math.min(devicePixelRatio, 2)); }; mide(); if (!quieto) addEventListener('resize', mide);
  window.pinta = async (t, dt = 1 / 30, corte = false) => { while (!m.cuadro(t + ANTES, dt, { ...camara(t), corte })) await m.espera(); await m.espera(); };
  // modo foto: m.retrato reparte las muestras por el tiempo que el obturador está abierto
  m.cam = (t) => camara(t - ANTES); window.retrata = (i, muestras = 48) => m.retrato(i / 30 + ANTES, { muestras });
  window.foto = (c = 0.95) => canvas.toDataURL('image/jpeg', c); window.listo = true;
  if (!quieto) {
    const cartel = document.createElement('p'); cartel.style.cssText = 'position:fixed;left:12px;bottom:8px;color:#fff;font:12px monospace'; if (q.has('datos')) document.body.append(cartel);
    let t = INICIO, antes = 0, toca = 0, n = 0, desde = 0, corte = true;
    const va = (a) => {
      requestAnimationFrame(va); if (a < toca - 1) return; toca = Math.max(toca + 1000 / 60, a - 4);      // 60 por segundo también en pantallas de 360 Hz
      const dt = Math.min(0.1, (a - antes) / 1000 || 1 / 60); antes = a; t += dt; if (t >= TOTAL) { t = INICIO; corte = true; } if (!m.cuadro(t + ANTES, dt, { ...camara(t), corte })) return; corte = false;
      n++; if (a - desde > 1000) { cartel.textContent = `${Math.round((n * 1000) / (a - desde))} fps, ${m.datos()}`; n = 0; desde = a; }
    }; requestAnimationFrame(va);
  }
} catch (e) { console.error(e); window.fallo = String(e.stack || e); }
