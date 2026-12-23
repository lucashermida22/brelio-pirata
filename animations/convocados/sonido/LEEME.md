# El sonido de «Convocados»

Música original, efectos y voces del tráiler (71,5 s). Cada cosa es una fuente con su sitio, sobre el [motor de sonido](../../../motor/sonido/README.md). Para escucharlo sin imagen: `oye.html`.

## Ponerlo en el tráiler

```js
const son = await creaSonidoConvocados({ volumen: trackGain, reloj: { latencia, freno, sonando }, sitios, cortes });
```

- `sitios(t)` devuelve `{ camara: { pos, target }, alex: { pos }, dragon: { pos } … }` en metros de la escena. Los nombres están en `FUENTES`, en `tools/efectos.py`. Lo que no se diga suena en un sitio provisional respecto a la cámara, así que se puede enchufar ya y afinar luego.
- `cortes` son los segundos en que la cámara salta. Hace falta en cuanto `sitios` dé la cámara de verdad.
- La imagen sigue a `son.oye()`, como con `crearPista`.

## Cambiar un tiempo

Todos los segundos están en `tiempos.json`. Se cambia allí y se lanza `python3 tools/convocados.py --salida /tmp/conv --fuentes` (unos 40 s): saca una mezcla para escuchar y rehace `assets/`. La música es un trozo por escena.

No estaban en el guion y son una propuesta: `marco`, `tejados`, `bloque`, `pared`, `picos`, `mordiscos`, `galletas`, `puerta`, `hombros`, `cinta`, `visera`, `voytarde`, `corta`, `zoom` y `aparta`. Quien anime esas escenas manda. `rave` va en 34,95 para que un bombo caiga justo con la moto (`cae`, 36,2): la animación de la escena 4 lleva ese mismo compás. `paraque` empieza 0,1 s antes que en el guion.

## Ficheros

| | |
|---|---|
| `tools/partitura.py` | la música, a nota: siete amigos, siete notas. La de Lucas sale desafinada y el tema no se cierra hasta que su carta le da en la visera |
| `tools/efectos.py` | qué suena, desde dónde, cuándo y cuánto |
| `tools/convocados.py` | la mezcla y las fuentes sueltas |
| `prueba.mjs` | pasa todo por el motor y lo guarda en wav, para medirlo |

Las voces son genéricas, de ElevenLabs. Las tomas grabadas no están en el repo: `convocados.py` dice dónde las busca. Nada sale de canciones comerciales.
