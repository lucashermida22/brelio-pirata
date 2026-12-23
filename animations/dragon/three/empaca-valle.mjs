// Encoge el valle para la web: node empaca-valle.mjs CARPETA_VALLE SALIDA. Hace falta `npm i --no-save meshoptimizer`.
// Los trozos lejos de la cámara (plano.json) van con menos triángulos, sin tocar sus bordes.
// Vértice de 20 bytes: posición u16 dentro de su trozo + normal i8 + color (musgo, humedad, cielo) + luz cocida; todo comprimido con meshopt.
import fs from 'node:fs';
import { MeshoptEncoder as E, MeshoptSimplifier as F } from 'meshoptimizer';
await E.ready; await F.ready; const [, , D, O] = process.argv; fs.mkdirSync(O, { recursive: true });
const b = fs.readFileSync(`${D}/valle.glb`), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), ini = 28 + n, lee = (i, C, k) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], o = ini + (v.byteOffset || 0) + (a.byteOffset || 0), c = b.subarray(o, o + a.count * k * C.BYTES_PER_ELEMENT); return new C(c.buffer.slice(c.byteOffset, c.byteOffset + c.length)); };
const cam = JSON.parse(fs.readFileSync(`${D}/plano.json`)).camara.pos, T = [], S = []; let tri = 0; let q = 0; const mete = (u) => { const r = [q, u.length]; S.push(Buffer.from(u)); q += u.length; return r; };
for (const m of j.meshes) for (const p of m.primitives) {
  const A = p.attributes, P = lee(A.POSITION, Float32Array, 3), N = lee(A.NORMAL, Float32Array, 3), c0 = lee(A.COLOR_0, Uint8Array, 4), c1 = lee(A.COLOR_1, Uint8Array, 4), I0 = lee(p.indices, Uint32Array, 1); let I = I0;
  const me = [0, 1, 2].map((c) => { let a = 1e9, z = -1e9; for (let i = c; i < P.length; i += 3) { a = Math.min(a, P[i]); z = Math.max(z, P[i]); } return (a + z) / 2; }), d = Math.min(...cam.map((c) => Math.hypot(c[0] - me[0], c[2] - me[2]))), k = d < 110 ? 1 : d < 200 ? .5 : d < 350 ? .25 : .12;
  if (k < 1) { const n = P.length / 3, Q = new Float32Array(n * 5); for (let i = 0; i < n; i++) Q.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], c0[i * 4] / 255, c1[i * 4] / 255], i * 5); [I] = F.simplifyWithAttributes(I0, P, 3, Q, 5, [.4, .4, .4, .5, .5], null, Math.floor(I0.length * k / 3) * 3, 1, ['LockBorder']); } tri += I.length / 3;
  const [re, v] = E.reorderMesh(I, true, true);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); } const e = Math.max(...hi.map((x, i) => x - lo[i])) / 65535, B = new Uint8Array(v * 20), V = new DataView(B.buffer);
  for (let i = 0; i < re.length; i++) { const o = re[i] * 20; if (re[i] === 0xffffffff) continue; for (let c = 0; c < 3; c++) { V.setUint16(o + c * 2, Math.round((P[i * 3 + c] - lo[c]) / e), true); V.setInt8(o + 8 + c, Math.round(N[i * 3 + c] * 127)); } for (let c = 0; c < 3; c++) { B[o + 12 + c] = c0[i * 4 + c]; B[o + 16 + c] = c1[i * 4 + c]; } }
  T.push({ v, i: I.length, lo, e, V: mete(E.encodeVertexBuffer(B, v, 20)), I: mete(E.encodeIndexBuffer(new Uint8Array(I.buffer), I.length, 4)) });
}
// relieve y máscaras a la mitad de lado: alturas en u16, máscaras en u8
const H = fs.readFileSync(`${D}/relieve.bin`), h = new Float32Array(H.buffer.slice(H.byteOffset, H.byteOffset + H.length)), M = fs.readFileSync(`${D}/materiales.bin`), L = Math.sqrt(h.length), l = L / 2, h2 = new Uint16Array(l * l), M2 = new Uint8Array(l * l * 4); let a = 1e9, z = -1e9; for (const x of h) { a = Math.min(a, x); z = Math.max(z, x); }
for (let y = 0; y < l; y++) for (let x = 0; x < l; x++) { const i = [2 * y * L + 2 * x, 2 * y * L + 2 * x + 1, (2 * y + 1) * L + 2 * x, (2 * y + 1) * L + 2 * x + 1]; h2[y * l + x] = Math.round((i.reduce((s, k) => s + h[k], 0) / 4 - a) / (z - a) * 65535); for (let c = 0; c < 4; c++) M2[(y * l + x) * 4 + c] = i.reduce((s, k) => s + M[k * 4 + c], 0) / 4; }
const J = JSON.parse(fs.readFileSync(`${D}/valle.json`)); J.n = l; J.alturas = [a, z]; J.malla = T; fs.writeFileSync(`${O}/valle.json`, JSON.stringify(J)); fs.writeFileSync(`${O}/valle.bin`, Buffer.concat(S)); fs.writeFileSync(`${O}/relieve.bin`, Buffer.from(h2.buffer)); fs.writeFileSync(`${O}/materiales.bin`, M2);
console.log(T.length, 'trozos', (tri / 1e6).toFixed(2), 'M tri', (q / 1e6).toFixed(1), 'MB');
