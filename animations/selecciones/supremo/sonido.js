// Sonido de «supremo» y de «sagrada»: una sola pista ya mezclada en hora con la imagen (tools/supremo_sonido.py). Sale por el mismo volumen que el resto de la app
import { trackGain } from '../../../app/volume.js';

export function crearSonido({ ctx, pista = 'supremo' }) {
  const AC = window.AudioContext || window.webkitAudioContext; let ac = null; try { if (ctx?.url && AC) ac = new AC({ latencyHint: 'interactive' }); } catch {}
  if (!ac) return { listo: Promise.resolve(), entra() {}, paso() {}, sal() {}, dispose() {} };
  const bus = ac.createGain(); trackGain(bus, .92); bus.connect(ac.destination); let buf = null, s = null, g = null, t0 = 0, ult = -9;
  const listo = fetch(ctx.url(`selecciones/${pista}.mp3`)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ac.decodeAudioData(b)).then((b) => { buf = b; }).catch((e) => console.warn(`[${pista}] sin sonido`, e.message || e));
  function calla(f = .05) { if (!s) return; const n = ac.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, f / 4 + .001); try { s.stop(n + f + .05); } catch {} s = null; }
  function suena(u) { calla(); if (u >= buf.duration) return; const n = ac.currentTime; s = ac.createBufferSource(); g = ac.createGain(); s.buffer = buf; s.connect(g).connect(bus); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(1, n + (u > .05 ? .03 : .004)); s.start(n, Math.max(0, u)); t0 = n - u; ult = n; }
  return {
    listo, entra() { calla(); ult = -9; if (ac.state === 'suspended') ac.resume().catch(() => {}); },
    // si la imagen se retrasa (equipo justo, pestaña tapada), la pista la espera: se recoloca como mucho dos veces por segundo
    paso(u) { if (!buf || ac.state !== 'running') return; const n = ac.currentTime; if (!s ? ult < 0 : Math.abs(n - t0 - u) > .14 && n - ult > .5) suena(u); },
    sal() { calla(.25); }, dispose() { calla(); bus.disconnect(); ac.close().catch(() => {}); },
  };
}
