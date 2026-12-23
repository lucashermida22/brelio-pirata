// Por dónde se corre en la torre de Pol: del túnel, en lo alto y lejos, para verla entera; por debajo del puente de su puerta, una vuelta abierta alrededor y tobogán hasta la cruz.
import { creaPista } from '../casa/pista.js';
export const TORRE = [0, 0, -50], CRUZ = [-21, 13, 104];      // dónde están la torre y el pie de la cruz
export const BOCA = [-16, 48, -228], OLA = [0.1, 4];      // la boca del túnel; segundos de la primera y la última ola de bloques
const R = 55, CX = 0, CZ = TORRE[2], vuelta = Array.from({ length: 13 }, (_, i) => { const k = i / 12, a = k * 2 * Math.PI; return [CX - R * Math.cos(a), 2 + 56 * k ** 0.75, CZ + R * Math.sin(a)]; });
export const pista = creaPista([[-16, 44.5, -229], [-16, 40, -212], [-16, 28, -188], [-16, 13, -163], [-16, 1.5, -140], [-16, -3.6, -124], [-16, -3.9, -112], [-17, -3.8, -100], [-26, -2.6, -87], [-43, -0.4, -73], ...vuelta, [-53, 57, -32], [-46, 51, -10], [-35, 41, 12], [-26, 29, 34], [-21, 20.5, 54], [CRUZ[0], 15, 74], [CRUZ[0], CRUZ[1] + 0.2, 87], [CRUZ[0], CRUZ[1] + 0.2, CRUZ[2] - 6]], { peralte: 3 });
