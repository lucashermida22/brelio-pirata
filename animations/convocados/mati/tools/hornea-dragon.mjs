// Saca assets/dragon-tinta.bin: el dragón del tráiler, ligero, para salir dibujado detrás del Stand. Se alza como en «asoma», con las alas de «vuela» y la boca de «ruge».
//   node animations/convocados/mati/tools/hornea-dragon.mjs dragon.glb      (el de lerelio-trailer/plano-01; necesita ImageMagick)
// Formato: uint32 con el largo de la cabecera, cabecera JSON { nv, ni, nh, nf, fps, desde, trozos: { nombre: [byte, largo] } } y los trozos.
//   v     28 bytes por vértice: posición (3 float32), normal (4 snorm8; la cuarta, 1 si es ala), uv (2 unorm16), huesos (4 uint8), pesos (4 unorm8)
//   filo  un float32 por vértice: metros hasta el borde de la membrana (9 si no es ala)     h  por fotograma y hueso, 12 float32: las tres primeras filas de su matriz
//   im    webp de 2048 × 3072: el color del cuerpo arriba y el del ala abajo
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { lee } from '../esqueleto.js';
import { DRAGON } from '../acto.js';

const b = fs.readFileSync(process.argv[2]), g = lee(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), { nombre: 'dragon' }), F = g.figuras.dragon, nh = F.huesos.length, FPS = 30;
const nv = g.mallas.reduce((a, m) => a + m.datos[0].length / 3, 0), ni = g.mallas.reduce((a, m) => a + m.idx.length, 0), V = Buffer.alloc(nv * 28), filo = new Float32Array(nv).fill(9), I = new Uint32Array(ni);
let o = 0, oi = 0;
for (const m of g.mallas) {
  const [P, N, U] = m.datos, J = m.datos[6], W = m.datos[7], n = P.length / 3, ala = m.material === 'ala';
  for (let i = 0; i < n; i++) {
    const q = (o + i) * 28; for (let c = 0; c < 3; c++) { V.writeFloatLE(P[i * 3 + c], q + c * 4); V.writeInt8(Math.round(N[i * 3 + c] * 127), q + 12 + c); } V.writeInt8(ala ? 127 : 0, q + 15);
    const u = [U[i * 2], ala ? (2 + U[i * 2 + 1]) / 3 : U[i * 2 + 1] * 2 / 3]; u.forEach((x, c) => V.writeUInt16LE(Math.round(Math.min(1, Math.max(0, x)) * 65535), q + 16 + c * 2));
    const w = [0, 1, 2, 3].map((c) => Math.round(W[i * 4 + c] * 255)); w[w.indexOf(Math.max(...w))] += 255 - w.reduce((a, x) => a + x, 0); for (let c = 0; c < 4; c++) { V.writeUInt8(J[i * 4 + c], q + 20 + c); V.writeUInt8(w[c], q + 24 + c); }
  }
  m.idx.forEach((x, i) => { I[oi + i] = x + o; });
  if (ala) {      // el borde: lados con un solo triángulo, juntando los vértices repetidos por las costuras
    const K = Array.from({ length: n }, (_, i) => [0, 1, 2].map((c) => P[i * 3 + c].toFixed(3)).join()), L = new Map(); for (let t = 0; t < m.idx.length; t += 3) for (let c = 0; c < 3; c++) { const x = m.idx[t + c], y = m.idx[t + (c + 1) % 3], k = [K[x], K[y]].sort().join('|'); if (K[x] !== K[y]) L.set(k, L.has(k) ? null : [x, y]); }
    const S = [...L.values()].filter(Boolean).map((s) => s.map((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]])); console.log('lados del borde del ala', S.length);
    for (let i = 0; i < n; i++) { const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; let d = 81; for (const [x, y] of S) { const e = y.map((v, c) => v - x[c]), k = Math.min(1, Math.max(0, e.reduce((a, v, c) => a + v * (p[c] - x[c]), 0) / e.reduce((a, v) => a + v * v, 0))); d = Math.min(d, e.reduce((a, v, c) => a + (p[c] - x[c] - v * k) ** 2, 0)); } filo[o + i] = Math.sqrt(d); }
  }
  o += n; oi += m.idx.length;
}
const BOCA = /^(mandibula|ceja|garganta)$/, paso = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, nombre = (i) => g.nombres[i];
const ALA = /^(escapula|hombro|codo|mano|dedo|membrana)/, bate = (c) => (2.55 + .85 * paso(.45, 1.7, c) + .22 * paso(1.5, 2.9, c)) % 3;      // las alas, de «vuela»: las abre del todo y las deja abiertas
const alza = (c) => .86 + .50 * paso(.5, 1.75, c) + .05 * paso(1.7, 2.75, c);      // qué segundo de «asoma» toca: abre las alas y casi se para
// retoques sobre los clips, en grados: la cabeza mira abajo, hacia la cámara
const MAS = { cabeza: [24, 0, 0], cuello4: [8, 0, 0] }, por = ([a, b, c, d], [x, y, z, w]) => [d * x + a * w + b * z - c * y, d * y - a * z + b * w + c * x, d * z + a * y - b * x + c * w, d * w - a * x - b * y - c * z];
const gira = (q, g3) => { const l = Math.hypot(...g3) * Math.PI / 360, m = Math.hypot(...g3); return por([...g3.map((x) => x / m * Math.sin(l)), Math.cos(l)], q); };
function pose(c) { const E = g.estado('asoma', alza(c)), R = g.estado('ruge', c), Z = g.estado('vuela', bate(c)), k = paso(.6, 1.6, c); return { ...E, L: E.L.map((l, i) => (BOCA.test(nombre(i)) ? R.L[i] : ALA.test(nombre(i)) ? Z.L[i] : MAS[nombre(i)] ? { ...l, q: gira(l.q, MAS[nombre(i)].map((x) => x * (.35 + .65 * k))) } : l)) }; }
const nf = Math.round((DRAGON.clip[1] - DRAGON.clip[0]) * FPS) + 1, H = new Float32Array(nf * nh * 12), T = new Float32Array((nh + 1) * 16);
for (let f = 0; f < nf; f++) { g.huesos(pose(DRAGON.clip[0] + f / FPS), 'dragon', T); for (let j = 0; j < nh; j++) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) H[(f * nh + j) * 12 + r * 4 + c] = T[j * 16 + c * 4 + r]; }
const tmp = fs.mkdtempSync('/tmp/dragon-'), im = (n) => { fs.writeFileSync(`${tmp}/${n}.webp`, g.imagen(n)); return `${tmp}/${n}.webp`; };
execFileSync('convert', [im('dragon_color'), '-resize', '2048x2048!', '(', im('ala_color'), '-resize', '2048x1024!', ')', '-append', '-quality', '82', `${tmp}/todo.webp`]);
const B = { v: V, filo: Buffer.from(filo.buffer), i: Buffer.from(I.buffer), h: Buffer.from(H.buffer), im: fs.readFileSync(`${tmp}/todo.webp`) }, trozos = {}; let q = 0; for (const [k, x] of Object.entries(B)) { trozos[k] = [q, x.length]; q += Math.ceil(x.length / 4) * 4; }
let C = Buffer.from(JSON.stringify({ nv, ni, nh, nf, fps: FPS, desde: DRAGON.clip[0], trozos })); C = Buffer.concat([C, Buffer.alloc((4 - C.length % 4) % 4, 32)]); const L = Buffer.alloc(4); L.writeUInt32LE(C.length);
const sale = new URL('../assets/dragon-tinta.bin', import.meta.url).pathname; fs.writeFileSync(sale, Buffer.concat([L, C, ...Object.values(B).flatMap((x) => [x, Buffer.alloc((4 - x.length % 4) % 4)])])); fs.rmSync(tmp, { recursive: true });
console.log(sale, (fs.statSync(sale).size / 1e6).toFixed(1) + ' MB', { nv, ni, nh, nf });
