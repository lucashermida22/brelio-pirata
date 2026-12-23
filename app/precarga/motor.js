// Descarga y guarda todo lo que pueden pedir las animaciones, según dist/precarga.json (scripts/precarga.mjs). Sin interfaz: avisa por `oye`.
// Se guarda en Cache Storage y lo sirve public/precarga-sw.js: las cabeceras del despliegue obligan a preguntar por cada archivo en cada
// visita, y en el móvil la caché normal no garantiza conservar tanto. No monta escenas ni compila nada: solo baja, así que no llena la memoria.
import { isOpen, animIds } from '../versus/runtime.js';

const CACHE = 'lerelio-precarga', LISTA = '/precarga.json', A_LA_VEZ = 3, PARADO = 30000, SEGUIDOS = 6;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
export const sirve = () => 'serviceWorker' in navigator && 'caches' in window && isSecureContext;

// fase: 'mira' | 'lista' | 'baja' | 'hecho' | 'fallo' | 'no' (no se puede; el porqué, en `motivo`)
export const S = { fase: 'mira', motivo: '', total: 0, listo: 0, archivos: 0, hechos: 0, fallos: 0, grupo: '', grupos: new Map(), pausa: false, corte: false, lleno: false, justo: false };
const oyentes = new Set(), avisa = () => oyentes.forEach((f) => f(S));
export const oye = (f) => { oyentes.add(f); return () => oyentes.delete(f); };

let lista = [], pendientes = [], corta = null, mirando = null;
const clave = (a) => (a[4] ? `${a[0]}?v=${a[4]}` : a[0]);
const suma = (a, n) => { S.listo += n; const g = S.grupos.get(a[3]); g.listo += n; };
const tieneYa = async (c) => new Set((await c.keys()).map((r) => { const u = new URL(r.url); return u.pathname + u.search; }));

function cuenta(hay) {
  S.grupos = new Map(); S.total = S.listo = S.hechos = 0; S.archivos = lista.length; pendientes = [];
  for (const a of lista) {
    const g = S.grupos.get(a[3]) || { total: 0, listo: 0 }; S.grupos.set(a[3], g); g.total += a[2]; S.total += a[2];
    if (hay.has(clave(a))) { S.hechos++; suma(a, a[2]); } else pendientes.push(a);
  }
}

/** Pide la lista, tira lo guardado de otros despliegues y mira qué falta */
export function mira() {
  if (S.fase === 'baja') return Promise.resolve();
  return (mirando ||= (async () => {
    S.fase = 'mira'; avisa();
    try {
      if (!sirve()) throw 'Este navegador no deja guardar archivos. Prueba con Safari o Chrome, fuera de otras apps y sin navegación privada.';
      let d; try { const r = await fetch(LISTA, { cache: 'no-cache' }); if (!r.ok) throw 0; d = await r.json(); } catch (e) { throw navigator.onLine === false ? 'No hay conexión.' : 'No se ha podido leer la lista de archivos.'; }
      const yo = new URL(import.meta.url).pathname; if (yo.startsWith('/assets/') && !d.archivos.some((a) => a[0] === yo)) throw 'Hay una versión nueva de la web. Recarga la página y vuelve a probar.';
      const orden = ['', ...animIds()]; lista = d.archivos.sort((a, b) => orden.indexOf(a[3]) - orden.indexOf(b[3]));
      const c = await caches.open(CACHE), hay = await tieneYa(c), vale = new Set([LISTA, ...lista.map(clave)]);
      await Promise.all([...hay].filter((k) => !vale.has(k)).map((k) => c.delete(k)));
      await c.put(LISTA, new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } }));
      cuenta(hay); S.fallos = 0; S.corte = S.lleno = false;
      const e = await navigator.storage?.estimate?.().catch(() => null); S.justo = !!e?.quota && e.quota - e.usage < (S.total - S.listo) * 1.1;
      S.fase = pendientes.length || !(await controla()) ? 'lista' : 'hecho';
    } catch (e) { S.fase = 'no'; S.motivo = typeof e === 'string' ? e : 'No se ha podido mirar qué hay guardado.'; if (typeof e !== 'string') console.error('[precarga]', e); }
    mirando = null; avisa();
  })());
}

// que el service worker esté en marcha y lleve ya esta misma página, para que lo guardado se use sin recargar
async function controla(instala) {
  const sw = navigator.serviceWorker;
  if (instala) await sw.register('/precarga-sw.js', { updateViaCache: 'none' }); else if (!(await sw.getRegistration())) return false;
  const r = await Promise.race([sw.ready, espera(10000)]); if (!r) return false;
  r.active.postMessage('toma'); for (let i = 0; i < 50 && !sw.controller; i++) await espera(100);
  return !!sw.controller;
}

async function baja(a, c, señal) {
  const yo = new AbortController(), para = () => yo.abort(); señal.addEventListener('abort', para);
  let van = 0, reloj = setTimeout(para, PARADO); const peso = (n) => n / a[1] * a[2], ojo = setInterval(() => { if (isOpen()) para(); }, 150);
  try {
    // no-cache: si el navegador ya lo tiene, solo pregunta si sigue igual
    const r = await fetch(a[0], { signal: yo.signal, cache: 'no-cache', priority: 'low' }), tipo = r.headers.get('content-type') || '';
    if (r.status !== 200 || r.redirected || tipo.includes('text/html')) throw Object.assign(new Error(`${a[0]}: ${r.status} ${tipo}`), { contesta: true });      // un archivo que ya no existe contesta con la portada
    const partes = [], lee = r.body.getReader();
    for (;;) { const { done, value } = await lee.read(); if (done) break; partes.push(value); clearTimeout(reloj); reloj = setTimeout(para, PARADO); const n = Math.min(value.length, a[1] - van); van += n; suma(a, peso(n)); avisa(); }
    const b = new Blob(partes, { type: tipo }); if (!b.size || (!a[4] && b.size !== a[1])) throw Object.assign(new Error(`${a[0]}: llega a medias`), { contesta: true });
    await c.put(clave(a), new Response(b, { headers: { 'content-type': tipo || 'application/octet-stream', 'content-length': b.size, 'accept-ranges': 'bytes' } }));
    suma(a, a[2] - peso(van)); S.hechos++;
  } catch (e) { suma(a, -peso(van)); throw e; } finally { clearTimeout(reloj); clearInterval(ojo); señal.removeEventListener('abort', para); }
}

/** Empieza, sigue por donde iba o reintenta lo que falló */
export async function empieza() {
  if (S.fase === 'baja') return; if (mirando) await mirando; if (S.fase === 'no' || !lista.length) return;
  const yo = corta = new AbortController(), señal = yo.signal, enMarcha = new Set(); let seguidos = 0, vela = null;
  S.fase = 'baja'; S.fallos = 0; S.corte = S.lleno = false; avisa();
  try {
    vela = await navigator.wakeLock?.request('screen').catch(() => null);      // si el móvil se duerme, la descarga se para
    navigator.storage?.persist?.().catch(() => {});
    const c = await caches.open(CACHE), cola = pendientes.slice();
    const manos = Array.from({ length: A_LA_VEZ }, async () => {
      while (!señal.aborted && !S.corte && !S.lleno) {
        if (isOpen()) { if (!S.pausa) { S.pausa = true; avisa(); } await espera(1000); continue; }      // con una animación en marcha no se le quita red
        if (S.pausa) { S.pausa = false; avisa(); }
        const a = cola.shift(); if (!a) return; enMarcha.add(a);
        for (let vez = 0; ; vez++) {
          S.grupo = [...enMarcha][0][3];
          try { await baja(a, c, señal); pendientes.splice(pendientes.indexOf(a), 1); seguidos = 0; break; }
          catch (e) {
            if (señal.aborted) break; if (isOpen()) { cola.unshift(a); break; }
            if (e.name === 'QuotaExceededError') { S.lleno = true; break; }
            if (vez || S.corte) { S.fallos++; seguidos = e.contesta ? 0 : seguidos + 1; if (seguidos >= SEGUIDOS || navigator.onLine === false) S.corte = true; break; } await espera(900);
          }
        }
        enMarcha.delete(a); avisa();
      }
    });
    await Promise.all(manos); if (corta !== yo) return;
    if (señal.aborted) S.fase = 'lista';
    else {
      const manda = await controla(true).catch((e) => { console.error('[precarga]', e); return false; }); cuenta(await tieneYa(c));      // se vuelve a mirar lo guardado: «listo» solo si está todo de verdad
      S.fase = pendientes.length || !manda ? 'fallo' : 'hecho'; if (S.corte || S.lleno) S.fallos = 0; else S.fallos = pendientes.length;
      if (S.fase === 'hecho') letras();
    }
  } catch (e) { console.error('[precarga]', e); S.fase = señal.aborted ? 'lista' : 'fallo'; }
  finally { vela?.release().catch(() => {}); S.pausa = false; S.grupo = ''; avisa(); }
}
export function cancela() { if (S.fase === 'baja') corta?.abort(); }

// las letras de Google van aparte: son de otro sitio y el navegador ya las conserva un año. Se piden todas las declaradas
const letras = () => { for (const f of document.fonts) if (f.status === 'unloaded') document.fonts.load(`${f.style} ${f.weight.split(' ')[0]} 16px ${f.family}`, 'Añ1').catch(() => {}); };
