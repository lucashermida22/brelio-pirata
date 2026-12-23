// El sonido de cada cambio, hecho al momento con Web Audio: no hay ficheros. El sonido va siempre un poco por delante de la imagen: lo que viene se oye antes de verse.
//   const para = suena(ac, salida, 'gota', cero, { desde, hasta });   cero: segundo de ac en que cae el corte. para() lo corta todo
import { PULSO } from '../../alvaro/tiempos.js';
import { GOLPES } from './bombo.js';

let ruido = null;
const azar = (i) => { const s = Math.sin(i * 91.7 + 13.1) * 43758.5; return s - Math.floor(s); };

export function suena(ac, salida, cual, cero, { desde, hasta }) {
  if (ruido?.sampleRate !== ac.sampleRate) { ruido = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const vivos = [], mesa = ac.createGain(), prensa = ac.createDynamicsCompressor(); mesa.gain.value = 0.8; mesa.connect(prensa).connect(salida);
  const sala = ac.createConvolver(), eco = ac.createGain(); { const n = Math.floor(ac.sampleRate * 2.8), b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; } sala.buffer = b; } eco.gain.value = 0.28; eco.connect(sala).connect(mesa);
  const en = (t) => Math.max(ac.currentTime, cero + t);
  // curva: [[segundo, valor], …], con tramos rectos o, si va en frecuencias, exponenciales
  const curva = (p, L, expo) => { p.setValueAtTime(L[0][1], en(L[0][0])); for (const [t, v] of L.slice(1)) if (cero + t > ac.currentTime) expo ? p.exponentialRampToValueAtTime(Math.max(1e-3, v), en(t)) : p.linearRampToValueAtTime(v, en(t)); };
  function voz(fuente, a, b, vol, { filtro, corte, q = 0.7, lado = 0, moja = 0.3, a: destino = mesa } = {}) {
    let n = fuente; if (filtro) { const f = ac.createBiquadFilter(); f.type = filtro; f.Q.value = q; Array.isArray(corte) ? curva(f.frequency, corte, true) : (f.frequency.value = corte); n = n.connect(f); }
    const g = ac.createGain(), p = ac.createStereoPanner(); curva(g.gain, vol); p.pan.value = lado; n.connect(g).connect(p).connect(destino); if (moja) { const m = ac.createGain(); m.gain.value = moja; p.connect(m).connect(eco); }
    fuente.start(en(a)); fuente.stop(en(b)); vivos.push(fuente);
  }
  const tono = (tipo, f, a, b, vol, o = {}) => { const x = ac.createOscillator(); x.type = tipo; Array.isArray(f) ? curva(x.frequency, f, true) : (x.frequency.value = f); voz(x, a, b, vol, o); };
  const soplo = (a, b, vol, o) => { const x = ac.createBufferSource(); x.buffer = ruido; x.loop = true; x.loopStart = azar(a) * 2; voz(x, a, b, vol, o); };
  const nota = (t, f, v, d = 1.2, o = {}) => { tono('sine', f, t, t + d, [[t, 0], [t + 0.006, v], [t + d * 0.3, v * 0.3], [t + d, 0]], { moja: 0.7, ...o }); tono('sine', f * 3.01, t, t + d * 0.3, [[t, 0], [t + 0.004, v * 0.3], [t + d * 0.3, 0]], { moja: 0.5, ...o }); };
  const bombo = (t, v = 1, cae = 45) => { tono('sine', [[t, 170], [t + 0.05, 78], [t + 0.35, cae]], t, t + 0.5, [[t, 0], [t + 0.003, v], [t + 0.16, v * 0.6], [t + 0.5, 0]], { moja: 0 }); soplo(t, t + 0.02, [[t, v * 0.35], [t + 0.02, 0]], { filtro: 'highpass', corte: 2500, moja: 0 }); };

  if (cual === 'gota') {
    // la poza: agua y un acorde. El tiempo se frena y todo baja de tono con él
    const para = [[desde, 5200], [-3.1, 5200], [-2.1, 140]]; soplo(desde, -2, [[desde, 0], [desde + 0.6, 0.055], [-3, 0.055], [-2, 0]], { filtro: 'lowpass', corte: para });
    for (const [f, l] of [[146.8, -0.4], [220, 0.3], [349.2, 0], [440, 0.4]]) tono('triangle', [[desde, f], [-3.1, f], [-2.1, f / 4]], desde, -1.9, [[desde, 0], [desde + 1, 0.07], [-2.9, 0.07], [-1.9, 0]], { filtro: 'lowpass', corte: para, lado: l });
    nota(-2.12, 1318.5, 0.16, 2.4); tono('sine', 1318.5, -2.1, 0, [[-2.1, 0], [-1.2, 0.022], [-0.4, 0.05], [0, 0]], { moja: 0.9 }); nota(-1.72, 659.3, 0.07, 1.4);
    // la gota se cuadra: clac de bloque
    for (const [t, v] of [[-1.05, 0.12], [-0.76, 0.4]]) { tono('square', [[t, 320], [t + 0.05, 120]], t, t + 0.09, [[t, v * 0.5], [t + 0.09, 0]], { filtro: 'lowpass', corte: 1500 }); soplo(t, t + 0.05, [[t, v], [t + 0.05, 0]], { filtro: 'bandpass', corte: 900, q: 1.5 }); }
    soplo(-0.9, 0.35, [[-0.9, 0], [-0.05, 0.55], [0.12, 0.25], [0.35, 0]], { filtro: 'bandpass', corte: [[-0.9, 160], [0, 2600], [0.35, 500]], q: 1.1 }); tono('sine', [[-0.05, 95], [0.9, 34]], -0.05, 1, [[-0.05, 0], [0, 0.6], [1, 0]]);
    // al otro lado sigue parado; el tiempo coge carrerilla y cae el agua
    soplo(0.7, 1.45, [[0.7, 0], [1.38, 0.25], [1.45, 0]], { filtro: 'bandpass', corte: [[0.7, 200], [1.45, 3800]], q: 2 }); soplo(1.4, 2.6, [[1.4, 0], [1.44, 0.42], [1.75, 0.14], [2.6, 0]], { filtro: 'lowpass', corte: [[1.4, 7000], [2.6, 700]] });
    [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => nota(1.42 + i * 0.11, f, 0.13, 1.5, { lado: (i - 2) * 0.25 })); soplo(1.3, hasta, [[1.3, 0], [2.2, 0.018], [hasta - 0.4, 0.018], [hasta, 0]], { filtro: 'bandpass', corte: 3200, q: 0.5 });
  } else if (cual === 'bokeh') {
    const P = -1.5; soplo(desde, P, [[desde, 0], [desde + 0.5, 0.03], [P, 0.03]], { filtro: 'bandpass', corte: 3200, q: 0.5 }); [523.3, 587.3, 659.3, 784].forEach((f, i) => nota(desde + 0.45 + i * 0.36, f, 0.09, 0.9));
    bombo(P, 1, 30); soplo(P, P + 1, [[P, 0.7], [P + 0.12, 0.25], [P + 1, 0]], { filtro: 'lowpass', corte: [[P, 5000], [P + 1, 120]] });
    // el pitido del oído, y dentro de él nacen el motor y la lluvia
    tono('sine', [[P, 3400], [0.7, 2900]], P + 0.03, 0.7, [[P + 0.03, 0], [P + 0.2, 0.045], [-0.4, 0.03], [0.7, 0]], { moja: 0.2 });
    for (let i = 0; i < 20; i++) { const t = -0.55 + 1.05 * (i / 19) ** 0.8 + 0.05 * azar(i); nota(t, [587.3, 659.3, 784, 880, 1174.7, 1318.5, 1568][Math.floor(azar(i + 7) * 7)], 0.035 + 0.02 * azar(i + 3), 1.1, { lado: azar(i + 20) * 1.6 - 0.8 }); }
    for (const [f, v] of [[46, 0.24], [69, 0.12], [92.5, 0.11]]) tono('sawtooth', [[-0.8, f * 0.7], [0.8, f], [hasta, f * 1.12]], -0.8, hasta, [[-0.8, 0], [0.9, v], [hasta - 0.5, v], [hasta, 0]], { filtro: 'lowpass', corte: [[-0.8, 80], [0.6, 160], [1.9, 620]], moja: 0.1 });
    soplo(-0.2, hasta, [[-0.2, 0], [1.6, 0.05], [hasta - 0.5, 0.05], [hasta, 0]], { filtro: 'highpass', corte: 2200 });
  } else {
    // la rave, a 144: cada golpe la deja con menos. Al tercero no queda nada
    const [uno, dos, tres] = GOLPES; for (let i = Math.ceil((desde - uno) / PULSO); i < 0; i++) { const t = uno + i * PULSO; bombo(t, 0.75); soplo(t + PULSO / 2, t + PULSO / 2 + 0.05, [[t + PULSO / 2, 0.13], [t + PULSO / 2 + 0.05, 0]], { filtro: 'highpass', corte: 7000 }); for (let j = 1; j < 4; j++) { const q = t + j * PULSO / 4; tono('sawtooth', [55, 55, 65.4, 49][((i % 4) + 4) % 4], q, q + 0.09, [[q, 0.2], [q + 0.09, 0]], { filtro: 'lowpass', corte: 700, q: 6, moja: 0.05 }); } }
    const cuerda = (a, b, v, c) => [220, 261.6, 329.6].forEach((f, i) => tono('sawtooth', f, a, b, [[a, v], [b - 0.02, v * 0.6], [b, 0]], { filtro: 'lowpass', corte: c, lado: (i - 1) * 0.6 }));
    cuerda(desde, uno, 0.035, 2600);
    [[uno, 0.85], [dos, 1], [tres, 1.15]].forEach(([t, v], i) => { bombo(t, v, 32); soplo(t, t + 0.5, [[t, 0.5 * v], [t + 0.06, 0.16], [t + 0.5, 0]], { filtro: 'bandpass', corte: 1500 - i * 350, q: 0.6, moja: 0.8 }); [110, 164.8, 220].forEach((f) => tono('sawtooth', f, t, t + 0.4, [[t, 0.13 * v], [t + 0.4, 0]], { filtro: 'lowpass', corte: [[t, 3000], [t + 0.4, 200]], moja: 0.7 })); });
    for (const t of [uno, dos]) soplo(t + 0.28, t + 2 * PULSO, [[t + 0.28, 0], [t + 2 * PULSO - 0.02, 0.22], [t + 2 * PULSO, 0]], { filtro: 'bandpass', corte: [[t + 0.28, 400], [t + 2 * PULSO, 3500]], q: 1.4 });      // el aire que se coge antes de cada golpe
    soplo(0.9, hasta, [[0.9, 0], [2.2, 0.06], [hasta - 0.5, 0.06], [hasta, 0]], { filtro: 'highpass', corte: 1700 }); soplo(1.3, hasta, [[1.3, 0], [1.6, 0.22], [hasta, 0]], { filtro: 'lowpass', corte: 95 });
  }
  return () => { mesa.gain.setTargetAtTime(0, ac.currentTime, 0.03); setTimeout(() => { for (const x of vivos) try { x.stop(); } catch { /* ya había acabado */ } prensa.disconnect(); }, 250); };
}
