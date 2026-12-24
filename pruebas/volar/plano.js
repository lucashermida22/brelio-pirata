// Plano de la sierra para «Convocados» (26 a 28 s): el dragón cruza el valle hacia la izquierda y se aleja río arriba.  /pruebas/volar/plano.html
//   ?quieto                       no lo pone en marcha;  ?w=1920&h=1080 tamaño;  ?fina sombras y bruma finas
//   await retrata(segundo, 64)    pinta ese segundo en modo foto, con tantas muestras;  await pinta(segundo, dt, corte) en modo vuelo;  foto(0.95) da el JPEG de lo pintado
import { crea, MAXIMA } from '../../motor/webgpu/index.js';
import { zonaMundo } from '../../motor/webgpu/mundo/zona.js';
import sierra from '../../motor/webgpu/mundo/zonas/yosemite.js';
import { ENCIMA_MONTE } from '../../motor/webgpu/mundo/encima.wgsl.js';
import { dragonLibre, DUR } from './dragon.js';

const q = new URLSearchParams(location.search), canvas = document.createElement('canvas'); document.body.prepend(canvas);
const TOTAL = 2, T0 = 4, FPS = 30;      // el segundo del motor va cuatro por delante: el obturador y el viento necesitan algo antes del corte
const ruta = (t) => [-1449 + 24.3 * t, 173 + 1.8 * t, 1393 - 20.4 * t];
const mul = (p, s) => [p[3] * s[0] + p[0] * s[3] + p[1] * s[2] - p[2] * s[1], p[3] * s[1] - p[0] * s[2] + p[1] * s[3] + p[2] * s[0], p[3] * s[2] + p[0] * s[1] - p[1] * s[0] + p[2] * s[3], p[3] * s[3] - p[0] * s[0] - p[1] * s[1] - p[2] * s[2]];
const eje = (i, a) => [0, 1, 2, 3].map((k) => (k === i ? Math.sin(a / 2) : k === 3 ? Math.cos(a / 2) : 0));
const dragon = (t) => ({ pos: ruta(t), quat: mul(mul(eje(1, Math.PI - 0.92 + 0.09 * t), eje(0, -0.07)), eje(2, -0.3 + 0.08 * t)), fase: (((0.12 + (t / DUR) * 0.72) % 1) + 1) % 1 });
// La cámara avanza con él, más despacio
const camara = (t) => ({ pos: [-1500 + 19.7 * t, 170 + 1.5 * t, 1400 - 7.1 * t], target: [-560 + 19.7 * t, 136 + 1.5 * t, 1060 - 7.1 * t], fov: 39 });
const fotogramas = Array.from({ length: (T0 + TOTAL + 1) * FPS }, (_, i) => camara(i / FPS - T0)), lista = (n) => fotogramas.map((c) => c[n]);
const plano = { fps: FPS, camara: { pos: lista('pos'), target: lista('target'), fov: lista('fov'), near: 0.5, far: 120000 } };

// Aire del valle entre la cámara y el dragón: sin él parece pegado encima
const NIEBLA = 'let dn = p - vec3f(-1440., 165., 1385.); d += .0004 * exp(-dot(dn, dn) / 9000.) * (.6 + .8 * textureSampleLevel(tRui, sRep, p / 90., 0.).b);';
let ahora = 0; const zona = zonaMundo(sierra, { plano, niebla: NIEBLA, mas: async (k) => [{ prepara(f) { ahora = f.t - T0; } }, await dragonLibre(k, () => dragon(ahora), { ambiente: ENCIMA_MONTE })] });
try {
  const mundo = { vista: 6500, ...(q.has('n') ? { n: +q.get('n') } : {}) };
  const m = await crea({ canvas, zona, escala: +(q.get('escala') || 1), ajustes: { ...(q.has('fina') ? { ...MAXIMA, cielo: 4096 } : {}), ...(q.has('ligero') ? { sombra: 2048, cielo: 1024, lejos: 1024 } : {}), mundo } }); m.tam(+(q.get('w') || 1920), +(q.get('h') || 1080), 1);
  window.retrata = (t, muestras = 64) => m.retrato(t + T0, { muestras, abierto: 1 / 90 });
  window.pinta = async (t, dt = 1 / FPS, corte = false) => { while (!m.cuadro(t + T0, dt, { ...m.cam(t + T0), corte })) await m.espera(); await m.espera(); };
  window.foto = (c = 0.95) => canvas.toDataURL('image/jpeg', c); window.motor = m; window.listo = true;
  if (!q.has('quieto')) { const t0 = performance.now(); let a = 0; const va = () => { requestAnimationFrame(va); const t = ((performance.now() - t0) / 1000) % TOTAL; m.cuadro(t + T0, 1 / 60, { ...m.cam(t + T0), corte: t < a }); a = t; }; va(); }
} catch (e) { console.error(e); window.fallo = String(e.stack || e); }
