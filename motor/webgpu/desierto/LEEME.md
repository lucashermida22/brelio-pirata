# Desierto

Dunas reales, sin mallas: cada punto de la imagen lanza un rayo contra el relieve medido. No hay niveles de detalle que cambien al volar. Se prueba en `/pruebas/desierto/` (foto fija) y en `/pruebas/volar/?zona=desierto`.

Cómo se usa: cabeceras de `zona.js` (zona completa) e `index.js` (solo la arena).

| Fichero | Qué hace |
| --- | --- |
| `campo.wgsl.js` | La forma: altura, pendiente, marcha del rayo y lo que se calcula una vez (sombra, cielo visible, rebote entre dunas) |
| `arena.wgsl.js` | La arena: ondas de 17 cm, 74 cm y 4,3 m, avalanchas, barreales, grano, destellos, arena a ras de suelo, espejismo |
| `vuela.js` | Penachos que el viento arranca de las crestas |
| `matas.js` | Matas de las hoyas y su sombra |
| `estela.js` | Arena que levanta lo que pasa rasante, y la que salta al abrir un surco |
| `surcos.js` | Palabras escritas en la arena, con relieve de verdad, que se abren a su hora; también pisadas y hoyos (`hoyos`). Se ve en `/pruebas/desierto/arenita.html` |
| `punado.js` | Un puñado de arena en una garra: los granos van con la mano hasta que se cuelan entre los dedos y caen |
| `grano.js` | Un grano de cuarzo ámbar visto de cerca, con el fondo desenfocado y la tarde que se hace noche. Vale para cualquier escena |
| `aire.wgsl.js` | Cielo y calima con las mismas cuentas |
| `zona.js` | Todo junto, con las mesas de `lejos/` al suroeste |

## De dónde sale cada cosa

| Qué | Fuente | Licencia |
| --- | --- | --- |
| Relieve de las dunas, 1 m | USGS 3DEP, proyecto CO_SanLuisJuanMiguel_2020_D20 (Great Sand Dunes, Colorado) | Dominio público |
| Mesas y color del suelo de lejos | Ver `../lejos/LEEME.md` | Dominio público y Copernicus |

Ninguna foto ni textura de arena: todo lo menor de dos metros es fórmula.

## Por qué se hace así

- **La cresta es un corte.** Cada punto guarda dos alturas, barlovento y cara de avalancha; la duna es la menor. Sale afilada a un metro y a diez kilómetros. Ninguna cara pasa de 33°, el ángulo de reposo.
- **Rayos contra el relieve**, con mapa de máximos: Tevs, Ihrke y Seidel, [Maximum Mipmaps for Fast, Accurate, and Scalable Dynamic Height Field Rendering](https://pure.mpg.de/pubman/item/item_1325622_5/component/file_3590464/i3d08.pdf) (I3D 2008). Una pasada previa a un octavo de resolución adelanta el trabajo.
- **Ondas**: una fase única que sigue al viento y a la ladera, desordenada con ruido de fase (Tricard y otros, *Procedural Phasor Noise*, SIGGRAPH 2019). Longitud y altura, de [medidas de campo](https://eprints.soton.ac.uk/506673/1/Nield_etal_ripples_revision_JGR.pdf) (Nield y otros).
- **Lo que ya no se ve pasa a aspereza**, no desaparece: Dupuy y otros, [LEADR Mapping](https://perso.liris.cnrs.fr/victor.ostromoukhov/publications/pdf/SAsia2013-LEADR.pdf) (2013).
- **La arena se ilumina por dentro**: modelo de Hapke, con la vuelta de luz [medida en arena de desierto](https://mdpi.com/2072-4292/14/19/5020).
- **Destellos de cuarzo** contando granos por punto: Deliot y Belcour, [Real-Time Rendering of Glinty Appearances](https://arxiv.org/pdf/2306.05051) (2023).
- **Sombras cálidas**: tres rebotes de luz entre dunas y el cielo que ve cada punto, calculados una vez. La penumbra sale del tamaño del sol y de la distancia a la cresta.
- **Forma y vida de las dunas**: Paris y otros, [Desertscape Simulation](https://diglib.eg.org:443/handle/10.1111/cgf13815) (2019).

## Rehacer las dunas

`tools/dunas.py` (dice qué cuatro hojas de lidar hay que bajar). Tarda un minuto y medio.

## Arena que levanta algo que pasa

`estela.js`: bocanadas de arena detrás de lo que vuela rasante, con cualquier recorrido (`ruta(t)`). Se ve en `/pruebas/desierto/plano.html`, el plano del desierto de «Convocados». El vuelo está en `pruebas/desierto/vuelo-zona.js` (`creaVuelo()`): 10,5 s sin cortes, más dos por cada lado para las transiciones.

`centro: [x, z]` en la zona hace exactas las sombras de las dunas a menos de 700 m de ese sitio: ahí se recorre el rayo hasta el sol en vez de fiarse del mapa, que dejaba el borde en sierra.
