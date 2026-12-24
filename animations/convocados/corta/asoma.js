// Zona: la cabeza del dragón de verdad, que baja por el agujero del techo, mira, ruge y se queda. Detrás, solo cielo. El puesto de cartón va por delante, en otro lienzo.
import { v } from '../../../motor/webgpu/mates.js';
import { crea as creaAire, creaFondo } from '../../../motor/webgpu/ambiente/index.js';
import { receta } from '../../../motor/webgpu/ambiente/recetas.js';
import { dragon } from '../../dragon/motor/carga.js';
import { creaDragon } from '../../dragon/motor/dragon.js';
import DRAGON from '../../dragon/assets/dragon.glb?url';
import { FINAL as F } from './guion.js';

// De cada gesto solo se usa el momento en que la cabeza cabe en el agujero, de ida y vuelta: baja ya asomada, mira, y al rugir enseña los dientes.
const FPS = 30, DUR = 16, sube = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const AIRE = { de: 'mar-de-dia', sol: [0.4, 0.3, 0.866], exposicion: 0.56 };
const ALTO = 60, VENCE = 14 * Math.PI / 180;      // metros sobre las nubes, y cuánto se inclina hacia dentro del puesto
// dónde está: entra desde arriba, se pasa un poco y se acomoda; al rugir se echa hacia delante
const sitio = (t) => { const baja = sube(F.asoma, F.dentro - 0.5, t), r = sube(F.ruge - 0.3, F.ruge + 0.3, t) * (1 - sube(F.calla, F.calla + 0.8, t)); return [0.25 * Math.sin(t * 0.7) * baja, ALTO + 6.5 * (1 - baja) - 0.25 * Math.sin(Math.PI * sube(F.dentro - 0.9, F.dentro + 0.5, t)) + 0.06 * Math.sin(t * 1.9), 0.7 * r - 1.2 * (1 - baja)]; };
// En el puesto, Jordi y el kebab ocupan el centro: la cabeza se encuadra a su izquierda, al 27 % del ancho, sea como sea la pantalla (forma: alto entre ancho).
export function camara(t, forma = 9 / 16) {
  const lado = 0.23 * 2.65 / forma;
  const r = sube(F.ruge, F.ruge + 0.15, t) * (1 - sube(F.calla - 0.6, F.calla, t)), tiembla = (a, b) => 0.035 * r * Math.sin(t * a) * Math.sin(t * b);
  return { pos: [lado + 0.3 + tiembla(61, 23), ALTO + 1.1 + tiembla(53, 31), 9.7], target: [lado + 0.05 + tiembla(47, 19), ALTO + 1.3 + tiembla(71, 29), 5.6], fov: 45, near: 0.3, far: 6000, toma: 'asoma' };
}

// Entre dos gestos el cuello se estira y la cabeza se saldría por arriba: se corre el cuerpo entero, que tapa la pared, para que la cabeza vaya recta de un sitio al otro.
function sujetaCabeza(dr, a, b) {
  const cabeza = dr.hueso('cabeza'), A = cabeza(a), B = cabeza(b);
  for (let f = Math.ceil(a * FPS); f <= b * FPS; f++) {
    const k = sube(a, b, f / FPS), P = cabeza(f / FPS), d = P.map((x, i) => A[i] + (B[i] - A[i]) * k - x);
    for (let h = 0; h < dr.nh; h++) for (let i = 0; i < 3; i++) dr.H[(f * dr.nh + h) * 12 + i * 4 + 3] += d[i];
  }
  return dr;
}

export const asoma = () => ({
  id: 'convocados-asoma', base: '.', ficheros: { 'dragon.glb': DRAGON },
  cam: camara,
  async carga({ url, baja }) {
    const n = DUR * FPS + 1, T = Array.from({ length: n }, (_, i) => i / FPS), C = T.map((t) => camara(t)), r = receta(AIRE), L = v.norma(r.sol), X = v.norma(v.cruz([0, 1, 0], L));
    const plano = {
      fps: FPS, dur: DUR, ambiente: AIRE, ritmo: Array(n).fill(1), agua: { sombra: [1e6, 1e6], rompe: 1, centro: [0, -9999, 0], hueco_radio: [[0, 0], [1, 0]], escurre: [0, 0] },
      camara: { pos: C.map((c) => c.pos), target: C.map((c) => c.target), fov: C.map((c) => c.fov) }, dragon: { pos: T.map(sitio), quat: T.map(() => [Math.sin(VENCE / 2), 0, 0, Math.cos(VENCE / 2)]) },
      tramos: [{ clip: 'asoma', desde: 0, ritmo: [[0, 2.35], [F.asoma, 2.35], [F.dentro - 0.6, 2.55], [F.ruge, 2.4]] }, { clip: 'ruge', desde: F.ruge - 0.4, ritmo: [[0, 0.7], [0.6, 0.74], [1.15, 0.84], [1.7, 0.72], [2.25, 0.85], [3, 0.74]] }, { clip: 'asoma', desde: F.calla, ritmo: [[0, 2.35], [2, 2.5], [3.5, 2.38], [8, 2.6]] }], funde: 0.6,
    };
    return { plano, dr: sujetaCabeza(await dragon(url('dragon.glb'), plano, baja.cuenta), F.ruge - 0.4, F.ruge + 0.2), solar: { X, Y: v.cruz(L, X), L, x: [-1, 1], y: [-1, 1], z: [-1, 1] }, esol: r.esol };
  },
  monta: (k) => Promise.all([creaDragon(k, k.datos.dr), creaAire(k, { estela: () => [0, 500, 0], suelo: -140, disco: false }), creaFondo(k, { disco: false })]),
});
