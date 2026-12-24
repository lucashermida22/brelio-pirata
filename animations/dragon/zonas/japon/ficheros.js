// Los ficheros de assets/ de esta zona.
// Un nombre por línea y escrito entero: es la única forma de que Vite los copie al construir la web.
// Si añades un fichero a assets/, añádelo aquí.
export const FICHEROS = {
  'japon.pack': new URL('./assets/japon.pack', import.meta.url).href,
  'japon-c.webp': new URL('./assets/japon-c.webp', import.meta.url).href,
  'japon-n.webp': new URL('./assets/japon-n.webp', import.meta.url).href,
  'hojas-c.webp': new URL('./assets/hojas-c.webp', import.meta.url).href,
  'hojas-n.webp': new URL('./assets/hojas-n.webp', import.meta.url).href,
  'plano.json': new URL('./assets/plano.json', import.meta.url).href,
  'plano-poza.json': new URL('./assets/plano-poza.json', import.meta.url).href,
  'arena.glb': new URL('./assets/arena.glb', import.meta.url).href,
  '../../../assets/dragon.glb': new URL('../../assets/dragon.glb', import.meta.url).href,
  '../../../../convocados/personajes/glb/alex-poza.glb': new URL('../../../convocados/personajes/glb/alex-poza.glb', import.meta.url).href,
};
