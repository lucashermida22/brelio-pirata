# Personajes de «Convocados»

Alex, Álvaro, Lucas y Jordi de cuerpo entero, con su careta de cartón y el movimiento de su escena. No dependen de ningún motor: son GLB normales.

Para verlos: `npm run dev` y abrir `/animations/convocados/personajes/ver.html`. Se gira arrastrando. `?quien=alex-poza&t=2.5` deja la imagen quieta en ese segundo.

| Archivo (`glb/`) | Escena | Dura | Qué hace, en segundos de su escena |
|---|---|---|---|
| `alex-poza` | 2 | 8 | 0 teclea · 2,5 le cae la carta en el café · 3 a 3,7 mira la taza · 4,2 vuelve a la pantalla (el dragón ni lo mira) · 5,5 mano abierta, «Cinco minutos.» · 7,6 cierra el portátil |
| `alvaro-moto` | 4 | 9 | 0 dos manos al manillar · 2,5 coge la carta · 3,5 cruza los dedos · 4 a 5,2 salto · 5,6 a 8,6 cabecea a 144 por minuto |
| `alex-pie` | 7 | 7 | 1,4 mira a su izquierda · 3,75 bebe y la taza topa con la careta |
| `alvaro-pie` | 7 | 7 | 1,6 mira a su derecha · 3 a 3,9 se encoge con la palma arriba |
| `lucas-orbita` | 8 | 5 | 0 a 1,5 frota la cinta · 2,3 la carta le da en la visera · 2,7 la mira · 3,1 «Voy tarde.» |
| `jordi-kebab` | 9 | 2,5 | 0 a 1,3 dos pasadas de cuchillo · 1,55 la punta toca la carta y la empuja a su derecha · 1,9 sigue cortando. No gira la cabeza |

## Cómo se usan

- Metros, Y arriba, frente hacia +Z; la izquierda del personaje queda en +X.
- Un solo esqueleto y un solo clip, `escena`, a 30 por segundo. **El segundo 0 del clip es el segundo 0 de su escena**: si la escena se mueve en el tráiler, no hay que tocar nada. El mismo segundo da siempre la misma pose.
- Orígenes: Alex en la poza, sentado con el nivel del agua en y = 0; Álvaro, el de su moto (en el suelo, entre los ejes); Lucas, el de la escena de la órbita; Jordi, el suelo entre los pies, **de espaldas** (mira a -Z); los de pie, el suelo entre los pies.
- La malla solo está bien con su clip puesto: la ropa se simuló ya en la postura y no hay postura de reposo.
- Puntos vacíos para colgar cosas: `careta`, `palma_L`, `palma_R`; Álvaro, `carta` (entre índice y corazón); Lucas, `visera` y `palma_L` (centro del rollo de cinta, eje = X); Alex, `cafe` (superficie del café). La taza, la bandeja, el portátil y su tapa son huesos: `Taza`, `Bandeja`, `Portatil`, `Tapa`. Jordi lleva `Cuchillo` y `Recoge` (la bandejita), y el punto `punta`, en la punta de la hoja.
- El `.json` de al lado trae esos mismos puntos fotograma a fotograma (`puntos.<nombre>.pos` y `.quat`), para colocar cámara, carta o efectos sin abrir el GLB.
- `COLOR_0` lleva la sombra de contacto, que multiplica al color. Texturas en WebP (`EXT_texture_webp`).
- El cristal de la visera es el material `cristal`, transparente: se pinta el último y sin escribir profundidad.

## Rehacerlos

`python hacer/hacer.py <salida> [nombres]`, cerca de un minuto cada uno. Necesita Python 3.13 con bpy 5.3.1, numpy, scipy, numba y pillow, y las fuentes de MakeHuman (la ruta está en `hacer/cuerpo.py`). `posturas.py` y `movimiento.py` son la actuación; `ropa.py` y `tela.py`, la ropa y su simulación; `cosas.py`, careta, pelo y objetos; `materiales.py`, las telas.

## De dónde sale cada cosa

- Cuerpo: malla base y formas de MakeHuman, CC0. Esqueleto, pesos, ropa, pelo, objetos y movimiento, propios.
- Telas y madera: Poly Haven, CC0 (`stretch_poplin`, `denim_fabric_03`, `rough_linen`, `crepe_georgette`, `terlenka`, `fabric_leather_02`, `japanese_cedar_planks`).
- Caretas: las fotos que ya usa la web (`media/jugadores/p1.jpg`, `p2.jpg` y `media/alvaro/alvaro.jpg`), planas y sin retocar. La de Jordi está en blanco: al tener su foto, se pone su ruta en `FOTOS` (`hacer/cosas.py`) y se rehace.
