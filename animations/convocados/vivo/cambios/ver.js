// Las tres primeras transiciones, seguidas y con las escenas vivas a los dos lados, para juzgarlas en movimiento.
//   ?datos  fotogramas por segundo, y en la consola CAMBIO.ve(1, -0.4) para en ese segundo;  ?escala=0.8  resolución interna de las escenas del motor común;  ?ancho=1280  para gráficas flojas
import { crea } from '../../../../motor/webgpu/index.js';
import { compas } from '../../../../motor/webgpu/compas.js';
import { contextoComun, trackGain } from '../../../../app/volume.js';
import { pozaDeAlex } from '../../../dragon/zonas/japon/index.js';
import { cubos } from '../../../dragon/zonas/cubos/index.js';
import { mati } from '../../mati/zona.js';
import { CALIENTA } from '../../mati/acto.js';
import { golpe } from '../../alvaro/tiempos.js';
import { aparte } from '../otros.js';
import { CAMBIOS, mezclador } from './mezcla.js';
import { suena } from './suena.js';
import { topa } from './util.js';

const q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), W = +(q.get('ancho') || 1920), H = Math.round(W * 9 / 16), DATOS = '/media/convocados/cubos/', NEGRO = 0.4;
// Cada paso: de qué escena a cuál, en qué segundo de cada una cae el corte, y cuánto se ve de cada una antes y después. motor: 0 y 1, los dos motores comunes; 2, Álvaro en su hilo
const poza = pozaDeAlex(), pum = cubos(DATOS, { tramo: [12, 18] }), estanque = cubos(DATOS, { tramo: [0, 1.5] }), azotea = mati();
const PASOS = [
  { cambio: 'gota', A: { motor: 0, zona: poza, corte: 4.95 }, B: { motor: 1, zona: estanque, corte: 0, tope: 1.48 }, antes: 1.8, despues: 0.7 },
  { cambio: 'bokeh', A: { motor: 0, zona: pum, corte: 5.98, tope: 5.98 }, B: { motor: 2, corte: 0 }, antes: 2.6, despues: 1.4 },
  { cambio: 'bombo', A: { motor: 2, corte: golpe(11), tope: 8.58 }, B: { motor: 1, zona: azotea, corte: 0 }, antes: 2.5, despues: 1.0 },
].map((P) => { const C = CAMBIOS[P.cambio]; return { ...P, C, de: -C.antes - P.antes, a: C.tras + P.despues }; });

const caja = $('#caja'), lienzo = () => caja.appendChild(document.createElement('canvas')), avance = (k) => { $('#aviso b').style.transform = `scaleX(${k})`; };
const M = [null, null, null]; let mezcla = null, cual = -1, seguidas = false, t = 0, corre = false, lenta = false, antes = 0, para = null, ac = null, salida = null, nuevo = [true, true];

const falla = (e) => { console.error(e); corre = false; $('#aviso').hidden = false; $('#aviso').style.display = ''; $('#aviso').innerHTML = '<p></p>'; $('#aviso p').textContent = e.sinGrafica ? e.message : `No arranca: ${e.message}`; };
async function monta() {
  const l = [lienzo(), lienzo(), lienzo()], vista = lienzo(); l.slice(0, 2).forEach((c) => { c.width = W; c.height = H; });
  mezcla = mezclador(vista); mezcla.tam(W, H); mezcla.calienta(); let hechas = 0; const una = () => avance(++hechas / 9), avisa = (s) => { if (/^Se ha perdido/.test(s)) falla(new Error(s)); };
  const motor = async (i, zonas) => {
    const m = await crea({ canvas: l[i], zona: zonas[0].z, escala: +(q.get('escala') || 0.66), ajustes: q.has('ligera') ? { sombra: 1024, sombraCriatura: 512, textura: 512, bruma: [64, 36] } : {}, avisa }); M[i] = m; m.tam(W, H, 1); una();
    for (const { z, s } of zonas) { await m.prepara(z); m.entra(z); for (const x of s) { m.cuadro(x, 1 / 60, { ...(z.cam?.(x) ?? m.cam(x)), corte: true }); await m.espera(); } una(); }
    m.entra(zonas[0].z);
  };
  const enHilo = async () => { M[2] = await aparte('alvaro')(l[2], { ancho: W, alto: H, dpr: 1 }); una(); };
  await motor(0, [{ z: poza, s: [0.5, 2.4, 4] }, { z: pum, s: [2, 4.6, 5.9] }]); await Promise.all([motor(1, [{ z: estanque, s: [0.32, 0.9, 1.4] }, { z: azotea, s: CALIENTA.filter((s) => s < 3) }]), enHilo()]);
  avance(1);
}

// pinta una de las dos escenas en el segundo t desde el corte; devuelve su lienzo, o null si no ha dado tiempo a pintar otro
function escena(P, lado, dt) {
  const E = P[lado], C = P.C, i = lado === 'A' ? 0 : 1, m = M[E.motor], s = topa(E.corte + (C[`reloj${lado}`]?.(t) ?? t), 0, E.tope ?? 1e3), c = caja.children[E.motor];
  if (E.motor === 2) { m.pinta(s, dt); return c; }
  if (m.zona !== E.zona) { m.entra(E.zona); nuevo[i] = true; }
  const b = E.zona.cam?.(s) ?? m.cam(s), k = C[`camara${lado}`]?.(t, b) ?? b;
  if (!m.cuadro(s, dt, { ...k, corte: nuevo[i] || b.corte })) return null; nuevo[i] = false; return c;
}

function empieza(i) {
  para?.(); cual = i; const P = PASOS[i]; t = P.de; nuevo = [true, true]; antes = 0; corre = true; $('#aviso').style.display = 'none';
  document.querySelectorAll('[data-va]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.va === (seguidas ? 'todas' : String(i)))));
  para = ac && !lenta ? suena(ac, salida, P.cambio, ac.currentTime + 0.06 - P.de, { desde: P.de, hasta: P.a }) : null; if (M[2] && (P.A.motor === 2 || P.B.motor === 2)) { const E = P.A.motor === 2 ? 'A' : 'B'; M[2].pinta(topa(P[E].corte + (E === 'A' ? P.de : 0), 0, 8.9), 1 / 60); }
}

function pinta(P, dt) {
  const conA = t < P.C.tras && (P.cambio !== 'gota' || t < 0.15), conB = t >= -P.C.antes, A = conA ? escena(P, 'A', dt) : null, B = conB ? escena(P, 'B', dt) : null;
  mezcla.cuadro(t < -P.C.antes ? 'a' : t < P.C.tras ? P.cambio : 'b', t, { A, B });
}

const toca = compas(), datos = q.has('datos') ? document.body.appendChild(Object.assign(document.createElement('pre'), { id: 'datos' })) : null; let n = 0, cuando = 0, peor = 0;
function va(ahora) {
  requestAnimationFrame(va); if (!toca(ahora)) return; const real = antes ? Math.min(0.1, (ahora - antes) / 1000) : 1 / 60; antes = ahora; if (!corre) return;
  const dt = lenta ? real * 0.3 : real; t += dt; const P = PASOS[cual];
  if (t >= P.a) { if (seguidas && cual < PASOS.length - 1) return empieza(cual + 1); corre = false; if (seguidas) seguidas = false; asoma(); return; }
  try { pinta(P, dt); } catch (e) { return falla(e); }
  caja.style.opacity = topa(Math.min((t - P.de) / NEGRO, (P.a - t) / NEGRO));
  if (datos) { n++; peor = Math.max(peor, real); if (ahora - cuando > 500) { datos.textContent = `${(n * 1000 / (ahora - cuando)).toFixed(0)} fps, el peor ${(peor * 1000).toFixed(0)} ms\n${t.toFixed(1)} s desde el corte\n${M[0]?.datos() || ''}\n${M[1]?.datos() || ''}`; n = 0; peor = 0; cuando = ahora; } }
}

let dormir = 0; const asoma = () => { document.body.classList.remove('quieto'); clearTimeout(dormir); dormir = setTimeout(() => corre && document.body.classList.add('quieto'), 1600); }; addEventListener('pointermove', asoma); addEventListener('keydown', asoma);
$('#mandos').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; if (!ac) { ac = contextoComun(); if (ac) { salida = trackGain(ac.createGain(), 0.9); salida.connect(ac.destination); } }
  if (b.id === 'lenta') { lenta = !lenta; b.setAttribute('aria-pressed', String(lenta)); if (cual >= 0) empieza(cual); return; } seguidas = b.dataset.va === 'todas'; empieza(seguidas ? 0 : +b.dataset.va);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { para?.(); para = null; corre = false; asoma(); } });
if (datos) window.CAMBIO = { async ve(i, s, veces = 4) { corre = false; cual = i; t = s; nuevo = [true, true]; caja.style.opacity = 1; $('#aviso').style.display = 'none'; for (let j = 0; j < veces; j++) { pinta(PASOS[i], 1 / 60); await Promise.all(M.slice(0, 2).map((m) => m.espera())); } } };

monta().then(() => { $('#mandos').hidden = false; $('#aviso').innerHTML = '<p>Dale a «Las tres seguidas»</p>'; requestAnimationFrame(va); }, falla);
