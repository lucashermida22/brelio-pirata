// Lee las piezas que comparte con el motor propio: fotos por capas y mallas .pack
import * as T from 'three/webgpu';
export const pide = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error('Falta ' + u); return r.arrayBuffer(); };
// fotos de hojas: `-color.webp` trae el color a la izquierda y la transparencia a la derecha. El color se extiende por debajo de lo transparente para que al reducirse no salga un borde oscuro
export async function capas(base, N, n) {
  const lee = async (f, w) => { const im = await createImageBitmap(await (await fetch(`${base}-${f}.webp`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = new OffscreenCanvas(w, im.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x.getImageData(0, 0, w, c.height).data; };
  const [a, b] = await Promise.all([lee('color', N * 2), lee('relieve', N)]), C = new Uint8Array(N * N * 4 * n), R = new Uint8Array(N * N * 4 * n);
  for (let k = 0; k < n; k++) {
    const P = [[N, new Float32Array(N * N * 4)]]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = (y * N + x) * 4, i = ((k * N + y) * N * 2 + x) * 4, al = a[i + N * 4] / 255, p = P[0][1]; for (let e = 0; e < 3; e++) p[q + e] = a[i + e] * al; p[q + 3] = al; }
    for (let l = N >> 1; l >= 1; l >>= 1) { const [m, s] = P[P.length - 1], d = new Float32Array(l * l * 4); for (let y = 0; y < l; y++) for (let x = 0; x < l; x++) for (let e = 0; e < 4; e++) d[(y * l + x) * 4 + e] = (s[(2 * y * m + 2 * x) * 4 + e] + s[(2 * y * m + 2 * x + 1) * 4 + e] + s[((2 * y + 1) * m + 2 * x) * 4 + e] + s[((2 * y + 1) * m + 2 * x + 1) * 4 + e]) / 4; P.push([l, d]); }
    const o = k * N * N * 4; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = (y * N + x) * 4, i = ((k * N + y) * N * 2 + x) * 4, j = ((k * N + y) * N + x) * 4; let l = 0; while (l < P.length - 1 && P[l][1][((y >> l) * P[l][0] + (x >> l)) * 4 + 3] < .06) l++; const [m, s] = P[l], z = ((y >> l) * m + (x >> l)) * 4, w = Math.max(s[z + 3], 1e-4); for (let e = 0; e < 3; e++) { C[o + q + e] = Math.min(255, s[z + e] / w); R[o + q + e] = b[j + e]; } C[o + q + 3] = a[i + N * 4]; R[o + q + 3] = 255; }
  }
  const t = (d, c) => { const x = new T.DataArrayTexture(d, N, N, n); x.colorSpace = c; x.wrapS = x.wrapT = T.RepeatWrapping; x.magFilter = T.LinearFilter; x.minFilter = T.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 4; x.needsUpdate = true; return x; };
  return { color: t(C, T.SRGBColorSpace), relieve: t(R, T.NoColorSpace) };
}
// roca escaneada (VAL2, tools/acantilados.py): trozos con posición, normal, musgo/humedad/cielo y la misma luz cocida que el valle
export async function roca(u) {
  const b = await new Response(new Blob([await pide(u)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(4, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), { nv, ni } = J, B = new Uint8Array(b, 8 + n); let o = 0; const plano = (k) => { const x = B.subarray(o, o + k); o += k; return x; };
  const P = new Float32Array(nv * 3); for (let c = 0; c < 3; c++) { const l = plano(nv), h = plano(nv); let a = 0; for (let i = 0; i < nv; i++) { a = (a + (l[i] | h[i] << 8)) & 65535; P[i * 3 + c] = J.lo[c] + a / 65535 * J.s[c]; } }
  const N = new Int8Array(nv * 4), nx = plano(nv), nz = plano(nv); for (let i = 0; i < nv; i++) { let x = (nx[i] << 24 >> 24) / 127, z = (nz[i] << 24 >> 24) / 127; const y = 1 - Math.abs(x) - Math.abs(z), q = Math.max(-y, 0); x -= Math.sign(x) * q; z -= Math.sign(z) * q; const l = 127 / Math.hypot(x, y, z); N[i * 4] = x * l; N[i * 4 + 1] = y * l; N[i * 4 + 2] = z * l; }
  const suma = () => { const x = plano(nv), r = new Uint8Array(nv); let a = 0; for (let i = 0; i < nv; i++) r[i] = a = (a + x[i]) & 255; return r; }, L = [0, 1, 2, 3].map(suma), M = [0, 1, 2, 3].map(suma), c0 = new Uint8Array(nv * 4), c1 = new Uint8Array(nv * 4); for (let i = 0; i < nv; i++) { c0.set([M[0][i], M[1][i], L[3][i], 255], i * 4); c1.set([L[0][i], L[1][i], L[2][i], 255], i * 4); }
  const Z = [0, 1, 2, 3].map(() => plano(ni)), I = new Uint32Array(ni); { let a = 0; for (let i = 0; i < ni; i++) { const z = (Z[0][i] | Z[1][i] << 8 | Z[2][i] << 16 | Z[3][i] << 24) >>> 0; a += (z >>> 1) ^ -(z & 1); I[i] = a; } }
  const at = { position: new T.BufferAttribute(P, 3), normal: new T.BufferAttribute(N, 4, true), color: new T.BufferAttribute(c0, 4, true), color_1: new T.BufferAttribute(c1, 4, true) };
  return J.trozos.map((t) => { const g = new T.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(new T.BufferAttribute(I.slice(t.i, t.i + t.n), 1)); g.boundingBox = new T.Box3(new T.Vector3(...t.lo), new T.Vector3(...t.hi)); g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere()); return g; });
}
