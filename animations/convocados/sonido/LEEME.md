# El sonido de «Convocados»

Música original, efectos y voces del tráiler entero (98,5 s, guion `convocados-2.md`). Cada cosa es una fuente con su sitio, sobre el [motor de sonido](../../../motor/sonido/README.md). Para escucharlo sin imagen: `oye.html`.

## Ponerlo en el tráiler

```js
const son = await creaSonidoConvocados({ volumen: trackGain, reloj: { latencia, freno, sonando }, sitios, cortes });
```

- `sitios(t)` devuelve `{ camara: { pos, target }, alex: { pos }, dragon: { pos } … }` en metros de la escena. Los nombres están en `FUENTES`, en `tools/efectos.py`. Lo que no se diga suena en un sitio provisional respecto a la cámara, así que se puede enchufar ya y afinar luego.
- `cortes` son los segundos en que la cámara salta. Hace falta en cuanto `sitios` dé la cámara de verdad.
- La imagen sigue a `son.oye()`, como con `crearPista`.

## Cambiar un tiempo

Todos los segundos están en `tiempos.json`. Se cambia allí y se lanza `python3 tools/convocados.py --salida /tmp/conv --fuentes` (menos de un minuto): saca una mezcla para escuchar y rehace `assets/`. La música es un trozo por escena.

No estaban en el guion y son una propuesta: `sombra`, `parpado`, `calla`, `caen`, `garra`, `pixel`, `duda`, `bloque`, `picos`, `mordiscos`, `galletas`, `hombros`, `clac`, `cartas`, `torcida`, `marco`, `cinta`, `visera`, `voytarde`, `corta`, `zoom` y `aparta`. Quien anime esas escenas manda.

- **La gota.** Entre `calla` (34,85) y `gota` (35,0) hay silencio digital; cae una sola gota, otro silencio hasta `caen` (35,5) y detrás caen todas. Si la gota se mueve, se mueven las tres.
- **Las transiciones.** Las quince uniones de `storyboard/transiciones/PLAN.md` están en `pasos`, en `tools/efectos.py`, y salen de los cortes de `escenas` y de `faro`, `pluma`, `pagina`, `altavoz`, `sin_aire`, `escapa`, `toldo` y `clava`. La plumilla y la página suenan dentro del silencio de Mati: van en el grupo `tinta`, que el motor saca aparte (`libres`).
- **El aterrizaje.** El dragón se posa en `aterriza` (79,0) y el acorde grande entra en 80, cuando el polvo deja ver a todos.
- **El morro del pasillo.** Gruñe desde `morro` (46,1), y el rugido va con la boca del clip «ruge», que se abre en `ruge` (47,45). Se corta con el plano.
- **La rave.** `rave` va en 57,95 para que un bombo caiga justo con la moto (`cae`, 59,2).
- **La cascada** (9 a 21) son las pistas del plano del dragón, ya mezcladas y sin el balón. Para tenerla con cada cosa en su sitio está `animations/dragon/sonido`.

- **El arranque cutre.** `python3 tools/arranque.py --salida /tmp/arr` saca los 8,9 s del juego malo que se vuelve la película, con los segundos de `arranque.json`. Todavía va aparte del resto.

- **Piezas de la versión 3.** `tools/piezas.py`: la broma de flauta que la onda vuelve orquesta y el motivo de la llamada, igual para cada amigo y con un instrumento más. Sin sitio en el vídeo todavía.

## Ficheros

| | |
|---|---|
| `tools/partitura.py` | la música, a nota: siete amigos, siete notas. Empieza como la de una película seria, se pixela con la gota y no se cierra hasta que la carta de Lucas le da en la visera |
| `tools/efectos.py` | qué suena, desde dónde, cuándo y cuánto |
| `tools/convocados.py` | la mezcla y las fuentes sueltas |
| `prueba.mjs` | pasa todo por el motor y lo guarda en wav, para medirlo |

Las voces son genéricas, de ElevenLabs. Las tomas grabadas no están en el repo: `convocados.py` dice dónde las busca. Nada sale de canciones comerciales.
