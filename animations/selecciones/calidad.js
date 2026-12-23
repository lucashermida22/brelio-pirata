import { testigo } from '../../app/versus/ritmo.js';

// Calidad automática: ajusta la resolución interna a lo que tarda en dibujar este ordenador.
// Baja si va lento, en un corte de plano (donde no se nota) o enseguida si va muy mal. Cosas que conviene saber:
//   · Los tirones de montar una escena no cuentan: ocurren una vez y no dicen nada de lo que cuesta dibujarla. Tampoco los dos o tres fotogramas largos que da el propio cambio de resolución.
//   · Unos cuantos fotogramas perdidos sueltos tampoco: en cada corte se juzga la media del plano entero, no lo último que ha pasado. Y un plano algo pesado no basta: hacen falta dos seguidos,
//     porque cuando se sabe que lo era ya ha terminado, y emborronar los siguientes no lo arregla.
//   · Una pantalla de 60 Hz nunca baja de 16,7 ms, así que no se ve cuánto margen queda. Para recuperar lo bajado se prueba:
//     se sube un escalón en un corte y, si en el medio segundo siguiente se atasca, se deja como estaba y se tarda cada vez más en volver a probar (20 s, 40 s, 80 s…).
//     Después de una bajada normal se prueba antes (4 s, 8 s y, como mucho, 12 s): si no, dos planos pesados dejan borroso el resto de una escena larga.
//   · Se parte bajo y se sube probando, no al revés: así un monitor grande acaba nítido si la gráfica puede, y un equipo justo no arranca a tirones.
//   · Si bajar no acelera nada (iPhone en ahorro de batería: 30 fps fijos), se vuelve a la nitidez de antes: testigo(), en ritmo.js.
// tope: hasta dónde se puede subir. En un móvil, la resolución de partida, para no calentarlo
export function createCalidad(E, tope = 1) {
  const util = testigo(); let reloj = 0;
  let media = 16, suma = 0, n = 0, plano = '', antes = 0, espera = 0, castigo = 2e4, pausa = 4e3, flojos = 0;      // media: lo de ahora mismo · suma / n: el plano, o la prueba en marcha
  const cuenta = () => { suma = 0; n = 0; }, pon = (s) => { E.setScale(s); suma = 0; n = -3; };
  // real: ms desde el fotograma anterior · corte: cualquier valor que cambie en cada corte · cargando: se está montando una escena
  return (real, corte, cargando) => {
    const nuevo = corte !== plano; plano = corte; espera -= real; reloj += real; if (cargando) { cuenta(); return; }
    if (real < 200 && ++n > 0) { const r = Math.min(real, media * 2); media += (r - media) * .06; suma += r; }      // un tirón suelto pesa poco; ir lento de verdad se nota en unos diez fotogramas
    const m = n > 0 ? suma / n : 0;
    if (antes) { if ((n > 24 && m > 22) || (n > 60 && m > 19)) { pon(antes); antes = 0; media = 16.7; espera = castigo; castigo *= 2; } else if (n > 90) antes = 0; return; }
    const mal = (n > 40 && media > 30) || (n > 90 && media > 22);      // en mitad de un plano, solo si va mal de verdad
    if (!mal && (!nuevo || n <= 25)) return;
    const flojo = m > (n > 90 ? 19 : n > 45 ? 21 : 24); if (flojo && !mal && m < 25 && ++flojos < 2) { cuenta(); return; } if (!flojo) flojos = 0;
    if (mal || flojo) {
      flojos = 0; const v = Math.max(m, mal ? media : 0), r = util.mira(v, E.scale, reloj, E.scale <= .5);
      if (r === null) { cuenta(); return; } if (r) { pon(r); media = Math.min(media, 24); espera = 6e4; return; }      // bajar no ha servido: no es la tarjeta
      if (E.scale <= .5 && v > 26) { E.recorta(.6); cuenta(); } else pon(E.scale * (v > 28 ? .72 : .86)); media = Math.min(media, 24); espera = pausa; pausa = Math.min(pausa * 2, 1.2e4);
    } else if (m < 13.5 && E.scale < tope) pon(Math.min(tope, E.scale * 1.1));
    else if (m < 17.8 && E.scale < tope && espera <= 0) { const s = E.scale; pon(Math.min(tope, s * 1.18)); antes = s; }
    else if (m <= 19) cuenta();      // si hay duda, se sigue sumando con el plano siguiente
  };
}
