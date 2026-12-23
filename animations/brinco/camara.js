// Cámara detrás de Brinco. En prado y casa se coloca sola a su espalda; en el túnel va pegada a la curva.
//   const c = creaCamara(partida);  c.paso();  una vez por paso de la partida;  c.vista(ve, k, ancho / alto)  → { pos, target, fov, near, far }
import { PASO } from './partida.js';
const corto = (a) => Math.atan2(Math.sin(a), Math.cos(a)), mezcla = (a, b, k) => a + (b - a) * k, cerca = (s) => 1 - Math.exp(-PASO / s);
export function creaCamara(p) {
  const { e, forma } = p, tunel = forma.id === 'tunel'; let rumbo = e.giro, y = e.pos[1], lejos = 6.4, fov = 52, ant = null, tiembla = 0;
  const foto = () => ({ rumbo, y, lejos, fov, tiembla }), yo = {
    get rumbo() { return rumbo; }, golpe(f) { tiembla = Math.max(tiembla, f); },
    paso() {
      ant = foto(); tiembla *= 0.88;
      if (tunel) { fov = mezcla(fov, 58 + e.rapidez * 0.8, cerca(0.4)); return; }
      const giro = corto(e.giro - rumbo), v = Math.min(1, e.rapidez / 9); if (Math.abs(giro) < 2.5) rumbo = corto(rumbo + giro * cerca(0.75) * v);      // si viene de cara, la cámara no se da la vuelta
      y = mezcla(y, e.pos[1], cerca(e.suelo ? 0.12 : 0.32)); lejos = mezcla(lejos, 6.4 + v * 1.4 + (e.suelo ? 0 : e.salto * 2.4) - e.muelle * 1.2, cerca(0.3)); fov = mezcla(fov, 52 + v * 8, cerca(0.35));
    },
    vista(ve, k = 1, aspecto = 16 / 9) {
      const q = foto(), a = ant || q, m = (n) => mezcla(a[n], q[n], k), te = m('tiembla') * 0.16, t = ve.s;
      if (tunel && forma.mira) { const c = forma.mira(ve, aspecto), y = Math.sin(t * 47) * te; return { ...c, pos: c.pos.map((x, i) => x + c.arriba[i] * y) }; }
      if (tunel) { const c = forma.curva(Math.max(0, ve.d - 7.5)), f = forma.curva(ve.d + 9), h = 3.1 + ve.alto * 0.35, r = [c.t[1] * c.n[2] - c.t[2] * c.n[1], c.t[2] * c.n[0] - c.t[0] * c.n[2], c.t[0] * c.n[1] - c.t[1] * c.n[0]]; return { pos: c.p.map((x, i) => x + c.n[i] * h + r[i] * ve.lado * 0.6), target: f.p.map((x, i) => x + f.n[i] * (1.2 + ve.alto * 0.5)), arriba: c.n, fov: m('fov'), near: 0.2, far: 6000 }; }
      const g = a.rumbo + corto(q.rumbo - a.rumbo) * k, l = m('lejos'), yy = m('y'), pos = [ve.pos[0] - Math.sin(g) * l, yy + 2.9 + Math.sin(t * 47) * te, ve.pos[2] - Math.cos(g) * l];
      const s = forma.suelo(pos[0], pos[2], pos[1] + 1); if (Number.isFinite(s)) pos[1] = Math.max(pos[1], s + 0.7);
      return { pos, target: [ve.pos[0] + Math.sin(g) * 2.2, yy + 1.45 + (ve.pos[1] - yy) * 0.35 + Math.sin(t * 61) * te, ve.pos[2] + Math.cos(g) * 2.2], fov: m('fov'), near: 0.2, far: 6000 };
    },
  }; return yo;
}
