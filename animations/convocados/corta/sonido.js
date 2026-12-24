// El sonido de las partes de verdad: tomas ya hechas para la película larga, cada una en su segundo del tramo. Lo de recortes trae el suyo.
// Todo se programa de una vez desde donde se empiece; saltar es callar y volver a programar.
const toma = (k) => new URL(`../sonido/assets/${k}.mp3`, import.meta.url).href;
// [segundo del tramo, toma, decibelios, segundos que dura como mucho]
export const TOMAS = {
  ojo: [[0.2, 'latido', 2], [1, 'respira-dragon', 0], [1, 'musica-ojo', 0], [3.3, 'pupila', 0], [5.4, 'golpe-hondo', 0], [7.85, 'parpado', 2]],
  cascada: [[0, 'mezcla', 0], [10.9, 'remonta-3', 1], [11.6, 'remonta-2', 2], [10.6, 'sube', -1]],
  nubes: [[0, 'musica-nubes', 2, 7.5], [0.6, 'rompe-nube', 0], [0.6, 'aire-nubes', -8, 6.9], [0.5, 'aletazo-2', 0], [1.9, 'aletazo-3', 0], [3.3, 'aletazo-2', 0], [4.6, 'aletazo-4', 0], [6.2, 'aletazo-tapa', 2]],
  kebab: [[2.5, 'viento', -8, 7], [3.1, 'aletazo-tapa', 4], [4.4, 'respira-dragon', 3], [6, 'rugido', 4], [6, 'golpe-hondo', 2], [9.2, 'resopla-agua', -6]],
};
const DE = { mezcla: new URL('../../dragon/sonido/assets/mezcla-unica.mp3', import.meta.url).href, rugido: new URL('../../dragon/sonido/assets/rugido.mp3', import.meta.url).href };

export async function creaSonido(ac, salida, M) {
  const buf = new Map(), nombres = new Set(Object.values(TOMAS).flat().map((x) => x[1]));
  await Promise.all([...nombres].map(async (k) => { try { buf.set(k, await ac.decodeAudioData(await (await fetch(DE[k] || toma(k))).arrayBuffer())); } catch { console.warn(`[corta] falta el sonido ${k}`); } }));
  let vivas = [];
  const calla = () => { for (const [n, g] of vivas) { g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(0, ac.currentTime, 0.02); try { n.stop(ac.currentTime + 0.15); } catch { /* ya había acabado */ } } vivas = []; };
  return {
    calla,
    /** Programa todo lo que queda desde el segundo t, contando con que t suena en el instante cero. */
    suena(t, cero) {
      calla();
      for (const T of M.tramos) for (const [s, k, db, dura = 99] of TOMAS[T.id] || []) {
        const b = buf.get(k); if (!b) continue; const a = T.a + s, d = Math.min(dura, b.duration), pasa = Math.max(0, t - a); if (pasa >= d) continue;
        const n = ac.createBufferSource(), g = ac.createGain(), de = cero + Math.max(0, a - t), v = 10 ** (db / 20); n.buffer = b; n.connect(g).connect(salida);
        g.gain.setValueAtTime(v, de); if (dura < 99) { g.gain.setValueAtTime(v, de + Math.max(0, d - pasa - 0.4)); g.gain.linearRampToValueAtTime(0, de + d - pasa); }
        n.start(de, pasa, d - pasa); vivas.push([n, g]);
      }
    },
  };
}
