// Zona: la torre de magia de Pol. Se sale del túnel, el valle se monta bloque a bloque y la torre crece desde el suelo mientras se llega.
import { creaZona } from '../casa/zona.js';
import { BOCA, OLA } from './camino.js';
import { forma } from './forma.js';
export const zona = creaZona({
  id: 'torre', forma, hora: 'manana', obrero: () => new Worker(new URL('./obrero.js', import.meta.url), { type: 'module' }), sol: { c: [-10, 10, -10], R: 140, H: 230 }, boca: BOCA, ola: OLA, cubos: [10, 42],
  puesto: 'let r = length(c.xz); let cruz = length(c.xz - vec2f(-21., 100.)); let ola = .45 + .95 * log(1. + distance(c, BOCA + vec3f(0., -16., 6.)) / 16.) + h * .4; if (r < 19. && c.y > -1.) { return max(ola, 1.7 + c.y * .046 + h * .5); } if (cruz < 4. && c.y > 14.) { return 4.2 + c.y * .05 + h * .3; } return ola;',
  adornos: { carretera: true, teje: 78, boca: BOCA, portales: [{ d: forma.largo + 0.6, w: 5, h: 5 }] },
});
