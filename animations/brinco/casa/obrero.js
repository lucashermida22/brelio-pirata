// El hilo que levanta el mundo sin parar la imagen
import { cuece } from './cuece.js';
onmessage = () => { try { const r = cuece(); postMessage(r, [r.caras, r.vuelan, r.tex.buffer]); } catch (e) { postMessage({ fallo: String(e?.stack || e) }); } };
