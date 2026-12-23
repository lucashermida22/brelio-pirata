// El reloj de todo lo que se ve y se oye. Una regla: manda el sonido, que nunca se para, y la imagen le sigue.
// Si el ordenador se atasca se pierde imagen, no se retrasa: antes cada tirón se restaba solo de la imagen, y los retrasos se iban sumando hasta el final.
//   · En marcha, la imagen avanza el tiempo real que ha pasado y se corrige poco a poco con lo que está sonando de verdad (contando lo que tarda en llegar al altavoz: unos auriculares Bluetooth, más de 100 ms).
//   · Un tirón corto se salta. Uno muy largo no, para no comerse un trozo de la historia: entonces es el sonido el que vuelve a donde está la imagen (vuelve: true).
//   · Los primeros fotogramas de una escena suelen ser lentos. Hasta que van seguidos no arranca ni la imagen ni el sonido (freno).
//   · Con la pestaña tapada no hay fotogramas: se duermen los dos (sonando).
import { clamp } from './engine/math.js';

const LARGO = 1.2, SALTA = .2, ATRAS = .35, PANTALLA = .016;      // segundos. PANTALLA: lo que tarda un fotograma en verse desde que se empieza

// real: segundos desde el fotograma anterior · t: por dónde iba la imagen · oido: segundo que se está oyendo ahora (null si no suena nada que mande)
export function avanza(real, t, oido) {
  const parado = real > LARGO; if (parado) real = 1 / 60;
  if (oido === null || !Number.isFinite(oido)) return { dt: Math.min(real, SALTA), vuelve: false };
  const e = oido + PANTALLA - (t + real);
  if (e > LARGO || e < -ATRAS) return { dt: Math.min(real, .1), vuelve: true };
  if (e > SALTA) return { dt: real + e, vuelve: false };
  return { dt: real + (Math.abs(e) > .05 ? clamp(e, -.4 * real, .4 * real) : clamp(e * .12, -.1 * real, .1 * real)), vuelve: false };
}

// segundos entre que un AudioContext manda un sonido y se oye. Baila un poco de una lectura a otra: se suaviza
export function latencia(ac) {
  let v = 0; return () => { const x = clamp(ac.outputLatency || ac.baseLatency || 0, 0, .6); v = v ? v + (x - v) * .05 : x; return v; };
}

// Mientras está puesto, quien vaya a sonar se apunta y empieza al soltarlo
const cola = new Set();
export const freno = {
  puesto: false, pon() { cola.clear(); freno.puesto = true; }, tira() { cola.clear(); freno.puesto = false; },
  suelta() { if (!freno.puesto) return; freno.puesto = false; const L = [...cola]; cola.clear(); for (const f of L) f(); },
  luego(f) { if (freno.puesto) cola.add(f); else f(); }, olvida(f) { cola.delete(f); },
};

// Todo lo que suena se apunta aquí con { duerme(), despierta() }
export const sonando = new Set();
export function vigilaPestana(alVolver) {
  const f = () => { for (const s of sonando) document.hidden ? s.duerme() : s.despierta(); if (!document.hidden) alVolver(); };
  document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f);
}
