// Senda de prueba, por si se quiere mirar el paisaje sin el juego
import { creaAlto, suave } from '../monte.js';
export const LARGO = 640, BARRANCO = [335, 349];
export const camino = (z) => (15 * Math.sin(z / 58) + 6 * Math.sin(z / 23 + 1)) * suave(0, 60, z) * (1 - suave(LARGO - 70, LARGO - 20, z));
export const perfil = (z) => 115 - 60 * Math.min(1.05, Math.max(-0.05, z / LARGO)) + 2.2 * Math.sin(z / 31) + 1.2 * Math.sin(z / 13 + 2);
export const alto = creaAlto({ camino, perfil, LARGO, BARRANCO });
