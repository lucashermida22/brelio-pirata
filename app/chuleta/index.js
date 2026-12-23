// Chuleta de atajos: el botón del pie de página. Al abrirla, Mati (el 3D de «sagrada») cae del cielo, se quita la careta y te la da en cartas.
// Aquí solo está el botón y la descarga de fondo; lo demás (panel.js, escena.js) llega después.
import { $, webglOK, toast } from '../util.js';
import { urlOf } from '../media.js';
import { contextoComun } from '../volume.js';
import { isOpen, saveData } from '../versus/runtime.js';
import { vs } from '../versus/state.js';

export const SONIDO = 'chuleta/entrada.mp3';
export const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const panel = () => import('./panel.js');

// Descarga de fondo: con la página en reposo, de una en una y con la prioridad más baja. Si arranca una animación, se corta lo que esté bajando
// y se sigue cuando termine. Solo llena la caché del navegador: no compila ni monta nada, así que no puede dar tirones.
function calienta() {
  if (saveData() || quieto() || !webglOK()) return;
  const reposo = window.requestIdleCallback || ((f) => setTimeout(f, 1500)), cola = [];
  const paso = async () => {
    if (isOpen()) return void setTimeout(paso, 2500);
    const url = cola[0]; if (!url) return;
    const corta = new AbortController(), ojo = setInterval(() => { if (isOpen()) corta.abort(); }, 120);
    try { const r = await fetch(url, { priority: 'low', signal: corta.signal }); await r.arrayBuffer(); cola.shift(); }
    catch (e) { if (!corta.signal.aborted) cola.shift(); }      // si falla de verdad, ya se bajará al abrirla
    clearInterval(ojo); reposo(paso, { timeout: 8000 });
  };
  const empieza = async () => {
    if (isOpen()) return void setTimeout(empieza, 2500);
    try { const p = await panel(), e = await p.escena(); cola.push(...e.FICHEROS, urlOf(SONIDO)); paso(); } catch (e) { /* al abrirla se vuelve a intentar */ }
  };
  setTimeout(() => reposo(empieza, { timeout: 8000 }), 5000);      // después de lo que precarga la portada
}

/** Un botón del pie que abre el panel. `vista`: función que trae lo que enseña (sin ella, los atajos) */
export function conecta(b, vista, falla = 'Mati no encuentra la chuleta. Prueba otra vez') {
  let abriendo = false;
  b.addEventListener('click', async () => {
    if (vs.open || abriendo) return; abriendo = true;
    if (!quieto()) contextoComun();      // el sonido hay que despertarlo dentro del toque
    try { const [p, v] = await Promise.all([panel(), vista?.()]); p.abre(b, v); } catch (e) { console.error('[chuleta]', e); toast(falla); } finally { abriendo = false; }
  });
}

export function initChuleta() {
  conecta($('#chuletaBtn'));
  if (document.readyState === 'complete') calienta(); else addEventListener('load', calienta, { once: true });
}
