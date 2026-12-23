# El ojo del dragón (Convocados, 5 a 9 s)

Es un plano para vídeo: se calcula trazando rayos, no corre en la web.

    ANCHO=3840 GPU=METAL ./graba.sh ~/ojo-trabajo

- `piel.py` hace los mapas de la piel y del iris por fórmula, sin fotos ni modelos.
- `escena.py` monta piel, córnea, lágrima, iris y luces en Cycles y calcula los fotogramas.
- `une.py` rellena los que falten, pone la chispa y su resplandor y saca el vídeo de 4 s a 30 por segundo.

Tiempo medido en 4 núcleos sin tarjeta gráfica: 78 s por fotograma a 1920×1080. A 3840×2160 y en el Mac no está medido.

Luz: `sterkspruit_falls`, de Poly Haven (CC0).

## Qué se copia y de dónde

| Qué | Idea | Dónde se ve en motores |
| --- | --- | --- |
| Córnea | Una capa que desvía la luz y refleja lo de fuera, con el iris hundido detrás | Unreal, ojos de Digital Humans; Unity HDRP, Eye (IOR 1,4) |
| Lágrima | La córnea sube en curva hasta el párpado y ahí se junta el brillo | Jimenez, *Next Generation Character Rendering* |
| Iris | Fibras con relieve desde la rendija, granulado y anillo oscuro | Los mismos |
| Piel | Luz por dentro (roja la que más entra) y rugosidad distinta por escama | Unreal, Filament |
| Escamas | Celdas de tamaños mezclados, estiradas a lo largo del párpado, con pliegues, grietas y mugre | Milinkovitch, *Science* 2013: las de la cabeza del cocodrilo son grietas |

De esas fuentes, la página de Unity se ha leído; las demás se citan por lo que se conoce de ellas, sin abrirlas para este plano. No se ha copiado código.
