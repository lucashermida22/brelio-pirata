// Cómo se corre la vuelta a casa: del portal a la puerta. Contrato en ../CONTRATO.md.
import { creaForma } from './pista.js';
import { pista } from './camino.js';
const L = pista.largo;
export const forma = creaForma({
  id: 'casa', pista, ancho: (d) => 1.2 + 2.3 * Math.min(1, Math.max(0, (L - 6 - d) / 14)), huecos: [[62, 71], [150, 160, -0.6, 9], [226, 236]], rampas: [{ d: 62, largo: 7, alto: 1.8 }, { d: 94, largo: 8, alto: 2.6, lado: -2.4, medio: 1.2 }, { d: 226, largo: 8, alto: 2 }], altas: [{ d0: 104, d1: 146, lado: -2.4, medio: 1.1, h0: 5, h1: 5 }],
  cosas: [{ que: 'turbo', d: 24, lado: -1.8, medio: 1.1, largo: 2, alto: 0.4 }, { que: 'muro', d: 40, lado: 1.4, medio: 2.1, largo: 0.5, alto: 1 }, { que: 'aro', d: 67, lado: 0, medio: 2, largo: 0.5, alto: 3.4 }, { que: 'oveja', d: 80, lado: -1, medio: 0.6, largo: 0.9, alto: 1.3, mueve: (s) => 2.2 * Math.sin(s * 1.3) }, { que: 'oveja', d: 102, lado: 1, medio: 0.6, largo: 0.9, alto: 1.3, mueve: (s) => 1.2 + 1.4 * Math.sin(s * 1.5 + 1) }, { que: 'oveja', d: 122, lado: 1, medio: 0.6, largo: 0.9, alto: 1.3, mueve: (s) => 1.4 + 1.2 * Math.sin(s * 1.7 + 2) },
    { que: 'aro', d: 150, lado: -2.2, medio: 2, largo: 0.5, alto: 4.6 }, { que: 'muro', d: 176, lado: -1.4, medio: 2.1, largo: 0.5, alto: 1 }, { que: 'muro', d: 194, lado: 1.4, medio: 2.1, largo: 0.5, alto: 1 }, { que: 'turbo', d: 210, lado: 1.8, medio: 1.1, largo: 2, alto: 0.4 }, { que: 'aro', d: 231, lado: 0, medio: 2, largo: 0.5, alto: 3.6 }, { que: 'oveja', d: 256, lado: 0, medio: 0.6, largo: 0.9, alto: 1.3, mueve: (s) => 2.4 * Math.sin(s * 1.1 + 1) }].filter((c) => c.d < L - 30),
  madejas: [[14, 0], [18, 1], [52, 0], [66, 0, 3.4], [90, -2.4, 2], [108, -2.4, 5.9], [116, -2.4, 5.9], [124, -2.4, 5.9], [132, -2.4, 5.9], [148, -2.2, 4.6], [170, 0], [186, 0], [204, 1.8], [231, 0, 3.6], [246, -2], [266, 0], [274, 0], [282, 0]].filter((q) => q[0] < L - 4).map(([d, lado, alto = 0.9]) => ({ d, lado, alto })),
  vistas: [{ de: 66, a: 238, mira: [2, 8, 2], atras: 4, sube: 1.5, peso: 0.6, fov: 8, funde: 26 }, { de: 262, a: 318, mira: [3, 7, 2], atras: 2, sube: 0.5, peso: 0.4, fov: 4, funde: 16 }],      // la casa, al otro lado del lago y al subir
  puerta: { pos: [4.5, 0, -0.9], radio: 1.3 }, final: { pos: [7.4, 2.3, -7.2], target: [4.3, 1.15, -0.6], fov: 42 },      // al llamar, la cámara se va aquí en 0,9 s y ve cómo se abre
});
