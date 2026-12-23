// Service worker de Lerelio. El build (scripts/pwa.mjs) rellena las tres constantes y lo deja en /sw.js.
//   portada            red primero; sin conexión (o si tarda más de 4 s), la última guardada. Así una versión vieja no se queda pegada
//   /assets, /media?v  nunca cambian bajo el mismo nombre: de la caché si está y, si no, de la red y se guarda
//   lo demás           red; la copia guardada solo sin conexión
// Para apagarlo del todo: `pwa(root, { activo: false })` en vite.config.js y publicar. Para uno solo: abrir la web con ?sinsw
const NUCLEO = /*NUCLEO*/[], VERSION = /*VERSION*/'', ACTIVO = /*ACTIVO*/true;
// FIJOS la comparte con «Precargar todo» (app/precarga/motor.js), que guarda por su cuenta con los mismos nombres: lo que baja uno le vale al otro
const FIJOS = 'lerelio-precarga', WEB = 'lerelio-web', FUENTES = 'lerelio-fuentes', ESPERA = 4000;
const esHtml = (r) => (r.headers.get('content-type') || '').startsWith('text/html');
const fija = (u) => u.pathname.startsWith('/assets/') || (u.pathname.startsWith('/media/') && u.searchParams.has('v'));
const busca = (c, k, o) => c.match(k, { ignoreVary: true, ...o });

self.addEventListener('install', (e) => {
  self.skipWaiting();
  if (ACTIVO) e.waitUntil(nucleo());
});
async function nucleo() {
  const fijos = await caches.open(FIJOS), web = await caches.open(WEB);
  await Promise.all(NUCLEO.map(async (k) => {
    const u = new URL(k, location.origin), c = fija(u) ? fijos : web; if (fija(u) && await busca(c, u.href)) return;
    const r = await fetch(u.href, fija(u) ? {} : { cache: 'no-cache' });
    if (!r.ok || (k !== '/' && esHtml(r)) || (k === '/' && !(await r.clone().text()).includes(VERSION))) throw new Error(`falta ${k}`);      // publicación a medias: ya se instalará luego
    await c.put(u.href, r);
  }));
}
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  if (!ACTIVO) { for (const k of await caches.keys()) if (k.startsWith('lerelio-')) await caches.delete(k); await self.registration.unregister(); return; }
  for (const k of await caches.keys()) if (k.startsWith('lerelio-') && ![FIJOS, WEB, FUENTES].includes(k)) await caches.delete(k);
  await self.registration.navigationPreload?.enable().catch(() => {});
  await self.clients.claim();
})()));

self.addEventListener('message', (e) => { if (ACTIVO && (e.data === 'toma' || e.data?.lerelio === 'toma')) e.waitUntil(self.clients.claim().catch(() => {})); });

if (ACTIVO) self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.origin !== location.origin) { if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(fuente(e, u)); return; }
  if (r.mode === 'navigate') { if (!/^\/(api|media|assets)\/|\./.test(u.pathname) && !u.searchParams.has('sinsw')) { if (e.resultingClientId) e.waitUntil(retrata(e.resultingClientId)); e.respondWith(portada(e, u)); } return; }
  if (fija(u)) e.respondWith(guardado(e, u));
  else if (u.pathname.startsWith('/media/') || u.pathname === '/api/players' || /^\/[\w-]+\.(svg|png|webmanifest|json)$/.test(u.pathname)) e.respondWith(suelto(e, u));
});

async function portada(e, u) {
  const c = await caches.open(WEB), casa = new URL('/', location.origin).href;
  const red = (async () => {
    const r = (await e.preloadResponse) || await fetch(e.request);
    if (r.ok && !r.redirected && u.pathname === '/' && esHtml(r)) { const copia = r.clone(); e.waitUntil(c.put(casa, copia).catch(() => {})); }
    return r;
  })();
  red.catch(() => {});
  const vieja = await busca(c, casa); if (!vieja) return red;
  const lenta = new Promise((s) => setTimeout(s, ESPERA, null));
  try { return (await Promise.race([red, lenta])) || vieja; } catch { return vieja; }
}

// Una canción se corta con un error si empieza por la red y a mitad le llega un trozo hecho aquí, o al revés: Chrome no mezcla los dos orígenes. Por eso
// los trozos salen de lo guardado solo si ya estaba guardado al abrir la página; lo que llegue después, en la próxima visita. Se apunta en la caché
// porque el navegador apaga el service worker cuando no se usa
const fotos = new Map(), claveFoto = (id) => new URL(`/_foto/${id}`, location.origin).href;
function retrata(id) {
  const p = (async () => {
    const c = await caches.open(WEB), hay = (await (await caches.open(FIJOS)).keys()).map((r) => r.url);
    for (const r of await c.keys()) { const m = /\/_foto\/(.+)$/.exec(r.url); if (m && !(await self.clients.get(m[1]))) await c.delete(r); }
    await c.put(claveFoto(id), new Response(JSON.stringify(hay))); return new Set(hay);
  })().catch(() => new Set());
  fotos.set(id, p); return p;
}
function foto(id) {
  if (!fotos.has(id)) fotos.set(id, (async () => { const r = await (await caches.open(WEB)).match(claveFoto(id)); return new Set(r ? await r.json() : []); })().catch(() => new Set()));
  return fotos.get(id);
}

const enVuelo = new Map();      // dos que piden lo mismo a la vez comparten la descarga
async function guardado(e, u) {
  const k = u.href, c = await caches.open(FIJOS), rango = e.request.headers.get('range');
  if (rango) {      // <audio> y <video>
    const g = await busca(c, k); if (g && (await foto(e.clientId)).has(k)) return trozo(g, rango);
    try { return await fetch(e.request); } catch (x) { if (!g) throw x; return trozo(g, rango); }
  }
  let r = await busca(c, k);
  if (!r && enVuelo.has(k)) { await enVuelo.get(k); r = await busca(c, k); }
  if (r) return r;
  if (e.request.cache === 'no-cache') return fetch(e.request);      // «Precargar todo»: lo guarda la página
  let fin; const espera = new Promise((s) => { fin = s; }); enVuelo.set(k, espera);
  const acaba = () => { if (enVuelo.get(k) === espera) enVuelo.delete(k); fin(); };
  try {
    r = await fetch(e.request);
    if (r.status === 404 || esHtml(r)) { acaba(); avisa(e.clientId); return new Response(null, { status: 404 }); }      // página de antes de publicar
    if (r.status !== 200) { acaba(); return r; }
    e.waitUntil(c.put(k, r.clone()).catch(() => {}).then(acaba));
    return r;
  } catch (x) { acaba(); throw x; }
}
async function avisa(id) { (await self.clients.get(id))?.postMessage({ lerelio: 'falta' }); }

async function trozo(r, rango) {
  const b = await r.blob(), m = /^bytes=(\d*)-(\d*)$/.exec(rango); if (!m || (!m[1] && !m[2])) return new Response(b, { headers: r.headers });
  const a = m[1] ? +m[1] : Math.max(0, b.size - m[2]), z = m[1] && m[2] ? Math.min(+m[2], b.size - 1) : b.size - 1;
  if (a > z) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${b.size}` } });
  const tipo = r.headers.get('content-type') || 'application/octet-stream';
  return new Response(b.slice(a, z + 1, tipo), { status: 206, headers: { 'content-type': tipo, 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${z}/${b.size}`, 'content-length': String(z - a + 1) } });
}

async function suelto(e, u) {
  const c = await caches.open(WEB), rango = e.request.headers.get('range');
  try {
    const r = await fetch(e.request);
    if (r.status === 200 && !rango && !esHtml(r)) { const copia = r.clone(); e.waitUntil(c.put(u.href, copia).catch(() => {})); }
    return r;
  } catch (x) {
    const r = await busca(c, u.href) || await busca(await caches.open(FIJOS), u.href, { ignoreSearch: true }); if (!r) throw x;
    return rango ? trozo(r, rango) : r;
  }
}

// letras de Google: la hoja se refresca de fondo; los ficheros no cambian
async function fuente(e, u) {
  const c = await caches.open(FUENTES), r = await busca(c, u.href), css = u.hostname === 'fonts.googleapis.com';
  const red = async () => { const n = await fetch(u.href, { mode: 'cors', credentials: 'omit' }); if (n.ok) await c.put(u.href, n.clone()); return n; };
  if (r) { if (css) e.waitUntil(red().catch(() => {})); return r; }
  return red();
}
