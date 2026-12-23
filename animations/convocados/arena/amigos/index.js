// Los amigos y el dragón en la arena: quién llega, cómo actúa y desde dónde se ve. El escenario es zona.js.
//   const g = reparto({ figuras });  g.lee(cuenta);                       // al cargar, para que al montar ya esté
//     remata: el estilo, en WGSL (PARTIDA, de ../partida.wgsl.js)
//   zonaArena({ dur: DUR, camara, golpes: GOLPES, luces, cunas, anillo, foco, mas: g.mas })
//   g.cabezas(t) → [{ quien, p: [x, y, z], esta }]: encima de cada cabeza, en metros, para colgar su barra. esta: ya ha caído
//   camara(t, ancho entre alto) → { pos, target, fov, near, far, toma };  foco(t): qué trozo abarca la sombra;  los tiempos, en actuacion.js
import { leePersona, creaPersona } from '../../../dragon/motor/persona.js';
import { dragon, enCorte } from '../../../dragon/motor/carga.js';
import { creaDragon } from '../../../dragon/motor/dragon.js';
import { AMBIENTE, AMBIENTE_PERSONA } from '../arena.wgsl.js';
import { AMIGOS, PLANOS, CORTES, DUR, FPS, GOLPES, DRAGON, ACTOS, CARTAS } from './actuacion.js';
import { camino, clave, cuerpo, recta, inclina } from './cuerpo.js';
import { creaCartas } from './cartas.js';
import suDragon from '../../../dragon/assets/dragon.glb?url';
export { DRAGON, GOLPES, CIRCULOS, CORTES, ACTOS, CARTAS, luces, anillo, cunas, DUR, FPS } from './actuacion.js';

const N = Math.round(DUR * FPS) + 2;
const leeAmigos = ({ figuras = '/media/convocados/figuras/', cuenta, solo } = {}) => Promise.all(AMIGOS.filter((a) => !solo || solo.includes(a.quien)).map(async (a) => {
  const c = cuerpo(a), en = Array.from({ length: N }, (_, i) => c.via.en(i / FPS));
  return { ...await leePersona(figuras + a.glb, { pos: en.map((p) => p.slice(0, 3)), giro: en.map((p) => p[3]), dur: DUR, clip: a.clip, fps: FPS, plano: { hora: a.hora && ((t) => recta(a.hora, t, 1)), tramos: a.tramos, funde: a.funde, gesto: c.gesto, lleva: a.lleva, pegados: ['mano_L', 'mano_R'], talla: a.talla } }, cuenta), quien: a.quien, cortes: CORTES };
}));

const plano = (t) => PLANOS.findLast((p) => t >= p.de - 1e-6);
export function camara(t, ancho = 16 / 9) {
  const p = plano(t); let s = 0; for (const g of GOLPES) if (t >= g.t) s += g.fuerza * Math.exp(-(t - g.t) * 7) * .07;      // cada golpe sacude la cámara
  const [a, b, c, r, pica, fov, rumbo] = [1, 2, 3, 4, 5, 6, 7].map((e) => clave(p.claves, t, e)), g = pica * Math.PI / 180, h = Math.cos(g) * r, m = [a + s * Math.sin(t * 83 + 2), b + s * Math.cos(t * 77), c];
  return { pos: [m[0] + Math.sin(rumbo) * h, m[1] + Math.sin(g) * r, m[2] + Math.cos(rumbo) * h], target: m, fov: ancho < 16 / 9 ? 2 * Math.atan(Math.tan(fov * Math.PI / 360) * 16 / 9 / ancho) * 180 / Math.PI : fov, near: .5, far: 1200, toma: p.toma };
}
export const foco = (t) => (t < ACTOS.contodo ? { pos: [0, 2, -3], radio: 19 } : { pos: [0, 3, -1], radio: 13 });

// dónde está el dragón en cada fotograma y qué hace
function planoDragon() {
  const { talla, alto, vuelta, ruta, cuello, tramos } = DRAGON, via = camino(ruta), en = Array.from({ length: N }, (_, i) => via.en(i / FPS)); let H = null;
  const gesto = ({ loc, nodos }, t) => {
    H ||= ['cuello1', 'cuello2', 'cuello3', 'cuello4', 'cabeza', 'raiz'].map((n) => nodos.findIndex((x) => x.name === n)); const [a, b, c] = [1, 2, 3].map((e) => clave(cuello, t, e));
    H.forEach((h, i) => { loc[h].rotation = i === 5 ? inclina(loc[h].rotation, recta(vuelta, t, 1), 0, recta(vuelta, t, 2)) : inclina(loc[h].rotation, i < 4 ? a * [.38, .3, .2, .12][i] : -b, c * .3); });
  };
  return { fps: FPS, clip: 'planea', tramos, funde: .5, cortes: CORTES, gesto, dragon: { talla, pos: en.map(([x, y, z], i) => [x, y + clave(alto, i / FPS) * talla, z]), quat: en.map((s) => [0, Math.sin(s[3] / 2), 0, Math.cos(s[3] / 2)]) } };
}
export function reparto({ figuras, solo, sinDragon, remata = '' } = {}) {
  const plano = planoDragon(); let todo = null, altos = [];
  const lee = (cuenta) => (todo ||= Promise.all([leeAmigos({ figuras, cuenta, solo }), sinDragon ? null : dragon(suDragon, plano, cuenta)]));
  // el hueso de la cabeza en cada fotograma, copiado aparte: así lo leído se suelta al montar
  const apunta = (p) => { const h = p.hueso(p.quien === 'mati' ? 'Mati Head' : /pol|joan|ana/.test(p.quien) ? 'Cabeza' : 'Head'), a = new Float32Array(N * 3); for (let i = 0; i < N; i++) a.set(h(i / FPS), i * 3); return { quien: p.quien, a, cae: AMIGOS.find((x) => x.quien === p.quien).esta, sobre: /pol|joan|ana/.test(p.quien) ? 1.35 : 1 }; };
  const cabezas = (t) => altos.map(({ quien, a, cae, sobre }) => { const x = enCorte(Math.min(N - 1.01, Math.max(0, t * FPS)), { cortes: CORTES, fps: FPS }), i = Math.floor(x), u = x - i, p = [0, 1, 2].map((e) => a[i * 3 + e] * (1 - u) + a[i * 3 + 3 + e] * u); p[1] += sobre; return { quien, p, esta: t >= cae }; });
  // la garra que levanta, copiada aparte también
  const garra = (dr) => { const [a, b] = ['pataBpI', 'pataBpD'].map((n) => dr.hueso(n)), h = a(7.5)[1] > b(7.5)[1] ? a : b, n = Math.ceil(14 * FPS), p = Array.from({ length: n }, (_, i) => h(i / FPS)); return (t) => p[Math.min(n - 1, Math.max(0, Math.round(t * FPS)))]; };
  // la mano con la que cada uno coge su carta, copiada igual
  const mano = (p) => { const a = AMIGOS.find((x) => x.quien === p.quien), l = a.coge.mano, h = p.hueso(p.quien === 'mati' ? `Mati ${l} Hand` : /pol|joan|ana/.test(p.quien) ? `mano_${l}` : `Hand_${l}`), n = Math.ceil(ACTOS.contodo * FPS) + 1, m = new Float32Array(n * 3); for (let i = 0; i < n; i++) m.set(h(i / FPS), i * 3); return { lado: l === 'L' ? 1 : -1, en: (t) => { const x = Math.min(n - 1.01, Math.max(0, t * FPS)), i = Math.floor(x), u = x - i; return [0, 1, 2].map((e) => m[i * 3 + e] * (1 - u) + m[i * 3 + 3 + e] * u); } }; };
  return { lee, cabezas, async mas(k) {
    const [gente, dr] = await lee(k.baja.cuenta); todo = null; altos = gente.map(apunta); const manos = CARTAS.map((_, i) => gente.find((p) => p.quien === AMIGOS[i].quien)).map((p) => p && mano(p));
    const visto = remata ? gente.map((p) => ({ ...p, partes: p.partes.filter((x) => x.nombre !== 'cristal') })) : gente;      // pintado, Lucas va con la visera subida: si no, no se le ve la cara
    return Promise.all([...visto.map((p) => creaPersona(k, p, { ambiente: AMBIENTE_PERSONA + remata, sol: 1 })), ...(dr ? [creaDragon({ ...k, plano: { ...k.plano, ...plano } }, dr, { ambiente: AMBIENTE + remata }), creaCartas(k, CARTAS, garra(dr), manos)] : [])]);
  } };
}
