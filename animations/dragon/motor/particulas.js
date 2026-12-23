// Pieza: las partículas de la cascada. El sistema es común a todas las zonas y vive en motor/webgpu/particulas/.
import { crea as sistema, estelaBalon, brasaSuelta } from '../../../motor/webgpu/particulas/index.js';

// Motas al sol, hojas que levanta el dragón cuando ya ha pasado (antes tapaban la boca), una bandada que se aparta y la estela dorada del balón.
const bandada = (t) => [-58 + 26 * Math.sin(t * 0.42), 92 + 5 * Math.sin(t * 0.7), -372 + 20 * Math.cos(t * 0.42)];
export const crea = (k) => sistema(k, { suelo: k.va, lista: [{ tipo: 'polvo' }, { tipo: 'hojas', visible: [[6.6, 99]], n: 1300, color: [0.19, 0.1, 0.03], color2: [0.13, 0.125, 0.035], luz: 0.4 }, { tipo: 'pajaros', centro: [-52, 92, -372], fuente: bandada }, ...(k.ajustes.balon === false ? [] : k.ajustes.balon === 'chispa' ? brasaSuelta(k.plano) : estelaBalon(k.plano))] });
