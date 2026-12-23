// Zona de prueba para volar libre por el mundo grande.  /pruebas/volar/
//   ?zona=desierto  ?escala=0.6 (resolución interna)  ?n=2048 (detalle del relieve)  ?ligero  ?sinDragon
import { crea } from '../../motor/webgpu/index.js';
import { compas } from '../../motor/webgpu/compas.js';
import { zonaMundo } from '../../motor/webgpu/mundo/zona.js';
import sierra from '../../motor/webgpu/mundo/zonas/yosemite.js';
import { zonaDesierto, eje as ejeDesierto } from '../../motor/webgpu/desierto/zona.js';
import { creaEstela } from '../../motor/webgpu/desierto/estela.js';
import { ENCIMA } from '../../motor/webgpu/desierto/encima.wgsl.js';
import { dragonLibre, DUR } from './dragon.js';

const q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), mundos = {}; let drag = null;      // drag: dónde está el dragón en este fotograma
const mas = (id) => async (k, mundo) => { mundos[id] = mundo; return q.has('sinDragon') ? [] : [await dragonLibre(k, () => drag, id === 'desierto' ? { ambiente: ENCIMA } : {})]; };
// por dónde ha pasado el dragón en los últimos segundos: de ahí sale la arena que levanta
const pasos = []; function huella(s) { const i = pasos.findIndex((x) => x.t >= s); if (i < 1) return null; const a = pasos[i - 1], b = pasos[i], d = b.t - a.t, k = (s - a.t) / d; return { pos: a.p.map((x, j) => x + (b.p[j] - x) * k), vel: a.p.map((x, j) => (b.p[j] - x) / d) }; }
const ZONAS = [
  { ...sierra, zona: zonaMundo(sierra, { mas: mas(sierra.id) }) },
  { id: 'desierto', nombre: 'Desierto', eje: ejeDesierto, zona: zonaDesierto({ base: new URL('../../motor/webgpu/desierto/assets', location.href).href, mas: async (k, d) => [...await mas('desierto')(k, d), await creaEstela(k, { alto: d.alto, viento: [0.95, -0.31], ruta: huella })] }) },
];
const toca = compas(), canvas = document.createElement('canvas'); document.body.prepend(canvas);
const di = (s) => { $('#c').textContent = s; }, avisa = (s) => { if (espera || !/^(Descargando|Preparando)/.test(s)) di(s); };      // lo que se prepara de fondo no se cuenta encima del vuelo
 const falla = (e) => { console.error(e); di(`No arranca: ${e?.message || e}`); };
addEventListener('unhandledrejection', (e) => falla(e.reason));

let m, z, mundo, yo = false, quieto = 0, antes = 0, fps = 60, t = 0, corte = true, fase = 0, tirones = 0, espera = true; const raton = [0, 0], teclas = new Set();
const vu = { p: [0, 120, 0], r: 0, c: 0, a: 0, v: 32, cam: null };      // rumbo, cabeceo, alabeo
const V = { mas: (a, b, k = 1) => a.map((x, i) => x + b[i] * k), por: (a, k) => a.map((x) => x * k) };
const dirDe = (r, c) => [Math.sin(r) * Math.cos(c), Math.sin(c), -Math.cos(r) * Math.cos(c)];
const suave = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), vuelta = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const quat = (r, c, a) => { const [cy, sy, cp, sp, cr, sr] = [Math.cos(-r / 2 + Math.PI / 2), Math.sin(-r / 2 + Math.PI / 2), Math.cos(-c / 2), Math.sin(-c / 2), Math.cos(a / 2), Math.sin(a / 2)], mul = (p, s) => [p[3] * s[0] + p[0] * s[3] + p[1] * s[2] - p[2] * s[1], p[3] * s[1] - p[0] * s[2] + p[1] * s[3] + p[2] * s[0], p[3] * s[2] + p[0] * s[1] - p[1] * s[0] + p[2] * s[3], p[3] * s[3] - p[0] * s[0] - p[1] * s[1] - p[2] * s[2]]; return mul(mul([0, sy, 0, cy], [sp, 0, 0, cp]), [0, 0, sr, cr]); };      // el dragón mira hacia +Z

// Camino que sigue cuando vuela solo: puntos cada 20 m
const caminos = {}, camino = (z) => caminos[z.id] ??= (() => { const l = z.ruta || Array.from({ length: 105 }, (_, i) => z.eje(1500 - i * 50)), o = []; for (let i = 0; i < l.length - 1; i++) { const [a, b, c, d] = [l[Math.max(0, i - 1)], l[i], l[i + 1], l[Math.min(l.length - 1, i + 2)]], n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 20)); for (let j = 0; j < n; j++) { const t = j / n; o.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); } } return o; })();
function coloca(z) { const [[x, s], , , , [x2, s2]] = camino(z); vu.i = 0; vu.p = [x, Math.max(mundo.alto(x, s), z.agua ?? -1e4) + 60, s]; vu.r = Math.atan2(x2 - x, s - s2); vu.c = 0; vu.a = 0; vu.cam = null; corte = true; }
function pasa(n) { z = n; mundo = mundos[z.id]; coloca(z); document.querySelectorAll('[data-z]').forEach((b) => b.classList.toggle('si', b.dataset.z === z.id)); }
async function cambia(n) { if (n === z) return; const b = $(`[data-z=${n.id}]`); b.disabled = true; espera = true; try { await m.cambia(n.zona); pasa(n); di(''); } finally { espera = false; b.disabled = false; } }

function vuela(dt) {
  const suelo = (x, y) => Math.max(mundo.alto(x, y), z.agua ?? -1e4) + (mundo.techo?.(x, y) ?? 0); let gr, cb;      // el suelo de quien vuela son las copas de los árboles
  if (yo) { const x = (teclas.has('ArrowRight') || teclas.has('d') ? 1 : 0) - (teclas.has('ArrowLeft') || teclas.has('a') ? 1 : 0), y = (teclas.has('ArrowUp') || teclas.has('w') ? 1 : 0) - (teclas.has('ArrowDown') || teclas.has('s') ? 1 : 0); gr = Math.max(-1, Math.min(1, x + raton[0])) * 0.75; cb = Math.max(-1, Math.min(1, y + raton[1])) * 0.62; }
  else {      // sigue el valle, subiendo y bajando como quien lo disfruta
    const l = camino(z), dd = (i) => Math.hypot(l[i][0] - vu.p[0], l[i][1] - vu.p[2]); while (vu.i < l.length - 1 && dd(vu.i + 1) < dd(vu.i)) vu.i++; const [ex, ez] = l[Math.min(l.length - 1, vu.i + 9)], off = 0.25 * Math.sin(t * 0.21), q = vuelta(Math.atan2(ex - vu.p[0], vu.p[2] - ez) + off - vu.r); gr = Math.max(-0.75, Math.min(0.75, q * 1.3)); const d = dirDe(vu.r, 0); let al = -1e4; for (const l of [20, 70, 130, 210]) al = Math.max(al, suelo(vu.p[0] + d[0] * l, vu.p[2] + d[2] * l) - Math.max(0, l - 60) * 0.12); cb = Math.max(-0.4, Math.min(0.62, (al + 38 + 26 * Math.sin(t * 0.17 + 1) - vu.p[1]) / 90)); if (vu.i > l.length - 6) coloca(z);
  }
  // nunca contra el suelo ni fuera del mapa
  const d0 = dirDe(vu.r, vu.c); let aviso = 0; for (const l of [15, 45, 90, 150]) { const p = V.mas(vu.p, d0, l); aviso = Math.max(aviso, (suelo(p[0], p[2]) + 14 - p[1]) / (18 + l * 0.35)); } if (aviso > 0) cb = Math.max(cb, Math.min(1.1, vu.c + aviso));
  if (Math.max(Math.abs(vu.p[0]), Math.abs(vu.p[2])) > 3750) { const q = vuelta(Math.atan2(-vu.p[0], vu.p[2]) - vu.r); if (Math.abs(q) > 0.5) gr = Math.sign(q) * 0.8; }
  if (vu.p[1] > 1500) cb = Math.min(cb, -0.1);
  vu.c = suave(vu.c, cb, 1.6, dt); vu.a = suave(vu.a, gr * 1.15, 2.2, dt); vu.r += Math.sin(vu.a) * 0.72 * dt; const vel = (teclas.has(' ') || teclas.has('raton') ? 75 : 34) - vu.c * 14; vu.v = suave(vu.v, vel, 0.8, dt); vu.p = V.mas(vu.p, dirDe(vu.r, vu.c), vu.v * dt); vu.p[1] = Math.max(vu.p[1], suelo(vu.p[0], vu.p[2]) + 7);
  fase = (fase + dt / DUR * (0.62 + Math.max(0, vu.c) * 0.9 + (vu.v - 34) * 0.006)) % 1;
  // cámara: detrás y algo arriba, con retraso
  const la = yo ? 0 : 0.5 * Math.sin(t * 0.13), at = dirDe(vu.r + la, vu.c * 0.6), di2 = 34 + (vu.v - 34) * 0.12, ob = [vu.p[0] - at[0] * di2, vu.p[1] - at[1] * di2 + 8.5, vu.p[2] - at[2] * di2]; vu.cam = vu.cam ? vu.cam.map((x, i) => suave(x + dirDe(vu.r, vu.c)[i] * vu.v * dt * 0.75, ob[i], 1.9, dt)) : ob; 
  let piso = -1e4; for (const q of [0, 0.25, 0.5, 0.75]) { const a = vu.cam.map((x, i) => x + (vu.p[i] - x) * q); piso = Math.max(piso, suelo(a[0], a[2]) + 5); } vu.piso = vu.piso == null || corte ? piso : suave(vu.piso, piso, piso > vu.piso ? 5 : 1.5, dt); vu.cam[1] = Math.max(vu.cam[1], vu.piso);      // ni un árbol entre el ojo y el dragón
  if (corte) pasos.length = 0; pasos.push({ t, p: [...vu.p] }); if (pasos.length > 1 && pasos[0].t < t - 5) pasos.shift();
  return { pos: vu.cam, target: V.mas(vu.p, dirDe(vu.r, vu.c), 26), fov: 52 + (vu.v - 34) * 0.16 };
}
const dragon = () => ({ pos: vu.p, quat: quat(vu.r, vu.c, vu.a), fase });
function va(ahora) {
  requestAnimationFrame(va); if (!toca(ahora)) return; const real = Math.min(0.25, (ahora - (antes || ahora)) / 1000), dt = Math.min(0.05, real) || 1 / 60; antes = ahora; if (real) { fps = fps * 0.95 + 0.05 / real; if (real > 0.034) tirones++; } t += dt;
  const cam = vuela(dt); drag = dragon(); if (m.cuadro(t, dt, { near: 0.5, far: 120000, ...cam, corte })) corte = false; document.body.classList.toggle('solo', ahora - quieto > 3000);
  if (Math.floor(ahora / 500) !== Math.floor((ahora - real * 1000) / 500)) { $('#d').textContent = `${fps.toFixed(0)} fps · ${m.datos()} · ${tirones} tirones${yo ? '\nRatón o flechas para girar. Espacio o clic, más rápido.' : ''}`; }
}
async function arranca() {
  z = ZONAS.find((x) => x.id === q.get('zona')) || ZONAS[0];
  m = await crea({ canvas, zona: z.zona, avisa, escala: +(q.get('escala') || 0), ajustes: q.has('ligero') ? { sombra: 2048, cielo: 1024, lejos: 1024, rebotes: 1, mundo: { n: +(q.get('n') || 2048), luz: 1024, sombra: 1024 } } : { mundo: q.has('n') ? { n: +q.get('n') } : {} } });
  const mide = () => m.tam(innerWidth, innerHeight, Math.min(devicePixelRatio, 2)); mide(); addEventListener('resize', mide);
  for (const z of ZONAS) { const b = document.createElement('button'); b.textContent = z.nombre; b.dataset.z = z.id; b.style.marginRight = '8px'; b.addEventListener('click', () => { b.blur(); cambia(z); }); $('#z').append(b); }
  pasa(z); espera = false; di('');
  // Toma de la sierra para «Convocados»: 2 s, el dragón cruza el valle hacia la izquierda y se aleja río arriba. i: fotograma, a 30 por segundo
  const toma = (i) => { const t = i / 30; drag = { pos: [-1437 + 26 * t, 172 + 2.2 * t, 1392 - 23.7 * t], quat: quat(0.92 - 0.09 * t, 0.07, -0.3 + 0.08 * t), fase: (0.12 + t / DUR * 0.72) % 1 }; return { pos: [-1500 + 19.7 * t, 170 + 1.5 * t, 1400 - 7.1 * t], target: [-560 + 19.7 * t, 136 + 1.5 * t, 1060 - 7.1 * t], fov: 39 }; };
  const filma = async (i, corte) => { m.cuadro(4 + i / 30, 1 / 30, { near: 0.5, far: 120000, ...toma(i), corte }); await m.espera(); };
  const adelanta = (s) => { let c; for (; t < s; t += 1 / 60) { c = vuela(1 / 60); corte = false; } return { pos: [...c.pos], target: [...c.target], fov: c.fov }; };      // el vuelo solo, hasta ese segundo
  window.volar = { adelanta, toma, filma, m, vu, vuela: Object.assign(vuela, { yo: (x) => { yo = x; }, tecla: (k) => { teclas.clear(); if (k) teclas.add(k); } }), mundos, ZONAS, dragon, pasa, foto: async (cam, n = 10, tt = 5, d = null) => { drag = d; for (let i = 0; i < n; i++) { m.cuadro(tt + i / 60, 1 / 60, { fov: 52, near: 0.5, far: 120000, ...cam, corte: i === 0 }); await m.espera(); } } };
  if (q.has('quieto')) return; requestAnimationFrame(va); for (const o of ZONAS) if (o !== z) await m.prepara(o.zona);      // la siguiente, de fondo
}
$('#solo').addEventListener('click', () => { yo = !yo; $('#solo').blur(); $('#solo').textContent = yo ? 'Que vuele solo' : 'Volar yo'; });
$('#f').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
addEventListener('pointermove', (e) => { quieto = performance.now(); const c = (x) => Math.sign(x) * Math.max(0, Math.abs(x) - 0.06) * 1.1; raton[0] = c((e.clientX / innerWidth) * 2 - 1); raton[1] = c(1 - (e.clientY / innerHeight) * 2); });
canvas.addEventListener('pointerdown', () => teclas.add('raton')); addEventListener('pointerup', () => teclas.delete('raton'));
addEventListener('keydown', (e) => { teclas.add(e.key); if (/^Arrow| /.test(e.key)) e.preventDefault(); const n = +e.key; if (n >= 1 && ZONAS[n - 1] && m) cambia(ZONAS[n - 1]); }); addEventListener('keyup', (e) => teclas.delete(e.key));
arranca().catch(falla);
