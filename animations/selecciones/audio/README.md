# Sonido de «Noche de Selecciones»

`audio.js` es el mezclador (Web Audio, sin dependencias) y `mapa.js` el índice de sonidos, que escribe `tools/sonido.py`.

```js
import { createAudio } from './audio/audio.js';
const au = createAudio(ctx, { F, paises, larga, win });   // F: formacion() · paises: ['es', 'ar'…] en el orden de los equipos · gana: índice del que gana (si no, ctx.opts.winIdx)
await au.load();                       // no falla nunca: lo que no esté, simplemente no suena
au.at(t);                              // entrada: llamar cada fotograma con el segundo de la línea de tiempo
au.win(t);                             // repetición del ganador, igual (gol en 1,9 · podio 2,6 · copa y estribillo en 5,9)
au.heli({ dist, pan, vel });           // cada fotograma mientras se vea; vel > 0 = se acerca (m/s). Se apaga solo si dejas de llamarla
au.play('carta', { gain, rate, pan, delay, loop, reverb });   // devuelve { stop(fade), gain(v, fade) }
au.loop('publico_rugido', .8, .4);     // ambiente en bucle a un volumen; 0 lo apaga
au.music('dep', { at, gain, fade });   // cambia de música (music(null) la quita)
au.duck(.5, .8); au.muffle(1);         // agachar la música · filtro de túnel a mano (null = lo lleva la línea de tiempo)
au.plan({ F, larga });                 // al cambiar de versión corta a larga con la película en marcha
au.start(); au.volume(.8);             // reintentar tras un gesto del usuario · volumen general
au.stopAll(.15); au.close();           // dispose() es lo mismo que close()
```

La imagen va detrás de lo que se oye (`reloj.js`; la regla, en `docs/MOTOR-SELECCIONES.md`): `au.oye()` da el segundo de la película que está sonando, `au.recoloca()` devuelve el sonido a donde está la imagen, y lo que devuelve
`au.music()` lleva `oye()` y `ve(segundo)` para lo mismo. Una escena con su propia pista usa `pista.js`.

`at()` y `win()` se recolocan solos si el tiempo salta, y llevan himno, ambientes, túnel, pirotecnia y narrador.
Lo que **no** ponen: el helicóptero y el golpe de cada ficha de jugador (`au.play('carta')`).
Huevo «dep»: dejar de llamar a `at()` y hacer `au.stopAll(.15); au.play('focos_off'); au.music('dep')`; la caída está en 3,810 s y luego se repite sola.

Compases de la película (los de nuestro himno, 72 ppm): 0 · 3,333 · 6,667 · 10 · 13,333 · **16,667 (coro)** · 20 … cada tiempo son 0,8333 s.

## La música de cada selección

| Fichero | Cuándo suena | Qué es |
|---|---|---|
| `entrada-xx.mp3` | en `F.bloques`: plano de equipo y fichas; el tema cae con la primera ficha | melodía original a la manera del país, 6,667 s en bucle |
| `himno-xx.mp3` | en `F.himnos`, solo en la versión larga | himno en 10 s, charanga desafinada y grada que canta peor |
| `salida-xx.mp3` | desde que se levanta la copa, si gana | el tema de entrada en fiesta, 13,333 s en bucle |

`xx` es el código de `people/countries.js`. Solo se cargan los de las selecciones que salen. Mientras suenan, el himno de la noche
se calla pero sigue corriendo, así que vuelve a compás. Si falta un fichero no pasa nada: sigue el himno de la noche, o `victoria.mp3`
si es una salida. España no trae `salida-es.mp3` a propósito: gana con `victoria.mp3`.

Los escribe `tools/paises.py` (un minuto los 53; `paises.py br --solo salida` rehace uno). Himnos con su melodía de verdad: es fr en de it
nl hr mx jp pl br no; en br y no el ritmo está puesto de memoria. Escocia lleva «Scotland the Brave», porque «Flower of Scotland» tiene derechos.
**Inventados, no son el himno del país:** ar, pt, uy y co (no encontramos la partitura en una fuente que pudiéramos leer) y ma (tiene derechos).

## Cambiar una canción

Deja otro mp3 con el mismo nombre en `media/selecciones/` (`himno.mp3`, `victoria.mp3`, `dep.mp3`, `entrada-br.mp3`, `himno-ar.mp3`, `salida-es.mp3`…) o súbelo con esa clave.
Las de selección empiezan por el segundo 0 del fichero: recórtalas para que arranquen en lo bueno.
El volumen se iguala solo. Para otra canción de victoria, pon en `OTRA` (en `audio.js`) el segundo en el que empieza el estribillo y lo
que dura un pulso: caerá clavado al levantar la copa.

### Las dos canciones de Joan

`himno.mp3` (cabecera de la Champions) y `victoria.mp3` (la canción de victoria) salen de dos ficheros que trajo Joan, recortados y
nivelados con `tools/canciones.sh`. Los originales no están en el repositorio. Su colocación está en `CANCION`, en `audio.js`:

- **Entrada:** cada frase del coro cae con un corte (0 · 8,33 · 12,5) y la última, con la salida al campo (16,667). Acaba justo en la fila de
  jugadores (21), donde entra la música de cada selección. Al acabar las fichas vuelven las dos últimas frases, con los fuegos.
- **Victoria:** desde dos compases antes del último estribillo hasta el final de la canción (136 ppm); el estribillo cae al levantar la copa.

**Para volver a las nuestras:** `cp himno-propio.mp3 himno.mp3` y `cp victoria-propia.mp3 victoria.mp3` en `media/selecciones/`. No hay que tocar
código: `audio.js` sabe por la duración cuál está puesta.

### Las sintonías de las escenas secretas

`media/selecciones/sintonias.mp3` es una sola tira con piezas cortas y originales: la tensión, el «sí» y el «no» del VAR (`var_tension`, `var_bien`, `var_mal`), la ola (`ola`), dos entradas para los primeros planos (`estrella1`, `estrella2`) y una por cada sorpresa de fondo (`g_` y el id de la sorpresa), que en la versión larga corta el himno justo cuando la cámara la enseña. Los segundos y lo que baja la música mientras suenan están en `mapa-sintonias.js`. Las dos cosas las escribe `tools/sintonias.py`: para cambiar una, se toca su partitura ahí y se vuelve a ejecutar.

En `play.js`, `SON_DEP` pone los pasos, la caja y la despedida encima de `dep.mp3`, y `revisa()` lleva el VAR. `alex.mp3`, `lucas.mp3` y `sarrio.mp3` ya vienen mezclados de su escena.

## Sonidos

<!-- tabla:inicio -->
| Nombre | Tira | Segundos | Sonoridad máx. (LUFS, 400 ms) | Pico (dB) | Origen |
|---|---|--:|--:|--:|---|
| `heli_cerca` | ambientes | 4.00 | -15.0 | -4.6 | toma |
| `heli_lejos` | ambientes | 4.00 | -19.0 | -11.7 | toma |
| `viento` | ambientes | 7.00 | -21.0 | -10.2 | toma |
| `ciudad` | ambientes | 7.00 | -22.0 | -11.6 | toma |
| `publico_murmullo` | ambientes | 9.00 | -19.0 | -9.2 | toma |
| `publico_rugido` | ambientes | 9.00 | -15.0 | -5.7 | toma |
| `tunel` | ambientes | 6.00 | -19.0 | -9.0 | toma |
| `tacos` | ambientes | 5.00 | -21.6 | -1.0 | toma |
| `zumbido` | ambientes | 2.00 | -28.0 | -23.2 | síntesis |
| `latido` | ambientes | 0.83 | -17.0 | -6.9 | síntesis |
| `respiracion` | ambientes | 3.20 | -25.0 | -13.6 | toma |
| `heli_pasada` | efectos | 5.00 | -13.2 | -1.8 | toma |
| `publico_uh` | efectos | 3.00 | -15.0 | -3.5 | toma |
| `publico_gol` | efectos | 6.33 | -12.0 | -3.6 | toma |
| `campeones` | efectos | 7.50 | -14.0 | -3.0 | toma |
| `palmas` | efectos | 3.50 | -18.0 | -8.1 | toma |
| `bocina` | efectos | 2.80 | -15.0 | -4.4 | toma |
| `silbato` | efectos | 0.70 | -16.0 | -8.7 | toma |
| `silbato_largo` | efectos | 1.70 | -16.0 | -10.4 | toma |
| `silbato_final` | efectos | 3.20 | -16.0 | -8.7 | toma |
| `balon` | efectos | 0.60 | -16.8 | -1.8 | toma |
| `red` | efectos | 1.20 | -15.5 | -1.8 | toma |
| `flashes` | efectos | 3.00 | -21.0 | -2.5 | toma |
| `llama` | efectos | 2.36 | -13.0 | -3.0 | toma |
| `cohete` | efectos | 1.70 | -18.0 | -3.6 | toma |
| `petardo1` | efectos | 3.00 | -19.3 | -1.8 | toma |
| `petardo2` | efectos | 3.00 | -15.7 | -1.8 | toma |
| `petardo3` | efectos | 3.00 | -15.0 | -1.8 | toma |
| `petardo4` | efectos | 2.48 | -14.8 | -1.8 | toma |
| `crepitar` | efectos | 3.00 | -20.6 | -1.8 | toma |
| `confeti` | efectos | 2.00 | -18.3 | -1.8 | toma |
| `grafico1` | efectos | 1.20 | -17.0 | -5.1 | toma |
| `grafico2` | efectos | 0.93 | -18.0 | -6.4 | toma |
| `grafico3` | efectos | 1.80 | -14.0 | -4.3 | toma |
| `carta` | efectos | 2.40 | -11.3 | -1.8 | toma |
| `focos_off` | efectos | 3.26 | -13.0 | -2.0 | toma |
| `ataud` | efectos | 1.10 | -15.3 | -1.8 | toma |
| `paso` | efectos | 0.45 | -19.0 | -1.8 | toma |
| `var` | efectos | 1.30 | -17.0 | -12.4 | síntesis |
| `copa` | efectos | 1.56 | -18.1 | -1.8 | toma |
| `brillo` | efectos | 2.32 | -20.0 | -8.3 | toma |
| `bajon` | efectos | 2.40 | -13.0 | -10.7 | síntesis |
| `subida` | efectos | 3.33 | -15.0 | -2.2 | síntesis |
| `silbato_seguridad` | efectos | 2.60 | -17.0 | -9.3 | síntesis |
| `chapoteo` | efectos | 1.80 | -17.4 | -3.0 | toma |
| `pato` | efectos | 0.60 | -16.0 | -5.0 | toma |
| `tropezon` | efectos | 1.28 | -19.2 | -3.0 | toma |
| `publico_ooh` | efectos | 3.20 | -14.0 | -3.3 | toma |
| `publico_risa` | efectos | 3.99 | -14.0 | -3.8 | toma |
| `voz_bienvenida` | narrador | 2.61 | -11.0 | -3.4 | toma |
| `voz_saltan` | narrador | 2.45 | -11.1 | -1.8 | toma |
| `voz_gol` | narrador | 3.63 | -11.0 | -7.8 | toma |
| `voz_campeones` | narrador | 3.02 | -11.8 | -1.8 | toma |
| `voz_var` | narrador | 2.31 | -11.2 | -1.8 | toma |
| `voz_dep` | narrador | 2.28 | -11.1 | -1.8 | toma |

| Fichero | Segundos | LUFS integrados | Pico real (dBTP) | KB |
|---|--:|--:|--:|--:|
| `ambientes.mp3` | 60.19 | -20.5 | -0.9 | 601 |
| `dep.mp3` | 20.04 | -13.7 | -1.1 | 314 |
| `efectos.mp3` | 99.47 | -16.9 | -1.0 | 894 |
| `himno.mp3` | 22.94 | -14.6 | -2.4 | 449 |
| `narrador.mp3` | 17.32 | -12.7 | -1.3 | 162 |
| `victoria.mp3` | 52.35 | -14.3 | -5.2 | 1023 |
<!-- tabla:fin -->

Se escuchan juntos con `node animations/selecciones/tools/mezcla.mjs --acto at|win|dep --seg 30 --out /tmp/mezcla.wav`.
Se rehacen con `tools/musica.py` (músicas a nota) y `tools/sonido.py` (tiras, bucles y niveles).
