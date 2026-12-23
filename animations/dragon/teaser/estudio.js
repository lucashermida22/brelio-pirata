// Lo común a los primeros planos: el dragón solo, con la luz que diga la zona y un telón desenfocado detrás.
import { v } from '../../../motor/webgpu/mates.js';
import { dragon } from '../motor/carga.js';
import { creaDragon } from '../motor/dragon.js';
import { TELON, PANORAMA } from './estudio.wgsl.js';

export const FPS = 30, CABEZA = [0, 1.45, 5.7], CEJA = [0, 0.3168, 0.792];      // con el dragón en reposo: el hueso de la cabeza y, desde él, el de la ceja
export const suave = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const cada = (dur, f) => Array.from({ length: Math.round(dur * FPS) + 1 }, (_, i) => f(i / FPS));

/** Plano con la forma de plano.json a partir de funciones del segundo. */
export function escribe({ nombre, dur, clip, camara = () => ({ pos: [0, 0, 1], target: [0, 0, 0], fov: 30 }), dragon: d = () => ({ pos: [0, 0, 0], quat: [0, 0, 0, 1] }) }) {
  const c = cada(dur, camara), b = cada(dur, d);
  return { plano: nombre, fps: FPS, dur, clip, camara: { pos: c.map((x) => x.pos), target: c.map((x) => x.target), fov: c.map((x) => x.fov) }, dragon: { pos: b.map((x) => x.pos), quat: b.map((x) => x.quat) }, ritmo: c.map(() => 1) };
}

/** Lleva puntos de la cabeza (en reposo, desde su hueso) al mundo. */
export function cabeza(dr, plano) {
  const { H, nh, nf } = dr, h = dr.hueso('cabeza')(0), h2 = dr.hueso('ceja')(0); let k = 0, mejor = 1e9;      // la matriz de la cabeza es la que deja en su sitio los dos huesos: el suyo solo no basta, el cuello también lo cumple
  const lleva = (m, p) => [0, 1, 2].map((a) => m[a * 4] * p[0] + m[a * 4 + 1] * p[1] + m[a * 4 + 2] * p[2] + m[a * 4 + 3]);
  for (let i = 0; i < nh; i++) { const m = H.subarray(i * 12, i * 12 + 12), d = Math.hypot(...v.menos(lleva(m, CABEZA), h)) + Math.hypot(...v.menos(lleva(m, v.mas(CABEZA, CEJA)), h2)); if (d < mejor - 1e-4) { mejor = d; k = i; } }
  const matriz = (t) => { const x = Math.min(nf - 1.001, Math.max(0, t * plano.fps)), i = Math.floor(x), a = (i * nh + k) * 12, b = a + nh * 12; return Array.from({ length: 12 }, (_, c) => H[a + c] + (H[b + c] - H[a + c]) * (x - i)); };
  return { matriz, punto: (t, p) => lleva(matriz(t), v.mas(CABEZA, p)), lado: (t, d) => { const m = matriz(t); return v.norma([0, 1, 2].map((a) => m[a * 4] * d[0] + m[a * 4 + 1] * d[1] + m[a * 4 + 2] * d[2])); } };
}

/** Foto de 360 grados con toda su luz, como la deja tools/amanecer.py: RGBE por planos. */
async function panorama(url, baja) {
  let b = await baja(url); if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const [w, h] = new Uint32Array(b.slice(0, 8).buffer), n = w * h, px = new Uint8Array(n * 4);
  for (let c = 0; c < 4; c++) for (let y = 0; y < h; y++) { let a = 0; for (let x = 0, i = 8 + c * n + y * w; x < w; x++) { a = (a + b[i + x]) & 255; px[(y * w + x) * 4 + c] = a; } }
  return { w, h, px };
}
function sube(k, { w, h, px }) {
  const X = GPUTextureUsage, n = 1 + Math.log2(h), a = k.tex(w, h, 'rgba8unorm', X.TEXTURE_BINDING | X.COPY_DST), t = k.tex(w, h, k.HDR, X.TEXTURE_BINDING | X.STORAGE_BINDING | X.RENDER_ATTACHMENT, { niveles: n });
  k.G.queue.writeTexture({ texture: a }, px, { bytesPerRow: w * 4 }, [w, h]); k.una(PANORAMA, [a, t.createView({ mipLevelCount: 1 })], w / 8, h / 8); k.niveles(t, k.HDR, n); return t;
}

/** Zona de primer plano: el dragón solo, con la luz que diga la zona y un telón desenfocado detrás. */
export const estudio = (base, { id, plano, camara, sol, esol, entorno, foco, exposicion, piezas, detalle, mojado = 0.8, cielo, piel }) => ({
  id, base,
  async carga({ url, baja }) {
    const L = v.norma(sol), X = v.norma(v.cruz([0, 1, 0], L)), T = [-60, 60];
    const dr = await dragon(url('dragon.glb'), plano, baja.cuenta, piel && url(piel)), c = cada(plano.dur, camara(cabeza(dr, plano)));
    plano.camara = { pos: c.map((x) => x.pos), target: c.map((x) => x.target), fov: c.map((x) => x.fov) };      // la cámara se pone respecto a la cabeza, que ya está posada
    return { plano, dr, foto: cielo && await panorama(url(cielo), baja), solar: { X, Y: v.cruz(L, X), L, x: T, y: T, z: T }, esol, lejos: 200, comun: entorno, diafragma: exposicion };
  },
  async monta(k) {
    if (cielo) k.pon('cielo', sube(k, k.datos.foto));
    const { dr } = k.datos, cab = cabeza(dr, plano), telon = await k.pinta(TELON, k.capa(k.L0), { n: 'telón', pro: 'mira' });
    const bicho = await creaDragon(k, dr, { ambiente: '\n', detalle, estado: () => [mojado, 0, 0, 0] });      // la luz ya viene en lo común de la zona
    return [bicho, { prepara(f) { Object.assign(f.foco, { pos: cab.punto(f.t, foco.punto), radio: foco.radio, fondo: 6 }); } }, ...await piezas(k, dr, cab), { opaco(q) { q.setPipeline(telon); q.draw(3); } }];
  },
});
