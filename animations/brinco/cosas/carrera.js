// Lo que se cruza en la carrera, tejido: muros de piedras de ganchillo que revientan, ovejas y almiares que botan, tiras de turbo, aros de ovillos, rampas y tejados de fieltro.
//   const p = await creaCarrera(k, juego, forma);      forma: { curva, cosas, rampas }, como en CONTRATO.md. Vale en cualquier tramo; el que la use pone en su forma trae: ['cosas', 'rampas']
import { mult } from '../../../motor/webgpu/mates.js';
import { LANA } from '../lana.js';
import { marco } from '../piezas.js';
import { creaCosas, ponla } from './index.js';

const PIEDRA = [[0.46, 0.42, 0.46], [0.30, 0.30, 0.40], [0.62, 0.52, 0.42], [0.40, 0.44, 0.50]], CRUDO = [0.80, 0.74, 0.62], TELA = [[0.66, 0.16, 0.07], [0.80, 0.42, 0.07]], ORO = [1.5, 0.9, 0.12], ROSA = [1.4, 0.16, 0.55], PARED = [0.42, 0.34, 0.52];
const azar = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }, X = [1, 0, 0], VIVAS = 420;

export async function creaCarrera(k, juego, forma) {
  const cosas = forma.cosas || [], fijas = [], suyas = cosas.map(() => null), pon = (m, que, local, color, extra) => { fijas.push({ que, m: mult(m, local), color, ...extra }); return fijas.length - 1; };
  cosas.forEach((c, i) => {
    if (c.mueve || (c.que !== 'muro' && c.que !== 'duro' && c.que !== 'bota')) return; const m = marco(forma, c.d, c.lado, c.base || 0), de = fijas.length;
    if (c.que === 'bota') pon(m, 'almiar', ponla([0, 0, 0], azar(i) * 6, [c.medio / 1.5, (c.alto * 1.25) / 3.2, c.medio / 1.5]), [1, 1, 1]);
    else { const n = Math.max(1, Math.round(c.medio * 2 / 0.56)), f = Math.max(2, Math.round(c.alto / 0.42)); for (let y = 0; y < f; y++) for (let q = 0; q < n; q++) { const a = azar(i * 31 + y * 7 + q), u = (q + 0.5 + (y % 2 ? 0.25 : -0.25)) / n; pon(m, `piedra${(a * 3) | 0}`, ponla([(u - 0.5) * 2 * c.medio, (y + 0.45) * (c.alto / f), (azar(i + q * 3 + y) - 0.5) * 0.16], a * 6, [0.72, (0.62 * c.alto) / f / 0.42, 0.74], [X, (a - 0.5) * 0.6]), PIEDRA[(azar(a * 99) * 4) | 0]); } }
    suyas[i] = [de, fijas.length];
  });
  // rampas y tejados: tiras de fieltro cosidas una a otra; por debajo, tela hasta el suelo
  for (const r of forma.rampas || []) for (let d = r.d0, j = 0; d < r.d1 - 0.01; d += 0.62, j++) {
    const alto = (q) => (r.h0 || 0) + (r.h1 - (r.h0 || 0)) * ((Math.min(q, r.d1) - r.d0) / (r.d1 - r.d0)) ** 1.6, a = alto(d), b = alto(d + 0.62), m = marco(forma, d + 0.31, r.lado, (a + b) / 2), g = -Math.atan2(b - a, 0.62), n = Math.max(1, Math.round(r.medio * 2 / 0.9)), w = (r.medio * 2) / n;
    for (let q = 0; q < n; q++) pon(m, 'teja', ponla([(q + 0.5) * w - r.medio, -0.05, 0], 0, [w / 0.61, 1.6, 0.66 / 0.61 / Math.cos(g)], [X, g]), (r.que === 'puente' ? [CRUDO, TELA[0]] : r.que === 'tejado' ? [[0.10, 0.30, 0.50], [0.07, 0.22, 0.42]] : TELA)[(j + q) % 2]);
    if (r.que !== 'puente' && a > 0.3 && j % 2 === 0) for (const x of [-1, 1]) { const h = a + (r.que === 'tejado' ? 1.2 : 0.7); for (let y = 0; y < h; y += 1.24) pon(m, 'teja', [0, 1.24 / 0.61, 0, 0, 1.5, 0, 0, 0, 0, 0, 1.26 / 0.61, 0, x * (r.medio - 0.08), -y - 0.72, 0.31, 1], (y / 1.24 + j / 2) % 2 < 1 ? PARED : PARED.map((q) => q * 0.72)); }
  }
  const f = await creaCosas(k, { fijas, tope: VIVAS }), rotas = new Map(), golpes = new Map(); let antes = new Map(), t = 0, sAnt = 0;
  const calla = juego.oye?.((e) => { if (e.que === 'rompe') { const v = juego.ve.vel || [0, 0, 18]; rotas.set(e.i, { t: 0, v: [...v], de: [...juego.ve.pos] }); } if (e.que === 'bota' || e.que === 'choca') golpes.set(e.i, 0); });
  return {
    nombre: 'carrera', cosas: f,
    prepara(q) {
      const ve = juego.ve, dt = Math.min(q.dt, 0.05), l = [], ahora = new Map(), D = ve.d ?? 0; t += dt; if (ve.s < sAnt - 0.5) { rotas.clear(); golpes.clear(); } sAnt = ve.s;
      const viva = (clave, que, m, color) => { if (l.length >= VIVAS) return; l.push({ que, m, color, antes: (!q.corte && antes.get(clave)) || m, capa: 1, azar: azar(clave.length + clave.charCodeAt(1)) }); ahora.set(clave, m); };
      for (const m of [rotas, golpes]) for (const [i, x] of m) if (typeof x === 'number') { if (x > 0.9) m.delete(i); else m.set(i, x + dt); } else x.t += dt;
      cosas.forEach((c, i) => {
        const x = c.d - D, s = suyas[i], usada = !!juego.gastada?.(i), g = golpes.get(i), muelle = g === undefined ? 0 : Math.exp(-g * 5) * Math.cos(g * 19) * 0.42;
        if (s) {
          const mueve = c.que === 'bota' ? g !== undefined : usada; for (let j = s[0]; j < s[1]; j++) f.quita(j, mueve); if (!mueve || x < -30 || x > 160) return;
          if (c.que === 'bota') { const o = fijas[s[0]]; viva(`b${i}`, o.que, mult(o.m, ponla([0, 0, 0], 0, [1 + muelle * 0.5, 1 - muelle, 1 + muelle * 0.5])), o.color); return; }
          const r = rotas.get(i); if (!r || r.t > 1.6) return;
          for (let j = s[0]; j < s[1]; j++) {      // cada piedra sale despedida hacia delante y a los lados, da tumbos y bota una vez
            const o = fijas[j], p = [o.m[12], o.m[13], o.m[14]], a = azar(j), b = azar(j + 500), e = azar(j + 900), T = r.t, d0 = p.map((z, w) => z - r.de[w]), h = Math.hypot(d0[0], d0[2]) || 1, vx = r.v[0] * (0.45 + 0.5 * a) + (d0[0] / h) * (1 + 4 * b) + (b - 0.5) * 6, vz = r.v[2] * (0.45 + 0.5 * a) + (d0[2] / h) * (1 + 3 * e), v0 = 4 + 7 * e, su = -(r.v[2] ? 0.10 : 0) * r.v[2] * T; let y = v0 * T - 11 * T * T; if (y < su - 0.3) { const T1 = (v0 + Math.sqrt(v0 * v0 + 13)) / 22, T2 = Math.max(0, T - T1); y = su - 0.3 + Math.max(0, v0 * 0.45 * T2 - 11 * T2 * T2); }
            const m = mult(ponla([p[0] + vx * T, p[1] + y, p[2] + vz * T], 0, 1 - 0.95 * Math.max(0, (T - 1.2) / 0.4), [[a - 0.5, 0.2, e - 0.5].map((z, _, w) => z / Math.hypot(...w)), T * (6 + 10 * b)]), [...o.m.slice(0, 12), 0, 0, 0, 1]); viva(`r${j}`, o.que, m, o.color);
          }
          return;
        }
        if (x < -16 || x > 150) return;
        if (c.que === 'oveja') {
          const lado = c.mueve ? c.mueve(ve.s) : c.lado, v = c.mueve ? c.mueve(ve.s + 0.05) - c.mueve(ve.s) : 0, cerca = Math.max(0, 1 - Math.abs(x) / 24), an = v ? 1 : 0.25 + 0.75 * cerca, fa = ve.s * (v ? 7 : 5 + 3 * cerca) + i * 1.7, sa = Math.abs(Math.sin(fa)) * 0.26 * an, pi = Math.cos(fa) * 0.06 * an, giro = v ? Math.sign(v) * 1.45 : Math.sin(i * 9) * 0.9 + 3.1 + Math.sin(ve.s * 0.7 + i) * 0.25;
          viva(`o${i}`, 'oveja', mult(marco(forma, c.d, lado, c.base || 0), ponla([0, sa * (1 - Math.abs(muelle)), 0], giro, [(1 - pi * 0.6) + muelle * 0.45, 1 + pi - muelle, (1 - pi * 0.6) + muelle * 0.45], [X, 0.10 * Math.cos(fa * 1) * an])), [CRUDO, [0.85, 0.62, 0.60], [0.60, 0.70, 0.82]][i % 3]);
        } else if (c.que === 'turbo') { const m = marco(forma, c.d, c.lado, c.base || 0); for (let j = 0; j < 4; j++) for (const w of [-1, 1]) viva(`t${i}.${j}.${w}`, 'teja', mult(m, ponla([w * c.medio * 0.46, 0.07 + 0.05 * Math.max(0, Math.sin(ve.s * 9 - j * 1.3)), (j - 1.5) * 1.05], w * 0.75, [(c.medio * 1.15) / 0.61, 1.4, 0.62])), (j + Math.floor(ve.s * 8)) & 1 ? ORO : ROSA); }
        else if (c.que === 'aro' && !(usada && x < 0)) { const m = marco(forma, c.d, c.lado, c.alto), n = 18; for (let j = 0; j < n; j++) { const a = (j / n) * 2 * Math.PI + ve.s * 0.9; viva(`a${i}.${j}`, 'ovillo', mult(m, ponla([Math.cos(a) * c.medio, Math.sin(a) * c.medio, 0], a * 2, (2 * Math.PI * c.medio) / n * 1.08, [X, ve.s * 2 + j])), LANA[j % 6].map((z) => z * 1.15)); } }
      });
      antes = ahora; f.pon(l); f.prepara(q);
    },
    fuera() { calla?.(); }, sombra(q) { f.sombra(q); }, opaco(q, x) { f.opaco(q, x); },
  };
}
