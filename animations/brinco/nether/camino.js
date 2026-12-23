// El pasillo del Nether: el trozo bueno del suyo, repetido, porque la gracia es que no se acababa nunca
import { creaPista } from '../casa/pista.js';
export const TROZO = 48, VECES = 5, Z0 = 13, FIN = Z0 + TROZO * VECES, EJE = 1;      // metros de un trozo, cuántos, dónde empieza y el centro del pasillo
export const pista = creaPista([[EJE, 0, Z0 + 5], [EJE, 0, Z0 + 60], [EJE, 0, Z0 + 120], [EJE, 0, Z0 + 180], [EJE, 0, FIN - 4]], { peralte: 0 });
export const POZOS = [[40, 47], [84, 92, -99, 1.5], [100, 108, -1.5, 99], [140, 149], [180, 188, -99, 1.5], [206, 215]];      // metros de la pista sin suelo: de aquí a aquí y, si no es todo el ancho, de qué lado
const T = (d) => Z0 + 5 + d;
export const pozo = (x, z) => POZOS.some(([a, b, c = -99, e = 99]) => z + 0.5 > T(a) && z + 0.5 < T(b) && EJE - x - 0.5 > c && EJE - x - 0.5 < e);      // el lado positivo cae hacia -x
