# Escena 5 de «Convocados»: Mati

Del segundo 40 al 50 del tráiler. Se ve en `/animations/convocados/mati/ver.html` (`?s=4.2` se queda en ese segundo, `?fila` enseña a Mati en la fila de la escena 7). Hace falta WebGPU.

Nada de esto lo carga todavía la web.

| Archivo | Qué es |
|---|---|
| `assets/mati.glb` | Mati, su Stand y la careta, con esqueleto. Clips `escena5` (0 a 10 s) y `fila` (en bucle, sin careta). El nodo vacío `Carta` lleva el sitio y el giro de la carta: de ahí se cuelga la buena |
| `acto.js` | El guion: segundos, cámaras, colores, onda de foto a anime, rotura. Todo en función de `s = t - INICIO`, sin motor |
| `mati.wgsl.js` | El dibujo en WGSL, sin motor. `matiRotura` rompe la imagen entera y deja hueco para ver la escena siguiente |
| `paletas.js` | Los colores por zona |
| `azotea.js`, `escena-three.js` | La escena montada con three.js |
| `zona.js`, `zona.wgsl.js`, `esqueleto.js`, `decorado.js`, `escena-motor.js` | La misma escena como zona del motor propio, con su cambio de estilo. Es lo que enseña la página; con `?motor=three`, la de three.js, que no lleva dragón. `mati({ carta: false })` deja sitio a la carta del tráiler, y `sitioCarta(s)` da su matriz |
| `dragon.js`, `assets/dragon-tinta.bin` | El dragón que asoma detrás del Stand y de Mati, dibujado con la misma tinta. Sitio, tamaño y segundos, en `DRAGON` y `dragon(s)` de `acto.js`; colores, en `paletas.js`. Solo motor propio |
| `assets/carta-mati.webp` | Relieve de la carta del tráiler: cara y dorso |
| `tools/hornea-dragon.mjs` | Lo saca del `dragon.glb` del tráiler. Hay que repetirlo si cambia `DRAGON.clip` o el modelo |
| `tools/hornea.mjs` | Vuelve a sacar el GLB: `node animations/convocados/mati/tools/hornea.mjs`. Las poses, en `tools/poses.mjs` |

El Stand va en `ESTANTE.pos` a escala `ESTANTE.talla`: el GLB lo trae a tamaño de persona y en el origen. Pinta una vez los segundos de `CALIENTA` antes de empezar, y no cambies de destino a mitad de escena: preparar materiales da saltos. Desde el segundo 5,3 la careta está escondida bajo el suelo.

## De dónde sale

La figura, la ropa y la cara son las de `animations/selecciones/sagrada`, con sus licencias en `animations/selecciones/sagrada/CREDITOS-mati3d.txt`. La azotea, la lluvia, las poses y el dibujo son propios, hechos por código. La foto de la careta es `media/mati/hero.jpg`, que ya estaba en el repo.

## Grabarla

Abre `ver.html?graba` a 1920 × 1080 con densidad 2 (la imagen sale a 3840 × 2160 y se reduce a la mitad). Espera a `window.LISTO`; después, `await GRABA(i)` con i de 0 a 299 deja puesto cada fotograma, a 30 por segundo, y se captura la página entera, porque los ゴ y la frase van por encima del lienzo. Cada fotograma sale solo de sí mismo, con 24 muestras quietas (`?graba=48` para más), así que da igual el orden y lo que tarde.
