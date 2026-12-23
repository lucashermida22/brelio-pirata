// La arena pintada, como una partida vista desde arriba, con los siete y el dragón.  ?quieto&w=&h= para sacar fotos;  ?t= congela el segundo;  ?solo=mati,lucas;  ?sindragon
import { crea } from '../../../motor/webgpu/index.js';
import { compas } from '../../../motor/webgpu/compas.js';
import { zonaArena } from './zona.js';
import { PARTIDA } from './partida.wgsl.js';
import { reparto, GOLPES, DUR } from './amigos/index.js';
import { AMIGOS, DRAGON, CIRCULOS } from './amigos/actuacion.js';
import { retrato, barra, mapa, aviso, frase } from './interfaz/interfaz.js';

const q = new URLSearchParams(location.search), canvas = document.createElement('canvas'), letrero = document.querySelector('#d'), ojo = { puesto: null }; document.body.prepend(canvas);
const TALLA = 1.6; for (const a of AMIGOS) a.talla = (a.talla ?? 1) * TALLA;      // desde arriba, a su tamaño se pierden
DRAGON.talla = 1; DRAGON.sitios = [[0, [-7.4, 0, -2.6], 0.55]];
const PICADO = 50 * Math.PI / 180, camara = () => ojo.puesto || (([x, z, d]) => ({ pos: [x, d * Math.sin(PICADO), z + d * Math.cos(PICADO)], target: [x, 0, z], fov: 30, near: 1, far: 400 }))([0.9, 2.3, 30]);
// La interfaz de esta primera imagen. En la escena la pinta y la mueve «Meter Convocados en Lerelio en vivo», con las mismas piezas
function interfaz(m) {
  const J = '/media/', F = [['Alex', 'jugadores/p1.jpg', [.2, .08, .62]], ['Pol', 'jugadores/p4.jpg', [.22, .1, .5]], ['Joan', 'jugadores/p8.jpg', [.12, .05, .78]], ['Ana', 'convocados/figuras/ana-cara.webp', [.08, .1, .84]], ['Álvaro', 'alvaro/alvaro.jpg', [.36, .1, .62]], ['Mati', 'mati/hero.jpg', [.37, .008, .3]], ['Lucas', 'jugadores/p2.jpg', [.12, .02, .8]], ['Jordi']];
  const caja = document.createElement('div'), fila = document.createElement('div'); caja.className = 'pa'; fila.className = 'pa-fila'; document.body.append(caja); caja.append(fila); const u = () => caja.style.setProperty('--u', `${caja.clientHeight / 1080}px`); u(); addEventListener('resize', u);
  for (let i = 0; i < 8; i += 2) { const p = document.createElement('div'); p.className = 'pa-pareja'; for (const [nombre, foto, corte] of F.slice(i, i + 2)) p.append(retrato({ nombre, foto: foto && J + foto, corte })); fila.append(p); }
  const alto = [1.95, 2.3, 2.45, 2.75, 1.95, 2.05, 1.5].map((x) => x * TALLA), barras = F.slice(0, 7).map(([nombre], i) => { const b = barra({ nombre, nivel: [16, 17, 18, 18, 16, 18, 17][i] }); caja.append(b); return b; });
  const c = m.cam(0), resta = (a, b) => a.map((x, i) => x - b[i]), pto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], n = (a) => a.map((x) => x / Math.hypot(...a)), f = n(resta(c.target, c.pos)), r = n([-f[2], 0, f[0]]), up = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], k = 1 / Math.tan(c.fov * Math.PI / 360);
  barras.forEach((b, i) => { const [x, , z] = CIRCULOS[i], d = resta([x, alto[i], z], c.pos), w = pto(d, f); b.style.left = `${50 + 50 * k * pto(d, r) / w / (caja.clientWidth / caja.clientHeight)}%`; b.style.top = `${50 - 50 * k * pto(d, up) / w}%`; });
  const mp = mapa({ circulos: CIRCULOS.map((p) => [p[0], p[2]]), dragon: [-14, -3], vacio: 7 }); caja.append(mp, aviso('Falta Jordi', '7/8'), frase('Mati', 'ARENITA TONTOS DE LOS COJONES')); mp.ping(CIRCULOS[7][0], CIRCULOS[7][2]);
}
// el anillo: prende en 33,2 por los dos lados, se echa encima en 42,8 y se apaga de golpe en 44,9
const anillo = (t) => { const p = Math.min(1, Math.max(0, (t - 33.2) / 1.2)), e = Math.min(1, Math.max(0, (t - 42.8) / 2.1)); return p > 0 && t < 44.9 ? { x: 0.8, z: 4, radio: 12.5 - 3 * e * e, alto: 3.4 + 1.2 * e, arde: Math.min(1, (44.9 - t) / 0.12), prende: p, grueso: 0.9 } : null; };
try {
  const g = reparto({ solo: q.get('solo')?.split(','), sinDragon: q.has('sindragon'), remata: PARTIDA }); g.lee();
  const m = await crea({ canvas, zona: zonaArena({ id: 'partida', estilo: 'partida', dur: DUR, camara, golpes: [...GOLPES, { x: -7.2, z: 0, t: 35.6, fuerza: 4 }, { x: 1.5, z: -0.5, t: 24.5, fuerza: 5 }], crater: [{ x: 7.2, z: 8.1, t: 24.5, radio: 2.3 }, { x: 1.5, z: -0.5, t: 24.5, radio: 3.4 }], anillo, humo: [{ x: 0.8, z: 6, radio: 9, t: 44.9 }], foco: () => ({ pos: [0, 2, 2], radio: 19 }), mas: g.mas }), escala: +(q.get('escala') || 0), avisa: (x) => { letrero.textContent = x; } });
  const mide = () => (q.has('w') ? m.tam(+q.get('w'), +q.get('h'), 1) : m.tam(innerWidth, innerHeight, Math.min(2, devicePixelRatio))); mide(); addEventListener('resize', mide);
  window.mira = (c) => { ojo.puesto = c; }; window.motor = m; window.pinta = async (t, dt = 1 / 30, corte = false) => { while (!m.cuadro(t, dt, { ...m.cam(t), corte })) await m.espera(); await m.espera(); }; if (!q.has('limpia')) interfaz(m); window.listo = true; letrero.textContent = '';
  if (!q.has('quieto')) { const toca = compas(), fijo = q.get('t'); let t0 = 0; requestAnimationFrame(function gira(a) { requestAnimationFrame(gira); if (!toca(a)) return; t0 ||= a; const t = fijo ? +fijo : ((a - t0) / 1000) % 20; m.cuadro(t, 1 / 60, m.cam(t)); if (q.has('datos')) letrero.textContent = m.datos(); }); }
} catch (e) { console.error(e); window.fallo = String(e.stack || e); letrero.textContent = e.message; }
