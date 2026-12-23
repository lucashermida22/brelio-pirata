// Los planos del viaje, en orden. Cada uno, en su zona (contrato en motor/webgpu/index.js); los encadena motor/webgpu/pelicula.js.
import { cascada } from './motor/cascada.js';
import { japon } from './zonas/japon/index.js';
import { alba } from './motor/alba.js';
import { caida } from './motor/caida.js';

export const planos = (base) => [
  { nombre: 'Cascada', zona: cascada(base), dur: 12, sale: { color: [1, 0.9, 0.7], s: 0.5 } },      // el balón entra en el sol y la imagen se va a blanco dorado
  { nombre: 'Pueblo japonés', zona: japon(), dur: 7 },
  { nombre: 'Caída y tinta', zona: caida(base), dur: 7, sale: { color: [0, 0, 0], s: 0.06, queda: 0.96 } },      // muerde la chispa y todo se apaga
];

// Los del vídeo que no salen en el viaje: se piden por su nombre, con solo
export const sueltos = (base) => [{ nombre: 'Valle al amanecer', zona: alba(base), dur: 5 }];
