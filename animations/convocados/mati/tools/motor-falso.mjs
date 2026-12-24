// Lo justo del motor de Selecciones para usar mati3d.js en Node, sin gráfica: solo hacen falta sus huesos y sus mallas.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { m4, mulM, fromQT, trs } from '../../../selecciones/engine/math.js';

function abre(url) {
  let b = fs.readFileSync(fileURLToPath(url)); if (b[0] === 0x1f && b[1] === 0x8b) b = zlib.gunzipSync(b);
  const ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), n = new DataView(ab).getUint32(4, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 8, n))), b0 = 8 + n, O = { geo: {}, data: {}, extras: J.extras || {}, clips: {}, skel: null };
  for (const k in J.meshes) {
    const m = J.meshes[k], a = m.a, N = m.n, d = {}, q = new Uint16Array(ab, b0 + a.position, N * 4); d.position = new Float32Array(N * 3); for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) d.position[i * 3 + j] = q[i * 4 + j] / 65535 * m.s[j] + m.lo[j];
    if (a.normal !== undefined) { const s = new Int16Array(ab, b0 + a.normal, N * 4); d.normal = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const l = Math.hypot(s[i * 4], s[i * 4 + 1], s[i * 4 + 2]) || 1; for (let j = 0; j < 3; j++) d.normal[i * 3 + j] = s[i * 4 + j] / l; } }
    for (const k2 of ['uv', 'uv2']) if (a[k2] !== undefined) d[k2] = new Float32Array(ab, b0 + a[k2], N * 2); for (const k2 of ['color', 'joints', 'weights']) if (a[k2] !== undefined) d[k2] = new Uint8Array(ab, b0 + a[k2], N * 4);
    if (m.i) d.index = Uint32Array.from(m.i[2] === 4 ? new Uint32Array(ab, b0 + m.i[0], m.i[1]) : new Uint16Array(ab, b0 + m.i[0], m.i[1])); d.sphere = m.sphere; let r = 0, c = [0, 1, 2].map((j) => m.lo[j] + m.s[j] / 2); for (let i = 0; i < N; i++) r = Math.max(r, Math.hypot(...c.map((v, j) => d.position[i * 3 + j] - v))); d.sphere ||= [...c, r]; O.data[k] = O.geo[k] = d;
  }
  if (J.skel) {
    const nb = J.skel.names.length, ts = J.tscale / 32767; let filas = 0, fila = 0; O.skel = { names: J.skel.names, bind: new Float32Array(J.skel.bind), index: Object.fromEntries(J.skel.names.map((x, i) => [x, i])) }; for (const k in J.clips) filas += J.clips[k].frames + 1; const A = O.anim = new Float32Array((filas + 1) * nb * 8);
    for (const k in J.clips) { const c = J.clips[k], s = new Int16Array(ab, b0 + c.o, c.frames * nb * 8); for (let i = 0; i < c.frames * nb; i++) for (let j = 0; j < 8; j++) A[(fila * nb + i) * 8 + j] = s[i * 8 + j] * (j < 4 ? 1 / 32767 : ts); const de = c.loop ? fila : fila + c.frames - 1; A.copyWithin((fila + c.frames) * nb * 8, de * nb * 8, (de + 1) * nb * 8); O.clips[k] = { row: fila, frames: c.frames, fps: c.fps, dur: c.frames / c.fps, loop: c.loop }; fila += c.frames + 1; }
  }
  return O;
}
const grupo = () => { const g = { children: [], visible: true, matrix: null, add(...o) { g.children.push(...o); return g; } }; return g; };
export function motorFalso() {
  globalThis.fetch = async () => ({ blob: async () => null }); globalThis.createImageBitmap = async () => null;
  globalThis.Image = class { set src(_) { queueMicrotask(() => this.onerror()); } }; globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) }) };
  return {
    cam: { pos: [0, 1, 6], fov: 40 }, group: grupo, pack: async (u) => abre(u), geo: (d) => d, tex: () => null, mat: (o) => ({ ...o, u: { ...o.uniforms }, src: { f: '' } }), obj: (o) => Object.assign(grupo(), o, { remove() {} }),
    crew(PK) {
      const n = PK.skel.names.length, X = new Float32Array(n * 8), g = grupo(), st = { pos: [0, 0, 0], yaw: 0, scale: 1, matrix: null, visible: true }; for (let i = 3; i < X.length; i += 8) X[i] = 1;
      return Object.assign(g, { objs: [], state: [st], pose: () => X, set: (_, o) => Object.assign(st, o), flush() {},
        joint(_, b, out = m4()) { const j = PK.skel.index[b], o = j * 8; mulM(out, fromQT(m4(), X[o], X[o + 1], X[o + 2], X[o + 3], X[o + 4], X[o + 5], X[o + 6]), PK.skel.bind.subarray(j * 16, j * 16 + 16)); return mulM(out, st.matrix || trs(m4(), st.pos, [0, st.yaw, 0], st.scale), out); } });
    },
  };
}
