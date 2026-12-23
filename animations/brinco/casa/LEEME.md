# El camino en cubos: torre, Nether y casa

Los tres últimos tramos de Brinco. Se sale del túnel, el valle se monta bloque a bloque, la carretera de lana da una vuelta a la torre de Pol y baja a la cruz de la Corona de Aragón; su portal lleva al pasillo del Nether, y el siguiente, al lago y a la puerta de la casa. Cada tramo es una zona del motor. El contrato con el resto, en [`../CONTRATO.md`](../CONTRATO.md).

Las construcciones son las del servidor de los amigos. El terreno de alrededor es una fórmula y los dibujos los pintamos aquí: no hay texturas de Minecraft, ficheros del servidor, coordenadas, jugadores ni carteles. No se descarga nada: todo se cuece al entrar.

## Lo de cada tramo (`../torre/`, `../nether/` y esta carpeta)

| Fichero | Qué lleva |
| --- | --- |
| `torre.js`, `cruz.js`, `pasillo.js`, `arco.js`, `casa.js` | los bloques de cada construcción; los hacen `tools/saca-sitio.mjs` y `tools/saca.mjs` |
| `terreno.js` | alto, agua y superficie del valle |
| `camino.js` | por dónde va la pista |
| `sitio.js` | qué se levanta: construcciones, luces, terreno y plantas |
| `forma.js` | cómo se corre: huecos, rampas, piso alto, cosas y madejas |
| `zona.js`, `obrero.js` | la zona del motor, y el hilo que cuece su mundo |

## Lo común, todo aquí

| Fichero | Qué lleva |
| --- | --- |
| `pista.js` | la curva por puntos (`creaPista`) y la forma del contrato (`creaForma`); `techos` baja a Brinco y a la cámara donde hay algo encima |
| `modelos.js`, `dibujos.js`, `arboles.js`, `ruido.js` | la forma de cada bloque, sus dibujos de 16×16, los árboles y el azar |
| `cuece.js` | de bloques a caras, en un hilo aparte |
| `cubos.wgsl.js` | sombreadores y horas del día; `puesto()` dice en qué segundo encaja cada bloque |
| `mundo.js`, `vivos.js`, `cubea.js` | piezas: el mundo; lo que se mueve (carretera, obstáculos, portales, Joan, puerta), y Brinco de cubos |
| `ver.html`, `prueba.js` | un tramo suelto que corre solo: `?tramo=torre`, `nether` o `casa`; `?quieto` para fotos |

## Trampas

- `f.t` empieza en 0 al entrar en el tramo: con él se monta el mundo de la torre.
- La puerta se abre entre 0,25 y 1,2 s después del aviso `puerta`; la cámara se va a `forma.final`.
- El mapa de sombra fija se repinta mientras el mundo se monta, y luego se queda quieto.
- `cuece.js` no guarda los costados lejanos que dan la espalda al camino (`desde`): con la cámara muy lejos de la pista se ven huecos en las montañas.
- El arco y la casa están más juntos en su servidor que aquí, y la cruz, más lejos de la torre.
- Si un bloque nuevo no sale, `cuece.js` avisa del dibujo que falta; la forma se añade en `modelos.js`.

## El relieve de su servidor

El terreno que va en el repositorio es una fórmula. Si existe la carpeta `animations/brinco/relieve/` con `torre.gz` y `casa.gz`, y se abre con `npm run dev`, el valle, los árboles y las montañas son los de verdad, hasta el horizonte (`relieve.js`, y `real` en el `sitio.js` de cada tramo). Esa carpeta está en `.gitignore` y no entra en lo que se publica. La carretera es la misma en los dos casos.
