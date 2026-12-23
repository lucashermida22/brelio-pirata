// Las transiciones que ya van, seguidas y con las escenas vivas a los dos lados, para juzgarlas en movimiento.
//   ?datos  fotogramas por segundo, y en la consola CAMBIO.ve(1, -0.4) para en ese segundo;  ?escala=0.8  resolución interna de las escenas del motor común;  ?ancho=1280  para gráficas flojas;  ?pasos=voltereta,grano,suelo,latigo  las que aún son borrador; sin decir nada, las tres que ya están
import { crea } from '../../../../motor/webgpu/index.js';
import { compas } from '../../../../motor/webgpu/compas.js';
import { contextoComun, trackGain } from '../../../../app/volume.js';
import { cascada } from '../../../dragon/motor/cascada.js';
import { japon, pozaDeAlex } from '../../../dragon/zonas/japon/index.js';
import { cubos } from '../../../dragon/zonas/cubos/index.js';
import { mati } from '../../mati/zona.js';
import { CALIENTA } from '../../mati/acto.js';
import { golpe } from '../../alvaro/tiempos.js';
import { desierto } from '../desierto.js';
import { aparte } from '../otros.js';
import { CAMBIOS, mezclador } from './mezcla.js';
import { prepara, suena } from './suena.js';
import { topa } from './util.js';

const q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), W = +(q.get('ancho') || 1920), H = Math.round(W * 9 / 16), DATOS = '/media/convocados/cubos/', NEGRO = 0.4;
// Cada paso: de qué escena a cuál, en qué segundo de cada una cae el corte, y cuánto se ve de cada una antes y después. motor: 0 y 1, los dos motores comunes; 2, Álvaro en su hilo
const ZONAS = {      // en qué motor va cada una y qué segundos se pintan a escondidas antes de estrenarla
  salto: { motor: 0, z: cascada(), s: [10, 11.5, 12] }, dunas: { motor: 1, z: desierto(), s: [10, 10.5, 11.4] }, pueblo: { motor: 0, z: japon(), s: [1, 2] }, poza: { motor: 0, z: pozaDeAlex(), s: [0.5, 2.4, 4] },
  estanque: { motor: 1, z: cubos(DATOS, { tramo: [0, 1.5] }), s: [0.32, 0.9, 1.4] }, torre: { motor: 0, z: cubos(DATOS, { tramo: [3.8, 5] }), s: [0.2, 1.1] }, nether: { motor: 1, z: cubos(DATOS, { tramo: [9, 12] }), s: [0.1, 1.5, 2.9] }, casa: { motor: 0, z: cubos(DATOS, { tramo: [12, 18] }), s: [0.1, 2, 4.6, 5.9] },
  azotea: { motor: 1, z: mati(), s: CALIENTA.filter((s) => s < 3) }, alvaro: { motor: 2 },
};
const PASOS = [
  { cambio: 'voltereta', nombre: 'Cascada a desierto', A: { zona: 'salto', corte: 12 }, B: { zona: 'dunas', corte: 10 }, antes: 1.3, despues: 0.6 },
  { cambio: 'grano', nombre: 'Desierto a Alex', A: { zona: 'dunas', corte: 11.6 }, B: { zona: 'pueblo', corte: 1 }, antes: 0.8, despues: 1.2 },
  { cambio: 'gota', nombre: 'Alex a Minecraft', A: { zona: 'poza', corte: 4.95 }, B: { zona: 'estanque', corte: 0, tope: 1.48 }, antes: 1.8, despues: 0.7 },
  { cambio: 'suelo', nombre: 'Pol a Joan', A: { zona: 'torre', corte: 1.18, tope: 1.18 }, B: { zona: 'nether', corte: 0, tope: 2.95 }, antes: 0.9, despues: 1.0 },
  { cambio: 'latigo', nombre: 'Joan a Ana', A: { zona: 'nether', corte: 2.95, tope: 2.95 }, B: { zona: 'casa', corte: 1.25 }, antes: 1.4, despues: 0.8 },
  { cambio: 'bokeh', nombre: 'Ana a Álvaro', A: { zona: 'casa', corte: 5.98, tope: 5.98 }, B: { zona: 'alvaro', corte: 0 }, antes: 2.6, despues: 1.4 },
  { cambio: 'bombo', nombre: 'Álvaro a Mati', A: { zona: 'alvaro', corte: golpe(11), tope: 8.58 }, B: { zona: 'azotea', corte: 0 }, antes: 2.5, despues: 1.0 },
].filter((P) => (q.get('pasos') || 'gota,bokeh,bombo').split(',').includes(P.cambio)).map((P) => { const C = CAMBIOS[P.cambio]; for (const E of [P.A, P.B]) Object.assign(E, { motor: ZONAS[E.zona].motor, zona: ZONAS[E.zona].z }); return { ...P, C, de: -C.antes - P.antes, a: C.tras + P.despues }; });

const caja = $('#caja'), lienzo = () => caja.appendChild(document.createElement('canvas')), avance = (k) => { $('#aviso b').style.transform = `scaleX(${k})`; };
const M = [null, null, null]; let hecho = Promise.resolve(), turnos = 0, mezcla = null, cual = -1, seguidas = false, t = 0, corre = false, lenta = false, antes = 0, para = null, ac = null, salida = null, nuevo = [true, true];

const dice = (texto, barra) => { $('#aviso').style.display = texto ? '' : 'none'; $('#aviso p').textContent = texto || ''; $('#aviso i').hidden = !barra; };
const falla = (e) => { console.error(e); corre = false; dice(e.sinGrafica ? e.message : `No arranca: ${e.message}`); };
const dela = (P) => Object.values(ZONAS).filter(({ z, motor }) => [P.A, P.B].some((E) => (z ? E.zona === z : E.motor === motor)));
const marca = { sombra: 1024, sombraCriatura: 512, textura: 512, bruma: [64, 36] }, avisa = (s) => { if (/^Se ha perdido/.test(s)) falla(new Error(s)); };
// Deja listo un paso: prepara sus dos escenas, suelta las que no salen ni en este ni en el siguiente, y lo pasa entero a escondidas para que nada se estrene a la vista
let listo = -1;
async function alista(i) {
  if (listo === i) return; const P = PASOS[i], sig = PASOS[i + 1], mias = dela(P), queda = new Set([...mias, ...(sig ? dela(sig) : [])]); let hechas = 0; const una = () => avance(++hechas / (mias.length + 2)); caja.style.opacity = 0; dice('Preparando las escenas', true); avance(0.05); await new Promise((r) => setTimeout(r, 30));
  if (M[2] && !queda.has(ZONAS.alvaro)) { M[2].fuera(); M[2] = null; L[2].remove(); L[2] = null; }
  for (const x of mias) {
    if (x.motor === 2) { if (!M[2]) { L[2] = lienzo(); M[2] = await aparte('alvaro')(L[2], { ancho: W, alto: H, dpr: 1 }); } una(); continue; }
    if (!M[x.motor]) { const c = (L[x.motor] = lienzo()); c.width = W; c.height = H; M[x.motor] = await crea({ canvas: c, zona: x.z, escala: +(q.get('escala') || 0.66), ajustes: q.has('ligera') ? marca : {}, avisa }); M[x.motor].tam(W, H, 1); }
    const m = M[x.motor]; await m.prepara(x.z); m.entra(x.z); for (const s of x.s) { m.cuadro(s, 1 / 60, { ...(x.z.cam?.(s) ?? m.cam(s)), corte: true }); await m.espera(); } una();
  }
  for (const x of Object.values(ZONAS)) if (x.z && !queda.has(x) && M[x.motor]?.lista(x.z)) await M[x.motor].suelta(x.z).catch(() => {});      // la que está puesta no se puede soltar: caerá en el siguiente
  nuevo = [true, true]; const n = q.has('ligera') ? 3 : 14; for (let j = 0; j <= n; j++) { t = P.de + (P.a - P.de) * j / n; pinta(P, 1 / 60); await Promise.all(M.slice(0, 2).map((m) => m?.espera())); } una();
  listo = i; dice('');
}
const L = [null, null, null];
async function monta() { mezcla = mezclador($('#vista')); mezcla.tam(W, H); mezcla.calienta(); prepara(); await alista(0); caja.style.opacity = 0; }

// pinta una de las dos escenas en el segundo t desde el corte; devuelve su lienzo, o null si no ha dado tiempo a pintar otro
function escena(P, lado, dt) {
  const E = P[lado], C = P.C, i = lado === 'A' ? 0 : 1, m = M[E.motor], s = topa(E.corte + (C[`reloj${lado}`]?.(t) ?? t), 0, E.tope ?? 1e3), c = L[E.motor];
  if (E.motor === 2) { m.pinta(s, dt); return c; }
  if (m.zona !== E.zona) { m.entra(E.zona); nuevo[i] = true; }
  const b = E.zona.cam?.(s) ?? m.cam(s), k = C[`camara${lado}`]?.(t, b) ?? b;
  if (!m.cuadro(s, dt, { ...k, corte: nuevo[i] || b.corte })) return null; nuevo[i] = false; return c;
}

async function empieza(i) {
  para?.(); para = null; corre = false; const turno = ++turnos; await hecho.catch(() => {}); if (turno !== turnos) return; try { await (hecho = alista(i)); } catch (e) { return falla(e); } if (turno !== turnos) return; cual = i; const P = PASOS[i]; t = P.de; nuevo = [true, true]; antes = 0; corre = true;
  document.querySelectorAll('[data-va]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.va === (seguidas ? 'todas' : String(i)))));
  para = ac && !lenta ? suena(ac, salida, P.cambio, ac.currentTime + 0.06 - P.de, { desde: P.de, hasta: P.a }) : null; if (M[2] && (P.A.motor === 2 || P.B.motor === 2)) { const E = P.A.motor === 2 ? 'A' : 'B'; M[2].pinta(topa(P[E].corte + (E === 'A' ? P.de : 0), 0, 8.9), 1 / 60); }
}

function pinta(P, dt) {
  const conA = t < P.C.tras && t < (P.C.sueltaA ?? 1e3), conB = t >= (P.C.cogeB ?? -P.C.antes), A = conA ? escena(P, 'A', dt) : null, B = conB ? escena(P, 'B', dt) : null;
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
if (datos) window.CAMBIO = { async ve(i, s, veces = 4) { corre = false; await alista(i); cual = i; t = s; nuevo = [true, true]; caja.style.opacity = 1; for (let j = 0; j < veces; j++) { pinta(PASOS[i], 1 / 60); await Promise.all(M.slice(0, 2).map((m) => m?.espera())); } } };

$('#pasos').innerHTML = PASOS.map((P, i) => `<button type="button" data-va="${i}">${P.nombre}</button>`).join('');
monta().then(() => { $('#mandos').hidden = false; dice('Dale a «Todas seguidas»'); requestAnimationFrame(va); }, falla);
