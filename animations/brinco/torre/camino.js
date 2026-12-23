// Por dónde se corre en la torre de Pol: del túnel, por debajo del puente, una vuelta entera a la torre y tobogán hasta la cruz.
import { creaPista } from '../casa/pista.js';
export const CRUZ = [-21, 13, 100];      // pie de la cruz
export const BOCA = [-16, 15, -108], OLA = [0.75, 8.2];      // la boca del túnel; segundos de la primera y la última ola de bloques
const R = 17, vuelta = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * Math.PI; return [-R * Math.cos(a), 4 + 47 * (i / 12), R * Math.sin(a)]; });
export const pista = creaPista([[-16, 11.5, -109], [-16, 7, -94], [-16, -1.6, -74], [-16, -3.9, -62], [-16, -3.9, -50], [-17, -2, -32], [-18, 0.6, -12], ...vuelta, [-R - 1, 51.5, 1], [-R - 2, 48, 14], [-R - 3, 37, 32], [-21, 25.5, 52], [CRUZ[0], 17.4, 72], [CRUZ[0], CRUZ[1] + 0.2, 84], [CRUZ[0], CRUZ[1] + 0.2, CRUZ[2] - 6]]);
