// El paisaje del prado suelto: /animations/brinco/prado/prueba/   baja solo por la senda · ?d=300 se queda en ese metro · ?escala=0.5 resolución interna fija · ?quieto no arranca (para fotos, window.prueba)
import { crea } from '../../../../motor/webgpu/index.js';
import { compas } from '../../../../motor/webgpu/compas.js';
import { QUIETA } from '../../formas.js';
import { creaBrinco } from '../../brinco/index.js';
import { creaPaisaje } from '../paisaje.js';
import { creaCosas, creaHilos } from '../../cosas/index.js';
import { creaMadejas } from '../../cosas/ovillos.js';
import { siembra } from '../../cosas/prado.js';
import { alto, camino, perfil, LARGO, BARRANCO } from './forma.js';

const q = new URLSearchParams(location.search), di = (s) => { document.querySelector('#d').textContent = s; }, lienzo = document.createElement('canvas'); document.body.prepend(lienzo);
const ve = { tramo: 'prado', s: 0, pos: [0, 0, 0], posAnt: [0, 0, 0], arriba: [0, 1, 0], adelante: [0, 0, 1], giro: 0, giroAnt: 0, vel: [0, 0, 18], rapidez: 9, zancada: 0, fase: 0, ladea: 0, estado: 'corre', sEstado: 1, muelle: 0, salto: 0, voltereta: 0, suelo: true, madejas: [1, 1, 1, 1, 1, 1], total: 6, de: 30, d: 0 };
const pon = (d) => { const c = camino(d), g = Math.atan2(camino(d + 0.5) - camino(d - 0.5), 1); ve.posAnt = ve.pos; ve.giroAnt = ve.giro; const [b0, b1] = BARRANCO, u = (d - b0 + 5) / (b1 - b0 + 10), vuela = u > 0 && u < 1; ve.pos = [c, vuela ? perfil(d) + 14 * u * (1 - u) : alto(c, d), d]; ve.suelo = !vuela; ve.estado = vuela ? 'salta' : 'corre'; ve.giro = g; ve.d = ve.zancada = d; ve.fase = d / 3.1; };
const mira = () => { const [x, y, z] = ve.pos, g = ve.giro, s = Math.sin(g), c = Math.cos(g); return { pos: [x - s * 7.8, y + 3.3, z - c * 7.8], target: [x + s * 5, y + 1.2, z + c * 5], fov: 60, near: 0.2, far: 6000 }; };
const paisaje = creaPaisaje({ alto, camino, LARGO, BARRANCO }), juego = { ve };
// unas cuantas cosas en el borde, para ver el conjunto; las del juego las pone prado/zona.js
const junto = (z, l) => { const x = camino(z) + l; return [x, alto(x, z), z]; }, muros = [], sitios = []; for (let z = 30; z < 58; z += 2) muros.push({ pos: junto(z, -9.4), tam: [0.9, 1.1, 2.3] }); for (let z = 100; z < LARGO - 60; z += 90) for (let i = 0; i < 8; i++) muros.push({ pos: junto(z + i * 2, z % 180 ? 9.6 : -9.6), tam: [0.9, 1.1, 2.3] });
for (let z = 26; z < LARGO - 40; z += 34) for (let i = 0; i < 5; i++) { const p = junto(z + i * 4, 3 * Math.sin(z)); sitios.push({ pos: [p[0], p[1] + 1.1, p[2]], color: (z / 34 | 0) % 6 }); }
const partes = { muros, casetas: [[52, 17, 0.2], [210, 16, 0.2], [420, -17, 0]].map(([z, l, giro]) => ({ pos: junto(z, l), giro, tam: [5, 3, 4.2] })), almiares: [[34, 11.5], [72, -11.5], [160, 11.5], [300, -11.5], [480, 11.5]].map(([z, l]) => ({ pos: junto(z, l), radio: 1.5, alto: 3 })) };
const libre = (x, z) => Math.abs(x - camino(z)) > 8.6 && Math.max(Math.abs(alto(x + 2, z) - alto(x - 2, z)), Math.abs(alto(x, z + 2) - alto(x, z - 2))) < 3.6;      // en la pared no crece nada
const zona = { id: 'prado', base: '', carga: async () => ({ plano: QUIETA, ...paisaje.datos }), async monta(k) { const p = await paisaje.monta(k, juego); window.cuentas = p[0].cuentas(); const { cosas, cuerdas } = siembra({ alto, camino, libre, LARGO, partes, hueco: BARRANCO }), [bicho, co, cu, ma] = await Promise.all([creaBrinco(k, juego, {}), creaCosas(k, { fijas: cosas }), creaHilos(k, { tope: Math.max(1, cuerdas.length), nudos: 8, trozos: 14, lados: 5 }), creaMadejas(k, juego, { sitios })]); cu.pon(cuerdas); const { sombra: _, ...vallas } = cu; return [bicho, ma, co, vallas, ...p]; } };
let t = 0, ant = 0, n0 = 0, cuando = 0, d = +(q.get('d') || 6), corte = true; pon(d); pon(d);
try {
  const T = performance.now(), m = await crea({ canvas: lienzo, zona, avisa: di, escala: +(q.get('escala') || 0) }), toca = compas(), mide = () => m.tam(innerWidth, innerHeight, Math.min(devicePixelRatio, 2)); mide(); addEventListener('resize', mide);
  window.prueba = { m, ve, pon, mira, alto, camino, async foto(c, metro, n = 6) { corte = true; for (let i = 0; i < n; i++) { t += 1 / 60; if (metro !== undefined) pon(metro + i * 0.05); m.cuadro(t, 1 / 60, { near: 0.2, far: 6000, ...(c || mira()), corte }); corte = false; await m.espera(); } return lienzo.toDataURL('image/jpeg', 0.92); } };
  di(`lista en ${((performance.now() - T) / 1000).toFixed(1)} s`); document.body.classList.add('juega');
  if (!q.has('quieto')) requestAnimationFrame(function va(ahora) {
    requestAnimationFrame(va); if (!toca(ahora)) return; const dt = Math.min(0.05, (ahora - (ant || ahora)) / 1000); ant = ahora; t += dt; ve.s = t; if (!q.has('d')) { d += dt * 18; if (d > LARGO - 12) { d = 6; corte = true; } } pon(d);
    if (m.cuadro(t, dt || 1 / 60, { ...mira(), corte })) corte = false;
    if (ahora - cuando > 1000) { const fps = ((m.pintados - n0) * 1000) / (ahora - cuando); n0 = m.pintados; cuando = ahora; const g = m.detalle().gpu; di(`${fps.toFixed(0)} fps · metro ${d.toFixed(0)} · ${m.datos()}${g ? '\n' + Object.entries(g).map(([a, b]) => `${a} ${b.toFixed(1)}`).join(' · ') : ''}`); }
  });
} catch (e) { console.error(e); di(`No arranca: ${e.message}`); }
