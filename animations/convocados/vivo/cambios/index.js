import * as gota from './gota.js';
import * as bokeh from './bokeh.js';
import * as bombo from './bombo.js';
import * as cuchillo from './cuchillo.js';

// Los cambios de escena con las dos vivas a la vez. En ../../guion.json, la escena que entra lleva cambio: ['nombre', antes, tras]: los segundos que se pintan juntas a cada lado del corte.
// Si el nombre no está en CAMBIOS, es un corte.
// Cada uno, un fichero de esta carpeta, y su nombre aquí. Exporta:
//   glsl      vec4 mezcla(vec2 u, float x): x va de 0 a 1 en toda la ventana; vA(u) es la que sale y vB(u) la que entra (lo demás, en comun.glsl.js). Color ya multiplicado por su opacidad
//             seg son los segundos desde el corte, negativos antes
//   relojA(t), relojB(t)   opcionales: qué segundo de cada escena toca, contado también desde el corte. Si no, los dos van a la par con la película
//   camaraA(x, c, t), camaraB(x, c, t)   opcionales: retocan la cámara { pos, target, fov, giro } de cada una. En las de otro motor (otros.js) se devuelven solo los añadidos { giro, cabeceo, alabeo, fov, avance }
//   datos(t, aC)   opcional: los números del fotograma, hasta 384, que el dibujo lee en vec4 D[96]
//   niveles   opcional: con vAl(u, n) y vBl(u, n) se leen las escenas ya emborronadas (n, de 0 a 6)
//   pinta(g, { A, B, x, t, ancho, alto })   opcional, en vez de glsl: varias pasadas en WebGL2, con las dos texturas ya subidas y del revés (el cero, abajo)
export const CAMBIOS = { gota, bokeh, bombo, cuchillo };

/** El cambio que toca en el segundo t: { j, el tramo que entra; x, de 0 a 1; tras, si ya ha pasado el corte; suyo, lo que exporta su fichero } */
export function cambioEn(TRAMOS, j, t) {
  const mira = (k, tras) => { const T = TRAMOS[k], c = T?.cambio, suyo = c && CAMBIOS[c[0]]; if (!suyo || !T.zona || !TRAMOS[k - 1]?.zona || c[1] + c[2] <= 0) return null; const x = (t - T.de + c[1]) / (c[1] + c[2]); return x >= 0 && x < 1 ? { j: k, x, t: t - T.de, tras, suyo, nombre: c[0] } : null; };
  return mira(j, true) || mira(j + 1, false);
}
