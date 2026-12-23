# Escena 4 de «Convocados»: Álvaro, la moto y el club (17,2 s)

Verla: `npx vite` y abrir `/animations/convocados/alvaro/ver.html` (espacio pausa). Usa WebGPU si lo hay; `?webgl` lo evita. La moto sola: `moto.html`.

## Dibujar un segundo dado

```js
import { crea } from './three/escena.js';
const e = await crea({ canvas });   // { webgpu: true } para WebGPU
e.tam(1280, 720);
await e.calienta();                 // prepara todo antes de empezar: sin esto se congela al abrir y al entrar la canción
e.pinta(s);                         // s = segundo de la escena, de −0,5 a DURA; el ritmo del guion lo da segundo(t)
e.pinta(s, { pos, mira, fov });     // con otra cámara
e.pinta(s, { toque: { giro, cabeceo, alabeo, fov, avance }, toqueAntes });   // retoca la cámara (radianes, grados, metros); toqueAntes es el del cuadro anterior, para el barrido
```

No guarda estado: el mismo segundo da siempre la misma imagen, en cualquier orden.

## Para otro motor

| Pieza | Qué es |
|---|---|
| `tiempos.js` | Todo lo que se mueve como función de `s`: `moto`, `camara`, `carta`, `pulso`, `plano` (qué plano toca). Aquí están la canción (`CANCION`) y los cortes (`PLANOS`, en golpes). Sin dependencias. |
| `baile.js`, `three/baila.js` | Las posturas y en qué golpe llega a cada una; y cómo se las pone al Álvaro de pie. |
| `three/tinta.js` | El dibujo: `tebeo` da colores planos con sombra dura, y `revela` alisa la imagen a manchas y le traza el contorno. La foto de la cara no se toca. |
| `three/club.js` | Pared y suelo de neón, la gente y los colores de cada corte. |
| `ciudad-modelo.js` | Dónde va cada pieza: `fachadas`, `farolas`, `coches`. |
| `assets/moto.glb`, `assets/calle.glb` | Mallas en metros, Y arriba, frente +Z. El color de vértice es la sombra de contacto. En `calle.glb`, las piezas acabadas en `~` son las de lejos. |
| `three/luz.js`, `three/materias.js` | Luz y materiales, escritos en TSL. |

`node tools/hacer.mjs` rehace los dos GLB. `assets/coches.glb` se rehace con `tools/coches.mjs` (dentro dice qué hay que bajar). El público está en `three/publico.js` (bailes y ropa de noche) y sus bocas, gafas y pulseras, en `three/fiesta.js`.

## Grabar a máxima calidad

Abrir `ver.html?graba` en un Chrome con gráfica y esperar a `window.listo`. Después, `await window.graba(i)`, con `i` de 0 a DURA·30, devuelve el fotograma en PNG (dirección `data:`), a 1920×1080 y 30 por segundo. Cada uno se dibuja a 3840×2160 y es la media de 8 instantes del obturador, así que se emborrona todo lo que se mueve. `&tomas=16` lo hace más fino y `&doble=1` más rápido. También vale `graba(i, 'image/jpeg', .97)`. Sin sonido.

## Tiempos

Dos relojes: `s`, el de la escena, y `t`, los segundos del plano (0 a 17,2). `RITMO` los une; `segundo(t)`, `tiempo(s)` y `velocidad(s)` pasan de uno a otro. Desde 7,5 manda la canción y los dos relojes van a la vez: 98,915 golpes por minuto, uno cada 0,607 s. El tempo, el trozo y los cortes se cambian solo en `CANCION` y `PLANOS`; los pasos, en `PASOS`.

`LARGA = true` recupera la versión de 26,9 s, con 32 golpes en vez de 16. Hay que alargar la escena en el guion y sacar otra vez la canción (`CANCION.desde`).

La canción no está en el repo ni puede estarlo: va a mano a `media/convocados/`.

| t | s | Qué pasa |
|---|---|---|
| 0–2,6 | 0–1,3 | llegada tranquila, para la transición |
| 2,6–4,6 | 1,3–2,3 | mira al dragón, que viene por detrás |
| 4,2–5,7 | 2,1–2,98 | el dragón le echa la arena (`grano`, `three/arena.js`); le llega medio segundo de `s` después |
| 4,9 | 2,5 | coge la carta |
| 6,45–7,4 | 3,42–3,7 | suelta las dos manos (`manos`, `three/cuerpo.js`) y ya no las baja; mientras, dice que sí con la cabeza |
| 6,6 y 7,4 | 3,46 y 3,7 | `AVISO`: el marcador sale con 4/8 y pasa a 5/8. Aquí no se dibuja; `ver.html` pone uno de muestra |
| 7,5 | 3,75 | golpe 0: entra el dibujo a tinta |
| 8,11 | 4,36 | arranca, con rastros de neón y humo rojo |
| 9,93 | 6,18 | salta por encima de la gente y cae en el club |
| 11,14–12,96 | 7,39–9,21 | quieto en la moto con la carta: aquí va la carta grande, por encima |
| 12,96 | 9,21 | el corro, visto desde arriba |
| 14,17 | 10,42 | baila: un corte por golpe |
| 15,99–17,2 | 12,24–13,455 | pose final. Los tres golpes hacia Mati caen en 14,78, 15,99 y 17,2 |

## El dragón

`../../dragon/assets/dragon.glb`, clip `vuela`. Su sitio en cada fotograma está en `assets/dragon-vuelo.json`; se le suma `acerca(s)`, con lo que baja para echar la arena, y lo escribe `tools/vuelo.py` a partir de `alvaro-dragon.json`, el recorrido del hilo del tráiler. Desaparece al arrancar la moto. Entre 1,3 y 4,1 s la cámara levanta la vista para que quepa.

## Provisional

La lluvia de `three/escena.js` es de prueba. Las cámaras las cierra el hilo del tráiler.

Orígenes, en [CREDITOS.md](CREDITOS.md).

Sin tarjeta gráfica: `node animations/convocados/alvaro/tools/graba.mjs CARPETA 0-85` dibuja esos fotogramas con cuatro navegadores a la vez, a tamaño normal y con 16 instantes corridos dentro del píxel. Con 4 núcleos sale a menos de un minuto por fotograma. Se puede repartir por tramos entre varias máquinas.
