# Piezas de «sagrada»: cómo se enganchan

`sagrada/sagrada.js` dirige y `sagrada/tiempos.js` marca los tiempos; los toca solo quien dirige. Cada pieza vive en su archivo y manda en sus planos:

| Archivo | Planos (marca, segundos) |
| --- | --- |
| `jojo.js` | `mati` 1,78 · `posa` 2,72 · `sepia` 3 — y luego `para` 3 · `poses` 2,67 · `stand` 4,44 · `zawarudo` 2,39 · `punos` 4,5 · `listo` 4 |
| `dominio.js` | `basta` 3 · `mudra` 3 · `esfera` 2,5 · `dominio` 3,33 · `enchufe` 2,5 |
| `rave.js` | `jacuzzi` 3,33 · `fiesta` 5 · `visita` 1,67 · `drop` 3,67 |
| `tools/sagrada_sonido.py` | la mezcla `media/selecciones/sagrada.mp3` |

La hoja de estilo de cada pieza va aparte (`jojo.css`, `dominio.css`, `rave.css`) y la importa su archivo.

## Lo que devuelve cada archivo

`export async function crearX(D)` →

- `planos: { nombre(u, v) {…} }`: `u`, segundo de la escena; `v`, segundos desde que empezó el plano. Se llama en cada fotograma y **todo se calcula a partir de `u` y `v`**, sin acumular nada (se salta a un segundo suelto para sacar fotos y para los botones de prueba). Un plano que falte deja puesto el anterior.
- `piezas: []`: lo que se ha montado, para estrenarlo sin tirones antes de que salga. Aquí tiene que ir todo lo nuevo.
- `en: {}`: mundo de cada plano, `'fuera'` o `'dentro'`, solo si cambia el de por defecto (jojo fuera; dominio y rave dentro). `relleno: {}`: luz de relleno por plano, de 0 a 1,5.
- `entra()`, `antes(u, v, plano)` en cada fotograma antes de cualquier plano, y `sal()`: opcionales. `sal()` quita todo lo que se haya puesto en la página.
- Además, lo que ofrecen a las otras: `jojo.viste(u, k, paleta)` y `dominio.sala(u, k)`.

## Lo que recibe: `D`

- **Escribe cada fotograma** `D.cam = c_(pos, objetivo, fov, {roll, focus, aperture})` o `toma(k, a, b)`; `D.post` (sat, tint, ca, flash[3], exposure, black), `D.L.push({pos, color, radius})` luces, `D.foco.push(…)` focos. Todo se pone a cero antes de cada fotograma. Leer siempre `D.post`, `D.L`, `D.foco` en el momento, sin guardarlos en una variable.
- **Piezas nuevas**: `const p = await D.K.pieza('mi nombre', () => …)`, con `root` o el propio nodo. Nacen ocultas y se ocultan en cada fotograma: enciéndelas con `D.K.ve(p, true)` en el plano.
- **Rótulos**: `D.di(u, marca, () => D.rot('grito', '…'))`, `D.dice('Mati', '…')`, `D.fuera()`. `di` se dispara una vez al cruzar la marca. Marcas siempre relativas: `T.posa + .4`.
- **Gente**: `mati(pos, yaw, f, muleta, tt)`, `gaudi`, `pavo`, `amazona` (Ana a caballo), `portadores` (los del ataúd), `jugadores`, `mirones`, `flota` (el del flotador), `coches`, `cuerda` (tira y afloja), `caidos`, `parado`, y los cuerpos sueltos `A` (Mati 0, Álvaro 1), `Lu`, `An`, `Al` (Alex y su jacuzzi), `SR` (sarrios), `Ti` (tiburón), `Mo` (moto), `Mu` (muleta), `Co` (soga, saco…), `Ba`/`Bg` balones, `Pp`/`Pm` polvo. Ejemplos de uso, en los planos de `sagrada.js`.
- **Mundos**: `Fu` (fuera: `Fu.hueco`, `Fu.crac`, `Fu.luz`, `Fu.torres`), `De` (nave: `De.abre`, `De.feria`, `De.vidrio`). `D.sombra(x, y, z, r)` centra la sombra fuera.

## Reglas

- Las figuras dentro de la nave reciben sol blanco si su material no usa `De.vidrio` (mirar `rezo.js`). Los shaders de `engine/glsl.js` no se tocan: Titanes los modifica por su cuenta.
- Las fotos de los amigos, planas y sin retocar. Quien reza no sale en ningún chiste. Nada de drogas, sexo ni hospitales.
- 60 fps a 1080p en un portátil, y que se vea bien también en calidad baja (`D.low`).
- Con `RAVE = false` en `tiempos.js` no existen los planos de Álvaro: nada fuera de `dominio.js` y `rave.js` puede depender de ellos.

## Probar

Fotos: `node animations/selecciones/tools/memes.mjs --fotos sagrada@83,sagrada@91 --limpio 1 --size 960x540 --out /tmp/a.jpg` (con `--quality low --normal` en vez de `--limpio 1` para calidad baja). En el navegador: `npm run dev` y teclear `sagrada`.
