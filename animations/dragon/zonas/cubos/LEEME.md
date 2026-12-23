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
| `momentos-guion.js` | «La llamada de la Arenita»: segundos, cámara, actores y golpes de Pol, Joan y Ana |
| `momentos.js` | esos tres momentos como zonas y como planos |
| `momentos.html` | página para verlos seguidos |
| `cubos.wgsl.js` | luz, cielo y materiales |

El guion (cámara, vuelo y quién sale) es `../bloques/convocados-guion.js`, el mismo que usa el vídeo.

## Pol, Joan y Ana dicen que sí

```js
import { planosMomentos } from './zonas/cubos/index.js';
pelicula(m, planosMomentos('/datos/'));      // quince planos: uno por corte. Los de un mismo amigo comparten zona
```

- **Los segundos** se cambian solo en `TIEMPOS`, arriba de `momentos-guion.js`; todo lo demás se recoloca. `GOLPES` da el clac, el derrumbe, el pico, el pum y el sello.
- **Cada plano** trae `{ nombre, zona, desde, dur, golpes }`. La zona salta 0,1 s entre planos con corte: así ningún fotograma mezcla dos cámaras, y por eso hay que usar `desde` y no sumar duraciones.
- La zona de Ana sigue viva 2,6 s más allá de su último plano, para fundir sus luces con las farolas de Álvaro.
- La carta, el marcador y los textos no se pintan aquí.
- El dragón es un actor más (`quien: 'dragon'`): clip, sitio, giro, `cuello`, `testa`, una `zarpa` que se estira hasta donde se le diga, `lado` de sus cubos y `corta`, el plano del portal por el que sale.
- `momentoCubos(base, 'pol')` da una sola zona.

La carpeta de datos lleva además `derrumbe.json`, `torre.json` y las losas `*-torre.gz`. Salen del mundo con `../bloques/tools/derrumbe.mjs` y `malla.mjs --parche`, con las mismas texturas que el resto (sueltos: `arena`, `infierno` y `obsidiana`): si se rehace `texturas.bin`, se rehacen a la vez. Tampoco van al repositorio.

Para probarlo: `momentos.html?datos=/media/convocados/cubos/`.

## Pendiente

- Los fotogramas por segundo no están medidos con una gráfica de verdad.
- `mide_foto.py` da poco detalle en todos los planos: los dibujos del juego son de 16 × 16 y de color casi liso. Se comparan con el vídeo de la escena, no con fotos.
