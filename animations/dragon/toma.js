// Pinta una toma del vídeo fotograma a fotograma, cada uno como una foto: media de muchas muestras, con el desenfoque de movimiento de una cámara.
// La graba tools/toma.mjs.  ?plano=plano-cresta  ?an=1920&al=1080  ?muestras=24  ?paso=1 nubes a tamaño real, 2 a la mitad
import { crea } from '../../motor/webgpu/index.js';
import { nubes } from './zonas/nubes/index.js';
const q = new URLSearchParams(location.search), n = (k, x) => +(q.get(k) || x), an = n('an', 1920), al = n('al', 1080), muestras = n('muestras', 24), plano = q.get('plano') || 'plano-cresta', foto = plano === 'plano-cresta';
const lienzo = document.body.appendChild(document.createElement('canvas')), copia = document.createElement('canvas'); lienzo.style.width = `${an}px`; lienzo.style.height = `${al}px`; copia.width = an; copia.height = al;
try {
  const m = await crea({ canvas: lienzo, zona: nubes(new URL('assets/', import.meta.url).href, plano), escala: 1, ajustes: { sombra: 64, nubePaso: n('paso', 1), nubePasos: n('pasos', foto ? 260 : 200), nubeLuz: foto ? [4, 4, 4] : [192, 96, 128], nubeFoto: foto && {}, ...(q.has('textura') && { textura: n('textura', 2048) }) } });
  m.tam(an, al, 1);
  /** Fotograma i, como JPEG en base64. */
  window.toma = async (i, fps = 30) => {
    await m.retrato(i / fps, { muestras, alCada: (k) => { if (k === muestras) copia.getContext('2d').drawImage(lienzo, 0, 0, an, al); } });
    return copia.toDataURL('image/jpeg', 0.98).split(',')[1];
  };
  window.lista = true;
} catch (e) { window.falla = String(e?.stack || e); }
