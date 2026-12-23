# Motor WebGPU: contrato para quien aporta piezas y zonas

Motor propio, sin librerías. Hoy vive en `animations/dragon/motor/`; lo genérico pasará a `motor/webgpu/` (la dirección de `ver.html` no cambia).
Se mira en `/animations/dragon/ver.html` (`?t=6.2` para en un segundo, `?escala=0.5` fija la resolución interna).

## Reglas que cumplen todos

1. **Todo sale del segundo `t`.** Nada de simular fotograma a fotograma: se puede saltar a cualquier instante y sale igual. Si hace falta una simulación, se cuece antes o se escribe con fórmula.
2. **Una pieza, un fichero** (`motor/<pieza>.js`, con su WGSL en `<pieza>.wgsl.js`) y una línea en `motor/piezas.js`. El contrato (`crea(k)` → `antes`, `sombra`, `opaco`, `agua`, `fuera`) está en la cabecera de `motor/index.js`. Si necesitas algo del núcleo que no está, pídelo; no lo copies.
3. **Convenios.** Metros, Y arriba. Matrices por columnas. Profundidad al revés: 1 cerca, 0 lejos. Color lineal; `ESOL` ya va dividido por pi (difuso = albedo · ESOL · coseno · sombra). Mezcla premultiplicada.
4. **Cada superficie** devuelve `Sale`: color y movimiento en la imagen (`vel()`), y aplica la bruma con `conBruma()`. Sin movimiento correcto, el suavizado la emborrona.
5. **Sin librerías ni recursos sin licencia libre** (CC0, o CC-BY con su nombre apuntado). El origen de cada recurso, en `animations/dragon/CREDITOS.md`.
6. Commits pequeños sobre la rama del motor, con una imagen de antes y otra de después.

## Tiempo de gráfica

Medida: MacBook de pruebas, 3440×1440 de salida, unos 1,35 M de puntos internos. A 60 fps caben 16,6 ms; el tope es 14 para dejar aire. La cascada va hoy por 11,5.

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

Hay seis: `foto`, `anime`, `jojo`, `manga`, `grabado` (estampa japonesa) y `cubos`. El plano lleva los cambios escritos y salen del segundo `t`:

```js
plano.estilos = [
  { t: 1.2, todo: 'jojo', frente: 'onda', centro: 'dragon', radio: 60, dura: 1.5, rayas: 0.9, letras: 1 },
  { t: 5.8, todo: 'foto' },                                   // sin frente: de golpe, en un fotograma
];
```

- **Qué cambia:** `todo`, o por separado `mundo`, `dragon` y `agua` (el lago; si no se dice, va con el mundo). Lo que no se dice se hereda del cambio anterior.
- **Cómo entra:** `frente: 'onda'` sale de `centro` (`[x, y, z]`, `'dragon'` o `{ piel: vértice }`), es una burbuja de tinta que crece hasta unos `radio` metros y al final corre hasta el horizonte: cambia lo que se ve a través de ella, y lo que queda por delante sigue igual. `'cortina'` cruza la imagen con un `angulo` en radianes. `hasta: 0.5` la deja a medias.
- **Solo un trozo:** `zona: { centro, radio, estilo }` es una esfera con estilo propio, por ejemplo una garra en `cubos`. Solo afecta al dragón; con `todo: true`, a lo que haya dentro. Para quitarla, `zona: null`.
- **Aderezos:** `rayas` (velocidad) y `letras`, de 0 a 1, y `paleta` de 0 a 2 en `jojo`.
- **A mano:** `m.estilo({...})` con lo mismo, `m.frente(0..1)` para mover la cortina y `m.estilo(null)` para volver al plano.

Por dentro: `Sale.v.z` dice la capa de cada punto (0 mundo, 1 dragón, -1 lago, 2 ya dibujado), y quien escribe 0 no tiene que hacer nada más. Con todo en foto, las dos pasadas de estilo no se ejecutan. Si no, `TINTA` aplana los colores y saca las líneas de la profundidad antes del suavizado, y `REVELA_E` sustituye al revelado. Un material que quiera luz por escalones llama a `estiloDe()` y `cel()`, como `DRAGON`. Lo que trae su propio dibujo escribe capa 2: donde el estilo no es foto, sale su color sin aplanar ni entintar (en lineal, y dividido por `Es.mas.y`, que es la exposición). Una pieza puede leer `f.dibujo` (0 foto, 1 dibujo) para pintar menos detalle suelto.

## Zonas

El viaje pasa por varias zonas y cambia de una a otra con un corte o tapado (nube, agua, portal). Solo hay una zona viva y la siguiente se prepara detrás.

Una zona es una carpeta, `animations/dragon/zonas/<id>/`, con `index.js`:

```js
export default {
  id: 'japon',
  sol: { dir: [x, y, z], color: [10, 7, 4.2] },   // hacia el sol
  diafragma: [[0, 0.8], [6, 0.6]],                // segundo de la zona, exposición
  bruma: { ... },                                 // la define la pieza de niebla
  async carga({ baja, cuenta }) { ... },          // ficheros de la zona, con nombre literal
  piezas: [() => import('./templo.js')],          // lo que pinta, con el contrato de piezas
};
```

El dragón, la cámara, el suavizado, el revelado y el reloj los pone el núcleo. La zona trae terreno, cielo, luz, aire y lo suyo.

**Estado:** las piezas ya funcionan. El cargador de zonas todavía no: la cascada está escrita dentro de `motor/index.js`. Mientras, cada zona se prepara en su carpeta con esa forma y se prueba como pieza.

## Mundo

- Origen de cada zona cerca de (0, 0, 0), para no perder precisión lejos.
- El terreno entrega: malla por trozos con caja (`lo`, `hi`), mapa de alturas para choques y agua, y máscaras (humedad, vegetación, roca).
- La luz del sol lleva dos mapas: el de la zona, cocido o pintado una vez, y el del dragón, en cada fotograma.
- Partículas: posición como fórmula de número y segundo (`azar(n)`, `vuela()` en `agua.wgsl.js`). Reciben sol, sombra y bruma como todo lo demás.
