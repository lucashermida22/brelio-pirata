# Dragón sobre los Pirineos

App nativa de Mac escrita solo en Blood. La luz se calcula rayo a rayo con el trazado de rayos de Metal: sol, cielo, sombras suaves, luz rebotada, bruma, desenfoque de lente y de movimiento.

## Usarla

Hace falta Blood 0.0.19, una gráfica con trazado de rayos y dos ficheros que no están en el repo por su tamaño: `dragon.pak` (188 MB, el mismo de `dragon-blood`) y `montes.pak` (284 MB). Van en esta carpeta, no dentro de `nativo/`.

```
sh nativo/hazlo.sh
./dragon-montes foto 1920 1080 64 prueba.bmp    # una imagen con 64 muestras por píxel
./dragon-montes vuelo 2560 1440 46 240 v.bmp    # mide 240 imágenes del vuelo, trazadas al 46 % por lado, y guarda la última
./dragon-montes                                 # ventana con el vuelo en directo. Esc para salir
```

En la ventana, espacio para el vuelo y afina esa imagen al máximo; 1, 2 y 3 cambian con cuántos píxeles se traza. El vuelo usa el limpiador de MetalFX, que pide macOS 26 y un chip M3 o posterior. Tras el nombre del fichero, `vuelo` admite dos números de prueba: el signo del desvío del rayo (0 a 3) y los rayos por píxel del dragón.

## Cómo está hecho

- `nativo/montes.metal`: el trazador. El mismo fichero compila como C++ en `herramientas/nube/` (con Embree), y así se puede ver la imagen sin un Mac.
- `herramientas/relieve.py`: relieve real de 5 m (Instituto Geográfico Nacional) con canales, estratos y nieve añadidos por debajo de ese tamaño.
- `herramientas/orto.py`: el dibujo fino de la roca, sacado de la foto aérea PNOA del mismo sitio.
- `herramientas/malla.py`: una sola malla en abanico alrededor del dragón, con triángulos más grandes cuanto más lejos. No hay niveles de detalle ni costuras.
- `herramientas/texturas.py` y `pack.py`: preparan las fotos y lo juntan todo en `montes.pak`.
- `herramientas/volar.py`: el mismo recorrido del vuelo, para verlo en la nube.

Los scripts guardan las rutas con las que se usaron; hay que cambiarlas para repetirlo en otro sitio.

Relieve y foto aérea: © Instituto Geográfico Nacional, CC BY 4.0. Cielo, roca y nieve: Poly Haven, CC0.
