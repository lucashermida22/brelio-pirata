// Lo que hay en el tramo de la torre: la torre de Pol, su puerta y la cruz de la Corona de Aragón, tal cual están en su servidor, sobre un valle de fórmula
import * as torre from './torre.js';
import * as cruz from './cruz.js';
import { AGUA, alto, altoLejos, capaDe } from './terreno.js';
import { CRUZ, TORRE, pista } from './camino.js';
import { azar, fbm } from '../casa/ruido.js';
import { cerezo, mangle, mata, roble } from '../casa/arboles.js';
const [X, Y, Z] = torre.de.map((v, i) => v + TORRE[i]), [W, H, D] = torre.lado, m = 6;
export const sitio = {
  estructuras: [{ ...torre, en: TORRE }, { ...cruz, en: CRUZ }], luces: [[[X - m, Y, Z - m], [W + 2 * m, H + 3, D + 2 * m]], [[CRUZ[0] - 14, CRUZ[1] - 8, CRUZ[2] - 22], [29, 46, 38]]],
  AGUA, alto, altoLejos, capaDe, desde: pista.pos.map(([x, , z]) => [x, z]), vuelan: [-8, -70, 92],
  planta(x, y, zz, pon, libre) {
    const z = zz - TORRE[2], [cerca, py] = pista.cerca(x, zz), torreta = x > -13 && x < 18 && z > -16 && z < 15, a = azar(x, z, 1), isla = Math.hypot(x + 6, (z + 24) / 1.12) < 72;
    if (!torreta && !(z < -46 && z > -63 && x > -34 && x < 8) && Math.hypot(x - CRUZ[0], zz - CRUZ[2]) > 12 && libre(x, y + 1, zz)) {
      const hueco = cerca > (py < y + 26 ? 8 : 5), b = fbm(x / 34 + 20, z / 34, 3);
      if (isla && hueco && !(z > -48 && z < 0 && x > -15 && x < 13) && Math.hypot(x, z) > 25 && azar(x, z, 2) < 0.024) return mangle(pon, libre, x, y, zz, a);
      if (!isla && hueco && azar(x, z, 2) < 0.022 * Math.max(0, b * 3 - 0.95)) return a > 0.9 ? roble(pon, libre, x, y, zz, a) : cerezo(pon, libre, x, y, zz, a);
    }
    if (libre(x, y + 1, zz) && !(cerca < 4.6 && py < y + 3) && Math.max(Math.abs(x), Math.abs(zz)) < 118) { const q = azar(x, z, 3); if (!isla && q > 0.93 && fbm(x / 12, z / 12) > 0.45) pon(x, y + 1, zz, 'pink_petals'); else mata(pon, x, y, zz, fbm(x / 9 + 5, z / 9 + 31, 2), q, fbm(x / 14 + 60, z / 14, 2)); }
  },
};
