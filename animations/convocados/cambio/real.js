// Lo de verdad: la catarata del motor, pintada en su propio lienzo.
// Para poner otra cosa en su sitio basta con dar lo mismo:
//   { lienzo, tam(w, h, dpr), pinta(s, dt, corte) → true si ha pintado, espera(), datos(), fuera() }      s: segundo del plano de la catarata
import { crea } from '../../dragon/motor/index.js';

export async function catarata({ avisa, senal, ajustes }) {
  const lienzo = document.createElement('canvas'), m = await crea({ canvas: lienzo, avisa, senal, ajustes, solo: 'Cascada' }); let n = 0;
  return { lienzo, tam: m.tam, espera: m.espera, datos: () => m.datos(), fuera: () => m.fuera(), pinta(s, dt, corte) { m.pasa(s, dt, corte); const ha = m.pintados !== n; n = m.pintados; return ha; } };
}
