// La escena entera, en vivo: la arena con los siete y el dragón.
//   ?t=5.3 congela un segundo · ?solo=mati,lucas · ?sindragon · ?libre=x,y,z,mx,my,mz,fov pone la cámara · ?datos lo que tarda
import { crea } from '../../../../motor/webgpu/index.js';
import { compas } from '../../../../motor/webgpu/compas.js';
import { zonaArena } from '../zona.js';
import { PARTIDA } from '../partida.wgsl.js';
import { reparto, camara, foco, luces, cunas, anillo, DUR, GOLPES } from './index.js';

const q = new URLSearchParams(location.search), d = document.querySelector('#d'), c = document.querySelector('#c');
const lib = q.get('libre')?.split(',').map(Number), cam = (t, ancho) => (window.LIBRE || lib ? (([a, b, c2, x, y, z, fov = 40]) => ({ pos: [a, b, c2], target: [x, y, z], fov, near: 0.2, far: 1200 }))(window.LIBRE || lib) : camara(t, ancho));
try {
  const g = reparto({ solo: q.get('solo')?.split(','), sinDragon: q.has('sindragon'), remata: PARTIDA }); g.lee();
  const zona = zonaArena({ estilo: 'partida', dur: DUR, camara: cam, golpes: GOLPES, luces, cunas, anillo, foco, mas: g.mas });
  const m = await crea({ canvas: c, zona, avisa: (x) => { d.textContent = x; }, escala: +q.get('escala') || 0, ajustes: q.has('ligera') ? { sombraCriatura: 1024, bruma: [32, 16], textura: 1024 } : {} }), pon = () => m.tam(innerWidth, innerHeight, +q.get('dpr') || Math.min(devicePixelRatio, 2)); pon(); addEventListener('resize', pon);
  window.m = m; window.cabezas = g.cabezas; window.paso = async (t, n = 1) => { for (let i = 0; i < n; i++) { while (m.cuadro(t, 1 / 60, m.cam(t)) === false) await new Promise((r) => setTimeout(r, 20)); } }; window.listo = true;
  if (!q.has('para')) { const toca = compas(), fijo = q.get('t'); let t0 = 0, s = 0; requestAnimationFrame(function gira(a) { requestAnimationFrame(gira); if (!toca(a)) return; t0 ||= a; const t = Math.min(DUR, fijo ? +fijo : (a - t0) / 1000 % (DUR + 0.6)); m.cuadro(t, 1 / 60, m.cam(t)); if (++s % 30 === 0) d.textContent = `${t.toFixed(1)} s${q.has('datos') ? ` · ${m.datos()}` : ''}`; }); }
} catch (e) { d.textContent = e.message; window.mal = String(e.stack || e); console.error(e); }
