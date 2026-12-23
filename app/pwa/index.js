// Lerelio instalable: registra el service worker, pone los botones de «Instalar» y «Descargar todo» y arranca la descarga de fondo.
import { $, bytes, ls, toast } from '../util.js';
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
  if (!navigator.serviceWorker.controller) {      // primera visita, o recarga a medio instalar o forzada (mayúsculas): se le pide que coja también esta página
    const cogida = new Promise((s) => navigator.serviceWorker.addEventListener('controllerchange', s, { once: true }));
    (await navigator.serviceWorker.ready).active.postMessage({ lerelio: 'toma' });
    if (!navigator.serviceWorker.controller) await cogida;
  }

  const D = await import('./descargas.js'), caja = $('#sinRed'), b = $('#bajarTodo'), t = $('#bajarTxt'), barra = $('#bajarBarra');
  const pinta = (e) => {
    if (!e) return; caja.hidden = false; const hecho = e.total - e.falta;
    barra.value = hecho / e.total; b.hidden = e.completo || (e.bajando && e.pedido); b.textContent = `Descargar todo (${bytes(e.falta)})`;
    t.textContent = e.completo ? 'Todo descargado. Funciona sin conexión.' : `${bytes(hecho)} de ${bytes(e.total)} en este dispositivo${e.bajando ? ', bajando…' : ''}`;
  };
  const todo = async () => { const r = await D.pideTodo(); if (r === 'sitio') toast('No queda sitio en este dispositivo'); else if (r === 'red') toast('Se ha cortado la descarga. Sigue cuando vuelva la conexión'); };
  b.addEventListener('click', todo);
  addEventListener('appinstalled', () => { invita = null; pintaInstalar(); navigator.storage?.persist?.().catch(() => {}); D.sigue(); });
  await D.arranca(pinta);
}
