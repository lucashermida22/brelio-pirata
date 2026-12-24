// La escena 5 con el motor propio, con la misma forma que escena-three.js:  const M = await crea({ canvas }); M.tam(ancho, alto, densidad); await M.cuadro(s)
import { crea as motor } from '../../../motor/webgpu/index.js';
import { mati } from './zona.js';
export async function crea({ canvas, avisa = () => {} }) {
  const m = await motor({ canvas, zona: mati(), avisa }); let ant = 0;
  return {
    m, tam: m.tam,
    async cuadro(s) { const d = s - ant; if (m.cuadro(s, d > 0 && d < .1 ? d : 1 / 60, m.cam(s))) ant = s; },
    // un segundo suelto: varios fotogramas, para que el suavizado junte su imagen
    async quieto(s, n = 12) { for (let i = 0; i < n; i++) { await m.espera(); m.cuadro(s, 1 / 60, { ...m.cam(s), corte: i === 0 }); } ant = s; await m.espera(); },
  };
}
