# La arena de la reunión

Anfiteatro en ruinas al atardecer, con ocho marcas de oro de dos en dos. Es una zona de nuestro motor (`motor/webgpu/`) y se ve sola en `ver.html`.

- `sitios.js`: medidas, sol, marcas y dragón. `modelo.js`: el anfiteatro, hecho con fórmulas (64.000 triángulos, 0,15 s). `arena.wgsl.js`: cómo se pinta. `zona.js`: la zona y sus opciones, en la cabecera.
- `amigos/`: la actuación. `dragon.js`: el dragón sentado, para ver el escenario solo.
- Polvo de una caída: `golpes: [{ x, z, t, fuerza }]`. Sol y sombra de una persona: `creaPersona(k, p, { ambiente: AMBIENTE_PERSONA, sol: 1 })`.
- `tools/fotos.py` prepara `assets/` a partir de lo bajado de Poly Haven.

Fotos de Poly Haven, CC0: piedra [medieval_blocks_03](https://polyhaven.com/a/medieval_blocks_03) y [sandstone_blocks_04](https://polyhaven.com/a/sandstone_blocks_04), arena [aerial_sand](https://polyhaven.com/a/aerial_sand), de Rob Tuytel; cielo [belfast_sunset_puresky](https://polyhaven.com/a/belfast_sunset_puresky).

## Como una partida

`zonaArena({ estilo: 'partida', ... })` pinta a mano un recinto redondo por equipos: ocho cuñas con su dibujo, líneas de luz, muro, público, portal y el puesto de kebab en el centro. Página de prueba, `partida.html`.

- **Planta:** los sitios, en `sitios.js` (`PUESTOS`, `KEBAB`, `PLANTA`, `altura(x, z)`); la geometría y los dibujos del suelo, en `planta.js`. `CIRCULOS` es solo de la arena realista. `cunas(t)` dice cuánto brilla cada cuña.
- **Jordi y su puesto:** llevan su foto y el texto del cartel, así que se leen de `media/convocados/jordi/` (`jordi.glb` y `puesto.glb`), que git ignora. Los dos van en `KEBAB.pos`. `puesto.js` pinta el puesto; si falta el archivo, queda uno dibujado con fórmulas. `desdeKebab()` lleva a la arena una cámara medida junto al puesto realista, para que el corte case. La carne gira como en la escena realista: en el segundo 0 de la zona (el tajo) lleva 12,67 radianes y suma 0,65 por segundo; Jordi entra en el segundo 0,80 de su clip `escena`.
- **Personas y dragón:** su ambiente lleva detrás `PARTIDA` (`partida.wgsl.js`), que trae `remata()`. Con los amigos: `reparto({ remata: PARTIDA })`. La foto de la cara (material `careta`) sale tal cual.
- **Color:** en `partida.wgsl.js` se escribe el color que se ve en pantalla; `pantalla()` deshace el revelado. Por eso esa zona va con la exposición y la cámara neutras.
- **Interfaz:** `interfaz/interfaz.js` da retratos, barras, mapa, aviso y frases sueltos, para que los mueva quien monta la escena. Todo es dibujo propio.
