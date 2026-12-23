// Los ficheros de assets/ de los árboles.
// Un nombre por línea y escrito entero: es la única forma de que Vite los copie al construir la web.
// Si añades un fichero a assets/, añádelo aquí.
export const FICHEROS = {
  'abeto-1.bin': new URL('./assets/abeto-1.bin', import.meta.url).href,
  'abeto-2.bin': new URL('./assets/abeto-2.bin', import.meta.url).href,
  'abeto-color.webp': new URL('./assets/abeto-color.webp', import.meta.url).href,
  'abeto-joven-1.bin': new URL('./assets/abeto-joven-1.bin', import.meta.url).href,
  'abeto-joven-2.bin': new URL('./assets/abeto-joven-2.bin', import.meta.url).href,
  'abeto-joven-3.bin': new URL('./assets/abeto-joven-3.bin', import.meta.url).href,
  'abeto-joven-color.webp': new URL('./assets/abeto-joven-color.webp', import.meta.url).href,
  'abeto-joven-relieve.webp': new URL('./assets/abeto-joven-relieve.webp', import.meta.url).href,
  'abeto-joven.json': new URL('./assets/abeto-joven.json', import.meta.url).href,
  'abeto-relieve.webp': new URL('./assets/abeto-relieve.webp', import.meta.url).href,
  'abeto.json': new URL('./assets/abeto.json', import.meta.url).href,
};
