# El chat de los Macacos

El principio de «Convocados», y también el final: un móvil dibujado en 2D, en el momento. Página suelta: `ver.html` (`?t=12`, ese segundo quieto; `?final`, el chat de cuando acaba la película).

| Archivo | Qué es |
|---|---|
| `grupo.js` | `await grupo(lienzo, { ancho, alto, dpr, marcas })` → `{ tam, pinta(s), dur, fuera }`, la forma de las escenas de `vivo/otros.js`. Con `pinta(FINAL + s)` pinta el chat del final |
| `marcas.js` | todos los segundos, y `golpes()` para el sonido |
| `assets/foto.webp` | la foto de ver una sola vez: el muñeco de Álvaro, sin su careta y con el móvil delante de la cara. La hace `tools/foto.py` con `alvaro-moto.glb` |
| `sonido.mp3` | la mezcla del chat, solo para la página suelta; en la película suena la suya |

Al pulsar, el botón pasa a «Llamando…» con el dragón dentro (`../llamada/icono.svg`): dorado, la llamada suena; gris, ha terminado. Su centro va siempre en el del botón, que la cámara lleva al centro de la pantalla.

Los avatares son las fotos planas que ya usa la web. La de Jordi no va al repo: se lee de `media/convocados/jordi/foto.png` y, si falta, sale su inicial.
