// Calidad automática: ajusta la resolución interna a lo que tarda en dibujar este ordenador.
// Baja si va lento, en un corte de plano (donde no se nota) o enseguida si va muy mal. Tres cosas que conviene saber:
//   · Los tirones de montar una escena no cuentan: ocurren una vez y no dicen nada de lo que cuesta dibujarla.
//   · Una pantalla de 60 Hz nunca baja de 16,7 ms, así que no se ve cuánto margen queda. Para recuperar lo bajado se prueba:
//     se sube un escalón en un corte y, si en unos fotogramas se atasca, se deja como estaba y no se vuelve a probar en un minuto.
//   · Lo que se recupera así nunca pasa de la resolución de partida.
export function createCalidad(E) {
  const tope = E.scale; let media = 16, nf = 0, plano = '', antes = 0, espera = 0;
  const pon = (s) => { E.setScale(s); nf = 0; };
  // real: ms desde el fotograma anterior · corte: cualquier valor que cambie en cada corte · cargando: se está montando una escena
  return (real, corte, cargando) => {
    const nuevo = corte !== plano; plano = corte; espera -= real; if (cargando) { nf = 0; return; }
    if (real < 200) { media += (Math.min(real, media * 2) - media) * .06; nf++; }      // un tirón suelto pesa poco; ir lento de verdad se nota en unos diez fotogramas
    if (antes) { if (nf > 6 && media > 19) { pon(antes); antes = 0; media = 16.7; espera = 6e4; return; } if (nf > 90) antes = 0; }
    if (nf <= 25 || !(nuevo || (nf > 40 && media > 30))) return;
    if (media > 19) { if (E.scale <= .5 && media > 26) { E.recorta(.6); nf = 0; } else pon(E.scale * (media > 28 ? .72 : .86)); media = Math.min(media, 24); antes = 0; espera = 2e4; }
    else if (media < 13.5 && E.scale < 1) pon(E.scale * 1.1);
    else if (media < 17.5 && E.scale < tope && espera <= 0) { const s = E.scale; pon(Math.min(tope, s * 1.18)); antes = s; }
  };
}
