// Lleva las escenas en vivo: las va preparando por detrás, de una en una y en el orden en que saldrán, y suelta las que ya han pasado.
// Mientras una no está lista (o si falla) devuelve false y se ve el vídeo de base: la película no espera nunca.
import { TRAMOS, cual } from './tramos.js';
import { pinza } from './util.js';

const FORMA = { cine: 1 / 2.388, tele: 9 / 16 };

export function director(m, Z, { memoria = 7, avisa = () => {} } = {}) {
  const rotas = new Set(), estrenadas = new Set(); let i = -1, quiero = [], trabaja = false, fin = false, corte = true, vivo = false, ensayo = 0, vista = m.zona;
  const nombres = Object.keys(Z), lista = (n) => m.lista(Z[n].zona);
  // las que hacen falta desde aquí en adelante, hasta llenar la memoria
  function planea(desde) {
    const L = []; let peso = 0;
    for (const T of TRAMOS.slice(desde)) { if (!T.zona || L.includes(T.zona) || rotas.has(T.zona)) continue; peso += Z[T.zona].peso; if (L.length && peso > memoria) break; L.push(T.zona); }
    quiero = L; trabajo();
  }
  async function trabajo() {
    if (trabaja || fin) return; trabaja = true;
    try {
      while (!fin) {
        for (const n of nombres) if (!quiero.includes(n) && lista(n) && Z[n].zona !== vista) { await m.suelta(Z[n].zona).catch(() => {}); estrenadas.delete(n); }
        const n = quiero.find((q) => !lista(q) && !rotas.has(q)); if (!n || fin) break;
        const t0 = performance.now();
        try { await m.prepara(Z[n].zona); avisa(`${n}: ${((performance.now() - t0) / 1000).toFixed(1)} s`); } catch (e) { if (!fin) { rotas.add(n); console.warn(`[convocados] «${n}» sale en vídeo: ${e.message}`); } }
      }
    } finally { trabaja = false; }
  }
  const entra = (n) => { if (m.zona !== Z[n].zona) { m.entra(Z[n].zona); vista = Z[n].zona; corte = true; } };
  return {
    rotas, get listas() { return nombres.filter(lista); },
    prepara: (t) => planea(cual(t)),
    /** Pinta el segundo t. forma: alto entre ancho del lienzo. Devuelve si lo que hay en el lienzo es lo que toca ver. */
    cuadro(t, dt, salta, forma) {
      const j = cual(t), T = TRAMOS[j]; if (j !== i || salta) { corte = true; ensayo = 0; if (j !== i) { i = j; vivo = false; planea(j); } }
      if (!T.zona) {      // hay vídeo: es el momento de estrenar a escondidas la que viene, para que el primer fotograma no se atasque
        const n = TRAMOS.slice(j).find((q) => q.zona)?.zona; if (!n || !lista(n) || estrenadas.has(n)) return false;
        entra(n); const L = Z[n].calienta || [TRAMOS.find((q) => q.zona === n).s?.(0) ?? 0], s = L[ensayo], c = Z[n].zona.cam?.(s) ?? m.cam(s);
        if (m.cuadro(s, 1 / 60, { ...c, corte: true }) && ++ensayo >= L.length) estrenadas.add(n); return false;
      }
      if (!lista(T.zona)) return false;
      entra(T.zona); estrenadas.add(T.zona); const x = t - T.de, s = T.s ? T.s(x) : x, de = Z[T.zona].zona.cam?.(s) ?? m.cam(s), c = T.cam ? T.cam(x, de) : de;
      const fov = 2 * Math.atan(Math.tan((c.fov * Math.PI) / 360) * pinza(forma / FORMA[T.alto], 0.5, 2)) * 180 / Math.PI;
      // si la gráfica aún va con lo anterior no pinta: se queda lo último que hubiera, y el corte se da en el siguiente
      if (m.cuadro(s, Math.max(dt, 1e-3), { ...c, fov, corte: corte || c.corte, velo: T.velo?.(x) })) { corte = false; vivo = true; }
      return vivo;
    },
    fuera() { fin = true; m.fuera(); },
  };
}
