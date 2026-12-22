# Sonido de «Noche de Selecciones»

`audio.js` es el mezclador (Web Audio, sin dependencias) y `mapa.js` el índice de sonidos, que escribe `tools/sonido.py`.

```js
import { createAudio } from './audio/audio.js';
const au = createAudio(ctx);
await au.load();                       // no falla nunca: lo que no esté, simplemente no suena
au.at(t);                              // entrada: llamar cada fotograma con el segundo de la línea de tiempo
au.win(t);                             // repetición del ganador, igual (gol en 1,9 · podio 2,6 · copa y estribillo en 5,9)
au.heli({ dist, pan, vel });           // cada fotograma mientras se vea; vel > 0 = se acerca (m/s). Se apaga solo si dejas de llamarla
au.play('carta', { gain, rate, pan, delay, loop, reverb });   // devuelve { stop(fade), gain(v, fade) }
au.loop('publico_rugido', .8, .4);     // ambiente en bucle a un volumen; 0 lo apaga
au.music('dep', { at, gain, fade });   // cambia de música (music(null) la quita)
au.duck(.5, .8); au.muffle(1);         // agachar la música · filtro de túnel a mano (null = lo lleva la línea de tiempo)
au.stopAll(.15); au.close();
```

`at()` y `win()` se recolocan solos si el tiempo salta, y llevan himno, ambientes, túnel, pirotecnia y narrador.
Lo que **no** ponen: el helicóptero y el golpe de cada ficha de jugador (`au.play('carta')`).
Huevo «dep»: dejar de llamar a `at()` y hacer `au.stopAll(.15); au.play('focos_off'); au.music('dep')`; la caída está en 3,810 s y luego se repite sola.

Compases del himno (72 ppm): 0 · 3,333 · 6,667 · 10 · 13,333 · **16,667 (coro)** · 20 … cada tiempo son 0,8333 s.

## Cambiar una canción

Deja otro mp3 con el mismo nombre en `media/selecciones/` (`himno.mp3`, `victoria.mp3`, `dep.mp3`) o súbelo con esa clave.
El volumen se iguala solo. Para la de victoria, pon en `ESTRIBILLO` (en `audio.js`) el segundo de la canción en el que empieza el
estribillo: caerá clavado al levantar la copa.

## Sonidos

<!-- tabla:inicio -->
| Nombre | Tira | Segundos | Sonoridad máx. (LUFS, 400 ms) | Pico (dB) | Origen |
|---|---|--:|--:|--:|---|
| `heli_cerca` | ambientes | 4.00 | -15.0 | -4.0 | síntesis |
| `heli_lejos` | ambientes | 4.00 | -19.0 | -10.8 | síntesis |
| `viento` | ambientes | 7.00 | -21.0 | -11.2 | síntesis |
| `ciudad` | ambientes | 8.00 | -22.0 | -12.3 | síntesis |
| `publico_murmullo` | ambientes | 9.00 | -19.0 | -8.1 | síntesis |
| `publico_rugido` | ambientes | 9.00 | -15.0 | -4.7 | síntesis |
| `tunel` | ambientes | 6.00 | -19.0 | -9.1 | síntesis |
| `tacos` | ambientes | 5.00 | -21.0 | -1.0 | síntesis |
| `zumbido` | ambientes | 2.00 | -28.0 | -23.5 | síntesis |
| `latido` | ambientes | 0.83 | -17.0 | -7.2 | síntesis |
| `respiracion` | ambientes | 2.72 | -25.0 | -14.8 | síntesis |
| `heli_pasada` | efectos | 5.00 | -13.0 | -3.5 | síntesis |
| `publico_uh` | efectos | 3.00 | -15.0 | -7.2 | síntesis |
| `publico_gol` | efectos | 6.50 | -12.0 | -1.3 | síntesis |
| `campeones` | efectos | 7.50 | -14.0 | -6.3 | síntesis |
| `palmas` | efectos | 3.50 | -18.1 | -1.0 | síntesis |
| `bocina` | efectos | 2.80 | -15.0 | -8.4 | síntesis |
| `silbato` | efectos | 0.70 | -16.0 | -9.0 | síntesis |
| `silbato_largo` | efectos | 1.80 | -16.0 | -9.3 | síntesis |
| `silbato_final` | efectos | 3.20 | -16.0 | -9.3 | síntesis |
| `balon` | efectos | 0.50 | -13.1 | -1.0 | síntesis |
| `red` | efectos | 1.20 | -15.0 | -1.0 | síntesis |
| `flashes` | efectos | 2.64 | -21.0 | -1.0 | síntesis |
| `llama` | efectos | 2.40 | -13.0 | -1.0 | síntesis |
| `cohete` | efectos | 1.70 | -18.0 | -6.2 | síntesis |
| `petardo1` | efectos | 3.00 | -12.0 | -1.4 | síntesis |
| `petardo2` | efectos | 3.00 | -12.0 | -1.4 | síntesis |
| `petardo3` | efectos | 3.00 | -12.0 | -1.3 | síntesis |
| `petardo4` | efectos | 3.00 | -13.0 | -3.1 | síntesis |
| `crepitar` | efectos | 3.00 | -20.0 | -1.5 | síntesis |
| `confeti` | efectos | 2.00 | -15.1 | -1.0 | síntesis |
| `grafico1` | efectos | 0.96 | -17.0 | -2.6 | síntesis |
| `grafico2` | efectos | 1.34 | -18.0 | -9.3 | síntesis |
| `grafico3` | efectos | 0.64 | -14.0 | -1.1 | síntesis |
| `carta` | efectos | 2.40 | -11.8 | -1.0 | síntesis |
| `focos_off` | efectos | 3.40 | -13.0 | -1.0 | síntesis |
| `ataud` | efectos | 1.10 | -14.0 | -1.4 | síntesis |
| `paso` | efectos | 0.45 | -19.0 | -3.2 | síntesis |
| `var` | efectos | 1.30 | -17.0 | -12.2 | síntesis |
| `copa` | efectos | 1.60 | -17.0 | -7.6 | síntesis |
| `brillo` | efectos | 2.40 | -20.0 | -10.5 | síntesis |
| `bajon` | efectos | 2.40 | -13.0 | -9.9 | síntesis |
| `subida` | efectos | 3.33 | -15.0 | -2.2 | síntesis |

| Fichero | Segundos | LUFS integrados | Pico real (dBTP) | KB |
|---|--:|--:|--:|--:|
| `ambientes.mp3` | 60.71 | -19.3 | -1.1 | 527 |
| `dep.mp3` | 20.04 | -13.7 | -1.1 | 314 |
| `efectos.mp3` | 84.90 | -16.9 | -0.7 | 939 |
| `himno.mp3` | 75.05 | -14.4 | -2.5 | 1173 |
| `victoria.mp3` | 40.15 | -13.6 | -1.0 | 628 |
<!-- tabla:fin -->

Se escuchan juntos con `node animations/selecciones/tools/mezcla.mjs --acto at|win|dep --seg 30 --out /tmp/mezcla.wav`.
Se rehacen con `tools/musica.py` (músicas a nota) y `tools/sonido.py` (tiras, bucles y niveles).
