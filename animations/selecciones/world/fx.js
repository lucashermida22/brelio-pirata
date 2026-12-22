// Efectos de «Noche de Selecciones». Cada función devuelve { root, update(t, dt, S), … } y se dibuja de una vez.
// t son los segundos desde que arranca el efecto (en beams, mist y flares, el reloj de la película).
import * as fuegos from './fx/fuegos.js';
import * as humo from './fx/humo.js';
import * as aire from './fx/aire.js';
import { precargaFx } from './fx/base.js';

precargaFx();                                              // los atlas de humo y fuego empiezan a bajar al cargar el módulo
export { precargaFx };
export const fireworks = fuegos.fireworks;                // flash [r,g,b] y points: luz de cada explosión
export const flames = fuegos.flames;                      // points: luz de las llamas
export const sparks = fuegos.sparks;
export const smoke = (E, o = {}) => humo.smoke(E, { shells: fuegos.plan(o.S?.mode === 'win', o.led || o.S?.led || [[1, .7, .3]]), ...o });
export const puffs = humo.puffs;
export const downwash = humo.downwash;
export const confetti = aire.confetti;
export const mist = aire.mist;
export const rain = aire.mist;
export const flares = aire.flares;
export const beams = aire.beams;
