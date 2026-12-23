// Zona: la torre de magia de Pol. Se sale del túnel, el valle se monta bloque a bloque y la torre crece desde el suelo mientras se llega.
import { creaZona } from '../casa/zona.js';
import { BOCA, OLA } from './camino.js';
import { forma } from './forma.js';
export const zona = creaZona({
  id: 'torre', forma, hora: 'manana', obrero: () => new Worker(new URL('./obrero.js', import.meta.url), { type: 'module' }), sol: { c: [-14, 12, -56], R: 205, H: 300 }, boca: BOCA, ola: OLA, cubos: [8, 60],
  puesto: 'let r = length(c.xz - vec2f(0., -50.)); let cruz = length(c.xz - vec2f(-21., 104.)); let ola = -.05 + .32 * log(1. + distance(c, BOCA + vec3f(0., -16., 6.)) / 16.) + h * .4; if (r < 19. && c.y > -1.) { return .55 + c.y * .008 + h * .3; } if (cruz < 4. && c.y > 14.) { return 1.4 + c.y * .03 + h * .3; } return ola;',
  adornos: { carretera: true, teje: 78, boca: BOCA, portales: [{ d: forma.largo + 0.6, w: 5, h: 5 }] },
});
