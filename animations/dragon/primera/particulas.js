// Pieza: lo que flota en esta cascada, como en 64ccbf6: motas al sol, hojas encendidas durante todo el plano y una bandada que se aparta. La estela dorada no vuelve, que era del balón: sigue la brasa suelta de la película.
import { crea as sistema, brasaSuelta } from '../../../motor/webgpu/particulas/index.js';

const bandada = (t) => [-58 + 26 * Math.sin(t * 0.42), 92 + 5 * Math.sin(t * 0.7), -372 + 20 * Math.cos(t * 0.42)];
export const crea = (k) => sistema(k, { suelo: k.va, lista: [{ tipo: 'polvo' }, { tipo: 'hojas', n: 3500 }, { tipo: 'pajaros', centro: [-52, 92, -372], fuente: bandada }, ...(k.ajustes.balon === 'chispa' ? brasaSuelta(k.plano) : [])] });
