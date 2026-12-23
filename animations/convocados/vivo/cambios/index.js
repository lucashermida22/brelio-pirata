// Los cambios de escena con las dos vivas a la vez. En tramos.js, el tramo que entra lleva cambio: ['nombre', antes, tras]: los segundos que se pintan juntas a cada lado del corte.
// Cada uno, un fichero de esta carpeta, y su nombre aquí. Exporta:
//   glsl      vec4 mezcla(vec2 u, float x): x va de 0 a 1 en toda la ventana; vA(u) es la que sale y vB(u) la que entra (lo demás, en COMUN de pasos.glsl.js). Color ya multiplicado por su opacidad
//   camaraA(x, c), camaraB(x, c)   opcionales: retocan la cámara { pos, target, fov, giro } de cada una. En las de otro motor (otros.js) se devuelven solo los añadidos { giro, cabeceo, alabeo, fov, avance }
//   pinta(g, { A, B, x, t, ancho, alto })   opcional, en vez de glsl: varias pasadas en WebGL2, con las dos texturas ya subidas y del revés (el cero, abajo)
export const CAMBIOS = {};

/** El cambio que toca en el segundo t: { j, el tramo que entra; x, de 0 a 1; tras, si ya ha pasado el corte; suyo, lo que exporta su fichero } */
export function cambioEn(TRAMOS, j, t) {
  const mira = (k, tras) => { const T = TRAMOS[k], c = T?.cambio, suyo = c && CAMBIOS[c[0]]; if (!suyo) return null; const x = (t - T.de + c[1]) / (c[1] + c[2]); return x >= 0 && x < 1 ? { j: k, x, tras, suyo, nombre: c[0] } : null; };
  return mira(j, true) || mira(j + 1, false);
}
