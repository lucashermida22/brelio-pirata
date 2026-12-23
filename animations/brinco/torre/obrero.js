// El hilo que levanta el mundo sin parar la imagen
import { cuece } from '../casa/cuece.js';
import { trae } from '../casa/relieve.js';
import { real, sitio } from './sitio.js';
onmessage = async () => { try { const R = await trae('torre'), r = cuece(R ? real(R) : sitio); postMessage(r, [r.caras, r.vuelan, r.tex.buffer]); } catch (e) { postMessage({ fallo: String(e?.stack || e) }); } };
