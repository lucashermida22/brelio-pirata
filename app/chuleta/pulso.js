// El pulso contra Mati: machaca lo que sea unos cinco segundos y te da la chuleta. No se puede perder: si vas lento, afloja. Lo que se ve detrás está en pulso-mesa.js.
import './pulso.css';
import { $ } from '../util.js';
import { contextoComun, trackGain } from '../volume.js';

export const SONIDOS = ['chuleta/pulso.mp3', 'chuleta/pulso-voz.mp3'];
const VOZ = { eso: [0, 1.8], imposible: [2.2, 1.7] }, BUCLE = [.222, 15.422];      // [segundo, lo que dura] en pulso-voz.mp3; ocho compases de pulso.mp3
const SUFRE = ['Eh, eh, eh', '¡Me resbala la mano!', '¡Tienes las manos sudadas!', '¡Que llevo muleta!'];
const GOLPE = .045, TIRA = .10, PACIENCIA = 3;      // lo que avanza cada toque, lo que empuja Mati por segundo y cuándo empieza a aflojar

// ya se la ha ganado (o la ha saltado): la próxima vez entra directo
const GUARDA = 'chuleta-ganada'; let memo = false;
export const ganada = () => { try { return !!localStorage.getItem(GUARDA); } catch { return memo; } };
export const apunta = () => { memo = true; try { localStorage.setItem(GUARDA, '1'); } catch { /* sin almacén, dura lo que la visita */ } };

/** Empieza el pulso en el diálogo `d`, sobre la escena `S`. alGanar() se llama con Mati ya en la mesa. Devuelve cómo quitarlo */
export function empieza(d, S, buf, alGanar) {
  const c = document.createElement('div'), tactil = matchMedia('(pointer: coarse)').matches; c.className = 'pu'; d.append(c); d.classList.add('en-pulso'); d.focus({ preventScroll: true });
  c.innerHTML = `<div class="pu-barra"><i></i></div><p class="pu-dice" aria-live="polite"></p><p class="pu-grito">${tactil ? '¡Machaca la pantalla!' : '¡Machaca lo que sea!'}</p>`;
  const dice = $('.pu-dice', c), grito = $('.pu-grito', c), barra = $('i', c); let p = 0, t = 0, tf = -1, golpe = 0, flash = 0, viva = true, sufre = false, giro = false;

  // sonido: música en bucle, dos frases y golpes hechos al vuelo
  const x = contextoComun(), sale = x ? x.createGain() : null; let mus = null; if (sale) { sale.connect(x.destination); trackGain(sale, .9); }
  if (sale && buf[0]) { const g = x.createGain(); g.gain.value = .55; mus = x.createBufferSource(); mus.buffer = buf[0]; mus.loop = true; [mus.loopStart, mus.loopEnd] = BUCLE; mus.connect(g).connect(sale); mus.start(0, BUCLE[0]); }
  const voz = (k) => { if (!sale || !buf[1]) return; const n = x.createBufferSource(); n.buffer = buf[1]; n.connect(sale); n.start(0, ...VOZ[k]); };
  const toc = (f0, f1, dur, v) => { if (!sale) return; const a = x.currentTime, o = x.createOscillator(), g = x.createGain(); o.frequency.setValueAtTime(f0, a); o.frequency.exponentialRampToValueAtTime(f1, a + dur); g.gain.setValueAtTime(v, a); g.gain.exponentialRampToValueAtTime(.001, a + dur); o.connect(g).connect(sale); o.start(a); o.stop(a + dur); };

  const di = (s) => { dice.textContent = s; dice.classList.add('si'); }; di('¿Eso es todo?'); voz('eso');
  function toca() {
    if (tf >= 0) return; p = Math.min(1, p + GOLPE * (1 + .5 * Math.max(0, t - PACIENCIA))); golpe = Math.min(2, golpe + .8); giro = !giro; toc(giro ? 190 : 230, 90, .07, .3); navigator.vibrate?.(8);
    if (p > .5 && !sufre) { sufre = true; di(SUFRE[Math.floor(Math.random() * SUFRE.length)]); }
    if (p >= 1) { tf = 0; flash = .9; golpe = 5; apunta(); toc(120, 28, .9, 1); voz('imposible'); navigator.vibrate?.([60, 40, 160]); di('¿Qué? ¡Imposible!'); grito.textContent = '¡Ganas!'; grito.className = 'pu-grito gana'; }
  }

  // cada fotograma lo pide la escena
  S.pelea((dt) => {
    if (!viva) return null; t += dt; golpe *= Math.exp(-dt * 11); flash *= Math.exp(-dt * 9);
    if (tf < 0) p = Math.max(-.2, p - (t < PACIENCIA ? TIRA * dt : 0)); else if ((tf += dt) > 1.1) { quita(); alGanar(); return null; }
    barra.style.transform = `scaleX(${(p + .2) / 1.2})`; return { x: p, golpe, flash: Math.min(.85, flash), gana: tf >= 0, tf };
  });

  // cada dedo y cada tecla cuentan; dejarla apretada, no
  const pulsa = (e) => { if (e.target.closest('button')) return; e.preventDefault(); toca(); };
  const tecla = (e) => { if (e.key === 'Escape' || e.key === 'Tab' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('button')) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) toca(); };
  d.addEventListener('pointerdown', pulsa); d.addEventListener('keydown', tecla, true);
  function quita() { if (!viva) return; viva = false; d.removeEventListener('pointerdown', pulsa); d.removeEventListener('keydown', tecla, true); d.classList.remove('en-pulso'); c.remove(); if (sale) { sale.gain.setTargetAtTime(0, x.currentTime, .12); mus?.stop(x.currentTime + .8); setTimeout(() => sale.disconnect(), 2500); } }
  if (import.meta.env.DEV) window.__pulso = { get p() { return p; }, get t() { return t; }, get gana() { return tf >= 0; } };
  return quita;
}
