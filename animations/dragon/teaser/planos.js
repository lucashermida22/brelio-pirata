// El súper teaser: 15 segundos, todo fotorrealista. `desde`: en qué segundo de su zona entra cada plano.
import { cascada } from '../motor/cascada.js';
import { ojo, mar, morro } from './index.js';

export const planos = (base) => {
  const agua = cascada(base);
  return [
    { nombre: 'Hay algo detrás', zona: agua, desde: 0, dur: 3 },
    { nombre: 'El ojo', zona: ojo(base), desde: 0, dur: 2.5 },
    { nombre: 'Revienta la cascada', zona: agua, desde: 3.4, dur: 3 },
    { nombre: 'Mar de nubes', zona: mar(base), desde: 0, dur: 3 },
    { nombre: 'La gota', zona: morro(base), desde: 0, dur: 2 },
  ];
};
export const TITULO = 1.5;      // negro y título, al final
