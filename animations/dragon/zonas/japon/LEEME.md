# Zona japonesa

Pueblo de templos en una ladera, a la hora azul. Plano 2 del viaje del dragón (12 a 19 s). Diseño propio; las fotos y el helecho, en [`CREDITOS.md`](../../CREDITOS.md).

```js
import { japon } from './zonas/japon/index.js';
motor({ zona: japon() });                       // con assets/plano.json
motor({ zona: japon(base, { plano }) });        // con otro plano del mismo formato
```

Si el plano trae `balon`, sale su estela. La poza salpica cuando el dragón la toca, y su paso mueve farolillos, telas y plantas. `diafragma` en el plano cambia la exposición.

`pozaDeAlex()` es el mismo pueblo con Alex. Segundos de la zona:

| Zona | Qué pasa |
|---|---|
| 0 a 5 | el plano de siempre: Alex en la poza termal y el dragón que cruza (`assets/plano-poza.json`) |
| 6 a 13 | el dragón baja la escalinata y se tira a la poza grande (`assets/plano.json`) |
| 20 a 58,4 | «Cinco minutos»: siete tomas con hueco entre ellas, y al final el salto |

La escena está en `arena.js`: tomas, cámaras, cabeza y garra del dragón, gestos de Alex, ondas y arena. Quien la monta no usa esos segundos a mano: `segundoDeLlegada(x)` va de 0 a 8,5 y `segundoDeAlex(x)` de 0 a 32,4. Para verla en directo, `alex.html`; con `?x=19.1,37.2&muestras=6&w=1280` saca fotos sueltas.

| Fichero | Qué hace |
|---|---|
| `index.js` | la zona: carga, aire, dragón, pétalos y poza |
| `pueblo.js`, `pueblo.wgsl.js` | lee `japon.pack` y pinta terreno, casas, plantas, farolillos y telas |
| `agua.js` | agua de la poza y salpicadura |
| `arena.js`, `alex.html` | la escena de Alex en «La llamada de la Arenita» y su página |
| `tools/arena.py`, `tools/pantalla.py` | `assets/arena.glb` (párpados, burbujas, grano, chorro de arena, pantalla) y lo que se ve en el portátil |
| `../../motor/persona.js` | personas con su clip |
| `motor/webgpu/arboles` | los abetos del monte; los pinos, cerezos y arces del pueblo son de aquí |
| `assets/plano.json` | cámara y dragón; lo hace el tráiler |

## Sitio

Metros, `y` hacia arriba, todo en `tools/sitio.py`. La escalera sube de (0, 60, -540) a (0, 120, -640). La poza está en (0, -515), con 8 m de radio y el agua a 61,68.

## Luz

No hay sol. `cuece.py` calcula con rayos y tres rebotes cuánto cielo y cuánta luz de farolillos llega a cada vértice, y a un volumen (hueco 11) para lo que se mueve. El color de la hora lo ponen `deCielo` y `SUELTA` en `pueblo.wgsl.js`: cambiarlo no obliga a cocer de nuevo.

## Rehacer

Desde `tools/`, por este orden. Hacen falta `numpy`, `scipy`, `pillow` y `embreex`; `meshoptimizer` es opcional.

```sh
python3 terreno.py T.npz
python3 pueblo.py P.pkl
python3 texturas.py CARPETA_POLYHAVEN ../assets  # solo si cambian los materiales
python3 arboles.py A.pkl ../assets FERN_02       # carpeta del modelo de Poly Haven, con textures/alpha.png
python3 cuece.py T.npz P.pkl L.npz --rayos 96    # 45 s
python3 empaca.py T.npz P.pkl A.pkl L.npz ../assets/japon.pack
```

Las caras de atrás no se pintan: un suelo del revés no da error, desaparece. Tras tocar `pueblo.py`, comprueba que `suelo` y `adoquin` miran hacia arriba.

## Grabar los planos en modo foto

    node animations/dragon/zonas/japon/tools/graba.mjs pueblo plano-02.mp4      # 7 s, 1920×804
    node animations/dragon/zonas/japon/tools/graba.mjs alex escena-2.mp4        # 5 s, 1920×1080

Abre Chrome, graba con la gráfica de ese ordenador y monta el mp4 con ffmpeg. Si se corta, la misma orden sigue por donde iba. La ventana tiene que quedarse abierta.

Los cerezos y los pinos salen de `motor/webgpu/arboles/`. En `japon.pack` siguen los modelos viejos, que ya no se pintan.
