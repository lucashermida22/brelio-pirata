# Motor de sonido

Cada cosa que suena es una fuente con su sitio en el espacio, en vez de ir todo mezclado en una pista. Vale para cualquier animación y no depende del motor gráfico: solo necesita saber dónde está la cámara y dónde está cada cosa.

| Fichero | Qué hace |
|---|---|
| `index.js` | fuentes, oídos, eco por zonas y grupos |
| `mesa.js` | mezcla en el hilo de sonido: aparta la música cuando manda otra cosa y pone el techo |
| `pelicula.js` | escenas con guion: programa por delante y mantiene la imagen en hora con lo que se oye |
| `montaje.js` | une varias escenas, cada una en su mundo, en una película con cortes |
| `prueba.mjs` | comprueba con tonos el retraso, el Doppler, el lado, la distancia, los cortes, el eco y los atascos |

## Qué hace con cada fuente

- **Distancia y aire.** Lejos suena más bajo y con menos agudos (7,5 dB cada 100 m por encima de 5 kHz, según ISO 9613).
- **Retraso.** Tarda lo que tarda el sonido, a 343 m/s. Al acercarse o alejarse, el tono sube o baja solo: ese es el Doppler. `clavado: true` lo adelanta para los golpes que tienen que caer justo con la imagen.
- **Tamaño.** `ancho` son los metros que ocupa: de lejos es un punto, encima te rodea.
- **Tapado.** `tapa` de 0 a 1 quita agudos y luego volumen. Lo decide la escena.
- **Eco por zonas.** `eco: { valle: { urls }, cueva: { dura, brillo } }`. Está clavado al mundo: si giras la cabeza, la pared que devuelve el eco no gira contigo. Al cambiar de zona, la cola de la anterior se apaga sola.
- **Variación.** Una lista de tomas es un saco: salen todas antes de repetir, y `azar` cambia un poco tono y volumen.
- **Altavoces o auriculares.** Con auriculares usa HRTF, que distingue delante, detrás y arriba.

## Usarlo en una escena con guion

```js
const motor = await creaMotor({ ac, reglas, eco }); await motor.carga({ ala: [url1, url2] });
const son = await creaPelicula({ motor, guion, reloj: { latencia, freno, sonando } });
```

`son` se usa igual que lo que devuelve `crearPista`: `entra`, `paso(u)` en cada fotograma, `oye` y `ve` para el reloj, `sal` y `dispose`. Ejemplo completo: `animations/dragon/sonido/index.js`.

- `donde(t)` da la cámara y el sitio de cada fuente. Tiene que salir solo de `t`, porque se pregunta por delante.
- Varias zonas: `donde` devuelve `zona: { valle: .3, bosque: .7 }`. Una fuente con `zona: 'bosque'` solo suena allí. Para que el sonido del sitio nuevo llegue antes que la imagen, se adelanta la zona unas décimas.
- Cortes de cámara: `cortes: [4.2, 7.5]`. Todo salta de sitio sin crujido ni Doppler falso.
- Silencios: `silencios: [[29.3, 29.5]]`. Calla todo, también las colas y el eco, y vuelve de golpe.
- Varios mundos seguidos: `montaje([{ nombre, en, guion }, ...])` devuelve un solo guion. Cada escena conserva su tiempo y sus coordenadas. Todo se carga al principio; las fuentes de un mundo se crean justo antes de su plano y se quitan después.

## Por qué no otra cosa

- `PositionalAudio` de three.js es un envoltorio del `PannerNode` del navegador: sitúa y baja el volumen con la distancia. No tiene retraso, Doppler, aire, tapado ni eco, y ata el sonido al motor gráfico.
- El navegador quitó su Doppler del `PannerNode` hace años; se rehace moviendo un `DelayNode`, que es lo que hacemos.
- Los filtros, retrasos, HRTF y convoluciones ya son código nativo del navegador. Rust solo compensaría para un proceso que el navegador no traiga, y de esos solo hay uno, la mesa, que es pequeña.

## Más de dos altavoces

`libres: ['tinta']` deja esos grupos fuera de la mesa: no los callan los `silencios` de la película, ni pasan por el techo.

`creaMotor({ salida: '5.1' })`, `'7.1'` o `'7.1.4'`: un canal por altavoz, en el orden de WAV (delante izquierda, delante derecha, centro, subwoofer, detrás, lados, techo). `motor.cabe('5.1')` dice si el equipo elegido en el ordenador los tiene, y `motor.salida(...)` cambia en marcha. Cada fuente con sitio suena entre los dos altavoces más cercanos (`reparto.js`); la música y los ambientes sin sitio van delante, con una copia floja detrás; el grave de efectos y criatura va también al subwoofer.

`salida: 'envolvente'` es para dos altavoces: binaural quitando lo que cada altavoz mete en el otro oído (`cruce.js`). Depende de estar sentado en el centro y nadie lo ha juzgado de oído.
