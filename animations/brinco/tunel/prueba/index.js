// El túnel suelto, para jugarlo y medirlo: /animations/brinco/tunel/prueba/  (A y D, ESPACIO para saltar, R para volver a empezar)
//   ?d=210 empieza en ese metro y se queda quieto · lana=0..30 madejas · escala=0.5 resolución interna fija · solo=1 juega solo
import { crea } from '../../../../motor/webgpu/index.js';
import { compas } from '../../../../motor/webgpu/compas.js';
import { zona } from '../zona.js';
import { llevaEstilos } from '../forma.js';
import { miraTunel } from '../mira.js';
import { partida } from './partida.js';
import { muneco } from './muneco.js';

const q = new URLSearchParams(location.search), di = (s) => { document.querySelector('#d').textContent = s; }, lienzo = document.createElement('canvas'); document.body.prepend(lienzo);
const lana = +(q.get('lana') ?? 30), j = partida({ madejas: Array.from({ length: 6 }, (_, i) => Math.floor(lana / 6) + (i < lana % 6 ? 1 : 0)) }), pulsa = new Set(), teclas = { izq: ['KeyA', 'ArrowLeft'], der: ['KeyD', 'ArrowRight'], salto: ['Space'] };
j.brinco = (k) => muneco(k, j); j.pon(+(q.get('d') || 0));
const mando = () => (q.has('solo') ? { izq: Math.sin(j.ve.d * 0.07) > 0.35 ? 1 : 0, der: Math.sin(j.ve.d * 0.07) < -0.35 ? 1 : 0, salto: j.ve.d % 90 > 78 && j.ve.d % 90 < 86 } : Object.fromEntries(Object.entries(teclas).map(([c, l]) => [c, l.some((x) => pulsa.has(x)) ? 1 : 0])));
addEventListener('keydown', (e) => { if (e.code === 'KeyR') { j.pon(0); corte = true; } pulsa.add(e.code); if (/Space|Arrow/.test(e.code)) e.preventDefault(); }); addEventListener('keyup', (e) => pulsa.delete(e.code)); addEventListener('blur', () => pulsa.clear());
const dedo = (e) => { pulsa.clear(); for (const t of e.touches) { const x = t.clientX / innerWidth; pulsa.add(x < 0.3 ? 'KeyA' : x > 0.7 ? 'KeyD' : 'Space'); } }; for (const x of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) addEventListener(x, dedo);

let corte = true, t = 0, ant = 0, n0 = 0, cuando = 0, fps = 0;
try {
  const m = await crea({ canvas: lienzo, zona: zona(j), avisa: di, escala: +(q.get('escala') || 0), ajustes: { cielo: +(q.get('cielo') || 4096) } }), pone = llevaEstilos(m), toca = compas();
  const mide = () => m.tam(innerWidth, innerHeight, Math.min(devicePixelRatio, 2)); mide(); addEventListener('resize', mide);
  const pinta = (dt) => { pone(j.ve.d); const hecho = m.cuadro(t, dt, { ...miraTunel(j.ve, innerWidth / innerHeight), corte }); if (hecho) corte = false; return hecho; };
  // para sacar fotogramas sueltos: avanza n pasos de 1/60 desde el metro d y los pinta todos
  window.prueba = { m, j, async ve(d, n = 12, mas = {}) { j.pon(Math.max(0, d - n * 20 / 60)); corte = true; for (let i = 0; i < n; i++) { t += 1 / 60; j.sigue(1 / 60, { izq: 0, der: 0, salto: 0, ...mas }); while (!pinta(1 / 60)) await m.espera(); await m.espera(); } }, async sigue(n, x = {}) { for (let i = 0; i < n; i++) { t += 1 / 60; j.sigue(1 / 60, { izq: 0, der: 0, salto: 0, ...x }); while (!pinta(1 / 60)) await m.espera(); await m.espera(); } } };
  di(''); document.body.classList.add('juega');
  const quieto = q.has('d'); if (!q.has('mano')) requestAnimationFrame(function va(ahora) {
    requestAnimationFrame(va); if (!toca(ahora)) return; const dt = Math.min(0.05, (ahora - (ant || ahora)) / 1000); ant = ahora; t += dt; if (!quieto && j.sigue(dt, mando())) { j.pon(0); corte = true; } pinta(dt || 1 / 60);
    if (ahora - cuando > 1000) { fps = ((m.pintados - n0) * 1000) / (ahora - cuando); n0 = m.pintados; cuando = ahora; const g = m.detalle().gpu; di(`${fps.toFixed(0)} fps · metro ${j.ve.d.toFixed(0)} · ${m.datos()}${g ? '\n' + Object.entries(g).map(([a, b]) => `${a} ${b.toFixed(1)}`).join(' · ') : ''}`); }
  });
} catch (e) { console.error(e); di(`No arranca: ${e.message}`); }
