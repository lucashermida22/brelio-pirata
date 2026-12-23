// Levanta el mundo de un sitio (sitio.js de cada tramo): del terreno y los bloques a caras listas para la gráfica. Sin gráfica: corre en un hilo aparte (obrero.js).
// Cada cara son 32 bytes: esquina, dos lados, trozo de dibujo, dibujo, color, señales, luz y sombra de sus cuatro puntas, y tono de la luz.
import { azar, fbm } from './ruido.js';
import { cajas, cristal, hoja, lleno, luzDe } from './modelos.js';
import { dibujos } from './dibujos.js';

const GR = 32, NOR = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]];
const F = { cruza: 1, luce: 2, agua: 4, planta: 8, hoja: 16, hueco: 32, liso: 64 };
export const ANILLOS = [[1, 128], [2, 256], [4, 640], [8, 1280]];      // metros por bloque y hasta dónde
const TERRENO = { hierba: ['tierra', 'hierba', 'hierba-lado'], nieve: ['piedra', 'nieve', 'nieve-lado'], piedra: ['piedra', 'piedra', 'piedra'], clara: ['piedra-clara', 'piedra-clara', 'piedra-clara'], parda: ['piedra-parda', 'piedra-parda', 'piedra-parda'], arena: ['arena', 'arena', 'arena'], grava: ['grava', 'grava', 'grava'] };
const CIELO = 15, TONO = 0xfe8c, TONOS = [[/copper_lantern|pickle/, 0x8ff6], [/ochre_froglight/, 0xff94], [/verdant_froglight/, 0xd7f6], [/pearlescent/, 0xf6de], [/red_candle/, 0xfbe9], [/crimson/, 0xf2a7], [/lava/, 0xfb68], [/end_rod|amethyst/, 0xf6bf], [/./, TONO]];
const clave = (x, y, z) => ((x + 1024) * 2048 + z + 1024) * 512 + y + 128;

/** sitio: { estructuras: [{ bloques, de, lado, paleta, octetos, en, vale }], luces: [[de, lado]], alto, altoLejos, capaDe, AGUA, agua, color, copaDe, lejos, anillos, planta, pone, vuelan, nether, desde: [[x, z]…] desde dónde se mira } */
export function cuece(sitio, { avisa } = {}) {
  const { AGUA, alto, altoLejos, capaDe, anillos = ANILLOS } = sitio;
  const { capa, datos: tex } = dibujos(), C = (n) => { const q = capa.get(n); if (q === undefined) throw Error(`Falta el dibujo ${n}`); return q; };
  const clase = []; for (let c = 0; c < tex.length; c += 1024) { let v = 0; for (let i = c + 3; i < c + 1024; i += 4) { if (tex[i] > 12 && tex[i] < 243) { v = 2; break; } if (tex[i] <= 12) v = 1; } clase.push(v); }

  // ---------- qué hay en cada sitio ----------
  const est = [null, { n: 'tierra', macizo: true, tapa: 63 }], num = new Map(), extra = new Map();
  const estado = (e) => {
    let i = num.get(e); if (i !== undefined) return i; const l = lleno(e), h = hoja(e), v = cristal(e);
    const q = cajas(e); i = est.length; num.set(e, i); est.push({ e, n: e.split('|')[0], cajas: q, macizo: l && !h && !v, tapa: l && !h && !v ? 63 : 0, hoja: h, cristal: v, luz: luzDe(e), tono: TONOS.find(([r]) => r.test(e))[1], frena: h ? 1 : 0, planta: q.length && q.every((k) => k.aspa || k.plano) }); return i;
  };
  const N1 = anillos[0][1], H = new Int16Array((2 * N1 + 4) ** 2), LH = 2 * N1 + 4;
  for (let z = 0; z < LH; z++) for (let x = 0; x < LH; x++) H[z * LH + x] = alto(x - N1 - 2, z - N1 - 2);
  const suelo = (x, z) => H[(z + N1 + 2) * LH + x + N1 + 2], hay = (x, y, z) => (y <= suelo(x, z) ? 1 : extra.get(clave(x, y, z)) || 0), pon = (x, y, z, e) => { if (y > suelo(x, z)) extra.set(clave(x, y, z), estado(e)); };
  for (const { bloques, de, paleta, octetos = 4, en = [0, 0, 0], vale } of sitio.estructuras) {
    const b = Uint8Array.from(atob(bloques), (c) => c.charCodeAt(0));
    for (let i = 0; i < b.length; i += octetos) { const x = b[i] + de[0] + en[0], y = b[i + 1] + de[1] + en[1], z = b[i + 2] + de[2] + en[2], e = paleta[b[i + 3] + (octetos > 4 ? b[i + 4] * 256 : 0)]; if (!vale || vale(x, y, z, e)) pon(x, y, z, e); }
  }
  sitio.pone?.(pon);

  // árboles, matas y flores: fuera del jardín, que ya trae los suyos
  const pend = (x, z) => Math.max(Math.abs(suelo(x + 1, z) - suelo(x - 1, z)), Math.abs(suelo(x, z + 1) - suelo(x, z - 1))) / 2, libre = (x, y, z) => !extra.has(clave(x, y, z));
  if (sitio.planta) for (let z = -N1 + 6; z < N1 - 6; z++) for (let x = -N1 + 6; x < N1 - 6; x++) { const y = suelo(x, z), p = pend(x, z); if (y > AGUA + 1 && p <= 1.6 && capaDe(x, z, y, p, 1) === 'hierba') sitio.planta(x, y, z, pon, libre); }

  // ---------- luz: del cielo y de las lámparas, solo alrededor de la casa ----------
  const zonas = []; let NL = 0; for (const [[x, y, z], [a, b, c]] of sitio.luces) { zonas.push({ LX: x, LY: y, LZ: z, LW: a, LV: b, LD: c, o: NL }); NL += a * b * c; }
  const cielo = new Uint8Array(NL), lamp = new Uint8Array(NL), tono = new Uint16Array(NL).fill(TONO);
  for (const { LX, LY, LZ, LW, LV, LD, o } of zonas) {
    const n = LW * LV * LD, caja = new Uint16Array(n), ci = cielo.subarray(o, o + n), la = lamp.subarray(o, o + n), to = tono.subarray(o, o + n), cola = [], q = [];
    for (let y = 0; y < LV; y++) for (let z = 0; z < LD; z++) for (let x = 0; x < LW; x++) caja[(y * LD + z) * LW + x] = hay(x + LX, y + LY, z + LZ);
    const llena = (L, q) => { for (let i = 0; i < q.length; i++) { const k = q[i], v = L[k]; if (v < 2) continue; const x = k % LW, z = Math.floor(k / LW) % LD, y = Math.floor(k / LW / LD); for (const [a, b, c] of NOR) { if (x + a < 0 || x + a >= LW || y + b < 0 || y + b >= LV || z + c < 0 || z + c >= LD) continue; const j = k + a + (b * LD + c) * LW, e = est[caja[j]]; if (e?.macizo) continue; const w = v - 1 - (e?.frena || 0); if (w > L[j]) { L[j] = w; if (L === la) to[j] = to[k]; q.push(j); } } } };
    if (!sitio.nether) { for (let z = 0; z < LD; z++) for (let x = 0; x < LW; x++) { let v = CIELO; for (let y = LV - 1; y >= 0; y--) { const k = (y * LD + z) * LW + x, e = est[caja[k]]; if (e?.macizo) break; v -= e?.frena || 0; if (v <= 0) break; ci[k] = v; cola.push(k); } } llena(ci, cola); }
    for (let k = 0; k < n; k++) { const e = est[caja[k]]; if (e?.luz) { la[k] = e.luz; to[k] = e.tono; q.push(k); } } llena(la, q);
  }
  const enLuz = (x, y, z) => { for (const { LX, LY, LZ, LW, LV, LD, o } of zonas) { const a = x - LX, b = y - LY, c = z - LZ; if (a >= 0 && b >= 0 && c >= 0 && a < LW && b < LV && c < LD) return o + (b * LD + c) * LW + a; } return -1; };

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
      for (let h = 0; h < 4; h++) { const pe = (h & 1 ? w1 : 1 - w1) * (h & 2 ? w2 : 1 - w2); if (pe < 1e-3) continue; c[ej] = cap; c[j1] = b1 + (h & 1); c[j2] = b2 + (h >> 1); if (macizo(c[0], c[1], c[2])) { tap += pe; continue; } const k = enLuz(c[0], c[1], c[2]), e = est[hay(c[0], c[1], c[2])]; s += (k < 0 ? (sitio.nether ? 0 : e?.hoja ? 12 : CIELO) : cielo[k]) * pe; if (k >= 0) { l += lamp[k] * pe; if (lamp[k] > mejor) { mejor = lamp[k]; t = tono[k]; } } if (e?.hoja) tap += pe * 0.45; w += pe; }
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
  // de lejos sobra casi todo: los costados que dan la espalda al camino no se ven nunca, y el faldón solo hace falta donde cambia el tamaño del bloque
  const cam = (sitio.desde || [[0, 0]]).reduce((m, [x, z]) => [Math.min(m[0], x - 24), Math.max(m[1], x + 24), Math.min(m[2], z - 24), Math.max(m[3], z + 24)], [1e9, -1e9, 1e9, -1e9]), nadie = (d, x, z, s) => (d === 2 ? cam[2] > z : d === 3 ? cam[3] < z + s : d === 4 ? cam[0] > x : cam[1] < x + s);
  let junto = () => false;
  // con relieve de verdad, la hierba lleva el color de su bioma y de lejos cada copa es un bloque del suyo
  const verde = [0, 1, 2].map((k) => { let q = 0; for (let i = 0; i < 256; i++) q += tex[C('hierba') * 1024 + i * 4 + k]; return q / 256; }), tinte = (real, c) => c.map((v, k) => v * (0.42 + 0.7 * Math.min(1.5, real[k] / verde[k])));
  const copas = (x, z, s, h, q) => {
    const t = sitio.copaDe(x * s, z * s, s); if (!t) return; const cima = (a, b, y) => { const o = sitio.copaDe(a * s, b * s, s); return y + (o ? Math.max(1, Math.round(o.alto / s)) : 0); }, y1 = cima(x, z, h), y0 = s > 2 ? h : h + Math.floor((y1 - h) * 0.4), m = 0.94 + 0.12 * azar(x, z, 8), rosa = t.color[2] > 110 && t.color[0] > 150, c = t.color.map((v, k) => Math.min(255, (rosa ? [236, 172, 200][k] : v * 1.12) * m)), dib = C('nieve');
    cara(1, [x, y1 + 1, z], [1, 0, 0], [0, 0, 1], [0, 0, 16, 16], dib, c, 0, cielo4, BLANCO);
    for (let d = 2; d < 6; d++) { if (nadie(d, x * s, z * s, s)) continue; const [a, , b] = NOR[d], otro = cima(x + a, z + b, q(x + a, z + b)); for (let y = y1; y > Math.max(y0, otro); y--) { const l = [x, y, z, x + 1, y + 1, z + 1]; cara(d, LADO[d][0](l), LADO[d][1](l), LADO[d][2](l), [0, 0, 16, 16], dib, c, 0, cielo4, BLANCO); } }
  };
  const columna = (x, z, s, h, vec) => {      // x, z y h en bloques de s; vec: alto de norte, sur, oeste y este
    const [n, u, o, e] = vec, p = Math.max(Math.abs(n - u), Math.abs(o - e)) / 2, ys = h * s, tipo = capaDe(x * s, z * s, ys, p, s), [dt, da, dl] = DIB[tipo], c = tipo === 'hierba' && sitio.color ? tinte(sitio.color(x * s, z * s, s), matiz(x * s, z * s, false)) : matiz(x * s, z * s, tipo === 'hierba'), solo = matiz(x * s, z * s, false), cerca = s === 1;
    const arriba = cerca ? hay(x, h + 1, z) : 0; if (!(arriba && est[arriba].macizo)) { const P = [x, h + 1, z], U = [1, 0, 0], V = [0, 0, 1], [L, A, t] = cerca ? suave(x, h, z, 1, P, U, V) : [cielo4, BLANCO, TONO]; cara(1, P, U, V, [0, 0, 16, 16], da, tipo === 'hierba' ? c : solo, 0, L, A, t); }
    for (let d = 2; d < 6; d++) { let baja = vec[d - 2]; if (s > 1) { if (junto(x + NOR[d][0], z + NOR[d][2])) baja = Math.min(baja, h - 1); else if (baja >= h) continue; if (nadie(d, x * s, z * s, s)) continue; } for (let y = h; y > baja && y > h - 60; y--) { const nn = NOR[d]; if (cerca && macizo(x + nn[0], y, z + nn[2])) continue; const a = [x, y, z, x + 1, y + 1, z + 1], P = LADO[d][0](a), U = LADO[d][1](a), V = LADO[d][2](a), [L, A, t] = cerca ? suave(x, y, z, d, P, U, V) : [cielo4, BLANCO, TONO]; cara(d, P, U, V, [0, 0, 16, 16], y === h ? dl : tipo === 'hierba' && y < h - 2 ? DIB.piedra[0] : dt, y === h && tipo === 'hierba' ? c : solo, 0, L, A, t); } }
    const ag = sitio.agua ? sitio.agua(x * s, z * s, s) ?? -1e4 : AGUA; if (ys < ag) { const y = (ag + 0.88) / s; cara(9, [x, y, z], [1, 0, 0], [0, 0, 1], [0, 0, 16, 16], dAgua, sinAgua, F.agua, cielo4, BLANCO); }
  };
  const porGrupo = new Map(); for (const [k, i] of extra) { const y = (k % 512) - 128, r = Math.floor(k / 512), z = (r % 2048) - 1024, x = Math.floor(r / 2048) - 1024, q = `${Math.floor(x / GR)},${Math.floor(z / GR)}`; let l = porGrupo.get(q); if (!l) porGrupo.set(q, (l = [])); l.push([x, y, z, i]); }
  let antes = 0;
  for (const [s, hasta] of anillos) {
    const n = hasta / s, a = antes / s, w = 2 * n + 2, al = s === 1 ? null : new Int16Array(w * w); if (al) for (let z = 0; z < w; z++) for (let x = 0; x < w; x++) al[z * w + x] = Math.max(Math.abs(x - n - 0.5), Math.abs(z - n - 0.5)) < a - 2 ? 0 : altoLejos((x - n - 1) * s, (z - n - 1) * s, s);
    const q = s === 1 ? suelo : (x, z) => al[(z + n + 1) * w + x + n + 1];
    junto = (x, z) => { const r = Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5)); return r > n || r < a; };
    for (let gz = -n; gz < n; gz += GR) for (let gx = -n; gx < n; gx += GR) {
      if (gx >= -a && gx < a && gz >= -a && gz < a) continue; empieza(gx * s, gz * s, s);
      if (!sitio.nether) for (let z = gz; z < gz + GR; z++) for (let x = gx; x < gx + GR; x++) { if (Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5)) < a) continue; columna(x, z, s, q(x, z), [q(x, z - 1), q(x, z + 1), q(x - 1, z), q(x + 1, z)]); if (s > 1 && sitio.copaDe) copas(x, z, s, q(x, z), q); }
      if (s === 1) for (const b of porGrupo.get(`${gx / GR},${gz / GR}`) || []) pinta(...b); acaba();
    }
    antes = hasta; avisa?.(s);
  }

  // ---------- los bloques que llegan volando: casa, jardín y árboles de cerca, y uno de cada tantos más allá ----------
  const vuelan = [], vuela = (x, y, z, arr, lad, c) => vuelan.push([x, y, z, arr, lad, c]);
  if (sitio.vuelan) for (const [k, i] of extra) { const y = (k % 512) - 128, r = Math.floor(k / 512), z = (r % 2048) - 1024, x = Math.floor(r / 2048) - 1024, s = est[i], q = s.cajas[0]; if (y > 126 || Math.hypot(x - sitio.vuelan[0], z - sitio.vuelan[1]) > sitio.vuelan[2] || !q?.c || (!s.macizo && !s.hoja && azar(x, z, y) < 0.4)) continue; if (s.macizo && NOR.every(([a, b, c]) => macizo(x + a, y + b, z + c))) continue; const t = q.t; vuela(x, y, z, C(Array.isArray(t) ? t[1] : t), C(Array.isArray(t) ? t[2] : t), Math.floor(azar(x + y, z, 21) * 6)); }
  if (sitio.vuelan) { const [cx, cz, R] = sitio.vuelan; for (let z = cz - R; z < cz + R; z++) for (let x = cx - R; x < cx + R; x++) { const d = Math.hypot(x - cx, z - cz); if (d > R || (d > R / 2 && azar(x, z, 22) > 0.4)) continue; const y = suelo(x, z), [, da, dl] = DIB[capaDe(x, z, y, pend(x, z), 1)]; vuela(x, y, z, da, dl, Math.floor(azar(x, z, 23) * 6)); } }
  const V = new Int16Array(vuelan.length * 4); vuelan.forEach(([x, y, z, a, l, c], i) => { V[i * 4] = x; V[i * 4 + 1] = y; V[i * 4 + 2] = z; V[i * 4 + 3] = a | (l << 8); V[i * 4 + 1] = (y & 0xff) | (c << 8); });
  return { caras: u8.slice(0, total * 32).buffer, grupos, tex, capas: Object.fromEntries(capa), vuelan: V.buffer, lejos: sitio.lejos || 1280 };
}
