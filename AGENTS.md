# Instrucciones para agentes

## Atajos: obligatorio

Toda palabra que se teclea durante una animación está en `app/atajos.js`. De esa lista salen la chuleta de la portada y las teclas de Noche de Selecciones.

- Si añades, cambias o quitas una palabra, cambia su línea en `app/atajos.js` en el mismo commit. No la escribas en la chuleta (`app/chuleta/`): se monta sola.
- Escúchala siempre con `ctx.onType('palabra', fn)`, nunca con un `keydown` propio. Si es el nombre de un jugador, `ctx.onType(nombre, fn, { jugador: true })`.
- En Noche de Selecciones, la escena va en `animations/selecciones/secretos/index.js` y sus palabras, en el registro con `escena: '<id>'`.
- Si es una sorpresa, ponle `secreta: true`: la chuleta la cuenta sin enseñarla hasta que se gana la revancha contra Mati. No escribas las secretas en PR, documentos ni textos de la web.
- Antes de subir, pasa `npm run atajos`. Lo repite `npm run build`, y si algo no cuadra no se publica nada.
- Al añadir una sorpresa de fondo en `world/gags.js`, añade su frase a `FONDO`, en el registro.

## Dónde va cada cosa

Lerelio es una app completa, no «Noche de Selecciones» con cosas colgando. Antes de crear un fichero, mira [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md).

- Lo que sirve a varias animaciones va en `motor/` (dibujar, sonar, medir) o en `piezas/` (personajes, objetos). En `animations/<id>/`, solo lo propio de esa animación.
- Una animación no importa de otra, y `motor/` no importa de `app/` ni de `animations/`. Lo que hoy no lo cumple está en la tabla «Dónde está hoy y adónde va»: no añadas más casos.
- Escribe entera la ruta de cada recurso (`new URL('./assets/x.pack', import.meta.url).href`). Si la formas a trozos, no llega a la web publicada ni a la descarga.
- No muevas lo ya publicado dentro de otra tarea: va en su propia PR, sin cambios que se vean.

## Lo demás

Cómo está montado, en [`README.md`](README.md); motores, servidor y orden de carpetas, en [`docs/`](docs). Lo que entra en `main` se publica.
