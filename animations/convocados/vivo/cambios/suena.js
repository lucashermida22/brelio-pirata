// El sonido de cada cambio, hecho al momento con Web Audio: no hay ficheros. El sonido va siempre un poco por delante de la imagen: lo que viene se oye antes de verse.
//   const para = suena(ac, salida, 'gota', cero, { desde, hasta });   cero: segundo de ac en que cae el corte. para() lo corta todo
import { PULSO } from '../../alvaro/tiempos.js';
import { GOLPES } from './bombo.js';
import { SALTA } from './gota.js';

let ruido = null, cola = null;
/** Hace el soplo y el eco una vez, que es lo que tarda. Si se llama al cargar, el primer sonido no da tirón. */
export function prepara(hz = 48000) {
  if (ruido?.sampleRate === hz) return; const uno = (canales, segundos, f) => { const b = new AudioBuffer({ numberOfChannels: canales, length: Math.floor(hz * segundos), sampleRate: hz }); for (let c = 0; c < canales; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * f(i / d.length); } return b; };
  ruido = uno(1, 3, () => 1); cola = uno(2, 2.8, (x) => (1 - x) ** 3.2);
}
const azar = (i) => { const s = Math.sin(i * 91.7 + 13.1) * 43758.5; return s - Math.floor(s); };

export function suena(ac, salida, cual, cero, { desde, hasta }) {
  prepara(ac.sampleRate);
  const vivos = [], mesa = ac.createGain(), prensa = ac.createDynamicsCompressor(); mesa.gain.value = 0.8; mesa.connect(prensa).connect(salida);
  const sala = ac.createConvolver(), eco = ac.createGain(); sala.buffer = cola; eco.gain.value = 0.28; eco.connect(sala).connect(mesa);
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
    // el dragón rompe el agua: golpe grave, la cortina que sube y las gotas, que se van quedando sin tiempo
    tono('sine', [[SALTA - 0.02, 105], [SALTA + 0.4, 36]], SALTA - 0.02, SALTA + 0.5, [[SALTA - 0.02, 0], [SALTA, 0.8], [SALTA + 0.5, 0]]); soplo(SALTA - 0.03, -1.7, [[SALTA - 0.03, 0], [SALTA + 0.03, 0.55], [SALTA + 0.3, 0.24], [-1.7, 0]], { filtro: 'lowpass', corte: [[SALTA, 6500], [SALTA + 0.4, 2400], [-1.7, 130]], moja: 0.6 });
    for (let i = 0; i < 9; i++) { const t = SALTA + 0.22 + 0.085 * i; nota(t, (900 + 1300 * azar(i + 2)) * (1 - 0.06 * i), 0.05, 0.5, { lado: azar(i + 40) * 1.6 - 0.8 }); }
    nota(-2.12, 1318.5, 0.16, 2.4); tono('sine', 1318.5, -2.1, 0, [[-2.1, 0], [-1.2, 0.022], [-0.4, 0.05], [0, 0]], { moja: 0.9 }); nota(-1.72, 659.3, 0.07, 1.4);
    // la gota se cuadra: clac de bloque
    for (const [t, v] of [[-1.05, 0.12], [-0.76, 0.4]]) { tono('square', [[t, 320], [t + 0.05, 120]], t, t + 0.09, [[t, v * 0.5], [t + 0.09, 0]], { filtro: 'lowpass', corte: 1500 }); soplo(t, t + 0.05, [[t, v], [t + 0.05, 0]], { filtro: 'bandpass', corte: 900, q: 1.5 }); }
    soplo(-0.9, 0.35, [[-0.9, 0], [-0.05, 0.55], [0.12, 0.25], [0.35, 0]], { filtro: 'bandpass', corte: [[-0.9, 160], [0, 2600], [0.35, 500]], q: 1.1 }); tono('sine', [[-0.05, 95], [0.9, 34]], -0.05, 1, [[-0.05, 0], [0, 0.6], [1, 0]]);
    // al otro lado sigue parado; el tiempo coge carrerilla y cae el agua
    soplo(0.7, 1.45, [[0.7, 0], [1.38, 0.25], [1.45, 0]], { filtro: 'bandpass', corte: [[0.7, 200], [1.45, 3800]], q: 2 }); soplo(1.4, 2.6, [[1.4, 0], [1.44, 0.42], [1.75, 0.14], [2.6, 0]], { filtro: 'lowpass', corte: [[1.4, 7000], [2.6, 700]] });
    [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => nota(1.42 + i * 0.11, f, 0.13, 1.5, { lado: (i - 2) * 0.25 })); soplo(1.3, hasta, [[1.3, 0], [2.2, 0.018], [hasta - 0.4, 0.018], [hasta, 0]], { filtro: 'bandpass', corte: 3200, q: 0.5 });
  } else if (cual === 'campana') {
    // el aletazo, el vacío de estar del revés, y el agua que acaba siendo arena
    soplo(desde, 0.35, [[desde, 0], [desde + 0.6, 0.16], [-1.3, 0.16], [-0.35, 0.05], [0.35, 0]], { filtro: 'lowpass', corte: [[desde, 3800], [-1.2, 3800], [0.1, 260]] });
    for (const [t, v] of [[-1.62, 0.5], [0.95, 0.3]]) { soplo(t - 0.12, t + 0.45, [[t - 0.12, 0], [t, v], [t + 0.45, 0]], { filtro: 'lowpass', corte: [[t - 0.12, 180], [t, 1100], [t + 0.45, 120]] }); tono('sine', [[t, 80], [t + 0.4, 34]], t, t + 0.42, [[t, 0], [t + 0.02, v], [t + 0.42, 0]], { moja: 0.2 }); }
    for (const l of [-0.8, 0.8]) soplo(-1.2, 1.3, [[-1.2, 0], [l < 0 ? -0.25 : 0.2, 0.42], [1.3, 0]], { filtro: 'bandpass', corte: [[-1.2, 220], [0, 1900], [1.3, 240]], q: 1.3, lado: l });
    tono('sine', [[-1.3, 420], [0, 150], [1.3, 60]], -1.3, 1.3, [[-1.3, 0], [-0.1, 0.10], [1.3, 0]], { moja: 0.6 }); tono('sine', [[-0.05, 70], [1.2, 30]], -0.05, 1.3, [[-0.05, 0], [0.02, 0.65], [1.3, 0]]);
    soplo(-0.15, hasta, [[-0.15, 0], [0.8, 0.16], [hasta - 0.5, 0.07], [hasta, 0]], { filtro: 'bandpass', corte: [[-0.15, 5200], [hasta, 3000]], q: 0.6, lado: 0.3 }); nota(1.55, 293.7, 0.10, 2.2); nota(1.75, 440, 0.07, 2.2, { lado: 0.4 });
  } else if (cual === 'grano') {
    // el viento se va tapando según nos pegamos, dentro del cristal solo hay un zumbido limpio, y al salir ya es de noche
    soplo(desde, 0.2, [[desde, 0], [desde + 0.5, 0.13], [-2.2, 0.13], [0.2, 0]], { filtro: 'lowpass', corte: [[desde, 2600], [-2.2, 2600], [-0.2, 180]] }); nota(-2.12, 2637, 0.09, 1.8);
    for (const [f, l, v] of [[196, -0.5, 0.07], [293.7, 0.5, 0.06], [440, 0, 0.05], [587.3, 0.3, 0.035]]) { tono('sine', [[-1.8, f * 0.94], [0, f], [2.4, f]], -1.8, 2.4, [[-1.8, 0], [-0.1, v], [0.5, v], [2.4, 0]], { lado: l, moja: 0.9 }); tono('triangle', f * 2.005, -0.9, 1.6, [[-0.9, 0], [0, v * 0.35], [1.6, 0]], { lado: -l, moja: 0.9 }); }
    for (let i = 0; i < 16; i++) { const t = -1.5 + 2.6 * (i / 15); nota(t, [1174.7, 1318.5, 1568, 1760, 2349, 2637][Math.floor(azar(i + 3) * 6)], 0.018 + 0.018 * azar(i + 9), 1.0, { lado: azar(i + 30) * 1.8 - 0.9 }); }
    tono('sine', [[-0.25, 62], [1.1, 38]], -0.25, 1.2, [[-0.25, 0], [0.05, 0.42], [1.2, 0]]); soplo(0.4, 2.5, [[0.4, 0], [1.2, 0.09], [2.5, 0]], { filtro: 'bandpass', corte: [[0.4, 500], [2.5, 1500]], q: 2.4 });
    [587.3, 698.5, 880].forEach((f, i) => nota(1.7 + i * 0.28, f, 0.10, 1.8, { lado: (i - 1) * 0.4 })); soplo(0.9, hasta, [[0.9, 0], [2.2, 0.028], [hasta - 0.4, 0.028], [hasta, 0]], { filtro: 'lowpass', corte: 900 });
  } else if (cual === 'suelo') {
    // se hunde el suelo, el aire de la caída, cada capa que pasa suena a lo suyo, el portal y el golpe seco de llegar
    soplo(desde, -0.6, [[desde, 0], [desde + 0.4, 0.04], [-1.4, 0.04], [-0.6, 0]], { filtro: 'bandpass', corte: 2600, q: 0.6 }); for (let i = 0; i < 7; i++) { const t = -1.4 + i * 0.085, v = 0.30 - i * 0.025; soplo(t, t + 0.12, [[t, v], [t + 0.12, 0]], { filtro: 'lowpass', corte: 900 - i * 70, lado: azar(i) - 0.5 }); tono('sine', [[t, 120], [t + 0.12, 48]], t, t + 0.14, [[t, 0], [t + 0.004, v], [t + 0.14, 0]]); }
    for (const t of [-1.55, -0.95, -0.42]) soplo(t - 0.1, t + 0.35, [[t - 0.1, 0], [t, 0.42], [t + 0.35, 0]], { filtro: 'lowpass', corte: [[t - 0.1, 180], [t, 1000], [t + 0.35, 120]] });      // el dragón, que va delante
    for (const l of [-0.7, 0.7]) soplo(-1.0, 0.7, [[-1, 0], [0.45, 0.42], [0.62, 0.34], [0.7, 0]], { filtro: 'bandpass', corte: [[-1, 200], [0.62, 2600]], q: 1, lado: l });
    for (let i = 0; i < 12; i++) { const x = i / 11, t = -0.6 + 1.2 * Math.sqrt(x); soplo(t, t + 0.05, [[t, 0.16], [t + 0.05, 0]], { filtro: 'bandpass', corte: 1700 - 900 * x, q: 1.4, lado: i % 2 ? 0.7 : -0.7 }); }
    tono('sine', [[-0.05, 180], [0.2, 520], [0.6, 90]], -0.05, 0.62, [[-0.05, 0], [0.18, 0.16], [0.62, 0]], { moja: 0.9 }); tono('sawtooth', [[-0.05, 90], [0.6, 45]], -0.05, 0.62, [[-0.05, 0], [0.2, 0.12], [0.62, 0]], { filtro: 'lowpass', corte: [[-0.05, 300], [0.2, 1800], [0.6, 200]], moja: 0.8 });
    bombo(0.62, 0.55, 34); bombo(1.35, 0.95, 28); soplo(1.35, 1.8, [[1.35, 0.4], [1.45, 0.12], [1.8, 0]], { filtro: 'lowpass', corte: 700, moja: 0.8 });
    for (const [f, v] of [[41.2, 0.16], [61.7, 0.08], [58.3, 0.05]]) tono('triangle', f, 0.5, hasta, [[0.5, 0], [1.8, v], [hasta - 0.5, v], [hasta, 0]], { moja: 0.7 }); for (let i = 0; i < 6; i++) { const t = 1.7 + i * 0.32 + 0.15 * azar(i); if (t < hasta - 0.2) soplo(t, t + 0.03, [[t, 0.06], [t + 0.03, 0]], { filtro: 'bandpass', corte: 1500, q: 3, lado: azar(i + 4) - 0.5 }); }
  } else if (cual === 'latigazo') {
    // pasos corriendo, el latigazo de lado a lado, y los pájaros que ya se oyen antes de frenar
    for (const [f, v] of [[41.2, 0.13], [61.7, 0.07]]) tono('triangle', f, desde, 0.05, [[desde, 0], [desde + 0.4, v], [-0.2, v], [0.05, 0]], { moja: 0.7 }); [-1.05, -0.83, -0.63, -0.45].forEach((t, i) => soplo(t, t + 0.07, [[t, 0.24], [t + 0.07, 0]], { filtro: 'lowpass', corte: 950, lado: i * 0.25 }));
    for (const [l, d] of [[0.9, -0.06], [0, 0], [-0.9, 0.07]]) soplo(-0.5 + d, 0.55 + d, [[-0.5 + d, 0], [-0.02 + d, 0.60], [0.12 + d, 0.22], [0.55 + d, 0]], { filtro: 'bandpass', corte: [[-0.5 + d, 260], [d, 3400], [0.55 + d, 380]], q: 1.2, lado: l }); tono('sine', [[-0.03, 110], [0.35, 38]], -0.03, 0.4, [[-0.03, 0], [0.01, 0.6], [0.4, 0]]);
    tono('sine', [[-0.35, 160], [0, 480], [0.35, 120]], -0.35, 0.35, [[-0.35, 0], [0, 0.18], [0.35, 0]], { moja: 0.9 }); tono('sawtooth', [[-0.3, 80], [0.3, 50]], -0.3, 0.3, [[-0.3, 0], [0, 0.14], [0.3, 0]], { filtro: 'lowpass', corte: [[-0.3, 250], [0, 1900], [0.3, 220]], moja: 0.8 });      // el portal, al cruzarlo
    for (let i = 0; i < 9; i++) { const t = -0.02 + i * 0.27 + 0.12 * azar(i), f = 2300 + 1500 * azar(i + 5); tono('sine', [[t, f], [t + 0.05, f * 1.25], [t + 0.12, f * 0.92]], t, t + 0.13, [[t, 0], [t + 0.02, 0.045], [t + 0.13, 0]], { lado: azar(i + 11) * 1.8 - 0.9, moja: 0.6 }); }
    soplo(0, hasta, [[0, 0], [0.9, 0.03], [hasta - 0.4, 0.03], [hasta, 0]], { filtro: 'bandpass', corte: 3200, q: 0.5 }); [392, 493.9, 587.3, 784].forEach((f, i) => nota(0.55 + i * 0.16, f, 0.12, 1.5, { lado: (i - 1.5) * 0.3 }));
  } else if (cual === 'bokeh') {
    const P = -1.5; soplo(desde, P, [[desde, 0], [desde + 0.5, 0.03], [P, 0.03]], { filtro: 'bandpass', corte: 3200, q: 0.5 }); [523.3, 587.3, 659.3, 784].forEach((f, i) => nota(desde + 0.45 + i * 0.36, f, 0.09, 0.9));
    bombo(P, 1, 30); soplo(P, P + 1, [[P, 0.7], [P + 0.12, 0.25], [P + 1, 0]], { filtro: 'lowpass', corte: [[P, 5000], [P + 1, 120]] });
    // el pitido del oído, y dentro de él nacen el motor y la lluvia
    tono('sine', [[P, 3400], [0.7, 2900]], P + 0.03, 0.7, [[P + 0.03, 0], [P + 0.2, 0.045], [-0.4, 0.03], [0.7, 0]], { moja: 0.2 });
    for (let i = 0; i < 20; i++) { const t = -0.55 + 1.05 * (i / 19) ** 0.8 + 0.05 * azar(i); nota(t, [587.3, 659.3, 784, 880, 1174.7, 1318.5, 1568][Math.floor(azar(i + 7) * 7)], 0.035 + 0.02 * azar(i + 3), 1.1, { lado: azar(i + 20) * 1.6 - 0.8 }); }
    for (const [f, v] of [[46, 0.24], [69, 0.12], [92.5, 0.11]]) tono('sawtooth', [[-0.8, f * 0.7], [0.8, f], [hasta, f * 1.12]], -0.8, hasta, [[-0.8, 0], [0.9, v], [hasta - 0.5, v], [hasta, 0]], { filtro: 'lowpass', corte: [[-0.8, 80], [0.6, 160], [1.9, 620]], moja: 0.1 });
    soplo(-0.2, hasta, [[-0.2, 0], [1.6, 0.05], [hasta - 0.5, 0.05], [hasta, 0]], { filtro: 'highpass', corte: 2200 });
  } else if (cual === 'orbita') {
    // sube y sube, las nubes lo tapan, y de golpe no hay aire: se corta todo y queda el espacio
    for (const l of [-0.7, 0.7]) soplo(desde, 0.35, [[desde, 0], [-1.4, 0.10], [-0.2, 0.55], [0.1, 0.30], [0.35, 0]], { filtro: 'bandpass', corte: [[desde, 260], [-0.2, 3000], [0.35, 200]], q: 0.9, lado: l });
    for (const f of [110, 164.8, 220]) tono('sawtooth', [[-1.6, f * 0.5], [0.05, f * 2]], -1.6, 0.12, [[-1.6, 0], [-0.1, 0.10], [0.12, 0]], { filtro: 'lowpass', corte: [[-1.6, 300], [-0.1, 2600], [0.12, 120]], moja: 0.8 });
    soplo(-0.9, 0.2, [[-0.9, 0], [-0.45, 0.28], [0.2, 0]], { filtro: 'lowpass', corte: 600 }); tono('sine', [[-0.1, 80], [1.4, 27]], -0.1, 1.4, [[-0.1, 0], [-0.04, 0.6], [1.4, 0]], { moja: 0.5 });
    for (const [f, v, l] of [[73.4, 0.05, -0.3], [110, 0.035, 0.3], [440, 0.012, 0]]) tono('sine', f, 0.5, hasta, [[0.5, 0], [1.6, v], [hasta - 0.6, v], [hasta, 0]], { lado: l, moja: 0.9 }); nota(1.25, 880, 0.045, 1.6, { lado: 0.4 });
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

// El sonido de las transiciones durante la película: cada una se pone en marcha un poco antes de que se vea. Si se para o se salta, se corta y se retoma por donde toque
const ANTES = 1.4, DESPUES = 1;
export function sonidoDePasos(TRAMOS, dura, { ac, volumen, retraso }) {
  const L = TRAMOS.flatMap((T, i) => { const d = dura(T); return d && d.antes + d.tras > 0 && T.zona && TRAMOS[i - 1]?.zona ? [{ cual: T.cambio[0], corte: T.de, desde: -d.antes - ANTES, hasta: d.tras + DESPUES }] : []; });
  const salida = volumen(ac.createGain(), 0.9), puestos = new Map(); salida.connect(ac.destination); prepara(ac.sampleRate); let ult = null;
  const calla = () => { for (const p of puestos.values()) p(); puestos.clear(); ult = null; };
  return {
    paso(t) { if (ult !== null && Math.abs(t - ult) > 0.4) calla(); ult = t; for (const p of L) { const s = t - p.corte, va = s >= p.desde && s < p.hasta; if (va && !puestos.has(p)) puestos.set(p, suena(ac, salida, p.cual, ac.currentTime - s - retraso(), p)); else if (!va && puestos.has(p)) { puestos.get(p)(); puestos.delete(p); } } },
    calla, fuera() { calla(); setTimeout(() => salida.disconnect(), 300); },
  };
}
