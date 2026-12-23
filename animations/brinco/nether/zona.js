// Zona: el pasillo del Nether. Lava debajo, la madeja gigante detrás y Joan picando delante, como en el servidor.
import { creaZona } from '../casa/zona.js';
import { EJE, Z0 } from './camino.js';
import { forma } from './forma.js';
export const zona = creaZona({
  id: 'nether', forma, hora: 'nether', obrero: () => new Worker(new URL('./obrero.js', import.meta.url), { type: 'module' }), sol: { c: [0, 0, 125], R: 145 },
  adornos: { techo: 4.2, portales: [{ d: -3.5, w: 5, h: 5, sale: 1 }, { d: forma.largo + 3, w: 5, h: 5 }], joan: { frentes: [32, 58, 96, 136, 172, 200, 224], eje: EJE, de: Z0 + 5 } },
});
