// Medidas de la arena, en metros. El centro del ruedo es el origen; la cámara de apertura mira de +z a -z, con el sol detrás del dragón.
export const RUEDO = [39, 31];                     // medios ejes del suelo de arena
export const SOL = [0.55, 0.285, -0.82];           // hacia el sol
export const SOL_PARTIDA = [-0.52, 0.80, 0.30];     // en la partida: de arriba a la izquierda, como en los dibujos
export const BRASEROS = [[-15.2, -3.4], [11.8, -4.2], [-12.4, 11.4], [12.6, 11.2]];      // solo en la partida
export const RADIO = 0.8;
// Ocho marcas, de dos en dos, de izquierda a derecha. giro: hacia dónde mira quien esté dentro (0 mira a +z; así miran al dragón)
export const QUIEN = ['alex', 'pol', 'joan', 'ana', 'alvaro', 'mati', 'lucas', 'jordi'];
export const CIRCULOS = [-7.2, -5.4, -3, -1.2, 1.2, 3, 5.4, 7.2].map((x, i) => ({ quien: QUIEN[i], pos: [x, 0, 7 + 2 * (x / 9.8) ** 2], giro: Math.PI }));
export const VACIO = 7;
export const DRAGON = { pos: [2, 0, -13], giro: 0, talla: 1.6 };
export const FOCO = { pos: [1, 2.5, -2], radio: 21, fondo: 50 };      // lo que abarca el mapa de sombra de lo que se mueve
