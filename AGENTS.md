# Instrucciones para agentes

## Atajos: obligatorio

Toda palabra que se teclea durante una animación está en `app/atajos.js`. De esa lista salen la chuleta de la portada y las teclas de Noche de Selecciones.

- Si añades, cambias o quitas una palabra, cambia su línea en `app/atajos.js` en el mismo commit. No la escribas en la chuleta (`app/chuleta/`): se monta sola.
- Escúchala siempre con `ctx.onType('palabra', fn)`, nunca con un `keydown` propio. Si es el nombre de un jugador, `ctx.onType(nombre, fn, { jugador: true })`.
- En Noche de Selecciones, la escena va en `animations/selecciones/secretos/index.js` y sus palabras, en el registro con `escena: '<id>'`.
- Si es una sorpresa, ponle `secreta: true` y `asalto: 2` o `3`: la chuleta solo la cuenta hasta que se gana en el pulso contra Mati. No escribas las secretas en PR, documentos ni textos de la web.
- Antes de subir, pasa `npm run atajos`. Lo repite `npm run build`, y si algo no cuadra no se publica nada.
- Una sorpresa de fondo nueva en `world/gags.js` va también en `FONDO`, en el registro.

## Lo demás

Cómo está montado, en [`README.md`](README.md); animaciones y despliegue, en [`docs/`](docs). Lo que entra en `main` se publica.
