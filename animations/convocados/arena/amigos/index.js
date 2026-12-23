// Los amigos en la arena: quién llega, cómo actúa y desde dónde se ve. El escenario es de quien monte la zona.
//   const g = await leeAmigos({ figuras: '/media/convocados/figuras/', cuenta });       // al cargar
//   const piezas = await creaAmigos(k, g, { ambiente, luces });                          // al montar: una pieza por amigo
//   camara(t) → { pos, target, fov, near, far, toma };  planoDragon() → tramos y sitio del dragón, para el plano de la zona
//   GOLPES (cada caída), CIRCULOS, CORTES y ACTOS, en actuacion.js
import { leePersona, creaPersona } from '../../../dragon/motor/persona.js';
import { AMIGOS, PLANOS, CORTES, DUR, FPS, GOLPES, DRAGON } from './actuacion.js';
import { clave, cuerpo, recta } from './cuerpo.js';
export { DRAGON, GOLPES, CIRCULOS, CORTES, ACTOS, DUR, FPS } from './actuacion.js';

const N = Math.round(DUR * FPS) + 2;
export const leeAmigos = ({ figuras = '/media/convocados/figuras/', cuenta, solo } = {}) => Promise.all(AMIGOS.filter((a) => !solo || solo.includes(a.quien)).map(async (a) => {
  const c = cuerpo(a), en = Array.from({ length: N }, (_, i) => c.via.en(i / FPS));
  return { ...await leePersona(figuras + a.glb, { pos: en.map((p) => p.slice(0, 3)), giro: en.map((p) => p[3]), dur: DUR, clip: a.clip, fps: FPS, plano: { hora: (t) => recta(a.hora, t, 1), gesto: c.gesto, lleva: a.lleva, talla: a.talla } }, cuenta), quien: a.quien, cortes: CORTES };
}));
export const creaAmigos = (k, gente, luz) => Promise.all(gente.map((p) => creaPersona(k, p, luz)));

// Catmull-Rom con los tiempos de verdad: pasa por cada clave sin frenar en ella
const suave = (K, t, e) => { const n = K.length - 1; let i = K.findIndex((c) => c[0] > t); if (i < 0) return K[n][e]; if (!i) return K[0][e]; const a = K[i - 1], b = K[i], h = b[0] - a[0], u = (t - a[0]) / h, d = (j) => { if (j === 0 || j === n) return 0; const p = K[j - 1], q = K[j + 1]; return (q[e] - p[e]) / (q[0] - p[0]); }; return (2 * u ** 3 - 3 * u * u + 1) * a[e] + (u ** 3 - 2 * u * u + u) * h * d(i - 1) + (3 * u * u - 2 * u ** 3) * b[e] + (u ** 3 - u * u) * h * d(i); };
const plano = (t) => PLANOS.findLast((p) => t >= p.de - 1e-6);
export function camara(t) {
  const p = plano(t); let s = 0; for (const g of GOLPES) if (t >= g.t) s += g.fuerza * Math.exp(-(t - g.t) * 7) * .07;      // cada golpe sacude la cámara
  let v; if (p.orbita) { const [a, r, y] = [1, 2, 3].map((e) => suave(p.orbita.claves, t, e)), c = p.orbita.en; v = [c[0] + Math.sin(a) * r, y, c[2] + Math.cos(a) * r, ...c, p.fov]; } else v = [1, 2, 3, 4, 5, 6, 7].map((e) => clave(p.claves, t, e));
  const [x, y, z, a, b, c, fov] = v; return { pos: [x + s * Math.sin(t * 71), y + s * Math.sin(t * 93 + 1), z], target: [a + s * Math.sin(t * 83 + 2), b + s * Math.cos(t * 77), c], fov, near: .2, far: 3000, toma: p.toma };
}
// lo que el dragón necesita en el plano de la zona: dónde está en cada fotograma y qué hace
export function planoDragon() { const en = Array.from({ length: N }, (_, i) => DRAGON.sitios.findLast((s) => i / FPS >= s[0] - 1e-6)); return { tramos: DRAGON.tramos, funde: .4, cortes: CORTES, dragon: { pos: en.map((s) => s[1]), quat: en.map((s) => [0, Math.sin(s[2] / 2), 0, Math.cos(s[2] / 2)]) } }; }
