// Los ficheros de las cosas del prado, con la dirección escrita entera: así Vite los copia al construir.
export const ficheros = {
  'cosas.pack': new URL('./assets/cosas.pack', import.meta.url).href,
  'ovillo.webp': new URL('./assets/ovillo.webp', import.meta.url).href,
  'hebras.pack': new URL('./assets/hebras.pack', import.meta.url).href,
  'giganta.webp': new URL('./assets/giganta.webp', import.meta.url).href,
};
