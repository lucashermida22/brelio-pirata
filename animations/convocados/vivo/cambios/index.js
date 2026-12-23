// Los cambios de escena con las dos vivas a la vez. En ../../guion.json, la escena que entra lleva cambio: ['nombre', antes, tras]: los segundos que se pintan juntas a cada lado del corte.
// Si el nombre no está en CAMBIOS, es un corte.
// Cada uno, un fichero de esta carpeta, y su nombre aquí. Exporta:
//   glsl      vec4 mezcla(vec2 u, float x): x va de 0 a 1 en toda la ventana; vA(u) es la que sale y vB(u) la que entra (lo demás, en comun.glsl.js). Color ya multiplicado por su opacidad
//             seg son los segundos desde el corte, negativos antes
//   relojA(t), relojB(t)   opcionales: qué segundo de cada escena toca, contado también desde el corte. Si no, los dos van a la par con la película
//   camaraA(x, c, t), camaraB(x, c, t)   opcionales: retocan la cámara { pos, target, fov, giro } de cada una. En las de otro motor (otros.js) se devuelven solo los añadidos { giro, cabeceo, alabeo, fov, avance }
//   antes, tras   opcionales: segundos que dura a cada lado del corte, si no son los de la tabla
//   datos(t, aC)   opcional: los números del fotograma, hasta 384, que el dibujo lee en vec4 D[96]
//   niveles   opcional: con vAl(u, n) y vBl(u, n) se leen las escenas ya emborronadas (n, de 0 a 6)
//   sueltaA, cogeB   opcionales: hasta qué segundo hace falta seguir pintando la que sale, y desde cuál la que entra. Fuera de ahí la gráfica se dedica entera a la otra
//   pinta(g, { A, B, x, t, ancho, alto })   opcional, en vez de glsl: varias pasadas en WebGL2, con las dos texturas ya subidas y del revés (el cero, abajo)
// El sonido de cada uno va con el de la película: ../../sonido/
import * as llamada from './llamada.js';
import * as sube from './sube.js';
import * as aletazo from './aletazo.js';
import * as cresta from './cresta.js';
import * as campana from './campana.js';
import * as grano from './grano.js';
import * as gota from './gota.js';
import * as suelo from './suelo.js';
import * as latigazo from './latigazo.js';
import * as bokeh from './bokeh.js';
import * as bombo from './bombo.js';
import * as orbita from './orbita.js';
import * as cuchillo from './cuchillo.js';

export const CAMBIOS = { llamada, sube, aletazo, cresta, campana, grano, gota, suelo, latigazo, bokeh, bombo, orbita, cuchillo };

/** Los segundos de la transición con la que entra un tramo: { antes, tras }, o null si es un corte */
export function dura(T) { const c = T?.cambio, suyo = c && CAMBIOS[c[0]]; return suyo ? { antes: suyo.antes ?? c[1], tras: suyo.tras ?? c[2] } : null; }

/** El cambio que toca en el segundo t: { j, el tramo que entra; x, de 0 a 1; tras, si ya ha pasado el corte; suyo, lo que exporta su fichero } */
export function cambioEn(TRAMOS, j, t) {
  const mira = (k, tras) => { const T = TRAMOS[k], d = dura(T); if (!d || !T.zona || !TRAMOS[k - 1]?.zona || d.antes + d.tras <= 0) return null; const suyo = CAMBIOS[T.cambio[0]], s = t - T.de, x = (s + d.antes) / (d.antes + d.tras); return x >= 0 && x < 1 ? { j: k, x, t: s, tras, suyo, nombre: T.cambio[0], conA: s < (suyo.sueltaA ?? 1e3), conB: s >= (suyo.cogeB ?? -1e3) } : null; };
  return mira(j, true) || mira(j + 1, false);
}
