// El relieve de verdad alrededor de un sitio, por anillos cada vez más gruesos (1, 2, 4, 8 y 16 metros). Lo escribe tools/saca-relieve.mjs. Sin gráfica: sirve en un hilo aparte.
// Todo en bloques, con el origen del sitio en (0, 0, 0). El alto es el número del bloque de arriba: se pisa en alto + 1.
export const TIPOS = ['hierba', 'nieve', 'piedra', 'clara', 'parda', 'arena', 'grava', 'tierra', 'roja', 'hielo'];
export const NADA = -32768;
const abre = (b) => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const rgb = (c) => [((c >> 11) * 255) / 31, (((c >> 5) & 63) * 255) / 63, ((c & 31) * 255) / 31];

/** bytes: el fichero entero. solo: los tipos que sabe pintar quien pregunta; los demás se cambian por el más parecido. */
export async function leeRelieve(bytes, { solo } = {}) {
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
