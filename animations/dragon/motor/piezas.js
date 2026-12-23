// Lo que se pinta además de roca, dragón y agua. Una línea por pieza; el contrato está en index.js.
export const PIEZAS = [
  () => import('./plantas.js'),
  () => import('./agua.js'),
  () => import('./particulas.js'),
];
