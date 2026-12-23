// Service worker de la precarga (app/precarga). Solo se instala al pulsar «Precargar todo» y solo sirve lo que ese botón ha guardado.
// Nunca toca la página, /api ni nada que no esté guardado: eso va a la red como siempre.
//   · /assets/…  llevan la huella en el nombre: si está guardado, es el bueno
//   · /media/…   no la llevan: se guardan con ?v=<huella> y solo valen si esa huella es la de la lista (/precarga.json) del despliegue actual
const CACHE = 'lerelio-precarga', LISTA = '/precarga.json';
let huellas = null;      // promesa → Map(ruta → huella)

const mapa = (d) => new Map(d.archivos.filter((a) => a[4]).map((a) => [a[0], a[4]])), lee = async (r) => mapa(await r.json());
async function guardada() { const r = await (await caches.open(CACHE)).match(LISTA); return r ? lee(r) : new Map(); }
// en cada visita se pide la lista nueva. Sin red vale la guardada; si contesta otra cosa, no se sirve nada de /media
async function alDia() {
  let r; try { r = await fetch(LISTA, { cache: 'no-cache' }); } catch (e) { return guardada(); }
  try {
    if (!r.ok) throw new Error(r.status); const copia = r.clone(), d = await r.json(), m = mapa(d), c = await caches.open(CACHE), antes = await c.match(LISTA);
    if (!antes || (await antes.json()).v !== d.v) { await c.put(LISTA, copia); limpia = d; } return m;
  } catch (e) { return new Map(); }
}
// despliegue nuevo: fuera lo que ya no está en la lista
let limpia = null;
async function barre() {
  const d = limpia; limpia = null; if (!d) return; const c = await caches.open(CACHE), vale = new Set([LISTA, ...d.archivos.map((a) => (a[4] ? `${a[0]}?v=${a[4]}` : a[0]))]);
  for (const r of await c.keys()) { const u = new URL(r.url); if (!vale.has(u.pathname + u.search)) await c.delete(r); }
}

// Los <audio> y <video> piden trozos (Range), y Safari no reproduce nada si no se le contesta con un 206
async function trozo(res, rango) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(rango); if (!m || (!m[1] && !m[2])) return res;
  const b = await res.blob(), n = b.size, a = m[1] ? +m[1] : Math.max(0, n - +m[2]), z = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
  if (a >= n || a > z) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${n}` } });
  const h = new Headers(res.headers); h.set('content-range', `bytes ${a}-${z}/${n}`); h.set('content-length', z - a + 1);
  return new Response(b.slice(a, z + 1), { status: 206, headers: h });
}
async function sirve(req, ruta) {
  try {
    let k = ruta;
    if (ruta.startsWith('/media/')) { const v = (await (huellas ||= guardada())).get(ruta); k = v && `${ruta}?v=${v}`; }
    const r = k && await (await caches.open(CACHE)).match(k); if (r) { const g = req.headers.get('range'); return g ? await trozo(r, g) : r; }
  } catch (e) { /* a la red */ }
  return fetch(req);
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => { if (e.data === 'toma') { huellas = guardada(); e.waitUntil(self.clients.claim()); } });
self.addEventListener('fetch', (e) => {
  if (e.request.mode === 'navigate') { huellas = alDia(); e.waitUntil(huellas.then(barre)); return; }
  const u = new URL(e.request.url);
  if (e.request.method === 'GET' && u.origin === location.origin && !u.search && /^\/(assets|media)\//.test(u.pathname)) e.respondWith(sirve(e.request, u.pathname));
});
