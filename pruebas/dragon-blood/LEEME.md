# El dragón nativo, en Blood

La misma escena dos veces, para comparar: `nativo/` es una app de Mac escrita solo en [Blood](https://github.com/anomalyco/blood) (0.0.19) que habla directamente con Metal, y `web/` es WebGPU en el navegador. Mismo modelo, fotos, cámara y shader. El shader se escribe una vez, en `web/dragon.wgsl`, y se traduce a Metal.

No es el motor de la película: es una versión mínima con el dragón, su piel, el sol con sombra y una foto real de 360 grados como luz y fondo.

- `dragon.pak` (188 MB) no está en el repo: va en esta carpeta.
- Compilar: `sh nativo/hazlo.sh`. Ver: `./dragon-nativo` (Esc para salir) o `./dragon-nativo ventana 20`, desde esta carpeta.
- Ver la web: `node medir.mjs sirve` y abrir http://localhost:5405 (con `?n=20`, veinte dragones).
- Medir las dos por turnos: `node medir.mjs 3`.
- Al cambiar el shader: `naga web/dragon.wgsl /tmp/d.metal --metal-version 3.0` y `python3 -I herramientas/msl.py` (rutas dentro del script).
- El pak sale de `herramientas/poses.mjs` y `herramientas/pack.py`. Fondo: "Drakensberg Solitary Mountain", Poly Haven, CC0.
