// El camino de un tramo de cubos: una curva por puntos, medida en metros, y lo que se pisa encima. Sin gráfica: lo usan la partida (forma.js), el terreno (para no plantar encima) y el dibujo (vivos.js).
const resta = (a, b) => a.map((x, i) => x - b[i]), punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norma = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const PASO = 0.5;
/** puntos: [[x, y, z], …]. peralte: cuánto se tumba en las curvas */
export function creaPista(puntos, { peralte = 6 } = {}) {
  const P = [puntos[0].map((x, i) => 2 * x - puntos[1][i]), ...puntos, puntos.at(-1).map((x, i) => 2 * x - puntos.at(-2)[i])], fino = [];
  for (let i = 1; i < P.length - 2; i++) {      // Catmull-Rom repartida según la distancia entre puntos: no hace bucles
    const [a, b, c, d] = [P[i - 1], P[i], P[i + 1], P[i + 2]], u = (p, q) => Math.sqrt(Math.hypot(...resta(p, q))), t1 = u(a, b), t2 = t1 + u(b, c), t3 = t2 + u(c, d), m = Math.ceil(Math.hypot(...resta(c, b)) * 5);
    const l = (p, q, s, e, t) => p.map((x, j) => (x * (e - t) + q[j] * (t - s)) / (e - s));
    for (let k = 0; k < m; k++) { const t = t1 + ((t2 - t1) * k) / m, A = l(a, b, 0, t1, t), B = l(b, c, t1, t2, t), C = l(c, d, t2, t3, t); fino.push(l(l(A, B, 0, t2, t), l(B, C, t1, t3, t), t1, t2, t)); }
  }
  fino.push(P.at(-2)); const pos = [fino[0]]; let falta = PASO;
  for (let i = 1; i < fino.length; i++) { let a = fino[i - 1]; const b = fino[i]; let l = Math.hypot(...resta(b, a)); while (l >= falta) { a = a.map((x, j) => x + ((b[j] - x) * falta) / l); pos.push(a); l = Math.hypot(...resta(b, a)); falta = PASO; } falta -= l; }
  const n = pos.length, T = pos.map((_, i) => norma(resta(pos[Math.min(n - 1, i + 2)], pos[Math.max(0, i - 2)]))), giro = T.map((_, i) => { const a = T[Math.max(0, i - 8)], b = T[Math.min(n - 1, i + 8)]; return a[2] * b[0] - a[0] * b[2]; });
  const N = T.map((t, i) => { const r0 = norma(cruz(t, [0, 1, 0])), k = Math.max(-0.4, Math.min(0.4, -giro[i] * peralte * 0.1)), a = norma([0, 1, 0].map((y, j) => y + r0[j] * k)); return norma(a.map((x, j) => x - t[j] * punto(a, t))); });
  const largo = (n - 1) * PASO;
  return { largo, pos, curva(d) { const x = Math.max(0, Math.min(n - 1.001, d / PASO)), i = Math.floor(x), w = x - i, m = (L) => L[i].map((a, j) => a + (L[i + 1][j] - a) * w), k = d < 0 ? d : d > largo ? d - largo : 0, t = norma(m(T)), p = m(pos); return { p: k ? p.map((a, j) => a + t[j] * k) : p, t, n: norma(m(N)) }; },
    cerca(x, z) { let m = 1e9, y = 0; for (let i = 0; i < n; i += 3) { const d = (pos[i][0] - x) ** 2 + (pos[i][2] - z) ** 2; if (d < m) { m = d; y = pos[i][1]; } } return [Math.sqrt(m), y]; } };
}
/** Junta curva y suelo en lo que pide el contrato. huecos: [d0, d1, l0, l1]; rampas: { d, largo, alto, lado, medio }, acaban en d; altas: { d0, d1, lado, medio, h0, h1 }; techos: [d0, d1, alto], que no pasan ni Brinco ni la cámara */
export function creaForma({ pista, ancho = 4, huecos = [], rampas = [], altas = [], techos = [], cosas = [], madejas = [], ...mas }) {
  const enSitio = (o) => { const { p, t, n } = pista.curva(o.d), r = cruz(t, n); return p.map((x, i) => x + r[i] * o.lado + n[i] * o.alto); };
  const techo = (d) => { let m = 1e3; for (const [a, b, h] of techos) m = Math.min(m, h + Math.max(0, a - d, d - b) * 0.7); return m; };
  const bajo = techos.length && {
    techo,
    paso(e) { const h = techo(e.d) - 1; if (e.alto > h) { const { n } = pista.curva(e.d); e.pos = e.pos.map((x, i) => x + n[i] * (h - e.alto)); e.alto = h; } },
    mira(ve, aspecto) {
      const al = ve.alto * 0.8, l = ve.lado, v = Math.max(0, ve.rapidez - 14), d = ve.d - 6.8 - v * 0.08, en = (d, lado, alto) => enSitio({ d, lado, alto });
      return { near: 0.2, far: 6000, pos: en(d, l * 0.72, Math.min(techo(d) - 0.2, 3 + al)), target: en(ve.d + 9, l * 0.6, 1 + al), arriba: pista.curva(ve.d).n, fov: Math.min(92, (57 + v * 1.1) * (aspecto < 1 ? 1.3 : 1)) };
    },
  };
  return {
    largo: pista.largo, curva: pista.curva, punta: 18, ancho: typeof ancho === 'function' ? ancho : () => ancho, huecos, rampas, altas, cosas, trae: ['cosas', 'rampas', 'gigante'], madejas: madejas.map((m, i) => ({ color: i % 6, alto: 0.9, lado: 0, ...m })).map((m) => ({ ...m, pos: enSitio(m) })),
    piso(d, lado, alto) {
      for (const a of altas) if (d >= a.d0 && d <= a.d1 && Math.abs(lado - a.lado) <= a.medio) { const h = a.h0 + ((a.h1 - a.h0) * (d - a.d0)) / (a.d1 - a.d0); if (alto >= h - 0.7) return h; }
      for (const h of huecos) if (d > h[0] && d < h[1] && lado >= (h[2] ?? -99) && lado <= (h[3] ?? 99)) return -Infinity;
      for (const r of rampas) if (d > r.d - r.largo && d <= r.d && Math.abs(lado - (r.lado || 0)) <= (r.medio ?? 99)) return r.alto * ((d - r.d + r.largo) / r.largo) ** 1.4;
      return 0;
    }, ...bajo, ...mas,
  };
}
