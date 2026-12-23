// El plano del dragón y la cascada con el motor propio (motor/webgpu/, que explica zonas y piezas en su cabecera).
import { crea as motor } from '../../../motor/webgpu/index.js';
import { cascada } from './cascada.js';

export const crea = ({ canvas, base, avisa, escala, ajustes, senal }) => motor({ canvas, avisa, escala, ajustes, senal, zona: cascada(base) });
