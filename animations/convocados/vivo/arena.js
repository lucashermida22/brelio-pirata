// La reunión, como una partida vista desde arriba: la arena pintada con los siete y el dragón. Sirve para las escenas arena, ocho y anillo; en contodo, por ahora, solo esperan.
// Su reloj es el de arena/amigos/actuacion.js; ACTOS dice en qué segundo empieza cada una.
import { zonaArena } from '../arena/zona.js';
import { PARTIDA } from '../arena/partida.wgsl.js';
import { reparto, GOLPES, DUR, ACTOS } from '../arena/amigos/index.js';
import { AMIGOS, DRAGON, CIRCULOS } from '../arena/amigos/actuacion.js';
import { cuerpo } from '../arena/amigos/cuerpo.js';
import { ESCENAS } from '../guion.js';
import { CAEN } from './tramos.js';
import { pinza, suave } from './util.js';

const TALLA = 1.6, PICADO = (50 * Math.PI) / 180, ALTO = [1.95, 2.3, 2.45, 2.75, 1.95, 2.05, 1.5, 2.2];      // desde arriba, a su tamaño se pierden; ALTO, dónde va la barra
const camara = () => ({ pos: [0.9, 30 * Math.sin(PICADO), 2.3 + 30 * Math.cos(PICADO)], target: [0.9, 0, 2.3], fov: 30, near: 1, far: 400 });

// el fuego de ocho y anillo: prende por fuera, se come la arena hasta el centro y, al final, se les echa encima y se apaga
const O = ESCENAS.find((E) => E.id === 'ocho'), F = ESCENAS.find((E) => E.id === 'anillo'), en = (E, que) => E.golpes.find(([, q]) => q.includes(que))[0];
const PRENDE = ACTOS.puesto + en(O, 'prende'), COME = ACTOS.puesto + O.planos[1].de, TOPA = ACTOS.puesto + en(O, 'topan'), ECHA = ACTOS.anillo + F.planos[2].de, CALLA = ACTOS.anillo + en(F, 'silencio');
const fuego = (t) => { if (t < PRENDE || t > CALLA) return null; const c = suave(COME, TOPA, t), e = suave(ECHA, CALLA, t); return { x: 0, z: 2, radio: 16 - 7 * c - 3.5 * e, alto: 2.8 + 2.2 * e, arde: Math.min(1, (CALLA - t) / 0.12), prende: pinza((t - PRENDE) / 1.1) }; };

export function arena() {
  for (const a of AMIGOS) a.talla = (a.talla ?? 1) * TALLA; DRAGON.talla = 1; DRAGON.sitios = [[0, [-7.4, 0, -2.6], 0.55]];
  const g = reparto({ remata: PARTIDA }), vias = AMIGOS.map((a) => cuerpo(a).via), z = zonaArena({ id: 'partida', estilo: 'partida', dur: DUR, camara, golpes: GOLPES, foco: () => ({ pos: [0, 2, 2], radio: 19 }), anillo: fuego, mas: g.mas });
  /** Dónde queda la cabeza de cada uno en la imagen, en fracciones; forma: alto entre ancho */
  const cabezas = (escena, x, forma) => {
    const s = pinza(ACTOS[escena === 'ocho' ? 'puesto' : escena] + x - (escena === 'arena' ? CAEN : 0), 0, DUR), c = camara(s), de = (a, b) => a.map((v, i) => v - b[i]), por = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], uno = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
    const f = uno(de(c.target, c.pos)), r = uno([-f[2], 0, f[0]]), u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], k = 1 / Math.tan((c.fov * Math.PI) / 360);
    return ALTO.map((h, i) => { const p = vias[i]?.en(s) || CIRCULOS[i], d = de([p[0], p[1] + h * TALLA, p[2]], c.pos), w = por(d, f); return w < 0.1 || p[1] > 3 ? null : [0.5 + (0.5 * k * por(d, r) * forma) / w, 0.5 - (0.5 * k * por(d, u)) / w]; });
  };
  return { zona: z, cabezas };
}
