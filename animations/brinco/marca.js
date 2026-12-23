// Tiempo, medallas, récord y fantasma. Se guardan en este navegador.
const CLAVE = 'brinco-marca-2', CADA = 6;      // un punto cada 6 pasos: diez por segundo
const lee = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || null; } catch { return null; } };
export const enTiempo = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
export function creaMarca() {
  let mejor = lee(), cinta = {}, n = 0, parciales = {};
  return {
    get mejor() { return mejor; },
    empieza() { cinta = {}; parciales = {}; n = 0; },
    apunta(e) { const k = Math.round(e.s * 60); if (e.d === undefined || k === n || (k - 1) % CADA) return; n = k; (cinta[e.tramo] ??= []).push([e.d, e.lado, e.alto, e.voltereta].map((x) => Math.round(x * 50) / 50)); },
    /** Dónde iba la mejor carrera en este segundo del tramo */
    fantasma(tramo, s) { const l = mejor?.cinta?.[tramo], i = (s * 60) / CADA, a = l?.[Math.floor(i)], b = l?.[Math.floor(i) + 1]; if (!a || !b) return null; const k = i - Math.floor(i), m = (j) => a[j] + (b[j] - a[j]) * k; return { tramo, d: m(0), lado: m(1), alto: m(2), voltereta: b[3] < a[3] ? b[3] : m(3) }; },
    /** Cuánto se gana o se pierde contra la mejor al acabar un tramo */
    parcial(tramo, reloj) { parciales[tramo] = reloj; const m = mejor?.parciales?.[tramo]; return m === undefined ? null : reloj - m; },
    acaba({ reloj, total, metas }) {
      const tiempo = Math.max(0, reloj - total * 0.1), record = !mejor || tiempo < mejor.tiempo, antes = mejor?.tiempo ?? null, medalla = ['oro', 'plata', 'bronce'].find((q) => tiempo <= metas[q]) || null;
      if (record) { mejor = { tiempo, cinta, parciales }; try { localStorage.setItem(CLAVE, JSON.stringify(mejor)); } catch { /* sin sitio o sin permiso: vale para esta visita */ } }
      return { tiempo, reloj, total, medalla, record, antes };
    },
  };
}
