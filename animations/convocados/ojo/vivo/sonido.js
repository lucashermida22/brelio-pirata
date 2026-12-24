// El sonido del ojo, hecho con osciladores y ruido: nada grabado. Se calcula de una vez y se puede tocar desde cualquier segundo.
//   const son = await sonidoOjo(ac, salida); son.toca(t); son.para();
import { MARCAS as M, DUR } from './guion.js';

function escribe(c) {
  const sale = c.createDynamicsCompressor(); sale.threshold.value = -14; sale.ratio.value = 4; sale.connect(c.destination);
  // una sala grande y oscura
  const eco = c.createConvolver(), im = c.createBuffer(2, c.sampleRate * 3.2, c.sampleRate); for (let k = 0; k < 2; k++) { const d = im.getChannelData(k); let b = 0; for (let i = 0; i < d.length; i++) { const x = i / d.length; b += (Math.random() * 2 - 1 - b) * (0.5 - 0.42 * x); d[i] = b * (1 - x) ** 3; } } eco.buffer = im; const sala = c.createGain(); sala.gain.value = 0.5; eco.connect(sala).connect(sale);
  const ruido = c.createBuffer(1, c.sampleRate * 4, c.sampleRate); { const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const vol = (puntos, eco_ = 0, lado = 0) => { const g = c.createGain(), p = c.createStereoPanner(); p.pan.value = lado; g.gain.setValueAtTime(0, 0); for (const [t, v] of puntos) g.gain.linearRampToValueAtTime(v, t); g.connect(p).connect(sale); if (eco_) { const e = c.createGain(); e.gain.value = eco_; p.connect(e).connect(eco); } return g; };
  const tono = (t, a, b, dura, fuerza, tipo = 'sine', e = 0.3, sube = 0.008) => { const o = c.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + dura); o.connect(vol([[t, 0], [t + sube, fuerza], [t + dura * 0.3, fuerza * 0.45], [t + dura, 0]], e)); o.start(t); o.stop(t + dura + 0.05); };
  const soplo = (t, dura, f0, f1, q, fuerza, e = 0.3, lado = 0) => { const n = c.createBufferSource(), f = c.createBiquadFilter(); n.buffer = ruido; n.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dura); n.connect(f).connect(vol([[t, 0], [t + dura * 0.35, fuerza], [t + dura, 0]], e, lado)); n.start(t, Math.random() * 3); n.stop(t + dura + 0.05); };
  const golpe = (t, f) => { tono(t, 74, 38, 0.5, 0.9 * f); tono(t, 150, 60, 0.12, 0.25 * f, 'triangle'); };
  golpe(M.latido, 0.8); golpe(M.latido + 0.27, 0.5);
  // la chispa: chasquidos que cruzan de izquierda a derecha
  for (let i = 0; i < 46; i++) { const x = Math.random() ** 0.8, t = M.chispa + x * 4.3; soplo(t, 0.012 + 0.02 * Math.random(), 3500 + 5000 * Math.random(), 2500, 3, 0.05 * (1 - x * 0.6), 0.5, x * 1.6 - 0.8); }
  soplo(M.chispa, 4.6, 5200, 7400, 9, 0.02, 0.6);
  // se abre: cuero mojado que se despega y un aire hondo que crece
  for (let i = 0; i < 60; i++) { const t = M.abre + 0.02 + (M.abierto - M.abre - 0.1) * ((i + Math.random()) / 60), f = 260 + 520 * Math.random(); soplo(t, 0.03 + 0.05 * Math.random(), f, f * 1.7, 7, 0.10 + 0.12 * Math.random(), 0.25, Math.random() * 0.6 - 0.3); }
  soplo(M.abre, 2.6, 90, 420, 1.2, 0.30, 0.7); for (const [f, v] of [[41, 0.34], [61.7, 0.16], [82.6, 0.1]]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(vol([[M.abre, 0], [M.abierto + 0.2, v], [M.pupila, v], [M.pupila + 0.12, 0]], 0.3)); o.start(M.abre); o.stop(M.pupila + 0.2); }
  // nos ha visto: un golpe seco, un filo muy agudo, y silencio
  tono(M.pupila, 118, 29, 1.5, 0.85, 'sine', 0.5); soplo(M.pupila - 0.05, 0.5, 2600, 700, 5, 0.16, 0.8); tono(M.pupila, 1760, 1661, 1.6, 0.022, 'sine', 1, 0.2);
  // la palabra: una nota grave y otra a medio resolver
  for (const [f, v] of [[55, 0.3], [82.4, 0.14], [110, 0.10], [155.6, 0.07], [233.1, 0.03]]) for (const d of [-0.25, 0.3]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f + d; o.connect(vol([[M.letrero, 0], [M.letrero + 0.9, v / 2], [M.cierra - 0.1, v * 0.6], [M.cierra + 0.06, 0]], 0.5)); o.start(M.letrero); o.stop(M.cierra + 0.1); }
  // parpadea: chasquido mojado y el último golpe
  soplo(M.cierra, 0.09, 900, 260, 2, 0.5, 0.4); tono(M.cierra + 0.1, 96, 26, 0.95, 1, 'sine', 0.35); tono(M.cierra + 0.1, 190, 50, 0.16, 0.4, 'triangle', 0.6);
}
export async function sonidoOjo(ac, salida = ac.destination) {
  const c = new OfflineAudioContext(2, Math.ceil((DUR + 1.5) * ac.sampleRate), ac.sampleRate); escribe(c); const b = await c.startRendering(); let n = null;
  const para = () => { if (n) { n.onended = null; try { n.stop(); } catch { /* ya había parado */ } n.disconnect(); n = null; } };
  return { buffer: b, para, toca(t = 0) { para(); if (t >= b.duration) return; n = ac.createBufferSource(); n.buffer = b; n.connect(salida); n.start(0, Math.max(0, t)); } };
}
