// Sonido de una escena que trae su propia pista, ya mezclada en hora con la imagen: alex, sarrios, supremo y sagrada (tools/*_sonido.py). Sale por el mismo volumen que el resto de la app.
//   const son = crearPista({ ctx, pista: 'alex' })   await son.listo   son.entra() · son.paso(u) en cada fotograma · son.sal() · son.dispose()
// La escena devuelve también  oye: son.oye, ve: son.ve  y la imagen va detrás de lo que se oye (reloj.js).
import { trackGain } from '../../../app/volume.js';
import { latencia, freno, sonando } from '../reloj.js';

export function crearPista({ ctx, pista }) {
  const AC = window.AudioContext || window.webkitAudioContext; let ac = null; try { if (ctx?.url && AC) ac = new AC({ latencyHint: 'interactive' }); } catch { /* sin sonido */ }
  if (!ac) return { listo: Promise.resolve(), entra() {}, paso() {}, oye: () => null, ve() {}, sal() {}, dispose() {} };
  if (ctx.alEntrar) { ac.suspend().catch(() => {}); ctx.alEntrar(() => ac.resume().catch(() => {})); }      // escena montada por adelantado: duerme hasta que se lanza la animación
  const bus = ac.createGain(), lat = latencia(ac); trackGain(bus, .92); bus.connect(ac.destination); let buf = null, s = null, g = null, t0 = 0, ult = -9, dentro = false;
  const listo = fetch(ctx.url(`selecciones/${pista}.mp3`)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ac.decodeAudioData(b)).then((b) => { buf = b; }).catch((e) => console.warn(`[${pista}] sin sonido`, e.message || e));
  function calla(f = .05) { if (!s) return; const n = ac.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, f / 4 + .001); try { s.stop(n + f + .05); } catch { /* ya parada */ } s = null; }
  // desde: segundo de la pista que sale ahora mismo
  function suena(desde) { calla(); const n = ac.currentTime; ult = n; t0 = n - desde; if (desde >= buf.duration) return; s = ac.createBufferSource(); g = ac.createGain(); s.buffer = buf; s.connect(g).connect(bus); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(1, n + (desde > .05 ? .03 : .004)); s.start(n, Math.max(0, desde)); }
  const anda = () => dentro && buf && ac.state === 'running', oye = () => (anda() && s ? ac.currentTime - lat() - t0 : null), ve = (u) => { if (anda()) suena(u + lat()); };
  const cama = { duerme() { ac.suspend().catch(() => {}); }, despierta() { if (dentro) ac.resume().catch(() => {}); } }; sonando.add(cama);
  const son = {
    listo, oye, ve, entra() { calla(); dentro = true; ult = -9; if (ac.state === 'suspended') ac.resume().catch(() => {}); },
    // arranca en cuanto puede, por el segundo de la imagen. Después manda ella; el segundo caso es para quien mueva la imagen a mano
    paso(u) { if (!anda() || freno.puesto) return; if (ult < 0) return u > .05 ? ve(u) : suena(u); if (Math.abs(ac.currentTime - lat() - t0 - u) > .5 && ac.currentTime - ult > .5 && u < buf.duration) ve(u); },
    sal() { dentro = false; calla(.25); }, dispose() { dentro = false; sonando.delete(cama); calla(); bus.disconnect(); ac.close().catch(() => {}); },
  }; ctx.onClose?.(() => son.dispose()); return son;      // también si se cierra con la escena a medio montar
}
