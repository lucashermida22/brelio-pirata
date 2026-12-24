// Plano 3, «Cubos»: dónde pasa dentro del mundo y qué bloques cambian. Lo comparten la página (cubos.js) y tools/plano-cubos.mjs.
// En el plano: agua en y = 0, pradera en y = 1, estanque de 16 × 16 en el origen, el dragón se posa en (0, 1, 10).
export const SITIO = { ox: 17, oy: 96, oz: 1081 }      // el prado entre el tejado largo y el molino
/** Del plano al mundo: un cuarto de vuelta, para que al fondo queden las casas y la montaña. */
export const punto = ([x, y, z]) => [SITIO.ox + z, SITIO.oy + y, SITIO.oz - x], direc = ([x, y, z]) => [z, y, -x]
/** Bloque del plano (esquina baja) → bloque del mundo. */
export const bloque = (x, y, z) => [SITIO.ox + z, SITIO.oy + y, SITIO.oz - 1 - x]
/** El agujero de los 8,4 s: ¿se lleva la columna x, z? No llega al estanque ni a la oveja. */
export const hoyo = (x, z) => { const a = (x + .5 - .8) / 6.6, b = (z + .5 - 13.2) / 4.6, r = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return z >= 9 && a * a + b * b < .82 + .3 * (r - Math.floor(r)) }
export const FONDO = -15      // hasta dónde baja el agujero
export const TIERRA = y => y === 0 ? 'grass_block' : y > -4 ? 'dirt' : 'stone'
