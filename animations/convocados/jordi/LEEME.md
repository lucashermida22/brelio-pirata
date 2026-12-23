# El kebab de Jordi, en directo

La escena `jordi` de «La llamada de la Arenita», 21,5 s: la carne de muy cerca, la cámara se abre hasta Jordi cortando, suena el móvil entre la cebolla, lo mira, le echa cebolla encima y el cuchillo cruza la pantalla. Es three.js: el fondo del puesto está ya calculado y Jordi, la carne, la grasa, el móvil y la cebolla se pintan en cada fotograma.

| Segundo | Qué pasa |
|---|---|
| 0 a 4 | entra con el giro del cilindro de Lucas (1,25 rad/s) y se pega a la carne; una gota cae en 2,4 |
| 4 a 7 | se abre; la primera loncha se suelta en 5,4 |
| 7 a 12 | quieta: Jordi, el puesto y el cartel. De noche y desenfocado: no se ve que está en la arena |
| 12 a 15,5 | el móvil: vibra en 12,4 |
| 15,5 a 18 | lo mira y no hace nada; una estrella fugaz en 17 |
| 18 a 20 | cebolla encima |
| 20 a 21,5 | la hoja cruza de derecha a izquierda en 20,8. Detrás del filo el lienzo queda transparente: lo que haya debajo se ve |

- `ver.html`: la escena en bucle (con `?t=0`, quieta: `M.pinta(segundo)`). `puesto.html`: los dos modelos para la arena, por todos lados.
- `escena.js`: `await crea({ lienzo, base }) → { tam(w, h, dpr), pinta(s), tajo(s), fuera() }`. El primer `tam` compila y sube todo. Pinta como mucho 3,7 millones de puntos. `tajo(s)` dice por dónde va el filo.
- La cámara del final, para casar con la arena: en (0,10, 1,76, 2,50), mirando a (0,08, 1,56, 0), 43° de alto.
- `puesto.glb`: metros, Y arriba, origen en el suelo debajo de Jordi, de frente a +Z. Nodos `Puesto`, `Pincho` (gira sobre su Y) y `Bombillas`.
- `jordi.glb`, en el mismo origen, con cuatro clips: `escena` (2,5 s en bucle, cortando), `movil` (2,5 s), `no-puc` (8,8 s; empieza en 277,7: mira la arena en 0,4 y al dragón en 1,1; habla en 2,2; vuelca la cebolla en 6,8 y corta desde 7,7) y `con-todo` (7,3 s; empieza en 292: habla en 0,6 y levanta el cuchillo en 3,1).

Los datos llevan su foto y el texto del cartel, así que no van al repo: 14 archivos en `media/convocados/jordi/`, que git ignora. Están en los archivos del proyecto, en `lerelio-trailer/convocados/jordi/media/`.

Rehacer: la carne, `tools/carne.py`; el puesto, `tools/puesto.py` y después `tools/placas.py`; Jordi, `../personajes/hacer/hacer.py <salida> jordi-mallorca`. Su GLB no se sube.
