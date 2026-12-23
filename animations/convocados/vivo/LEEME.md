# «Convocados» en vivo

La película entera como una animación más de Lerelio: cada escena se pinta en el momento, a la resolución de la pantalla, y el sonido manda. Se elige en la portada, «Convocados · La película». Sin pasar por la portada: `ver.html`, en esta carpeta.

Todos los tiempos salen de una sola tabla, `../guion.json` (la lee `../guion.js`): cuánto dura cada escena, a qué ritmo corre, cuándo suben el marcador y las cartas, y con qué transición se entra. El sonido lee la misma. Lo que aún no tiene quien lo pinte se ve en negro.

| Archivo | Qué hace |
|---|---|
| `tramos.js` | con qué zona se rueda cada escena de la tabla; de ahí sale la película cortada en tramos |
| `zonas.js` | cómo se crea cada zona |
| `otros.js` | las escenas que no van en el motor común, cada una con su lienzo: el grupo, el juego cutre y, en su propio hilo (`otros.obrero.js`), Álvaro, Lucas y Jordi |
| `director.js` | prepara las escenas antes de que hagan falta, las pinta a escondidas una vez para que ninguna dé un tirón y suelta las que ya han pasado. Durante una transición pinta dos a la vez |
| `cambios/` | las transiciones. El contrato está al principio de `cambios/index.js`; la que no esté ahí es un corte. Los segundos que dura cada una los pone su fichero (`antes`, `tras`); su sonido va con el de la película, en `../sonido/` |
| `paso.js` | mezcla las dos imágenes con el sombreador de la transición |
| `encima.js` | lo que va encima: el marcador, las cartas de aumento y los rótulos |
| `partida.js` | la interfaz de partida: retratos, barras de vida, mapa con pings y avisos |
| `play.js` | la sala: reloj, sonido, mandos y cierre |

**Para añadir una escena:** se crea en `zonas.js` y se pone su nombre en `RODAJE`, en `tramos.js`. Si es de la partida, la zona puede llevar `cabezas(escena, segundo, forma)`, que devuelve ocho `[x, y]` en fracciones de la imagen (Alex, Pol, Joan, Ana, Álvaro, Mati, Lucas y Jordi; `null` si no se ve): ahí van las barras de vida. Sin eso salen en corro.

## Lo que no está en el repo

`media/convocados/` está en `.gitignore`: `cubos/`, que es vuestro mundo de Minecraft con los dibujos del juego, `figuras/` y `jordi/`. Nada de eso se puede publicar. Sin `cubos/`, esa parte sale en negro.

## Para probar

<<<<<<< HEAD
`?datos` enseña fotogramas por segundo, el peor tirón y qué escenas están listas · `?t=24` empieza en ese segundo · `?pinta=0` sin imagen, solo lo de encima · `?delante=3` gigas de escenas en memoria a la vez (de fábrica, 3,2; con menos de 8 GB de memoria, 1,5) · `?pasos` en `ver.html`, un botón por transición (con el ratón arriba) que salta a tres segundos antes · `?ligera` sombras y texturas pequeñas.
=======
`?datos` enseña fotogramas por segundo, el peor tirón y qué escenas están listas · `?t=24` empieza en ese segundo · `?pinta=0` sin imagen, solo lo de encima · `?delante=3` gigas de escenas en memoria a la vez (de fábrica, 1,4; con menos de 8 GB de memoria, 1) · `?ligera` sombras y texturas pequeñas.
>>>>>>> 00c5f42

No guardes archivos mientras corre: la página se recarga y a medias se queda colgada.
