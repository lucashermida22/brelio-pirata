// La geometría de los dos mundos: la de verdad (solo para saber qué hay en cada punto y a qué distancia) y la cutre.
import * as T from 'three';
import { MeshoptSimplifier as S } from 'meshoptimizer';
import { valle, dragon } from '../../dragon/motor/carga.js';
import { baja } from '../../../motor/webgpu/baja.js';

export const azar = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const de = new URL('../../dragon/assets/', import.meta.url).href;

// La cortina: por dónde cae el agua que sale del labio con rozamiento. u de 0 a 1 a lo ancho, T segundos cayendo.
const LABIO = [-18, 182, -430], ANCHO = 26, K = .25, G = 9.81, VZ = 1.76;
const cae = (u, t) => { const e = 1 - Math.exp(-K * t); return [LABIO[0] + (u - .5) * ANCHO * (1 + .02 * t), LABIO[1] - (G / K) * (t - e / K), LABIO[2] + (VZ / K) * e]; };
function cortina(nx, ny, delante = 0) {
  const p = [], uv = [], ix = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const t = 6.4 * j / ny, q = cae(i / nx, t); p.push(q[0], q[1], q[2] + delante); uv.push(i / nx * 4, (182 - q[1]) / 6.5); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  return { p: new Float32Array(p), uv: new Float32Array(uv), ix: new Uint32Array(ix) };
}

// Triángulos sueltos, cada uno con su centro, sus esquinas y su azar: así se pueden soltar de uno en uno.
export function suelta({ p, n, uv, col, ix, clase, tinte }, r) {
  const m = ix.length, P = new Float32Array(m * 3), N = new Float32Array(m * 3), U = new Float32Array(m * 2), C = new Float32Array(m * 3), Z = new Float32Array(m * 4), O = new Float32Array(m * 3), K = new Float32Array(m);
  for (let t = 0; t < m; t += 3) {
    const a = r(), b = r(), c = r(), g = r();
    for (let k = 0; k < 3; k++) {
      const v = ix[t + k], o = t + k;
      for (let q = 0; q < 3; q++) { P[o * 3 + q] = p[v * 3 + q]; N[o * 3 + q] = n[v * 3 + q]; C[o * 3 + q] = (p[ix[t] * 3 + q] + p[ix[t + 1] * 3 + q] + p[ix[t + 2] * 3 + q]) / 3; O[o * 3 + q] = col ? col[v * 3 + q] : tinte[q]; }
      U[o * 2] = uv ? uv[v * 2] : 0; U[o * 2 + 1] = uv ? uv[v * 2 + 1] : 0; Z.set([a, b, c, g], o * 4); K[o] = k;
    }
  }
  const g = new T.BufferGeometry(); const pon = (s, a, n) => g.setAttribute(s, new T.BufferAttribute(a, n));
  pon('position', P, 3); pon('normal', N, 3); pon('uv', U, 2); pon('centro', C, 3); pon('azar', Z, 4); pon('tinte', O, 3); pon('esquina', K, 1); g.userData = { ix, clase };
  return g;
}
export function normales(p, ix, n = new Float32Array(p.length)) {
  n.fill(0);
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const o of [a, b, c]) { n[o] += x; n[o + 1] += y; n[o + 2] += z; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; } return n;
}
// Junta los vértices que están en el mismo sitio (las costuras de la textura), para poder quitar triángulos sin abrir grietas.
function junta(p, ix, paso = 1e-4) { const m = new Map(), a = new Uint32Array(p.length / 3); for (let i = 0; i < a.length; i++) { const k = `${Math.round(p[i * 3] / paso)},${Math.round(p[i * 3 + 1] / paso)},${Math.round(p[i * 3 + 2] / paso)}`; if (!m.has(k)) m.set(k, i); a[i] = m.get(k); } const o = new Uint32Array(ix.length); let n = 0; for (let t = 0; t < ix.length; t += 3) { const [x, y, z] = [a[ix[t]], a[ix[t + 1]], a[ix[t + 2]]]; if (x !== y && y !== z && x !== z) { o[n++] = x; o[n++] = y; o[n++] = z; } } return o.slice(0, n); }

export async function mundo(plano) {
  await S.ready; const r = azar(5);
  const [va, ac, dr, pla] = await Promise.all([valle(`${de}valle.pack`), valle(`${de}acantilados.pack`), dragon(`${de}dragon.glb`, plano), plantas()]);
  // roca
  const roca = [va, ac].map((m) => { const w = new Uint16Array(m.vb.buffer), p = new Float32Array(m.nv * 3); for (let i = 0; i < m.nv; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = m.lo[k] + w[i * 10 + k] / 65535 * m.s[k]; return { p, ix: m.ib }; });
  const malas = roca.map(({ p, ix }, i) => {
    const jx = junta(p, ix, .02), q = S.simplifySloppy(jx, p, 3, null, (i ? 26000 : 16000) * 3, 1)[0];
    const n = normales(p, q), uv = new Float32Array(p.length / 3 * 2); for (let v = 0; v < uv.length / 2; v++) { uv[v * 2] = p[v * 3] / 14; uv[v * 2 + 1] = p[v * 3 + 2] / 14 + p[v * 3 + 1] / 60; }      // proyectada desde arriba, como quien no sabe: en las paredes se estira
    return suelta({ p, n, uv, ix: q, clase: 2, tinte: [1, 1, 1] }, r);
  });
  // dragón
  const V = new Float32Array(dr.vb), nv = dr.nv, p0 = new Float32Array(nv * 3), uv0 = new Float32Array(nv * 2); for (let i = 0; i < nv; i++) { p0.set([V[i * 16], V[i * 16 + 1], V[i * 16 + 2]], i * 3); uv0.set([V[i * 16 + 3], V[i * 16 + 7]], i * 2); }
  const cuerpo = dr.partes.find((q) => !q.ala), ala = dr.partes.find((q) => q.ala), pocos = (q, n) => S.simplifySloppy(junta(p0, dr.ib.subarray(q.i, q.i + q.n)), p0, 3, null, n * 3, 1)[0];
  const iC = pocos(cuerpo, 1500), iA = pocos(ala, 220), iM = new Uint32Array(iC.length + iA.length); iM.set(iC); iM.set(iA, iC.length);
  const col = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) col.set([.16, .72, .2], i * 3); for (const i of iA) col.set([.95, .2, .1], i * 3);
  const usados = [...new Set(iM)], pose = (f, cuales, P) => { const a = Math.min(dr.nf - 2, Math.floor(f)), k = f - a; for (const i of cuales) { const x = dr.pose(i, a), y = k ? dr.pose(i, a + 1) : x; P[i * 3] = x[0] + (y[0] - x[0]) * k; P[i * 3 + 1] = x[1] + (y[1] - x[1]) * k; P[i * 3 + 2] = x[2] + (y[2] - x[2]) * k; } return P; };
  const malo = suelta({ p: p0, n: p0, uv: uv0.map((x) => x * 14), col, ix: iM, clase: 0 }, r), PM = new Float32Array(nv * 3), PB = new Float32Array(nv * 3), todos = Uint32Array.from({ length: nv }, (_, i) => i);
  const bueno = new T.BufferGeometry(); bueno.setAttribute('position', new T.BufferAttribute(PB, 3)); bueno.setAttribute('uv', new T.BufferAttribute(uv0, 2)); bueno.setIndex(new T.BufferAttribute(dr.ib, 1));
  // agua y árboles
  const co = cortina(9, 26, 1.2), agua = suelta({ ...co, n: normales(co.p, co.ix), clase: 1, tinte: [1, 1, 1] }, r);
  const conos = arboles(pla, r);
  const real = (p, ix) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(new T.BufferAttribute(ix, 1)); return g; }, cb = cortina(12, 60);
  return {
    dr, malas: [[malo, 0], [agua, 1], [malas[0], 2], [malas[1], 2], [conos, 2.5]], reales: [[bueno, 0], [real(cb.p, cb.ix), 1], ...roca.map((q) => [real(q.p, q.ix), 2])], cae,
    anima(fBueno, fMalo) {
      pose(fBueno, todos, PB); bueno.attributes.position.needsUpdate = true;
      pose(fMalo, usados, PM); const n = normales(PM, iM), A = malo.attributes;
      for (let t = 0; t < iM.length; t += 3) for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) { const o = (t + k) * 3 + q; A.position.array[o] = PM[iM[t + k] * 3 + q]; A.normal.array[o] = n[iM[t + k] * 3 + q]; A.centro.array[o] = (PM[iM[t] * 3 + q] + PM[iM[t + 1] * 3 + q] + PM[iM[t + 2] * 3 + q]) / 3; }
      A.position.needsUpdate = A.normal.needsUpdate = A.centro.needsUpdate = true;
    },
  };
}
async function plantas() {
  let b = await baja(`${de}plantas.pack`); if (b[0] === 0x1f) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = new DataView(b.buffer).getUint32(4, true), J = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))), d = new DataView(b.buffer, 8 + n), L = [];
  for (let i = 0; i < J.n; i++) { const o = i * 16, f = J.fotos[d.getUint8(o + 7) & 127]; L.push({ p: [0, 1, 2].map((k) => J.lo[k] + d.getUint16(o + k * 2, true) / 65535 * J.s[k]), clase: f[6], alto: f[5] * 4 ** (d.getUint8(o + 6) / 255 * 2 - 1) }); }
  return L;
}
// Los abetos, en su sitio, pero todos iguales: dos conos de seis lados y un palo.
function arboles(L, r) {
  const p = [], ix = [], col = [], uv = [], hay = [];
  const cono = (x, y, z, R, h, c, R2 = 0) => { const a = p.length / 3; for (let i = 0; i <= 6; i++) { const w = i / 6 * 6.2832; p.push(x + Math.cos(w) * R, y, z + Math.sin(w) * R, x + Math.cos(w) * R2, y + h, z + Math.sin(w) * R2); col.push(...c, ...c); uv.push(i / 3, 0, i / 3, 1); } for (let i = 0; i < 6; i++) { const q = a + i * 2; ix.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } };
  for (const t of L) if (t.clase === 0 && t.alto > 3) { if (hay.some((q) => Math.hypot(q[0] - t.p[0], q[2] - t.p[2], q[1] - t.p[1]) < 5)) continue; hay.push(t.p); if (hay.length > 900) break; const [x, y, z] = t.p, h = 9; cono(x, y - 1, z, .5, 3.4, [.45, .24, .08], .5); cono(x, y + 2, z, 2.9, h * .6, [.1, .62, .14]); cono(x, y + 5, z, 2.2, h * .6, [.12, .7, .16]); }
  const P = new Float32Array(p), I = new Uint32Array(ix); return suelta({ p: P, n: normales(P, I), uv: new Float32Array(uv), col: new Float32Array(col), ix: I, clase: 2 }, r);
}
