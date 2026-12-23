// Sonido de «Noche de Selecciones»: música, ambientes, efectos y narrador en un solo AudioContext.
//
//   const au = createAudio(ctx, { F, paises, larga, win }); await au.load();
//     F: lo que devuelve formacion() · paises: países o códigos en el orden de los equipos · gana: índice del que gana
//   au.plan({ F, larga }) si se cambia de versión corta a larga (o al revés) con la película en marcha
//   au.at(t)            cada fotograma, con el segundo de la entrada: himno, ambientes, túnel y golpes fijos
//   au.win(t)           lo mismo para la repetición del ganador: gol, canción de victoria y fiesta
//   au.play('carta')    un efecto suelto · au.heli({ dist, pan, vel })  helicóptero continuo con doppler
//
// Los nombres, duraciones y puntos de bucle están en mapa.js (lo escribe tools/sonido.py). Las músicas son ficheros
// sueltos: para cambiar una basta con dejar otro mp3 con el mismo nombre (de himno.mp3 y victoria.mp3 hay dos versiones, y se
// reconoce por la duración cuál está puesta: ver CANCION). Cada selección tiene las suyas, con su código
// (es, ar, br…): entrada-es.mp3 suena con sus fichas, himno-es.mp3 en la versión larga y salida-es.mp3 si gana. La que
// falte se salta: sigue el himno de la noche o, si gana, suena victoria.mp3.
import { trackGain } from '../../../app/volume.js';
import { latencia, freno, sonando } from '../reloj.js';
import { MAPA } from './mapa.js';
import { SINTONIAS } from './mapa-sintonias.js';

MAPA.tiras.sintonias = 1; Object.assign(MAPA.sonidos, SINTONIAS);

const CORO = 16.667, T_FILA = 21, ADELANTO = .18, PULSO = 60 / 72;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// Músicas de cada selección (tools/paises.py): todas miden lo mismo. 144 por minuto, así que caen en los cortes del himno.
const PAIS = { entrada: { dur: 6.8667, desde: .1, bucle: [.1, 6.76667] }, himno: { dur: 11.2, desde: 0, gain: 1.2 }, salida: { dur: 13.5333, desde: .1, bucle: [.1, 13.43333], gain: 1.12 } };
// Las dos canciones que trajo Joan. De la cabecera de la Champions van las cuatro últimas frases: la última cae con la salida al campo y
// las dos últimas vuelven con los fuegos del final. montaje: [segundo de la entrada, segundo de la grabación]; fin: cuando acaban las fichas.
// Si se vuelve a las nuestras (himno-propio.mp3, victoria-propia.mp3) mandan los datos de PROPIA y de mapa.js.
const CANCION = {
  himno: { dur: 22.9, gain: 1.05, bucle: [.06, 22.8], montaje: (fin) => [[0, .08], [T_FILA, .08], [fin - .12, 12.48]] },
  victoria: { dur: 52.3, gain: 1.3, estribillo: 3.607, pulso: 60 / 136, entra: .02, voz: 8, acaba: 64, canta: 104 },      // el último estribillo y el final de la canción
};
const PROPIA = { victoria: { estribillo: 3.75, pulso: 60 / 128, entra: .5, acaba: 80, canta: 32 } };      // canta: pulso en el que la grada corea sola
const ALIAS = { gol: 'publico_gol', uuuh: 'publico_uh' };

// ---- guion de la entrada: [segundo, efecto, opciones] ----
const ENTRADA = [
  [.05, 'heli_pasada', { gain: .8 }],
  [3.1, 'grafico1', { gain: .55 }],
  [6.667, 'grafico3', { gain: .8 }],                          // título, en el compás
  [8.05, 'grafico1', { gain: .5, rate: 1.12 }],
  [10, 'voz_bienvenida', {}],                                // entre dos frases del coro
  [11, 'bocina', { gain: .3, pan: -.5, reverb: .6 }],
  [12.35, 'grafico2', { gain: .45, rate: .85 }],
  [CORO - 4 * PULSO, 'subida', { gain: .7, fin: CORO }],       // acaba justo donde entra el coro
  [CORO, 'carta', { gain: 1, reverb: .5 }],
  [CORO, 'publico_gol', { gain: .65 }],
  [CORO, 'llama', { gain: .9, pan: -.6 }],
  [CORO + .01, 'llama', { gain: .9, pan: .6, rate: .94 }],
  [CORO + .15, 'cohete', { gain: .5, pan: -.4 }],
  [CORO + .4, 'cohete', { gain: .45, pan: .5, rate: 1.1 }],
  [CORO + 2 * PULSO, 'petardo1', { gain: .8, pan: -.4 }],
  [CORO + 2.5 * PULSO, 'petardo2', { gain: .7, pan: .5 }],
  [CORO + 2.6 * PULSO, 'voz_saltan', {}],
  [CORO + 3 * PULSO, 'petardo3', { gain: .7, pan: .1 }],
  [CORO + 4 * PULSO, 'llama', { gain: .7, pan: 0, rate: 1.06 }],
  [CORO + 4 * PULSO, 'petardo4', { gain: .75, pan: -.6 }],
  [CORO + 4.5 * PULSO, 'crepitar', { gain: .5, pan: .3 }],
  [CORO + 5 * PULSO, 'flashes', { gain: .4, pan: -.3 }],
  [CORO + 9 * PULSO, 'flashes', { gain: .35, pan: .4 }],
  [CORO + 16 * PULSO, 'flashes', { gain: .3, pan: -.5, rate: 1.08 }],
];
// ambientes de la entrada: [segundo, ganancia] unidos por rectas
const CAMA = {
  viento: [[0, .7], [3.3, .55], [7.6, .5], [8.4, 0]],
  ciudad: [[0, .5], [3.3, .35], [7.6, .25], [8.3, .7], [12.3, .6], [12.6, 0]],
  publico_murmullo: [[3.3, 0], [7.8, .4], [8.3, .3], [12.4, .45], [12.6, .5], [16.6, .7], [21, .55], [24, .75]],
  publico_rugido: [[16.55, 0], [16.7, .65], [19.5, .55], [23, .22], [40, .16]],
  tunel: [[12.35, 0], [12.6, .9], [16.55, 1], [16.68, 0]],
  tacos: [[12.35, 0], [12.7, .8], [16.4, .8], [16.6, 0]],
  latido: [[12.4, 0], [13.3, .5], [16.4, 1], [16.6, 0]],
  respiracion: [[12.6, 0], [13.5, .5], [16.3, .6], [16.6, 0]],
  zumbido: [[16.7, 0], [18, .1], [30, .1]],
};
const TUNEL = [[12.35, 0], [12.6, 1], [16.6, 1], [16.667, 0]];

// ---- guion de la repetición del ganador: gol a cámara lenta, podio en 2,6 y copa arriba en 5,9 ----
const RED = 1.9, COPA = 5.9;
// Si pones otra canción de victoria, dile aquí en qué segundo arranca el estribillo (cae clavado al levantar la copa) y cuánto dura un pulso.
const OTRA = { ...PROPIA.victoria, estribillo: 3.75, pulso: .5 };
const ganador = ({ pulso: P, voz = 2.5, acaba = 80, canta = 32 }) => [       // P: un pulso de la canción
  [0, 'silbato', { gain: .22, rate: .6, reverb: .7 }],
  [.4, 'balon', { gain: 1, rate: .7, reverb: .4 }],
  [.42, 'bajon', { gain: .5 }],
  [RED, 'red', { gain: 1, rate: .8 }],
  [RED + .02, 'publico_gol', { gain: 1 }],
  [RED + .05, 'voz_gol', {}],
  [2.6, 'grafico2', { gain: .5 }],
  [2.6, 'confeti', { gain: .7, pan: -.6 }],
  [3.3, 'cohete', { gain: .4, pan: .4 }],
  [COPA - 1.35, 'cohete', { gain: .5, pan: -.4, rate: 1.08 }],
  [COPA, 'carta', { gain: .8 }],
  [COPA, 'copa', { gain: .8 }],
  [COPA + .04, 'brillo', { gain: .6 }],
  [COPA, 'confeti', { gain: .9, pan: -.6 }],
  [COPA + .04, 'confeti', { gain: .9, pan: .6, rate: .95 }],
  [COPA, 'petardo1', { gain: .8, pan: .4 }],
  [COPA + 1 * P, 'petardo3', { gain: .6, pan: -.5 }],
  [COPA + voz * P, 'voz_campeones', {}],
  [COPA + 4 * P, 'petardo2', { gain: .6, pan: -.3 }],
  [COPA + 16 * P, 'petardo4', { gain: .5, pan: .6 }],
  [COPA + 16 * P, 'crepitar', { gain: .4 }],
  [COPA + canta * P, 'petardo1', { gain: .55, pan: -.5 }],     // aquí no canta nadie más: canta la grada
  [COPA + canta * P, 'campeones', { gain: .55 }],
  [COPA + 48 * P, 'petardo3', { gain: .55, pan: .3 }],         // vuelve el estribillo
  [COPA + 48 * P, 'confeti', { gain: .7, pan: -.5 }],
  [COPA + 64 * P, 'petardo2', { gain: .5, pan: .5 }],
  [COPA + acaba * P, 'petardo4', { gain: .7, pan: -.4 }],      // golpe final
  [COPA + acaba * P, 'publico_gol', { gain: .7 }],
].sort((x, y) => x[0] - y[0]);
const CAMA_G = {
  latido: [[0, .9], [RED - .1, 1], [RED, 0]],
  publico_murmullo: [[0, .5], [RED - .1, .6], [2.1, 0], [12, 0], [20, .35]],
  publico_rugido: [[RED, 0], [RED + .15, .8], [COPA, .5], [COPA + 3, .35], [20, .25]],
};
const LENTO_G = [[0, .85], [RED - .02, .85], [RED + .08, 0]];     // cámara lenta: todo sordo hasta que entra el gol

function curva(k, t) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const a = k[i - 1], b = k[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); }
  return k[k.length - 1][1];
}

export function createAudio(ctx, { ac: propio = null, F = null, paises = [], larga = !!F?.larga, adelantado = false, respira = null, win = !!ctx.win, gana: indice = ctx.opts?.winIdx ?? 0 } = {}) {
  const offline = !!propio, cod = paises.map((p) => String(p?.code || p || '').toLowerCase()), SALIDA = win && cod[indice] && cod[indice] !== 'es' ? 'salida-' + cod[indice] : null;      // España sale con victoria.mp3
  let ac = propio;
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    try { ac = new AC({ latencyHint: 'interactive', sampleRate: 44100 }); } catch (e) { try { ac = new AC(); } catch (e2) { ac = null; } }
  }
  if (!ac) return mudo();
  if (adelantado) ac.suspend().catch(() => {});                           // montado por adelantado (previa.js): no se despierta hasta start()
  const lat = offline ? () => 0 : latencia(ac);                         // lo que tarda en oírse lo que se manda ahora

  // ---------- buses ----------
  const nodo = (g = 1) => { const x = ac.createGain(); x.gain.value = g; return x; };
  const paso = (f = 20000) => { const x = ac.createBiquadFilter(); x.type = 'lowpass'; x.frequency.value = f; x.Q.value = .5; return x; };
  const maestro = nodo(); trackGain(maestro, 1); maestro.connect(ac.destination);
  const post = nodo(.84); post.connect(maestro);                       // compensa la ganancia que añade el compresor
  const lim = ac.createDynamicsCompressor();
  lim.threshold.value = -5; lim.knee.value = 4; lim.ratio.value = 16; lim.attack.value = .002; lim.release.value = .14; lim.connect(post);
  const mezcla = nodo(); mezcla.connect(lim);
  const lpMusica = paso(), lpMundo = paso(); lpMusica.connect(mezcla); lpMundo.connect(mezcla);
  const busDuck = nodo(), busVozDuck = nodo(); busDuck.connect(busVozDuck).connect(lpMusica);
  const busMusica = nodo(.8); busMusica.connect(busDuck);
  const cede = nodo(); cede.connect(busMusica);                         // el himno de la noche se calla mientras suena el de una selección
  const mundoVoz = nodo(), busMundo = nodo(); busMundo.connect(mundoVoz).connect(lpMundo);
  const busDirecto = nodo(); busDirecto.connect(mezcla);               // golpes y grafismo: sin filtro de túnel
  const busVoz = nodo(1.05); busVoz.connect(mezcla);
  const eco = ac.createConvolver(); eco.normalize = false; const ecoListo = ponEco();
  const ecoVuelta = nodo(.55); eco.connect(ecoVuelta).connect(lpMundo);

  // De una vez; o a trozos si se monta por adelantado: respira() (E.respira) suelta el hilo, y load() espera a que esté
  function ponEco() {
    const b = ac.createBuffer(2, Math.round(ac.sampleRate * 2.6), ac.sampleRate), pasos = estadio(b);
    if (!respira) { while (!pasos.next().done); eco.buffer = b; return null; }
    return (async () => { do await respira(); while (!pasos.next().done); await respira(); if (ac.state !== 'closed') eco.buffer = b; })();
  }
  function* estadio(b) {   // reverb de estadio: rebotes sueltos de las gradas + cola larga y oscura
    const sr = ac.sampleRate, L = b.length;
    let s = 20261222; const az = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2147483648 - 1;
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let y = 0, e = 0;
      for (let i = Math.round(sr * .03); i < L; i++) {
        if (!(i & 8191)) yield; const t = i / sr, k = .16 + .8 * Math.exp(-t * 2.2);            // la cola se va apagando también en agudos
        y += (az() - y) * k; d[i] = y * Math.pow(10, -3 * t / 2.4) * Math.min(1, (t - .03) / .05);
      }
      [.062, .094, .131, .178, .243].forEach((t, j) => { d[Math.round((t + c * .007 * (j % 2 ? 1 : -1)) * sr)] += .5 / (j + 1.4); });
      for (let i = 0; i < L; i++) e += d[i] * d[i];
      const g = 1 / Math.sqrt(e); for (let i = 0; i < L; i++) d[i] *= g; yield;
    }
  }

  // ---------- carga ----------
  const buf = {}, pend = {};                                           // fichero → AudioBuffer / promesa
  let desfase = {}, cerrado = false;
  // qué música de selección suena en cada rato de la entrada. ana: anacrusa, para que el tema caiga con la primera ficha y no con el plano de equipo
  const reparte = () => win || !F ? [] : [...(larga ? F.himnos || [] : []).map((q) => ({ ...q, k: 'himno' })), ...(F.bloques || []).map((q) => ({ ...q, k: 'entrada' }))]
    .filter((q) => cod[q.team]).map((q) => ({ a: q.a, b: q.b, name: q.k + '-' + cod[q.team], ana: q.k === 'entrada' ? (F.intros?.find((i) => i.a === q.a)?.b ?? q.a) - q.a : 0 })).sort((x, y) => x.a - y.a);
  let TROZOS = reparte();
  const traeTrozos = () => Promise.all([...new Set(TROZOS.map((q) => q.name))].map(trae));
  const plan = (o = {}) => { if ('F' in o) F = o.F; larga = o.larga ?? !!F?.larga; TROZOS = reparte(); if (trozo) sinTrozo(.3); return traeTrozos(); };
  const trae = (f) => pend[f] || (pend[f] = (async () => {
    try {
      const r = await fetch(ctx.url('selecciones/' + f + '.mp3'));
      if (!r.ok) throw new Error(r.status);
      const b = await new Promise(async (ok, ko) => { const p = ac.decodeAudioData(await r.arrayBuffer(), ok, ko); if (p && p.catch) p.catch(ko); });
      if (cerrado) return null;
      if (MAPA.tiras[f]) desfase[f] = marca(b) - MAPA.marca;           // cada navegador recorta el relleno del mp3 a su manera
      buf[f] = b; return b;
    } catch (e) { console.warn('Selecciones: sin sonido «' + f + '»', e.message || e); return null; }
  })());
  function marca(b) {                                                  // busca el clic de sincronía del principio de la tira
    const d = b.getChannelData(0), m = Math.min(d.length, b.sampleRate * .3 | 0); let p = 0, i0 = 0;
    for (let i = 0; i < m; i++) { const a = Math.abs(d[i]); if (a > p) { p = a; i0 = i; } }
    return p > .1 ? i0 / b.sampleRate : MAPA.marca;
  }
  const load = () => {
    if (!adelantado) despierta();
    const musica = !win ? trae('himno') : SALIDA ? trae(SALIDA).then((b) => b || trae('victoria')) : trae('victoria');
    return Promise.all([...['ambientes', 'efectos', 'narrador'].map(trae), musica, ecoListo]).then(() => {      // lo de cada selección no hace falta hasta la fila: llega detrás
      const p = traeTrozos(); if (offline) return p; p.then(() => trae('sintonias')).then(() => trae('dep'));
    });
  };

  // ---------- autoplay ----------
  let gesto = null;
  function despierta() {
    if (offline || cerrado || ac.state === 'running') return;
    const p = ac.resume && ac.resume(); if (p && p.catch) p.catch(() => {});
    if (!gesto) {
      gesto = () => { if (cerrado) return; ac.resume().then(quita, () => {}); };
      const quita = () => ['pointerdown', 'keydown', 'touchend'].forEach((e) => removeEventListener(e, gesto, true));
      ['pointerdown', 'keydown', 'touchend'].forEach((e) => addEventListener(e, gesto, true));
      quitaGesto = quita;
    }
  }
  let quitaGesto = () => {};

  // ---------- efectos ----------
  const vivos = new Set(), BUS = { mundo: busMundo, directo: busDirecto, voz: busVoz };
  function lanza(name, o = {}, cuando = ac.currentTime) {
    name = ALIAS[name] || name;
    const m = MAPA.sonidos[name], b = m && buf[m.tira];
    if (!b || cerrado) return null;
    if (vivos.size > 56 && !o.loop) return null;
    const { gain = 1, rate = 1, pan = 0, loop = false, reverb = m.eco || 0, fade = 0 } = o;
    const s = ac.createBufferSource(), g = nodo(0), ini = m.ini + (desfase[m.tira] || 0);
    s.buffer = b; s.playbackRate.value = rate; s.connect(g);
    let sale = g;
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); sale = p; }
    sale.connect(BUS[m.bus] || busMundo);
    if (reverb > 0) { const r = nodo(reverb); sale.connect(r).connect(eco); }
    let w = Math.max(ac.currentTime, cuando), sal = 0;
    if (o.fin != null) { const d = m.dur / rate; if (d > o.fin - w) sal = d - (o.fin - w); else w = o.fin - d; }   // que acabe clavado
    const dur = m.dur - sal * rate;
    g.gain.setValueAtTime(fade ? 0 : gain, w); if (fade) g.gain.linearRampToValueAtTime(gain, w + fade);
    if (loop) { s.loop = true; s.loopStart = ini; s.loopEnd = ini + m.dur; s.start(w, ini); }
    else s.start(w, ini + sal * rate, dur);
    const h = {
      s, g, name, gain: (v, f = .08) => g.gain.setTargetAtTime(v, ac.currentTime, f / 3 + .001),
      stop(f = .05) { if (h.fin) return; h.fin = true; const n = ac.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, f / 4 + .001); try { s.stop(n + f + .02); } catch (e) { /* ya parado */ } },
    };
    vivos.add(h); s.onended = () => { vivos.delete(h); g.disconnect(); sale.disconnect(); };
    if (m.tira === 'narrador' && !loop) bajoVoz(w, dur / rate);
    if (m.baja && !loop) agacha(m.baja, w, dur / rate - .3);
    return h;
  }
  const play = (name, o = {}) => {
    if (name === 'petardo') name += 1 + (Math.random() * 4 | 0);
    if (name === 'grafico') name += 1 + (Math.random() * 3 | 0);
    if (freno.puesto) { freno.luego(() => lanza(name, o, ac.currentTime + (o.delay || 0))); return null; }
    return lanza(name, o, ac.currentTime + (o.delay || 0));
  };
  function bajoVoz(w, d) {                                             // la música y la grada dejan sitio al narrador
    for (const [b, v] of [[busVozDuck, .5], [mundoVoz, .62]]) { b.gain.setTargetAtTime(v, w, .05); b.gain.setTargetAtTime(1, w + d - .1, .22); }
  }

  // ---------- ambientes en bucle ----------
  const camas = {};
  function cama(name, g, f = .06) {
    let c = camas[name];
    if (!c || c.fin) { if (g <= .001) return; c = camas[name] = lanza(name, { gain: 0, loop: true }, name === 'latido' && T0 !== null ? T0 + Math.ceil((ac.currentTime - T0) / PULSO) * PULSO : undefined); if (!c) { delete camas[name]; return; } c.v = 0; }
    if (Math.abs(c.v - g) < .004 && (g > 0 || c.v === 0)) { if (g <= .001) { c.stop(.2); delete camas[name]; } return; }
    c.v = g; c.gain(g, f * 3);
  }
  const loop = (name, gain = 1, fade = .4) => cama(name, gain, fade);

  // ---------- helicóptero ----------
  let hel = null;
  function heli(o) {
    const n = ac.currentTime;
    if (!o) { if (hel) { hel.a?.stop(.4); hel.b?.stop(.4); hel = null; } return; }
    const { dist = 100, pan = 0, vel = 0 } = o;
    if (!hel) {
      const f = paso(8000), p = ac.createStereoPanner ? ac.createStereoPanner() : nodo(), r = nodo(.25);
      f.connect(p).connect(busMundo); p.connect(r).connect(eco);
      hel = { f, p, a: lanza('heli_cerca', { gain: 0, loop: true, reverb: 0 }), b: lanza('heli_lejos', { gain: 0, loop: true, reverb: 0 }) };
      for (const h of [hel.a, hel.b]) if (h) { h.g.disconnect(); h.g.connect(f); }
    }
    const d = Math.max(2, dist), tau = .045;
    const cerca = Math.min(1.15, Math.pow(16 / (d + 6), 1.15)), lejos = .55 * Math.pow(60 / (d + 60), 1.1);
    const dop = clamp(343 / (343 - clamp(vel, -150, 150)), .6, 1.7);
    hel.a?.g.gain.setTargetAtTime(cerca, n, tau); hel.b?.g.gain.setTargetAtTime(lejos, n, tau);
    hel.a?.s.playbackRate.setTargetAtTime(dop, n, tau); hel.b?.s.playbackRate.setTargetAtTime(dop, n, tau);
    hel.f.frequency.setTargetAtTime(500 + 16000 * Math.exp(-d / 130), n, tau);   // el aire se come los agudos
    if (hel.p.pan) hel.p.pan.setTargetAtTime(clamp(pan, -1, 1) * Math.min(1, d / 14), n, tau);
    hel.visto = n;
  }

  // ---------- música ----------
  let pista = null, manual = false, vez = 0;
  function music(name, { at: desde = 0, gain = 1, fade = .04, delay = 0 } = {}, _auto = false) {
    if (!_auto) manual = true;
    const b = buf[name], w = ac.currentTime + delay;
    if (pista) { pista.stop(Math.max(.05, fade), w); pista = null; }
    if (!name) return null;
    if (!b) { const v = ++vez; trae(name).then((x) => { if (!x || cerrado || pista || v !== vez) return; if (!_auto) music(name, { at: desde + Math.max(0, ac.currentTime - w), gain, fade: Math.max(.2, fade) }); else if (acto && T0 !== null && !manual) acto.musica(ac.currentTime - T0, .2); }); return null; }
    const h = suena(name, b, desde, gain, fade, w, cede, 0, !_auto && freno.puesto); if (!h) return null;
    h.alAcabar = () => { if (pista === h) pista = null; };
    return (pista = h);
  }
  // datos de la canción que hay puesta: se reconoce por lo que dura
  const ficha = (name, b = buf[name]) => b && [CANCION[name], MAPA.musica[name] && { ...MAPA.musica[name], ...PROPIA[name] }, PAIS[name.split('-')[0]]].find((m) => m && Math.abs(b.duration - m.dur) < .15) || null;
  function suena(name, b, desde, gain, fade, w, destino, ana = 0, espera = false) {
    const nuestra = ficha(name, b), m = nuestra || {}, [ini, fin] = nuestra && m.bucle || [0, b.duration], loop = nuestra ? !!m.bucle : name !== 'dep';
    gain *= nuestra ? m.gain || 1 : igualar(b);                         // canción cambiada: se iguala el volumen y se repite entera
    const sitio = (x) => { const off = x + (nuestra && m.desde || 0) + (nuestra && ana ? fin - ini - ana : 0); return loop && off >= fin ? ini + (off - ini) % (fin - ini) : off; };
    if (sitio(desde) >= b.duration) return null;
    const h = {
      name, s: null, g: null, fin: false, w: Infinity,                 // w: instante en el que habría sonado el segundo `desde`
      arranca(x, cuando, f) {
        const s = ac.createBufferSource(), g = nodo(0), off = Math.max(0, sitio(x)); s.buffer = b; s.connect(g).connect(destino); if (loop) { s.loop = true; s.loopStart = ini; s.loopEnd = fin; }
        h.s = s; h.g = g; h.w = cuando - (x - desde); s.onended = () => { g.disconnect(); if (h.s === s) { h.fin = true; h.alAcabar?.(); } }; if (off >= b.duration) { h.fin = true; h.alAcabar?.(); return; }
        g.gain.setValueAtTime(0, cuando); g.gain.linearRampToValueAtTime(gain, cuando + Math.max(.005, f)); s.start(cuando, off);
      },
      // segundos de música que se han oído desde que entró, y llevarla a otro segundo (también contado desde que entró)
      oye: () => (h.fin || h.w === Infinity || ac.state !== 'running' ? null : ac.currentTime - lat() - h.w),
      ve(q) { if (h.fin || !h.s) return; calla(h, .05); h.arranca(desde + Math.max(0, q + lat()), ac.currentTime, .04); },
      stop(f = .3, n = ac.currentTime) { h.fin = true; freno.olvida(ya); if (h.s) calla(h, f, n); else h.alAcabar?.(); },
    }, ya = () => h.arranca(desde, Math.max(w, ac.currentTime), fade), calla = ({ s, g }, f, n = ac.currentTime) => { g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, f / 4 + .001); try { s.stop(n + f + .05); } catch (e) { /* ya parada */ } };
    if (espera) freno.luego(ya); else ya();
    return h;
  }

  // La música de cada selección entra clavada en su corte y calla al himno de la noche, que sigue corriendo por debajo y vuelve a compás.
  let trozo = null, callado = false;
  function selecciones(t) {
    if (!TROZOS.length) return;
    const u = t + ADELANTO, q = manual ? null : TROZOS.find((x) => u >= x.a && u < x.b) || null; if (q === (trozo ? trozo.q : null)) return;
    const w = T0 + (trozo && !manual && t < trozo.q.b ? trozo.q.b : q ? Math.max(q.a, t) : t), b = q && buf[q.name];
    if (trozo) { trozo.h.stop(.6, Math.max(ac.currentTime, w)); trozo = null; }
    if (b) { const x = Math.max(q.a, w - T0), h = suena(q.name, b, x - q.a, 1, x > q.a + .02 ? .15 : .012, w, busMusica, q.ana); if (h) trozo = { q, h }; }
    if (callado !== !!trozo) { callado = !!trozo; cede.gain.setTargetAtTime(callado ? 0 : 1, Math.max(ac.currentTime, w - (callado ? .03 : .06)), callado ? .07 : .05); }
  }
  function sinTrozo(f = .1) { if (trozo) trozo.h.stop(f); trozo = null; callado = false; cede.gain.cancelScheduledValues(ac.currentTime); cede.gain.setTargetAtTime(1, ac.currentTime, .03); }
  function igualar(b) {                                                // sonoridad aproximada → la de nuestras pistas
    const d = b.getChannelData(0); let e = 0, c = 0; for (let i = 0; i < d.length; i += 7) { e += d[i] * d[i]; c++; }
    return clamp(MAPA.rms / (Math.sqrt(e / c) || 1), .3, 1.4);
  }

  // ---------- mezcla ----------
  const agacha = (cuanto, n, seg) => { const p = busDuck.gain; p.cancelScheduledValues(n); p.setTargetAtTime(1 - clamp(cuanto), n, .02); p.setTargetAtTime(1, n + seg, .18); };
  const duck = (cuanto = .5, seg = .6) => agacha(cuanto, ac.currentTime, seg);
  let sordo = 0, sordoManual = false;
  function pon(v, tau) {
    if (Math.abs(v - sordo) < .003) return; sordo = v; const n = ac.currentTime;
    lpMundo.frequency.setTargetAtTime(20000 * Math.pow(420 / 20000, v), n, tau);
    lpMusica.frequency.setTargetAtTime(20000 * Math.pow(2600 / 20000, v), n, tau);
  }
  const muffle = (v) => { sordoManual = v != null; pon(clamp(v ?? 0), .05); };

  // ---------- línea de tiempo ----------
  const INTRO = { guion: ENTRADA, camas: CAMA, sordo: TUNEL, musica: ponHimno }, VICTORIA = { guion: ganador(OTRA), camas: CAMA_G, sordo: LENTO_G, musica: ponVictoria };
  let T0 = null, sig = 0, puestoEn = -9, acto = null, dormido = false, mueve = false;
  const at = (t) => marcha(INTRO, t), gana = (t) => marcha(VICTORIA, t);
  function marcha(A, t) {
    if (cerrado || dormido) return;
    if (acto !== A) {
      if (acto) stopAll(.12); acto = A;
      if (A === VICTORIA) A.guion = ganador(ficha('victoria') || OTRA);
      if (A === VICTORIA && SALIDA && buf[SALIDA]) A.guion = [...ganador({ pulso: 60 / 144 }), [COPA - 3.3, 'subida', { gain: .8, fin: COPA }]].sort((x, y) => x[0] - y[0]);
    }
    const GUION = A.guion;
    const n = ac.currentTime;
    if (!offline && ac.state !== 'running') { T0 = null; despierta(); return; }
    // arranque o salto: se recoloca todo. En marcha no hace falta: la imagen sigue a lo que se oye (reloj.js, con oye). Aquí dentro t es lo que se manda ahora, que va un poco por delante de lo que se ve
    const manda = t + lat();
    if (T0 === null || mueve || (Math.abs(n - T0 - manda) > .45 && n - puestoEn > .5)) {
      const primera = T0 === null; T0 = n - manda; puestoEn = n; sig = 0; mueve = false; t = manda;
      while (sig < GUION.length && GUION[sig][0] < t - (primera ? .25 : 0)) sig++;
      sinTrozo(.08); if (!manual) A.musica(t, primera ? .03 : .12);
    }
    t = n - T0;
    while (sig < GUION.length && GUION[sig][0] <= t + ADELANTO) {
      const [c, name, o] = GUION[sig++]; lanza(name, o.fin != null ? { ...o, fin: T0 + o.fin } : o, T0 + c);
    }
    if (A === INTRO) { montado(t); selecciones(t); }
    for (const k in A.camas) cama(k, curva(A.camas[k], t));
    if (!sordoManual) pon(curva(A.sordo, t), .02);
    if (hel && n - hel.visto > .5) heli(null);
  }
  // segundo de la película que se está oyendo (null si no suena), y que el sonido vuelva a donde está la imagen
  const oye = () => (acto && T0 !== null && !dormido && ac.state === 'running' ? ac.currentTime - lat() - T0 : null), recoloca = () => { mueve = true; };
  const cama_ = { duerme() { dormido = true; ac.suspend().catch(() => {}); }, despierta() { if (!cerrado) ac.resume().then(() => { dormido = false; }, () => { dormido = false; }); } }; if (!offline) sonando.add(cama_);
  let tramo = null;                                                    // segundo en el que empezó el trozo del himno que suena
  const montaje = () => ficha('himno')?.montaje?.(F?.tFinal ?? Infinity), toca = (M, t) => M.findLast((q) => q[0] <= t) || M[0];
  function ponHimno(t, fade) {
    const M = montaje(), q = M ? toca(M, t) : [0, 0]; tramo = q[0];
    music('himno', { at: q[1] + Math.max(0, t - q[0]), delay: Math.max(0, q[0] - t), fade }, true);
  }
  function montado(t) {                                                // cambia de trozo clavado en su segundo (o ya, si se ha cambiado de versión)
    const M = !manual && montaje(); if (!M) return;
    const q = toca(M, t + ADELANTO); if (q[0] === tramo) return;
    tramo = q[0]; const x = Math.max(q[0], t); music('himno', { at: q[1] + x - q[0], delay: x - t, fade: x > t ? .03 : .15 }, true);
  }
  function ponVictoria(t, fade) {                                      // entra bajo el grito de gol, con el estribillo clavado en la copa
    if (SALIDA && buf[SALIDA]) {                                        // o la fiesta de quien gana, que entra de golpe con la copa
      const x = Math.max(t, COPA); return void music(SALIDA, { at: x - COPA, delay: x - t, fade: x > t ? .01 : fade }, true);
    }
    const c = ficha('victoria') || OTRA, E = Math.max(RED + .25, COPA - c.estribillo), x = Math.max(t, E);
    music('victoria', { at: c.estribillo + x - COPA, delay: x - t, fade: x > t ? c.entra : fade }, true);
  }

  function stopAll(fade = .25) {
    vez++; vivos.forEach((h) => h.stop(fade)); for (const k in camas) delete camas[k];
    if (hel) hel = null; if (pista) { pista.stop(fade); pista = null; }
    sinTrozo(fade); T0 = null; acto = null; manual = false; sordoManual = false; pon(0, .02);
    for (const b of [busVozDuck, mundoVoz, busDuck]) { b.gain.cancelScheduledValues(ac.currentTime); b.gain.setTargetAtTime(1, ac.currentTime, .05); }
  }
  function close(fade = .35) {
    if (cerrado) return; stopAll(fade); cerrado = true; sonando.delete(cama_); quitaGesto();
    if (!offline) setTimeout(() => { ac.close().catch(() => {}); }, fade * 1000 + 150);
  }

  const volume = (v = 1) => mezcla.gain.setTargetAtTime(clamp(v, 0, 1.5), ac.currentTime, .05);

  return { start() { adelantado = false; despierta(); }, trae, dispose: close, volume, plan, load, at, win: gana, play, loop, heli, music, duck, muffle, stopAll, close, ac, CORO, PULSO, oye, recoloca, get pista() { return pista; }, get t0() { return T0; }, nombres: Object.keys(MAPA.sonidos) };
}

// sin Web Audio: misma interfaz, en silencio
function mudo() {
  const nada = () => null;
  return { start: nada, trae: nada, dispose: nada, volume: nada, plan: nada, load: async () => {}, at: nada, win: nada, play: nada, loop: nada, heli: nada, music: nada, duck: nada, muffle: nada, stopAll: nada, close: nada, oye: nada, recoloca: nada, pista: null, ac: null, CORO, PULSO, t0: null, nombres: [] };
}
