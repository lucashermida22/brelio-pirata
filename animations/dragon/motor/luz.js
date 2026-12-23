// Luz indirecta cocida, para los dos motores (sin librerías). La hace tools/luz/cuece.py; aquí solo se lee.
//   sondas: 12 números por punto de la rejilla (media y dirección de la luz, por color) en una textura 3D rgba16float con tres pisos en z, para no pasar de 16 texturas por sombreador
//   reflejos: panorámica del valle vista desde la ruta del dragón, en varios momentos, con un nivel por rugosidad (rgb9e5)
//   dragón: K formas por vértice (int8) que una tabla mueve en el tiempo → [paso delante, paso detrás, √rebote delante, √rebote detrás]
import { baja } from '../../../motor/webgpu/baja.js';

async function abre(url, cuenta) {
  let b = await baja(url, cuenta);
  if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = new DataView(b.buffer, b.byteOffset).getUint32(4, true);
  return { c: JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))), b, o: 8 + n };
}
const caja = (v, k) => v.map((x) => x.toFixed(k));

/** Lee los tres ficheros. donde: la carpeta, o la función url() de la zona. */
export async function luz(donde, cuenta) {
  const pide = (n, f) => abre(typeof donde === 'function' ? donde(n) : new URL(n, new URL(donde, location.href)).href, cuenta).then(f);
  const [sondas, reflejos, dragon] = await Promise.all([
    pide('sondas.pack', ({ c, b, o }) => {
      const n = c.dim[0] * c.dim[1] * c.dim[2], T = new Uint16Array(n * 12);
      for (let k = 0; k < 12; k++) { const s = (k >> 2) * n * 4 + (k & 3); let a = 0, p = o + k * n * 2; for (let i = 0; i < n; i++) { a = (a + b[p + i] + (b[p + n + i] << 8)) & 65535; T[i * 4 + s] = a; } }
      return { ...c, datos: T };
    }),
    pide('reflejos.pack', ({ c, b, o }) => {      // capas[momento][nivel]
      const capas = c.t.map(() => Array.from({ length: c.niveles }, (_, k) => { const w = c.ancho >> k, n = (w * w) / 2, d = new Uint32Array(n), q = new Uint8Array(d.buffer); for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) q[i * 4 + j] = b[o + j * n + i]; o += n * 4; return d; }));
      return { ...c, capas };
    }),
    pide('dragon-luz.pack', ({ c, b, o }) => {
      const { nv, k, nt } = c, tab = new Float32Array(b.slice(o, o + nt * k * 32).buffer), q = new Int8Array(nv * k); o += nt * k * 32;
      for (let j = 0; j < k; j++) for (let i = 0; i < nv; i++) q[i * k + j] = b[o + j * nv + i];
      return { ...c, tab, q };
    }),
  ]);
  return { sondas, reflejos, dragon };
}
/** Momento del plano → capa (con decimales) de la panorámica. */
export const capaDe = (r, t) => { let i = 0; while (i < r.t.length - 2 && r.t[i + 1] < t) i++; return i + Math.min(1, Math.max(0, (t - r.t[i]) / (r.t[i + 1] - r.t[i]))); };
/** Tabla del dragón en el segundo t: k filas de 8. */
export function tablaDe(d, t, sale = new Float32Array(d.k * 8)) {
  const x = Math.min(d.nt - 1.001, Math.max(0, t * d.fps)), i = Math.floor(x), f = x - i, n = d.k * 8;
  for (let j = 0; j < n; j++) sale[j] = d.tab[i * n + j] * (1 - f) + d.tab[(i + 1) * n + j] * f; return sale;
}
const media = (h) => { const e = (h >> 10) & 31, m = h & 1023; return e ? 2 ** (e - 15) * (1 + m / 1024) : (2 ** -14 * m) / 1024; };      // la luz media nunca es negativa
/** Luz media en un punto, en el procesador: para lo que se alumbra entero con un solo color. */
export function ambienteEn({ lo, paso, dim: [sx, sy, sz], datos }, p) {
  const q = p.map((x, i) => Math.min([sx, sy, sz][i] - 1.001, Math.max(0, (x - lo[i]) / paso[i]))), a = q.map(Math.floor), f = q.map((x, i) => x - a[i]), r = [0, 0, 0];
  for (let k = 0; k < 8; k++) { const d = [k & 1, (k >> 1) & 1, k >> 2], w = d.reduce((s, b, i) => s * (b ? f[i] : 1 - f[i]), 1), o = (((a[2] + d[2]) * sy + a[1] + d[1]) * sx + a[0] + d[0]) * 4; for (let c = 0; c < 3; c++) r[c] += w * media(datos[o + c]); }
  return r;
}
/** Panorámicas en una sola foto con niveles, una debajo de otra: el hueco 14 del grupo 0 es de dos dimensiones. */
export const apila = ({ ancho, niveles, capas }) => Array.from({ length: niveles }, (_, k) => { const w = ancho >> k, h = w / 2, d = new Uint32Array(w * h * capas.length); capas.forEach((c, i) => d.set(c[k], i * w * h)); return { w, h: h * capas.length, d }; });
/** Deja las dos texturas en los huecos 11 y 14 del núcleo (motor/webgpu/index.js). */
export function enchufa(k, { sondas: s, reflejos: r }) {
  const uso = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST, [x, y, z] = s.dim, so = k.tex(x, y, 'rgba16float', uso, { capas: z * 3, dim: '3d' }), pa = k.tex(r.ancho, (r.ancho / 2) * r.capas.length, 'rgb9e5ufloat', uso, { niveles: r.niveles });
  k.G.queue.writeTexture({ texture: so }, s.datos, { bytesPerRow: x * 8, rowsPerImage: y }, [x, y, z * 3]);
  apila(r).forEach(({ w, h, d }, i) => k.G.queue.writeTexture({ texture: pa, mipLevel: i }, d, { bytesPerRow: w * 4 }, [w, h]));
  k.pon(11, so); k.pon(14, pa);
}
/** WGSL para la zona (va en su comun). Usa los huecos 11 y 14; quien lo llame necesita L0 y f.g0. */
export const LUZ = ({ sondas: s, reflejos: r }) => /* wgsl */`
@group(0) @binding(11) var tSondas: texture_3d<f32>; @group(0) @binding(14) var tPanorama: texture_2d<f32>;
const SLO = vec3f(${caja(s.lo, 3)}); const SMED = vec3f(${caja(s.dim.map((n, i) => n * s.paso[i]), 3)}); const SMIT = vec3f(${caja(s.paso.map((p) => p / 2), 3)}); const SBOR = ${(.5 / s.dim[2]).toFixed(6)}; const RMOM = ${r.t.length}.; const RALTO = ${r.ancho / 2}.;
fn sondaEn(p: vec3f) -> vec3f { let q = (p - SLO + SMIT) / SMED; return vec3f(q.xy, clamp(q.z, SBOR, 1. - SBOR) / 3.); }
fn sondaPiso(q: vec3f, k: f32) -> vec4f { return textureSampleLevel(tSondas, sFij, q + vec3f(0., 0., k / 3.), 0.); }
// luz que llega de media a un punto: agua, gotas, bruma
fn luzMedia(p: vec3f) -> vec3f { return sondaPiso(sondaEn(p), 0.).rgb; }
// luz indirecta que recibe una superficie que mira hacia n. Difuso = albedo · indirecta
fn indirecta(p: vec3f, n: vec3f) -> vec3f {
  let q = sondaEn(p); let a = sondaPiso(q, 0.); let b = sondaPiso(q, 1.); let c = sondaPiso(q, 2.);
  let R = max(a.rgb, vec3f(1e-4)); let X = vec3f(a.a, b.rg); let Y = vec3f(b.ba, c.r); let Z = c.gba;
  let l = sqrt(X * X + Y * Y + Z * Z) + vec3f(1e-6); let co = (X * n.x + Y * n.y + Z * n.z) / l; let k = min(l / R, vec3f(1.)); let e = 1. + 2. * k; let m = (1. - k) / (1. + k);
  return R * (m + (1. - m) * (e + 1.) * pow(.5 + .5 * co, e));      // armónicos de orden 1, versión sin valores negativos
}
// lo que se refleja en la dirección d, según la rugosidad y el momento (capaDe)
fn reflejoEn(d: vec3f, rug: f32, momento: f32) -> vec3f {
  let n = min(rug * (6.1 - 1.1 * rug), ${r.niveles - 1}.); let bor = .5 * exp2(ceil(n)) / RALTO; let u = uvCielo(d); let y = clamp(u.y, bor, 1. - bor); let i = floor(momento);
  return mix(textureSampleLevel(tPanorama, sRep, vec2f(u.x, (y + i) / RMOM), n).rgb, textureSampleLevel(tPanorama, sRep, vec2f(u.x, (y + min(i + 1., RMOM - 1.)) / RMOM), n).rgb, momento - i);
}
`;
/** Lo que creaDragon espera de la luz de una zona con sondas. */
export const AMBIENTE_LUZ = /* wgsl */`fn ambiente(p: vec3f, N: vec3f) -> vec3f { return indirecta(p, N); }
fn reflejo(p: vec3f, d: vec3f, rug: f32, momento: f32) -> vec3f { return reflejoEn(d, rug, momento); }
`;
