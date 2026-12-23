# Agua de la cascada

`agua.js` pinta con WebGPU la cortina, el estallido al paso del dragón, las gotas, la bruma del choque y el agua que chorrea de las alas. No tiene dependencias ni guarda estado: todo sale del segundo que se le pide.

## Cómo funciona

1. `tools/agua_hornea.py` pasa el dragón animado por la cortina y anota, para cada trozo de agua, cuándo lo golpea y con qué velocidad sale. También guarda el recorrido de 566 puntos de la piel de los que chorrea agua. Todo cabe en `assets/agua.bin` (540 KB).
2. En cada fotograma, un sombreador de cálculo coloca uno o dos millones de puntos con la fórmula de la caída con rozamiento. El agua que cae y la que revienta son la misma, así que el hueco y el estallido siempre cuadran.
3. Los puntos se suman en una rejilla vista desde el sol (sombra propia) y luego en la imagen, en dos capas: detrás y delante. Lo que está muy cerca pasa a una capa desenfocada.
4. La cortina que se ve son tres láminas de malla (`laminas.js`) que siguen el mismo recorrido que los puntos. Cada trozo lleva pegada su textura de hebras: el largo crece con la velocidad y, cada vez que se dobla, pasa a la escala siguiente. La opacidad sale por umbral, para que los huecos tengan borde, y lo fino se oscurece. Los puntos quedan encima como salpicadura y siguen dando la sombra. Las láminas se cortan donde el mapa de golpes dice que ya ha pasado el dragón.
   Las hebras y la espuma salen de una foto de agua real de dominio público (`assets/agua-espuma.webp`, hecha con `tools/agua_espuma.py`). Al pie, bocanadas de salpicadura y bruma. La espuma del lago y los hilos que resbalan por la roca están en `motor/escena.wgsl.js`.
5. Encima van las gotas sueltas: las grandes son lentes, las pequeñas un destello alargado por la velocidad.

## Uso en otro motor

```js
const agua = await creaAgua(device, { base: 'assets/', ancho, alto, calidad: 0.7, escala: 0.75, invertida: false });
// con la profundidad de lo opaco ya hecha y fuera de cualquier pase:
agua.calcula(encoder, { t, vista, proy, ojo, prof, sol: { dir, color }, cielo });
// dentro de un pase de color rgba16float, sin profundidad:
agua.dibuja(pase, { prof, fondo });   // fondo: copia de lo ya pintado
```

- `t`, segundos del plano. Matrices por columnas, profundidad 0..1 (`invertida` si 1 es cerca), sin MSAA.
- `sol.color` y `cielo` en luz lineal ya dividida por pi.
- `cortina: false` deja solo el estallido, las gotas y las alas.
- `laminas: false` vuelve a la cortina de puntos; `estallido: false` quita los puntos, gotas y bruma de la rotura.
- `espuma`: ImageBitmap de `agua-espuma.webp`; sin ella la busca en `base`.
- `anfitrion: { wgsl, grupos, objetivos }` cambia la sombra del sol y cómo sale el color (bruma, movimiento). `wgsl` debe traer `solAgua`, `sale` y `saleM`; esta última recibe el sitio y la velocidad del agua, y sin ella el suavizado temporal la emborrona. Ejemplo: `motor/agua.js`.

Si cambia `plano.json` o la animación «cascada» del dragón, hay que volver a hornear:
`python3 agua_hornea.py dragon.glb plano.json relieve.bin valle.json agua.bin` (numpy, scipy y pillow; 10 s).

## La rotura

`rotura.js` pone lo grueso del agua que el dragón revienta: unos miles de estampas de agua blanca (`assets/agua-salpica.webp`) que vuelan con la misma fórmula que los puntos y se deshacen en hebras y gotas por umbral. Con ella, los puntos solo dejan una bruma fina: la capa borrosa que ponían delante de la cámara parecía humo. Se enchufa con `creaAgua(device, { ..., rotura: creaRotura(imagen) })`; en el motor propio se apaga con `ajustes.trozos = false`.
