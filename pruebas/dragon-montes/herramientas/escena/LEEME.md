# La escena del dragón

`planos.py` dice, segundo a segundo, dónde están la cámara, el dragón y sus huesos. `guion.py` lo ensaya en la nube con el mismo trazador (Embree) y lo escribe en `guion.bin`, que es lo que lee la app del Mac:

```
python3 guion.py ver roza 1,2.5,4 640x360 6      # imágenes sueltas, 6 muestras por píxel
python3 guion.py graba guion.bin                 # todos los planos seguidos, a 30 por segundo
./dragon-montes escena guion.bin 2560 1440 160 0 654 5 cuadros/a
```

`guion.bin.xz` es el guion ya escrito. Antes de ensayar hay que sacar los ficheros de `dragon.pak` y `montes.pak` con `saca_pak.py`; las rutas son las de la máquina donde se hizo.
