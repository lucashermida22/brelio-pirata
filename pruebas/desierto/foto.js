// Fotos fijas del desierto, para comparar con fotos reales.  window.foto({ pos, target, fov }, n)
import { crea } from '../../motor/webgpu/index.js';
import { zonaDesierto } from '../../motor/webgpu/desierto/zona.js';
const q = new URLSearchParams(location.search), canvas = document.createElement('canvas'); document.body.prepend(canvas); let d;
const zona = zonaDesierto({ base: new URL('../../motor/webgpu/desierto/assets', location.href).href, mas: async (k, x) => { d = x; return []; }, ...JSON.parse(q.get('z') || '{}') });
try {
  const m = await crea({ canvas, zona, escala: +(q.get('escala') || 1), avisa: (s) => { document.title = s; }, ajustes: { sombra: 1024, sombraCriatura: 64, rebotes: +(q.get('rebotes') || 3), lejos: +(q.get("luz") || 1024), cielo: +(q.get('cielo') || 1024) } }); m.tam(+(q.get('w') || 1200), +(q.get('h') || 800), 1);
  window.alto = d.alto; window.m = m; window.pieza = d; window.foto = async (c, n = 8, t = 5) => { const cam = { fov: 45, near: 0.1, far: 120000, ...c }; for (let i = 0; i < n; i++) { while (!m.cuadro(t + i / 60, 1 / 60, { ...cam, corte: i === 0 })) await m.espera(); await m.espera(); } return canvas.toDataURL('image/jpeg', 0.93); };
  window.listo = true;
} catch (e) { console.error(e); window.fallo = String(e.stack || e); }
