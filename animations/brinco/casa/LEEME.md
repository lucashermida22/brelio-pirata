# La llegada en cubos y la casa

Último tramo de Brinco: la carretera de lana sale del túnel, el valle se monta bloque a bloque por delante, Brinco y Ana se vuelven cubos y se salta al tejado de la casa. Llamar a la puerta acaba el juego. El contrato con el resto, en [`../CONTRATO.md`](../CONTRATO.md).

Los bloques de la casa son los del servidor de los amigos. El terreno de alrededor es una fórmula y los dibujos los pintamos aquí: no hay texturas de Minecraft, ficheros del servidor, coordenadas, jugadores ni carteles. No se descarga nada: todo se cuece al entrar.

| Fichero | Qué lleva |
| --- | --- |
| `casa.js` | los bloques de la casa y el alto del jardín; lo hace `tools/saca.mjs` |
| `modelos.js`, `dibujos.js` | la forma de cada bloque y sus dibujos de 16×16 |
| `terreno.js` | valle, lago y montañas |
| `cuece.js`, `obrero.js` | de bloques a caras, en un hilo aparte |
| `cubos.wgsl.js` | sombreadores; `puesto()` dice en qué segundo encaja cada bloque |
| `mundo.js`, `vivos.js`, `cubea.js` | piezas: el mundo, lo que se mueve (carretera, boca, puerta) y Brinco de cubos |
| `forma.js`, `camino.js` | con qué choca la partida y por dónde va la carretera |
| `zona.js` | lo junta todo |
| `ver.html`, `prueba.js` | la llegada suelta, con una partida mínima; `?quieto` para fotos |

## Enganches

- **`f.t` empieza en 0 al entrar en el tramo.** La ola que monta el mundo dura 6,6 s (`OLA`, en `camino.js`).
- `ve.cubos` lo pone la zona, según la z de Brinco (`forma.cubos`).
- `creaDespeja()`, en `forma.js`: la cámara sin atravesar paredes. `pos = despeja([x, y + 1.6, z], pos, dt)`.
- `forma.final`: dónde va la cámara al llegar a la puerta. La puerta se abre entre 0,25 y 1,2 s después del aviso `puerta`; el fundido, a partir de 2,2 s.
- Ruidos que casan con lo que se ve: el mundo encaja sobre todo entre 1,5 y 4 s; la carretera se deshace detrás de Brinco mientras corre.

## Trampas

- El mapa de sombra fija se repinta mientras el mundo se monta, y luego se queda quieto.
- En `casa.js`, `z` crece hacia la montaña y la puerta mira a `-z`.
- Si un bloque nuevo no sale, `cuece.js` avisa del dibujo que falta; la forma se añade en `modelos.js`.
