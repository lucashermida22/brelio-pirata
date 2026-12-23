// Motor de sonido de Lerelio: cada cosa que suena es una fuente con su sitio en el espacio. No sabe nada de cómo se dibuja ni de qué escena es.
//   const M = await creaMotor({ ac, grupos, reglas, eco, salida });      ac: AudioContext u OfflineAudioContext
//   await M.carga({ rugido: url, ala: [url, url, url] });                una lista es un saco: sale una distinta cada vez
//   const f = M.fuente({ grupo: 'criatura', ref: 8, ancho: 3, eco: .5 });
//   f.toca('rugido', { en, vol });                                       en: segundo del AudioContext
//   M.oyente({ pos, target }, en); f.pon({ pos, tapa }, en);             en cada fotograma, un poco por delante: en = M.ac.currentTime + .05
// Una escena con guion no llama a esto: usa pelicula.js, que además la mantiene en hora con la imagen.
//
// Camino de una fuente:  voces → lo que la tapa → aire → retraso → distancia → dos altavoces virtuales → su grupo → mesa
//                                                            └→ eco (4 convoluciones clavadas al mundo) ───────────┘
// El retraso es la distancia entre la velocidad del sonido. Al cambiar, sube o baja el tono: eso es el Doppler, sin calcularlo aparte.
// Metros, Y arriba, como las escenas. Los AudioListener son uno por contexto: aquí no se toca, se gira el mundo alrededor de un oyente quieto.
const C = 343, RETRASO_MAX = 2.5;
export const db = (x) => 10 ** (x / 20);
const pinza = (x, a, b) => Math.min(b, Math.max(a, x)), resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], largo = (a) => Math.hypot(a[0], a[1], a[2]), norma = (a) => { const l = largo(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Cómo llega una fuente a unos oídos. Sin nodos, para poder probarlo solo.
export function llega(o, pos, oido) {
  const v = resta(pos, oido.pos), d = largo(v), u = d > .01 ? [punto(v, oido.der) / d, punto(v, oido.arr) / d, -punto(v, oido.fre) / d] : [0, 0, -1];
  return {
    d, u,
    vol: (o.ref / Math.max(o.ref, d)) ** o.caida,                       // caida 1 es la física (6 dB cada vez que se dobla la distancia)
    retraso: Math.min(RETRASO_MAX, (d / C) * o.retraso),
    brillo: Math.max(-36, -.075 * d * o.aire),                          // dB por encima de 5 kHz: 7,5 cada 100 m (ISO 9613, 20 °C y 70 % de humedad, hacia 8 kHz)
    abre: Math.atan2(o.ancho, Math.max(d, .1)),                         // medio ángulo que ocupa: de lejos es un punto, encima te rodea
  };
}
export function oidos({ pos, target }) {
  const fre = norma(resta(target, pos)), der = norma(Math.abs(fre[1]) > .999 ? [1, 0, 0] : cruz(fre, [0, 1, 0])); return { pos, fre, der, arr: cruz(der, fre) };
}
const gira = (u, a) => { const c = Math.cos(a), s = Math.sin(a); return [u[0] * c - u[2] * s, u[1], u[0] * s + u[2] * c]; };

export async function creaMotor({ ac, destino = ac.destination, grupos = ['ambiente', 'efectos', 'criatura', 'musica'], reglas = [], eco = null, salida = 'altavoces', ganancia = 0, techo = -1.2 }) {
  const cajas = new Map(), G = {}, fuentes = new Set(), nodos = []; let cascos = salida === 'auriculares', oido = oidos({ pos: [0, 0, 0], target: [0, 0, -1] }), nivel = {};
  const nudo = (n) => { nodos.push(n); return n; }, gan = (v = 1) => { const g = ac.createGain(); g.gain.value = v; return g; };

  // al día una vez cada 128 muestras (2,7 ms) en vez de en cada una: no se oye y cuesta la tercera parte
  const lentos = (...L) => { for (const x of L) try { x.automationRate = 'k-rate'; } catch { /* este navegador no deja */ } };

  // ---------- mesa: aparta unos grupos cuando mandan otros y pone el techo ----------
  const todos = [...grupos, 'eco']; let mesa;
  try {
    await ac.audioWorklet.addModule(new URL('./mesa.js', import.meta.url).href);
    mesa = nudo(new AudioWorkletNode(ac, 'mesa', { numberOfInputs: todos.length, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { grupos: todos, reglas, techo, ganancia } }));
    mesa.port.onmessage = (e) => { nivel = e.data; };
  } catch (e) { console.warn('[sonido] sin mesa propia', e.message || e); mesa = null; }
  const fin = nudo(gan(mesa ? 1 : db(ganancia))); if (mesa) mesa.connect(fin); else { const k = nudo(ac.createDynamicsCompressor()); k.threshold.value = -6; k.ratio.value = 12; k.attack.value = .002; fin.connect(k); k.connect(destino); }
  if (mesa) fin.connect(destino);
  todos.forEach((n, i) => { G[n] = nudo(gan()); if (mesa) G[n].connect(mesa, 0, i); else G[n].connect(fin); });

  // ---------- altavoz virtual: una dirección respecto a la cabeza ----------
  function altavoz(sale) {
    const p = ac.createPanner(); p.panningModel = cascos ? 'HRTF' : 'equalpower'; p.distanceModel = 'linear'; p.rolloffFactor = 0; p.channelCount = 1; p.channelCountMode = 'explicit'; p.connect(sale); lentos(p.positionX, p.positionY, p.positionZ);
    // con altavoces solo cuenta cuánto cae a un lado: si no, algo que pasa por encima saltaría de golpe de izquierda a derecha
    return { p, mira(u, pone) { const w = cascos ? u : [pinza(u[0], -1, 1), 0, -Math.sqrt(Math.max(1e-4, 1 - u[0] * u[0]))]; pone(p.positionX, w[0]); pone(p.positionY, w[1]); pone(p.positionZ, w[2]); }, modo() { p.panningModel = cascos ? 'HRTF' : 'equalpower'; } };
  }

  // ---------- eco: cuatro respuestas (norte −Z, este +X, sur +Z, oeste −X) que no giran con la cabeza ----------
  // uno por zona: eco = { valle: { urls }, bosque: { dura, brillo } }. Cambiar de zona cierra la entrada, no la salida: la cola del sitio anterior se apaga sola, también en un corte
  const MUNDO = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]], entraEco = nudo(gan()), paredes = [], zonas = {}, ECOS = !eco ? {} : eco.urls || eco.dura ? { unica: eco } : eco, primera = Object.keys(ECOS)[0];
  entraEco.channelCount = 1; entraEco.channelCountMode = 'explicit';
  await Promise.all(Object.entries(ECOS).map(async ([zona, eco]) => {
    const L = eco.urls ? (await Promise.all(eco.urls.map(abre))).flatMap((b) => Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i))) : ecoInventado(ac.sampleRate, eco);
    const frec = ac.sampleRate, puerta = nudo(gan(zona === primera ? 1 : 0)), nivelEco = nudo(gan(db(eco.vol ?? 0))); zonas[zona] = puerta; entraEco.connect(puerta).connect(nivelEco); MUNDO.forEach((dir, i) => { const b = ac.createBuffer(1, L[i].length, frec), c = nudo(ac.createConvolver()), a = altavoz(G.eco); b.copyToChannel(L[i], 0); c.normalize = false; c.buffer = b; nivelEco.connect(c); c.connect(a.p); nodos.push(a.p); paredes.push({ dir, a }); });
  }));

  async function abre(u) { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return ac.decodeAudioData(await r.arrayBuffer()); }
  const pone = (en, rampa) => (p, v) => (rampa ? p.linearRampToValueAtTime(v, en) : p.setValueAtTime(v, en));

  function fuente(op = {}) {
    const o = { grupo: grupos[0], ref: 5, caida: .85, aire: 1, retraso: 1, ancho: 0, eco: .3, vol: 0, plana: false, zona: null, ...op }, entra = gan(db(o.vol)), voces = new Set(), n = [entra]; let puesta = false, alta = [], tapa, aire, ret, dis, env;
    entra.channelCount = 2; entra.channelCountMode = 'explicit';
    if (o.plana) { dis = gan(); entra.connect(dis).connect(G[o.grupo]); n.push(dis); }      // música, rótulos, ambientes de fondo: sin sitio
    else {
      tapa = ac.createBiquadFilter(); tapa.type = 'lowpass'; tapa.frequency.value = 20000; tapa.Q.value = -3; aire = ac.createBiquadFilter(); aire.type = 'highshelf'; aire.frequency.value = 5000; lentos(tapa.frequency, aire.gain);
      ret = ac.createDelay(RETRASO_MAX + .1); dis = gan(0); env = gan(0); const parte = ac.createChannelSplitter(2); entra.connect(tapa).connect(aire).connect(ret).connect(dis).connect(parte);
      alta = [altavoz(G[o.grupo]), altavoz(G[o.grupo])]; alta.forEach((a, i) => parte.connect(a.p, i)); if (eco && o.eco) ret.connect(env).connect(entraEco); n.push(tapa, aire, ret, dis, env, parte, alta[0].p, alta[1].p);
    }
    const f = {
      o, entra, voces, alta,
      // tapa: 0 nada delante, 1 una pared. Lo tapado pierde agudos antes que volumen, y en el eco se nota menos
      pon({ pos, tapa: q = 0, vol = 1 } = {}, en, rampa = true) {
        const P = pone(en, rampa && puesta), nueva = !puesta; puesta = true; if (o.plana) { if (!f.salta) return P(dis.gain, vol); if (nueva) dis.gain.setValueAtTime(0, f.salta - .006); dis.gain.linearRampToValueAtTime(vol, f.salta + .006); f.salta = 0; return; } const x = llega(o, pos, oido); q = pinza(q, 0, 1);
        P(tapa.frequency, 20000 * (.018 ** q)); P(aire.gain, x.brillo - (cascos ? 0 : 2.5 * Math.max(0, x.u[2]))); P(ret.delayTime, x.retraso); const D = x.vol * vol * db(-9 * q) * .5, E = o.eco * vol * db(-5 * q) * Math.sqrt(x.vol) * .5;
        if (f.salta) { const a = f.salta; f.salta = 0; for (const [p, v] of [[dis.gain, D], [env.gain, E]]) { p.setValueAtTime(0, a); p.linearRampToValueAtTime(v, a + .006); } } else { P(dis.gain, D); P(env.gain, E); }
        alta[0].mira(gira(x.u, -x.abre), P); alta[1].mira(gira(x.u, x.abre), P);
      },
      // corte de cámara: todo salta de sitio en «en», con un silencio de 12 ms para que el salto no cruja ni haga Doppler. Lo que no tiene sitio no se calla: pasa de un volumen a otro
      corta(en) { if (o.plana) { f.salta = en + .006; return; } if (puesta) { dis.gain.linearRampToValueAtTime(0, en); env?.gain.linearRampToValueAtTime(0, en); } f.salta = en + .006; },
      // en: cuándo (segundo del contexto) · desde: por dónde de la toma · vel: velocidad · vol: dB · bucle: true, o [de, a] en segundos de la toma · azar: cuánto cambia cada vez, de 0 a 1
      toca(que, { en = ac.currentTime, desde = 0, vel = 1, vol = 0, bucle = null, dura = 0, entra: sube = .004, sale = .03, azar = 0 } = {}) {
        const b = typeof que === 'string' ? saca(que) : que; if (!b) return null; const s = ac.createBufferSource(), g = gan(0); s.buffer = b; if (bucle) { s.loop = true; if (Array.isArray(bucle)) [s.loopStart, s.loopEnd] = bucle; } const k = vel * 2 ** ((Math.random() - .5) * azar * .5), a = db(vol + (Math.random() - .5) * azar * 5);
        s.playbackRate.value = k; s.connect(g); g.connect(entra); g.gain.setValueAtTime(0, en); g.gain.linearRampToValueAtTime(a, en + sube); s.start(en, bucle ? s.loopStart + desde % ((s.loopEnd || b.duration) - s.loopStart) : desde);
        const v = { s, g, k, a, calla(t = ac.currentTime, f_ = sale) { if (t >= en + sube) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(a, t); } /* sin este punto, la bajada empezaría al nacer la voz y no en t */ else if (g.gain.cancelAndHoldAtTime) g.gain.cancelAndHoldAtTime(t); else { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(a, t); } g.gain.linearRampToValueAtTime(0, t + f_); try { s.stop(t + f_ + .01); } catch { /* ya parada */ } } };
        if (dura) v.calla(en + Math.max(sube, dura - sale)); voces.add(v); s.onended = () => { voces.delete(v); g.disconnect(); }; return v;
      },
      quita() { for (const v of voces) { try { v.s.stop(); } catch { /* ya */ } } n.forEach((x) => x.disconnect()); fuentes.delete(f); },
    };
    fuentes.add(f); return f;
  }

  // saco: salen todas antes de repetir, y nunca la misma dos veces seguidas
  function saca(que) {
    const c = cajas.get(que); if (!c) { console.warn('[sonido] no está', que); return null; } if (c.L.length === 1) return c.L[0];
    if (!c.quedan.length) { c.quedan = c.L.map((_, i) => i).sort(() => Math.random() - .5); if (c.quedan[0] === c.ult) c.quedan.push(c.quedan.shift()); } c.ult = c.quedan.shift(); return c.L[c.ult];
  }
  const M = {
    ac, grupos: G, fuente, saca, niveles: () => nivel, get cuantas() { return fuentes.size; }, get cascos() { return cascos; },
    async carga(tomas) { await Promise.all(Object.entries(tomas).map(async ([k, u]) => { const L = (await Promise.all([u].flat().map((x) => abre(x).catch((e) => { console.warn('[sonido] falta', k, e.message || e); return null; })))).filter(Boolean); if (L.length) cajas.set(k, { L, quedan: [], ult: -1 }); })); },
    toma: (k) => cajas.get(k)?.L, oyente(cam, en, rampa = true) { oido = oidos(cam); const P = pone(en, rampa); for (const { dir, a } of paredes) a.mira([punto(dir, oido.der), punto(dir, oido.arr), -punto(dir, oido.fre)], P); },
    // en qué sitio estamos: { valle: .3, bosque: .7 }. Lo que no se nombra vale 0
    zona(z, en = ac.currentTime, rampa = true) { const P = pone(en, rampa); for (const k in zonas) P(zonas[k].gain, Math.sqrt(z[k] ?? 0)); },
    salida(cual) { cascos = cual === 'auriculares'; for (const f of fuentes) f.alta.forEach((a) => a.modo()); for (const w of paredes) w.a.modo(); },
    grupo(n, vol, en = ac.currentTime) { G[n].gain.cancelScheduledValues(en); G[n].gain.setTargetAtTime(vol, en, .02); },
    fuera() { for (const f of [...fuentes]) f.quita(); nodos.forEach((n) => n.disconnect()); cajas.clear(); },
  };
  return M;
}

// Eco sin medir, para quien no tenga el suyo: rebotes sueltos y una cola que pierde agudos. dura: segundos hasta −60 dB · primero: segundo del primer rebote · brillo: 0 a 1
function ecoInventado(frec, { dura = 2, primero = .03, brillo = .5, sueltos = 10 }) {
  return [0, 1, 2, 3].map(() => {
    const n = Math.ceil(frec * dura), x = new Float32Array(n); let y = 0;
    for (let i = Math.floor(primero * frec); i < n; i++) { const t = i / n; y += ((Math.random() * 2 - 1) - y) * Math.min(1, (.08 + .8 * brillo) * (1 - .8 * t)); x[i] = y * 10 ** (-3 * t) * .05; }
    for (let k = 0; k < sueltos; k++) { const t = primero * (1 + 6 * Math.random() ** 1.5); if (t < dura) x[Math.floor(t * frec)] += (Math.random() < .5 ? -1 : 1) * .3 * 10 ** (-3 * t / dura) * primero / t; }
    return x;
  });
}
