# Escena 5 de «Convocados»: Mati

Del segundo 40 al 50 del tráiler. Se ve en `/animations/convocados/mati/ver.html` (`?s=4.2` se queda en ese segundo, `?fila` enseña a Mati en la fila de la escena 7). Hace falta WebGPU.

Nada de esto lo carga todavía la web.

| Archivo | Qué es |
|---|---|
| `assets/mati.glb` | Mati, su Stand y la careta, con esqueleto. Clips `escena5` (0 a 10 s) y `fila` (en bucle). El nodo vacío `Carta` lleva el sitio y el giro de la carta: de ahí se cuelga la buena |
| `acto.js` | El guion: segundos, cámaras, colores, onda de foto a anime, rotura. Todo en función de `s = t - INICIO`, sin motor |
| `mati.wgsl.js` | El dibujo en WGSL, sin motor. `matiRotura` rompe la imagen entera y deja hueco para ver la escena siguiente |
| `paletas.js` | Los colores por zona |
| `azotea.js`, `escena-three.js` | La escena montada con three.js |
| `tools/hornea.mjs` | Vuelve a sacar el GLB: `node animations/convocados/mati/tools/hornea.mjs`. Las poses, en `tools/poses.mjs` |

El Stand va en `ESTANTE.pos` a escala `ESTANTE.talla`: el GLB lo trae a tamaño de persona y en el origen. Desde el segundo 5,3 la careta está escondida bajo el suelo.

## De dónde sale

La figura, la ropa y la cara son las de `animations/selecciones/sagrada`, con sus licencias en `animations/selecciones/sagrada/CREDITOS-mati3d.txt`. La azotea, la lluvia, las poses y el dibujo son propios, hechos por código. La foto de la careta es `media/mati/hero.jpg`, que ya estaba en el repo.
