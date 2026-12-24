import {grupo} from '../grupo/grupo.js';
import {mensajes} from '../ultima.js';

export function movil(lienzo) {
  return grupo(lienzo, {
    ancho: 960, alto: 540, dpr: 1,
    marcas: {
      fotoUrl: '/media/convocados/recortes/alvaro-bano-vacio.jpg',
      mensajes, salto: 99, boton: 31.6, pulsa: 33.35, fin: 34.6,
    },
  });
}
