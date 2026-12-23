// El pasillo del Nether de su servidor, repetido VECES veces; los cubos de luz del suelo se quitan de aquí porque se pueden romper (forma.js)
import * as pasillo from './pasillo.js';
import { azar } from '../casa/ruido.js';
import { FIN, TROZO, VECES, Z0, pozo } from './camino.js';
const dentro = (x) => x > -7 && x < 8, suelo = (x, y, z) => dentro(x) && y <= 0 && y >= -2, LAVA = -5;
export const sitio = {
  estructuras: Array.from({ length: VECES }, (_, i) => ({ ...pasillo, en: [0, 0, i * TROZO], vale: (x, y, z) => z >= Z0 + i * TROZO && z < Z0 + (i + 1) * TROZO && x >= -8 && !(suelo(x, y, z) && (y === 0 || pozo(x, z))) })),
  luces: [[[-12, -8, Z0 - 6], [25, 22, TROZO * VECES + 20]]], nether: true, AGUA: -60, alto: () => -61, altoLejos: () => -61, capaDe: () => 'piedra', anillos: [[1, 256]],
  pone(pon) {
    for (let z = Z0 - 4; z < FIN + 12; z++) for (let x = -7; x < 8; x++) if ([-3, 0, 3].some((k) => pozo(x, z + k) || pozo(x + k, z))) { pon(x, LAVA, z, 'lava'); if (!pozo(x, z)) for (let y = LAVA + 1; y < -1; y++) pon(x, y, z, azar(x, z, y) < 0.2 ? 'crimson_nylium' : 'netherrack'); }
    for (let x = -8; x < 9; x++) for (let y = -2; y < 10; y++) { for (const z of [Z0 - 1, FIN + 7]) pon(x, y, z, 'nether_bricks'); for (let z = FIN; z < FIN + 7; z++) if (x === -8 || x === 8 || y < 0 || y === 9) pon(x, y, z, (x === -8 || x === 8) && z % 4 > 1 && y > 0 && y < 7 ? 'crimson_hyphae' : 'nether_bricks'); }
  },
};
