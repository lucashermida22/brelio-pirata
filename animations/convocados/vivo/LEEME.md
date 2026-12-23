# «Convocados» en vivo

El tráiler entero (98,5 s) como una animación más de Lerelio: cada escena se pinta en el momento, a la resolución de la pantalla, y el sonido manda. Se elige en la portada, «Convocados · La película». Sin pasar por la portada: `ver.html`, en esta carpeta.

| Archivo | Qué hace |
|---|---|
| `tramos.js` | el guion: qué escena va en cada segundo |
| `zonas.js` | con qué se pinta cada una |
| `director.js` | prepara las escenas por detrás, una a una, y suelta las que ya han pasado |
| `encima.js` | letras, rótulos y lo que cae encima de la imagen |
| `play.js` | la sala: reloj, sonido, vídeo de base, mandos y cierre |
| `desierto.js`, `sierra.js` | esos dos planos de `pruebas/`, hechos escena |

**El vídeo de base** corre siempre por debajo, mudo y a la vez. Se ve en los tramos que aún no se pintan en vivo (el ojo, las nubes, Álvaro y del 73 al final), y también si una escena no llega a tiempo, si falla o si no hay WebGPU. Por eso la película nunca se para a cargar.

**Para pasar un tramo a vivo:** se añade la escena en `zonas.js` y su nombre en `tramos.js`. Si necesita letras encima, en `encima.js`: el vídeo de base ya lleva las suyas.

## Lo que no está en el repo

`media/convocados/` está en `.gitignore`: `base.mp4` y `cubos/`, que es vuestro mundo de Minecraft con los dibujos del juego. Ni uno ni otro se pueden publicar. Sin `cubos/`, esa parte sale en vídeo; sin `base.mp4`, lo que no va en vivo sale en negro.

## Para probar

`?datos` enseña fotogramas por segundo, el peor tirón y qué escenas están listas · `?t=24` empieza en ese segundo · `?pinta=0` todo en vídeo · `?delante=9` más escenas en memoria a la vez (de fábrica, 7) · `?ligera` sombras y texturas pequeñas.
