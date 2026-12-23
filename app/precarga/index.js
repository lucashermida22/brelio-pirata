// Precargar todo: el gemelo del botón de la chuleta. Se despliega igual (app/chuleta/panel.js) y enseña cómo va la descarga (motor.js).
import { $, toast } from '../util.js';
import { conecta } from '../chuleta/index.js';

let motor = null;
export function initPrecarga() {
  const b = $('#precargaBtn'), txt = $('#precargaTxt'), nombre = txt.textContent; let antes = '';
  conecta(b, async () => {
    const [v, m] = await Promise.all([import('./vista.js'), import('./motor.js')]);
    if (!motor) { motor = m; m.oye((S) => {      // con el panel cerrado, el propio botón dice cómo va
      txt.textContent = S.fase === 'baja' ? `Bajando ${Math.floor(S.listo / S.total * 100)} %` : S.fase === 'hecho' ? 'Todo listo' : nombre;
      if (antes === 'baja' && !document.querySelector('dialog.chuleta')) { if (S.fase === 'hecho') toast('Animaciones bajadas: todo listo'); else if (S.fase === 'fallo') toast('La precarga no ha terminado. Ábrela para reintentar'); }
      antes = S.fase;
    }); }
    m.mira(); return v.vista();
  }, 'No se ha podido abrir la precarga. Prueba otra vez');
}
