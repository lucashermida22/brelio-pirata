# Lucas en órbita, en «La llamada de la Arenita»

Viñeta 12, cinco segundos, en directo. Se ve en `/animations/convocados/orbita/ver.html` (`?s=3.3` se queda en ese segundo). Hace falta WebGPU.

Pega cinta en el cohete, en la Tierra se escribe ARENITA con arena, se gira, lo lee, suelta el rollo y salta de cabeza. El último fotograma es la palabra llenando la pantalla.

| Archivo | Qué es |
|---|---|
| `acto.js` | Segundos (`MARCA`), cámara, cuánto va escrito de la palabra. El sí de Lucas es `MARCA.suelta` |
| `palabra.js` | ARENITA: los trazos, en qué orden se escriben y en qué sitio de la Tierra |
| `orbita.wgsl.js` | El fondo en WGSL, sin motor: la Tierra, el aire, el sol y la palabra. También da `SOL`, hacia dónde está |
| `movimiento.js` | Dónde está cada cosa en el segundo `s`: piezas del cohete, postura de Lucas, rollo, tira de cinta y luces. Sin motor |
| `escena-three.js` | La escena montada con three.js |
| `assets/cohete.glb` | `Cohete`, `Chapa` (la que salta), `Caja`, `Rollo`, tuercas, tornillos y `Llave` |
| `assets/tierra-dia.webp`, `tierra-luz.webp` | Las fotos de satélite. Se cargan sin convertir a lineal |

Lucas es `../personajes/glb/lucas-orbita.glb`. De su movimiento se usa el principio; el giro y el salto se los pone `movimiento.js` hueso a hueso.

Para meterla en otra página:

```js
const M = await crea({ canvas }); M.tam(ancho, alto, densidad); await M.calienta();
M.pinta(s);   // de 0 a 5; se puede saltar a cualquier segundo
M.fuera();    // suelta la memoria
```

## Rehacer

Con Python y numpy, scipy, h5py y pillow, desde una carpeta de trabajo: `trae.py` baja el satélite (el servidor solo guarda unos 90 días), `dia.py 20261014` y `noche.py 20261008 20261009 20261010 20261013` lo colocan como se ve desde la nave, y `hornea.py` saca las dos fotos (pide `land.json`, `ne_10m_land` de Natural Earth). `texturas.py` y `cohete.py salida.glb` hacen el cohete, y `aligera.py salida.glb assets/cohete.glb 2048` le baja los dibujos a la mitad para que ocupe menos en la gráfica; las letras van en `m/stencil.ttf` y `m/rotulador.ttf`.

## De dónde sale

- Tierra: VIIRS del satélite NOAA-20, dominio público (NOAA/NASA). España el 14 de octubre de 2026 a las 13:15 UTC; luces de las noches del 8, 9, 10 y 13. Costa: Natural Earth, dominio público.
- Cohete, cinta, herramientas y texturas: propios, por código. Letras: Saira Stencil One y Permanent Marker (Google Fonts, SIL OFL y Apache 2.0).
