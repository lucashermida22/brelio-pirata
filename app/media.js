// Carga de recursos por clave (R2 vía /media/<clave>): imágenes y audio con caché.
import { mediaUrl } from './api.js';

const imgs = new Map();
const auds = new Map();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export const urlOf = mediaUrl;

// <img> ya cargado (null si falla). Misma clave → misma promesa.
export function loadImage(keyOrUrl) {
  if (!keyOrUrl) return Promise.resolve(null);
  const src = /^(data:|blob:|\/|https?:)/.test(keyOrUrl) ? keyOrUrl : mediaUrl(keyOrUrl);
  if (imgs.has(src)) return imgs.get(src);
  const p = new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  imgs.set(src, p);
  return p;
}

// <audio> con los metadatos cargados. Se reutiliza el mismo elemento por clave.
export function loadAudio(key, { loop = false, timeout = 6000 } = {}) {
  if (!key) return Promise.resolve(null);
  let rec = auds.get(key);
  if (!rec) {
    const a = new Audio();
    a.preload = 'auto';
    a._key = key;
    const ready = new Promise((res) => {
      const ok = () => res(a);
      a.addEventListener('canplay', ok, { once: true });
      a.addEventListener('error', () => res(null), { once: true });
    });
    a.src = mediaUrl(key);
    a.load();
    rec = { a, ready };
    auds.set(key, rec);
  }
  rec.a.loop = loop;
  // no esperamos eternamente: pasado `timeout` seguimos con lo que haya (suena en cuanto llegue)
  return Promise.race([rec.ready, wait(timeout).then(() => rec.a)]);
}

// Safari (iPhone) solo deja sonar lo que arranca dentro del toque del usuario, y las escenas 3D tardan más en cargar que lo
// que dura ese permiso. Se llama en el propio toque: arranca la canción en silencio y la para; desde ahí ya puede sonar cuando toque.
export function abreAudio(key) {
  loadAudio(key, { timeout: 0 }); const a = auds.get(key).a; if (!a.paused || a._abierto) return;
  const yo = a._abre = {}; a.muted = true; const fin = () => { if (a._abre !== yo) return; a._abre = null; a.pause(); a.muted = false; };
  try { const p = a.play(); if (p && p.then) p.then(() => { a._abierto = true; fin(); }, fin); else fin(); } catch (e) { fin(); }
}
// arranque de verdad. Devuelve una promesa que dice si suena
export function suenaCancion(a, at) { a._abre = null; a.muted = false; try { a.currentTime = at; } catch (e) { /* aún sin metadatos */ } const p = a.play(); return p && p.then ? p.then(() => true, () => false) : Promise.resolve(true); }

// Resuelve cualquier clave según su extensión
export function loadMedia(key) {
  if (/\.(mp3|wav|ogg|m4a)$/i.test(key)) return loadAudio(key);
  if (/\.(webm|mp4)$/i.test(key)) {
    return new Promise((res) => { const v = document.createElement('video'); v.preload = 'auto'; v.muted = true; v.onloadeddata = () => res(v); v.onerror = () => res(null); v.src = mediaUrl(key); });
  }
  return loadImage(key);
}
