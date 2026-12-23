// Cámara detrás de Brinco. En prado y casa se coloca sola a su espalda; en la carrera va pegada a la curva.
//   const c = creaCamara(partida);  c.paso();  una vez por paso de la partida;  c.vista(ve, k, ancho / alto)  → { pos, target, fov, near, far }
import { PASO, sitio } from './carrera.js';
const corto = (a) => Math.atan2(Math.sin(a), Math.cos(a)), mezcla = (a, b, k) => a + (b - a) * k, cerca = (s) => 1 - Math.exp(-PASO / s);
// Las tomas de la carrera: de cara al empezar, para ver caer a la gigante; de lado cuando lo lía; y detrás todo lo demás
function toma(ve, forma, m, aspecto) {
  const c = ve.caza, pie = aspecto < 1 ? 1.3 : 1, o = { near: 0.2, far: 6000 }, d = ve.d, l = ve.lado;
  if (c && ve.s < 1.35 && forma.id === 'prado') return { ...o, toma: 'cara', pos: sitio(forma, d + 8.5, 2.6, 1.5), target: sitio(forma, d - 9, -0.6, 3.6), arriba: [0, 1, 0], fov: 62 * pie };
  if (ve.estado === 'liado') return { ...o, toma: 'lado', pos: sitio(forma, c.d + 5, 15, 5.5), target: sitio(forma, c.d + 1.5, 0, 4), arriba: [0, 1, 0], fov: 50 * pie };
  if (ve.susto) return { ...o, toma: 'susto', pos: sitio(forma, d + 8.2, l * 0.6 + 3.4, Math.max(1.4, m('y') + 0.3)), target: sitio(forma, d - 5, l * 0.45, m('y') * 0.75 + 2.1), arriba: [0, 1, 0], fov: 66 * pie };      // de cara, con la gigante encima
  if (forma.mira) return { toma: 'suya', ...forma.mira(ve, aspecto) };
  const atras = m('lejos') * pie, y = m('y'), a = forma.curva(d - atras), pos = sitio(forma, d - atras, l * 0.72, 3 + y * 0.8), s = forma.piso?.(Math.max(0, d - atras), l * 0.72, 1e3); if (Number.isFinite(s) && y + 2 < s) pos[1] += s - y - 1.6;
  return { ...o, toma: 'detras', pos, target: sitio(forma, d + 9, l * 0.62, 0.9 + y * 0.84), arriba: a.n, fov: Math.min(96, m('fov') * pie) };
}
export function creaCamara(p) {
  const { e, forma } = p, carrera = !!forma.curva; let desde = null; let rumbo = e.giro, y = forma.curva ? e.alto : e.pos[1], lejos = 6.4, fov = 52, ant = null, tiembla = 0;
  const foto = () => ({ rumbo, y, lejos, fov, tiembla }), yo = {
    get rumbo() { return rumbo; }, golpe(f) { tiembla = Math.max(tiembla, f); },
    paso() {
      ant = foto(); tiembla *= 0.88; if (e.caza && e.s > 0.6 && e.caza.y < 0.3) tiembla = Math.max(tiembla, Math.min(0.5, Math.max(0, 11 - e.caza.lejos) * 0.05));      // el suelo tiembla cuando viene cerca
      if (carrera) { fov = mezcla(fov, 56 + Math.max(0, e.rapidez - 14) * 1.25, cerca(0.3)); lejos = mezcla(lejos, 6.6 + (e.turbo > 0 ? 1.6 : 0) + Math.min(2.4, Math.max(0, e.alto) * 0.3), cerca(0.3)); y = mezcla(y, e.alto, cerca(0.09)); return; }
      const giro = corto(e.giro - rumbo), v = Math.min(1, e.rapidez / 9); if (Math.abs(giro) < 2.5) rumbo = corto(rumbo + giro * cerca(0.75) * v);      // si viene de cara, la cámara no se da la vuelta
      y = mezcla(y, e.pos[1], cerca(e.suelo ? 0.12 : 0.32)); lejos = mezcla(lejos, 6.4 + v * 1.4 + (e.suelo ? 0 : e.salto * 2.4) - e.muelle * 1.2, cerca(0.3)); fov = mezcla(fov, 52 + v * 8, cerca(0.35));
    },
    vista(ve, k = 1, aspecto = 16 / 9) {
      const q = foto(), a = ant || q, m = (n) => mezcla(a[n], q[n], k), te = m('tiembla') * 0.16, t = ve.s;
      if (carrera) {
        const o = toma(ve, forma, m, aspecto), b = Math.sin(t * 47) * te; if (o.toma !== desde) { o.corte = desde !== null; desde = o.toma; } return { ...o, pos: o.pos.map((x, i) => x + o.arriba[i] * b) };
      }
      const g = a.rumbo + corto(q.rumbo - a.rumbo) * k, l = m('lejos'), yy = m('y'), pos = [ve.pos[0] - Math.sin(g) * l, yy + 2.9 + Math.sin(t * 47) * te, ve.pos[2] - Math.cos(g) * l];
      const s = forma.suelo(pos[0], pos[2], pos[1] + 1); if (Number.isFinite(s)) pos[1] = Math.max(pos[1], s + 0.7);
      return { pos, target: [ve.pos[0] + Math.sin(g) * 2.2, yy + 1.45 + (ve.pos[1] - yy) * 0.35 + Math.sin(t * 61) * te, ve.pos[2] + Math.cos(g) * 2.2], fov: m('fov'), near: 0.2, far: 6000 };
    },
  }; return yo;
}
