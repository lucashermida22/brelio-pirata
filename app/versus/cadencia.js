// Tope de fotogramas: 60 por segundo como mucho, vaya a lo que vaya la pantalla. Un monitor de 360 Hz pedía 360 y ponía la tarjeta gráfica al límite para nada.
// Se pinta una de cada N pasadas de la pantalla, siempre la misma N, para que el movimiento salga parejo: 120 Hz → 60, 144 → 48, 165 → 55, 240 y 360 → 60. Hasta 75 Hz se pintan todas.
// Solo decide si toca pintar: el tiempo de la animación lo sigue poniendo quien la mueve, con lo que ha pasado de verdad, así que ni la velocidad ni el sonido cambian.
//   const toca = cadencia();   const cuadro = (now) => { raf = requestAnimationFrame(cuadro); if (!toca(now)) return; … }
//   toca.sobra: ms que se espera a propósito por encima de los 16,7 de una pantalla normal. Se le quitan a quien mida lo que tarda en dibujar, que esperar no es ir lento
const CADA = 1000 / 60, LIBRE = 1000 / 76;

export function cadencia() {
  const L = []; let antes = 0, pantalla = 0, sigue = 0, n = 0;
  // Lo que tarda la pantalla en refrescarse: el cuarto más corto de lo medido y, con eso, la media de todo contando cuántas pasadas caben en cada hueco (al dibujar se pierde alguna).
  // Si sale un múltiplo de lo que ya se sabía es la misma pantalla, que ahora va cargada
  const mide = () => {
    const q = [...L].sort((a, b) => a - b)[L.length >> 2]; let t = 0, c = 0; for (const d of L) { const k = Math.round(d / q); if (k) { t += d; c += k; } } const v = t / c, k = Math.round(v / pantalla);
    if (!pantalla || k < 2 && Math.abs(v - pantalla) > pantalla * .04 || k > 1 && Math.abs(v / k - pantalla) > pantalla * .04) pantalla = v;
  };
  const toca = (now) => {
    const d = now - antes; antes = now; if (d > 1 && d < 100) { L.push(d); if (L.length > 48) L.shift(); if (L.length === 6 || !(++n % 24)) mide(); }
    if (!pantalla || pantalla > LIBRE) { toca.sobra = 0; return true; }
    const paso = Math.ceil(CADA / pantalla - .06) * pantalla; toca.sobra = Math.max(0, paso - CADA);
    if (now < sigue - pantalla / 2) return false;
    sigue = now + paso; return true;
  };
  toca.sobra = 0; return toca;
}
