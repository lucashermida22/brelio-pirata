// El hilo que levanta el mundo sin parar la imagen
import { cuece } from '../casa/cuece.js';
import { sitio } from './sitio.js';
onmessage = () => { try { const r = cuece(sitio); postMessage(r, [r.caras, r.vuelan, r.tex.buffer]); } catch (e) { postMessage({ fallo: String(e?.stack || e) }); } };
