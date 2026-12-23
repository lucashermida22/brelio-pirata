# Escena 8 de «Convocados»: Lucas en órbita

Del segundo 64 al 69 del tráiler. Se ve en `/animations/convocados/orbita/ver.html` (`?s=3.3` se queda en ese segundo). Hace falta WebGPU. Nada de esto lo carga todavía la web.

| Archivo | Qué es |
|---|---|
| `acto.js` | Segundos, frase, cámara. Todo en función de `s = t - INICIO` |
| `orbita.wgsl.js` | El fondo en WGSL, sin motor: `COMUN + FONDO`, función `orbitaFondo(d, s, px, tDia, tLuz, sm)`. También da `SOL`, hacia dónde está |
| `movimiento.js` | Dónde está cada cosa en el segundo `s`: `nodos(s)` (piezas de `cohete.glb`), `carta(s)`, `cinta(s, rollo)`, `luces(s)`. Sin motor |
| `assets/cohete.glb` | `Cohete`, `Chapa` (la que salta), `Caja`, `Rollo`, tuercas, tornillos y `Llave` |
| `assets/tierra-dia.webp`, `tierra-luz.webp` | Las fotos de satélite. Se cargan sin convertir a lineal |
| `escena-three.js` | La escena montada con three.js: `const M = await crea({ canvas }); M.tam(w, h, densidad); await M.cuadro(s)` |

Lucas es `../personajes/glb/lucas-orbita.glb`; el rollo cuelga de su punto `palma_L`. La carta es la del tráiler, con la cara de Lucas.

## Rehacer

Con Python y numpy, scipy, h5py y pillow, desde una carpeta de trabajo: `trae.py` baja el satélite (el servidor solo guarda unos 90 días), `dia.py 20261014` y `noche.py 20261008 20261009 20261010 20261013` lo colocan como se ve desde la nave, y `hornea.py` saca las dos fotos (pide `land.json`, `ne_10m_land` de Natural Earth). `texturas.py` y `cohete.py salida.glb` hacen el cohete; las letras van en `m/stencil.ttf` y `m/rotulador.ttf`.

## De dónde sale

- Tierra: VIIRS del satélite NOAA-20, dominio público (NOAA/NASA). España el 14 de octubre de 2026 a las 13:15 UTC; luces de las noches del 8, 9, 10 y 13. Costa: Natural Earth, dominio público.
- Cohete, cinta, herramientas y texturas: propios, por código. Letras: Saira Stencil One y Permanent Marker (Google Fonts, SIL OFL y Apache 2.0).
