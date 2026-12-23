// Lo que se mueve hecho de cajas: la oveja, los cubos del suelo que se hunde, las gotas, el balón y la hierba.
import { CARAS, HIERBA, azar, GRANDE } from './mundo.js';
import { CAPAS as T } from './texturas.js';
import { CAJAS } from './bloques.wgsl.js';
import { OVEJA, ROTURAS, SALE, VISTOS } from './guion.js';
const F = 36, TOPE = 4200;

// matriz de 3 × 4 por filas: giro (y, x, z) y sitio
const giro = (y, x = 0, z = 0) => { const a = Math.cos(y), b = Math.sin(y), c = Math.cos(x), d = Math.sin(x), e = Math.cos(z), f = Math.sin(z); return [a * e + b * d * f, -a * f + b * d * e, b * c, c * f, c * e, -d, -b * e + a * d * f, b * f + a * d * e, a * c]; };
const M = (g, p) => [g[0], g[1], g[2], p[0], g[3], g[4], g[5], p[1], g[6], g[7], g[8], p[2]];
const por = (a, b) => { const r = new Array(12); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) r[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0); return r; };
const suave = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** Huesos de la oveja en el segundo t: tranquila, mastica y sigue al dragón con la cabeza. */
function oveja(t, pon) {
  const { pos, mira } = OVEJA, rumbo = Math.atan2(mira[0] - pos[0], mira[2] - pos[2]) + 0.42, res = Math.sin(t * 2.1) * 0.012, susto = suave(0.7, 0.85, t) * (1 - suave(0.85, 1.2, t));
  const cu = M(giro(rumbo), [pos[0], pos[1] + susto * 0.28, pos[2]]), caja = (base, c, s, capas, orig = [0, 0, 0]) => pon(por(base, [s[0], 0, 0, c[0], 0, s[1], 0, c[1], 0, 0, s[2], c[2]]), orig, s, capas);
  const lana = [T.lana, T.lana, T.lana, T.lana];
  caja(cu, [0, 1.12 + res, -0.05], [1.06, 0.98 + res * 2, 1.5], lana); caja(cu, [0, 1.16 + res, -0.86], [0.3, 0.3, 0.16], lana, [0.3, 0.2, 0]);
  for (const [x, z] of [[-0.3, 0.42], [0.3, 0.42], [-0.3, -0.52], [0.3, -0.52]]) { caja(cu, [x, 0.52, z], [0.38, 0.36, 0.38], lana, [0.4, 0, 0.1]); caja(cu, [x, 0.24, z], [0.25, 0.3, 0.25], [T.piel, T.piel, T.piel, T.piel]); caja(cu, [x, 0.06, z], [0.27, 0.12, 0.27], [T.pezuna, T.pezuna, T.pezuna, T.pezuna]); }
  // la cabeza: mira arriba, a los ojos, y ladea cuando el dragón ladea
  const alto = 0.34 * suave(1.2, 2.2, t), lado = -0.42 + 0.1 * Math.sin(t * 0.7), ladea = 0.38 * (suave(5, 5.35, t) - suave(6.4, 6.8, t)), masca = Math.sin(t * 7.5) * suave(2.4, 2.8, t) * (1 - suave(3.4, 3.6, t));
  const cab = por(cu, M(giro(lado, -alto, ladea), [0, 1.52 + res, 0.7]));
  caja(cab, [0, 0.12, 0.3], [0.62, 0.6, 0.62], [T.piel, T.piel, T.piel, T.cara]); caja(cab, [0, 0.2, 0.17], [0.76, 0.7, 0.5], lana, [0.1, 0.1, 0]); caja(cab, [0.02, 0.6, 0.22], [0.44, 0.16, 0.42], lana, [0.2, 0, 0.3]); caja(cab, [-0.06, 0.72, 0.28], [0.2, 0.12, 0.2], lana);
  for (const s of [-1, 1]) caja(por(cab, M(giro(0, 0, s * (-0.35 + 0.1 * Math.sin(t * 3 + s))), [s * 0.36, 0.2, 0.2])), [s * 0.14, 0, 0], [0.3, 0.1, 0.2], [T.piel, T.piel, T.piel, T.piel]);
  caja(cab, [masca * 0.05, -0.2 - Math.abs(masca) * 0.03, 0.38], [0.36, 0.1, 0.44], [T.piel, T.piel, T.piel, T.piel]);
}

/** El balón: cubo de 1 m. Provisional, hasta que llegue plano.balon.pos. */
function balon(t, pon) {
  const t0 = SALE + 0.1, e = Math.max(0, t - t0), fin = [3.6, 11.4], k = Math.min(1, e / 2.6); if (t < t0) return;
  const bote = [[0, 1.5, 0, 6.2], [1.5, 2.15, 0, 1.15], [2.15, 2.55, 0, 0.4]]; let y = 0; for (const [a, b, , h] of bote) if (e >= a && e < b) { const q = (e - a) / (b - a); y = 4 * h * q * (1 - q); }
  const s = e < 0.4 ? -1.5 * (1 - e / 0.4) : 0; pon(por(M(giro(0.5 + k * 1.8, k * Math.PI * 2, 0), [fin[0] * k, 1.5 + y + s, 2 + (fin[1] - 2) * k]), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]), [0, 0, 0], [1, 1, 1], [T.balon, T.balon, T.balon, T.balon], 99);
}

const GOTAS = Array.from({ length: 1500 }, (_, i) => { const a = azar(i, 1) * 6.2832, r = 1.6 + azar(i, 2) * 4.6, v = 2 + azar(i, 3) ** 2 * 12, o = 0.8 + azar(i, 4) * 4.6, l = 0.07 + azar(i, 5) ** 3 * 0.36; return { i, t: SALE + 0.05 + azar(i, 6) ** 1.5 * 1.1, p: [Math.cos(a) * r, Math.sin(a) * r], v: [Math.cos(a) * o, v * (1 - r * 0.07), Math.sin(a) * o], l, g: [azar(i, 7) * 9 - 4.5, azar(i, 8) * 9 - 4.5], f: azar(i, 9) * 6 }; });
function gotas(t, pon) {
  for (const g of GOTAS) {
    let e = t - g.t; if (e < 0 || e > 3.4) continue; let x = g.p[0] + g.v[0] * e, z = g.p[1] + g.v[2] * e, y = g.v[1] * e - 4.905 * e * e, l = g.l;
    const poza = x > -8 && x < 8 && z > -8 && z < 8, suelo = poza ? 0 : 1; if (y < suelo) { if (poza) continue; const c = (g.v[1] + Math.sqrt(Math.max(0, g.v[1] ** 2 - 19.62))) / 9.81, q = Math.max(0, e - c), v = g.v[1] * 0.28; y = suelo + l / 2 + Math.max(0, v * q - 4.905 * q * q); x = g.p[0] + g.v[0] * (c + q * 0.3); z = g.p[1] + g.v[2] * (c + q * 0.3); l *= 1 - suave(0.2, 0.9, q); if (l < 0.01) continue; e = c; }
    pon(por(M(giro(g.f + g.g[0] * e, g.g[1] * e), [x, y, z]), [l, 0, 0, 0, 0, l, 0, 0, 0, 0, l, 0]), [0, 0, 0], [1, 1, 1], [T.agua, T.agua, T.agua, T.agua], 1e5 + g.i);
  }
}

/** Los cubos del suelo: caen enteros, girando, y cada uno suelta migas. */
function suelo(t, z, pon) {
  if (t < ROTURAS.t0) return;
  for (let i = 0; i < ROTURAS.length; i++) {
    const [x, y, zz, t0] = ROTURAS[i], e = t - t0; if (y < -VISTOS || e < 0 || e > 2.2) continue; const c = CARAS[z.rotos[i]], capas = [c[0], c[1], c[2], c[1]], a = (n) => azar(x * 7 + y, zz, n) - 0.5;
    const b = [x + 0.5, y + 1.5, zz + 0.5], q = giro(a(20) * 3 * e, a(21) * 4 * e, a(22) * 4 * e); pon(por(M(q, [b[0] + a(23) * e, b[1] + a(24) * 1.2 * e - 4.905 * e * e, b[2] + a(25) * e]), [0.97, 0, 0, 0, 0, 0.97, 0, 0, 0, 0, 0.97, 0]), [0, 0, 0], [1, 1, 1], capas, 1000 + i * 8);
    if (y === -1) for (let j = 0; j < 5; j++) { const h = (n) => azar(x * 31 + j, zz * 17 + n, 9), l = 0.0625 * (1 + Math.floor(h(1) * 3)), w = [h(2) * 0.8, h(3) * 0.8, h(4) * 0.8]; pon(por(M(giro(h(5) * 9 * e, h(6) * 9 * e), [x + w[0], 1 + (2 + h(7) * 3.4) * e - 4.905 * e * e, zz + w[2] + (h(8) - 0.5) * 2 * e]), [l, 0, 0, 0, 0, l, 0, 0, 0, 0, l, 0]), w, [l, l, l], [c[0], c[1], c[2], c[1]], 1001 + i * 8 + j); }
  }
}
ROTURAS.t0 = Math.min(...ROTURAS.map((r) => r[3]));

/** Briznas y flores alrededor de la escena: no se mueven del sitio, se pintan de una vez. */
function prado(z) {
  const l = [], rota = new Map(ROTURAS.filter((r) => r[1] === -1).map((r) => [`${r[0]},${r[2]}`, r[3]]));
  const mete = (p, s, capa, clase, tono, t) => l.push(...[s[0], 0, 0, p[0], 0, s[1], 0, p[1] + s[1] / 2, 0, 0, s[2], p[2]], ...[s[0], 0, 0, p[0], 0, s[1], 0, p[1] + s[1] / 2, 0, 0, s[2], p[2]], t, 0, 0, capa, ...s, capa, capa, capa, clase, tono);
  for (let x = -40; x < 46; x++) for (let zz = -32; zz < 40; zz++) {
    const y = Math.round(z.pisa(x + 0.5, zz + 0.5)), r = Math.hypot(x - 3, zz - 9); if (z.en(x, y - 2, zz) !== HIERBA || z.en(x, y - 1, zz) !== 0 || r > 40) continue;
    const mata = azar(x, zz, 61), grupo = azar(x >> 2, zz >> 2, 62), t = rota.get(`${x},${zz}`) ?? 1e6; if (mata > 0.12 + grupo * 0.42 || Math.hypot(x - GRANDE[0], zz - GRANDE[1]) < 3) continue;
    const n = 3 + Math.floor(azar(x, zz, 63) * 8); for (let j = 0; j < n; j++) { const a = (q) => azar(x * 13 + j, zz * 7 + q, 64), g = 0.0625 * (1 + (a(1) > 0.8)); mete([x + Math.floor(a(2) * 16) / 16 + 0.03, y, zz + Math.floor(a(3) * 16) / 16 + 0.03], [g, 0.0625 * (2 + Math.floor(a(4) ** 2 * 7)), g], T.hierba, 1, a(5), t); }
    if (azar(x, zz, 66) > 0.86) { const h = 0.44 + azar(x, zz, 67) * 0.25, cx = x + 0.5, cz = zz + 0.5, tt = [T.petalo, T.balon, T.hojaOro][Math.floor(azar(x, zz, 68) * 2.99)], c = tt === T.balon ? T.petalo : tt; mete([cx, y, cz], [0.0625, h, 0.0625], T.hierba, 1, 0.2, t); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) mete([cx + a * 0.1, y + h, cz + b * 0.1], [0.125, 0.0625, 0.125], c, 0, 0, t); mete([cx, y + h + 0.02, cz], [0.125, 0.08, 0.125], T.arena, 0, 0, t); }
  }
  return new Float32Array(l);
}

export async function crea(k) {
  const { G, L0, z, forma, grupo, pinta, capa, bufer } = k, B = GPUBufferUsage, VF = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, L1 = forma('r r a r v r r', VF);
  const pr = prado(z), bFijo = bufer(pr, B.STORAGE), nFijo = pr.length / F, d = new Float32Array(TOPE * F), bVivo = G.createBuffer({ size: d.byteLength, usage: B.STORAGE | B.COPY_DST });
  const g = (b) => grupo(L1, [z.bCaras, z.bLuz, z.tTex, z.bVox, z.tAmb, b, z.bVida]), gF = g(bFijo), gV = g(bVivo), code = z.constantes + CAJAS.replaceAll('MIO', '1'), ly = capa(L0, L1);
  const [p, ps, pf] = await Promise.all([pinta(code, ly, { n: 'cajas', cara: 'back', pro: 'si' }), pinta(code, ly, { n: 'cajas sombra', vs: 'vsSol', sin: 1, pro: 'si' }), pinta(code, ly, { n: 'prado sombra', vs: 'vsFijo', sin: 1, pro: 'si' })]);
  k.sombraFija((q) => { q.setPipeline(pf); q.setBindGroup(1, gF); q.draw(36, nFijo); });
  let n = 0;
  const junta = (t) => { const l = []; let q = 0; const pon = (m, o, s, c, id = q++) => { l.push([id, m, o, s, c]); }; oveja(t, pon); balon(t, pon); suelo(t, z, pon); gotas(t, pon); return l; };
  return {
    antes(_, { t, dt, corte }) {
      const a = junta(t), b = corte ? null : new Map(junta(t - dt).map((x) => [x[0], x[1]])); n = Math.min(TOPE, a.length);
      for (let i = 0; i < n; i++) { const [id, m, o, s, c] = a[i], j = i * F; d.set(m, j); d.set(b?.get(id) || m, j + 12); d.set(o, j + 24); d[j + 27] = c[0]; d.set(s, j + 28); d[j + 31] = c[1]; d[j + 32] = c[2]; d[j + 33] = c[3]; d[j + 34] = 0; d[j + 35] = 0; }
      if (n) G.queue.writeBuffer(bVivo, 0, d, 0, n * F);
    },
    sombra(q) { q.setPipeline(ps); q.setBindGroup(1, gV); q.draw(36, n); },
    opaco(q) { q.setPipeline(p); q.setBindGroup(1, gV); q.draw(36, n); q.setBindGroup(1, gF); q.draw(36, nFijo); },
    datos: () => (n + nFijo) * 12,
  };
}
