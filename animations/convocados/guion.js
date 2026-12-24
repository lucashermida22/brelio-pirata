// Los tiempos de la película, en una sola tabla: guion.json. De aquí leen la imagen, las letras, el marcador y el sonido; para cambiar el ritmo basta con tocar el json.
//   { id, accion, pausa, ritmo, marca, carta, cambio, letras, cine }     los segundos se cuentan desde que empieza la escena
//   accion + pausa  lo que dura en pantalla; la pausa es aire al final, con la escena viva
//   ritmo    pares [segundo en pantalla, segundo de la escena]. Entre pares va suave; dos pares con el mismo segundo en pantalla son un corte. Si no hay, van a la par
//   marca    pares [segundo, número] del «¿ARENITA? n/8»            carta   { nombre, titulo, color, de, a }
//   cambio   [transición con la que entra, segundos que se ven las dos escenas antes del corte, y después]
//   letras   [texto, de, a]                                          cine    con bandas negras: true, o [de, a]
import {ultima} from './ultima.js';
import BASE from './guion.json' with { type: 'json' };

// de los pares a una curva que nunca va hacia atrás ni se pasa: cúbica monótona (Fritsch y Carlson)
function trozo(P) {
  const n = P.length - 1, d = P.slice(1).map((q, i) => (q[1] - P[i][1]) / (q[0] - P[i][0]));
  const m = P.map((_, i) => (!n ? 1 : i === 0 ? d[0] : i === n ? d[n - 1] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return { de: P[0][0], a: P[n][0], P, da(x) {
    if (x <= P[0][0]) return P[0][1] + m[0] * (x - P[0][0]); if (x >= P[n][0]) return P[n][1] + m[n] * (x - P[n][0]);
    let i = 0; while (x > P[i + 1][0]) i++; const h = P[i + 1][0] - P[i][0], u = (x - P[i][0]) / h, v = 1 - u;
    return P[i][1] * v * v * (1 + 2 * u) + P[i + 1][1] * u * u * (3 - 2 * u) + h * u * v * (m[i] * v - m[i + 1] * u);
  } };
}
function curva(pares) {
  if (!pares) return { trozos: [], da: (x) => x }; if (pares[0][0] > 0) pares = [[0, pares[0][1]], ...pares]; const L = []; let P = [];      // lo de antes del primer par, quieto en él
  for (const q of pares) { if (P.length && q[0] <= P[P.length - 1][0]) { L.push(P); P = []; } P.push(q); } L.push(P);
  const trozos = L.map(trozo); return { trozos, da: (x) => (trozos.find((T, i) => x < T.a || i === trozos.length - 1)).da(x) };
}

/** Las llamadas, en segundos de película: { quien, de, a, fin, donde, gesto } */
const GUION = ultima(BASE);
export const LLAMADAS = GUION.llamadas;

/** Monta una tabla: { ESCENAS, DUR, escena(t), segundo(id, s) } */
export function monta({ escenas }) {
  let t = 0; const ESCENAS = escenas.map((e) => { const de = t; t = +(t + e.accion + (e.pausa || 0)).toFixed(3); const c = curva(e.ritmo); return { ...e, de, a: t, dura: t - de, suyo: c.da, trozos: c.trozos }; });
  return {
    ESCENAS, DUR: t,
    escena(s) { let i = ESCENAS.length - 1; while (i && s < ESCENAS[i].de) i--; return ESCENAS[i]; },
    /** En qué segundo de la película se ve por primera vez el segundo s de una escena, tal como se rodó. Si no se ve, null */
    segundo(id, s) {
      const e = ESCENAS.find((k) => k.id === id); if (!e) return null; if (!e.trozos.length) return s >= 0 && s <= e.dura ? e.de + s : null;
      for (const T of e.trozos) { if (s < T.da(T.de) - 1e-6 || s > T.da(T.a) + 1e-6) continue; let a = T.de, b = T.a; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (T.da(m) < s - 1e-7) a = m; else b = m; } return e.de + b; }
      return null;
    },
    /** Lo mismo con segundos ya puestos en pantalla, como los golpes de la tabla */
    enPantalla(id, x) { const e = ESCENAS.find((k) => k.id === id); return e ? e.de + x : null; },
  };
}

export const { ESCENAS, DUR, escena, segundo, enPantalla } = monta(GUION);
