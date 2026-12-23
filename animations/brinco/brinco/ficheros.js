// Los ficheros de Brinco, con la dirección escrita entera: así Vite los copia al construir.
export const ficheros = {
  'brinco.pack': new URL('./assets/brinco.pack', import.meta.url).href,
  'lana.webp': new URL('./assets/lana.webp', import.meta.url).href,
  'telas.webp': new URL('./assets/telas.webp', import.meta.url).href,
  'manta.png': new URL('./assets/manta.png', import.meta.url).href,
};
