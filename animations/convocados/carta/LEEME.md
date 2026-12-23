# Las cartas de «La llamada de la Arenita»

La carta que recibe cada amigo al decir que sí: una losa de metal en relieve, con nuestro dragón de marco y cada uno en su papel. Se pinta en directo (WebGL2) y el brillo cambia al girarla. Para verlas: `ver.html`, en esta carpeta; giran con el ratón, y `?datos` enseña los fotogramas por segundo.

| Archivo | Qué es |
|---|---|
| `carta.js` | `creaCarta(lienzo)` pinta una carta; `pose(k, queda)` dice cómo entra, se queda y se va, solo con el reloj |
| `assets/<nombre>.webp` | El relieve: seis dibujos grises en 3 x 2 (normal x, normal y, altura, sombra, desgaste y esmalte) |
| `assets/cartas.js` | En qué trozo de cada carta va la foto. Lo escribe `funde.py` |
| `tools/` | Con qué se esculpen |

Los colores están en `METAL` (oro, plata y prisma) y `ESMALTE`, en `carta.js`.

**Las fotos no están en el repo.** Van en `media/convocados/cartas/`, que git ignora. Se pintan tal cual, sin luz ni color encima. Sin ellas, la cara queda lisa y lo demás funciona igual.

## Dónde salen

- La grande, encima de cada escena: `../vivo/encima.js`. Se carga cinco segundos antes y al irse suelta el lienzo.
- Las siete que reparte el dragón en la arena: `../arena/assets/cartas.webp`.
- La que coge Álvaro (`../alvaro/assets/carta-*.jpg`) y la que caza Mati (`../mati/assets/carta-mati.webp`).

## Rehacerlas

El nombre y el título están esculpidos: si cambian en `../guion.json`, hay que repetir los pasos 2 y 3. Hacen falta Python con numpy, scipy y Pillow, y Playwright. Desde `tools/`:

1. `python escenas.py | node esculpe.mjs /tmp/carta` saca las tomas de los modelos de la película. Necesita `media/convocados/figuras/` y `media/convocados/jordi/`.
2. `python funde.py /tmp/carta [nombres]` las junta en el relieve y recorta las fotos.
3. `python chicas.py` y `node chicas.mjs` sacan las pequeñas del mismo relieve.
