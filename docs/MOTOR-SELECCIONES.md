# Motor de «Noche de Selecciones» (WebGL2 propio, sin librerías)

La animación `animations/selecciones/` no usa three.js: se dibuja en tiempo real con un motor propio. Las demás escenas 3D siguen con el
motor común de three.js, explicado en [`MOTOR-3D.md`](MOTOR-3D.md). Blender y Python solo se usan antes, para fabricar modelos y texturas; no hacen falta para la web.

## Qué hace cada fichero

| Fichero | Qué hace |
|---|---|
| `index.js` | ficha de la animación para el selector (título, nombres de país) |
| `play.js` | lo que toca la página: reloj, rótulos, sonido, videomarcadores, teclas secretas, calidad |
| `reloj.js` | que lo que se ve y lo que se oye vayan juntos: la imagen sigue al sonido (ver «Sonido e imagen a la vez») |
| `pelicula.js` | monta todas las piezas y dibuja el instante `t`; aquí están los ajustes de luz por zona (`LOOK`) |
| `camaras.js` | planos, recorrido del helicóptero y reparto de tiempos, en función de `t` |
| `rig.js` | las cuatro torres de focos con sombra, la niebla base y los halos |
| `engine/` | `index.js` (motor), `glsl.js` (shaders), `math.js`, `shapes.js` (formas básicas) |
| `world/` · `people/` · `dep/` · `hud/` · `audio/` | escenario y efectos · jugadores, países y camisetas · baile del ataúd · rótulos · mezclador |
| `assets/` · `tools/` | recursos ya horneados · scripts que los generan y pruebas |

## Un fotograma, por orden

1. **Sombras**: hasta 4 focos (2 en móvil), en mapas de 2048 px (1024 en móvil).
2. **Opacos**: color HDR lineal y, a la vez, la velocidad de cada píxel.
3. **Profundidad y oclusión ambiental**, a media resolución. En móvil no hay oclusión.
4. **Niebla y halos** de los focos.
5. **Transparencias**, de lejos a cerca. `soft(m)` las funde con lo que tienen detrás.
6. **TAA con reescalado**: junta los fotogramas anteriores, suaviza bordes y sube a la resolución final.
7. **Profundidad de campo** (solo si el plano la pide) y **desenfoque de movimiento**.
8. **Bloom** y destellos horizontales.
9. **Revelado**: exposición, tono ACES, contraste, viñeta y grano.

Los reflejos salen de la propia escena: al cargar se fotografía el entorno desde cuatro puntos (aire, calle, túnel y campo; en la
repetición del ganador, solo campo) y se filtra según la rugosidad.

**Calidad automática.** `calidad.js` mide lo que tarda cada fotograma. Si la media pasa de 19 ms baja la resolución interna, en un corte
de plano para que no se note, o al momento si pasa de 30 ms. Los tirones de montar una escena no cuentan. Para recuperarla sube un escalón
en un corte y mira unos fotogramas: si se atasca, vuelve atrás y no lo intenta de nuevo en un minuto (una pantalla de 60 Hz nunca baja de
16,7 ms, así que el margen no se puede medir, solo probar).

**Estreno sin parón.** Compilar no basta: la tarjeta remata cada material la primera vez que lo dibuja, y en una escena grande eso congela
la imagen. `await E.calienta(root)` lo hace antes, con el partido en marcha: dibuja cada objeto en un píxel de los destinos internos, un par de
materiales por fotograma, sin tocar el lienzo. De momento solo lo usa el especial de Ana, que además toma ahí sus reflejos. Con una escena larga, `E.calienta([a, b], { visto })` antes de cortar solo con lo primero que sale, y otra llamada sin esperarla, con el mismo `visto`, para el resto (ejemplo: `sagrada/sagrada.js`).

## Cómo está hecho cada elemento

- **Público** (`world/crowd.js`): cada persona es una carta que mira a la cámara, con una foto horneada (15 personas × 8 posturas × 4 vistas).
  La foto lleva normales y máscara de camiseta, así que los focos la iluminan de verdad y la ropa se tiñe del color del equipo.
  `S.hype` (0–1) decide si están sentados, dan palmas o saltan. Todo se anima en la GPU.
- **Césped** (`world/pitch.js`): una loseta horneada más siega, líneas y desgaste en el shader. Las briznas 3D solo aparecen
  cuando la cámara baja de 2,6 m, y se van recolocando alrededor de ella.
- **Jugadores** (`people/players.js`): los movimientos están guardados en una textura y la GPU mueve los huesos. Todos los cuerpos
  salen en una sola llamada de dibujo, y cada camiseta es una capa de una textura (`people/kits.js` la pinta en un lienzo).
- **Ciudad y palcos**: las habitaciones tras las ventanas son falsas, calculadas en el shader.
- **Haces de luz** (`world/beams.js`): conos que suman luz a lo largo del rayo de la cámara, cortados por lo que haya delante.
- **Efectos**: `assets/fx-*.webp` son simulaciones de humo y fuego ya calculadas (64 fotogramas en 8×8), hechas con `tools/fx.py`.
- **Luces**: como mucho 8 focos, 8 puntos y 6 halos a la vez. El color de un foco es su luz a 100 m.

## De qué papers sale y qué hemos simplificado

| Parte | Referencia | En qué nos quedamos cortos |
|---|---|---|
| Materiales y tela | [Filament](https://google.github.io/filament/Filament.md.html) (GGX, Smith, «Charlie») | la tela usa un brillo de ancho fijo |
| Reflejo del entorno | [Karis, sombreado para móvil](https://www.unrealengine.com/en-US/blog/physically-based-shading-on-mobile) | ninguna: es su fórmula aproximada, sin tabla |
| Sombras suaves | [PCSS, Fernando 2005](https://developer.download.nvidia.com/shaderlibrary/docs/shadow_PCSS.pdf) | 4 muestras para buscar el obstáculo y 8 para filtrar; el ruido lo limpia el TAA |
| Oclusión | [GTAO, Jimenez 2016](https://www.iryoku.com/downloads/Practical-Realtime-Strategies-for-Accurate-Indirect-Occlusion.pdf) | solo la idea de los horizontes: 3 direcciones y 4 pasos, sin su integral exacta ni el rebote de color |
| Halos en la niebla | [Sun 2005](https://cave.cs.columbia.edu/old/publications/pdfs/Sun_TOG05.pdf) | fórmula cerrada sin absorción ni sombras |
| TAA | [Salvi 2016](https://developer.download.nvidia.com/gameworks/events/GDC2016/msalvi_temporal_supersampling.pdf) y Karis 2014 | recorte por varianza; sin máscara para transparencias, que pueden dejar algo de estela |
| Bloom | [Jimenez 2014](https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare/) | hasta 6 niveles; los destellos horizontales son añadido nuestro |
| Profundidad de campo | [Gustafsson 2018](https://blog.voxagon.se/2018/05/04/bokeh-depth-of-field-in-single-pass.html) | una pasada a media resolución, 40 muestras como máximo (22 en móvil) |
| Desenfoque de movimiento | [Guertin 2013](https://research.nvidia.com/sites/default/files/pubs/2013-11_A-Fast-and/Guertin2013MotionBlur-small.pdf) | versión simple: cada píxel usa su propia velocidad, así que lo que se mueve no se difumina fuera de su silueta |
| Personajes | [GPU Gems 3, cap. 2](https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch02.html) | mezcla de dos movimientos por personaje, sin niveles de detalle |
| Público | [impostores](https://www.cs.ucy.ac.cy/~yiorgos/publications/crowd_CG&A02_draft.pdf) | 4 vistas por persona y sin versión 3D de cerca |
| Césped | [Jahrmann 2017](https://www.cg.tuwien.ac.at/research/publications/2017/JAHRMANN-2017-RRTG/JAHRMANN-2017-RRTG-draft.pdf) | solo la inspiración: WebGL2 no tiene los shaders que usa, así que son briznas instanciadas |
| Habitaciones falsas | [Interior mapping, van Dongen](https://joostdevblog.blogspot.com/2018/09/interior-mapping-real-rooms-without.html) | una caja por ventana |

La piel no sigue un paper: es un truco que deja pasar algo de luz roja en el borde de la sombra. Los haces de luz usan pasos
regulares con ruido, no el muestreo equiangular de los papers.

## Acabado de foto (opcional, apagado de serie)

Una escena puede pedir en su `post` un acabado más fotográfico. Sin pedirlo, la imagen sale igual que siempre (el partido, Lucas, Alex y «dep» no cambian). Hoy solo lo usa «ana».

- `pelicula: 1`: revelado AgX en vez de ACES. Los colores fuertes se van al blanco como en una cámara y no se quedan chillones. `contrast` pasa a ser la pendiente alrededor del gris medio (0,4 a 0,8) y hay que volver a medir `exposure`.
- `contacto: [metros, fuerza]`: sombra corta trazada en pantalla hacia el sol, para que las cosas pisen el suelo.
- `rebote: 0–1`: color que se pasan las superficies cercanas (con el mismo recorrido que la oclusión).
- `aoSombra: 0–1`: la oclusión solo oscurece la luz indirecta, no lo que da el sol.
- Un material sin luz propia (`unlit`) recibe la sombra del sol con `defines: { SOMBRA: 1 }` y `solVis(vWP, n)` en su `surf`; si además escribe `gDir` (parte de sol directo, 0–1), la oclusión y el contacto se comportan como en los demás.
- Dentro de `surf`, `gTinte` (color, 1 por defecto) tiñe la luz del primer foco en ese píxel, y `gAmb` (0–1, 1 por defecto) quita la luz ambiente general cuando el material ya trae la suya cocida. `solVis1(p)` es la sombra del sol con una sola muestra, para recorrer rayos en el aire. Los usa `sagrada/dentro.js`: el shader busca qué cristal de la vidriera cruza cada rayo de sol.

La luz de los montes de «ana» se cuece con `tools/ana_luz.py`: mide sol y cielo en una foto HDR (`ana/luz-monte.js`, `ana-cielo.webp`) y calcula sobre el relieve real la luz que rebota y hasta qué altura está en sombra el aire (`ana-rebote.webp`). La exposición del monte la mide `P.revela(cam)` según la altura de la cámara (sin saltos en una grúa); llámala al terminar de colocar una cámara nueva. Jaca y El Pilar usan el mismo cielo y el mismo revelado; si cambias `ana-cielo.webp`, su `cieloEn` tiene que leerlo igual que el de `ana/paisaje.js`.

## Un pase propio al final (opcional, apagado de serie)

`E.filtro(glsl, uniforms)` crea un pase que recibe la imagen ya revelada y la profundidad, y se enciende con `E.post.filtro`. Sin él, el fotograma es exactamente el de siempre. El fragment declara lo que use de `uImg`, `uDepth`, `uNF`, `uIVP`, `uCam`, `uJit` (la profundidad se lee en `uv + uJit`), `uOut` y `uT`. Con `lienzo: true` pinta sobre lo que dejó en fotogramas anteriores (`discard` conserva). Se prepara antes de salir con `await E.compile([f.programa()])`. Ejemplo: el estilo JoJo, `sagrada/estilo-jojo.js`.

## Añadir una pieza

1. Crea `world/mi-pieza.js`:

```js
export async function buildMiPieza(E, { q, teams, S }) {     // q: 1 en ordenador, .45 en móvil
  const root = E.group();
  root.add(E.obj({ geo: E.geo(box(1, 1, 1)), mat: E.mat({ name: 'pieza', color: [.8, .1, .1], roughness: .5 }) }));
  return { root, update(t, dt, S) {}, lights: [], points: [], halos: [] };   // solo root es obligatorio
}
```

   `box` viene de `../engine/shapes.js`. Unidades en metros, Y hacia arriba, centro del campo en el origen. Los colores son lineales: usa `hex('#c60b1e')`.
2. En `crearPelicula` (`pelicula.js`), añade `await build('./world/mi-pieza.js', 'buildMiPieza', {}, 'miPieza');` junto a las demás.
3. Si solo debe verse en algunas zonas, añádela a `ponZona`.
4. No toques `E.lights`, `E.fog` ni `E.post` desde la pieza: devuelve tus luces y la película las suma mientras se vea.
5. En `update` no crees objetos ni arrays: se llama en cada fotograma.

Para un material propio, `E.mat` acepta `vert` (mueve vértices) y `surf` (rellena la superficie); el motor pone la luz, la niebla y el revelado.
Para un país nuevo, añádelo en `people/countries.js` y en la lista `PAISES` de `index.js`, en el mismo orden.

## Probar sin tarjeta gráfica

Hace falta Playwright con Chromium (`npm i -g playwright && npx playwright install chromium`).

```sh
# una pieza suelta: cámara «posición>objetivo@ángulo»
node animations/selecciones/tools/shot.mjs --mod world/stadium.js --fn buildStadium --cam "0,60,190>0,20,0@35" --lights 1 --out /tmp/pieza.jpg
# la película en varios segundos; con --win 1, la repetición del ganador
node animations/selecciones/tools/shot.mjs --film "1,5,17.5" --teams 2x5 --out /tmp/peli.jpg
# la web de verdad, con rótulos; --keys teclea un secreto en el último instante
node animations/selecciones/tools/app.mjs --t 6,24 --keys dep --out /tmp/app.jpg
# una escena secreta por dentro: captura a 1 y a 4 segundos de teclearla
node animations/selecciones/tools/app.mjs --t 24 --keys lucas --tras 1,4 --out /tmp/lucas.jpg
# la web compilada con su interfaz de verdad: pega la lista, elige la animación, reparte, teclea, cierra y marca ganador
npm run build && node animations/selecciones/tools/ui.mjs --larga 1 --keys mati --out /tmp/ui.jpg
# lo mismo contra el Worker, que es como se sirve en producción
npx wrangler dev --port 8799 & node animations/selecciones/tools/ui.mjs --url http://127.0.0.1:8799/ --gana 1
```

Pasa `ui.mjs` antes de publicar. Vite solo copia un asset si su ruta va entera en `new URL('…', import.meta.url)`: montada a
trozos funciona en desarrollo y falta en la web compilada, y el Worker no da un 404, devuelve la portada. `ui.mjs` avisa de los dos casos.

El resto de opciones está en la cabecera de cada fichero. Van con gráficos por software, así que sirven para ver la imagen, no para medir la fluidez.

## Qué selecciones juegan

España siempre, y rivales distintos en cada reparto. Los reparte `rename` en `index.js`, que pone el nombre del país al equipo; de
ese nombre salen después camisetas, himno y gradas, también en la repetición del ganador. La cola de rivales se guarda en
`localStorage['selecciones-rivales']`: con dos equipos pasan más de diez partidos antes de repetir. Un país nuevo va en
`people/countries.js` y en la lista de `index.js`.

## Versión corta y larga

Se elige en la portada, debajo del selector de animación. Lo declara `index.js` con `modos` (vale para cualquier animación, ver el
README) y `play.js` lo lee al empezar de `localStorage['selecciones-larga']`. Dentro no hay botón porque un clic en la capa la cierra.
La larga añade los himnos antes de las fichas: 10 s por equipo hasta 4 equipos, 6,7 s hasta 6 y 5 s a partir de ahí.

## Teclas secretas

Todas están en el registro, `app/atajos.js`: de ahí salen estas teclas y la chuleta del pie de la portada. Las que llevan `secreta: true` solo se cuentan, hasta que se gana la revancha contra Mati.
`npm run atajos` comprueba que la lista y el código cuadran, y sin eso el build no pasa.

Se teclean con la animación abierta:

| Teclas | Qué pasa |
|---|---|
| `dep` | se apagan los focos y los portadores bailan con el ataúd |
| `var` | revisión del VAR en los videomarcadores, con un vídeo al azar de `media/approved/` |
| `ola` | el público hace la ola |
| nombre de un jugador | primer plano suyo; desde el segundo 21, con nombres de 3 letras o más |
| `mati`, `alvaro`, `nuclear` | las mismas palabras que en el resto de la app, llevadas al estadio |
| `alex`, `lucas`, `sarrio`, `ana` (o `nana`) | la película se para y entra su escena |
| `supremo` | la película se para y entra el de todos (101 s): los easter eggs del estadio y las animaciones del resto de la app en una sola jugada. Tiempos en `supremo/tiempos.js`; si cambian, se rehacen el sonido (`tools/supremo_sonido.py`) y los vídeos (`tools/supremo_video.py`). Los modelos de las otras animaciones salen de `tools/supremo_modelos.mjs` |
| `sagrada`, `gaudi` | la última piedra de la Sagrada Familia es nuestro balón (113 s): fachada, calma en la nave, forcejeo con Gaudí, despegue y aterrizaje en el estadio. Tiempos en `sagrada/tiempos.js`; si cambian, se rehace el sonido (`tools/sagrada_sonido.py`). La basílica sale de `tools/sagrada_fuera.py` y la nave, de `tools/sagrada_dentro.py`. |

Hay más, en el registro con `secreta: true`, y ahí se quedan: la gracia es descubrirlas. Si se teclea antes de que salgan los equipos, la palabra
espera y entra en cuanto estén en el campo.

`dep`, `var`, `ola` y los nombres están en `play.js`. Las demás son ficheros sueltos que se descargan al teclearlas: para añadir una,
una línea en `secretos/index.js`, que explica en la cabecera lo que tiene que devolver, y sus palabras en `app/atajos.js` con `escena: '<id>'`.

El cambio entre el partido y una escena lo tapa una cortina (`hud/cortina.js`), a la ida y a la vuelta. Cada escena elige la suya con
`corte: [entrada, salida]`: `tele` (barras con los colores de los equipos, la de siempre), `ruido`, `negro` o `corte`, para las que ya
empalman solas con el partido.

## Montada antes de pulsar

Descargar no es lo que tarda: es montar (geometría, texturas, programas, reflejos y el primer dibujo de cada material). Por eso se hace con la portada en pantalla:

- `app/versus/previa.js` sortea ya el siguiente reparto y, cuando nadie toca nada, monta la animación para esos equipos. Si al pulsar siguen siendo los mismos jugadores y opciones, salen esos equipos y esa
  película; si no, se tira y se empieza otra. Con «Al azar» se prepara la que va a tocar y, si esa no se puede, la última que se vio de las que sí.
- `animations/selecciones/previa.js` monta la película en un lienzo pequeño y escondido. Detrás, las escenas secretas con `previa: true` en `secretos/index.js` que se vieron las últimas.
- Memoria de la tarjeta: unos 0,7 GB la película y entre 0,5 y 0,9 cada escena. Una escena por ordenador como mucho y ninguna en el móvil. Al minuto con la pestaña tapada se suelta todo (en el móvil, al momento),
  y no se hace nada con ahorro de datos ni con movimiento reducido, ni en móviles que digan tener 4 GB o menos.
- Entre trozo y trozo, `await E.turno()`: espera un hueco si se está montando por adelantado, y no hace nada si no. En un bucle o una función larga, `await E.respira()` cada poco: solo suelta el hilo si lleva 8 ms de faena,
  así que se puede poner muchas veces. **Si tu `crear()` hace mucho trabajo seguido, repártelo**, y que ningún trozo pase de 50 ms.
- Las fotos grandes (`ImageBitmap`) se suben a la tarjeta por franjas mientras se monta por adelantado; `E.tex()` se usa igual.
- Para ver qué bloquea la portada, con nombre de función y milisegundos: `node animations/selecciones/tools/tirones.mjs` (`--gpu 1` en un ordenador con tarjeta).
- Si se pulsa a medias, la película se acaba a toda prisa y la escena que estuviera a medias se queda quieta hasta que alguien teclee algo.
- `crear()` puede correr ahora mucho antes de verse: nada de arrancar relojes ni sonido ahí. `ctx.alEntrar(f)` (solo existe por adelantado) avisa de que se ha lanzado.

El botón de ganador y las animaciones de Three.js siguen montándose al pulsar. Para que otra animación se apunte, basta con que su `index.js` tenga `prepara(ctx, { espera, cuantas })`.

## Fotogramas por segundo

`app/versus/cadencia.js` pone el tope en 60, repartidos por igual: en una pantalla de 120, 240 o 360 Hz salen 60, en una de 144 salen 48 y en una de 165, 55. Hasta 75 Hz se pintan todos. Un bucle nuevo que dibuje debe usarlo
(`if (!toca(now)) return;`). Solo se salta pasadas: el tiempo sigue saliendo del reloj, así que no cambian ni la velocidad ni el sonido. Se prueba sin el monitor: `tools/desfase.mjs --hz 360`.

## Cambiar la música

Las canciones están en `media/selecciones/` y se cambian dejando otro mp3 **con el mismo nombre**. En producción, súbelo desde
«Recursos» con esa clave o con `npm run upload-media -- selecciones`.

| Fichero | Cuándo suena | Para que cuadre |
|---|---|---|
| `himno.mp3` | entrada | el coro debe entrar en el segundo 16,667, a 72 pulsos por minuto |
| `victoria.mp3` | ganador | pon en `ESTRIBILLO` (`audio/audio.js`) el segundo en que empieza el estribillo: caerá al levantar la copa |
| `dep.mp3` | baile del ataúd | el golpe fuerte debe caer en el segundo 3,81 |

Hoy `himno.mp3` y `victoria.mp3` llevan fragmentos de las dos canciones que aportó Joan. Al lado están las propias que sonaban antes,
`himno-propio.mp3` y `victoria-propia.mp3`: la página no las descarga, y para volver a ellas basta con cambiarles el nombre.

El volumen se iguala solo. `efectos.mp3` y `ambientes.mp3` no se cambian a mano: son tiras con muchos sonidos cortados por tiempo,
y los rehace `tools/sonido.py`. La lista de sonidos está en [`audio/README.md`](../animations/selecciones/audio/README.md).

Las licencias de modelos, texturas y tipografías están en [`assets/CREDITS.md`](../animations/selecciones/assets/CREDITS.md).

### Sonido e imagen a la vez

Manda el sonido, que nunca se para, y la imagen va detrás de lo que se está oyendo (`reloj.js`). Un tirón se salta; si dura más de 1,2 s, es el sonido el que vuelve a donde está la imagen. Con la pestaña tapada se duermen los dos.

- Una escena con música no tiene que hacer nada si la pone con `au.music(nombre, { at: u })` o, en los memes, con `K.banda` o `K.cancion`: el reloj la sigue solo.
- Si trae su propia pista mezclada, `crearPista` de `audio/pista.js`, y en lo que devuelve la escena `oye: son.oye, ve: son.ve`.
- En `paso(u, dt)`, saca todo de `u`. `dt` puede valer 0 (principio de la escena, mientras se calienta) o más de un segundo (tras un tirón): no lo uses para sumar sin ponerle un tope.
- No abras un `AudioContext` ni un `new Audio` por tu cuenta: el reloj no lo vería y se iría separando.
- Para medirlo con tirones provocados: `node animations/selecciones/tools/desfase.mjs --keys corona` (`--tirones 300 --cada 1500`, `--fijo 40`, `--tapa 1`).
