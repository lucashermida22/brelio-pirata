// Resolución según lo que tarda cada fotograma: dos piezas pequeñas que comparten los motores (gl.js, titanes/motor.js y
// selecciones/calidad.js).

// ¿Sirve de algo bajar la resolución? Un iPhone en modo de ahorro va a 30 fps clavados pinte lo que pinte, y hay escenas que
// esperan al procesador y no a la tarjeta: ahí bajar píxeles solo emborrona. Se pregunta antes de cada bajada:
//   undefined → adelante, baja · número → no ha servido: vuelve a esta escala · null → no toques nada (ya se probó hace poco)
export function testigo(espera = 6e4) {
  let ref = null, hasta = 0;
  return {
    mira(media, escala, now, fondo = false) {
      if (now < hasta) return null;
      if (!ref) { ref = { media, escala }; return undefined; }
      if ((fondo || escala <= ref.escala * .65) && escala < ref.escala && media > ref.media * .9) { const e = ref.escala; ref = null; hasta = now + espera; return e; }
      return undefined;
    },
    bien() { ref = null; },
  };
}

// Resolución adaptativa de gl.js: media de ~1 s. Por encima de 22 ms baja un escalón. Una pantalla de 60 Hz nunca baja de 16,7 ms, así
// que no se ve si sobra margen: si va clavada, se prueba un escalón más y, si se atasca, se deshace y no se insiste en un minuto.
//   pon(escala) la aplica · alFondo() se llama una vez si ni con el mínimo basta
export function crearRitmo({ max, min, pon, alFondo = () => {} }) {
  const VENTANA = 1000, T = testigo(); let pr = max, ini = 0, n = 0, suma = 0, salta = 2, bien = 0, rapido = 0, prueba = 0, veto = 0, fondo = false;
  const cambia = (s, espera) => { pr = s; salta = espera; bien = rapido = 0; pon(pr); };
  return (ft, now) => {
    if (ft > 250) { salta = Math.max(salta, 1); return; }     // pestaña oculta o parón: no cuenta
    if (!ini) ini = now;
    suma += ft; n++;
    if (now - ini < VENTANA) return;
    const media = suma / n; suma = 0; n = 0; ini = now;
    if (salta > 0) { salta--; return; }
    if (prueba && media > 19) { const s = prueba; prueba = 0; veto = now + 6e4; return cambia(s, 2); }
    prueba = 0;
    if (media > 22) {
      bien = rapido = 0; if (pr <= min + .01 && fondo) return;
      const q = T.mira(media, pr, now, pr <= min + .01);
      if (q === null) return;
      if (q !== undefined) return cambia(q, 2);
      if (pr > min + .01) cambia(Math.max(min, +(pr * .85).toFixed(2)), 2);
      else { fondo = true; salta = 2; alFondo(); }
      return;
    }
    if (media < 17.5) T.bien();
    if (pr >= max - .01) return;
    if (media < 12) { if (++rapido >= 4) cambia(Math.min(max, +(pr / .85).toFixed(2)), 3); return; }      // pantallas de 90 o 120 Hz: se ve el margen
    rapido = 0; bien = media < 17.5 ? bien + 1 : 0;
    if (bien >= 4 && now > veto) { const s = pr; cambia(Math.min(max, +(pr / .85).toFixed(2)), 1); prueba = s; }
  };
}
