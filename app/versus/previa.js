// Tener montada de antemano la siguiente animación, para que al pulsar arranque al momento. No hay que tocar nada: se hace con la portada quieta y no se nota.
// Sirve para las animaciones que declaran `prepara(ctx, { espera, cuantas })` en su index.js y devuelven { lista, play(ctx), tira() } (hoy, selecciones/previa.js).
// Como la película depende de quién juega y con quién, el sorteo del siguiente reparto se hace ya: `toma(id)` devuelve esos equipos y lo montado.
// Solo hay una cosa montada a la vez. Se tira si cambia la lista, si se lanza otra animación o si la pestaña lleva un rato tapada.
import { ls, webglOK } from '../util.js';
import { urlOf, loadAudio } from '../media.js';
import { registry, saveData } from './runtime.js';
import { vs } from './state.js';
import * as kit from './kit.js';
import { dom } from './dom.js';

const CALMA = 400, ASIENTA = 2000, CLAVE = 'brelio-previa';      // ms sin que nadie toque nada para trabajar · ms sin cambios en la lista para empezar
let H = null, hecha = null, firme = '', desde = 0, toque = 0, tapada = 0, fallos = 0;

const duerme = (ms) => new Promise((r) => setTimeout(r, ms)), ahora = () => performance.now();
const ocupada = () => vs.open || document.hidden || document.documentElement.classList.contains('con-chuleta');
const quieta = () => !ocupada() && ahora() - toque > CALMA;
const hueco = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 500 }) : setTimeout(r, 30)));
// `obra`: lo que viene bloquea un rato, así que además se busca un hueco libre
async function espera(obra) { for (;;) { while (!quieta()) await duerme(120); if (!obra) return; await hueco(); if (quieta()) return; } }

// Escenas secretas por adelantado: en el móvil no hay teclado con el que pedirlas. Lo que pesa es la memoria de la tarjeta: unos 0,7 GB la película y entre 0,5 y 0,9 cada escena: una como mucho
const memoria = () => navigator.deviceMemory || 8;      // en GB; solo la dice Chrome
const cuantas = () => (kit.quality().mob || memoria() < 8 ? 0 : 1);
const puede = () => webglOK() && !saveData() && !matchMedia('(prefers-reduced-motion: reduce)').matches && (kit.quality().mob ? memoria() > 4 : memoria() >= 4) && fallos < 2;

// La que va a salir; si esa no se puede adelantar, la última que se vio de las que sí (la chuleta la lanza sin pasar por el selector)
function cual() { const id = H.anim(); return registry[id]?.prepara ? id : registry[ls.get(CLAVE, '')]?.prepara ? ls.get(CLAVE, '') : null; }
const firmaDe = (id) => { const f = id && H.firma(); return f ? JSON.stringify([id, f, ls.get(registry[id].modos?.clave || '-', ''), kit.quality().mob]) : ''; };
function tira() { const h = hecha; hecha = null; h?.mano.tira(); }

function revisa() {
  if (vs.open) { desde = ahora(); if (hecha && (vs.anim !== hecha.id || kit.quality().mob)) tira(); return; }
  tapada = document.hidden ? tapada || ahora() : 0; if (tapada) { if (hecha && (kit.quality().mob || ahora() - tapada > 6e4)) tira(); return; }
  const id = cual(), f = firmaDe(id); if (f !== firme) { firme = f; desde = ahora(); }
  if (hecha && hecha.firma !== f) tira(); if (hecha || !f || ahora() - desde < ASIENTA || !quieta() || !puede()) return;
  const A = registry[id], teams = H.reparte(); A.rename?.(teams); const mia = hecha = { id, firma: f, teams, mano: null };
  const ctx = { id, A, key: A.key || id, variant: A.variant || '', teams, win: false, matchWin: false, opts: {}, kit: { ...kit, dom }, url: urlOf, audio: async (k, o) => { const a = await loadAudio(k, o); if (a) vs.sounds.add(a); return a; } };
  mia.mano = { tira() { mia.fuera = true; } }; Promise.resolve(A.prepara(ctx, { espera, cuantas: cuantas() })).then((m) => { if (mia.fuera) return m.tira(); mia.mano = m; m.alFallar = () => { fallos++; if (hecha === mia) tira(); }; }, (e) => { fallos++; console.warn('[previa]', e); if (hecha === mia) hecha = null; });
}

/** Lo montado para la animación `id`, si sigue valiendo: { teams, mano }. Quien lo pide se lo queda y lo pasa a play() como opts.previa */
export function toma(id) {
  if (registry[id]?.prepara) ls.set(CLAVE, id); const h = hecha; if (!h || h.id !== id || !h.mano.play || h.firma !== firmaDe(id)) return null; hecha = null; return h;
}

/** H: { anim() → la que toca, reparte() → equipos, firma() → de qué depende el reparto (null: aún no hay) } */
export function initPrevia(h) {
  H = h; for (const e of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchmove', 'input', 'scroll']) addEventListener(e, () => { toque = ahora(); }, { passive: true, capture: true });
  document.addEventListener('visibilitychange', revisa); setInterval(revisa, 500); if (import.meta.env.DEV) window.__previa = () => hecha;
}
