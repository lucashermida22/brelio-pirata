// Descarga de fondo: todo, desde la primera visita y sin pulsar nada. La lista (descargas.json, del build) dice qué necesita cada animación y aquí se
// decide el orden: la portada, la animación elegida, las demás (primero las que pesan menos), las escenas que se teclean y el resto. Cada fichero se
// pide con fetch y el service worker lo guarda. De dos en dos, con la prioridad más baja y el navegador libre; si se abre una animación, se corta y
// sigue después. Nada va solo con el ahorro de datos ni con datos móviles, y si queda poco sitio se baja solo lo que quepa.
import { state } from '../state.js';
import { saveData } from '../versus/runtime.js';
import { vs } from '../versus/state.js';
import { ATAJOS } from '../atajos.js';
import { S } from '../precarga/motor.js';
import { VERSION } from './actualiza.js';

const CACHE = 'lerelio-precarga';      // la de «Precargar todo»
const HOLGURA = 100e6;

let L = null, tengo = new Set(), andando = false;
const abs = (u) => new URL(u, location.origin).href, dormir = (ms) => new Promise((s) => setTimeout(s, ms));
const reposo = () => new Promise((s) => { if (window.requestIdleCallback) requestIdleCallback(s, { timeout: 5000 }); else setTimeout(s, 300); });
// Safari no dice si va por wifi o por datos: ahí también se baja
const hayRed = () => navigator.onLine && !saveData() && navigator.connection?.type !== 'cellular';

const suma = (is) => is.reduce((a, i) => a + L.ficheros[i][1], 0), faltan = (is) => is.filter((i) => !tengo.has(abs(L.ficheros[i][0])));

function plan() {
  const G = L.grupos, peso = (a, b) => suma(G[a]) - suma(G[b]), fijos = ['portada', 'motor', 'chuleta', 'resto'];
  const anims = Object.keys(G).filter((g) => !g.includes('/') && !fijos.includes(g)).sort(peso), escenas = Object.keys(G).filter((g) => g.includes('/')).sort(peso);
  const pref = anims.includes(state.animPref) ? [state.animPref] : [];
  return faltan([...new Set(['portada', 'motor', ...pref, ...anims, ...escenas, 'chuleta', 'resto'].flatMap((g) => G[g]))]);
}

// con una animación, la chuleta o el panel de la precarga abiertos, o con «Precargar todo» en marcha, esto se aparta
const ocupado = () => vs.open || S.fase === 'baja' || !!document.querySelector('dialog.chuleta');
const mira = async (c) => { tengo = new Set((await c.keys()).map((x) => x.url)); };

async function baja(url, prioridad = 'low') {
  const corta = new AbortController(), ojo = prioridad === 'low' ? setInterval(() => { if (ocupado()) corta.abort(); }, 120) : 0;
  try { const r = await fetch(url, { priority: prioridad, signal: corta.signal }); if (!r.ok) return 'mal'; await r.arrayBuffer(); tengo.add(abs(url)); return 'bien'; }
  catch (e) { return corta.signal.aborted ? 'cortado' : 'mal'; } finally { clearInterval(ojo); }
}

async function loQueCabe(is) {
  let libre = Infinity; try { const { quota, usage } = await navigator.storage.estimate(); libre = quota - usage - HOLGURA; } catch (e) { /* no lo dice */ }
  return is.filter((i) => (libre -= L.ficheros[i][1]) > 0);
}

/** Baja lo que toque ahora */
export async function sigue() {
  if (!L || andando || !hayRed() || !navigator.serviceWorker?.controller) return;
  andando = true;
  try {
    const c = await caches.open(CACHE); await mira(c); const cola = await loQueCabe(plan());
    let mal = 0;
    const uno = async () => {
      while (cola.length && mal < 4) {
        if (ocupado()) { while (ocupado()) await dormir(1500); await mira(c); }      // mientras tanto puede haberse guardado algo
        await reposo(); if (!hayRed()) return;
        const i = cola.shift(); if (i === undefined) return; if (tengo.has(abs(L.ficheros[i][0]))) continue;
        const q = await baja(L.ficheros[i][0]);
        if (q === 'cortado') cola.unshift(i); else if (q === 'mal') mal++; else mal = 0;
      }
    };
    await Promise.all([uno(), uno()]);
  } finally { andando = false; }
}

// Con las primeras letras de una palabra se empieza a bajar su escena: dos si no hay duda de cuál es, y si la hay, tres
const pedidas = new Set();
function adelanta(anim, buf) {
  const van = new Map();
  for (const a of ATAJOS) {
    const g = `${anim}/${a.escena || a.palabra}`; if (a.anim !== anim || a.jugador || !L.grupos[g]) continue;
    let n = a.palabra.length; while (n > 1 && !buf.endsWith(a.palabra.slice(0, n))) n--;
    if (n > 1) van.set(g, Math.max(n, van.get(g) || 0));
  }
  const seguras = [...van].filter(([, n]) => n > 2), g = (seguras.length ? seguras : van.size === 1 ? [...van] : []).map(([k]) => k);
  for (const x of g) if (!pedidas.has(x)) {
    pedidas.add(x); const cola = faltan(L.grupos[x]).map((i) => L.ficheros[i][0]);
    const uno = async () => { while (cola.length) await baja(cola.shift(), 'high'); };
    for (let k = 0; k < 6; k++) uno();
  }
}

// Ficheros de versiones anteriores: fuera, si no hay otra pestaña que aún los use
async function limpia(c) {
  try {
    const abiertas = (await navigator.locks.query()).held.filter((l) => l.name === 'lerelio-abierta').length; if (abiertas > 1) return;
    const vale = new Set(L.ficheros.map(([u]) => abs(u)));
    for (const r of await c.keys()) { const u = new URL(r.url); if (u.pathname !== '/precarga.json' && !vale.has(r.url)) await c.delete(r); }
  } catch (e) { /* sin locks: se quedan */ }
}

export async function arranca() {
  const r = await fetch('/descargas.json'), d = r.ok ? await r.json() : null; if (!d || d.v !== VERSION) return;      // la lista es de otra versión
  L = d; const c = await caches.open(CACHE); await limpia(c);
  await mira(c);
  if (!saveData()) vs.onLetra = adelanta;
  addEventListener('online', () => sigue());
  navigator.connection?.addEventListener?.('change', () => sigue());
  await dormir(4000); sigue();      // primero, lo que precarga la portada
}
