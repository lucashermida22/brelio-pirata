// Levanta el mundo de la casa: del terreno (terreno.js) y los bloques (casa.js) a caras listas para la gráfica. Sin gráfica: corre en un hilo aparte (obrero.js).
// Cada cara son 32 bytes: esquina, dos lados, trozo de dibujo, dibujo, color, señales, luz y sombra de sus cuatro puntas, y tono de la luz.
import { AGUA, alto, altoLejos, azar, capaDe, fbm } from './terreno.js';
import { bloques, de, lado, paleta } from './casa.js';
import { cajas, cristal, hoja, lleno, luzDe } from './modelos.js';
import { dibujos } from './dibujos.js';

const GR = 32, NOR = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]];
const F = { cruza: 1, luce: 2, agua: 4, planta: 8, hoja: 16, hueco: 32, liso: 64 };
export const ANILLOS = [[1, 128], [2, 256], [4, 640], [8, 1280]];      // metros por bloque y hasta dónde
const TERRENO = { hierba: ['tierra', 'hierba', 'hierba-lado'], nieve: ['piedra', 'nieve', 'nieve-lado'], piedra: ['piedra', 'piedra', 'piedra'], clara: ['piedra-clara', 'piedra-clara', 'piedra-clara'], parda: ['piedra-parda', 'piedra-parda', 'piedra-parda'], arena: ['arena', 'arena', 'arena'], grava: ['grava', 'grava', 'grava'] };
const CIELO = 15, TONO = 0xfe8c, TONOS = [[/copper_lantern|pickle/, 0x8ff6], [/./, TONO]];
const clave = (x, y, z) => ((x + 1024) * 2048 + z + 1024) * 512 + y + 128;

export function cuece({ avisa } = {}) {
  const { capa, datos: tex } = dibujos(), C = (n) => { const q = capa.get(n); if (q === undefined) throw Error(`Falta el dibujo ${n}`); return q; };
  const clase = []; for (let c = 0; c < tex.length; c += 1024) { let v = 0; for (let i = c + 3; i < c + 1024; i += 4) { if (tex[i] > 12 && tex[i] < 243) { v = 2; break; } if (tex[i] <= 12) v = 1; } clase.push(v); }

  // ---------- qué hay en cada sitio ----------
  const est = [null, { n: 'tierra', macizo: true, tapa: 63 }], num = new Map(), extra = new Map();
  const estado = (e) => {
    let i = num.get(e); if (i !== undefined) return i; const l = lleno(e), h = hoja(e), v = cristal(e);
    const q = cajas(e); i = est.length; num.set(e, i); est.push({ e, n: e.split('|')[0], cajas: q, macizo: l && !h && !v, tapa: l && !h && !v ? 63 : 0, hoja: h, cristal: v, luz: luzDe(e), tono: TONOS.find(([r]) => r.test(e))[1], frena: h ? 1 : 0, planta: q.length && q.every((k) => k.aspa || k.plano) }); return i;
  };
  const [X0, Y0, Z0] = de, casa = Uint8Array.from(atob(bloques), (c) => c.charCodeAt(0)), N1 = ANILLOS[0][1], H = new Int16Array((2 * N1 + 4) ** 2), LH = 2 * N1 + 4;
  for (let z = 0; z < LH; z++) for (let x = 0; x < LH; x++) H[z * LH + x] = alto(x - N1 - 2, z - N1 - 2);
  const suelo = (x, z) => H[(z + N1 + 2) * LH + x + N1 + 2], hay = (x, y, z) => (y <= suelo(x, z) ? 1 : extra.get(clave(x, y, z)) || 0), pon = (x, y, z, e) => { if (y > suelo(x, z)) extra.set(clave(x, y, z), estado(e)); };
  const deCasa = [];
  for (let i = 0; i < casa.length; i += 4) { const x = casa[i] + X0, y = casa[i + 1] + Y0, z = casa[i + 2] + Z0; pon(x, y, z, paleta[casa[i + 3]]); deCasa.push([x, y, z]); }

  // árboles, matas y flores: fuera del jardín, que ya trae los suyos
  const jardin = (x, z, m = 0) => x >= X0 - m && x < X0 + lado[0] + m && z >= Z0 - m && z < Z0 + lado[2] + m, pend = (x, z) => Math.max(Math.abs(suelo(x + 1, z) - suelo(x - 1, z)), Math.abs(suelo(x, z + 1) - suelo(x, z - 1))) / 2;
  const roble = (x, y, z, a, hojas) => { const h = 4 + ((a * 97) % 3 | 0), r = a > 0.7 ? 3 : 2; for (let k = 1; k <= h; k++) pon(x, y + k, z, 'oak_log'); for (let dy = -2; dy <= r - 1; dy++) { const rr = dy < 0 ? r + 0.45 : r - dy * 0.95; for (let dx = -r - 1; dx <= r + 1; dx++) for (let dz = -r - 1; dz <= r + 1; dz++) if (dx * dx + dz * dz <= rr * rr + azar(x + dx, z + dz, dy + 9) * 1.6 && !extra.has(clave(x + dx, y + h + dy + 1, z + dz))) pon(x + dx, y + h + dy + 1, z + dz, hojas); } };
  const abeto = (x, y, z, a) => { const h = 8 + ((a * 131) % 7 | 0); for (let k = 1; k <= h; k++) pon(x, y + k, z, 'spruce_log'); for (let k = 2; k <= h + 1; k++) { const u = 1 - (k - 2) / h, rr = k === h + 1 ? 0 : (k & 1 ? 0.6 : 1) * u * 3.6 + 0.6; for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) if (dx * dx + dz * dz <= rr * rr && (dx || dz || k > h)) pon(x + dx, y + k, z + dz, 'spruce_leaves'); } pon(x, y + h + 2, z, 'spruce_leaves'); };
  for (let z = -N1 + 6; z < N1 - 6; z++) for (let x = -N1 + 6; x < N1 - 6; x++) {
    if (jardin(x, z)) continue; const y = suelo(x, z), p = pend(x, z); if (y <= AGUA + 1 || p > 1.6 || capaDe(x, z, y, p) !== 'hierba') continue;
    const a = azar(x, z, 1), bosque = fbm(x / 34 + 20, z / 34, 3), hueco = Math.hypot(x, z) < 34 || (Math.abs(x) < 26 && z < 0 && z > -95);
    if (!hueco && azar(x, z, 2) < 0.052 * Math.max(0.06, bosque * 2.6 - 0.95) && !extra.has(clave(x, y + 1, z))) { if (fbm(x / 60, z / 60 + 77, 2) + (y > 14 ? 0.3 : 0) > 0.52) abeto(x, y, z, a); else roble(x, y, z, a, azar(x, z, 5) < 0.07 ? 'cherry_leaves' : azar(x, z, 5) < 0.17 ? 'orange_leaves' : 'oak_leaves'); continue; }
    if (extra.has(clave(x, y + 1, z)) || Math.max(Math.abs(x), Math.abs(z)) > 110) continue;
    const cama = fbm(x / 9 + 5, z / 9 + 31, 2), q = azar(x, z, 3);
    if (q < 0.11 + 0.22 * cama) pon(x, y + 1, z, azar(x, z, 4) < 0.12 ? 'fern' : 'short_grass'); else if (cama > 0.56 && q > 0.80) pon(x, y + 1, z, ['cornflower', 'dandelion', 'poppy', 'oxeye_daisy', 'allium', 'wildflowers', 'cornflower'][Math.floor(fbm(x / 14 + 60, z / 14, 2) * 6.99)]);
  }

  // ---------- luz: del cielo y de las lámparas, solo alrededor de la casa ----------
  const m = 6, LX = X0 - m, LY = Y0, LZ = Z0 - m, LW = lado[0] + 2 * m, LV = lado[1] + 4, LD = lado[2] + 2 * m, NL = LW * LV * LD, cielo = new Uint8Array(NL), lamp = new Uint8Array(NL), tono = new Uint16Array(NL).fill(TONO), caja = new Uint8Array(NL);
  for (let y = 0; y < LV; y++) for (let z = 0; z < LD; z++) for (let x = 0; x < LW; x++) caja[(y * LD + z) * LW + x] = hay(x + LX, y + LY, z + LZ);
  if (est.length > 255) throw Error('Demasiados estados');
  { const cola = []; for (let z = 0; z < LD; z++) for (let x = 0; x < LW; x++) { let v = CIELO; for (let y = LV - 1; y >= 0; y--) { const k = (y * LD + z) * LW + x, e = est[caja[k]]; if (e?.macizo) break; v -= e?.frena || 0; if (v <= 0) break; cielo[k] = v; cola.push(k); } }
    const llena = (L, q) => { for (let i = 0; i < q.length; i++) { const k = q[i], v = L[k]; if (v < 2) continue; const x = k % LW, z = Math.floor(k / LW) % LD, y = Math.floor(k / LW / LD); for (const [a, b, c] of NOR) { if (x + a < 0 || x + a >= LW || y + b < 0 || y + b >= LV || z + c < 0 || z + c >= LD) continue; const j = k + a + (b * LD + c) * LW, e = est[caja[j]]; if (e?.macizo) continue; const w = v - 1 - (e?.frena || 0); if (w > L[j]) { L[j] = w; if (L === lamp) tono[j] = tono[k]; q.push(j); } } } };
    llena(cielo, cola); const q = []; for (let k = 0; k < NL; k++) { const e = est[caja[k]]; if (e?.luz) { lamp[k] = e.luz; tono[k] = e.tono; q.push(k); } } llena(lamp, q); }
  const enLuz = (x, y, z) => { x -= LX; y -= LY; z -= LZ; return x < 0 || y < 0 || z < 0 || x >= LW || y >= LV || z >= LD ? -1 : (y * LD + z) * LW + x; };

  // ---------- caras ----------
  let tope = 1 << 20, u8 = new Uint8Array(tope * 32), dv = new DataView(u8.buffer), total = 0; const grupos = [];
  let g = null, listas = null;      // las del grupo, por orientación
  const empieza = (x, z, s) => { g = { x, z, esc: s, y0: 1e9, y1: -1e9 }; listas = Array.from({ length: 10 }, () => []); };
  // p: esquina en bloques; u y v: lados; uv: [u0, v0, u1, v1] en dieciseisavos; L y A: luz (cielo · 16 + lámpara) y sombra de las cuatro puntas
  const cara = (cual, p, u, v, uv, dib, col, fl, L, A, t = TONO) => {
    const d = new ArrayBuffer(32), q = new DataView(d), i8 = (x) => Math.max(-127, Math.min(127, Math.round(x * 64)));
    q.setInt16(0, Math.round((p[0] - g.x / g.esc) * 64), true); q.setInt16(2, Math.round(p[1] * 64), true); q.setInt16(4, Math.round((p[2] - g.z / g.esc) * 64), true);
    for (let i = 0; i < 3; i++) { q.setInt8(6 + i, i8(u[i])); q.setInt8(9 + i, i8(v[i])); q.setUint8(18 + i, Math.max(0, Math.min(255, col[i]))); } for (let i = 0; i < 4; i++) { q.setUint8(12 + i, Math.max(0, Math.min(255, Math.round(uv[i] * 8)))); q.setUint8(22 + i, L[i]); q.setUint8(26 + i, A[i]); }
    q.setUint16(16, dib, true); q.setUint8(21, fl); q.setUint16(30, t, true); listas[cual].push(new Uint8Array(d)); const y = p[1] * g.esc; g.y0 = Math.min(g.y0, y + Math.min(0, v[1], u[1]) * g.esc); g.y1 = Math.max(g.y1, y + Math.max(0, v[1], u[1]) * g.esc);
  };
  const acaba = () => { const n = listas.slice(0, 9).reduce((s, l) => s + l.length, 0), nt = listas[9].length; if (!(n + nt)) return; while (total + n + nt > tope) { tope *= 2; const b = new Uint8Array(tope * 32); b.set(u8); u8 = b; dv = new DataView(b.buffer); } let o = total; for (const l of listas) for (const f of l) u8.set(f, o++ * 32); grupos.push({ ...g, n, nt, nd: listas.slice(0, 9).map((l) => l.length), o: total }); total = o; };
  // esquinas de cada orientación, con u hacia la derecha del dibujo y v hacia abajo
  const LADO = [[(a) => [a[0], a[1], a[5]], (a) => [a[3] - a[0], 0, 0], (a) => [0, 0, a[2] - a[5]]], [(a) => [a[0], a[4], a[2]], (a) => [a[3] - a[0], 0, 0], (a) => [0, 0, a[5] - a[2]]], [(a) => [a[3], a[4], a[2]], (a) => [a[0] - a[3], 0, 0], (a) => [0, a[1] - a[4], 0]], [(a) => [a[0], a[4], a[5]], (a) => [a[3] - a[0], 0, 0], (a) => [0, a[1] - a[4], 0]], [(a) => [a[0], a[4], a[2]], (a) => [0, 0, a[5] - a[2]], (a) => [0, a[1] - a[4], 0]], [(a) => [a[3], a[4], a[5]], (a) => [0, 0, a[2] - a[5]], (a) => [0, a[1] - a[4], 0]]];
  const UV = [(a) => [a[0], 16 - a[5], a[3], 16 - a[2]], (a) => [a[0], a[2], a[3], a[5]], (a) => [16 - a[3], 16 - a[4], 16 - a[0], 16 - a[1]], (a) => [a[0], 16 - a[4], a[3], 16 - a[1]], (a) => [a[2], 16 - a[4], a[5], 16 - a[1]], (a) => [16 - a[5], 16 - a[4], 16 - a[2], 16 - a[1]]];
  const macizo = (x, y, z) => { const i = hay(x, y, z); return i && est[i].macizo; };
  // luz y rincones suaves: cada punta mira los cuatro huecos que la tocan, por delante de la cara
  const suave = (x, y, z, d, p, u, v) => {
    const L = [0, 0, 0, 0], A = [255, 255, 255, 255], n = NOR[d], ej = d < 2 ? 1 : d < 4 ? 2 : 0, j1 = (ej + 1) % 3, j2 = (ej + 2) % 3, c = [x, y, z]; let mejor = -1, t = TONO;
    for (let i = 0; i < 4; i++) {
      const q = p.map((w, j) => w + (i & 1 ? u[j] : 0) + (i > 1 ? v[j] : 0)), cap = Math.floor(q[ej] + n[ej] * 0.49), f1 = q[j1] - 0.5, f2 = q[j2] - 0.5, b1 = Math.floor(f1 + 1e-4), b2 = Math.floor(f2 + 1e-4), w1 = Math.max(0, f1 - b1), w2 = Math.max(0, f2 - b2); let s = 0, l = 0, w = 0, tap = 0;
      for (let h = 0; h < 4; h++) { const pe = (h & 1 ? w1 : 1 - w1) * (h & 2 ? w2 : 1 - w2); if (pe < 1e-3) continue; c[ej] = cap; c[j1] = b1 + (h & 1); c[j2] = b2 + (h >> 1); if (macizo(c[0], c[1], c[2])) { tap += pe; continue; } const k = enLuz(c[0], c[1], c[2]), e = est[hay(c[0], c[1], c[2])]; s += (k < 0 ? (e?.hoja ? 12 : CIELO) : cielo[k]) * pe; if (k >= 0) { l += lamp[k] * pe; if (lamp[k] > mejor) { mejor = lamp[k]; t = tono[k]; } } if (e?.hoja) tap += pe * 0.45; w += pe; }
      if (w > 0) { s /= w; l /= w; } L[i] = (Math.round(s) << 4) | Math.round(l); A[i] = Math.round(255 * (1 - tap * 0.8));
    }
    return [L, A, t];
  };
  const matiz = (x, z, h) => { const a = (azar(x, z, 8) - 0.5) * 12, b = h ? (fbm(x / 40, z / 40 + 11, 2) - 0.5) * 62 : 0; return [226 + a + b, 226 + a + b * 0.25, 226 + a - b * 0.6]; };

  const color = [255, 255, 255], BLANCO = [255, 255, 255, 255];
  const pinta = (x, y, z, i) => {      // un bloque de la casa, un árbol o una mata
    const s = est[i], kl = enLuz(x, y, z), aqui = kl < 0 ? CIELO << 4 : (cielo[kl] << 4) | lamp[kl], t = kl < 0 ? TONO : tono[kl], c = s.hoja || s.planta ? matiz(x, z, true) : color;
    if (s.macizo && NOR.every(([a, b, e]) => macizo(x + a, y + b, z + e))) return;
    for (const q of s.cajas) {
      const fl0 = (q.luce ? F.luce : 0) | (s.hoja ? F.hoja : 0);
      if (q.aspa) { const dib = C(q.aspa), h = q.alto / 16, y0 = y + (q.desde || 0) / 16, dx = s.n === 'short_grass' || s.n === 'fern' ? (azar(x, z, 12) - 0.5) * 0.4 : 0, dz = dx ? (azar(x, z, 13) - 0.5) * 0.4 : 0, LL = [aqui, aqui, aqui, aqui], fl = fl0 | F.hueco | (/^(cave|spore|campfire)/.test(s.n) ? 0 : F.planta), a = 0.12, b = 0.88; for (const [p, u] of [[[a, a], [b - a, b - a]], [[b, b], [a - b, a - b]], [[a, b], [b - a, a - b]], [[b, a], [a - b, b - a]]]) cara(7, [x + p[0] + dx, y0 + h, z + p[1] + dz], [u[0], 0, u[1]], [0, -h, 0], [0, 0, 16, 16], dib, c, fl, LL, BLANCO, t); continue; }
      if (q.plano) { const dib = C(q.plano), yy = y + q.y / 16, L = [aqui, aqui, aqui, aqui]; cara(7, [x, yy, z], [1, 0, 0], [0, 0, 1], [0, 0, 16, 16], dib, color, F.hueco, L, BLANCO, t); if (q.y > 8) cara(7, [x, yy, z + 1], [1, 0, 0], [0, 0, -1], [0, 0, 16, 16], dib, color, F.hueco, L, BLANCO, t); continue; }
      const a = q.c.map((v, k) => v / 16 + [x, y, z][k % 3]);
      for (let d = 0; d < 6; d++) {
        const borde = d & 1 ? q.c[3 + (d === 1 ? 1 : d === 3 ? 2 : 0)] === 16 : q.c[d === 0 ? 1 : d === 2 ? 2 : 0] === 0, n = NOR[d], vi = borde ? hay(x + n[0], y + n[1], z + n[2]) : 0, w = est[vi]; if (borde && w?.macizo) continue;
        if (borde && s.cristal && w?.n === s.n) continue; const dentro = s.hoja && w?.hoja; if (dentro && !(d & 1)) continue;
        const dib = C(Array.isArray(q.t) ? q.t[d] : q.t), p = LADO[d][0](a), u = LADO[d][1](a), v = LADO[d][2](a); let uv = UV[d](q.c); if (q.uv) { const [w0, h0] = [Math.abs(uv[2] - uv[0]), Math.abs(uv[3] - uv[1])]; uv = d < 2 ? [7, 0, 9, 2] : [6, 0, 6 + Math.min(10, w0), h0]; } uv = uv.map((k) => k + (Math.min(uv[1], uv[0]) < 0 ? 16 : 0)); const e = Math.max(uv[2], uv[3]) > 31 ? 16 : 0; if (e) uv = uv.map((k) => k - e); if (Math.max(...uv) > 16) { const h1 = Math.abs(uv[3] - uv[1]), w1 = Math.abs(uv[2] - uv[0]); uv = [0, 0, Math.min(16, w1), Math.min(16, h1)]; }
        const [L, A, tt] = suave(x, y, z, d, p, u, v), cl = clase[dib];
        cara(cl === 2 ? 9 : dentro ? 8 : d, p, u, v, uv, dib, c, fl0 | (cl === 1 ? F.hueco : 0) | (/pulida|ladrillo|hierro|cobre/.test(Array.isArray(q.t) ? q.t[d] : q.t) ? F.liso : 0), q.luce ? [255, 255, 255, 255] : L, A, tt);
      }
    }
  };
  // terreno de s metros por bloque; h y tipo salen de las mismas fórmulas
  const DIB = Object.fromEntries(Object.entries(TERRENO).map(([k, l]) => [k, l.map(C)])), dAgua = C('agua');
  const cielo4 = [240, 240, 240, 240], sinAgua = [255, 255, 255];
  const columna = (x, z, s, h, vec) => {      // x, z y h en bloques de s; vec: alto de norte, sur, oeste y este
    const [n, u, o, e] = vec, p = Math.max(Math.abs(n - u), Math.abs(o - e)) / 2, ys = h * s, tipo = capaDe(x * s, z * s, ys, p), [dt, da, dl] = DIB[tipo], c = matiz(x * s, z * s, tipo === 'hierba'), solo = matiz(x * s, z * s, false), cerca = s === 1;
    const arriba = cerca ? hay(x, h + 1, z) : 0; if (!(arriba && est[arriba].macizo)) { const P = [x, h + 1, z], U = [1, 0, 0], V = [0, 0, 1], [L, A, t] = cerca ? suave(x, h, z, 1, P, U, V) : [cielo4, BLANCO, TONO]; cara(1, P, U, V, [0, 0, 16, 16], da, tipo === 'hierba' ? c : solo, 0, L, A, t); }
    for (let d = 2; d < 6; d++) { let baja = vec[d - 2]; if (s > 1) baja = Math.min(baja, h - 1); for (let y = h; y > baja && y > h - 60; y--) { const nn = NOR[d]; if (cerca && macizo(x + nn[0], y, z + nn[2])) continue; const a = [x, y, z, x + 1, y + 1, z + 1], P = LADO[d][0](a), U = LADO[d][1](a), V = LADO[d][2](a), [L, A, t] = cerca ? suave(x, y, z, d, P, U, V) : [cielo4, BLANCO, TONO]; cara(d, P, U, V, [0, 0, 16, 16], y === h ? dl : tipo === 'hierba' && y < h - 2 ? DIB.piedra[0] : dt, y === h && tipo === 'hierba' ? c : solo, 0, L, A, t); } }
    if (ys < AGUA) { const y = (AGUA + 0.88) / s; cara(9, [x, y, z], [1, 0, 0], [0, 0, 1], [0, 0, 16, 16], dAgua, sinAgua, F.agua, cielo4, BLANCO); }
  };
  const porGrupo = new Map(); for (const [k, i] of extra) { const y = (k % 512) - 128, r = Math.floor(k / 512), z = (r % 2048) - 1024, x = Math.floor(r / 2048) - 1024, q = `${Math.floor(x / GR)},${Math.floor(z / GR)}`; let l = porGrupo.get(q); if (!l) porGrupo.set(q, (l = [])); l.push([x, y, z, i]); }
  let antes = 0;
  for (const [s, hasta] of ANILLOS) {
    const n = hasta / s, a = antes / s, w = 2 * n + 2, al = s === 1 ? null : new Int16Array(w * w); if (al) for (let z = 0; z < w; z++) for (let x = 0; x < w; x++) al[z * w + x] = Math.max(Math.abs(x - n - 0.5), Math.abs(z - n - 0.5)) < a - 2 ? 0 : altoLejos((x - n - 1) * s, (z - n - 1) * s, s);
    const q = s === 1 ? suelo : (x, z) => al[(z + n + 1) * w + x + n + 1];
    for (let gz = -n; gz < n; gz += GR) for (let gx = -n; gx < n; gx += GR) {
      if (gx >= -a && gx < a && gz >= -a && gz < a) continue; empieza(gx * s, gz * s, s);
      for (let z = gz; z < gz + GR; z++) for (let x = gx; x < gx + GR; x++) columna(x, z, s, q(x, z), [q(x, z - 1), q(x, z + 1), q(x - 1, z), q(x + 1, z)]);
      if (s === 1) for (const b of porGrupo.get(`${gx / GR},${gz / GR}`) || []) pinta(...b); acaba();
    }
    antes = hasta; avisa?.(s);
  }

  // ---------- los bloques que llegan volando: casa, jardín y árboles de cerca, y uno de cada tantos más allá ----------
  const vuelan = [], sitio = (x, y, z, arr, lad, c) => vuelan.push([x, y, z, arr, lad, c]);
  for (const [k, i] of extra) { const y = (k % 512) - 128, r = Math.floor(k / 512), z = (r % 2048) - 1024, x = Math.floor(r / 2048) - 1024, s = est[i], q = s.cajas[0]; if (Math.max(Math.abs(x), Math.abs(z + 20)) > 90 || !q?.c || (!s.macizo && !s.hoja && azar(x, z, y) < 0.4)) continue; if (s.macizo && NOR.every(([a, b, c]) => macizo(x + a, y + b, z + c))) continue; const t = q.t; sitio(x, y, z, C(Array.isArray(t) ? t[1] : t), C(Array.isArray(t) ? t[2] : t), Math.floor(azar(x + y, z, 21) * 6)); }
  for (let z = -110; z < 70; z++) for (let x = -90; x < 90; x++) { const d = Math.hypot(x, z + 20); if (d > 88 || (d > 44 && azar(x, z, 22) > 0.4)) continue; const y = suelo(x, z), [, da, dl] = DIB[capaDe(x, z, y, pend(x, z))]; sitio(x, y, z, da, dl, Math.floor(azar(x, z, 23) * 6)); }
  const V = new Int16Array(vuelan.length * 4); vuelan.forEach(([x, y, z, a, l, c], i) => { V[i * 4] = x; V[i * 4 + 1] = y; V[i * 4 + 2] = z; V[i * 4 + 3] = a | (l << 7) | 0; V[i * 4 + 1] = (y & 0xff) | (c << 8); });
  return { caras: u8.slice(0, total * 32).buffer, grupos, tex, capas: Object.fromEntries(capa), vuelan: V.buffer };
}
