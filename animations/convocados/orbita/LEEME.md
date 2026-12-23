# Lucas en órbita, en «La llamada de la Arenita»

Viñeta 12, 23,4 segundos, en directo. Se ve en `/animations/convocados/orbita/ver.html` (`?s=6.2` se queda en ese segundo y con `&foto` arranca antes, `?casco=2.5&lee=4` estira esos planos). Hace falta WebGPU.

| Plano (`RITMO`) | Desde | Qué pasa |
|---|---|---|
| `orbita` 4 | 0 | Lucas sujeta el cohete con cinta americana |
| `llega` 3,5 | 4 | Sin corte. Por abajo sube el dragón, aguantando la respiración; asoma en 5,2 |
| `lee` 3,5 | 7,5 | Corte. El dragón señala España con la garra y se escribe ARENITA; está entero en 8,7 |
| `casco` 1,8 | 11 | Corte. Lucas mira la cinta, mira la Tierra y desde 12,05 mira a cámara: aquí se le reconoce |
| `suelta` 2,8 | 12,8 | Suelta la cinta en 13,3 y el sello cae en 14,4. Detrás, el cohete se desarma |
| `carta` 2,8 | 15,6 | Casi parado. Desde el sello tiene la carta en la mano izquierda (`COGE`, en `movimiento.js`); crece hacia la derecha y puede tapar al dragón |
| `cae` 3 | 18,4 | Corte. Al dragón se le escapa el aire en 19,4 y cae hacia la Tierra dando vueltas |
| `salta` 2 | 21,4 | Lucas salta de cabeza en 22 y la cámara se queda con el depósito dorado, que gira en el centro |

Para estirar un plano: `ritmo({ casco: 2.5 })` en `acto.js`; `MARCA` (los segundos) y `DURA` se recalculan solos.

**Paso al kebab.** En el último fotograma el depósito está de pie en el centro, ocupa el 30 % del ancho y el 90 % del alto, y gira a `GIRO` radianes por segundo (`movimiento.js`). La carne de Jordi tiene que entrar con ese ancho y ese giro.

| Archivo | Qué es |
|---|---|
| `acto.js` | Segundos (`MARCA`), cámara, cuánto va escrito de la palabra. El sí de Lucas es `MARCA.sello` |
| `palabra.js` | ARENITA: los trazos, en qué orden se escriben y en qué sitio de la Tierra |
| `orbita.wgsl.js` | El fondo en WGSL, sin motor: la Tierra, el aire, el sol y la palabra. También da `SOL`, hacia dónde está |
| `movimiento.js` | Dónde está cada cosa en el segundo `s`: piezas del cohete, postura de Lucas, rollo, tira de cinta, luces, postura del dragón y aire que se le escapa. Sin motor |
| `dragon.js` | El dragón: le pone la postura, los mofletes, la garra y el color |
| `escena-three.js` | La escena montada con three.js |
| `assets/cohete.glb` | `Morro`, `Cuerpo1` a `3` y `Cola` (las partes en que se desarma), `Deposito` (el trozo que gira), `Chapa` (la que salta), `Caja`, `Rollo`, tuercas, tornillos y `Llave` |
| `assets/dragon.glb` | El dragón de la cascada, con la forma «mofletes» añadida |
| `assets/tierra-dia.webp`, `tierra-luz.webp` | Las fotos de satélite. Se cargan sin convertir a lineal |

Lucas es `../personajes/glb/lucas-orbita.glb`. De su movimiento se usa el principio; el giro y el salto se los pone `movimiento.js` hueso a hueso.

Para meterla en otra página:

```js
const M = await crea({ canvas }); M.tam(ancho, alto, densidad); await M.calienta();
M.pinta(s);   // de 0 a DURA (acto.js); se puede saltar a cualquier segundo
M.fuera();    // suelta la memoria
```

## Rehacer

Con Python y numpy, scipy, h5py y pillow, desde una carpeta de trabajo: `trae.py` baja el satélite (el servidor solo guarda unos 90 días), `dia.py 20261014` y `noche.py 20261008 20261009 20261010 20261013` lo colocan como se ve desde la nave, y `hornea.py` saca las dos fotos (pide `land.json`, `ne_10m_land` de Natural Earth). `texturas.py` y `cohete.py salida.glb` hacen el cohete, y `aligera.py salida.glb assets/cohete.glb 2048` le baja los dibujos a la mitad para que ocupe menos en la gráfica; las letras van en `m/stencil.ttf` y `m/rotulador.ttf`.
`dragon_orbita.py dragon.glb assets/dragon.glb` prepara el dragón a partir de `animations/dragon/assets/dragon.glb`, de la rama `claude/project-thread-arnlwj`.

## De dónde sale

- Tierra: VIIRS del satélite NOAA-20, dominio público (NOAA/NASA). España el 14 de octubre de 2026 a las 13:15 UTC; luces de las noches del 8, 9, 10 y 13. Costa: Natural Earth, dominio público.
- Dragón: propio, por código.
- Cohete, cinta, herramientas y texturas: propios, por código. Letras: Saira Stencil One y Permanent Marker (Google Fonts, SIL OFL y Apache 2.0).
