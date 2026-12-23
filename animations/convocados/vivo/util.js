export const pinza = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const crea = (que, clase, dentro) => { const e = document.createElement(que); if (clase) e.className = clase; if (dentro) dentro.append(e); return e; };
/** Los letreros de la tabla que se pintan sueltos, y con qué forma (encima.js). Los demás son de cada escena o avisos de la partida */
export const ROTULOS = { '¿Con todo?': 'bocadillo', 'No puc, que estic fent feina!': 'bocadillo', LERELIO: 'titulo' };
/** De 0 a 1 entre a y b, arrancando y frenando suave */
export const suave = (a, b, x) => { const k = pinza((x - a) / (b - a)); return k * k * (3 - 2 * k); };
