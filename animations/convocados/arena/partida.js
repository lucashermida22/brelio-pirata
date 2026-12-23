// La arena pintada, como una partida vista desde arriba, con los siete y el dragón.  ?quieto&w=&h= para sacar fotos;  ?t= congela el segundo;  ?solo=mati,lucas;  ?sindragon
import { crea } from '../../../motor/webgpu/index.js';
import { compas } from '../../../motor/webgpu/compas.js';
import { zonaArena } from './zona.js';
import { PUESTOS, KEBAB } from './sitios.js';
import { PARTIDA } from './partida.wgsl.js';
import { reparto, DUR } from './amigos/index.js';
import { AMIGOS, DRAGON } from './amigos/actuacion.js';
import { retrato, barra, mapa, aviso, frase } from './interfaz/interfaz.js';

const q = new URLSearchParams(location.search), canvas = document.createElement('canvas'), letrero = document.querySelector('#d'), ojo = { puesto: null }; document.body.prepend(canvas);
// Prueba de la planta: cada uno en su sitio y quieto, Jordi en el centro y el dragón detrás. Lo bueno lo pone la actuación (amigos/)
AMIGOS.forEach((a, i) => { const { pos: [x, , z], giro } = PUESTOS[i]; a.ruta = [[0, x, 0, z, giro], [DUR, x, 0, z, giro]]; });
AMIGOS.push({ quien: 'jordi', glb: '../jordi/jordi.glb', clip: 'escena', talla: KEBAB.talla, cabezon: 1.7, mira: [[0, 0, 0, 0]], alza: [[0, 0.75]], ruta: [0, DUR].map((t) => [t, ...KEBAB.jordi, KEBAB.giro]), hora: [[0, 0], [DUR, 3]] });
DRAGON.sitios = [[0, [0, 0, -9.4], 0]];
const PICADO = 54 * Math.PI / 180, camara = () => ojo.puesto || (([x, z, d]) => ({ pos: [x, d * Math.sin(PICADO), z + d * Math.cos(PICADO)], target: [x, 0, z], fov: 30, near: 1, far: 400 }))([0, -4.9, 45]);
// La interfaz de esta primera imagen. En la escena la pinta y la mueve «Meter Convocados en Lerelio en vivo», con las mismas piezas
function interfaz(m, altos) {
  const J = '/media/', F = [['Alex', 'jugadores/p1.jpg', [.2, .08, .62]], ['Pol', 'jugadores/p4.jpg', [.22, .1, .5]], ['Joan', 'jugadores/p8.jpg', [.12, .05, .78]], ['Ana', 'convocados/figuras/ana-cara.webp', [.08, .1, .84]], ['Álvaro', 'alvaro/alvaro.jpg', [.36, .1, .62]], ['Mati', 'mati/hero.jpg', [.37, .008, .3]], ['Lucas', 'jugadores/p2.jpg', [.12, .02, .8]], ['Jordi']];
  const caja = document.createElement('div'), fila = document.createElement('div'); caja.className = 'pa'; fila.className = 'pa-fila'; document.body.append(caja); caja.append(fila); const u = () => caja.style.setProperty('--u', `${caja.clientHeight / 1080}px`); u(); addEventListener('resize', u);
  for (let i = 0; i < 8; i += 2) { const p = document.createElement('div'); p.className = 'pa-pareja'; if (i === 4) p.classList.add('pa-mitad'); for (const [nombre, foto, corte] of F.slice(i, i + 2)) p.append(retrato({ nombre, foto: foto && J + foto, corte })); fila.append(p); }
  const barras = F.slice(0, 7).map(([nombre], i) => { const b = barra({ nombre, nivel: [16, 17, 18, 18, 16, 18, 17][i] }); caja.append(b); return b; });
  const c = m.cam(0), resta = (a, b) => a.map((x, i) => x - b[i]), pto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], n = (a) => a.map((x) => x / Math.hypot(...a)), f = n(resta(c.target, c.pos)), r = n([-f[2], 0, f[0]]), up = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], k = 1 / Math.tan(c.fov * Math.PI / 360);
  barras.forEach((b, i) => { const [x, y, z] = altos[i].p, d = resta([x, y + 0.5, z], c.pos), w = pto(d, f); b.style.left = `${50 + 50 * k * pto(d, r) / w / (caja.clientWidth / caja.clientHeight)}%`; b.style.top = `${50 - 50 * k * pto(d, up) / w}%`; });
  for (let i = 0; i < 6; i += 2) { const [a, b] = [barras[i], barras[i + 1]].sort((p, q) => parseFloat(p.style.left) - parseFloat(q.style.left)), falta = 7.4 - parseFloat(b.style.left) + parseFloat(a.style.left); if (falta > 0) { a.style.left = `${parseFloat(a.style.left) - falta / 2}%`; b.style.left = `${parseFloat(b.style.left) + falta / 2}%`; } }      // que ninguna tape el nombre de su pareja
  const mp = mapa({ circulos: PUESTOS.map((p) => [p.pos[0], p.pos[2]]), dragon: [0, -9.4], vacio: 7 }); caja.append(mp, Object.assign(aviso('Falta Jordi', '7/8'), { style: 'top:calc(var(--u)*905)' }), frase('Mati', 'ARENITA TONTOS DE LOS COJONES')); mp.ping(PUESTOS[7].pos[0], PUESTOS[7].pos[2]);
}
// el anillo: prende en 33,2 por los dos lados, se echa encima en 42,8 y se apaga de golpe en 44,9
const anillo = (t) => { const p = Math.min(1, Math.max(0, (t - 33.2) / 1.2)), e = Math.min(1, Math.max(0, (t - 42.8) / 2.1)); return p > 0 && t < 44.9 ? { x: 0, z: 0, radio: 16 - 10 * e * e, alto: 3.4 + 1.2 * e, arde: Math.min(1, (44.9 - t) / 0.12), prende: p, grueso: 0.9 } : null; };
try {
  const g = reparto({ solo: q.get('solo')?.split(','), sinDragon: q.has('sindragon'), remata: PARTIDA }); g.lee();
  const m = await crea({ canvas, zona: zonaArena({ id: 'partida', estilo: 'partida', dur: DUR, camara, anillo, humo: [{ x: 0, z: 0, radio: 6, t: 44.9 }], foco: () => ({ pos: [0, 2, 0], radio: 21 }), mas: g.mas }), escala: +(q.get('escala') || 0), avisa: (x) => { letrero.textContent = x; } });
  const mide = () => (q.has('w') ? m.tam(+q.get('w'), +q.get('h'), 1) : m.tam(innerWidth, innerHeight, Math.min(2, devicePixelRatio))); mide(); addEventListener('resize', mide);
  window.mira = (c) => { ojo.puesto = c; }; window.motor = m; window.pinta = async (t, dt = 1 / 30, corte = false) => { while (!m.cuadro(t, dt, { ...m.cam(t), corte })) await m.espera(); await m.espera(); }; if (!q.has('limpia')) interfaz(m, g.cabezas(22)); window.listo = true; letrero.textContent = '';
  if (!q.has('quieto')) { const toca = compas(), fijo = q.get('t'); let t0 = 0; requestAnimationFrame(function gira(a) { requestAnimationFrame(gira); if (!toca(a)) return; t0 ||= a; const t = fijo ? +fijo : ((a - t0) / 1000) % 20; m.cuadro(t, 1 / 60, m.cam(t)); if (q.has('datos')) letrero.textContent = m.datos(); }); }
} catch (e) { console.error(e); window.fallo = String(e.stack || e); letrero.textContent = e.message; }
