import {grupo} from '../grupo/grupo.js';
import {mensajes} from '../ultima.js';

export function movil(lienzo) {
  return grupo(lienzo, {
    ancho: 960, alto: 540, dpr: 1,
    marcas: {
      mensajes, salto: 99, boton: 27, pulsa: 28.8, fin: 30,
    },
  });
}
