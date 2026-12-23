// Zona «bloques»: el dragón realista aparece en un mundo de cubos y no entiende nada. Contrato en docs/MOTOR-WEBGPU.md.
import { DUR, CAMARAS } from './guion.js';
const l = Math.hypot(0.80, 0.62, 0.16);
export default {
  id: 'bloques', dur: DUR, camaras: CAMARAS,
  sol: { dir: [-0.80 / l, 0.62 / l, 0.16 / l], color: [10.5, 8.9, 6.6] },
  diafragma: [[0, 0.62], [9, 0.62]],
  bruma: { densidad: 0.0011 },
  sombra: { radio: 150, centro: [0, 10, 0], hondo: 230 },     // lo que abarca la sombra fija
  prepara: async (k) => (await import('./terreno.js')).prepara(k),
  piezas: [() => import('./terreno.js'), () => import('./cajas.js')],
};
