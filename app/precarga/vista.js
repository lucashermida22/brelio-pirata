// Lo que enseña el panel de la precarga: cuánto se baja, cómo va y qué animaciones están ya. Las animaciones se llaman como en el selector:
// las escenas sorpresa van dentro de la suya, sin nombrarlas.
import './precarga.css';
import { $, esc } from '../util.js';
import { animIds, animLabel, saveData } from '../versus/runtime.js';
import { S, oye, empieza, cancela, mira } from './motor.js';

const mb = (n) => { const m = n / 1048576; return `${n > 0 && m < 1 ? 'menos de 1' : Math.round(m)} MB`; };
const nombre = (id) => (id ? animLabel(id).split(' · ')[0] : 'Piezas comunes');
const nombres = () => { const ids = animIds(), n = ids.map(nombre); return new Map([['', nombre('')], ...ids.map((id, i) => [id, n.indexOf(n[i]) !== n.lastIndexOf(n[i]) ? animLabel(id) : n[i]])]); };
const movil = () => navigator.connection?.type === 'cellular' || saveData();

// [estado, detalle, botón principal]
function textos() {
  const falta = S.total - S.listo, n = S.archivos - S.hechos, archivos = `${n} archivo${n === 1 ? '' : 's'}`;
  switch (S.fase) {
    case 'mira': return ['Mirando qué falta…', '', ''];
    case 'no': return ['Aquí no se puede', S.motivo, 'Volver a mirar'];
    case 'baja': return [S.pausa ? 'En pausa' : 'Bajando', S.pausa ? 'Sigue cuando acabe la animación' : nombres().get(S.grupo) || nombre(''), ''];
    case 'hecho': return ['Todo listo', 'Guardado en este dispositivo. Ya puedes lanzar cualquiera sin esperar a que baje.', ''];
    case 'fallo': {
      if (S.lleno) return ['No queda sitio', `Faltan ${archivos}. Libera espacio y sigue: lo bajado se conserva.`, 'Reintentar'];
      if (S.corte) return ['Se ha cortado la conexión', `Faltan ${archivos}. Lo bajado se conserva.`, 'Reintentar'];
      if (!n) return ['Falta un paso', 'Está todo bajado, pero el navegador aún no lo usa.', 'Reintentar'];
      return [`${n === 1 ? 'Ha fallado' : 'Han fallado'} ${archivos}`, 'El resto está guardado.', 'Reintentar'];
    }
    default: {
      if (!n) return ['Falta un paso', 'Está todo bajado, pero el navegador aún no lo usa.', 'Terminar'];
      const nota = S.justo ? ' Puede que no quepa: vas justo de espacio.' : '';
      return S.hechos ? [`Faltan unos ${mb(falta)}`, `Ya tienes ${mb(S.listo)}.${nota}`, 'Seguir'] : [`Son unos ${mb(S.total)}`, (movil() ? 'Ojo, vas con datos móviles: mejor con wifi.' : 'Mejor con wifi.') + nota, 'Bajar todo'];
    }
  }
}

export const vista = () => ({
  titulo: 'Precargar todo', sub: 'Quita esperas y tirones de carga. No hace más potente el móvil.', cerrar: 'Cerrar la precarga', quieta: saveData(),      // con ahorro de datos no se baja ni a Mati
  mesa: `<section class="ch-carta" data-tono="normal"><header><b>I</b><h3>La descarga</h3><p>Modelos, texturas, música y vídeos</p></header>
<div class="pc-cuerpo"><p class="pc-estado"></p><p class="pc-detalle"></p><div class="pc-barra" role="progressbar" aria-label="Descarga" aria-valuemin="0" aria-valuemax="100"><i></i></div><p class="pc-cuenta"></p>
<div class="pc-botones"><button type="button" class="pc-boton" data-pc="va"></button><button type="button" class="pc-boton pc-otro" data-pc="no">Cancelar</button></div><p class="pc-voz" role="status"></p></div></section>
<section class="ch-carta" data-tono="cian"><header><b>II</b><h3>Las animaciones</h3><p>Cada una, con lo que pesa</p></header><ul class="pc-lista"></ul></section>`,
  monta(d) {
    const q = (s) => $(s, d), va = q('[data-pc=va]'), no = q('[data-pc=no]'), barra = q('.pc-barra'), ul = q('.pc-lista'), nom = nombres(); let filas = null, dicho = '', cuadro = 0;
    function pinta() {
      cuadro = 0; const [estado, detalle, boton] = textos(), k = S.total ? S.listo / S.total : 0, pct = S.fase === 'hecho' ? 100 : Math.min(99, Math.floor(k * 100)), foco = d.contains(document.activeElement) && document.activeElement.dataset?.pc;
      q('.pc-estado').textContent = estado; q('.pc-detalle').textContent = detalle; barra.setAttribute('aria-valuenow', pct); $('i', barra).style.transform = `scaleX(${S.total ? Math.min(1, k) : 0})`;
      q('.pc-cuenta').textContent = S.archivos ? `${mb(S.listo)} de ${mb(S.total)}, ${S.hechos} de ${S.archivos} archivos` : '';
      va.hidden = !boton; va.textContent = boton; no.hidden = S.fase !== 'baja';
      if (foco && (foco === 'va' ? va : no).hidden) (va.hidden ? (no.hidden ? q('.ch-cierra') : no) : va).focus({ preventScroll: true });      // el botón que tenía el foco se ha ido: que no se pierda
      if (S.grupos.size && filas?.de !== S.grupos) {
        ul.innerHTML = [...S.grupos].map(([id, g]) => `<li><div><span>${esc(nom.get(id) || nombre(''))}</span><small>${mb(g.total)}</small><b></b></div></li>`).join('');
        filas = new Map([...S.grupos.keys()].map((id, i) => [id, ul.children[i]])); filas.de = S.grupos;
      }
      filas?.forEach((li, id) => { const g = S.grupos.get(id), p = g.total - g.listo < 1 ? 100 : Math.min(99, Math.floor(g.listo / g.total * 100)); $('b', li).textContent = p === 100 ? 'Lista' : p ? `${p} %` : ''; li.classList.toggle('pc-ya', p === 100); });
      // en voz alta, solo los cambios de estado y cada cuarto
      const di = S.fase === 'baja' && !S.pausa ? `Bajando, ${Math.floor(pct / 25) * 25} %` : `${estado}. ${detalle}`; if (di !== dicho) q('.pc-voz').textContent = dicho = di;
    }
    va.addEventListener('click', () => (S.fase === 'no' ? mira() : empieza())); no.addEventListener('click', cancela);
    const calla = oye(() => { cuadro ||= requestAnimationFrame(pinta); }); pinta();
    return () => { calla(); cancelAnimationFrame(cuadro); };
  },
});
