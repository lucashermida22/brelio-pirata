// «El dragón de la grieta os viene a buscar», la corta: de una cutrez de recortes a un dragón de verdad, y vuelta. Aquí están todos los segundos.
// Cada tramo: zona (quien pinta detrás), papel (quien pinta delante, con recortes), dura, de (segundo de la zona en que empieza) y nombre (el del botón).
// La intro y el final de recortes no están en el repo, porque llevan fotos: van a mano en media/convocados/chorra/. Sin la intro se empieza en el silencio; sin el final se ve solo el dragón.
export const INTRO = 27.2;
export const GUION = [
  { id: 'intro', nombre: 'La intro cutre', papel: 'intro', dura: INTRO },
  { id: 'negro', dura: 1.6 },
  { id: 'ojo', nombre: 'El ojo', zona: 'ojo', dura: 8.3, de: 0 },
  { id: 'cascada', nombre: 'Cascada', zona: 'cascada', dura: 12, de: 0 },
  { id: 'nubes', nombre: 'Nubes', zona: 'nubes', dura: 7.5, de: 1 },
  { id: 'kebab', nombre: 'El kebab', zona: 'asoma', papel: 'final', dura: 13, de: 0 },
];
/** Los rótulos sobre el ojo: [segundo de su tramo en que sale, en que se va, texto]. */
export const ROTULOS = [[3.5, 5.3, 'El dragón de la grieta'], [5.6, 7.75, 'os viene a buscar']];
/** El final: cuándo se arranca el techo, asoma la cabeza, ruge y se calla. */
export const FINAL = { techo: 2.5, asoma: 3, dentro: 5, ruge: 6, calla: 8.5 };

/** Los tramos con su segundo de película. hay(papel) dice si están los recortes; dura(papel), cuánto duran de verdad. */
export function monta(hay = () => true, dura = () => 0) {
  let t = 0; const L = [];
  for (const g of GUION) { if (g.papel && !g.zona && !hay(g.papel)) continue; const d = (g.papel && dura(g.papel)) || g.dura; L.push({ ...g, a: t, dura: d }); t += d; }
  return { tramos: L, dur: t, cual: (x) => Math.max(0, L.findLastIndex((g) => x >= g.a)) };
}
