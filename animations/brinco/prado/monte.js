// El relieve del prado lejos de la senda, solo números. Con la senda (camino y perfil) da el alto de cualquier punto:
//   export const alto = creaAlto({ camino, perfil, LARGO, BARRANCO });      alto(x, z) → metros
// A la derecha (x menor) la ladera se abre y cae a un valle con un ibón; a la izquierda sube en riscos. El barranco baja desde los riscos hasta el valle.
import { ruido } from '../tunel/escultura.js';

export const LLANO = 12, IBON = 8;                       // metros llanos a cada lado de la senda; alto del agua
export const suave = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const mez = (a, b, k) => a + (b - a) * k, r2 = (x, z, m, s = 0) => ruido(x / m + s, z / m - s, s * 7.3);
// una cuesta en bancales: k de 0 a 1 en n escalones, con el corte más o menos vivo
const bancal = (k, n, vivo) => { const q = k * n, i = Math.floor(q); return (i + mez(q - i, suave(0.55, 0.95, q - i), vivo)) / n; };

export function creaAlto({ camino, perfil, LARGO, BARRANCO }) {
  const ibon = { x: -205, z: LARGO * 0.55, a: 95, b: 175 };
  const derecha = (x, z, a, z0) => {
    const repisa = 5 + 26 * r2(4, z, 47, 1), cae = 70 + 60 * r2(x, z, 90, 2), k = suave(0, 1, (a - repisa) / cae), suelo = IBON + 5 + 9 * r2(x, z, 60, 3) + 5 * r2(x, z, 23, 4);
    const y = mez(z0 - a * 0.10 + 2.6 * (r2(x, z, 15, 5) - 0.5) * suave(0, 10, a), suelo, bancal(k, 4, 0.85 * suave(0.35, 0.6, r2(x, z, 38, 6))));
    const e = Math.hypot((x - ibon.x) / ibon.a, (z - ibon.z) / ibon.b) + (r2(x, z, 40, 8) - 0.5) * 0.5;      // el vaso del ibón
    return mez(IBON - 5, y, suave(0.8, 1.08, e));
  };
  const izquierda = (x, z, a, z0) => {
    const pie = 7 + 24 * r2(9, z, 41, 11), alza = 13 + 17 * r2(x, z, 64, 12), b = (r2(x, z, 9, 13) - 0.5) * 7, otra = pie + 38 + 22 * r2(3, z, 55, 14);
    return z0 + a * 0.16 + 3 * (r2(x, z, 13, 15) - 0.5) * suave(0, 9, a) + alza * suave(pie, pie + 7, a + b) + (alza + 6) * suave(otra, otra + 11, a + b * 1.6) + 0.30 * Math.max(0, a - pie) + 5 * (r2(x, z, 27, 16) - 0.5) * suave(10, 40, a);
  };
  return (x, z) => {
    const l = x - camino(z), al = Math.abs(l), z0 = perfil(z), a = Math.max(0, al - LLANO), g = suave(3, 9, al);
    let y = z0 + 0.35 * (r2(x, z, 4.5, 17) - 0.5) * g + (al < LLANO ? 0 : l < 0 ? derecha(x, z, a, z0) - z0 : izquierda(x, z, a, z0) - z0);
    if (BARRANCO) {
      const [b0, b1] = BARRANCO, ab = suave(12, 90, -l) * 14, bo = 1.1 * Math.sin(x / 5) + 3 * (r2(x, z, 8, 18) - 0.5) * suave(6, 20, al), c = suave(b0 - ab - 0.8 + bo, b0 - ab * 0.3 + 0.8 + bo, z) * (1 - suave(b1 + ab * 0.3 - 0.8 + bo, b1 + ab + 0.8 + bo, z)) * (1 - suave(52, 57, l + bo));
      if (c > 0) y = mez(y, Math.min(y, Math.max(IBON - 1, perfil((b0 + b1) / 2) - 33 - Math.max(0, -l) * 0.22 + Math.max(0, l) * 0.1)), c);
    }
    return y + 26 * suave(LARGO + 14, LARGO + 60, z) * (1 - suave(60, 120, al)) + 14 * suave(-16, -50, z) * (1 - suave(40, 90, al));
  };
}
