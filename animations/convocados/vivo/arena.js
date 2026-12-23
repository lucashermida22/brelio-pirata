// La reunión, como una partida vista desde arriba: la arena pintada con los siete y el dragón. Sirve para las escenas arena, ocho y anillo; en contodo, por ahora, solo esperan.
// Su reloj es el de arena/amigos/actuacion.js; ACTOS dice en qué segundo empieza cada una.
import { zonaArena } from '../arena/zona.js';
import { PARTIDA } from '../arena/partida.wgsl.js';
import { reparto, camara, foco, luces, GOLPES, DUR, ACTOS } from '../arena/amigos/index.js';
import { JORDI } from '../arena/amigos/actuacion.js';
import { ESCENAS } from '../guion.js';
import { TRAMOS } from './tramos.js';
import { pinza, suave } from './util.js';

// el fuego de ocho y anillo: prende por fuera, se come la arena y, al final, se les echa encima y se apaga
const O = ESCENAS.find((E) => E.id === 'ocho'), F = ESCENAS.find((E) => E.id === 'anillo'), en = (E, que) => E.golpes.find(([, q]) => q.includes(que))[0];
const PRENDE = ACTOS.puesto + en(O, 'prende'), COME = ACTOS.puesto + O.planos[1].de, TOPA = ACTOS.puesto + en(O, 'topan'), ECHA = ACTOS.anillo + F.planos[2].de, CALLA = ACTOS.anillo + en(F, 'silencio');
function anillo(t) {
  if (t < PRENDE || t > CALLA) return null; const e = suave(ECHA, CALLA, t), corro = t >= ACTOS.anillo;      // en el último acto rodean el sitio de Jordi
  return { x: corro ? JORDI[0] : 0, z: corro ? JORDI[2] : 5, radio: corro ? 8 - 3.4 * e : 16 - 6 * suave(COME, TOPA, t), alto: 2.8 + 2.2 * e, arde: Math.min(1, (CALLA - t) / 0.12), prende: pinza((t - PRENDE) / 1.1) };
}

export function arena() {
  const g = reparto({ remata: PARTIDA }), z = zonaArena({ id: 'partida', estilo: 'partida', dur: DUR, camara, golpes: GOLPES, luces, foco, anillo, humo: [{ x: JORDI[0], z: JORDI[2], radio: 4.8, t: CALLA }], mas: g.mas });
  /** Dónde queda la cabeza de cada uno en la imagen, en fracciones; null, el que no se ve. forma: alto entre ancho */
  const cabezas = (escena, x, forma) => {
    const s = TRAMOS.find((T) => T.E.id === escena).s(x), c = camara(s, 1 / forma), de = (a, b) => a.map((v, i) => v - b[i]), por = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], uno = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
    const f = uno(de(c.target, c.pos)), r = uno([-f[2], 0, f[0]]), u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], k = 1 / Math.tan((c.fov * Math.PI) / 360);
    const pon = (p) => { const d = de(p, c.pos), w = por(d, f); return w < 0.1 ? null : [0.5 + (0.5 * k * por(d, r) * forma) / w, 0.5 - (0.5 * k * por(d, u)) / w]; };
    const L = g.cabezas(s).map(({ p, esta }) => (esta ? pon(p) : null)); if (L.length) L[7] = pon([JORDI[0], 4, JORDI[2]]); return L.length ? L : null;
  };
  return { zona: z, cabezas };
}
