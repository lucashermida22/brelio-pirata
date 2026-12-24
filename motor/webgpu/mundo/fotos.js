// Suelos y rocas, en el orden que usa materia(): color y relieve.
const dir = (o) => Object.keys(o).sort().map((x) => o[x]);
export const FOTOS = {
  c: dir(import.meta.glob('./assets/*-c.webp', { eager: true, query: '?url', import: 'default' })),
  n: dir(import.meta.glob('./assets/*-n.webp', { eager: true, query: '?url', import: 'default' })),
};
