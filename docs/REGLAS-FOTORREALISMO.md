# Reglas para que todo parezca la misma foto

Lo que delata a una imagen no es que falte calidad, sino que sea desigual: un dragón nítido delante de una pared borrosa. Estas reglas valen para todas las zonas y todas las piezas.

## 1. Una sola luz

- El sol es `ESOL` y `M.sol`; el cielo, `cielo()`; lo que rebota, la luz indirecta de la zona. Ninguna pieza lleva luces, rellenos ni brillos propios fuera de lo que de verdad alumbra (un farolillo, el fuego).
- Sombra: `solMontana` y `solDragon`. Aire: `conBruma`. Nadie se inventa otra niebla.
- **Exposición fija por zona**, con cambios de menos de un tercio de diafragma. Si algo sale negro o quemado, está mal su color o su luz: no se tapa con la exposición. El revelado, el grano, el desenfoque y la nitidez solo los pone el núcleo.

## 2. Color de los materiales (albedo lineal, sin luz ni sombra dentro)

| Material | Albedo medio | Aspereza |
|---|---|---|
| Roca seca | 0,18 a 0,30 | 0,75 a 0,95 |
| Roca mojada | la mitad que seca, y más saturada | 0,15 a 0,40 |
| Arena seca | 0,30 a 0,45 | 0,85 a 0,95 |
| Tierra, madera | 0,08 a 0,20 | 0,7 a 0,9 |
| Hojas, musgo, hierba | 0,05 a 0,12, y luz que las atraviesa | 0,45 a 0,7 |
| Nieve, espuma | 0,75 a 0,90 | 0,6 a 0,9 |
| Nada natural | por debajo de 0,03 | |

Brillo de frente (F0) 0,04 para todo lo que no sea metal; el agua, 0,02. Difuso = albedo · luz (`ESOL` ya va dividido por pi). Los valores son márgenes de trabajo, no medidas nuestras.

## 3. El mismo detalle por punto de imagen

- La textura da entre 1 y 2 téxeles por punto a la distancia a la que se ve. Cerca hace falta otra capa más fina; lejos, los niveles pequeños (mipmaps), nunca un filtro propio que emborrone.
- Los triángulos, entre 4 y 30 puntos de imagen cada uno en lo que hace silueta. Las formas de más de un palmo en pantalla son geometría, no dibujo.
- Al alejarse, el relieve que ya no se distingue se convierte en aspereza y en oscuridad de las grietas; no desaparece ni chispea.
- Nada repetido a la vista: una foto que se repite más de tres veces en pantalla se rompe con giro, escala y mezcla.
- Un cambio de calidad (de árbol entero a foto de árbol) se funde, y las dos versiones tienen el mismo color medio.

## 4. Lo que une las cosas

- Todo lo que toca algo tiene sombra de contacto (la pone el núcleo con la profundidad; cada superficie dice en `Sale` qué parte de su luz viene del sol).
- El suelo y las paredes tienen bordes sucios: tierra, piedras y plantas en cada encuentro entre dos materiales.
- La distancia se nota en tres cosas a la vez: aire delante, menos contraste y menos movimiento en pantalla.

## 5. Se mide

`python3 motor/webgpu/tools/mide_foto.py captura.jpg` compara con fotos de barrancos reales y pinta un mapa: azul sin detalle, verde como una foto, rojo ruido. Las capturas, con `m.retrato(t, { muestras })`, para que hable el contenido y no el recorte de tiempo. Una zona no se da por buena si la roca, las plantas o el suelo salen azules.

## De dónde sale

- Lagarde y de Rousiers, [Moving Frostbite to Physically Based Rendering](https://ea.com/frostbite/news/moving-frostbite-to-pb), SIGGRAPH 2014: una luz y unas unidades para todo.
- McAuley, [Calibrating Lighting and Materials in Far Cry 3](https://www.slideshare.net/slideshow/calibrating-lighting-and-materials-in-far-cry-3/14222623): medir el color de los materiales y filtrar el brillo a lo lejos.
- Dupuy y otros, [Linear Efficient Antialiased Displacement and Reflectance Mapping](https://perso.liris.cnrs.fr/victor.ostromoukhov/publications/pdf/SAsia2013-LEADR.pdf), SIGGRAPH Asia 2013: el relieve lejano pasa a aspereza.
