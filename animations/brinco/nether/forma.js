// Cómo se corre el pasillo: pozos de lava, los cubos de luz de su suelo, muros sin picar y tiras de turbo. Contrato en ../CONTRATO.md.
import * as pasillo from './pasillo.js';
import { creaForma } from '../casa/pista.js';
import { EJE, POZOS, TROZO, VECES, Z0, pista } from './camino.js';
const b = Uint8Array.from(atob(pasillo.bloques), (c) => c.charCodeAt(0)), cubos = [], enPozo = (d, l) => POZOS.some(([a, z, c = -99, e = 99]) => d > a - 4 && d < z + 4 && l > c - 1 && l < e + 1);
for (let i = 0; i < b.length; i += 5) { const x = b[i] + pasillo.de[0], y = b[i + 1] + pasillo.de[1], z = b[i + 2] + pasillo.de[2]; if (y === 0 && x > -7 && x < 8 && z >= Z0 && pasillo.paleta[b[i + 3] + b[i + 4] * 256] === 'ochre_froglight') for (let k = 0; k < VECES; k++) cubos.push({ que: 'muro', luz: true, d: z + 0.5 + k * TROZO - Z0 - 5, lado: EJE - x - 0.5, medio: 0.5, largo: 0.5, alto: 1 }); }
const MUROS = [62, 118, 158];
export const forma = creaForma({
  id: 'nether', pista, ancho: 6.6, huecos: POZOS, rampas: [{ d: 40, largo: 7, alto: 1.6, lado: 3.4, medio: 1.8 }, { d: 140, largo: 8, alto: 2, lado: -3.4, medio: 1.8 }, { d: 206, largo: 8, alto: 2, lado: 0, medio: 1.8 }],
  cosas: [...cubos.filter((c) => c.d > 12 && c.d < 220 && !enPozo(c.d, c.lado) && !MUROS.some((m) => Math.abs(m - c.d) < 7)),
    ...MUROS.flatMap((d, i) => [{ que: 'muro', roca: true, d, lado: i % 2 ? 2.4 : -2.4, medio: 4.2, largo: 0.5, alto: 2 }]),
    { que: 'turbo', d: 28, lado: 3.4, medio: 1.2, largo: 2, alto: 0.4 }, { que: 'turbo', d: 72, lado: -4.6, medio: 1.2, largo: 2, alto: 0.4 }, { que: 'turbo', d: 130, lado: -3.4, medio: 1.2, largo: 2, alto: 0.4 },
    { que: 'aro', d: 43.5, lado: 3.4, medio: 1.9, largo: 0.5, alto: 3.4 }, { que: 'turbo', d: 192, lado: 0, medio: 1.2, largo: 2, alto: 0.4 }, { que: 'aro', d: 211, lado: 0, medio: 1.9, largo: 0.5, alto: 4 }, { que: 'aro', d: 144.5, lado: -3.4, medio: 1.9, largo: 0.5, alto: 3.8 }],
  madejas: [10, 14, 18, 34, 52, 56, 78, 88, 104, 112, 126, 154, 166, 176, 190, 211, 222].map((d, i) => ({ d, lado: [0, -3, 3, 3.4, 0, 2, -4.6, 4, -4, 0, -3.4, 0, 2, 3.6, 0, 0, 0][i], ...(d === 211 ? { alto: 4 } : {}) })), madeja: true, techos: [[-99, 999, 7]],
});
