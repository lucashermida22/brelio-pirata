# Escena 4 de «Convocados»: Álvaro, la moto y la rave (119,3–136,5 s del guion de la Arenita)

Verla: `npx vite` y abrir `/animations/convocados/alvaro/ver.html` (espacio pausa). Usa WebGPU si lo hay; `?webgl` lo evita. La moto sola: `moto.html`.

## Dibujar un segundo dado

```js
import { crea } from './three/escena.js';
const e = await crea({ canvas });   // { webgpu: true } para WebGPU
e.tam(1280, 720);
await e.calienta();                 // prepara todo antes de empezar: sin esto se congela al abrir y al entrar la rave
e.pinta(s);                         // s = segundo de la escena, de −0,5 a 9; el ritmo del guion lo da segundo(t)
e.pinta(s, { pos, mira, fov });     // con otra cámara
e.pinta(s, { toque: { giro, cabeceo, alabeo, fov, avance }, toqueAntes });   // retoca la cámara (radianes, grados, metros); toqueAntes es el del cuadro anterior, para el barrido
```

No guarda estado: el mismo segundo da siempre la misma imagen, en cualquier orden.

## Para otro motor

| Pieza | Qué es |
|---|---|
| `tiempos.js` | Todo lo que se mueve como función de `s`: `moto`, `camara`, `carta`, `radio` (hasta dónde llega aún la calle), `giro` (ventana → altavoz), `asoma` (gente y torre), `pulso`. Sin dependencias. |
| `ciudad-modelo.js` | Dónde va cada pieza: `fachadas`, `farolas`, `coches`, `publico`, `torre`, `cascotes`. |
| `assets/moto.glb`, `assets/calle.glb` | Mallas en metros, Y arriba, frente +Z. El color de vértice es la sombra de contacto. En `calle.glb`, las piezas acabadas en `~` son las de lejos. |
| `three/luz.js`, `three/materias.js` | Luz y materiales, escritos en TSL. |

`node tools/hacer.mjs` rehace los dos GLB. `assets/coches.glb` se rehace con `tools/coches.mjs` (dentro dice qué hay que bajar). El público está en `three/publico.js` (bailes, ropa de noche y luces) y sus bocas, gafas y pulseras, en `three/fiesta.js`.

## Grabar a máxima calidad

Abrir `ver.html?graba` en un Chrome con gráfica y esperar a `window.listo`. Después, `await window.graba(i)`, con `i` de 0 a 269, devuelve el fotograma en PNG (dirección `data:`), a 1920×1080 y 30 por segundo. Cada uno se dibuja a 3840×2160 y es la media de 8 instantes del obturador, así que se emborrona todo lo que se mueve. `&tomas=16` lo hace más fino y `&doble=1` más rápido. También vale `graba(i, 'image/jpeg', .97)`. Sin sonido.

## Tiempos

Dos relojes: `s`, el de la escena (0 a 8,533), y `t`, los segundos del plano (0 a 17,2). `RITMO` los une y es el del guion; `segundo(t)`, `tiempo(s)` y `velocidad(s)` pasan de uno a otro. Si el guion cambia, se cambia `RITMO`: los bombos van en `t`, a 144 por minuto, y no se frenan con la escena.

| t | s | Qué pasa |
|---|---|---|
| 0–2,6 | 0–1,3 | llegada tranquila, para la transición |
| 2,6–4,6 | 1,3–2,3 | mira al dragón, que viene por detrás |
| 4,2–5,7 | 2,1–2,98 | el dragón le echa la arena (`grano`, `three/arena.js`); le llega medio segundo de `s` después |
| 4,9 | 2,5 | coge la carta |
| 6,45–7,4 | 3,42–3,7 | suelta las dos manos (`manos`, `three/cuerpo.js`) y ya no las baja; mientras, dice que sí con la cabeza |
| 6,6 y 7,4 | 3,46 y 3,7 | `AVISO`: el marcador sale con 4/8 y pasa a 5/8. Aquí no se dibuja; `ver.html` pone uno de muestra |
| 8,45 | 4,02 | primer bombo: salta y la calle empieza a ser rave, de fuera hacia dentro |
| 11,78 | 5,353 | cae la moto, en el bombo 8 |
| 14,7–17,2 | 6,033–8,533 | misma pose, con los tres golpes en 15,53, 16,37 y 17,2. En 8,533 se apaga la rave |

## El dragón

`../../dragon/assets/dragon.glb`, clip `vuela`. Su sitio en cada fotograma está en `assets/dragon-vuelo.json`; se le suma `acerca(s)`, con lo que baja para echar la arena, y lo escribe `tools/vuelo.py` a partir de `alvaro-dragon.json`, el recorrido del hilo del tráiler. Donde la calle ya es rave se dibuja solo con contornos de neón. Entre 1,3 y 4,1 s la cámara levanta la vista para que quepa.

## Provisional

La lluvia de `three/escena.js` es de prueba. Las cámaras las cierra el hilo del tráiler.

Orígenes, en [CREDITOS.md](CREDITOS.md).

Sin tarjeta gráfica: `node animations/convocados/alvaro/tools/graba.mjs CARPETA 0-85` dibuja esos fotogramas con cuatro navegadores a la vez, a tamaño normal y con 16 instantes corridos dentro del píxel. Con 4 núcleos sale a menos de un minuto por fotograma. Se puede repartir por tramos entre varias máquinas.
