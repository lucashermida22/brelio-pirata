# La arena de la reunión

Anfiteatro en ruinas al atardecer, con ocho marcas de oro de dos en dos. Es una zona de nuestro motor (`motor/webgpu/`) y se ve sola en `ver.html`.

- `sitios.js`: medidas, sol, marcas y dragón. `modelo.js`: el anfiteatro, hecho con fórmulas (64.000 triángulos, 0,15 s). `arena.wgsl.js`: cómo se pinta. `zona.js`: la zona y sus opciones, en la cabecera.
- `amigos/`: la actuación. `dragon.js`: el dragón sentado, para ver el escenario solo.
- Polvo de una caída: `golpes: [{ x, z, t, fuerza }]`. Sol y sombra de una persona: `creaPersona(k, p, { ambiente: AMBIENTE_PERSONA, sol: 1 })`.
- `tools/fotos.py` prepara `assets/` a partir de lo bajado de Poly Haven.

Fotos de Poly Haven, CC0: piedra [medieval_blocks_03](https://polyhaven.com/a/medieval_blocks_03) y [sandstone_blocks_04](https://polyhaven.com/a/sandstone_blocks_04), arena [aerial_sand](https://polyhaven.com/a/aerial_sand), de Rob Tuytel; cielo [belfast_sunset_puresky](https://polyhaven.com/a/belfast_sunset_puresky).
