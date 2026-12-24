# El ojo, en directo

La escena de después del final: algo brilla en lo oscuro, el ojo se abre, la pupila se cierra, «Continuará» y un parpadeo a negro. Dura 9 segundos y se dibuja al momento con el motor propio; no hay vídeo ni fotogramas guardados.

- Verlo: `ver.html` (con los tres segundos de negro delante). `?datos` enseña lo que tarda cada fotograma, `?t=3.2` lo deja quieto ahí.
- Usarlo: `import { ojo } from './zona.js'`; es una zona normal, `{ zona: ojo(), alto: 'tele' }`, del segundo 0 al 9. La palabra la pinta la propia escena.
- Cuándo pasa cada cosa: `MARCAS`, en `guion.js`. El sonido (`sonido.js`) lee los mismos segundos y no usa nada grabado.
- Compararlo con el de Blender (`../escena.py`): `ojo({ claro: true })` repite su cámara, su luz y sus segundos.
- Los mapas de `assets/` salen de los mismos datos que el de Blender: `python3 hornea.py CARPETA`, con `piel.npz`, `iris.npz` (de `../piel.py`) y la foto 360 `hdri/sterkspruit_falls.hdr` (Poly Haven, CC0).

Cambiar la forma de los párpados pide tocarla en dos sitios: `parpados` en `../piel.py` y `bordes` en `ojo.wgsl.js`.
