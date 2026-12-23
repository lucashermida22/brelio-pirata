// Quién pinta cada tramo. peso: gigas que ocupa en la gráfica con lo compartido ya puesto (medidos con las fotos encogidas; desierto, Álvaro y todos, a ojo); calienta: segundos que se pintan a escondidas antes de estrenarla.
// Con `otro` en vez de `zona`, la escena no va en el motor común: trae el suyo y su propio lienzo (otros.js).
import { alba } from '../../dragon/motor/alba.js';
import { cascada } from '../../dragon/motor/cascada.js';
import { japon, pozaDeAlex } from '../../dragon/zonas/japon/index.js';
import { cubos } from '../../dragon/zonas/cubos/index.js';
import { mati } from '../mati/zona.js';
import { CALIENTA } from '../mati/acto.js';
import { desierto } from './desierto.js';
import { sierra } from './sierra.js';
import { CUBOS } from './tramos.js';
import { aparte } from './otros.js';

const DATOS = '/media/convocados/cubos/';      // el mundo de cubos no va al repo: si falta, ese trozo sale en vídeo
export const zonas = () => ({
  valle: { zona: alba(), peso: 0.2 },
  cascada: { zona: cascada(), peso: 0.2 },
  desierto: { zona: desierto(), peso: 0.4, calienta: [10, 10.5] },
  sierra: { zona: sierra(), peso: 0.7 },
  pueblo: { zona: japon(), peso: 0.1 },
  poza: { zona: pozaDeAlex(), peso: 0.2 },
  ...Object.fromEntries(CUBOS.map((tramo, i) => [`cubos${i}`, { zona: cubos(DATOS, { tramo }), peso: i ? 0.1 : 0.3 }])),
  mati: { zona: mati(), peso: 0.1, calienta: CALIENTA },
  alvaro: { otro: aparte('alvaro'), peso: 0.8 },
  todos: { otro: aparte('todos'), peso: 0.8 },
});
