# El sonido de «Convocados»

Música original, efectos y voces de «La llamada de la Arenita» (334,8 s, 22 escenas). Cada cosa es una fuente con su sitio, sobre el [motor de sonido](../../../motor/sonido/README.md). Para escucharlo sin imagen: `oye.html`.

## Ponerlo en la película

```js
import { ESCENAS, enPantalla } from '../guion.js';
const son = await creaSonidoConvocados({ volumen: trackGain, reloj: { latencia, freno, sonando }, guion: { ESCENAS, enPantalla }, sitios, cortes });
```

- **`guion`** es el de la imagen. `ESCENAS` da `{ id, de, a }` y `enPantalla(id, s)` dice en qué segundo de la película cae el segundo `s` de una escena, contado en pantalla. Cada golpe, curva y silencio pasa por ahí. Si la escena se alarga, los ambientes dan la vuelta y la música deja sonar la sala, dos segundos como mucho.
- Las escenas que no estén en `ESCENAS` no suenan. Las que estén y no tengan sonido avisan en la consola.
- Sin `guion` van los tiempos de `tiempos.json`. Para probar un orden: `salen: ['grupo', 'mati']` o `salen: { mati: 80.5, jordi: null }`.
- `son.tiempos.golpes.alex.sello` y compañía dicen dónde ha quedado cada golpe, para que la imagen no lo escriba otra vez.
- `sitios(t)` devuelve `{ camara: { pos, target }, alex: { pos }, … }` en metros de la escena. Los nombres están en `FUENTES`, en `tools/efectos.py`. Lo que no se diga suena en un sitio provisional respecto a la cámara. `cortes` son los segundos en que la cámara salta; hace falta en cuanto `sitios` dé la cámara de verdad.
- La imagen sigue a `son.oye()`, como con `crearPista`.

## Cambiar un tiempo

`tiempos.json` lleva dónde empieza cada escena y, en `golpes`, los segundos **de cada escena**. Si solo cambia la escena de sitio, no hay que rehacer nada: lo hace `guion`. Si cambia algo por dentro, se toca allí y se lanza:

```sh
python3 tools/convocados.py --salida /tmp/conv --fuentes   # unos cinco minutos: mezcla para escuchar y assets/
```

Para medirlo tal como suena en el motor, `prueba.mjs`. Con `--alarga 1.3` frena la mitad de cada escena, y con `--escenas pol+joan` toca solo esas.

## Lo que se cuenta con el sonido

- **La llamada** son las siete primeras notas del tema. Con cada sí se repite igual, con un instrumento más y más fuerte, de 1/8 a 7/8. La nota que falta llega con el 8/8.
- **El grupo.** Cada «va» sube un peldaño de la escala, a compás, y «voy» cierra. La foto de Álvaro para la música en seco.
- **La parte de Álvaro** lleva desde que suelta las manos una canción que ha puesto Joan, con un bombo cada 0,607 s y el último en el corte a Mati. No está en el repo ni puede estar: va a mano en `media/convocados/cancion-alvaro-corta.wav`, que git ignora. Si falta, suena `alvaro_rave`, la pieza propia, y `prueba.mjs` avisa con un 404. Para volver a montar los `assets/` hace falta el archivo en los del proyecto (`FUERA`, en `tools/convocados.py`), y la mezcla de escuchar que sale lleva la canción: tampoco va al repo.
- **El tono de llamar** son dos notas, y el dragón es esa llamada: sale del móvil, rebota en el valle, se hace grave y es el rugido. A cada amigo le suena en su mundo, muy bajo, desde `llaman` hasta el sello, donde descuelga. Jordi no lo coge. Al final, con el latido, vuelve a llamar.
- **La cascada** lleva la música y las pistas que ya tenía el plano del dragón, enteras. Encima solo hay un golpe de entrada.
- **El final.** Jordi baja la persiana, suena el tono del revés, porque ha colgado, escribe en el grupo y no contesta nadie: ahí no hay música.
- **Los silencios** son digitales: ni colas ni eco. Están en `silencios`, en `tools/efectos.py`. En los planos de tipo «pausa» no entra ningún sonido nuevo, salvo el tono de llamar.
- **Lucas y Jordi.** El vals se corta en seco y queda la carne, pegada a la cámara. En el kebab no hay música.
- **La arena** se ve como una partida: avisos, retratos, barras y pings son láminas de madera y metal hechas en `efectos.py`. No hay nada sacado de ningún juego.

## Ficheros

| | |
|---|---|
| `tools/partitura.py` | la música, a nota: una función por trozo |
| `tools/efectos.py` | qué suena, desde dónde, cuándo y cuánto |
| `tools/convocados.py` | la mezcla y las fuentes sueltas |
| `prueba.mjs` | pasa todo por el motor y lo guarda en wav, para medirlo |

Las voces son genéricas, de ElevenLabs. Las tomas grabadas no están en el repo: `convocados.py` dice dónde las busca. Nada sale de canciones comerciales.
