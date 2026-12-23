// El relieve del servidor, si está en esta máquina. No va en el repositorio ni en lo que se publica: sin él, cada tramo sigue con su fórmula.
// El lector es el de animations/dragon/zonas/bloques/relieve.js, del hilo del mundo de bloques; los ficheros van en ../relieve/, que git no mira.
// Todo en bloques, con el origen del sitio en (0, 0, 0). El alto es el número del bloque de arriba: se pisa en alto + 1.
const TIPOS = ['hierba', 'nieve', 'piedra', 'clara', 'parda', 'arena', 'grava', 'tierra', 'roja', 'hielo'];
const NADA = -32768;
const abre = (b) => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const rgb = (c) => [((c >> 11) * 255) / 31, (((c >> 5) & 63) * 255) / 63, ((c & 31) * 255) / 31];

/** bytes: el fichero entero. solo: los tipos que sabe pintar quien pregunta; los demás se cambian por el más parecido. */
async function lee(bytes, { solo } = {}) {
  const u = new Uint8Array(bytes), b = u[0] === 0x1f && u[1] === 0x8b ? await abre(u) : u.slice().buffer, largo = new DataView(b).getUint32(0, true), { mar, anillos: lista, provisional } = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, largo))); let o = 4 + largo;
  const saca = (Tipo, n) => { const N = n * n, t = new Tipo(N), w = Tipo.BYTES_PER_ELEMENT, d = new Uint8Array(b, o, N * w); o += N * w; for (let i = 0; i < N; i++) { const v = w === 1 ? d[i] : d[i] | (d[i + N] << 8); t[i] = i % n ? v + t[i - 1] : v; } return t; };
  const anillos = lista.map(({ s, r, n }) => ({ s, r, n, alto: saca(Int16Array, n), agua: saca(Int16Array, n), color: saca(Uint16Array, n), copa: saca(Uint16Array, n), tipo: saca(Uint8Array, n), arbol: saca(Uint8Array, n) }));
  const CERCANO = { tierra: 'parda', roja: 'parda', hielo: 'nieve', grava: 'piedra' }, nombre = TIPOS.map((t) => (!solo || solo.includes(t) ? t : CERCANO[t] || 'piedra'));
  // el anillo de bloques de s metros; si ahí no llega, el siguiente
  const busca = (x, z, s) => { for (const a of anillos) { if (a.s < s && a !== anillos.at(-1)) continue; const m = a.n / 2, i = Math.floor(x / a.s) + m, j = Math.floor(z / a.s) + m; if (i >= 0 && j >= 0 && i < a.n && j < a.n) return [a, j * a.n + i]; } const a = anillos.at(-1), m = a.n / 2, q = (v) => Math.min(a.n - 1, Math.max(0, Math.floor(v / a.s) + m)); return [a, q(z) * a.n + q(x)]; };
  const altura = (x, z, s) => { const [a, k] = busca(x, z, s); return a.alto[k] / 8; };
  return {
    mar, provisional, anillos, radio: anillos.at(-1).r,
    /** El suelo sin árboles; bajo el agua, el fondo */
    alto: (x, z) => Math.round(altura(x, z, 1)),
    /** Lo mismo en bloques de s metros: la tapa queda en (altoLejos + 1) · s */
    altoLejos: (x, z, s) => Math.round((altura(x + s / 2, z + s / 2, s) + 1) / s) - 1,
    /** El bloque de arriba del agua, o null si está seco */
    agua(x, z, s = 1) { const [a, k] = busca(x + s / 2, z + s / 2, s); return a.agua[k] === NADA ? null : a.agua[k] / 8; },
    capaDe(x, z, y, p, s = 1) { const [a, k] = busca(x + s / 2, z + s / 2, s); return nombre[a.tipo[k]]; },
    /** El color de verdad del suelo, [r, g, b] de 0 a 255, con el bioma ya puesto */
    color(x, z, s = 1) { const [a, k] = busca(x + s / 2, z + s / 2, s); return rgb(a.color[k]); },
    /** Las copas: { alto, en metros sobre el suelo, color }, o null. Desde 2 m por bloque, solo si tapan un tercio del cuadro */
    arbol(x, z, s = 1) { const [a, k] = busca(x + s / 2, z + s / 2, s); return a.arbol[k] ? { alto: a.arbol[k], color: rgb(a.copa[k]) } : null; },
  };
}

const SOLO = ['hierba', 'nieve', 'piedra', 'clara', 'parda', 'arena', 'grava'];
// la dirección se arma a mano: con import.meta.glob, vite copiaría los ficheros a lo que se publica
const AQUI = import.meta.url;
/** El relieve de un tramo, o null si no está. Solo con npm run dev */
export async function trae(cual) {
  if (!import.meta.env?.DEV) return null;
  try {
    const r = await fetch(new URL(`../relieve/${cual}.gz`, AQUI)); if (!r.ok || /html/.test(r.headers.get('content-type') || '')) return null;
    return await lee(await r.arrayBuffer(), { solo: SOLO });
  } catch (e) { console.warn('El relieve no se puede leer; sigue la fórmula:', e); return null; }
}
/** Bytes ya leídos, para probar sin navegador */
export const deBytes = (b) => lee(b, { solo: SOLO });

const GRUESO = { s: 16, hasta: 2048 };
/** El mismo sitio sobre el relieve R. en: [x, z] donde cae su origen; ajusta(x, z, y): retoca el alto cerca de lo construido; arbol(pon, libre, x, y, z, a, color): planta uno; despeja(x, z): si ahí no caben árboles */
export function conRelieve(sitio, R, { en: [X, Z] = [0, 0], ajusta, arbol, despeja }) {
  // un pilar suelto de lo que construyeron no es terreno: se queda a la altura de sus vecinos
  const liso = (x, z) => { const y = R.alto(x, z), v = [R.alto(x - 1, z), R.alto(x + 1, z), R.alto(x, z - 1), R.alto(x, z + 1)].sort((a, b) => b - a)[1]; return y > v + 2 ? v : y; };
  const alto = (x, z) => Math.floor(ajusta(x, z, liso(x - X, z - Z))), agua = (x, z, s) => R.agua(x - X, z - Z, s), copa = (x, z) => R.arbol(x - X, z - Z, 1)?.alto || 0;
  // un árbol en lo más alto de cada copa
  const cima = (x, z) => { const h = copa(x, z); if (h < 4) return false; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const q = copa(x + a, z + b); if (q > h || (q === h && (b < 0 || (!b && a < 0)))) return false; } return true; };
  return {
    ...sitio, alto, altoLejos: (x, z, s) => R.altoLejos(x - X, z - Z, s), capaDe: (x, z, y, p, s) => R.capaDe(x - X, z - Z, y, p, s), agua, AGUA: -1e4,
    color: (x, z, s) => R.color(x - X, z - Z, s), copaDe: (x, z, s) => R.arbol(x - X, z - Z, s), lejos: R.radio, anillos: [[1, 128], [2, 256], [4, 640], [8, 1280], ...(R.radio > 1280 ? [[GRUESO.s, GRUESO.hasta]] : [])],
    planta(x, y, z, pon, libre) { if (agua(x, z, 1) !== null) return; if (!despeja(x, z, y)) { if (cima(x, z)) return arbol(pon, libre, x, y, z, copa(x, z), R.arbol(x - X, z - Z, 1).color); } sitio.matas(x, y, z, pon, libre); },
  };
}
