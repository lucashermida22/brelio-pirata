// La voz de casa para Ana. Sus ficheros no van en el repositorio ni en lo que se publica: van en ./voz-ana/, que git no mira, y solo se leen con npm run dev.
// Si falta alguno, habla la voz de catálogo, como siempre. Si están todos, solo habla esta: nunca se mezclan las dos.
// la dirección se arma a mano: con import.meta.glob, vite copiaría los ficheros a lo que se publica
const AQUI = import.meta.url;

export const DESCANSO = 14, REPITE = 100;      // segundos callada tras una frase, salvo las que solo se dicen una vez, y hasta poder repetir la misma

/** Qué dice en cada momento de la partida; de una lista sale la que lleve más sin decirse. Lo que no está, se calla */
export const PROPIA = {
  salida: ['holi'], turbo: ['dale'], alto: ['vuelo', 'salto', 'alto'], galletas: ['vuelo', 'salto', 'alto'], toma: ['rasmia', 'combo'], truco: ['combo', 'rasmia'],
  miras: ['ay', 'lag', 'uy'], vuelve: ['respawn'], perdona: ['rebote'], esa: ['ovillo'], jersey: ['laminera'], ovillos: ['loot', 'ovillo', 'laminera'],
  mapa: ['tobogan'], colores: ['colores'], torre: ['torre'], calor: ['calor'], veo: ['veo'], llaves: ['casica'],
  viene: ['viene'], corre: ['viene'], culo: ['ay', 'uy'], liado: ['uy'], oro: ['rasmia'],      // solo en carrera
};
const FRASES = [...new Set(Object.values(PROPIA).flat())];

/** Carga las frases en el motor como «propia-…» y devuelve cuánto dura cada una, o null si no están todas */
export async function trae(M) {
  if (!import.meta.env?.DEV) return null;
  try {
    const L = await Promise.all(FRASES.map(async (k) => { const r = await fetch(new URL(`./voz-ana/${k}.mp3`, AQUI)); return r.ok && !/html/.test(r.headers.get('content-type') || '') ? [k, URL.createObjectURL(await r.blob())] : null; }));
    if (!L.every(Boolean)) { for (const x of L) if (x) URL.revokeObjectURL(x[1]); return null; }
    await M.carga(Object.fromEntries(L.map(([k, u]) => ['propia-' + k, u]))); for (const [, u] of L) URL.revokeObjectURL(u);
    const dura = Object.fromEntries(FRASES.map((k) => [k, M.toma('propia-' + k)?.[0].duration])); return Object.values(dura).every(Boolean) ? dura : null;
  } catch (e) { console.warn('[brinco] sin la voz de casa', e.message || e); return null; }
}
