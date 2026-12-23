// Las galletas que se le salen a Ana de la mochila en los saltos grandes. Vuelan, rebotan un par de veces y encogen hasta desaparecer.
//   const g = creaGalletas(mv, sitio);  g.tira(5);  g.paso(ve, dt);  g.n las que hay; sus matrices quedan en sitio (6 filas de 4 por galleta: ahora y antes)
import { de, punto } from './huesos.js';
export const CUANTAS = 24;
const DURA = 3.2, G = 15;
export function creaGalletas(mv, sitio) {
  let l = [], falta = 0, turno = 0, semilla = 1; const az = (a, b) => { semilla = (semilla * 16807) % 2147483647; return a + ((b - a) * semilla) / 2147483647; };
  const nace = (ve) => {
    const m = mv.mundo[mv.I.mochila], p = punto(m, [az(-0.08, 0.08), 0.16, -0.02]), v = ve.vel || [0, 0, 0];
    l.push({ p, v: [v[0] * 0.55 + az(-1.7, 1.7), v[1] * 0.55 + az(0.5, 2.6), v[2] * 0.55 + az(-1.7, 1.7)], r: [az(0, 360), az(0, 360), az(0, 360)], w: [az(-620, 620), az(-200, 200), az(-620, 620)], e: az(1.5, 2.1), t: 0, antes: null }); if (l.length > CUANTAS) l.shift();
  };
  return {
    get n() { return l.length; },
    tira(n) { falta += n; turno = 0; },
    paso(ve, dt) {
      turno -= dt; while (falta > 0 && turno <= 0) { falta--; turno += 0.07; nace(ve); }      // una detrás de otra, no todas de golpe
      const suelo = ve.piso ?? (ve.suelo ? ve.pos[1] : null); if (suelo !== null) this.y = suelo; const y0 = (this.y ?? 0) + 0.025;
      l = l.filter((g) => (g.t += dt) < DURA);
      l.forEach((g, i) => {
        g.v[1] -= G * dt; for (let j = 0; j < 3; j++) { g.p[j] += g.v[j] * dt; g.r[j] += g.w[j] * dt; }
        if (g.p[1] < y0 && g.v[1] < 0) { g.p[1] = y0; g.v = [g.v[0] * 0.6, g.v[1] < -1 ? g.v[1] * -0.42 : 0, g.v[2] * 0.6]; g.w = g.w.map((x) => x * 0.5); if (!g.v[1]) { g.w = [0, 0, 0]; g.r[0] *= 0.8; g.r[2] *= 0.8; } }
        const s = g.e * Math.min(1, g.t * 9) * Math.min(1, (DURA - g.t) * 4), m = de(g.p, g.r, [s, s, s]); sitio.set(m, i * 24); sitio.set(g.antes || m, i * 24 + 12); g.antes = m.slice();
      });
    },
  };
}
