// GLB mínimo: nodos con partes { mat, geo }; el color de los vértices lleva la sombra de contacto (horno.mjs).
import { writeFileSync } from 'node:fs';
import { m4, trs } from '../../../selecciones/engine/math.js';

export function escribe(fichero, nodos, mates, extras = {}) {
  const J = { asset: { version: '2.0', generator: 'Lerelio' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [], extras }, B = []; let off = 0;
  const vista = (a, target) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4; J.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: b.length, target }); B.push(b, Buffer.alloc(pad)); off += b.length + pad; return J.bufferViews.length - 1; };
  const acc = (a, type, componentType, target, mas = {}) => { J.accessors.push({ bufferView: vista(a, target), componentType, count: a.length / { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type], type, ...mas }); return J.accessors.length - 1; };
  const ids = {}, mid = (k) => ids[k] ??= J.materials.push({ name: k, pbrMetallicRoughness: { baseColorFactor: [...mates[k].color, mates[k].alpha ?? 1], roughnessFactor: mates[k].rough, metallicFactor: mates[k].metal }, ...(mates[k].alpha ? { alphaMode: 'BLEND' } : {}), ...(mates[k].emite ? { emissiveFactor: mates[k].emite } : {}), ...(mates[k].clear ? { extensions: { KHR_materials_clearcoat: { clearcoatFactor: mates[k].clear, clearcoatRoughnessFactor: .04 } } } : {}) }) - 1;
  if (Object.values(mates).some((m) => m.clear)) J.extensionsUsed = ['KHR_materials_clearcoat'];
  const idn = {}; for (const n of nodos) {
    const r = trs(m4(), [0, 0, 0], n.rot, 1), t = r[0] + r[5] + r[10], w = Math.sqrt(Math.max(0, 1 + t)) / 2, q = w > 1e-4 ? [(r[6] - r[9]) / (4 * w), (r[8] - r[2]) / (4 * w), (r[1] - r[4]) / (4 * w), w] : [0, 1, 0, 0];
    const N = { name: n.nombre, translation: [...n.pos], rotation: q }, i = J.nodes.push(N) - 1; idn[n.nombre] = i; if (n.padre) (J.nodes[idn[n.padre]].children ??= []).push(i); else J.scenes[0].nodes.push(i);
    if (n.partes.length) N.mesh = J.meshes.push({ name: n.nombre, primitives: n.partes.map(({ mat, geo }) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let k = 0; k < geo.position.length; k++) { lo[k % 3] = Math.min(lo[k % 3], geo.position[k]); hi[k % 3] = Math.max(hi[k % 3], geo.position[k]); }
      const at = { POSITION: acc(geo.position, 'VEC3', 5126, 34962, { min: lo, max: hi }), NORMAL: acc(geo.normal, 'VEC3', 5126, 34962) }; if (geo.uv) at.TEXCOORD_0 = acc(geo.uv, 'VEC2', 5126, 34962); if (geo.color) at.COLOR_0 = acc(geo.color, 'VEC4', 5121, 34962, { normalized: true }); return { attributes: at, indices: acc(new Uint32Array(geo.index), 'SCALAR', 5125, 34963), material: mid(mat) }; }) }) - 1;
  }
  J.buffers.push({ byteLength: off }); let js = Buffer.from(JSON.stringify(J)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]); const bin = Buffer.concat(B), h = Buffer.alloc(20); h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + bin.length, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16); const h2 = Buffer.alloc(8); h2.writeUInt32LE(bin.length, 0); h2.write('BIN\0', 4);
  writeFileSync(fichero, Buffer.concat([h, js, h2, bin])); return 28 + js.length + bin.length;
}
