// La geometría: la de las consolas viejas y una de verdad que solo sirve para saber qué hay en cada punto y a qué distancia.
import * as T from 'three';
import { valle, dragon } from '../../dragon/motor/carga.js';
import { FICHEROS } from '../../dragon/ficheros.js';
import { baja } from '../../../motor/webgpu/baja.js';

export const azar = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// La cortina: por dónde cae el agua que sale del labio con rozamiento. u de 0 a 1 a lo ancho, T segundos cayendo.
const LABIO = [-18, 182, -430], ANCHO = 26, K = .25, G = 9.81, VZ = 1.76;
const cae = (u, t) => { const e = 1 - Math.exp(-K * t); return [LABIO[0] + (u - .5) * ANCHO * (1 + .02 * t), LABIO[1] - (G / K) * (t - e / K), LABIO[2] + (VZ / K) * e]; };
function cortina(nx, ny, delante = 0) {
  const p = [], uv = [], ix = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const t = 6.4 * j / ny, q = cae(i / nx, t); p.push(q[0], q[1], q[2] + delante); uv.push(i / nx * 4, (182 - q[1]) / 6.5); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  return { p: new Float32Array(p), uv: new Float32Array(uv), ix: new Uint32Array(ix) };
}

// Una malla con solo los vértices que usa.
export function malla({ p, n, uv, col, ix, tinte = [1, 1, 1], huesos }) {
  const m = new Map(), I = new Uint32Array(ix.length); ix.forEach((v, i) => { if (!m.has(v)) m.set(v, m.size); I[i] = m.get(v); });
  const c = m.size, g = new T.BufferGeometry(), pon = (nombre, de, k, C = Float32Array, norma = false) => { const a = new C(c * k); for (const [v, i] of m) for (let q = 0; q < k; q++) a[i * k + q] = de(v, q); g.setAttribute(nombre, new T.BufferAttribute(a, k, norma)); };
  pon('position', (v, q) => p[v * 3 + q], 3); if (n) pon('normal', (v, q) => n[v * 3 + q], 3); if (uv) pon('uv', (v, q) => uv[v * 2 + q], 2); if (n) pon('tinte', (v, q) => (col ? col[v * 3 + q] : tinte[q]), 3);
  if (huesos) { pon('hj', (v, q) => huesos[v * 32 + 24 + q], 4, Uint16Array); pon('hw', (v, q) => huesos[v * 32 + 28 + q], 4, Uint16Array, true); }
  g.setIndex(new T.BufferAttribute(I, 1)); return g;
}
export function normales(p, ix, n = new Float32Array(p.length)) {
  n.fill(0);
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const o of [a, b, c]) { n[o] += x; n[o + 1] += y; n[o + 2] += z; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; } return n;
}
// Los triángulos que se quedan en cada consola, ya elegidos por tools/hornea.mjs.
async function recortes() {
  let b = await baja(new URL('./recortes.pack', import.meta.url).href); if (b[0] === 0x1f) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), o = {}; let p = 4 + n;
  for (const [nombre, l] of cab) { const ix = new Uint32Array(l); let a = 0; for (let i = 0; i < l; i++) { const z = (b[p + i] | (b[p + l + i] << 8) | (b[p + l * 2 + i] << 16) | (b[p + l * 3 + i] << 24)) >>> 0; a += (z >>> 1) ^ -(z & 1); ix[i] = a; } p += l * 4; o[nombre] = ix; }
  return o;
}

/** Tres mundos en listas de [malla, clase]: el malo (dos primeras consolas), el medio (la tercera) y el que solo dice a qué distancia está cada cosa. Al dragón lo mueve la gráfica: `huesos` son sus huesos por fotograma. */
export async function mundo(plano) {
  const r = azar(5), [va, ac, dr, pla, Q] = await Promise.all([valle(FICHEROS['valle.pack']), valle(FICHEROS['acantilados.pack']), dragon(FICHEROS['dragon.glb'], plano), plantas(), recortes()]);
  const roca = [va, ac].map((m) => { const w = new Uint16Array(m.vb.buffer), p = new Float32Array(m.nv * 3); for (let i = 0; i < m.nv; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = m.lo[k] + w[i * 10 + k] / 65535 * m.s[k]; return p; });
  const talla = (cual) => roca.map((p, i) => {
    const ix = Q[cual + i], uv = new Float32Array(p.length / 3 * 2); for (let v = 0; v < uv.length / 2; v++) { uv[v * 2] = p[v * 3] / 14; uv[v * 2 + 1] = p[v * 3 + 2] / 14 + p[v * 3 + 1] / 60; }      // proyectada desde arriba, como quien no sabe: en las paredes se estira
    return malla({ p, n: normales(p, ix), uv, ix });
  }), malas = talla('roca'), medias = talla('foto');
  // el mismo dragón con menos caras, pintado a mano (verde y rojo) o con su foto
  const V = new Float32Array(dr.vb), huesos = new Uint16Array(dr.vb), nv = dr.nv, p0 = new Float32Array(nv * 3), uv0 = new Float32Array(nv * 2); for (let i = 0; i < nv; i++) { p0.set([V[i * 16], V[i * 16 + 1], V[i * 16 + 2]], i * 3); uv0.set([V[i * 16 + 3], V[i * 16 + 7]], i * 2); }
  const bicho = (k, foto) => {
    const iC = Q[`cuerpo${k}`], iA = Q[`ala${k}`], ix = new Uint32Array(iC.length + iA.length); ix.set(iC); ix.set(iA, iC.length);
    const col = new Float32Array(nv * 3); for (const i of iC) col.set(foto ? [1, 1, 0] : [.16, .72, .2], i * 3); for (const i of iA) col.set(foto ? [1, 1, 1] : [.95, .2, .1], i * 3);
    return malla({ p: p0, n: normales(p0, ix), uv: foto ? uv0 : uv0.map((x) => x * 14), col, ix, huesos });
  };
  const caida = (nx, ny, delante) => { const q = cortina(nx, ny, delante); return malla({ ...q, n: normales(q.p, q.ix) }); };
  return {
    dr, malas: [[bicho(0), 0], [caida(9, 26, 1.2), 1], [malas[0], 2], [malas[1], 2], [arboles(pla), 4]], medias: [[bicho(1, true), 0], [caida(24, 60, .8), 1], [medias[0], 2], [medias[1], 2], [cruzadas(pla, r), 4]],
    reales: [[malla({ p: p0, ix: dr.ib, huesos }), 0], [malla(cortina(12, 60)), 1], [medias[0], 2], [medias[1], 2]],
  };
}
async function plantas() {
  let b = await baja(FICHEROS['plantas.pack']); if (b[0] === 0x1f) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = new DataView(b.buffer).getUint32(4, true), J = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))), d = new DataView(b.buffer, 8 + n), L = [];
  for (let i = 0; i < J.n; i++) { const o = i * 16, f = J.fotos[d.getUint8(o + 7) & 127]; L.push({ p: [0, 1, 2].map((k) => J.lo[k] + d.getUint16(o + k * 2, true) / 65535 * J.s[k]), clase: f[6], foto: f, alto: f[5] * 4 ** (d.getUint8(o + 6) / 255 * 2 - 1) }); }
  return L;
}
// Los abetos, en su sitio, pero todos iguales: dos conos de seis lados y un palo.
function arboles(L) {
  const p = [], ix = [], col = [], uv = [], hay = [];
  const cono = (x, y, z, R, h, c, R2 = 0) => { const a = p.length / 3; for (let i = 0; i <= 6; i++) { const w = i / 6 * 6.2832; p.push(x + Math.cos(w) * R, y, z + Math.sin(w) * R, x + Math.cos(w) * R2, y + h, z + Math.sin(w) * R2); col.push(...c, ...c); uv.push(i / 3, 0, i / 3, 1); } for (let i = 0; i < 6; i++) { const q = a + i * 2; ix.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } };
  for (const t of L) if (t.clase === 0 && t.alto > 3) { if (hay.some((q) => Math.hypot(q[0] - t.p[0], q[2] - t.p[2], q[1] - t.p[1]) < 5)) continue; hay.push(t.p); if (hay.length > 900) break; const [x, y, z] = t.p, h = 9; cono(x, y - 1, z, .5, 3.4, [.45, .24, .08], .5); cono(x, y + 2, z, 2.9, h * .6, [.1, .62, .14]); cono(x, y + 5, z, 2.2, h * .6, [.12, .7, .16]); }
  const P = new Float32Array(p), I = new Uint32Array(ix); return malla({ p: P, n: normales(P, I), uv, col, ix: I });
}
// Las plantas de hace veinte años: dos fotos recortadas puestas en cruz.
function cruzadas(L, r) {
  const p = [], ix = [], uv = [], col = [];
  for (const t of L) { if (t.clase > 3 || t.alto < .7) continue; const [x, y, z] = t.p, [u0, v0, u1, v1, an, al] = t.foto, h = t.alto * 1.15, w = h * an / al / 2, g = r() * 3.14; for (const q of [g, g + 1.57]) { const a = p.length / 3, cx = Math.cos(q) * w, cz = Math.sin(q) * w; p.push(x - cx, y - .2, z - cz, x + cx, y - .2, z + cz, x - cx, y + h, z - cz, x + cx, y + h, z + cz); uv.push(u0, v1, u1, v1, u0, v0, u1, v0); for (let i = 0; i < 4; i++) col.push(i > 1 ? 1 : 0, 1, 1); ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
  const P = new Float32Array(p), n = new Float32Array(p.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; return malla({ p: P, n, uv, col, ix });
}
