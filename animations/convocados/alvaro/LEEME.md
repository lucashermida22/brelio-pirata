# Escena 4 de «Convocados»: Álvaro, la moto y la rave (54–63 s del guion nuevo)

Verla: `npx vite` y abrir `/animations/convocados/alvaro/ver.html` (espacio pausa; `?webgpu` usa WebGPU). La moto sola: `moto.html`.

## Dibujar un segundo dado

```js
import { crea } from './three/escena.js';
const e = await crea({ canvas });   // { webgpu: true } para WebGPU
e.tam(1280, 720);
e.pinta(s);                         // s = segundo del tráiler − 54, de 0 a 9
e.pinta(s, { pos, mira, fov });     // con otra cámara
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

1,0 mira al dragón y a 1,35 lo saluda con la cabeza · 2,5 coge la carta · 3,5 cruza los dedos · 4,0 la calle empieza a cambiar, de fuera hacia dentro · 5,2 cae la moto, en el cuarto bombo · 144 pulsos por minuto · 8,6 corte seco: se apaga la rave y queda solo el faro.

## El dragón

`../../dragon/assets/dragon.glb`, clip `vuela`. Su sitio en cada fotograma está en `assets/dragon-vuelo.json`; lo escribe `tools/vuelo.py` a partir de `alvaro-dragon.json`, el recorrido del hilo del tráiler. Donde la calle ya es rave se dibuja solo con contornos de neón. Entre 1,3 y 4,1 s la cámara levanta la vista para que quepa.

## Provisional

La lluvia de `three/escena.js` es de prueba. Las cámaras las cierra el hilo del tráiler.

Orígenes, en [CREDITOS.md](CREDITOS.md).

Sin tarjeta gráfica: `node animations/convocados/alvaro/tools/graba.mjs CARPETA 0-85` dibuja esos fotogramas con cuatro navegadores a la vez, a tamaño normal y con 16 instantes corridos dentro del píxel. Con 4 núcleos sale a menos de un minuto por fotograma. Se puede repartir por tramos entre varias máquinas.

Primer plano de la carta (1 s, en directo): `guion(t)` de `tiempos.js` da la escena entera de 10 s, con t de 0 a 10. `const g = guion(t); escena.pinta(g.s, g.cam)`. De 3,42 a 4,42 es el primer plano, a cámara lenta y con desenfoque de objetivo, y después sigue la calle donde se dejó: todo lo que venía detrás cae 1 s más tarde. `pinta` admite s desde -0,5 para las transiciones.
