// El pulso contra Mati: machaca lo que sea unos cinco segundos y te da la chuleta. No se puede perder: si vas lento, afloja. Lo que se ve detrás está en pulso-mesa.js.
// La revancha (`bis`), por los secretos, es igual pero aprieta más y se puede perder: vuelve a empezar sola, y con cada derrota afloja un poco.
import './pulso.css';
import { $ } from '../util.js';
import { contextoComun, trackGain } from '../volume.js';

export const SONIDOS = ['chuleta/pulso.mp3', 'chuleta/pulso-voz.mp3'];
const VOZ = { eso: [0, 1.8], imposible: [2.2, 1.7] }, BUCLE = [.222, 15.422];      // [segundo, lo que dura] en pulso-voz.mp3; ocho compases de pulso.mp3
const SUFRE = ['Eh, eh, eh', '¡Me resbala la mano!', '¡Tienes las manos sudadas!', '¡Que llevo muleta!'];
const GOLPE = .045, TIRA = .10, PACIENCIA = 3;      // lo que avanza cada toque, lo que empuja Mati por segundo y cuándo empieza a aflojar
const BIS = { golpe: .042, tira: .11, aguanta: 10, aprieta: .05, afloja: .8 };      // en la revancha: a los 10 s aprieta cada vez más, para que no se eternice

// ya se la ha ganado (o la ha saltado): la próxima vez entra directo
const memo = {}, marca = (clave) => [() => { try { return !!localStorage.getItem(clave); } catch { return !!memo[clave]; } }, () => { memo[clave] = true; try { localStorage.setItem(clave, '1'); } catch { /* sin almacén, dura lo que la visita */ } }];
export const [ganada, apunta] = marca('chuleta-ganada'), [sabida, apuntaTodo] = marca('chuleta-secretos');      // la segunda, con la revancha

/** Empieza el pulso en el diálogo `d`, sobre la escena `S`. alGanar() se llama con Mati ya en la mesa. Devuelve cómo quitarlo */
export function empieza(d, S, buf, alGanar, bis = false) {
  const c = document.createElement('div'), tactil = matchMedia('(pointer: coarse)').matches, MACHACA = tactil ? '¡Machaca la pantalla!' : '¡Machaca lo que sea!'; c.className = 'pu'; d.append(c); d.classList.add('en-pulso'); d.focus({ preventScroll: true });
  c.innerHTML = `<div class="pu-barra"><i></i></div><p class="pu-dice" aria-live="polite"></p><p class="pu-grito">${MACHACA}</p>`;
  const dice = $('.pu-dice', c), grito = $('.pu-grito', c), barra = $('i', c); let p = 0, t = 0, tf = -1, golpe = 0, flash = 0, viva = true, sufre = false, giro = false, cae = -1, veces = 0;      // cae: segundos desde que pierdes; veces: las que has perdido

  // sonido: música en bucle, dos frases y golpes hechos al vuelo
  const x = contextoComun(), sale = x ? x.createGain() : null; let mus = null; if (sale) { sale.connect(x.destination); trackGain(sale, .9); }
  if (sale && buf[0]) { const g = x.createGain(); g.gain.value = .55; mus = x.createBufferSource(); mus.buffer = buf[0]; mus.loop = true; [mus.loopStart, mus.loopEnd] = BUCLE; mus.connect(g).connect(sale); mus.start(0, BUCLE[0]); }
  const voz = (k) => { if (!sale || !buf[1]) return; const n = x.createBufferSource(); n.buffer = buf[1]; n.connect(sale); n.start(0, ...VOZ[k]); };
  const toc = (f0, f1, dur, v) => { if (!sale) return; const a = x.currentTime, o = x.createOscillator(), g = x.createGain(); o.frequency.setValueAtTime(f0, a); o.frequency.exponentialRampToValueAtTime(f1, a + dur); g.gain.setValueAtTime(v, a); g.gain.exponentialRampToValueAtTime(.001, a + dur); o.connect(g).connect(sale); o.start(a); o.stop(a + dur); };

  const di = (s) => { dice.textContent = s; dice.classList.add('si'); }; if (bis) di('¿Otra vez tú?'); else { di('¿Eso es todo?'); voz('eso'); }
  function toca() {
    if (tf >= 0 || cae >= 0) return; p = Math.min(1, p + (bis ? BIS.golpe : GOLPE * (1 + .5 * Math.max(0, t - PACIENCIA)))); golpe = Math.min(2, golpe + .8); giro = !giro; toc(giro ? 190 : 230, 90, .07, .3); navigator.vibrate?.(8);
    if (p > .5 && !sufre) { sufre = true; di(SUFRE[Math.floor(Math.random() * SUFRE.length)]); }
    if (p >= 1) { tf = 0; flash = .9; golpe = 5; if (bis) apuntaTodo(); else apunta(); toc(120, 28, .9, 1); voz('imposible'); navigator.vibrate?.([60, 40, 160]); di('¿Qué? ¡Imposible!'); grito.textContent = '¡Ganas!'; grito.className = 'pu-grito gana'; }
  }

  function pierde() { cae = 0; veces++; golpe = 4; toc(120, 28, .9, 1); voz('eso'); di('¿Eso es todo?'); dice.classList.add('izq'); grito.textContent = '¡Casi!'; }
  function repite() { cae = -1; p = t = 0; sufre = false; dice.classList.remove('izq'); di('Venga, otra'); grito.textContent = MACHACA; }

  // cada fotograma lo pide la escena
  S.pelea((dt) => {
    if (!viva) return null; t += dt; golpe *= Math.exp(-dt * 11); flash *= Math.exp(-dt * 9);
    if (cae >= 0) { p = Math.max(-1, p - dt * 4); if ((cae += dt) > 1.5) repite(); }
    else if (tf < 0 && bis) { p -= (BIS.tira + BIS.aprieta * Math.max(0, t - BIS.aguanta)) * BIS.afloja ** veces * dt; if (p <= -.2) pierde(); }
    else if (tf < 0) p = Math.max(-.2, p - (t < PACIENCIA ? TIRA * dt : 0)); else if ((tf += dt) > 1.1) { quita(); alGanar(); return null; }
    barra.style.transform = `scaleX(${Math.max(0, p + .2) / 1.2})`; return { x: p, golpe, flash: Math.min(.85, flash), gana: tf >= 0, tf, bis };
  });

  // cada dedo y cada tecla cuentan; dejarla apretada, no
  const pulsa = (e) => { if (e.target.closest('button')) return; e.preventDefault(); toca(); };
  const tecla = (e) => { if (e.key === 'Escape' || e.key === 'Tab' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('button')) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) toca(); };
  d.addEventListener('pointerdown', pulsa); d.addEventListener('keydown', tecla, true);
  function quita() { if (!viva) return; viva = false; d.removeEventListener('pointerdown', pulsa); d.removeEventListener('keydown', tecla, true); d.classList.remove('en-pulso'); c.remove(); if (sale) { sale.gain.setTargetAtTime(0, x.currentTime, .12); mus?.stop(x.currentTime + .8); setTimeout(() => sale.disconnect(), 2500); } }
  if (import.meta.env.DEV) window.__pulso = { get p() { return p; }, get t() { return t; }, get gana() { return tf >= 0; }, get veces() { return veces; }, bis };
  return quita;
}
