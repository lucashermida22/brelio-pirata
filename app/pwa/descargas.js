// Descarga de fondo. La lista (descargas.json, del build) dice qué necesita cada animación; aquí se decide qué bajar y cuándo. Cada fichero se pide
// con fetch y el service worker lo guarda. De dos en dos, con la prioridad más baja y el navegador libre; si se abre una animación, se corta y sigue después.
//   primera visita             solo la animación elegida
//   a partir de la segunda     todas las animaciones, sin las escenas que se teclean ni la chuleta
//   instalada o con el botón   todo
// Nada va solo con el ahorro de datos, con datos móviles o si queda poco sitio.
import { ls } from '../util.js';
import { state } from '../state.js';
import { saveData } from '../versus/runtime.js';
import { vs } from '../versus/state.js';
import { ATAJOS } from '../atajos.js';
import { VERSION } from './actualiza.js';

export const CACHE = 'lerelio-ficheros';
const PEDIDO = 'lerelio-descarga', VISITAS = 'lerelio-visitas', MB = 1e6, HOLGURA = 100 * MB;
export const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

let L = null, tengo = new Set(), andando = false, otraVez = false, avisa = () => {};
const abs = (u) => new URL(u, location.origin).href, dormir = (ms) => new Promise((s) => setTimeout(s, ms));
const reposo = () => new Promise((s) => { if (window.requestIdleCallback) requestIdleCallback(s, { timeout: 5000 }); else setTimeout(s, 300); });
const pedido = () => ls.get(PEDIDO) === 'todo';
function red() {      // 'no' | 'dudosa' (móvil que no dice si va por wifi) | 'si'
  const t = navigator.connection?.type;
  if (saveData() || !navigator.onLine || t === 'cellular') return 'no';
  return t === 'wifi' || t === 'ethernet' || !matchMedia('(pointer: coarse)').matches ? 'si' : 'dudosa';
}

const suma = (is) => is.reduce((a, i) => a + L.ficheros[i][1], 0), faltan = (is) => is.filter((i) => !tengo.has(abs(L.ficheros[i][0])));
export function estado(parte = {}) {
  if (!L) return null; const todos = L.ficheros.map((_, i) => i), f = faltan(todos);
  return { total: suma(todos), falta: suma(f), completo: !f.length, bajando: andando, pedido: pedido(), ...parte };
}

function plan(forzado) {
  const G = L.grupos, r = red(), anims = Object.keys(G).filter((g) => !g.includes('/') && !['portada', 'motor', 'chuleta', 'resto'].includes(g)).sort((a, b) => suma(G[a]) - suma(G[b]));
  const pref = G[state.animPref] && state.animPref !== 'random' ? [state.animPref] : [], g = ['portada'];
  if (!forzado && r === 'no') return [];
  g.push('motor', ...pref);
  const sin = !forzado && !pedido() && r === 'dudosa';
  if (!sin && (+ls.get(VISITAS, 0) > 1 || instalada() || pedido() || forzado)) g.push(...anims);
  if (!sin && (instalada() || pedido() || forzado)) g.push(...Object.keys(G).filter((x) => x.includes('/')).sort((a, b) => suma(G[a]) - suma(G[b])), 'chuleta', 'resto');
  return faltan([...new Set(g.flatMap((x) => G[x]))]);
}

async function baja(url, prioridad = 'low') {
  const corta = new AbortController(), ojo = prioridad === 'low' ? setInterval(() => { if (vs.open) corta.abort(); }, 120) : 0;
  try { const r = await fetch(url, { priority: prioridad, signal: corta.signal }); if (!r.ok) return 'mal'; await r.arrayBuffer(); tengo.add(abs(url)); return 'bien'; }
  catch (e) { return corta.signal.aborted ? 'cortado' : 'mal'; } finally { clearInterval(ojo); }
}

async function caben(is) {
  try { const { quota, usage } = await navigator.storage.estimate(); return quota - usage > suma(is) + HOLGURA; } catch (e) { return true; }
}

/** Baja lo que toque. Con `forzado` (el botón), todo y aunque sea con datos móviles. Devuelve 'hecho', 'sitio' o 'red' */
export async function sigue(forzado = false) {
  if (!L || !navigator.serviceWorker?.controller) return 'red';
  if (andando) { otraVez = otraVez || forzado; return 'hecho'; }
  const cola = plan(forzado); if (!cola.length) { avisa(estado()); return 'hecho'; }
  if (!await caben(cola)) return 'sitio';
  if (andando) return 'hecho';
  andando = true; let mal = 0; avisa(estado());
  const uno = async () => {
    while (cola.length && mal < 4) {
      while (vs.open) await dormir(1500);
      if (!forzado) await reposo();
      if (!forzado && red() === 'no') return;
      const i = cola.shift(); if (i === undefined) return;
      const q = await baja(L.ficheros[i][0]);
      if (q === 'cortado') cola.unshift(i); else if (q === 'mal') mal++; else mal = 0;
      avisa(estado());
    }
  };
  await Promise.all([uno(), uno()]);
  andando = false; avisa(estado());
  if (otraVez) { otraVez = false; return sigue(true); }
  return mal >= 4 ? 'red' : 'hecho';
}

export function pideTodo() { ls.set(PEDIDO, 'todo'); navigator.storage?.persist?.().catch(() => {}); return sigue(true); }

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
    for (const r of await c.keys()) { const u = new URL(r.url); if ((u.pathname.startsWith('/assets/') || u.searchParams.has('v')) && !vale.has(r.url)) await c.delete(r); }
  } catch (e) { /* sin locks: se quedan */ }
}

export async function arranca(alCambiar) {
  avisa = alCambiar;
  const r = await fetch('/descargas.json'), d = r.ok ? await r.json() : null; if (!d || d.v !== VERSION) return;      // la lista es de otra versión
  L = d; const c = await caches.open(CACHE); await limpia(c);
  tengo = new Set((await c.keys()).map((x) => x.url)); avisa(estado());
  if (!saveData()) vs.onLetra = adelanta;
  ls.set(VISITAS, String(+ls.get(VISITAS, 0) + 1));
  addEventListener('online', () => sigue());
  navigator.connection?.addEventListener?.('change', () => sigue());
  await dormir(4000); sigue();      // primero, lo que precarga la portada
}
