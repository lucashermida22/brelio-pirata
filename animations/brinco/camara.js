// Cámara detrás de Brinco. En prado y casa se coloca sola a su espalda; en la carrera va pegada a la curva.
//   const c = creaCamara(partida);  c.paso();  una vez por paso de la partida;  c.vista(ve, k, ancho / alto)  → { pos, target, fov, near, far }
import { PASO, sitio } from './carrera.js';
const RADIO = 4, corto = (a) => Math.atan2(Math.sin(a), Math.cos(a)), mezcla = (a, b, k) => a + (b - a) * k, cerca = (s) => 1 - Math.exp(-PASO / s);
// Liado, Brinco da vueltas por el costado de la gigante: se mira desde ese mismo costado, y en un pasillo, desde más cerca
const deLado = (forma, c, l) => { const s = l < 0 ? -1 : 1, cabe = cerrado(forma, c.d) ? 6.4 : 11; return { pos: sitio(forma, c.d + 1, s * cabe, 4.6 + c.y), target: sitio(forma, c.d + 0.4, 0, 3.9 + c.y), fov: cabe < 8 ? 82 : 58 }; };
// Las tomas de la carrera: de cara al empezar, para ver caer a la gigante; de lado cuando lo lía; y detrás todo lo demás
function toma(ve, forma, m, aspecto) {
  const c = ve.caza, pie = aspecto < 1 ? 1.3 : 1, o = { near: 0.2, far: 6000 }, d = ve.d, l = ve.lado;
  if (c && ve.s < 1.35 && forma.id === 'prado') return { ...o, toma: 'cara', pos: sitio(forma, d + 8.5, 2.6, 1.5), target: sitio(forma, d - 9, -0.6, 3.6), arriba: [0, 1, 0], fov: 62 * pie };
  if (ve.estado === 'liado') { const q = deLado(forma, c, l); return { ...o, toma: 'lado', ...q, arriba: [0, 1, 0], fov: q.fov * pie }; }
  if (forma.mira) return { toma: 'suya', ...forma.mira({ ...ve, lado: m('ladoP') }, aspecto) };
  const atras = m('lejos') * pie, y = m('y'), vol = Math.max(y * 0.8, y - 1.2), a = forma.curva(d - atras), pos = sitio(forma, d - atras, m('ladoP') * 0.72, 3 + vol), s = forma.piso?.(Math.max(0, d - atras), m('ladoP') * 0.72, y + 1.6); if (Number.isFinite(s) && y + 2 < s) pos[1] += s - y - 1.6;
  return { ...o, toma: 'detras', pos, target: sitio(forma, d + 9, m('ladoT') * 0.62 + m('derra') * 0.8, 0.9 + Math.max(y * 0.84, y - 1)), arriba: a.n, fov: Math.min(96, m('fov') * pie) };
}
// Vistas: trozos del tramo donde la cámara se abre y mira a algo grande, sin perder a Brinco ni lo que viene. En la forma:
//   vistas: [{ de, a, mira: [x, y, z], atras: 7, sube: 4, peso: 0.6, fov: 10, funde: 14 }]      metros de carrera; mira, un punto del mundo; atras y sube, metros de más; peso, de 0 a 1; funde, metros de entrada y de salida; gira, cuánto puede irse Brinco hacia el borde, de 0 a 1
const menos = (a, b) => a.map((x, i) => x - b[i]), punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], uno = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, suave = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
function abre(o, ve, forma, aspecto) {
  if (o.toma !== 'detras' && o.toma !== 'suya') return o;
  for (const q of forma.vistas || []) {
    const f = q.funde ?? 14, k = suave((ve.d - q.de) / f) * suave((q.a - ve.d) / f); if (!k) continue;
    const c = forma.curva(ve.d), pos = o.pos.map((x, i) => x + (o.arriba?.[i] ?? 0) * (q.sube ?? 4) * k - c.t[i] * (q.atras ?? 7) * k), fov = Math.min(100, o.fov + (q.fov ?? 10) * k);
    // hacia dónde: entre la pista y lo que se enseña, pero nunca tan de lado que Brinco se salga del cuadro
    const pista = uno(menos(sitio(forma, ve.d + 7, ve.lado * 0.5, 1), pos)), alli = uno(menos(q.mira, pos)), w = (q.peso ?? 0.6) * k, dir = uno(pista.map((x, i) => x * (1 - w) + alli[i] * w)), medio = Math.atan(Math.tan((fov * Math.PI) / 360) * Math.min(1, aspecto)), tope = medio * (q.gira ?? 0.62), an = Math.acos(Math.min(1, punto(pista, dir)));
    const va = an > tope ? uno(pista.map((x, i) => x * Math.sin(an - tope) + dir[i] * Math.sin(tope))) : dir, base = uno(menos(o.target, pos)), fin = uno(base.map((x, i) => x * (1 - k) + va[i] * k)); return { ...o, pos, target: pos.map((x, i) => x + fin[i] * 20), fov };
  }
  return o;
}
// Nada tapa a Brinco. Al aire libre, si la gigante se mete entre la cámara y él, la cámara sube y se abre hasta verlo por encima de ella.
// Donde no se puede subir (bajo techo) o se está mirando algo grande (una vista), es la gigante la que se pinta detrás de la cámara. Solo cambia dónde se ve: la persecución es la misma.
const HOLGURA = 0.5, ALTO = 1.4, CUERPO = [[-1.2, 0.4], [-1.2, 2.4], [0, 3], [1, 0.4], [1, 2.4]], hondo = (forma, d) => (forma.techo ? Math.min(forma.techo(d), forma.techo(d - 8)) : 1e3);
const cerrado = (forma, d) => 1 - suave((hondo(forma, d) - 9) / 6), enVista = (forma, d) => (forma.vistas || []).reduce((m, q) => { const f = q.funde ?? 14; return Math.max(m, suave((2 * (d - q.de)) / f) * suave((2 * (q.a - d)) / f)); }, 0);
/** Cuánto hay de un punto al trozo de recta que va de a a b */
export const separa = (c, a, b) => { const u = menos(b, a), k = Math.min(1, Math.max(0, punto(menos(c, a), u) / (punto(u, u) || 1))); return Math.hypot(...c.map((x, i) => x - a[i] - u[i] * k)); };
export const cuerpoDe = (forma, ve) => { const c = forma.curva(ve.d); return CUERPO.map(([z, y]) => ve.pos.map((x, i) => x + c.t[i] * z + c.n[i] * y)); };
// Al caer por un hueco, o al pasar por el suelo con una rampa alta a la espalda, también se mira desde arriba
const hoyo = (forma, e) => { let m = 0.6 * suave((-0.6 - e.alto) / 3); for (const r of forma.rampas || []) { const z = r.d1 ?? r.d, h = r.h1 ?? r.alto, x = e.d - z; if (x > -1 && x < 7 && h > 1.4 && e.alto < h * 0.7 && Math.abs(e.lado - (r.lado || 0)) < (r.medio ?? 9) + 1) m = Math.max(m, 0.62 * (1 - suave((x - 4) / 3))); } return m; };
function sinTapar(o, ve, forma, alza = 0) {
  const c = ve.caza; if (o.toma === 'lado' || o.toma === 'cara' || (!c && !alza)) return { o, u: 0 };
  const q = forma.curva(ve.d), r = [q.t[1] * q.n[2] - q.t[2] * q.n[1], q.t[2] * q.n[0] - q.t[0] * q.n[2], q.t[0] * q.n[1] - q.t[1] * q.n[0]], C = ve.pos.map((x, i) => x + q.n[i] * ALTO), v = menos(o.pos, C), z = -punto(v, q.t), y = punto(v, q.n), x = punto(v, r);
  const techo = cerrado(forma, ve.d), w = Math.max(techo, enVista(forma, ve.d)), fondo = c && Math.min(c.d, ve.d - z - RADIO - 3); let d = c ? c.d + (fondo - c.d) * w : 0, bola; const lleva = (q) => { d = q; bola = !c || q === c.d ? c?.pos : sitio(forma, q, 0, RADIO + c.y); }; if (c) lleva(d);
  const D = Math.hypot(z, y), a0 = Math.atan2(y, z), a1 = 1.42, partes = cuerpoDe(forma, ve), en = (u) => { const a = a0 + (a1 - a0) * u, l = D + (Math.max(D, 11.5) - D) * u; return C.map((p, i) => p - q.t[i] * Math.cos(a) * l + q.n[i] * Math.sin(a) * l + r[i] * x * (1 - u)); };
  const libre = (u) => { if (!c) return true; const p = en(u); return separa(bola, p, p) > RADIO + 1 && partes.every((b) => separa(bola, p, b) > RADIO + HOLGURA * 0.4); };
  const justo = (vale) => { let a = 0, b = 0; while (b < 1 && !vale(b)) { a = b; b = Math.min(1, b + 0.04); } for (let i = 0; b && i < 6; i++) { const m = (a + b) / 2; if (vale(m)) b = m; else a = m; } return b; };
  // sube antes de que la alcance, para llegar arriba sin tirones: cuánto haría falta si la gigante ya la tocara, según lo que le queda
  const toca = ve.d - z - RADIO - 1, d0 = d; let u = justo(libre); if (c && d < toca) { lleva(toca + 1.6); u = Math.max(u, justo(libre) * suave(1 - (toca - d0) / 7) * (1 - w)); lleva(d0); }
  const va = alza; if (!libre(va)) justo((k) => { lleva(d0 + (fondo - d0) * k); return libre(va); });      // viene por el aire, por encima de Brinco: subir no basta, o no da tiempo, y se queda atrás
  if (!va) return { o, u, bola: c && { d, pos: bola } };
  const pos = en(va), k = suave(va * 1.6), alla = sitio(forma, ve.d + 5.5, ve.lado * 0.7, 1 + ve.alto * 0.7); return { o: { ...o, pos, target: o.target.map((p, i) => p + (alla[i] - p) * k), fov: Math.min(100, o.fov + 12 * k) }, u, bola: c && { d, pos: bola } };
}
// ---- de paseo ----
// Para no marear: horizonte siempre recto, campo de visión fijo, nada tiembla ni se tumba, y la cámara va más atrás y llega a los sitios despacio.
// Lo que se suaviza es dónde está respecto a la pista, no respecto a Brinco: así ni sus saltos ni sus quiebros mueven el cuadro de golpe.
const ARRIBA = [0, 1, 0], lim = (x, a, b) => Math.min(b, Math.max(a, x)), media = (forma, l) => l.map((d) => forma.curva(d)).reduce((a, c) => ({ p: a.p.map((x, i) => x + c.p[i] / l.length), n: a.n.map((x, i) => x + c.n[i] / l.length) }), { p: [0, 0, 0], n: [0, 0, 0] });
const cruza = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function calmada(e, forma, lado, y) {
  const d = e.d, tapa = cerrado(forma, d), atras = mezcla(9.5, 7.5, tapa), c = media(forma, [d - atras - 3, d - atras, d - atras + 3]), n = uno(c.n), r = cruza(forma.curva(d - atras).t, n), encima = [d - 7, d - 3, d].some((x) => { const h = forma.piso?.(Math.max(0, x), lado, 1e3); return h > y + 2 && h > 2.5 && forma.piso(Math.max(0, x), lado, y + 0.5) < h - 2; }), alto = (encima ? 1.9 : mezcla(4.4, 3.4, tapa)) + Math.max(0, y) * 0.85;      // encima: va por debajo de un tejado, y la cámara también
  const m = media(forma, [d + 5, d + 9, d + 13]), nm = uno(m.n), rm = cruza(forma.curva(d + 9).t, nm); let o = { toma: 'detras', arriba: ARRIBA, fov: 60, pos: c.p.map((x, i) => x + n[i] * alto + r[i] * lado * 0.5), target: m.p.map((x, i) => x + nm[i] * (1.2 + Math.max(y, -1) * 0.85) + rm[i] * lado * 0.45) };
  const v = abre(o, e, forma, 16 / 9); o = { ...o, pos: v.pos, target: v.target, fov: 60 + (v.fov - 60) * 0.8 };
  // un rizo se mira de lado y de lejos, entero, en vez de darse la vuelta con él
  for (const q of forma.rizos || []) { const k = suave((d - q.de + 34) / 40) * suave((q.a + 26 - d) / 40); if (!k) continue; const aqui = sitio(forma, d, 0, 1); o = { ...o, pos: o.pos.map((x, i) => mezcla(x, q.pos[i], k)), target: o.target.map((x, i) => mezcla(x, q.centro[i] + (aqui[i] - q.centro[i]) * 0.55, k)) }; }
  return o;
}
function creaCalmada({ e, forma }) {
  let ladoL = e.lado || 0, y = Math.max(0, e.alto), q = null, ant = null, corte = false, dAnt = e.d, signo = 1;
  const rel = (o) => { const p = sitio(forma, e.d), f = uno(menos(o.target, o.pos)); return { pos: menos(o.pos, p), dir: f, fov: o.fov }; };
  // en un salto alto el cuadro se inclina lo justo para que Brinco no se salga; si se cae por un hueco no se le sigue, que vuelve enseguida
  const alcanza = (o) => { const p = q ? q.pos : o.pos, b = sitio(forma, e.d), el = uno([0, 1, 2].map((i) => e.pos[i] - b[i] + e.arriba[i] * 1.2 - p[i])), alza = Math.asin(o.dir[1]), sobra = Math.asin(el[1]) - alza; if (Math.abs(sobra) <= 0.3 || e.alto < -1) return o; const a = lim(alza + sobra - Math.sign(sobra) * 0.3, -1.3, 1.3), l = Math.hypot(o.dir[0], o.dir[2]) || 1; return { ...o, dir: [(o.dir[0] / l) * Math.cos(a), Math.sin(a), (o.dir[2] / l) * Math.cos(a)] }; };
  const yo = {
    get rumbo() { return e.giro; }, golpe() {},
    /** 1 si la derecha de la pista cae a la derecha de la pantalla, -1 si está del revés: A y D son siempre los lados de la pantalla */
    get signo() { return signo; },
    paso() {
      const salto = Math.abs(e.d - dAnt) > 1.2; dAnt = e.d; ladoL = mezcla(ladoL, e.lado, cerca(0.22)); y = salto ? Math.max(0, e.alto) : mezcla(y, e.alto, cerca(0.2));
      const o = alcanza(rel(calmada(e, forma, ladoL, y))), k = cerca(0.22); ant = q; if (!q || salto) { q = o; ant = o; corte = !!salto; } else q = { pos: q.pos.map((x, i) => mezcla(x, o.pos[i], k)), dir: uno(q.dir.map((x, i) => mezcla(x, o.dir[i], k))), fov: mezcla(q.fov, o.fov, k) };
      const c = forma.curva(e.d), s = punto(cruza(c.t, c.n), uno(cruza(q.dir, ARRIBA))); if (Math.abs(s) > 0.3) signo = Math.sign(s);
    },
    vista(ve, k = 1, aspecto = 16 / 9) {
      if (!q) yo.paso(); const m = (n) => ant[n].map((x, i) => mezcla(x, q[n][i], k)), p = sitio(forma, ve.d), pos = m('pos').map((x, i) => x + p[i]), dir = uno(m('dir')), s = forma.piso?.(Math.max(0, ve.d - 9), ladoL * 0.5, ve.alto + 1.6), c = corte; corte = false;
      if (Number.isFinite(s) && s > 0.5) { const a = forma.curva(ve.d - 9), h = punto(menos(pos, a.p), a.n), falta = s + 1.2 - h; if (falta > 0 && s < 8) pos.forEach((x, i) => { pos[i] = x + a.n[i] * falta; }); }
      return { toma: 'detras', near: 0.2, far: 6000, pos, target: pos.map((x, i) => x + dir[i] * 20), arriba: ARRIBA, fov: mezcla(ant.fov, q.fov, k) * (aspecto < 1 ? 1.3 : 1), corte: c, obturador: 0 };
    },
  }; return yo;
}
export function creaCamara(p) {
  if (p.e.calma) return creaCalmada(p);
  const { e, forma } = p, carrera = !!forma.curva; let desde = null; let rumbo = e.giro, y = forma.curva ? e.alto : e.pos[1], lejos = 6.4, fov = 52, ant = null, tiembla = 0, alza = 0, ladoP = e.lado || 0, ladoT = ladoP, derra = 0, tira = 0, dAnt = e.d, vuela = false, corta = true;
  const foto = () => ({ rumbo, y, lejos, fov, tiembla, alza, ladoP, ladoT, derra, tira }), yo = {
    get rumbo() { return rumbo; }, golpe(f) { tiembla = Math.max(tiembla, f); },
    paso() {
      ant = foto(); tiembla *= 0.88; if (e.caza && e.s > 0.6 && e.caza.y < 0.3) tiembla = Math.max(tiembla, Math.min(0.5, Math.max(0, 11 - e.caza.lejos) * 0.05));      // el suelo tiembla cuando viene cerca
      if (carrera) { ladoP = mezcla(ladoP, e.lado, cerca(0.09)); ladoT = mezcla(ladoT, e.lado, cerca(0.05)); derra = mezcla(derra, e.derrapa || 0, cerca(0.12)); tira = mezcla(tira, e.turbo > 0 ? 6 : 0, cerca(e.turbo > 0 ? 0.12 : 0.5)); fov = mezcla(fov, 56 + Math.max(0, e.rapidez - 14) * 1.25, cerca(0.3)); lejos = mezcla(lejos, 6.6 + (e.turbo > 0 ? 1.6 : 0) + Math.min(2.4, Math.max(0, e.alto) * 0.3), cerca(0.3)); { const a = Math.max(e.alto, -1.5); y = Math.abs(e.d - dAnt) > 1.2 ? a : mezcla(y, a, cerca(0.09)); vuela = Math.abs(e.d - dAnt) > 1.2; dAnt = e.d; } const q = foto(), o = abre(toma(e, forma, (n) => q[n], 16 / 9), e, forma, 16 / 9), libra = o.toma === 'lado' || o.toma === 'cara', p = Math.max(e.caza && !libra ? sinTapar(o, e, forma).u : 0, hoyo(forma, e) * (1 - cerrado(forma, e.d)));
        alza = corta ? p : p > alza ? Math.min(p, alza + PASO * 2.4) : Math.max(p, alza - PASO * 0.7); corta = libra; return; }
      const giro = corto(e.giro - rumbo), v = Math.min(1, e.rapidez / 9); if (Math.abs(giro) < 2.5) rumbo = corto(rumbo + giro * cerca(0.75) * v);      // si viene de cara, la cámara no se da la vuelta
      y = mezcla(y, e.pos[1], cerca(e.suelo ? 0.12 : 0.32)); lejos = mezcla(lejos, 6.4 + v * 1.4 + (e.suelo ? 0 : e.salto * 2.4) - e.muelle * 1.2, cerca(0.3)); fov = mezcla(fov, 52 + v * 8, cerca(0.35));
    },
    vista(ve, k = 1, aspecto = 16 / 9) {
      const q = foto(), a = ant || q, m = (n) => mezcla(a[n], q[n], k), te = m('tiembla') * 0.16, t = ve.s;
      if (carrera) {
        const { o, bola } = sinTapar(abre(toma(ve, forma, m, aspecto), ve, forma, aspecto), ve, forma, m('alza')), b = Math.sin(t * 47) * te, de = o.toma === 'lado' || o.toma === 'cara' ? 0 : 1; if (de) { const w = m('derra') * 0.052, f = uno(menos(o.target, o.pos)), n = o.arriba; o.fov = Math.min(102, o.fov + m('tira')); if (w) o.arriba = n.map((x, i) => x + w * (f[(i + 1) % 3] * n[(i + 2) % 3] - f[(i + 2) % 3] * n[(i + 1) % 3])); }      // con turbo se abre; al derrapar se tumba tres grados
        if (vuela) { o.corte = true; vuela = false; } if (o.toma !== desde) { o.corte = desde !== null; desde = o.toma; } if (bola) Object.assign(ve.caza, bola); return { ...o, pos: o.pos.map((x, i) => x + (o.arriba?.[i] ?? 0) * b) };
      }
      const g = a.rumbo + corto(q.rumbo - a.rumbo) * k, l = m('lejos'), yy = m('y'), pos = [ve.pos[0] - Math.sin(g) * l, yy + 2.9 + Math.sin(t * 47) * te, ve.pos[2] - Math.cos(g) * l];
      const s = forma.suelo(pos[0], pos[2], pos[1] + 1); if (Number.isFinite(s)) pos[1] = Math.max(pos[1], s + 0.7);
      return { pos, target: [ve.pos[0] + Math.sin(g) * 2.2, yy + 1.45 + (ve.pos[1] - yy) * 0.35 + Math.sin(t * 61) * te, ve.pos[2] + Math.cos(g) * 2.2], fov: m('fov'), near: 0.2, far: 6000 };
    },
  }; return yo;
}
