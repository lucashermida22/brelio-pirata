// Los planos del viaje, en orden. Cada uno, en su zona (contrato en motor/webgpu/index.js); los encadena motor/webgpu/pelicula.js.
import { cascada } from './motor/cascada.js';

export const planos = (base) => [
  { nombre: 'Cascada', zona: cascada(base), dur: 12, sale: { color: [1, 0.9, 0.7], s: 0.5 } },      // el balón entra en el sol y la imagen se va a blanco dorado
];
