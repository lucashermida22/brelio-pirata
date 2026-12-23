// El guion de la escena 8 de «Convocados»: segundos, cámara, luces y lo que se mueve solo. Todo en función de s = t - INICIO, sin motor.
import { SOL } from './orbita.wgsl.js';
export const INICIO = 64, DURA = 5, NEGRO = 4.5;
export const FRASE = 'Voy tarde.';
export const MARCA = { entra: 1.6, toc: 2.3, mira: 2.7, frase: 3.1, calla: 3.8, salta: 3.9 };
export const CAMARA = { pos: [.1, .05, 3.6], mira: [.1, .05, 0], mm: 35 }; // 32,3 grados en vertical a 16:9
export const campo = (asp) => 2 * Math.atan(18 / CAMARA.mm / Math.min(asp, 16 / 9)) * 180 / Math.PI;
export { SOL };
