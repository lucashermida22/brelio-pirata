// Los memes del grupo dentro del estadio. Cada palabra tiene varias escenas y van rotando (también entre una vez y la siguiente que se abre la app).
// crear({ k, t, … }) devuelve la escena que toca según el momento de la película, o una vacía si ahora no pega ninguna.
import { createKit } from './kit.js';
import { T_FILA } from '../camaras.js';
import { mati } from './mati.js';
import { alvaro } from './alvaro.js';
import { nuclear } from './nuclear.js';
import { cortos } from './cortos.js';
const ESCENAS = { mati, alvaro, alva: alvaro, nuclear, ...cortos, furious: alvaro, jojo: mati.filter((s) => s.id === 'warudo') };

const NADA = { dur: 0, encima: true, paso() {} };      // la palabra no pega en este momento
const kits = new WeakMap(), CLAVE = 'selecciones-memes';
const memoria = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { return {}; } };
export async function crear(o) {
  const { E, M, k, t = 0, win } = o; let K = kits.get(E); if (!K) kits.set(E, K = createKit(o)); K.t = t; K.win = !!win;
  // qué escenas valen ahora: unas son solo de la repetición del ganador, y las que pasan dentro del plano necesitan a los jugadores en su sitio
  const L = (ESCENAS[k] || []).filter((s) => (o.forzar ? s.id === o.forzar : (s.ambos || !!s.win === !!win) && (!s.encima || (win ? t >= (s.desde ?? 3) && t < M.tEnd - 1 : t >= T_FILA && t + s.dur < M.F.tFinal + 1.5)))); if (!L.length) return NADA;
  // mientras se espera, play.js no atiende otras palabras: así el resto de «alvaro» no despierta al VAR
  if (k === 'alva' && !o.forzar) await new Promise((r) => setTimeout(r, 600));
  const m = memoria(), v = (k === 'alva' ? 'alvaro' : k) + (win ? '!' : ''), i = L.findIndex((s) => !(m[v] || []).includes(s.id)), s = L[Math.max(0, i)]; m[v] = i < 0 ? [s.id] : [...(m[v] || []), s.id]; try { localStorage.setItem(CLAVE, JSON.stringify(m)); } catch {}
  const e = await s.monta(K), J = o.X.jug;
  return {
    id: s.id, root: K.root, dur: s.dur, encima: !!s.encima, sinFondo: !!s.sinFondo, corte: s.corte, oye: K.oye, ve: K.suenaEn,
    entra(t0) { K.apaga(); K.t0 = t0; K.u = 0; K.base = J ? J.bodies.state.map((q) => ({ pos: [...q.pos], yaw: q.yaw })) : []; e.entra?.(t0); if (import.meta.env.DEV) window.__meme = s.id; }, paso(u, dt, tt) { K.u = u; e.paso(u, dt, tt); }, // si la escena roba el plano, los rótulos de la tele se apartan
    camara(u, tt) { const c = e.camara?.(u, tt) || null; if (s.encima) K.tele(!c && !s.tapa); return c; },
    sal() { if (import.meta.env.DEV) window.__meme = null; e.sal?.(); K.tele(true); K.apaga(); K.limpia(); if (J) { for (let j = 0; j < M.elenco.length; j++) J.set(j, { matrix: DERECHO, scale: 1, visible: true }); J.bodies.state.forEach((q) => { q.matrix = null; }); } Object.assign(E.post, BASE); },
  };
}
// la tropa no limpia toda la matriz al volver a pos/yaw, así que se le deja una sin inclinar
const DERECHO = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), BASE = { sat: 1, tint: [1.01, 1, 1], lift: [0, 0, 0], ca: .0012 };
