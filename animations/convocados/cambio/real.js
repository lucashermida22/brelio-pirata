// Lo de verdad: la catarata del motor, pintada en su propio lienzo.
// Para poner otra cosa en su sitio basta con dar lo mismo:
//   { lienzo, tam(w, h, dpr), pinta(s, dt, corte) → true si ha pintado, espera(), escala(x), datos(), fuera() }      s: segundo del plano de la catarata; escala es opcional
import { crea } from '../../dragon/motor/index.js';

// Sin el balón que trae el plano: era de una historia vieja.
export async function catarata({ avisa, senal, ajustes }) {
  const lienzo = document.createElement('canvas'), m = await crea({ canvas: lienzo, avisa, senal, ajustes: { balon: false, ...ajustes }, solo: 'Cascada' });
  let n = 0;
  return { lienzo, tam: m.tam, espera: m.espera, escala: m.escala, datos: () => m.datos(), fuera: () => m.fuera(), pinta(s, dt, corte) { m.pasa(s, dt, corte); const ha = m.pintados !== n; n = m.pintados; return ha; } };
}
