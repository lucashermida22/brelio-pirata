// Las cuatro escenas de verdad de la corta. puntos: los que se sabe que caben en el Mac de Joan; calienta: segundos que se pintan a escondidas antes de empezar.
import { cascada } from '../../dragon/primera/cascada.js';
import { nubes } from '../../dragon/zonas/nubes/index.js';
import { AIRE_PELICULA, PELICULA } from '../../dragon/zonas/nubes/vuelo.js';
import DRAGON from '../../dragon/assets/dragon.glb?url';
import { ojo } from '../ojo/vivo/zona.js';
import { asoma } from './asoma.js';

export const zonas = () => ({
  ojo: { zona: ojo({ letra: false }), calienta: [0.1, 3, 6] },
  cascada: { zona: { ...cascada(), puntos: 1.6e6 }, calienta: [0, 3, 6, 9, 11.6] },
  nubes: { zona: { ...nubes('.', AIRE_PELICULA, PELICULA), ficheros: { 'dragon.glb': DRAGON }, puntos: 1.38e6 }, calienta: [1, 4, 8] },
  asoma: { zona: { ...asoma(), puntos: 1.38e6 }, calienta: [0, 5, 7] },
});
