// Cómo se corre la torre de Pol. Contrato en ../CONTRATO.md.
import { creaForma } from '../casa/pista.js';
import { CRUZ, TORRE, pista } from './camino.js';
const torre = (y) => [TORRE[0], TORRE[1] + y, TORRE[2]], cosa = (que, d, lado, mas) => ({ que, d, lado, ...{ turbo: { medio: 1.1, largo: 2, alto: 0.4 }, muro: { medio: 2.1, largo: 0.5, alto: 1 }, aro: { medio: 2.2, largo: 0.5, alto: 4 } }[que], ...mas });
export const forma = creaForma({
  id: 'torre', pista, ancho: 3.5, punta: 24, madeja: true, techos: [[110, 134, 6.2]],
  huecos: [[46, 58], [218, 228], [340, 348, -0.6, 9], [370, 378, -9, 0.6], [470, 483], [664, 674]],
  rampas: [{ d: 46, largo: 9, alto: 2 }, { d: 252, largo: 9, alto: 2.4, lado: 2.4, medio: 1.2 }, { d: 470, largo: 9, alto: 2 }, { d: 664, largo: 8, alto: 1.6 }],
  altas: [{ d0: 268, d1: 324, lado: 2.4, medio: 1.1, h0: 5, h1: 5 }],
  cosas: [cosa('aro', 53, 0, { alto: 5 }), cosa('turbo', 80, 1.8), cosa('muro', 118, 1.5), cosa('muro', 152, -1.4), cosa('turbo', 172, 1.6), cosa('muro', 196, 1.4), cosa('muro', 278, -1.6), cosa('muro', 308, 0.2), cosa('turbo', 330, -1.6), cosa('muro', 404, 0, { medio: 3.5 }), cosa('turbo', 436, 0), cosa('aro', 478, 0, { alto: 5 }), cosa('muro', 520, 1.4), cosa('muro', 552, -1.4), cosa('turbo', 584, -1.8), cosa('turbo', 602, 1.8), cosa('muro', 632, 1.4), cosa('aro', 670, 0, { alto: 4 })],
  madejas: [[14, 0], [20, 0], [53, 0, 5], [92, -1], [100, 0], [142, 1.5], [186, -1], [196, -1.9], [276, 2.4, 5.9], [290, 2.4, 5.9], [304, 2.4, 5.9], [318, 2.4, 5.9], [344, -2], [374, 2], [450, 0], [478, 0, 5], [508, -1], [552, 1.9], [616, 0], [670, 0, 4], [692, 0]].map(([d, lado, alto = 0.9]) => ({ d, lado, alto })),
  // desde dónde se mira cada cosa: la torre entera al salir y durante la vuelta; la cruz, al bajar
  vistas: [{ de: -18, a: 96, mira: torre(105), atras: 7, sube: -2, peso: 1, fov: 17, funde: 18, gira: 0.8 }, { de: 186, a: 556, mira: torre(80), atras: 8, sube: 0, peso: 0.9, fov: 19, funde: 26, gira: 0.94 }, { de: 580, a: 690, mira: [CRUZ[0], CRUZ[1] + 18, CRUZ[2]], atras: 2, sube: 2, peso: 0.5, fov: 2, funde: 20 }],
});
