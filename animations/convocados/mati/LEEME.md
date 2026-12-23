# Mati, en «La llamada de la Arenita»

Dieciocho segundos, en directo en el navegador. Se ve en `/animations/convocados/mati/ver.html` (`?s=4.2` se queda en ese segundo de pantalla, `?fila` enseña a Mati en la fila de la escena 7). Hace falta WebGPU.

Nada de esto lo carga todavía la web.

| Archivo | Qué es |
|---|---|
| `assets/mati.glb` | Mati, su Stand y la careta, con esqueleto. Clips `escena5` (0 a `DURA`) y `fila` (en bucle, sin careta). El nodo vacío `Carta` lleva el sitio y el giro de la carta que caza en el aire |
| `acto.js` | El guion: cuánto dura cada toma (`RITMO`), cámaras (`CAMARAS`), fondo y luz de cada plano (`AMBIENTE`), golpes a tinta, viento, humo. Sin motor |
| `mati.wgsl.js` | El dibujo en WGSL, sin motor. |
| `paletas.js` | Los colores por zona |
| `zona.js`, `zona.wgsl.js`, `esqueleto.js`, `decorado.js`, `escena-motor.js` | La escena como zona del motor propio. `sitioCarta(t)` da la matriz de la carta pequeña |
| `arena.js` | La arena de la llamada: la estela que llega, el golpe en la mano, el anillo alrededor de la carta y la columna con el Stand |
| `escena-three.js` | Solo `?fila`: Mati en la fila de la escena 7, con three.js |
| `assets/fondo-*.webp` | Los fondos pintados: `ciudad`, `fuego` y `vortice`, uno por plano; `azotea`, recortada, y `suelo`, las losas, que se repiten sin costura |
| `assets/ciudad-*.webp` | La ciudad desde arriba: `alto`, la pintura; `relieve`, la altura de cada punto (blanco, 34 m sobre la calle); `azotea` y `fachada`, la casa de Mati. Se levanta desde `PROYECTOR`, en `acto.js`: la cámara tiene que acabar cerca de ese punto, o la pintura se estira |
| `dragon.js`, `assets/dragon-tinta.bin` | El dragón que asoma detrás del Stand y de Mati, dibujado con la misma tinta. Sitio, tamaño y segundos, en `DRAGON` y `dragon(s)` de `acto.js`; colores, en `paletas.js`. Solo motor propio |
| `assets/carta-mati.webp` | La carta que caza: cara y dorso. Rojo, el trazo; verde, la luz; azul, el esmalte. La saca `../carta/tools/chicas.py` |
| `tools/hornea-dragon.mjs` | Lo saca del `dragon.glb` del tráiler. Hay que repetirlo si cambia `DRAGON.clip` o el modelo |
| `tools/hornea.mjs` | Vuelve a sacar el GLB: `node animations/convocados/mati/tools/hornea.mjs`. Las poses, en `tools/poses.mjs` |

El Stand va en `ESTANTE.pos` a escala `ESTANTE.talla`: el GLB lo trae a tamaño de persona y en el origen. Pinta una vez los segundos de `CALIENTA` antes de empezar, y no cambies de destino a mitad de escena: preparar materiales da saltos. Con el Stand (`PLANO.stand`), la careta está escondida bajo el suelo.

## Cómo está contada

Hay dos relojes. `t` son los segundos de pantalla, de 0 a `LARGO` (18), y es lo que se le pasa a la zona. `s` son los de la acción, de 0 a `DURA`, que son los del esqueleto. `RITMO` dice cuánto dura en pantalla cada trozo de la acción: para alargar una pausa se cambia ahí un número y no se toca nada más. `segundo(t)` pasa de pantalla a acción, y `cuando(s)`, al revés. El viento, la lluvia y la arena van con `t`, así que una pausa no se queda muerta.

| Pantalla | Qué pasa |
|---|---|
| 0 a 4,2 | Página de manga a tinta, Mati de espaldas. Hasta 2,6 no pasa nada, a propósito. Luego entra la arena y trae el color |
| 4,2 a 5,7 | Caza la carta sin mirar, en 4,43 |
| 5,7 a 10,3 | Vuelve la cara y se queda. A la derecha hay sitio: desde 7,5 la película pone ahí encima la carta grande |
| 10,3 a 12,3 | Se arranca la careta, en 10,7 |
| 12,3 a 18 | Sale el Stand, entero en 13,9, y se queda. En 16,6 empuja la cámara al cielo, y debajo queda la ciudad de noche |

La carta grande, el marcador y los textos no son de esta zona: los pinta la película por encima. Los golpes caen en `MARCA`, y la música tiene que ir con `cuando(MARCA.x)`. Cada pose de fuerza lleva antes la suya de impulso.

## De dónde sale

La figura, la ropa y la cara son las de `animations/selecciones/sagrada`, con sus licencias en `animations/selecciones/sagrada/CREDITOS-mati3d.txt`. La lluvia, el humo, las poses y el dibujo son propios, hechos por código. Los fondos pintados, el relieve de la ciudad incluido, están generados con ElevenLabs (Seedream 5.5), sin ninguna foto de nadie, y pasados a WebP. La foto de la careta es `media/mati/hero.jpg`, que ya estaba en el repo.
