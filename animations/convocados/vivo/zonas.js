// Quién pinta cada tramo. peso: lo que ocupa en la gráfica, a ojo; calienta: segundos que se pintan a escondidas antes de estrenarla.
import { cascada } from '../../dragon/motor/cascada.js';
import { japon, pozaDeAlex } from '../../dragon/zonas/japon/index.js';
import { cubos } from '../../dragon/zonas/cubos/index.js';
import { mati } from '../mati/zona.js';
import { CALIENTA } from '../mati/acto.js';
import { desierto } from './desierto.js';
import { sierra } from './sierra.js';
import { CUBOS } from './tramos.js';

const DATOS = '/media/convocados/cubos/';      // el mundo de cubos no va al repo: si falta, ese trozo sale en vídeo
export const zonas = () => ({
  cascada: { zona: cascada(), peso: 3 },
  desierto: { zona: desierto(), peso: 2, calienta: [10, 10.5] },
  sierra: { zona: sierra(), peso: 3 },
  pueblo: { zona: japon(), peso: 2 },
  poza: { zona: pozaDeAlex(), peso: 2 },
  ...Object.fromEntries(CUBOS.map((tramo, i) => [`cubos${i}`, { zona: cubos(DATOS, { tramo }), peso: 1 }])),
  mati: { zona: mati(), peso: 1, calienta: CALIENTA },
});
