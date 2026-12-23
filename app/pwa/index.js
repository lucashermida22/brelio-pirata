// Lerelio instalable: registra el service worker, pone el botón de «Instalar» y arranca la descarga de fondo.
import { $, ls } from '../util.js';
import { VERSION } from './actualiza.js';

const APAGADO = 'lerelio-sin-sw';
let activo = false; try { activo = __PWA__; } catch (e) { /* desarrollo */ }

async function apaga() {
  for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
  for (const k of await caches.keys()) if (k.startsWith('lerelio-')) await caches.delete(k);
}

// «Instalar»: Chrome, Edge y Android dan un aviso propio; Safari no, y hay que decir dónde está
let invita = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invita = e; pintaInstalar(); });
const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), safari = /Safari\//.test(ua) && !/Chrom|Edg|Firefox|CriOS|FxiOS/.test(ua);
const dentro = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pasos = ios ? 'Pulsa el botón de compartir y elige «Añadir a pantalla de inicio».' : safari ? 'En el menú de Safari, elige Archivo y luego «Añadir al Dock».' : null;
function pintaInstalar() { const si = !dentro() && !!(invita || pasos); $('#instalarPie').hidden = $('#instalar').hidden = !si; }
async function instala() {
  if (!invita) { $('#instalaPasos').textContent = pasos; $('#instalaDlg').showModal(); return; }
  const p = invita; invita = null; await p.prompt(); await p.userChoice; pintaInstalar();
}

export async function initPwa() {
  if (!('serviceWorker' in navigator) || !window.caches) return;
  const q = new URLSearchParams(location.search);
  if (q.has('sinsw')) ls.set(APAGADO, '1'); if (q.has('consw')) ls.set(APAGADO, '');
  if (!activo || ls.get(APAGADO)) { await apaga(); return; }      // en desarrollo también: que no quede uno de haber probado el build en el mismo puerto
  if (!VERSION) return;

  $('#instalar').addEventListener('click', instala); $('#instalarPie').addEventListener('click', instala);
  $('#instalaDlg').addEventListener('click', (e) => { if (e.target === e.currentTarget || e.target.closest('button')) e.currentTarget.close(); });
  pintaInstalar();
  if (document.readyState !== 'complete') await new Promise((s) => addEventListener('load', s, { once: true }));
  navigator.locks?.request('lerelio-abierta', { mode: 'shared' }, () => new Promise(() => {}));      // para saber si hay más pestañas
  await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
  // primera visita, recarga a medio instalar o forzada (mayúsculas), o aún manda el de una versión anterior: se espera a que el nuevo coja esta página
  const mio = () => navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js');
  while (!mio()) {
    const cogida = new Promise((s) => navigator.serviceWorker.addEventListener('controllerchange', s, { once: true }));
    (await navigator.serviceWorker.ready).active.postMessage({ lerelio: 'toma' });
    if (!mio()) await cogida;
  }

  const D = await import('./descargas.js');
  addEventListener('appinstalled', () => { invita = null; pintaInstalar(); navigator.storage?.persist?.().catch(() => {}); D.sigue(); });
  await D.arranca();
}
