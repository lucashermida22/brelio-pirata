# Zona de cubos

El mundo de cubos de «Convocados» (36 a 54 s) en el motor común: bloques, agua, cristales, cielo de tarde, nubes, pasillo del Nether, las figuras de los amigos y el dragón volviéndose de cubos.

```js
import { cubos, planosCubos } from './zonas/cubos/index.js';
pelicula(m, planosCubos('/datos/'));                                // m: el motor ya creado con el primer plano; la escena entera, 18 s, en nueve planos
motor({ zona: cubos('/datos/', { tramo: [5, 6.4], ver: 380 }) });    // uno solo
motor({ zona: cubos('/datos/', { plano }) });                        // con otra cámara, en el formato de los demás planos y coordenadas del juego
```

`base` es la carpeta de datos: **mallas del servidor, texturas del juego y figuras. No van en el repositorio ni en la web**, así que esta zona solo funciona donde esté esa carpeta. La hace `../bloques/tools/malla.mjs`.

| Opción | Qué hace |
|---|---|
| `tramo` | segundos de la escena, sin cruzar un corte seco |
| `ver` | hasta dónde hay mundo, en metros; en modo foto, 600 |
| `hora` | `tarde` o `dia`; dentro del Nether no cuenta |

| Fichero | Qué hace |
|---|---|
| `index.js` | la zona y sus planos |
| `mundo.js` | lee las mallas, monta el atlas de dibujos y pinta el mundo |
| `vivos.js` | figuras, y el dragón en cubos calculado en cada fotograma |
| `estanque.js` | los tres primeros segundos: mueve la escena de `../bloques/cubos.js` y la pinta con este motor |
| `cubos.wgsl.js` | luz, cielo y materiales |

El guion (cámara, vuelo y quién sale) es `../bloques/convocados-guion.js`, el mismo que usa el vídeo.

## Pendiente

- Los fotogramas por segundo no están medidos con una gráfica de verdad.
- `mide_foto.py` da poco detalle en todos los planos: los dibujos del juego son de 16 × 16 y de color casi liso. Se comparan con el vídeo de la escena, no con fotos.
