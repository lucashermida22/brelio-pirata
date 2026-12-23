// Lo que hay por el prado: pinos, matas, flores, setas, piedras, muros, casetas, almiares y vallas de agujas de punto con cuerda de lana.
//   const { cosas, cuerdas, muros } = siembra({ alto, camino, libre, LARGO, partes });      para creaCosas y creaHilos; muros[i] son las cosas del muro i, por si revienta
import { v } from '../../../motor/webgpu/mates.js';
import { LANA } from '../lana.js';
import { ponla } from './index.js';

const azar = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const PIEDRA = [[0.46, 0.42, 0.46], [0.30, 0.30, 0.40], [0.62, 0.52, 0.42], [0.40, 0.44, 0.50]], PINO = [[0.05, 0.34, 0.11], [0.02, 0.27, 0.20], [0.20, 0.42, 0.05]], OTONO = [[0.85, 0.36, 0.03], [0.80, 0.15, 0.05], [0.88, 0.55, 0.06], [0.75, 0.16, 0.30]], MATA = [[0.18, 0.46, 0.06], [0.05, 0.36, 0.16], [0.42, 0.52, 0.06]];
const PETALOS = { marga: [[1.1, 1.05, 0.95], [1.0, 0.45, 0.55]], edel: [[1.1, 0.75, 0.12], [1.05, 1.0, 0.9]], gen: [[0.20, 0.26, 0.95], [0.60, 0.18, 0.85], [0.95, 0.16, 0.32]] };

export function siembra({ aparta = 0, orilla = 4.5 + aparta, alto, camino, libre, LARGO, partes, hueco = [1e9, 1e9], bosque = 60, desde = -30 }) {      // orilla: metros del eje de la senda a donde empieza a crecer; aparta: metros de más
  const cosas = [], cuerdas = [], muros = [], r = azar(7), de = (l) => l[(r() * l.length) | 0], varia = (c, k = 0.3) => { const f = 1 - k / 2 + r() * k; return c.map((x) => x * f); }, pon = (c) => cosas.push(c), eje = () => v.norma([r() - 0.5, r() - 0.5, r() - 0.5]), vacio = (z, m) => z > hueco[0] - m && z < hueco[1] + m;
  const piedra = (pos, tam, giro, color, tum = 0.5) => pon({ que: `piedra${(r() * 3) | 0}`, m: ponla(pos, giro, tam, [eje(), r() * tum]), color });
  // muros de piedra seca, piedra a piedra, con lana de musgo por arriba
  for (const { pos: [x, y, z], tam: [a, h, b] } of partes.muros) {
    const en = cosas.length, ancho = a > b, L = Math.max(a, b), filas = Math.max(2, Math.round(h / 0.34)), n = Math.max(3, Math.round(L / 0.52));
    for (let j = 0; j < filas; j++) for (let i = 0; i < n; i++) for (const s of [-0.5, 0.5]) { const u = ((i + 0.5 + (j % 2) * 0.4) / n - 0.5) * L, w = s * Math.min(a, b) * 0.5, t = 0.80 + r() * 0.42; piedra([x + (ancho ? u : w), y + (j + 0.42) * (h / filas), z + (ancho ? w : u)], [t * 0.74, t * 0.78 * (h / filas) / 0.34, t * 0.72], ancho ? 0 : Math.PI / 2, varia(de(PIEDRA), 0.5), 0.5); }
    muros.push([en, cosas.length]);
  }
  for (const { pos: [x, y, z], giro: g = 0, tam: [a, h, b] } of partes.casetas) {
    const s0 = Math.sign(camino(z) - x) || 1; for (let j = 0; j < 9; j++) for (const [nx, nz, la] of [[0, 1, a], [0, -1, a], [1, 0, b], [-1, 0, b]]) for (let i = 0; i <= la / 0.6; i++) { const u = (i + (j % 2) * 0.45) * 0.6 - la / 2; if (Math.abs(u) > la / 2 + 0.1 || nx === s0 && Math.abs(u) < 0.62 && j < 5) continue; piedra([x + (nx ? nx * a / 2 : u), y + 0.05 + j * 0.36, z + (nz ? nz * b / 2 : u)], [0.78, 0.86, 0.72], nx ? Math.PI / 2 : 0, varia(de(PIEDRA), 0.5), 0.35); }
    pon({ que: 'teja', m: ponla([x + s0 * (a / 2 - 0.22), y + 0.85, z], 0, [0.4, 3.0, 2.2]), color: [0.25, 0.10, 0.03] }); for (const [q, w] of [[0, b / 2 - 0.25], [0, -b / 2 + 0.25], [a / 2 - 0.3, 0], [-a / 2 + 0.3, 0]]) pon({ que: 'teja', m: ponla([x + q, y + h / 2, z + w], 0, q ? [0.3, h * 13, b * 1.5] : [a * 1.5, h * 13, 0.3]), color: [0.035, 0.028, 0.025] });
    // tejado de tejas de fieltro, a dos aguas y cada una un poco a su aire
    const cae = 0.62, nf = 7, C = Math.cos(cae), S = Math.sin(cae); for (const s of [-1, 1]) for (let j = 0; j < nf; j++) for (let i = 0; i < b / 0.5 + 1; i++) { const q = 0.12 + j * 0.46, w = (i + (j % 2) * 0.5) * 0.52 - b / 2 - 0.25; pon({ que: 'teja', m: ponla([x + s * q * C, y + h + 0.05 + (a / 2 + 0.3) * Math.tan(cae) - q * S + 0.05, z + w], (r() - 0.5) * 0.12, [1.05, 1.5, 1.05], [[0, 0, 1], -s * (cae - 0.10) + (r() - 0.5) * 0.06]), color: varia(de([[0.42, 0.07, 0.045], [0.50, 0.12, 0.05], [0.33, 0.05, 0.05]]), 0.4) }); }
    for (let i = 0; i < b / 0.5 + 1; i++) pon({ que: 'teja', m: ponla([x, y + h + 0.12 + (a / 2 + 0.3) * Math.tan(cae), z + i * 0.52 - b / 2 - 0.25], r() * 0.1, [0.75, 2, 1.05]), color: varia([0.5, 0.32, 0.08], 0.3) });
  }
  for (const { pos: [x, y, z], radio: q, alto: h } of partes.almiares) pon({ que: 'almiar', pos: [x, y - 0.05, z], giro: r() * 6.28, tam: [q / 1.35, h / 3.1, q / 1.35], color: [1, 1, 1] });
  // árboles: a grupos, sin tapar el camino
  const puestos = []; for (let i = 0, n = 0; n < LARGO * 1.2 && i < 14000; i++) {
    const z = desde + r() * (LARGO - desde + 60), la = (r() < 0.5 ? -1 : 1) * (orilla + 3 + r() ** 1.5 * (bosque - orilla - 3)), x = camino(z) + la; if (vacio(z, 4) || !libre(x, z, 2.6) || Math.abs(x) < 13 && z > LARGO - 28 || Math.sin(x * 0.11 + 2) * Math.sin(z * 0.09) < -0.25 + r() * 0.3) continue; if (puestos.some((p) => (p[0] - x) ** 2 + (p[1] - z) ** 2 < 7)) continue; puestos.push([x, z]); n++;
    const y = alto(x, z) - 0.12, t = 0.72 + r() * 0.5, ot = r(); if (ot < 0.2) { pon({ que: 'copa', pos: [x, y, z], giro: r() * 6.28, tam: t * 1.05 }); const w = t * (2.3 + r() * 0.8); pon({ que: 'ovillo', m: ponla([x, y + t * 2.5 + w * 0.36, z], r() * 6.28, w, [eje(), r() * 6]), color: varia(de(ot < 0.14 ? OTONO : MATA), 0.2) }); } else pon({ que: `pino${(r() * 3) | 0}`, m: ponla([x, y, z], r() * 6.28, [t, t * (0.92 + r() * 0.2), t], [[1, 0, 0], (r() - 0.5) * 0.08]), color: varia(ot > 0.95 ? de(OTONO) : de(PINO), 0.3) });
  }
  // el borde: matas, flores en corros, setas y piedras
  for (let i = 0; i < LARGO * 0.9; i++) { const z = desde + r() * (LARGO - desde + 20), la = (r() < 0.5 ? -1 : 1) * (orilla + r() ** 1.4 * 24), x = camino(z) + la; if (vacio(z, 2) || !libre(x, z, 0.7)) continue; const n = 1 + (r() * 3) | 0; for (let j = 0; j < n; j++) { const a = x + (r() - 0.5) * 1.6, b = z + (r() - 0.5) * 1.6; pon({ que: 'mata', pos: [a, alto(a, b) - 0.06, b], giro: r() * 6.28, tam: 0.7 + r() * 0.7, color: varia(r() < 0.2 ? de(OTONO) : de(MATA), 0.2), lejos: 130 }); } }
  for (let i = 0; i < LARGO * 0.8; i++) { const z = desde + r() * (LARGO - desde + 10), la = (r() < 0.5 ? -1 : 1) * (orilla - 1 + r() ** 1.6 * 15), cx = camino(z) + la, que = de(['marga', 'marga', 'edel', 'gen']), c = de(PETALOS[que]); if (vacio(z, 3)) continue; const n = 4 + r() * 7; for (let j = 0; j < n; j++) { const a = r() * 6.28, q = Math.sqrt(r()) * 1.1, x = cx + Math.cos(a) * q, w = z + Math.sin(a) * q; if (!libre(x, w, 0.1)) continue; pon({ que, m: ponla([x, alto(x, w) - 0.02, w], r() * 6.28, 1.7 + r() * 0.9, [[1, 0, 0], 0.1 + r() * 0.35]), color: varia(c, 0.25), lejos: 75 }); } }
  for (let i = 0; i < 90; i++) { const z = desde + r() * (LARGO - desde), la = (r() < 0.5 ? -1 : 1) * (orilla - 1 + r() * 12), x = camino(z) + la; if (vacio(z, 3)) continue; const n = 1 + (r() * 4) | 0; for (let j = 0; j < n; j++) { const a = x + (r() - 0.5) * 0.7, b = z + (r() - 0.5) * 0.7; if (libre(a, b, 0.2)) pon({ que: 'seta', m: ponla([a, alto(a, b) - 0.02, b], r() * 6.28, 0.9 + r() * 1.3, [[1, 0, 0], r() * 0.2]), lejos: 80 }); } }
  for (let i = 0; i < LARGO * 0.8; i++) { const z = desde + r() * (LARGO - desde + 20), la = (r() < 0.5 ? -1 : 1) * (orilla + r() ** 1.3 * 38), x = camino(z) + la, t = 0.3 + r() ** 3 * 2.4; if (!libre(x, z, 1)) continue; piedra([x, alto(x, z) + t * 0.12, z], [t * 1.2, t, t * 1.1], r() * 6.28, varia(de(PIEDRA), 0.4), 0.3); }
  // vallas: agujas de punto clavadas y dos cuerdas de lana que cuelgan entre ellas
  const tramos = []; for (let z = 12, i = 0; z < LARGO - 50; z += 34 + r() * 22, i++) tramos.push([z, z + 22 + r() * 16, (i % 2 ? -1 : 1) * (orilla - 0.6)]);
  for (const [z0, z1, lado] of tramos) {
    let a = null; for (let z = z0; z <= z1; z += 3.1) { if (vacio(z, 2)) { a = null; continue; } const x = camino(z) + lado + (r() - 0.5) * 0.3, y = alto(x, z), t = 0.95 + r() * 0.15, c = de(LANA); if (!libre(x, z, 0.4)) { a = null; continue; } pon({ que: 'aguja', m: ponla([x, y, z], r() * 6, [1.35, t, 1.35], [[1, 0, 0], (r() - 0.5) * 0.18]), color: c }); if (a) for (const h of [0.52, 0.95]) { const p = []; for (let i = 0; i < 8; i++) { const u = i / 7; p.push([a[0] + (x - a[0]) * u, a[1] + (y - a[1]) * u + h - 0.62 * (u - u * u) * (1 + r() * 0.05), a[2] + (z - a[2]) * u]); } cuerdas.push({ p, r: 0.032, color: h > 0.7 ? [0.72, 0.60, 0.42] : [0.60, 0.05, 0.05] }); } a = [x, y, z]; }
  }
  return { cosas, cuerdas, muros };
}
