# «El dragón de la grieta os viene a buscar»

La corta: recortes cutres, negro, el ojo de verdad, cascada, nubes y el dragón de verdad arrancando el techo de un puesto de papel. Todo en directo.

- Se prueba en `animations/convocados/corta/ver.html`. Al mover el ratón salen los botones de cada parte; la barra espaciadora para y sigue.
- Los segundos, el orden y los rótulos están en `guion.js`; las escenas de verdad, en `zonas.js`; el dragón que asoma, en `asoma.js`; el sonido, en `sonido.js`.
- Los recortes llevan fotos y no van al repo: `intro.js` y `final.js` se copian a mano a `media/convocados/chorra/` (git lo ignora). Sin ellos la película se monta igual, sin esa parte. Cada uno exporta `DUR` y `crea({ lienzo, ac, salida })`, que da `pinta(segundo)`, `suena(segundo)` y `calla()`.
