# Motor ya hecho: three.js con WebGPU

El dragón rompe la cascada (12 s, en bucle). Prueba para comparar motores; no está enlazada desde la web.

`npm ci && npm run dev` y abrir `/animations/dragon/three/hecho.html`.

- `?t=7` se queda en ese segundo. `?escala=.5` baja la resolución interna (de fábrica, .6). `?abetos=3000`, `?reflejo=.2` y `?pasos=12` aligeran. `?tope=120` sube el tope de fotogramas (de fábrica, unos 60 por segundo).
- `hecho.js` es el módulo (`crea({ canvas, plano, dragon })`); `hecho/` lleva datos, materiales y agua.
- `empaca-valle.mjs` encoge el valle; `encoge-glb.py` reduce texturas si hiciera falta (el dragón va a 4K, sin encoger).

## Procedencia

- three.js 0.185.1, MIT.
- Suelo, rocas, abetos y cielo: Poly Haven, CC0 (marble_cliff_01, aerial_rocks_02, aerial_grass_rock, mossy_rock, namaqualand_cliff_02, mountainside, rock_face_01, boulder_01, rock_moss_set_01, fir_tree_01, fir_sapling_medium, evening_road_01_puresky).
- Valle, dragón y música: hechos para este proyecto. Efectos de sonido: ElevenLabs.
