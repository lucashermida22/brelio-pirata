// Chuleta de atajos: el botón del pie de página. Al abrirla, Mati (el 3D de «sagrada») cae del cielo, se quita la careta y te reta a un pulso: si le ganas, te la da.
// Aquí solo está el botón. Lo demás (panel.js, escena.js, pulso.js) no se descarga hasta que se pulsa.
import { $, toast } from '../util.js';
import { contextoComun } from '../volume.js';
import { vs } from '../versus/state.js';

export const SONIDO = 'chuleta/entrada.mp3';
export const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const panel = () => import('./panel.js');

/** Un botón del pie que abre el panel. `vista`: función que trae lo que enseña (sin ella, los atajos) */
export function conecta(b, vista, falla = 'Mati no encuentra la chuleta. Prueba otra vez') {
  let abriendo = false;
  b.addEventListener('click', async () => {
    if (vs.open || abriendo) return; abriendo = true;
    if (!quieto()) contextoComun();      // el sonido hay que despertarlo dentro del toque
    try { const [p, v] = await Promise.all([panel(), vista?.()]); p.abre(b, v); } catch (e) { console.error('[chuleta]', e); toast(falla); } finally { abriendo = false; }
  });
}

export function initChuleta() { conecta($('#chuletaBtn')); }
