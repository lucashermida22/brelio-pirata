# El cambio: del juego malo al dragón de verdad

Prueba del arranque de «Convocados». Dura 8,9 s, sin cortar la cámara: empieza como un juego 3D malísimo, se cuelga, y cuatro ondas que salen del dragón dejan debajo el plano fotorrealista de la catarata.

**Los trozos que saltan están descartados** (23-12-2026): la forma de pasar de un mundo a otro se elige entre las seis ideas de `transformacion/ideas/hoja.jpg`, en los archivos del proyecto. El juego malo se queda.

| Segundo | Qué pasa |
| --- | --- |
| 0 | El juego malo: dragón de plástico, agua de azulejo, árboles de cono |
| 1,85 | Se cuelga («El juego no responde»); desde 2,35 late una luz en el pecho |
| 2,85 | Golpe 1: las escamas |
| 3,65 | Golpe 2: el agua |
| 4,35 | Golpe 3: el rugido se lleva la roca y el bosque |
| 5,10 | Falso final: queda el cielo de dibujo, con un sol con cara que guiña el ojo en 5,68 |
| 5,95 | Golpe 4: se rompe el cielo, salta el marcador y sale el sol de verdad |

- `guion.js`: los tiempos, el reloj (el plano va a cámara lenta entre golpes) y cómo avanza cada onda. El sonido usa estos mismos segundos (`animations/convocados/sonido/arranque.json`, en la rama del sonido): si cambias uno, avisa.
- `mundo.js`: la geometría. El mundo malo sale de los mismos archivos que el bueno (`animations/dragon/assets/`), con muchos menos triángulos.
- `cambio.js`: materiales malos, ondas en el espacio, trozos que vuelan, chispas y mezcla.
- `marcador.js`: vidas, puntos y letreros.

Los fotogramas buenos no se calculan aquí: `fotograma(c, direccion)` pide la imagen del segundo que toca del plano 03 ya grabado. Para los tramos lentos hicieron falta imágenes intermedias (5,70 a 7,34 s a 150 por segundo, con `minterpolate` de ffmpeg). `meshoptimizer` no está en las dependencias del repositorio: el mapa de `index.html` lo busca en `/_m/`, que sirve quien graba. No forma parte de la web publicada.

`capas(s)` saca, para un segundo del plano, el juego malo sin onda, la distancia, la clase de cada punto y la cámara. `tools/vinetas.py` compone con eso las viñetas de las ideas 1 y 2 (busca sus imágenes en la carpeta desde la que se lanza).
