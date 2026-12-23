// La carretera del final: sale de la boca del túnel, baja y se corta en el aire delante del tejado. La usan la partida (forma.js) y el dibujo (vivos.js).
export const BOCA = [-6, 30, -66], FIN = -9, ANCHO = 3;      // centro de la boca, dónde se corta la carretera y cuántos bloques hay a cada lado del centro
/** Cuándo queda puesto cada bloque: segundos de la primera ola y de la última */
export const OLA = [0.75, 6.6];
const suave = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
/** Centro [x] y alto [y] de la carretera en z */
export const camino = (z) => { const k = Math.min(1, Math.max(0, (z - BOCA[2]) / (FIN - BOCA[2]))); return [BOCA[0] + 7 * suave(k) + 5 * Math.sin(k * Math.PI * 1.5) * (1 - k), 26 - 13.5 * suave(k * 0.8) / suave(0.8) - 1.2 * Math.sin(k * 9) * (1 - k)]; };
