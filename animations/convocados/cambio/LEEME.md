# El cambio: de juego malo a catarata de verdad

Arranque de «Convocados»: el plano de la catarata empieza como un juego de 8 bits, y cada rugido del dragón es una onda que dobla el mundo y sube una consola, hasta la imagen del motor. La cámara no corta nunca. Todo se pinta en el momento.

Hay tres guiones (`guion.js`): `arenita`, el tramo «cambio» de la llamada de la Arenita (18,4 s); `desconectado`, el final, que baja de consola en tres saltos, se estampa, saca el cartel y se apaga como una tele vieja (8,5 s), y `corto`, el primero, el único con sonido aquí (11,2 s). Los tres salen de la misma escena ya cargada: `e.guion('desconectado')`.

Para verlo suelto: `npm run dev` y `/animations/convocados/cambio/ver.html`. `?guion=arenita` o `?guion=desconectado` cambia de guion. Con `?datos` enseña fotogramas por segundo y el peor tirón; con `?t=5.4` se queda en ese segundo.

| Archivo | Qué hace |
|---|---|
| `guion.js` | los guiones: cuándo pega cada golpe, cuánto dobla, a cuántas imágenes por segundo va cada consola y qué segundo del plano toca. Si se mueve algo, hay que rehacer el sonido |
| `cambio.js` | la escena. `crea({ canvas, ancho, alto, dpr, guion })` → `{ tam, pinta(c, dt), fuera, dur }`, ya calentada: la misma forma que las de `vivo/otros.js` |
| `real.js` | el lado de verdad: la catarata del motor en su lienzo. Se cambia pasando otro `real` a `crea` |
| `mundo.js` | la roca, el dragón, el agua y las plantas de cada consola, sacados de los mismos ficheros que usa el motor |
| `marcador.js` | el marcador de cada consola |
| `recortes.pack` | qué triángulos se quedan al quitar detalle. Sale de `tools/hornea.mjs`; se repite si cambian el valle, los acantilados o el dragón |
| `sonido.mp3` | la mezcla, hecha con los tiempos de `guion.js`; sus segundos están en `animations/convocados/sonido/arranque.json`, en la rama del sonido |

## Cómo va

- Cada consola se pinta en su lienzo, a su resolución y a su ritmo, y solo mientras se ve: nunca hay más de las que cruza una onda.
- Un pase con la distancia de cada punto da relieve a la onda. Un solo sombreador (`mezcla`) decide después qué consola toca en cada punto, dobla la imagen y pone el frente de cristal y los ecos.
- Los vértices de agua, roca y árboles también se apartan al paso de la onda. Al dragón casi no lo deforma: es quien la manda.
- El motor empieza a pintar 1,1 s antes de que se le vea, tapado, para que el agua ya esté en marcha cuando se ve.
- Su lienzo hay que leerlo en el mismo turno en que se pinta; después el navegador lo vacía.

`tools/vinetas.py` monta las viñetas de la hoja de ideas.
