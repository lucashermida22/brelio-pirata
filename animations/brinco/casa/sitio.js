// Lo que hay en el último tramo: la casa de Ana y Joan y el arco de cobre, de su servidor, en un valle de fórmula
import * as casa from './casa.js';
import * as arco from './arco.js';
import { AGUA, alto, altoLejos, capaDe } from './terreno.js';
import { azar, fbm } from './ruido.js';
import { abeto, mata, roble } from './arboles.js';
import { ARCO, pista } from './camino.js';
const [X, Y, Z] = casa.de, [W, H, D] = casa.lado, m = 6, pie = Math.round(pista.curva(0).p[1]);
export const ARCO_EN = [ARCO[0] - 2, pie, ARCO[1] - 4];
export const sitio = {
  estructuras: [{ ...casa }, { ...arco, en: ARCO_EN }], luces: [[[X - m, Y, Z - m], [W + 2 * m, H + 4, D + 2 * m]], [[ARCO[0] - 14, pie - 8, ARCO[1] - 14], [28, 24, 28]]],
  AGUA, alto, altoLejos, capaDe, desde: pista.pos.map(([x, , z]) => [x, z]),
  planta(x, y, z, pon, libre) {      // fuera del jardín, que ya trae lo suyo
    if ((x >= X && x < X + W && z >= Z && z < Z + D) || !libre(x, y + 1, z)) return; const [cerca, py] = pista.cerca(x, z), a = azar(x, z, 1), arcos = Math.hypot(x - ARCO[0], z - ARCO[1]) < 13;
    if (cerca > 8 && !arcos && Math.hypot(x, z) > 32 && azar(x, z, 2) < 0.052 * Math.max(0.06, fbm(x / 34 + 20, z / 34, 3) * 2.6 - 0.95)) { if (fbm(x / 60, z / 60 + 77, 2) + (y > 14 ? 0.3 : 0) > 0.52) abeto(pon, libre, x, y, z, a); else roble(pon, libre, x, y, z, a, azar(x, z, 5) < 0.07 ? 'cherry_leaves' : azar(x, z, 5) < 0.17 ? 'orange_leaves' : 'oak_leaves'); return; }
    if (!(cerca < 4.6 && py < y + 3) && Math.max(Math.abs(x), Math.abs(z)) <= 110) mata(pon, x, y, z, fbm(x / 9 + 5, z / 9 + 31, 2), azar(x, z, 3), fbm(x / 14 + 60, z / 14, 2));
  },
};
