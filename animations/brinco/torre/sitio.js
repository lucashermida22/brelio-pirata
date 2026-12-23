// Lo que hay en el tramo de la torre: la torre de Pol, su puerta y la cruz de la Corona de Aragón, tal cual están en su servidor, sobre un valle de fórmula
import * as torre from './torre.js';
import * as cruz from './cruz.js';
import { AGUA, alto, altoLejos, capaDe } from './terreno.js';
import { CRUZ, TORRE, pista } from './camino.js';
import { conRelieve } from '../casa/relieve.js';
import { azar, fbm, paso } from '../casa/ruido.js';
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
    this.matas(x, y, zz, pon, libre);
  },
  matas(x, y, zz, pon, libre) {
    const z = zz - TORRE[2], [cerca, py] = pista.cerca(x, zz), isla = Math.hypot(x + 6, (z + 24) / 1.12) < 72;
    if (libre(x, y + 1, zz) && !(cerca < 4.6 && py < y + 3) && Math.max(Math.abs(x), Math.abs(zz)) < 118) { const q = azar(x, z, 3); if (!isla && q > 0.93 && fbm(x / 12, z / 12) > 0.45) pon(x, y + 1, zz, 'pink_petals'); else mata(pon, x, y, zz, fbm(x / 9 + 5, z / 9 + 31, 2), q, fbm(x / 14 + 60, z / 14, 2)); }
  },
};

/** Lo mismo sobre el relieve de su servidor. Al pie de la torre y de la puerta quedan restos de piedra que ya pone torre.js, y la cruz está aquí más cerca que allí: se le hace un rellano */
export const real = (R) => conRelieve(sitio, R, {
  en: [TORRE[0], TORRE[2]],
  ajusta(x, z, y) {
    if (x >= X - 1 && x <= X + W && z >= Z - 1 && z <= Z + D) y = Math.min(y, -1);
    const c = Math.hypot(x - CRUZ[0], z - CRUZ[2]), k = paso(9, 26, c); y = y * k + (CRUZ[1] - 1) * (1 - k);
    const [d, a] = pista.cerca(x + 0.5, z + 0.5); return d < 9 && a < y + 2 ? Math.min(y, a - 1.3 + Math.max(0, d - 4.5) * 0.8) : y;
  },
  despeja: (x, z, y) => { const [d, a] = pista.cerca(x, z); return d < (a < y + 26 ? 8 : 5) || Math.hypot(x - CRUZ[0], z - CRUZ[2]) < 12 || (x > -13 && x < 18 && z - TORRE[2] > -16 && z - TORRE[2] < 15) || (x > -34 && x < 8 && z - TORRE[2] < -46 && z - TORRE[2] > -63); },
  arbol: (pon, libre, x, y, z, h, [r, , b]) => (b > 110 && r > 150 ? cerezo : h > 9 ? mangle : roble)(pon, libre, x, y, z, azar(x, z, 1)),
});
