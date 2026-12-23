// Lo que se cruza en el túnel: algo que decidir cada dos o tres segundos. d: metros de carrera; lado: metros a la derecha. dibujo: cómo se pinta (piezas.js).
//   Todo cabe en la anchura del principio (2,6 m a cada lado), aunque la pista crezca con las madejas.
import { conRampas } from '../carrera.js';

const cosas = [], pon = (que, d, lado, mas) => cosas.push({ que, d, lado, ...mas });
const turbo = (d, lado = 0) => pon('turbo', d, lado, { medio: 1.2, largo: 2.2, alto: 0.1 }), aro = (d, alto, lado = 0) => pon('aro', d, lado, { medio: 2.3, alto });
const aguja = (d, lado) => pon('duro', d, lado, { medio: 0.32, largo: 0.32, alto: 4.2, dibujo: 'aguja' }), muro = (d, alto = 1.1) => { for (let l = -5; l <= 5; l += 2) pon('muro', d, l, { medio: 1, largo: 0.45, alto }); };
const boton = (d, ancho, v, fase = 0) => pon('muro', d, 0, { medio: 0.85, largo: 0.35, alto: 1.7, dibujo: 'boton', mueve: (s) => ancho * Math.sin(s * v + fase) }), oveja = (d, v, fase) => pon('oveja', d, 0, { medio: 0.75, largo: 0.8, alto: 1.35, mueve: (s) => 2.4 * Math.sin(s * v + fase) });

turbo(26); aguja(48, 1.4); aguja(55, -1.4); aguja(83, 0); aguja(90, -1.6); aguja(90, 1.6);                   // el primer zigzag
aro(114, 4.4); muro(131); turbo(142, -1.7);                                                                        // rampa, aro y un muro
boton(158, 2.4, 2.2); boton(166, 2.4, 2.2, 2.1); boton(174, 2.4, 2.2, 4.2); turbo(190, 1.7);                        // manga: tres botones que ruedan
aguja(204, 1.2); aguja(204, 2.6); aguja(212, -1.2); aguja(212, -2.6); aguja(220, 0); aro(243, 4.6, 1);
turbo(268, -1.6); aguja(280, -0.8); aguja(280, 0.8); boton(292, 2.4, 2.6); aguja(304, -1.8); aguja(304, 1.8); boton(314, 2.4, -2.6, 1); turbo(328, 1.7);      // neón: cabeza abajo
pon('bota', 352, 0, { medio: 1.5, largo: 1.4, alto: 1.6 }); aro(368, 8.5);                                     // grabado: el gran bote
oveja(398, 2, 0); oveja(407, 2.3, 2); oveja(416, 2, 4);                                                       // ovejas en el espacio
turbo(444, -1.7); muro(462, 1.3); turbo(474, 1.7); muro(490, 1.3); turbo(502, -1.7); muro(518, 1.3); turbo(530, 1.7); muro(543, 1.3);      // el rizo entero, reventando
aro(586, 5.4); aguja(604, 0); aguja(613, 1.5); aguja(613, -1.5); aguja(622, 0); turbo(630);

export const rampas = [{ que: 'rampa', d0: 98, d1: 107, lado: 0, medio: 2, h1: 2.2 }, { que: 'rampa', d0: 226, d1: 235, lado: 1, medio: 1.8, h1: 2.2 }, { que: 'rampa', d0: 560, d1: 571, lado: 0, medio: 2.4, h1: 3 }];
export const piso = conRampas(rampas);
export { cosas };
