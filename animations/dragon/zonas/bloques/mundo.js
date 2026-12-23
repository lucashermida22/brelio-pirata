// El mundo de cubos: qué hay en cada celda, y las caras que se ven. Siempre sale el mismo (semilla fija).
// Celdas de BL metros. El origen está en el centro de la poza: agua en y = 0, prado en y = 1.
import { CAPAS } from './texturas.js';

export const BL = 1, N = 288, NY = 104, Y0 = 26, C = N / 2;
export const AIRE = 0, HIERBA = 1, TIERRA = 2, PIEDRA = 3, GRANITO = 4, ARENA = 5, TRONCO = 6, HOJA = 7, HOJA_ORO = 8, AGUA = 9;
const T = CAPAS;
/** Capa de textura por tipo: arriba, lado, abajo. */
export const CARAS = [[0, 0, 0], [T.hierba, T.hierbaLado, T.tierra], [T.tierra, T.tierra, T.tierra], [T.piedra, T.piedra, T.piedra], [T.granito, T.granito, T.granito], [T.arena, T.arena, T.arena], [T.troncoCorte, T.tronco, T.troncoCorte], [T.hoja, T.hoja, T.hoja], [T.hojaOro, T.hojaOro, T.hojaOro], [T.agua, T.agua, T.agua]];
export const DIR = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export const U = [[0, 0, -1], [0, 0, 1], [1, 0, 0], [1, 0, 0], [1, 0, 0], [-1, 0, 0]], V = [[0, 1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [0, 1, 0], [0, 1, 0]];

export const azar = (x, y, z = 0) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 - 58)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const suave = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const ruido = (x, z, s) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = azar(i, j, s), b = azar(i + 1, j, s), c = azar(i, j + 1, s), d = azar(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm = (x, z, s) => ruido(x, z, s) * 0.53 + ruido(x * 2.03, z * 2.03, s + 1) * 0.27 + ruido(x * 4.1, z * 4.1, s + 2) * 0.13 + ruido(x * 8.3, z * 8.3, s + 3) * 0.07;

/** Altura del suelo en celdas sobre el prado, y si ahí hay agua. (x, z) desde el centro. */
function suelo(x, z) {
  const r = Math.hypot(x * 0.9, z - 4), n1 = fbm(x / 46 + 9, z / 46 + 4, 1), n2 = fbm(x / 17, z / 17, 7);
  let h = 0;
  const lejos = suave(44, 128, r + (n1 - 0.5) * 56);
  if (lejos > 0) { const cresta = 1 - Math.abs(2 * fbm(x / 58 + 31, z / 58, 21) - 1); h = lejos * (8 + 46 * cresta * cresta) * (0.55 + 0.9 * n1); h += lejos * (n2 - 0.5) * 12; const paso = 2 + Math.floor(6 * ruido(x / 34, z / 34, 40)); const q = h / paso, e = Math.floor(q); h = (e + suave(0.55, 1, q - e)) * paso; }
  if (r > 19) h += Math.max(0, (n2 - 0.5) * 11) * suave(19, 32, r);
  // la poza por la que asoma: 16 × 16
  let agua = x >= -8 && x < 8 && z >= -8 && z < 8, hondo = 12;
  // el lago de detrás y el cañón por el que cae la cascada
  const lx = (x - 16) / 46, lz = (z + 33) / 13, lago = Math.hypot(lx, lz) + (fbm(x / 9, z / 9, 60) - 0.5) * 0.55;
  if (lago < 1) { agua = true; hondo = 2 + Math.floor((1 - lago) * 7); } else if (lago < 1.6) h *= suave(1, 1.6, lago);
  // meseta de la cascada
  const mx = Math.abs(x - 38) / 17, mz = (z + 60) / 15, me = Math.max(mx, Math.abs(mz)) + (n2 - 0.5) * 0.35;
  if (me < 1 && !(lago < 1)) h = Math.max(h, 21 + Math.floor(n2 * 5)); else if (me < 1.35 && !(lago < 1)) h = Math.max(h, 9 + Math.floor(n2 * 7));
  if (agua) h = -hondo;
  return { h: Math.round(h), agua };
}

const opaco = (id) => id !== AIRE && id !== AGUA && id !== HOJA && id !== HOJA_ORO;

/** rompe: [x, y, z, segundo] de cada celda que se rompe. Sus caras, y las que deja al aire, llevan [desde, hasta]. */
export function levanta(rompe = []) {
  const vox = new Uint8Array(N * NY * N), alt = new Int16Array(N * N), I = (x, y, z) => x + N * (z + N * y), en = (x, y, z) => (y >= NY || x < 0 || z < 0 || x >= N || z >= N ? AIRE : y < 0 ? PIEDRA : vox[I(x, y, z)]);
  const hay = (x, y, z, id) => { if (x >= 0 && z >= 0 && x < N && z < N && y >= 0 && y < NY) vox[I(x, y, z)] = id; };
  const agua = new Uint8Array(N * N);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const s = suelo(x - C, z - C); alt[x + z * N] = Math.min(NY - 16, s.h + Y0 - 1); agua[x + z * N] = s.agua ? 1 : 0; }
  const A = (x, z) => alt[Math.min(N - 1, Math.max(0, x)) + Math.min(N - 1, Math.max(0, z)) * N];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const h = alt[x + z * N], baja = h - Math.min(A(x - 1, z), A(x + 1, z), A(x, z - 1), A(x, z + 1)), moj = agua[x + z * N], orilla = !moj && h === Y0 - 1 && [[2, 0], [-2, 0], [0, 2], [0, -2]].some(([a, b]) => agua[Math.min(N - 1, Math.max(0, x + a)) + Math.min(N - 1, Math.max(0, z + b)) * N]) && Math.hypot(x - C, z - C) > 16 && fbm(x / 8, z / 8, 77) > 0.47;
    const roca = baja > 5 || (baja > 2 && fbm(x / 11, z / 11, 90) > 0.5), piel = 2 + Math.floor(azar(x, z, 5) * 2.4);
    for (let y = 0; y <= h; y++) {
      const d = h - y; let id = PIEDRA;
      if (d === 0) id = moj ? (fbm(x / 6, z / 6, 33) > 0.5 ? ARENA : TIERRA) : orilla ? ARENA : roca && fbm(x / 5, z / 5, 14) > 0.52 ? PIEDRA : HIERBA;
      else if (d <= piel) id = moj || orilla ? ARENA : TIERRA;
      else if (fbm((x + z * 0.6) / 13, y / 3.2, 51) > 0.56) id = fbm(x / 9 + y / 4, z / 9, 52) > 0.46 ? GRANITO : TIERRA;
      vox[I(x, y, z)] = id;
    }
    if (moj) for (let y = h + 1; y <= Y0 - 2; y++) vox[I(x, y, z)] = AGUA;
  }
  // la cascada: sale de lo alto de la meseta y cae al lago
  for (let x = C + 35; x <= C + 39; x++) { let z = C - 60; const alto = 21 + Y0; for (let k = 0; k < 30; k++, z++) { const h = A(x, z); if (h > alto - 4) { hay(x, h, z, AGUA); if (en(x, h - 1, z) !== AIRE) hay(x, h - 1, z, PIEDRA); if (A(x, z + 1) < h) for (let y = h; y > Math.max(A(x, z + 1), Y0 - 2); y--) if (en(x, y, z + 1) === AIRE) hay(x, y, z + 1, AGUA); } else if (h > Y0 - 1 && A(x, z + 1) < h) for (let y = h; y > Math.max(A(x, z + 1), Y0 - 2); y--) if (en(x, y, z + 1) === AIRE) hay(x, y, z + 1, AGUA); else break; } }

  const copa = (cx, cy, cz, rx, ry, rz, id, s) => { for (let y = -Math.ceil(ry); y <= ry; y++) for (let z = -Math.ceil(rz); z <= rz; z++) for (let x = -Math.ceil(rx); x <= rx; x++) { const d = (x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2 + (azar(x + cx, y + cy, z + cz + s) - 0.5) * 0.45; if (d < 1 && en(cx + x, cy + y, cz + z) === AIRE) hay(cx + x, cy + y, cz + z, id); } };
  const arbol = (x, z, s) => { const h = A(x, z), t = 4 + Math.floor(azar(x, z, 81) * 4), oro = fbm(x / 21, z / 21, 82) > 0.6, id = oro ? HOJA_ORO : HOJA, a = 2.2 + azar(x, z, 83) * 1.5; copa(x, h + t + 1, z, a, a * 0.8, a, id, s); if (azar(x, z, 84) > 0.45) copa(x + (azar(x, z, 85) > 0.5 ? 1 : -1), h + t + 3, z, a * 0.65, a * 0.6, a * 0.65, id, s); for (let y = 1; y <= t + 1; y++) hay(x, h + y, z, TRONCO); };
  for (let z = 6; z < N - 6; z += 1) for (let x = 6; x < N - 6; x += 1) {
    const dx = x - C, dz = z - C, r = Math.hypot(dx, dz); if (en(x, A(x, z), z) !== HIERBA || agua[x + z * N] || (Math.abs(dx - 2) < 25 && dz > -13 && dz < 42)) continue;
    const dens = 0.0035 + 0.05 * suave(0.5, 0.68, fbm(x / 24, z / 24, 70)) * suave(18, 40, r); if (azar(x, z, 71) < dens && azar(x >> 1, z >> 1, 72) > 0.35) arbol(x, z, 3);
  }
  // el árbol grande de la escena de la oveja: tronco de 3 × 3
  const [gx, gz] = [C + GRANDE[0], C + GRANDE[1]];
  copa(gx, Y0 + 12, gz, 9.5, 3.6, 8.5, HOJA, 9); copa(gx - 3, Y0 + 14, gz - 1, 6.5, 4.4, 6, HOJA, 11); copa(gx + 5, Y0 + 11, gz + 2, 5, 2.8, 5, HOJA, 12); copa(gx - 7, Y0 + 10, gz + 3, 4, 2.2, 4, HOJA, 13);
  for (let y = 0; y < 13; y++) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) hay(gx + a, Y0 + y, gz + b, TRONCO);
  for (const [a, b] of [[2, 0], [0, 2], [-2, 1], [1, -2]]) hay(gx + a, Y0, gz + b, TRONCO);      // raíces

  const cuando = new Map(rompe.map(([x, y, z, t]) => [I(x + C, y + Y0, z + C), t])), rotos = rompe.map(([x, y, z]) => en(x + C, y + Y0, z + C)), despues = vox.slice(); for (const i of cuando.keys()) despues[i] = AIRE;
  const breve = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= N || z >= N || y >= NY ? undefined : cuando.get(I(x, y, z)));
  // caras a la vista, por trozos de 16 × 16 y por dirección: lo que da la espalda a la cámara no se manda pintar
  const K = 16, nk = N / K, cubos = Array.from({ length: nk * nk * 6 }, () => []), cAgua = Array.from({ length: nk * nk }, () => []), alto = new Float32Array(nk * nk * 2), efi = [[], []], vida = [[], []];
  for (let i = 0; i < nk * nk; i++) { alto[i * 2] = NY; alto[i * 2 + 1] = 0; }
  const fila = N * N;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) for (let y = 0; y < NY; y++) {
    const i = x + N * (z + N * y), id = vox[i]; if (id === AIRE) continue;
    if (x && z && y && x < N - 1 && z < N - 1 && y < NY - 1) { const a = vox[i + 1], b = vox[i - 1], c = vox[i + fila], d = vox[i - fila], e = vox[i + N], f = vox[i - N]; if (!cuando.size || !(cuando.has(i) || cuando.has(i + 1) || cuando.has(i - 1) || cuando.has(i + fila) || cuando.has(i - fila) || cuando.has(i + N) || cuando.has(i - N))) if (opaco(a) && opaco(b) && opaco(c) && opaco(d) && opaco(e) && opaco(f)) continue; }
    const mia = cuando.size ? cuando.get(i) : undefined, k = (x / K | 0) + (z / K | 0) * nk, cerca = Math.hypot(x - C, z - C) < 62, hoja = id === HOJA || id === HOJA_ORO;
    for (let d = 0; d < 6; d++) {
      const n = DIR[d], ax = x + n[0], ay = y + n[1], az = z + n[2]; if (ay < 0 || ax < 0 || az < 0 || ax >= N || az >= N) continue; const q = en(ax, ay, az), otra = cuando.size ? breve(ax, ay, az) : undefined;
      if (otra !== undefined ? mia !== undefined && mia <= otra : id === AGUA ? q !== AIRE : opaco(q) || (hoja && q === id && !(cerca && azar(x, y, z + d) > 0.35))) continue;
      const u = U[d], v = V[d], hueco = (a, b, s) => { const w = en(x + u[0] * a + v[0] * b, y + u[1] * a + v[1] * b, z + u[2] * a + v[2] * b); return id === AGUA ? (w !== AGUA && s ? 1 : 0) : w === AIRE || w === AGUA ? 1 : 0; };
      const bordes = hueco(1, 0, 1) | (hueco(-1, 0, 1) << 1) | (hueco(0, 1, 1) << 2) | (hueco(0, -1, 1) << 3), capa = CARAS[id][d === 2 ? 0 : d === 3 ? 2 : 1], r = Math.floor(azar(x, y, z + 91) * 256), tono = Math.floor(fbm(x / 19, z / 19, 95) * 255);
      if (mia !== undefined || otra !== undefined) { const j = otra === undefined ? 0 : 1; efi[j].push(x | (y << 9) | (z << 16) | (d << 25), capa | (bordes << 8) | (r << 12) | (tono << 20)); vida[j].push(otra ?? -1, mia ?? 1e6); continue; }
      (id === AGUA ? cAgua[k] : cubos[k * 6 + d]).push(x | (y << 9) | (z << 16) | (d << 25), capa | (bordes << 8) | (r << 12) | (tono << 20)); alto[k * 2] = Math.min(alto[k * 2], y); alto[k * 2 + 1] = Math.max(alto[k * 2 + 1], y + 1);
    }
  }
  const nf = cubos.reduce((s, c) => s + c.length / 2, 0), na = cAgua.reduce((s, c) => s + c.length / 2, 0), ne = (efi[0].length + efi[1].length) / 2, caras = new Uint32Array((nf + na + ne) * 2), trozos = [], charcos = []; let o = 0;
  const caja = (k) => { const x = k % nk, z = (k / nk) | 0; return { lo: [(x * K - C) * BL, (alto[k * 2] - Y0 + 1) * BL, (z * K - C) * BL], hi: [((x + 1) * K - C) * BL, (alto[k * 2 + 1] - Y0 + 1) * BL, ((z + 1) * K - C) * BL] }; };
  for (let k = 0; k < nk * nk; k++) { const t = { ...caja(k), d: [] }; for (let d = 0; d < 6; d++) { const c = cubos[k * 6 + d]; t.d.push([o, c.length / 2]); caras.set(c, o * 2); o += c.length / 2; } trozos.push(t); }
  for (let k = 0; k < nk * nk; k++) { const c = cAgua[k]; if (!c.length) continue; charcos.push({ ...caja(k), i: o, n: c.length / 2 }); caras.set(c, o * 2); o += c.length / 2; }
  caras.set(efi[0], o * 2); caras.set(efi[1], o * 2 + efi[0].length);      // primero las del suelo entero; luego las que quedan al aire
  /** Altura del suelo en metros bajo un punto del mundo. */
  const pisa = (px, pz) => { const x = Math.floor(px / BL + C), z = Math.floor(pz / BL + C); return (A(x, z) + 2 - Y0) * BL; };
  return { vox, despues, caras, vida: new Float32Array(cuando.size ? vida.flat() : [0, 0]), nf, na, ne, ne0: efi[0].length / 2, trozos, charcos, rotos, pisa, en: (x, y, z) => en(x + C, y + Y0, z + C) };
}
/** Centro del árbol grande, en celdas desde el origen. */
export const GRANDE = [18, -5];
