// El pulso contra Mati: rótulos, dedos, teclas y sonido. Las reglas están en pulso-reglas.js y lo que se ve detrás, en pulso-mesa.js.
import './pulso.css';
import { $ } from '../util.js';
import { urlOf } from '../media.js';
import { contextoComun, trackGain } from '../volume.js';
import { pulso, ASALTOS, DIANA } from './pulso-reglas.js';

export const SONIDOS = ['chuleta/pulso-musica.mp3', 'chuleta/pulso-voces.mp3'];
const VOZ = { ya: [0, 1.8], eso: [2.78, 1.75], sarrio: [5.46, 1.35], cartera: [7.72, 2.25], nariz: [10.8, 2.55], warudo: [14.18, 1.4], casa: [16.4, 2.05], imposible: [19.3, 1.7], pena: [21.88, 3.0] };      // [segundo, lo que dura] en pulso-voces.mp3
const GUARDA = 'chuleta-pulso', MANIAS = [['sarrio', '¡Mira, un sarrio!'], ['cartera', '¡Que se te ha caído la cartera!'], ['nariz', '¡Espera, que me pica la nariz!']];
const PICA = ['¿Eso es todo?', 'Mi abuela aprieta más', 'Avísame cuando empieces', '¿Es una caricia?', 'Con dos dedos te gano'], SUFRE = ['Eh, eh, eh', '¡Me resbala la mano!', '¡Tienes las manos sudadas!', '¡Que llevo muleta!'], PIERDE = ['¡A casa!', 'Ni con las dos manos', 'Te ha faltado un bocata', 'Vuelve cuando hagas pesas'];
const azar = (L) => L[Math.floor(Math.random() * L.length)], clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Asaltos ganados: 0 no ha ganado ninguno … 3 todos */
export const ganados = () => { try { return clamp(+localStorage.getItem(GUARDA) || 0, 0, 3); } catch { return memo; } };
let memo = 0; const apunta = (n) => { memo = Math.max(memo, n); try { localStorage.setItem(GUARDA, Math.max(ganados(), n)); } catch { /* sin almacén, dura lo que la visita */ } };
export const regala = (asalto) => apunta(asalto + 1);

const HTML = `<div class="pu-marcador"><b></b><div class="pu-barra"><i></i><span>MATI</span><span>TÚ</span></div></div>
<p class="pu-dice" aria-live="polite"></p><div class="pu-grito"></div><div class="pu-diana" hidden><i></i></div>
<div class="pu-pie"><div class="pu-mando"><kbd>Espacio</kbd><span></span></div><div class="pu-fin" hidden><button type="button" class="pu-otra">Revancha</button><button type="button" class="pu-pena">Me rindo, dámela</button></div></div>`;

/** Empieza el asalto en el diálogo `d`, sobre la escena `S`. alGanar(asalto) se llama cuando Mati ha perdido (o le has dado pena) */
export function empieza(d, S, asalto, buf, alGanar) {
  const c = document.createElement('div'); c.className = 'pu'; c.dataset.asalto = asalto; c.innerHTML = HTML; d.append(c); d.classList.add('en-pulso'); d.tabIndex = -1; d.focus({ preventScroll: true });
  const tactil = matchMedia('(pointer: coarse)').matches, dice = $('.pu-dice', c), grito = $('.pu-grito', c), diana = $('.pu-diana', c), aro = $('i', diana), barra = $('.pu-barra i', c), fin = $('.pu-fin', c), mando = $('.pu-mando', c);
  $('.pu-marcador b', c).textContent = `Asalto ${asalto + 1} · ${ASALTOS[asalto].titulo}`; $('span', mando).textContent = tactil ? '¡Machaca la pantalla con dos dedos!' : 'Machaca el espacio, dos teclas a la vez o el ratón'; if (tactil) $('kbd', mando).remove();
  let P, fase = 'cuenta', tf = 0, flojo = 0, golpe = 0, flash = 0, viva = true, charla = 0, giro = 0;

  // ---- sonido ----
  const x = contextoComun(), M = x && buf ? x.createGain() : null, V = x && buf ? x.createGain() : null; let mus = null; if (M) { M.connect(x.destination); trackGain(M, .5); V.connect(x.destination); trackGain(V, 1); }
  const filtro = x && buf ? x.createBiquadFilter() : null; if (filtro) { filtro.type = 'lowpass'; filtro.frequency.value = 20000; filtro.connect(M); }
  const musica = () => { if (!filtro || !buf[0]) return; mus?.stop(); mus = x.createBufferSource(); mus.buffer = buf[0]; mus.loop = true; mus.loopStart = .222; mus.loopEnd = .222 + 57; mus.connect(filtro); mus.start(0, .222); mus.playbackRate.value = 1 + asalto * .04; };
  let hablando = null; const voz = (k) => { if (!V || !buf[1]) return; try { hablando?.stop(); } catch { /* ya había acabado */ } hablando = x.createBufferSource(); hablando.buffer = buf[1]; hablando.connect(V); hablando.start(0, ...VOZ[k]); };
  // golpes hechos al vuelo: un tono que cae y, si hace falta, ruido
  let ruido = null; if (V) { ruido = x.createBuffer(1, x.sampleRate * .5, x.sampleRate); const q = ruido.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1; }
  function toc(f0, f1, dur, g, sucio = 0) { if (!V) return; const t = x.currentTime, o = x.createOscillator(), a = x.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(a).connect(V); o.start(t); o.stop(t + dur); if (sucio) { const n = x.createBufferSource(), b = x.createGain(); n.buffer = ruido; b.gain.setValueAtTime(sucio, t); b.gain.exponentialRampToValueAtTime(.001, t + dur); n.connect(b).connect(V); n.start(t); n.stop(t + dur); } }

  const di = (s, seg = 1.6) => { dice.textContent = s; dice.classList.toggle('si', !!s); charla = seg; };
  const grita = (s, clase = '') => { grito.textContent = s; grito.className = 'pu-grito ' + clase; if (s) { void grito.offsetWidth; grito.classList.add('si'); } };
  function cuenta() { P = pulso(asalto, { flojo }); fase = 'cuenta'; tf = 0; fin.hidden = true; mando.hidden = false; mando.classList.remove('ya', 'no'); diana.hidden = true; c.classList.remove('para', 'gana', 'pierde'); if (filtro) filtro.frequency.value = 20000; di(asalto === 2 ? 'Ahora sin el freno de mano' : flojo ? 'Venga, va, que hoy tengo tiempo' : 'Si me ganas, te la doy', 1.4); grita('Preparados…'); voz('ya'); musica(); d.focus({ preventScroll: true }); }

  const QUE = {
    pica: () => { const [k, s] = azar(MANIAS); voz(k); di(s, 1.7); grita('¡Quieto!', 'rojo'); },
    picado: () => { grita('¡Has picado!', 'rojo'); toc(220, 60, .4, .5, .2); flash = .25; }, ojo: () => { grita('No cuela', 'verde'); toc(500, 900, .15, .25); },
    clava: () => { grita('Un golpe. En el aro', 'fino'); diana.hidden = false; diana.className = 'pu-diana'; }, clavado: () => { grita('¡Clavado!', 'verde'); diana.classList.add('bien'); toc(160, 40, .5, .9, .5); flash = .5; golpe = 2.5; di(azar(SUFRE)); }, fallo: () => { grita('¡Fuera!', 'rojo'); diana.classList.add('mal'); toc(200, 90, .25, .35); },
    para: () => { voz('warudo'); c.classList.add('para'); grita('Tiempo parado. ¡Carga!', 'fino'); flash = .6; filtro?.frequency.setTargetAtTime(220, x.currentTime, .05); }, sigue: () => { c.classList.remove('para'); grita(`¡${P.guardados} de golpe!`, 'verde'); flash = .7; golpe = 3; toc(140, 30, .7, 1, .6); filtro?.frequency.setTargetAtTime(20000, x.currentTime, .05); },
    aprieta: () => { voz('eso'); di('¿Ya? ¿Eso es todo?', 1.8); grita('¡Aguanta!', 'rojo'); },
    gana: () => acaba(true), pierde: () => acaba(false),
  };
  function acaba(bien) {
    fase = 'fin'; tf = 0; diana.hidden = true; mando.hidden = true; c.classList.remove('para'); c.classList.add(bien ? 'gana' : 'pierde'); flash = .9; golpe = 5; toc(120, 28, .9, 1, .9); navigator.vibrate?.(bien ? [60, 40, 160] : 220); filtro?.frequency.setTargetAtTime(bien ? 20000 : 500, x.currentTime, .1);
    if (bien) { apunta(asalto + 1); voz('imposible'); grita('¡Ganas!', 'verde'); di('¿Qué? ¡Imposible!', 3); } else { flojo++; voz('casa'); grita('A la mesa', 'rojo'); di(azar(PIERDE), 4); }
  }
  function toca() {
    if (fase === 'fin' && P.fin === 'pierde' && tf > .9) return cuenta(); if (fase !== 'pelea') return; const m = P.momento?.tipo; if (!P.toca()) return;
    if (m === 'tiempo') { golpe = .6; toc(700 + P.guardados * 40, 500, .07, .22); grita(`× ${P.guardados}`, 'fino'); } else if (!m) { golpe = Math.min(2, golpe + .8); giro = !giro; toc(giro ? 190 : 230, 90, .07, .30, .08); navigator.vibrate?.(8); }
  }
  function sigue() { if (!viva) return; termina(); alGanar(asalto); }

  // ---- cada fotograma lo pide la escena ----
  S.pelea((dt) => {
    if (!viva) return null; tf += dt; golpe *= Math.exp(-dt * 11); flash *= Math.exp(-dt * 9); if (charla > 0 && (charla -= dt) <= 0) di('');
    if (fase === 'cuenta' && tf > 1.36) { fase = 'pelea'; grita('¡Ya!', 'verde'); }
    if (fase === 'pelea') {
      for (const q of P.paso(Math.min(dt, .05))) QUE[q](); const m = P.momento;
      if (m?.tipo === 'clava') aro.style.transform = `scale(${Math.max(.2, 1 + 2.6 * (1 - m.t / ((DIANA[0] + DIANA[1]) / 2)))})`; else if (!diana.hidden && fase === 'pelea') { diana.hidden = true; }
      if (!charla && !m && Math.random() < dt * .22) di(azar(P.x < 0 ? PICA : SUFRE));
      mando.classList.toggle('no', m?.tipo === 'quieto'); mando.classList.toggle('ya', P.t > 3.5);
    }
    if (fase === 'fin') { if (P.fin === 'gana' && tf > 1.9) sigue(); else if (P.fin === 'pierde' && fin.hidden && tf > .9) { fin.hidden = false; $('.pu-pena', c).hidden = flojo < 2; } }
    barra.style.transform = `scaleX(${clamp((P.x + 1) / 2)})`;
    return { x: P.x, v: P.v, golpe, flash: Math.min(.85, flash), asalto, tipo: P.momento?.tipo, fin: P.fin, tf, vivo: fase === 'pelea', gigante: asalto === 2 && (fase !== 'cuenta' || tf > .5), mira: P.momento?.tipo === 'quieto' ? -.7 : 0 };
  });

  // ---- manos: cada dedo y cada tecla cuentan; dejarla apretada, no ----
  const pulsa = (e) => { if (e.target.closest('button')) return; e.preventDefault(); toca(); };
  const tecla = (e) => { if (e.key === 'Escape' || e.key === 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return; if (fase === 'fin' && e.target.closest?.('button')) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) toca(); };
  d.addEventListener('pointerdown', pulsa); d.addEventListener('keydown', tecla, true);
  $('.pu-otra', c).addEventListener('click', cuenta); $('.pu-pena', c).addEventListener('click', () => { apunta(asalto + 1); voz('pena'); di('Anda, toma. Que me das pena', 3); grita(''); fin.hidden = true; setTimeout(sigue, 2300); });
  function termina() { if (!viva) return; viva = false; d.removeEventListener('pointerdown', pulsa); d.removeEventListener('keydown', tecla, true); d.classList.remove('en-pulso'); c.remove(); if (M) { M.gain.setTargetAtTime(0, x.currentTime, .12); mus?.stop(x.currentTime + .8); setTimeout(() => { M.disconnect(); V.disconnect(); }, 2500); } }
  cuenta(); if (import.meta.env.DEV) window.__pulso = { get P() { return P; }, get fase() { return fase; }, toca };
  return termina;
}
