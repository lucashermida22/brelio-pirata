// Los amigos y el dragón en la arena: quién llega, cómo actúa y desde dónde se ve. El escenario es zona.js.
//   const g = reparto({ figuras });  g.lee(cuenta);                       // al cargar, para que al montar ya esté
//   zonaArena({ dur: DUR, camara, golpes: GOLPES, foco, mas: g.mas })
//   camara(t) → { pos, target, fov, near, far, toma };  foco(t): qué trozo abarca la sombra;  los tiempos, en actuacion.js
import { leePersona, creaPersona } from '../../../dragon/motor/persona.js';
import { dragon } from '../../../dragon/motor/carga.js';
import { creaDragon } from '../../../dragon/motor/dragon.js';
import { AMBIENTE, AMBIENTE_PERSONA } from '../arena.wgsl.js';
import { AMIGOS, PLANOS, CORTES, DUR, FPS, GOLPES, DRAGON, ACTOS } from './actuacion.js';
import { clave, cuerpo, recta, inclina } from './cuerpo.js';
import suDragon from '../../../dragon/assets/dragon.glb?url';
export { DRAGON, GOLPES, CIRCULOS, CORTES, ACTOS, DUR, FPS } from './actuacion.js';

const N = Math.round(DUR * FPS) + 2;
const leeAmigos = ({ figuras = '/media/convocados/figuras/', cuenta, solo } = {}) => Promise.all(AMIGOS.filter((a) => !solo || solo.includes(a.quien)).map(async (a) => {
  const c = cuerpo(a), en = Array.from({ length: N }, (_, i) => c.via.en(i / FPS));
  return { ...await leePersona(figuras + a.glb, { pos: en.map((p) => p.slice(0, 3)), giro: en.map((p) => p[3]), dur: DUR, clip: a.clip, fps: FPS, plano: { hora: (t) => recta(a.hora, t, 1), gesto: c.gesto, lleva: a.lleva, talla: a.talla } }, cuenta), quien: a.quien, cortes: CORTES };
}));

// Catmull-Rom con los tiempos de verdad: pasa por cada clave sin frenar en ella
const suave = (K, t, e) => { const n = K.length - 1; let i = K.findIndex((c) => c[0] > t); if (i < 0) return K[n][e]; if (!i) return K[0][e]; const a = K[i - 1], b = K[i], h = b[0] - a[0], u = (t - a[0]) / h, d = (j) => { if (j === 0 || j === n) return 0; const p = K[j - 1], q = K[j + 1]; return (q[e] - p[e]) / (q[0] - p[0]); }; return (2 * u ** 3 - 3 * u * u + 1) * a[e] + (u ** 3 - 2 * u * u + u) * h * d(i - 1) + (3 * u * u - 2 * u ** 3) * b[e] + (u ** 3 - u * u) * h * d(i); };
const plano = (t) => PLANOS.findLast((p) => t >= p.de - 1e-6);
export function camara(t) {
  const p = plano(t); let s = 0; for (const g of GOLPES) if (t >= g.t) s += g.fuerza * Math.exp(-(t - g.t) * 7) * .07;      // cada golpe sacude la cámara
  let v; if (p.orbita) { const [a, r, y] = [1, 2, 3].map((e) => suave(p.orbita.claves, t, e)), c = p.orbita.en; v = [c[0] + Math.sin(a) * r, y, c[2] + Math.cos(a) * r, ...c, p.fov]; } else v = [1, 2, 3, 4, 5, 6, 7].map((e) => clave(p.claves, t, e));
  const [x, y, z, a, b, c, fov] = v; return { pos: [x + s * Math.sin(t * 71), y + s * Math.sin(t * 93 + 1), z], target: [a + s * Math.sin(t * 83 + 2), b + s * Math.cos(t * 77), c], fov, near: .2, far: 3000, toma: p.toma };
}
export const foco = (t) => (t < ACTOS.anillo ? { pos: [-4, 3, 5], radio: 20 } : { pos: [7, 3, 0], radio: 22 });

// dónde está el dragón en cada fotograma y qué hace
function planoDragon() {
  const { talla, alto, sitios, cuello, tramos } = DRAGON, en = Array.from({ length: N }, (_, i) => sitios.findLast((s) => i / FPS >= s[0] - 1e-6)); let H = null;
  const gesto = ({ loc, nodos }, t) => { H ||= ['cuello1', 'cuello2', 'cuello3', 'cuello4', 'cabeza'].map((n) => nodos.findIndex((x) => x.name === n)); const a = clave(cuello, t, 1), b = clave(cuello, t, 2); H.forEach((h, i) => { loc[h].rotation = inclina(loc[h].rotation, i < 4 ? a * [.38, .3, .2, .12][i] : -b); }); };
  return { fps: FPS, tramos, funde: .5, cortes: CORTES, gesto, dragon: { talla, pos: en.map(([, [x, y, z]]) => [x, y + alto * talla, z]), quat: en.map((s) => [0, Math.sin(s[2] / 2), 0, Math.cos(s[2] / 2)]) } };
}
export function reparto({ figuras, solo, sinDragon, remata = '' } = {}) {
  const plano = planoDragon(); let todo = null;
  const lee = (cuenta) => (todo ||= Promise.all([leeAmigos({ figuras, cuenta, solo }), sinDragon ? null : dragon(suDragon, plano, cuenta)]));
  return { lee, async mas(k) {
    const [gente, dr] = await lee(k.baja.cuenta); todo = null;
    return Promise.all([...gente.map((p) => creaPersona(k, p, { ambiente: AMBIENTE_PERSONA + remata, sol: 1 })), ...(dr ? [creaDragon({ ...k, plano: { ...k.plano, ...plano } }, dr, { ambiente: AMBIENTE + remata })] : [])]);
  } };
}
