# Contribuir

Esto es entre amigos: no hay reglas ni revisiones.

- **Código**: crea una rama, haz tu animación o tu idea y, cuando te guste (con su URL de preview), mézclala tú mismo en `main`. Se despliega sola.
- **Atajos** (palabras que se teclean durante una animación): cada una lleva su línea en [`app/atajos.js`](app/atajos.js). De ahí sale la chuleta de la portada, y si falta alguna, el build se para. Lo compruebas con `npm run atajos`.
- **Canciones, fotos, imágenes y gifs**: súbelas desde la página «Recursos» de la web, sin pasar por git.
- **Ideas**: abre un issue o cuéntalo en el grupo.

Para meter una animación: una carpeta en `animations/` (mira «Añadir una animación» en el [`README.md`](README.md)) y `npm run dev` para verla. Dónde va cada cosa está en [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md), y la parte de servidor, en [`docs/CLOUDFLARE.md`](docs/CLOUDFLARE.md).
