// La reunión, como una partida vista desde arriba: la arena pintada, por equipos, con Jordi y su puesto en el centro, los siete y el dragón. Sirve para arena, contodo, ocho y anillo.
// Su reloj es el de arena/amigos/actuacion.js; ACTOS dice en qué segundo empieza cada una.
import { zonaArena } from '../arena/zona.js';
import { PARTIDA } from '../arena/partida.wgsl.js';
import { reparto, camara, foco, luces, cunas, anillo, GOLPES, DUR } from '../arena/amigos/index.js';
import { TRAMOS } from './tramos.js';

const HUMO = 62.6;      // cuándo se apaga el fuego (actuacion.js)
export function arena() {
  const g = reparto({ remata: PARTIDA }), z = zonaArena({ id: 'partida', estilo: 'partida', dur: DUR, camara, golpes: GOLPES, luces, cunas, foco, anillo, humo: [{ x: 0, z: 0, radio: 6, t: HUMO }], mas: g.mas });
  /** Dónde queda la cabeza de cada uno en la imagen, en fracciones; null, el que no se ve. forma: alto entre ancho */
  const cabezas = (escena, x, forma) => {
    const s = TRAMOS.find((T) => T.E.id === escena).s(x), c = camara(s, 1 / forma), de = (a, b) => a.map((v, i) => v - b[i]), por = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], uno = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
    const f = uno(de(c.target, c.pos)), r = uno([-f[2], 0, f[0]]), u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], k = 1 / Math.tan((c.fov * Math.PI) / 360);
    const pon = (p) => { const d = de(p, c.pos), w = por(d, f); return w < 0.1 ? null : [0.5 + (0.5 * k * por(d, r) * forma) / w, 0.5 - (0.5 * k * por(d, u)) / w]; };
    const L = g.cabezas(s).map(({ p, esta }) => (esta ? pon(p) : null)); return L.length ? L : null;
  };
  return { zona: z, cabezas };
}
