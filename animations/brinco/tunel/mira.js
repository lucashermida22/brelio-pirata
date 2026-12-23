// Cámara del túnel: va detrás y por encima, sigue la pista con retraso y se ladea con ella. Sale solo de la partida, sin memoria.
import { curva, sitio } from './forma.js';
import { v } from '../../../motor/webgpu/mates.js';
/** { pos, target, fov, arriba, near, far } para juego.ve. aspecto: ancho entre alto; en un móvil de pie se aleja. */
export function miraTunel(ve, aspecto = 1.78) {
  const d = ve.d, alto = ve.alto || 0, lado = ve.lado || 0, k = Math.min(1, Math.max(0, d / 26)), lejos = (5.6 + 1.6 * k) * (aspecto < 1 ? 1.35 : 1);
  const de = curva(d - lejos), a = curva(d + 13), n = v.norma(v.mas(v.por(de.n, 0.45), curva(d).n, 0.55));
  const pos = v.mas(v.mas(de.p, v.cruz(de.t, de.n), lado * 0.62), n, 3.15 + alto * 0.45), target = v.mas(sitio(d + 13, lado * 0.35, 1.35 + alto * 0.3), a.t, 0);
  return { pos, target, arriba: n, fov: (aspecto < 1 ? 74 : 60) + 6 * Math.min(1, (ve.rapidez || 0) / 22), near: 0.2, far: 3000 };
}
