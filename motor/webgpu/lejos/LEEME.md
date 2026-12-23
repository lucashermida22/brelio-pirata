# Fondos lejanos

Relieve medido y color de satélite de un sitio real, hasta unos 95 km de la cámara, como una pieza más del motor. Se prueba en `/pruebas/lejos/`.

Cómo se usa: cabecera de `index.js`. El aire, las nubes en movimiento y su sombra: cabecera de `aire.wgsl.js`.

## De dónde sale cada cosa

| Qué | Fuente | Licencia |
| --- | --- | --- |
| Relieve de Estados Unidos, 1 m y 10 m | USGS 3DEP | Dominio público |
| Color del suelo, 10 m | Copernicus Sentinel-2 L2A, varios días de junio (contains modified Copernicus Sentinel data 2023-2025) | Uso libre con cita |
| Nieve, bosque y granito de Yosemite | los mismos USGS y Sentinel-2 (2023-2025) | igual |
| Grano de la roca | Poly Haven: `marble_cliff_01`, `cliff_side`, `aerial_rocks_01`, `marble_cliff_05` | CC0 |
| Árboles y matas de lejos | Poly Haven: `fir_tree_01`, `fir_sapling_medium`, `wild_rooibos_bush`, `searsia_burchellii` | CC0 |
| Cielos | Poly Haven: `kloofendal_48d_partly_cloudy_puresky`, `rustig_koppie_puresky`, `syferfontein_18d_clear_puresky` | CC0 |

## Por qué se hace así

- **Detalle según el error, no según la distancia.** Cada trozo sabe cuántos metros se equivoca; se parte solo si ese error se ve (Ulrich, *Rendering Massive Terrains using Chunked Level of Detail Control*, SIGGRAPH 2002).
- **Se filtra la luz, no los datos.** Sol, sombra y coseno se calculan una vez a tamaño completo y luego se reducen como una foto. Un monte a 30 km recibe la media exacta de su luz: ni brilla ni se vuelve papilla. La misma idea que Bruneton y Neyret, *A Survey of Nonlinear Prefiltering Methods* (IEEE TVCG 2012), y Olano y Baker, *LEAN Mapping* (I3D 2010).
- **Cada punto sabe cuánto cielo ve** (Max, *Horizon Mapping*, 1988; Timonen y Westerholm, *Scalable Height Field Self-Shadowing*, Eurographics 2010), y lo que no ve de cielo lo recibe del suelo alumbrado.
- **Lo que el relieve de 10 m trae derretido se afila** (`tools/esculpe.py`): filtro de choque de Osher y Rudin (1990) en los cortados, bloques de Voronoi para las juntas y capas duras en los taludes.
- **La vegetación está de pie.** Hasta donde un árbol o una mata ocupa un punto son láminas sueltas, colocadas donde el satélite ve verde, con la foto y la normal de una planta escaneada (`tools/planta.py`). La gráfica elige en cada fotograma las que se ven; más lejos, su media. Pintadas en el suelo se delatan al mirar de lado.
- **La foto de satélite se deja sin luz.** Se divide por el sol, la sombra y el cielo del momento en que se tomó. Si no, llevaría dos soles.
- **El aire suma lo que quita.** Coeficientes de Hillaire, *A Scalable and Production Ready Sky and Atmosphere Rendering Technique* (EGSR 2020). Con camino infinito tiene que salir el color del horizonte, así que la luz del aire es la de ese mismo cielo y el último monte se funde con él.
- **Movimiento.** El relieve está a su distancia real, así que la paralaje sale sola. Las nubes se llevan a un techo plano que se mueve: encima corren y en el horizonte casi no.

## Rehacer un sitio

El grano de la roca, `tools/detalle.py`. `tools/baja.py` (por nivel, `alto` y `color`), `tools/cuece.py` (por nivel) y `tools/arbol.py`. Los cielos, `tools/cielo.py`. Las plantas, `tools/planta.py`. `agujas`, en `tools/baja.py`, corrige torres tan finas que el relieve de 10 m se las come.

El fondo de la cascada del dragón (`animations/dragon/assets/sierra.webp`) es una foto de este Yosemite desde el valle, con el Half Dome en el hueco, hecha con el sol y el cielo de la cascada: `pruebas/lejos/sierra.html` y `tools/sierra.py`. No gasta nada por fotograma.

## Comparar con una foto real

La vista «foto» de cada sitio pone la cámara donde se hizo una foto real. La de Yosemite es «Bridalveil Fall», del USGS, dominio público (https://www.usgs.gov/media/images/bridalveil-fall); su luz sale con `?lugar=yosemite&vista=foto&cielo=tarde&sol=168&altura=40&turbio=5&luzfoto=1.05`. La de Monument Valley es «Monument Valley 2.jpg» de Wikimedia, de Huebi, CC BY 2.0 DE. Las fotos no van en el repositorio.

## Medir

`/pruebas/lejos/?mide` pasa por todas las vistas con y sin cada cosa y escribe una tabla. También la deja en `window.medidas`.
