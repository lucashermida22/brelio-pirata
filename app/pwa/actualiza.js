// Una página abierta desde antes de publicar pide ficheros que ya no existen. Cuando pasa, se comprueba que de verdad hay una versión nueva
// y se recarga una vez, nunca con una animación en marcha, y volviendo a poner los equipos que había en la agenda.
import { toast } from '../util.js';
import { state } from '../state.js';
import { vs } from '../versus/state.js';

export const VERSION = document.querySelector('script[type="module"][src*="/assets/"]')?.getAttribute('src') || null;      // null en desarrollo
const MARCA = 'lerelio-recarga', EQUIPOS = 'lerelio-equipos';      // MARCA la usa también el <script> de index.html
const guarda = (k, v) => { try { sessionStorage.setItem(k, v); return true; } catch (e) { return false; } };
const saca = (k) => { try { const v = sessionStorage.getItem(k); sessionStorage.removeItem(k); return v; } catch (e) { return null; } };
const reciente = () => { try { return Date.now() - (+sessionStorage.getItem(MARCA) || 0) < 60000; } catch (e) { return true; } };

let mirando = false;
async function falta() {
  if (!VERSION || mirando || reciente()) return; mirando = true;
  try {
    const r = await fetch('/', { cache: 'no-store' }), html = r.ok ? await r.text() : '';
    if (!html.includes('src="/assets/') || html.includes(VERSION)) return;      // no hay otra versión: recargar no arreglaría nada
    while (vs.open || document.querySelector('.closing')) await new Promise((s) => setTimeout(s, 400));
    const T = state.lastTeams; if (T) { const m = await T.matchP; guarda(EQUIPOS, JSON.stringify({ equipos: T, anim: T.anim, id: m?.id })); }
    if (guarda(MARCA, String(Date.now()))) location.reload();
  } catch (e) { /* sin conexión: nada que hacer */ } finally { mirando = false; }
}
addEventListener('vite:preloadError', falta);
navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.lerelio === 'falta') falta(); });

/** Después de recargar: los equipos vuelven a la agenda */
export function recupera(showTeams) {
  const g = saca(EQUIPOS); if (!g) return;
  try { const { equipos, anim, id } = JSON.parse(g); equipos.anim = anim; equipos.matchP = Promise.resolve(id ? { id } : null); showTeams(equipos); toast('Lerelio se ha actualizado. Tus equipos siguen aquí'); } catch (e) { /* nada */ }
}
