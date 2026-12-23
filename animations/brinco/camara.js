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
// Vistas: trozos del tramo donde la cámara se abre y mira a algo grande, sin perder a Brinco ni lo que viene. En la forma:
//   vistas: [{ de, a, mira: [x, y, z], atras: 7, sube: 4, peso: 0.6, fov: 10, funde: 14 }]      metros de carrera; mira, un punto del mundo; atras y sube, metros de más; peso, de 0 a 1; funde, metros de entrada y de salida
const menos = (a, b) => a.map((x, i) => x - b[i]), punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], uno = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, suave = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
function abre(o, ve, forma, aspecto) {
  if (o.toma !== 'detras' && o.toma !== 'suya') return o;
  for (const q of forma.vistas || []) {
    const f = q.funde ?? 14, k = suave((ve.d - q.de) / f) * suave((q.a - ve.d) / f); if (!k) continue;
    const c = forma.curva(ve.d), pos = o.pos.map((x, i) => x + (o.arriba?.[i] ?? 0) * (q.sube ?? 4) * k - c.t[i] * (q.atras ?? 7) * k), fov = Math.min(100, o.fov + (q.fov ?? 10) * k);
    // hacia dónde: entre la pista y lo que se enseña, pero nunca tan de lado que Brinco se salga del cuadro
    const pista = uno(menos(sitio(forma, ve.d + 7, ve.lado * 0.5, 1), pos)), alli = uno(menos(q.mira, pos)), w = (q.peso ?? 0.6) * k, dir = uno(pista.map((x, i) => x * (1 - w) + alli[i] * w)), medio = Math.atan(Math.tan((fov * Math.PI) / 360) * Math.min(1, aspecto)), tope = medio * 0.62, an = Math.acos(Math.min(1, punto(pista, dir)));
    const va = an > tope ? uno(pista.map((x, i) => x * Math.sin(an - tope) + dir[i] * Math.sin(tope))) : dir, base = uno(menos(o.target, pos)), fin = uno(base.map((x, i) => x * (1 - k) + va[i] * k)); return { ...o, pos, target: pos.map((x, i) => x + fin[i] * 20), fov };
  }
  return o;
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
        const o = abre(toma(ve, forma, m, aspecto), ve, forma, aspecto), b = Math.sin(t * 47) * te; if (o.toma !== desde) { o.corte = desde !== null; desde = o.toma; } return { ...o, pos: o.pos.map((x, i) => x + (o.arriba?.[i] ?? 0) * b) };
      }
      const g = a.rumbo + corto(q.rumbo - a.rumbo) * k, l = m('lejos'), yy = m('y'), pos = [ve.pos[0] - Math.sin(g) * l, yy + 2.9 + Math.sin(t * 47) * te, ve.pos[2] - Math.cos(g) * l];
      const s = forma.suelo(pos[0], pos[2], pos[1] + 1); if (Number.isFinite(s)) pos[1] = Math.max(pos[1], s + 0.7);
      return { pos, target: [ve.pos[0] + Math.sin(g) * 2.2, yy + 1.45 + (ve.pos[1] - yy) * 0.35 + Math.sin(t * 61) * te, ve.pos[2] + Math.cos(g) * 2.2], fov: m('fov'), near: 0.2, far: 6000 };
    },
  }; return yo;
}
