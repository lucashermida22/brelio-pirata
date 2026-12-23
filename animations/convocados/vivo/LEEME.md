# «Convocados» en vivo

El tráiler entero (98,5 s) como una animación más de Lerelio: cada escena se pinta en el momento, a la resolución de la pantalla, y el sonido manda. Se elige en la portada, «Convocados · La película». Sin pasar por la portada: `ver.html`, en esta carpeta.

| Archivo | Qué hace |
|---|---|
| `tramos.js` | el guion: qué escena va en cada segundo |
| `zonas.js` | con qué se pinta cada una |
| `otros.js` | las escenas que van en three.js, cada una con su lienzo y en su propio hilo (`otros.obrero.js`): Álvaro y «Todos» |
| `director.js` | prepara antes de empezar las escenas del motor común y pinta a escondidas unos segundos de cada una, para que luego ninguna dé un tirón. Con la película en marcha suelta las que ya han pasado y prepara las de `otros.js` |
| `paso.js`, `pasos.glsl.js` | las transiciones: mezclan la escena que sale con la que entra, sea del motor, de three.js o del vídeo. Cuál y cuánto dura, en `tramos.js` (`paso`). El vídeo de base va sin ellas |
| `encima.js` | letras, rótulos y lo que cae encima de la imagen |
| `play.js` | la sala: reloj, sonido, vídeo de base, mandos y cierre |
| `desierto.js`, `sierra.js` | esos dos planos de `pruebas/`, hechos escena |

**El vídeo de base** corre siempre por debajo, mudo y a la vez. Se ve en los tramos que aún no se pintan en vivo (el ojo, las nubes, los cuatro mundos y del 87 al final), y también si una escena no llega a tiempo, si falla o si no hay WebGPU. Por eso, una vez en marcha, la película nunca se para a cargar. Al copiarlo, comprueba con `ffprobe` que dura 98,5 s: a medio codificar parece un archivo normal, pero no se abre.

**Para pasar un tramo a vivo:** se añade la escena en `zonas.js` y su nombre en `tramos.js`. Si necesita letras encima, en `encima.js`: el vídeo de base ya lleva las suyas.

## Lo que no está en el repo

`media/convocados/` está en `.gitignore`: `base.mp4`, `figuras/` (los amigos de «Todos») y `cubos/`, que es vuestro mundo de Minecraft con los dibujos del juego. Nada de eso se puede publicar. Sin `cubos/`, esa parte sale en vídeo; sin `base.mp4`, lo que no va en vivo sale en negro.

## Para probar

`?datos` enseña fotogramas por segundo, el peor tirón y qué escenas están listas · `?t=24` empieza en ese segundo · `?pinta=0` todo en vídeo · `?delante=3` gigas de escenas en memoria a la vez (de fábrica, 3,2; con menos de 8 GB de memoria, 1,5) · `?ligera` sombras y texturas pequeñas.
