// Texturas propias de 16 × 16, pintadas por código. El canal alfa es la altura de cada cuadrito (0 en una hoja: agujero).
export const L = 16;
const NOM = ['hierba', 'hierbaLado', 'tierra', 'piedra', 'granito', 'arena', 'tronco', 'troncoCorte', 'hoja', 'hojaOro', 'lana', 'piel', 'cara', 'pezuna', 'balon', 'agua', 'petalo', 'liso'];
export const CAPAS = Object.fromEntries(NOM.map((n, i) => [n, i]));
/** Hondura del relieve de cada capa, en cuadritos. */
export const HONDO = [1.5, 1.2, 1, 1, 0.8, 0.5, 1.4, 0.7, 2.2, 2.2, 1.1, 0.25, 0.3, 0.25, 0.35, 0, 0.3, 0];

const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hex = (h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
const pal = (s) => s.split(' ').map(hex);
const HI = pal('466f22 517d28 5f8d2f 6e9c38 80ab45'), TI = pal('5a3d28 6b4a31 7b573a 8b6646 9b7755'), PI = pal('6b6d70 7a7c7e 898a8b 979796 a6a5a2'), GR = pal('7a6259 8a7166 9a8174 a99184 b9a294'), AR = pal('cbb98a d5c497 decfa4 e6d9b2'), TR = pal('3f2d1c 523b25 654a2f 785a3a 8b6b47'), HO = pal('2f5c1c 3c7023 4a842b 5a9834 6cab40'), OR = pal('9a6a17 b5821d cd9a27 dfb03a ecc55a'), LA = pal('d8d4c8 e2dfd4 ebe8df f3f1ea'), PL = pal('b98d73 c49a80 cfa78d');

/** Ruido de 16 × 16 que casa por los bordes. */
const manchas = (r, n) => { const g = Array.from({ length: n * n }, r), s = (t) => t * t * (3 - 2 * t); return (x, y) => { const u = (x / L) * n, v = (y / L) * n, i = Math.floor(u), j = Math.floor(v), a = s(u - i), b = s(v - j), q = (p, o) => g[(p % n) + (o % n) * n]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };

export function pinta() {
  const fotos = NOM.map((nom, k) => {
    const d = new Uint8ClampedArray(L * L * 4), r = rng(k * 977 + 13), m4 = manchas(r, 4), m8 = manchas(r, 8), pon = (x, y, c, h, f = 1) => { d.set([c[0] * f, c[1] * f, c[2] * f, Math.round(h * 255)], (x + y * L) * 4); }, tono = (p, v) => p[Math.min(p.length - 1, Math.max(0, Math.floor(v * p.length)))];
    const vetas = Array.from({ length: L }, r), largos = Array.from({ length: L }, () => 2 + Math.floor(r() * 4));
    const celda = nom === 'piedra' || nom === 'granito' ? Array.from({ length: 9 }, () => [r() * L, r() * L, r()]) : null;
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
      const a = r(), b = r();
      switch (nom) {
        case 'hierba': { const v = m4(x, y) * 0.45 + a * 0.62; pon(x, y, tono(HI, v), 0.15 + 0.85 * a); break; }
        case 'hierbaLado': { const q = largos[x]; if (y < q) pon(x, y, tono(HI, 0.75 - (y / q) * 0.5 + (a - 0.5) * 0.5), 0.78 + 0.22 * b); else { const v = m8(x, y) * 0.6 + a * 0.45; pon(x, y, tono(TI, y === q ? v * 0.45 : v), y === q ? 0.15 : 0.2 + 0.45 * v); } break; }
        case 'tierra': { const v = m8(x, y) * 0.6 + a * 0.45, china = b > 0.955; pon(x, y, china ? [150, 140, 128] : tono(TI, v), china ? 1 : 0.2 + 0.6 * v); break; }
        case 'piedra': case 'granito': { let d1 = 99, d2 = 99, t = 0; for (const [cx, cy, ct] of celda) { const ex = Math.min(Math.abs(x + 0.5 - cx), L - Math.abs(x + 0.5 - cx)), ey = Math.min(Math.abs(y + 0.5 - cy), L - Math.abs(y + 0.5 - cy)), e = Math.max(ex * 0.8, ey * 1.25); if (e < d1) { d2 = d1; d1 = e; t = ct; } else if (e < d2) d2 = e; } const j = d2 - d1 < 1; const v = t * 0.55 + a * 0.3 + m4(x, y) * 0.25; pon(x, y, tono(nom === 'piedra' ? PI : GR, j ? v * 0.4 : v), j ? 0.1 : 0.45 + 0.5 * t); break; }
        case 'arena': pon(x, y, tono(AR, m8(x, y) * 0.5 + a * 0.5), 0.4 + 0.6 * a); break;
        case 'tronco': { const v = vetas[x], n = ((y + Math.floor(vetas[(x * 7) % L] * 16)) % (6 + Math.floor(v * 5))) === 0; pon(x, y, tono(TR, n ? 0.05 : v * 0.75 + a * 0.28), n ? 0.05 : 0.15 + 0.8 * v); break; }
        case 'troncoCorte': { const e = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)), i = Math.floor(e + 0.5); if (i >= 7) pon(x, y, tono(TR, 0.25 + a * 0.4), 0.95); else pon(x, y, [[186, 148, 98], [164, 126, 80]][i & 1], 0.45 + 0.25 * (i & 1), 0.92 + a * 0.14); break; }
        case 'hoja': case 'hojaOro': { const p = nom === 'hoja' ? HO : OR, hueco = m8(x, y) * 0.55 + b * 0.55 < 0.34; pon(x, y, tono(p, m4(x, y) * 0.35 + a * 0.7), hueco ? 0 : 0.25 + 0.75 * a); break; }
        case 'lana': { const c = ((x >> 1) + (y >> 1) * 3 + Math.floor(m8(x, y) * 4)) % 4; pon(x, y, tono(LA, 0.15 + a * 0.5 + c * 0.12), 0.3 + 0.18 * c + 0.16 * a); break; }
        case 'piel': pon(x, y, tono(PL, a), 0.5 + 0.5 * a); break;
        case 'cara': { // la cara ocupa 8 × 8 cuadritos: ojos separados, uno más alto que el otro
          const u = x % 8, v = y % 8, izq = (u === 0 || u === 1) && (v === 2 || v === 3), der = (u === 6 || u === 7) && (v === 3 || v === 4), pup = (u === 1 && v === 3) || (u === 6 && v === 4), mor = v >= 6 && u >= 2 && u <= 5, flequillo = v === 0 || (v === 1 && (u === 2 || u === 3 || u === 5));
          pon(x, y, pup ? [24, 20, 24] : izq || der ? [246, 246, 240] : flequillo ? tono(LA, 0.6 + a * 0.4) : mor ? (v === 6 && (u === 2 || u === 5) ? [120, 74, 66] : [214, 158, 144]) : tono(PL, a), flequillo ? 1 : mor ? 0.75 : 0.5); break; }
        case 'pezuna': pon(x, y, [52, 44, 42], 0.5 + 0.5 * a, 0.85 + a * 0.35); break;
        case 'balon': { const n = ((x >> 2) + (y >> 2)) & 1; pon(x, y, n ? [30, 30, 33] : [236, 234, 228], n ? 0.45 : 0.75 + 0.25 * a, 0.94 + a * 0.08); break; }
        case 'agua': pon(x, y, [58, 126, 206], 0.5, 0.85 + a * 0.3); break;
        case 'petalo': pon(x, y, [240, 226, 238], 0.5, 0.9 + a * 0.12); break;
        default: pon(x, y, [255, 255, 255], 1);
      }
    }
    return d;
  });
  return { fotos, media: fotos.map((d) => { const s = [0, 0, 0]; let n = 0; for (let i = 0; i < L * L; i++) { if (!d[i * 4 + 3]) continue; n++; for (let c = 0; c < 3; c++) s[c] += (d[i * 4 + c] / 255) ** 2.2; } return s.map((x) => x / n); }) };
}
