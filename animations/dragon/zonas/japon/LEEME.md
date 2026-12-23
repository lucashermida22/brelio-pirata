# Zona japonesa

Pueblo de templos en una ladera, a la hora azul. Plano 2 del viaje del dragón (12 a 19 s). Diseño propio; las fotos y el helecho, en [`CREDITOS.md`](../../CREDITOS.md).

```js
import { japon } from './zonas/japon/index.js';
motor({ zona: japon() });                       // con assets/plano.json
motor({ zona: japon(base, { plano }) });        // con otro plano del mismo formato
```

Si el plano trae `balon`, sale su estela. La poza salpica cuando el dragón la toca, y su paso mueve farolillos, telas y plantas. `diafragma` en el plano cambia la exposición.

`pozaDeAlex()` es la escena de Alex en la poza termal: el mismo pueblo con `assets/plano-poza.json` y `gente`, la lista de personas con su GLB (`animations/convocados/personajes`), sitio y giro.

| Fichero | Qué hace |
|---|---|
| `index.js` | la zona: carga, aire, dragón, pétalos y poza |
| `pueblo.js`, `pueblo.wgsl.js` | lee `japon.pack` y pinta terreno, casas, plantas, farolillos y telas |
| `agua.js` | agua de la poza y salpicadura |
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
