# Escena 9 de «Convocados»: el kebab

Del segundo 69 al 71,5 del tráiler. Se ve en `/animations/convocados/kebab/ver.html` (`?s=1.55` se queda en ese segundo). Hace falta WebGPU. Nada de esto lo carga todavía la web.

| Archivo | Qué es |
|---|---|
| `acto.js` | Segundos, cámara y todo lo que se mueve menos quien corta: `camara(s)`, `nodos(s)`, `carta(s)`. En función de `s = t - INICIO`, sin motor y sin azar |
| `assets/kebab.glb` | `Puesto`, `Carne` (gira sobre su eje), `Playa` y las lonchas `Loncha1` a `Loncha8` |
| `assets/carta.glb`, `carta-tostada-*.webp` | La carta del tráiler, tostada. Las dos caras llevan el dorso: no se cuenta de quién es |
| `assets/playa.hdr` | Luz del cielo |
| `escena-three.js` | La escena montada con three.js: `const M = await crea({ canvas }); M.tam(w, h, densidad); await M.cuadro(s)` |

Quien corta es `../personajes/glb/jordi-kebab.glb`, con su movimiento dentro. La punta del cuchillo toca la carta en `s = 1.55`: si cambia ese movimiento, cambia `MARCA.empuja`.

## Rehacer

Con Python, numpy, scipy y pillow, desde una carpeta de trabajo con `m/` (letras `rotulador.ttf`), `ph/` (la foto) y `carta.glb`: `tex_kebab.py carne inox azulejo pizarra lona carta playa` y `kebab.py kebab.glb`. Usan `modelo.py` y `texturas.py`, que están en `../orbita/tools/`.

## De dónde sale

- Playa y cielo: Spiaggia di Mondello, de Poly Haven (CC0).
- Puesto, carne, verduras y texturas: propios, por código. Letras: Permanent Marker (Google Fonts, Apache 2.0).
