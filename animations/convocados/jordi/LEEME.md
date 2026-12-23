# El kebab de Jordi, en directo

Entrada pegada a la carne del asador, la cámara se abre y aparece Jordi cortando. Es three.js sobre un fondo ya calculado (`tools/puesto.py`), con Jordi, la carne y la grasa calculados en cada fotograma.

- Página de prueba: `ver.html` (en bucle los 12 primeros segundos; con `?t=0` se queda quieta y se pinta con `M.pinta(segundo)`).
- `escena.js`: `await crea({ lienzo, base }) → { tam(w, h, dpr), pinta(s) }`. `carne.js`: la carne y su grasa.
- Los datos llevan su foto y el texto del cartel, así que no van al repo: se leen de `media/convocados/jordi/`, que git ignora. Están en los archivos del proyecto, en `lerelio-trailer/convocados/jordi/media/` (13 archivos).
- Rehacer la carne: `tools/carne.py <destino>`. Rehacer el fondo: `tools/puesto.py` y después `tools/placas.py`.
