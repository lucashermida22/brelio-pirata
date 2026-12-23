// Cómo se corre la torre de Pol. Contrato en ../CONTRATO.md.
import { creaForma } from '../casa/pista.js';
import { pista } from './camino.js';
export const forma = creaForma({
  id: 'torre', pista, ancho: 3.5, huecos: [[36, 45], [142, 149, -0.6, 9], [166, 173, -9, 0.6], [196, 205], [268, 276]], rampas: [{ d: 36, largo: 8, alto: 1.8 }, { d: 138, largo: 8, alto: 2.6, lado: 2.4, medio: 1.2 }, { d: 195, largo: 7, alto: 1.8, lado: -1.6, medio: 1.4 }, { d: 268, largo: 7, alto: 1.6 }],
  altas: [{ d0: 150, d1: 186, lado: 2.4, medio: 1.1, h0: 5, h1: 5 }],
  cosas: [{ que: 'turbo', d: 22, lado: 2, medio: 1.1, largo: 2, alto: 0.4 }, { que: 'muro', d: 72, lado: -1.4, medio: 2.1, largo: 0.5, alto: 1 }, { que: 'turbo', d: 84, lado: -2, medio: 1.1, largo: 2, alto: 0.4 }, { que: 'muro', d: 104, lado: 1.4, medio: 2.1, largo: 0.5, alto: 1 }, { que: 'muro', d: 216, lado: 0, medio: 3.5, largo: 0.5, alto: 1 },
    { que: 'aro', d: 40, lado: 0, medio: 2, largo: 0.5, alto: 3.4 }, { que: 'aro', d: 203, lado: -1.6, medio: 2, largo: 0.5, alto: 5.2 }, { que: 'aro', d: 272, lado: 0, medio: 2, largo: 0.5, alto: 3.2 }, { que: 'turbo', d: 240, lado: -1.8, medio: 1.1, largo: 2, alto: 0.4 }, { que: 'turbo', d: 252, lado: 1.8, medio: 1.1, largo: 2, alto: 0.4 }],
  madejas: [[12, 0], [16, 0], [40, 0, 3.4], [58, 0], [64, 1.5], [92, -2], [98, -2], [118, 1], [124, 2], [154, 2.4, 5.9], [162, 2.4, 5.9], [170, 2.4, 5.9], [178, 2.4, 5.9], [203, -1.6, 5.2], [226, 0], [258, 1.8], [272, 0, 3.2], [288, 0]].map(([d, lado, alto = 0.9]) => ({ d, lado, alto })), madeja: true, punta: 18, techos: [[50, 66, 6.2]], vistas: [{ de: 96, a: 250, mira: [0, 45, 0], atras: 8, sube: 7, peso: 0.5, fov: 12 }],
});
