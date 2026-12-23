# Motor WebGPU: contrato para quien aporta piezas y zonas

Motor propio, sin librerías, en `motor/webgpu/`. No sabe nada de dragones ni de cascadas: eso lo trae cada zona. `animations/dragon/motor/` tiene la primera, la cascada, y el dragón como pieza que vale para cualquier zona.
Se mira en `/animations/dragon/ver.html` (`?t=6.2` para en un segundo, `?escala=0.5` fija la resolución interna).

## Reglas que cumplen todos

1. **Todo sale del segundo `t`.** Nada de simular fotograma a fotograma: se puede saltar a cualquier instante y sale igual. Si hace falta una simulación, se cuece antes, se escribe con fórmula o va a pasos fijos que dependen solo del segundo, y al saltar se rehacen.
2. **Una pieza, un fichero** (`<pieza>.js`, con su WGSL en `<pieza>.wgsl.js`), que la zona pone en su lista. El contrato (`crea(k)` → `prepara`, `antes`, `sombra`, `opaco`, `medio`, `agua`, `acaba`, `fuera`) está en la cabecera de `motor/webgpu/index.js`. Si necesitas algo del núcleo que no está, pídelo; no lo copies. Lo que solo es de una zona vive en su carpeta; lo que sirve en varias, en `motor/webgpu/<parte>/`, que nunca importa de `animations/`.
3. **Convenios.** Metros, Y arriba. Matrices por columnas. Profundidad al revés: 1 cerca, 0 lejos. Color lineal; `ESOL` (luz del sol) ya va dividido por pi (difuso = albedo · ESOL · coseno · sombra) y, como `LEJOS`, cambia por zona y por segundo desde `prepara(f)` con `f.luz`; en el sombreador se escribe igual. Mezcla premultiplicada.
4. **Cada superficie** devuelve `Sale`: color, movimiento en la imagen (`vel()`) y capa (0 mundo, 1 criatura, para los estilos), y aplica la bruma con `conBruma()`. Sin movimiento correcto, el suavizado la emborrona.
5. **Sin librerías ni recursos sin licencia libre** (CC0, o CC-BY con su nombre apuntado). El origen de cada recurso, en `animations/dragon/CREDITOS.md`.
6. Commits pequeños sobre la rama del motor, con una imagen de antes y otra de después.

## Tiempo de gráfica

Medida: MacBook de pruebas, 3440×1440 de salida, hasta 2,4 M de puntos internos, que bajan si la gráfica no llega y vuelven a subir cuando sobra tiempo. A 60 fps caben 16,6 ms; el tope es 14 para dejar aire. La cascada va hoy por 11,5.

| Parte | Tope |
| --- | --- |
| Sombras | 0,8 ms |
| Terreno, dragón, plantas y edificios | 4,0 ms |
| Luz rebotada y reflejos | 0,8 ms |
| Niebla, atmósfera y nubes | 1,8 ms |
| Agua (en la zona que la tenga) | 2,8 ms |
| Partículas | 1,6 ms |
| Suavizado, brillo y revelado | 1,5 ms |

Suma 13,3 ms. Es un reparto, no una medida: lo que no gasta una zona lo puede usar otra parte, avisando. Procesador: menos de 2 ms en total.

Por zona: 40 MB de descarga, 25 MB por fichero (límite de Cloudflare) y 700 MB de memoria de gráfica. Triángulos a la vista: hasta 1,5 M, con niveles de detalle.

## Estilos

El motor cambia de foto a dibujo en vivo, entero o por partes. Se prueba en `/animations/dragon/estilos.html` (`?t=6.2&estilo=jojo&a=dragon` para en un segundo).

El plano «Caída y tinta» los usa de verdad: el dragón cae, el tiempo se para y una esfera de tinta lo dibuja todo (`?plano=caida`, en `animations/dragon/motor/caida.js`). Su cámara, su roca y sus plantas están en `assets/caida/`; con otra cámara hay que repetir `tools/recorta.py` y `tools/siembra.py`.

Hay siete: `foto`, `anime`, `jojo`, `manga`, `grabado` (estampa japonesa), `cubos` y `neon`. El código está en `motor/webgpu/estilo/` y vale para cualquier zona. El plano lleva los cambios escritos y salen del segundo `t`:

```js
plano.estilos = [
  { t: 1.2, todo: 'jojo', frente: 'onda', centro: [-30, 183, -319], radio: 60, dura: 1.5, rayas: 0.9, letras: 1 },
  { t: 5.8, todo: 'foto' },                                   // sin frente: de golpe, en un fotograma
];
```

- **Qué cambia:** `todo`, o por separado `mundo`, `dragon` y `agua` (el lago; si no se dice, va con el mundo). Lo que no se dice se hereda del cambio anterior.
- **Cómo entra:** `frente: 'onda'` sale de `centro` (`[x, y, z]`, una función del segundo, o nada: la criatura), es una burbuja de tinta que crece hasta unos `radio` metros y al final corre hasta el horizonte: cambia lo que se ve a través de ella, y lo que queda por delante sigue igual. `'cortina'` cruza la imagen con un `angulo` en radianes. `hasta: 0.5` la deja a medias.
- **Solo un trozo:** `zona: { centro, radio, estilo }` es una esfera con estilo propio, por ejemplo una garra en `cubos`. Solo afecta al dragón; con `todo: true`, a lo que haya dentro. `centro` y `radio` pueden ser funciones del segundo: `centro: dr.hueso('pataBpD')` la lleva pegada a la mano derecha. Para quitarla, `zona: null`.
- **Franjas:** `franjas: ['foto', 'cubos', 'neon', 'grabado'], bordes: [0.25, 0.5, 0.75], inclina: 0.15` parte la imagen en hasta cuatro estilos a la vez. Otro cambio con otros `bordes` y `dura` los mueve; al llegar a 1, o a 0, una franja se cierra.
- **Cada personaje, el suyo:** `personajes: { 0: 'cubos', 1: 'manga', 2: 'foto' }`, hasta ocho (0 a 7), todos bajo la misma luz. El que no se nombra va con la criatura. Su material escribe la capa `10 + n` (o `20 + n` si ya trae su dibujo) y pregunta con `estiloDe(10. + n, …)`; para otro dragón, `creaDragon(k, dr, { personaje: n })`.
- **Aderezos:** `rayas` (velocidad) y `letras`, de 0 a 1, y `paleta` de 0 a 2 en `jojo`.
- **A mano:** `m.estilo({...})` con lo mismo, `m.frente(0..1)` para mover la cortina y `m.estilo(null)` para volver al plano.

Por dentro: `Sale.v.z` dice la capa de cada punto (0 mundo, 1 dragón, -1 lago, 2 ya dibujado, 10 a 17 personajes, 20 a 27 personajes ya dibujados), y quien escribe 0 no tiene que hacer nada más. Con todo en foto, las pasadas de estilo no se ejecutan. Si no, `TINTA` aplana los colores y saca las líneas de la profundidad, y `PINCEL` da las pinceladas del mundo, los dos a resolución interna y antes del suavizado; y `REVELA_E` sustituye al revelado. Un material que quiera luz por escalones llama a `estiloDe()` y `cel()`, como `DRAGON`. Lo que trae su propio dibujo escribe capa 2: donde el estilo no es foto, sale su color sin aplanar ni entintar (en lineal, y dividido por `Es.mas.y`, que es la exposición). Una pieza puede leer `f.dibujo` (0 foto, 1 dibujo) para pintar menos detalle suelto.

## Zonas

El viaje pasa por varias zonas y cambia de una a otra con un corte o tapado (nube, agua, portal). Solo hay una zona viva y la siguiente se prepara detrás.

Una zona es una carpeta, `animations/dragon/zonas/<id>/`, con un `index.js` que da `{ id, base, carga, monta }`. La explicación completa está en la cabecera de `motor/webgpu/index.js`, y el ejemplo que funciona, en `animations/dragon/motor/cascada.js`.

```js
export const japon = (base) => ({
  id: 'japon', base,                                 // base: carpeta de sus ficheros
  async carga({ url, baja, foto }) {
    return { plano, solar: { X, Y, L, x, y, z }, esol: [10, 7, 4.2], lejos: 1100, densidad: 'fn densidad(p: vec3f) -> f32 { … }', diafragma: [[0, 0.8], [7, 0.6]] };
  },
  async monta(k) {                                   // pinta una vez la sombra fija en k.tSol, da su cielo y devuelve sus piezas
    k.pon('cielo', panoramica);
    return [await creaDragon(k, dr, { ambiente }), pueblo, fondo];
  },
});
```

Los planos del viaje están en `animations/dragon/planos.js`, en orden. `motor/webgpu/pelicula.js` los encadena: prepara la zona siguiente mientras se ve la de ahora, cambia en el corte y suelta la anterior. Lo que la zona crea con `k.tex`, `k.bufer` y `k.pila` se libera solo; el resto, en `fuera()`. `plano.json` manda cámara, ritmo y ruta del dragón de cada una.

El dragón (`animations/dragon/motor/dragon.js`) acepta la luz de alrededor de cada zona (`ambiente`, en WGSL) y lo mojado y alumbrado que está (`estado(t)`).

## Aire

`motor/webgpu/ambiente/` pone niebla baja, aire lejano, nubes con volumen, cielo según la hora, lluvia, nieve, rayos y halos de farol. Una zona lo usa con dos cosas:

- `plano.ambiente = 'hora-azul'`, o por claves para que cambie solo: `[[0, 'cascada'], [6, 'cascada'], [9, 'tormenta']]`. Los nombres están en `recetas.js`; `{ de: 'hora-azul', techo: 4 }` parte de uno y cambia lo que diga. Halos: `plano.faroles = [[x, y, z, alcance, r, g, b], …]`.
- En `monta(k)`, tras dar su cielo, `await crea(k, { estela })` y a la lista, detrás del agua y delante de las partículas. Ejemplo mínimo: `animations/dragon/zonas/nubes/`.

Sin receta no hay pieza y la imagen no cambia. Quien pinte superficies multiplica su luz de alrededor por `factorInd()` y lee `mojadoAire()` y `nevadoAire()`; en JavaScript, `f.luz.indirecta`. Si la receta mueve el sol, la sombra fija de la zona deja de valer y solo quedan la de la criatura y la de las nubes: para conservarla, que el sol de la receta sea el de `solar`.

## Árboles

`motor/webgpu/arboles/` tiene árboles sacados de modelos reales, con la misma luz y el mismo movimiento en todas las zonas. Se miran en `/animations/dragon/arboles.html`.

- **Zona con hasta unos miles de árboles:** `await creaArboles(k, { especies, sitios, luz })` y a la lista de piezas. La cabecera de `index.js` explica cada dato.
- **Sistema propio de siembra:** `abreFotos()` (`fotos.js`), las mallas `assets/<especie>-<n>.bin` (qué trozo es cada una, en `<especie>.json`), y de `arbol.wgsl.js`, `meceArbol()` y `pintaArbol()`. `VERTICE_ARBOL` describe el vértice. La primera malla es la de cerca y la segunda la de media distancia.
- **Hojas lejanas:** nada de corte fijo. El sombreador compara la transparencia con un ruido que cambia con el fotograma y con el fondo, y el suavizado lo junta: así la copa tapa de lejos lo mismo que de cerca.
- **Especies** (altura para la que están hechas, triángulos de cerca y de media distancia): `abeto` (14-19 m, 6 700 y 760), `abeto-joven` (3 000-4 700 y 650), `cerezo` en flor (6 m, 17 000 y 2 500), `pino-negro` japonés (6 m, 11 000 y 1 600), `hoja-ancha` (12 m, 29 000 y 5 600), `seco` (10 m, 14 000 y 2 200). Con muchos de hoja ancha, baja `cerca`.
- **Otra especie con modelo escaneado:** una línea en `ESPECIES`, de `tools/arbol.py`, con un modelo que tenga las hojas en malla.
- **Otra especie sin modelo libre:** `tools/crecido.py` la hace crecer. Pide la forma de la copa, el tronco, una ramita y una corteza de Poly Haven. El método es el de Runions, Lane y Prusinkiewicz, [Modeling Trees with a Space Colonization Algorithm](https://www.algorithmicbotany.org/papers/colonization.egwnp2007.html) (2007).

## Mundo

- Origen de cada zona cerca de (0, 0, 0), para no perder precisión lejos.
- El terreno entrega: malla por trozos con caja (`lo`, `hi`), mapa de alturas para choques y agua, y máscaras (humedad, vegetación, roca).
- La luz del sol lleva dos mapas: el de la zona, cocido o pintado una vez, y el del dragón, en cada fotograma.
- Partículas: posición como fórmula de número y segundo (`azar(n)`, `vuela()` en `agua.wgsl.js`). Reciben sol, sombra y bruma como todo lo demás.

## Ritmo

`motor/webgpu/compas.js` reparte unos 60 fotogramas por segundo en cualquier pantalla. `m.cuadro` no pinta si la gráfica lleva dos fotogramas de retraso, y la resolución interna baja sola cuando un fotograma pasa de 15 ms. Para apagar el motor del todo, también a medio arrancar, pásale `senal` (un `AbortSignal`).

## Ficheros de una zona

Una zona puede traer `ficheros`: un objeto de nombre a dirección, con cada dirección escrita entera en un `ficheros.js` (`new URL('./assets/x.pack', import.meta.url).href`). Así Vite los copia al construir. Con solo `base`, la zona se ve en local, pero sus ficheros no llegan a la web publicada. `url(f)` mira primero en `ficheros` y luego en `base`.

## Imagen y luz: cómo está hecho

- **Se pinta más pequeño y se amplía** (`acabado.wgsl.js`), como FSR 2: cada punto guarda cuántas imágenes lleva juntadas y a qué distancia estaba; si lo que hay ahora detrás es otra cosa, empieza de cero. Las texturas se leen un paso más nítidas de lo normal (`M.jit.z` en `textureSampleBias`, `M.jit.w` multiplicando las derivadas de `textureSampleGrad`): **toda superficie nueva tiene que hacerlo** o se verá borrosa.
- **Desenfoque de movimiento** por baldosas, con obturador a media imagen (`ajustes.obturador`).
- **Rincones**: `contacto.wgsl.js` los calcula y `REPOSA` los promedia entre vecinos de la misma superficie.
- **Sombra cercana**: con `cerca: <metros>` en la zona, segundo mapa de sombra alrededor del recorrido de la cámara. Quien pinte sombra fija recorre `k.sombras`; quien la lea en una superficie, `solPared(p, N, r, g)`.
- **Brillos**: `entorno(F0, aspereza, N·V)` para lo que refleja del entorno y `asienta()` para que no chispee de lejos.
- **Revelado como una cámara** (`foto()` en `acabado.wgsl.js`): un fotómetro mide la imagen y la acerca al gris medio, se abren un poco las sombras y luego va AgX. Cada zona lo ajusta con `camara: { blanco, auto, sombras, luces, color, grano }` en lo que devuelve `carga()`; también vale `ajustes.camara`. `auto: 0` deja la exposición del `diafragma` tal cual. El fotómetro depende solo de la imagen de ese segundo.
- Para medir por separado: `ver.html?sin=cerca`, `?sin=reposo`, `?sin=cerca,reposo`.
