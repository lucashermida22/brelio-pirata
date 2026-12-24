// Recetas de aire. Cada zona pone en `ambiente` el nombre de una de estas, o un objeto con lo que cambie: { de: 'mar-de-nubes', techo: 40 }.
// Metros, segundos, metros por segundo. Lo que no se dice sale de BASE, que es el aire de la cascada: sin tocar nada.
export const BASE = {
  // luz: null = la que traiga la zona
  sol: null, esol: null, exposicion: 1, lejos: null,
  indirecta: [1, 1, 1],         // factor sobre toda la luz indirecta cocida
  // niebla pegada al suelo: llena hasta `techo` y se deshace en `deshace` metros hacia arriba
  niebla: 0, techo: 0, deshace: 20, jirones: 0.5, tamJirones: 90,
  aire: 0,                      // aire lejano: cuánto se pierde por metro
  cascada: 1,                   // penachos y velos de la cascada
  viento: [2, 0, 1.3],
  // nubes con volumen. mar: 1 = un mar visto desde arriba, 0 = cúmulos sueltos entre `base` y `cima`
  nubes: 0, mar: 1, base: -140, cima: 0, relieve: 60, tamNubes: 1300, cubre: 0.5, colorNubes: [1, 1, 1], sombraNubes: 0,
  // tiempo
  lluvia: 0, nieve: 0, rayos: 0, mojado: 0, nevado: 0, polvo: [1, 1, 1],
  // cubierto: 1 = techo gris, sin sol ni azul.  cielo: 0 = el de la zona (su panorámica), 1 = calculado
  cielo: 0, cubierto: 0, cenit: [1, 1, 1], horizonte: [1, 1, 1], turbio: 1, velo: 0.3, noche: 0, luna: [0.3, 0.5, -0.8], intensidad: 1,
};

export const RECETAS = {
  cascada: {},
  // sol a 4 grados sobre un mar de nubes con el techo en y = 0
  'mar-de-nubes': {
    sol: [-0.55, 0.0698, -0.832], esol: [9.2, 4.9, 2.1], exposicion: 0.62, aire: 0.00011, cascada: 0, viento: [5, 0, 2],
    niebla: 0.00006, techo: 10, deshace: 90, jirones: 0.7, tamJirones: 210, nubes: 0.2, cielo: 1, turbio: 1, velo: 0.4, cenit: [0.7, 1, 1.75], horizonte: [1.2, 1, 1], indirecta: [0.75, 0.7, 0.85],
  },
  // el mismo mar con otra hora
  'mar-al-amanecer': { de: 'mar-de-nubes', sol: [-0.72, 0.085, -0.689], esol: [11.5, 5.9, 2.7], exposicion: 0.6, relieve: 74, tamNubes: 1450, cenit: [0.72, 0.95, 1.55], horizonte: [1.35, 1, 0.95], indirecta: [0.8, 0.7, 0.85] },
  'mar-de-dia': { de: 'mar-de-nubes', sol: [-0.45, 0.6, -0.66], esol: [10.5, 9.7, 8.6], exposicion: 0.42, cenit: [0.8, 1, 1.25], horizonte: [1, 1, 1.05], turbio: 0.6, velo: 0.25, indirecta: [1.1, 1.2, 1.4] },
  'mar-de-noche': { de: 'mar-de-nubes', sol: [-0.5, 0.42, -0.757], luna: [-0.5, 0.42, -0.757], esol: [0.42, 0.52, 0.7], exposicion: 2.6, noche: 1, cenit: [0.5, 0.62, 1], horizonte: [0.55, 0.65, 1], intensidad: 0.018, turbio: 0.6, velo: 0.15, indirecta: [0.035, 0.05, 0.085] },
  // tormenta vista desde encima: torres oscuras que los rayos encienden por dentro, y una franja clara al fondo
  'mar-de-tormenta': {
    de: 'mar-de-nubes', sol: [-0.5, 0.2, -0.843], esol: [3.6, 2.8, 2.2], exposicion: 1.15, aire: 0.00022, viento: [17, 0, 7], relieve: 92, tamNubes: 1500, nubes: 0.16, colorNubes: [0.6, 0.66, 0.76],
    lluvia: 0.75, rayos: 1, mojado: 1, cubierto: 1, cenit: [0.2, 0.25, 0.35], horizonte: [1.15, 1.02, 0.88], intensidad: 0.26, velo: 1, indirecta: [0.4, 0.45, 0.55],
  },
  'hora-azul': {
    sol: [-0.55, 0.25, -0.8], esol: [0.1, 0.13, 0.26], exposicion: 2.4, aire: 0.0002, cascada: 0, viento: [1.2, 0, 0.6],
    niebla: 0.012, techo: 1.5, deshace: 5, jirones: 0.95, tamJirones: 34, cielo: 1, cenit: [0.45, 0.6, 1.2], horizonte: [0.75, 0.6, 0.85], intensidad: 0.11, turbio: 0.8, velo: 0.25, noche: 0.25, indirecta: [0.09, 0.13, 0.24],
  },
  'noche-de-luna': {
    sol: [0.38, 0.52, -0.76], luna: [0.38, 0.52, -0.76], esol: [0.42, 0.52, 0.7], exposicion: 2.6, aire: 0.00012, cascada: 0, viento: [0.8, 0, 0.4],
    niebla: 0.009, techo: 0.6, deshace: 2.6, jirones: 0.9, tamJirones: 26, cielo: 1, cenit: [0.5, 0.62, 1], horizonte: [0.55, 0.65, 1], intensidad: 0.018, turbio: 0.6, velo: 0.2, noche: 1, indirecta: [0.035, 0.05, 0.085],
  },
  tormenta: {
    sol: [-0.4, 0.62, -0.67], esol: [1.6, 1.75, 1.95], exposicion: 1.25, aire: 0.0008, cascada: 0, viento: [15, -1, 7],
    niebla: 0.0011, techo: 30, deshace: 120, jirones: 0.8, tamJirones: 160, nubes: 0.05, mar: 0, base: 260, cima: 900, cubre: 0.66, tamNubes: 2100, colorNubes: [0.72, 0.78, 0.86], sombraNubes: 0.8,
    lluvia: 1, rayos: 1, mojado: 1, cielo: 1, cubierto: 1, cenit: [0.5, 0.58, 0.7], horizonte: [0.75, 0.85, 0.95], intensidad: 0.2, velo: 1, indirecta: [0.42, 0.48, 0.58],
  },
  ventisca: {
    sol: [-0.6, 0.35, -0.72], esol: [3.4, 3.5, 3.8], exposicion: 0.8, aire: 0.0022, cascada: 0, viento: [19, -1, 8],
    niebla: 0.0035, techo: 25, deshace: 60, jirones: 0.9, tamJirones: 110, nieve: 1, nevado: 1, cielo: 1, cubierto: 1, cenit: [0.56, 0.7, 0.9], horizonte: [1.0, 1.12, 1.28], intensidad: 0.95, velo: 1, indirecta: [0.85, 0.95, 1.15],
  },
  arena: {
    sol: [-0.6, 0.3, -0.74], esol: [7, 4.2, 2], exposicion: 0.6, aire: 0.0016, cascada: 0, viento: [17, 0.5, 6],
    niebla: 0.004, techo: 12, deshace: 45, jirones: 0.9, tamJirones: 120, polvo: [1, 0.66, 0.36], cielo: 1, cenit: [1.3, 0.85, 0.45], horizonte: [1.5, 0.9, 0.42], intensidad: 0.8, turbio: 3, velo: 0.4, indirecta: [1.1, 0.75, 0.45],
  },
  ceniza: {
    sol: [-0.5, 0.2, -0.84], esol: [2.6, 1.0, 0.42], exposicion: 1.1, aire: 0.0011, cascada: 0, viento: [7, 0.6, 3],
    niebla: 0.0028, techo: 20, deshace: 70, jirones: 0.9, tamJirones: 140, polvo: [0.75, 0.62, 0.58], nubes: 0.06, mar: 0, base: 300, cima: 950, cubre: 0.9, tamNubes: 1900, colorNubes: [0.42, 0.36, 0.35], rayos: 0.8,
    cielo: 1, cubierto: 0.7, cenit: [0.55, 0.36, 0.33], horizonte: [1.4, 0.6, 0.34], intensidad: 0.28, turbio: 2, velo: 0.9, indirecta: [0.5, 0.34, 0.3],
  },
  mediodia: { sol: [-0.3, 0.86, -0.41], esol: [11, 10.4, 9.4], exposicion: 0.5, aire: 0.00003, cascada: 0, cielo: 1, turbio: 0.5, velo: 0, indirecta: [1.1, 1.2, 1.35] },
  'mar-en-el-cielo': {
    sol: [0.25, 0.95, -0.18], esol: [3.2, 6.2, 7.6], exposicion: 0.62, aire: 0.00035, cascada: 0, viento: [1.5, 0, 0.5],
    niebla: 0.0012, techo: 40, deshace: 160, jirones: 0.7, tamJirones: 200, cielo: 1, cenit: [0.35, 1.05, 1.1], horizonte: [1.25, 0.6, 1.35], intensidad: 0.6, velo: 0.2, noche: 0.25, indirecta: [0.75, 0.7, 1.1],
  },
};

/** Receta completa a partir de un nombre, de un objeto o de { de: nombre, ...cambios }. */
export function receta(x) {
  if (!x) return { ...BASE };
  if (typeof x === 'string') { if (!RECETAS[x]) throw new Error(`No hay ningún aire que se llame ${x}`); return { ...receta(RECETAS[x].de), ...RECETAS[x] }; }
  const { de, ...mas } = x; return { ...receta(de), ...mas };
}

const lin = (a, b, k) => a + (b - a) * k, geo = (a, b, k) => (a > 0 && b > 0 ? a * (b / a) ** k : lin(a, b, k));
const LUZ = new Set(['esol', 'exposicion', 'intensidad', 'indirecta']);      // de día a noche hay cien veces menos luz: a pasos iguales de diafragma, no de cantidad
/** Mezcla dos recetas ya completas; k de 0 a 1. */
export function mezcla(a, b, k) {
  if (k <= 0) return a; if (k >= 1) return b;
  const o = {};
  for (const c in BASE) {
    const x = a[c], y = b[c], f = LUZ.has(c) ? geo : lin;
    if (x === null || y === null) o[c] = k < 0.5 ? x : y; else o[c] = Array.isArray(x) ? x.map((v, i) => f(v, y[i], k)) : f(x, y, k);
  }
  // sin nubes no hay altura que mezclar: manda la que sí las tiene
  const n = !a.nubes ? b : !b.nubes ? a : null; if (n) for (const c of ['mar', 'base', 'cima', 'relieve', 'tamNubes']) o[c] = n[c]; else if (a.mar !== b.mar) {      // de un mar a un cielo de nubes: se deshace uno y luego nace el otro, sin que las nubes suban atravesándolo todo
    const x = k < 0.5 ? a : b; for (const c of ['mar', 'base', 'cima', 'relieve', 'tamNubes', 'cubre']) o[c] = x[c]; o.nubes = x.nubes * Math.abs(2 * k - 1) ** 2;
  }
  const f = !a.niebla ? b : !b.niebla ? a : null; if (f) for (const c of ['techo', 'deshace', 'tamJirones']) o[c] = f[c];
  return o;
}
