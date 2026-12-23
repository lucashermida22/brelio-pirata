// Lee mati.glb y calcula los huesos en un segundo cualquiera, sin librerías. Para el motor propio.
//   const g = lee(arrayBuffer); g.mallas → [{ figura, material, n, idx, datos }];  g.pon('escena5', s, 'Mati', destino) → matrices (hueso por hueso, y en la última la careta o la corona)
import { mult, trs, giro } from '../../../motor/webgpu/mates.js';

const TIPO = { 5120: Int8Array, 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
// orden de los atributos en la gráfica: el mismo de VERTICE, en zona.wgsl.js
export const ATRIBUTOS = [['POSITION', 3, Float32Array, 'float32x3'], ['NORMAL', 3, Float32Array, 'float32x3'], ['TEXCOORD_0', 2, Float32Array, 'float32x2'], ['TEXCOORD_1', 2, Float32Array, 'float32x2'], ['COLOR_0', 4, Uint8Array, 'unorm8x4'], ['_ZONA', 4, Uint8Array, 'unorm8x4'], ['JOINTS_0', 4, Uint8Array, 'uint8x4'], ['WEIGHTS_0', 4, Float32Array, 'float32x4']];

// unica: para un GLB con una sola figura, { nombre }
export function lee(ab, unica) {
  const v = new DataView(ab), largo = v.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 20, largo))), ini = 28 + largo;
  const dato = (i) => { const a = J.accessors[i], T = TIPO[a.componentType], b = J.bufferViews[a.bufferView]; return new T(ab, ini + b.byteOffset + (a.byteOffset || 0), a.count * N[a.type]); };
  const nodos = J.nodes, padre = nodos.map(() => -1); nodos.forEach((n, i) => n.children?.forEach((h) => { padre[h] = i; }));
  const orden = []; { const mete = (i) => { orden.push(i); nodos[i].children?.forEach(mete); }; J.scenes[0].nodes.forEach(mete); }
  const figuras = {}; if (unica) { const s = J.skins[0], q = nodos.findIndex((n) => n.skin !== undefined); let r = s.joints[0]; while (padre[r] >= 0) r = padre[r]; figuras[unica.nombre] = { raiz: r, huesos: s.joints, ibm: dato(s.inverseBindMatrices), suelto: q }; nodos[q].name = unica.nombre; }
  else for (const r of J.scenes[0].nodes) { const n = nodos[r]; if (!n.children) continue; const s = J.skins[nodos[n.children.find((h) => nodos[h].skin !== undefined)].skin], suelto = nodos.findIndex((x, i) => x.mesh !== undefined && x.skin === undefined && x.name.startsWith(n.name) && i !== r); figuras[n.name] = { raiz: r, huesos: s.joints, ibm: dato(s.inverseBindMatrices), suelto }; }
  const mallas = []; for (const [figura, f] of Object.entries(figuras)) for (const i of orden) {
    const n = nodos[i]; if (n.mesh === undefined || !n.name.startsWith(figura)) continue;
    for (const p of J.meshes[n.mesh].primitives) {
      const c = J.accessors[p.attributes.POSITION].count, datos = ATRIBUTOS.map(([a, k, T]) => { if (p.attributes[a] !== undefined) return dato(p.attributes[a]); const o = new T(c * k); if (a === 'JOINTS_0' || a === 'WEIGHTS_0') for (let q = 0; q < c; q++) o[q * 4] = a === 'JOINTS_0' ? f.huesos.length : 1; return o; });
      mallas.push({ figura, material: J.materials[p.material].name, idx: Uint32Array.from(dato(p.indices)), datos });
    }
  }
  const clips = Object.fromEntries(J.animations.map((a) => [a.name, a.channels.map((c) => ({ n: c.target.node, que: c.target.path, t: dato(a.samplers[c.sampler].input), v: dato(a.samplers[c.sampler].output) }))]));
  const base = nodos.map((n) => ({ t: n.translation || [0, 0, 0], q: n.rotation || [0, 0, 0, 1], s: n.scale || [1, 1, 1] }));
  function estado(clip, s) {      // la matriz de cada nodo en el mundo, y sus giros
    const L = base.map((b) => ({ ...b })), sitio = new Map();
    for (const { n, que, t, v: d } of clips[clip]) {
      const k = que === 'rotation' ? 4 : 3, campo = { rotation: 'q', translation: 't', scale: 's' }[que]; if (t.length === 1) { L[n][campo] = d.subarray(0, k); continue; }
      let e = sitio.get(t); if (!e) { let a = 0, b = t.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (t[m] <= s) a = m; else b = m; } e = { a, k: Math.min(1, Math.max(0, (s - t[a]) / (t[b] - t[a]))) }; sitio.set(t, e); }
      const x = d.subarray(e.a * k, e.a * k + k), y = d.subarray(e.a * k + k, e.a * k + 2 * k); L[n][campo] = k === 4 ? giro(x, y, e.k) : [0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * e.k);
    }
    const M = []; for (const i of orden) { const m = trs(L[i].t, L[i].q, L[i].s); M[i] = padre[i] < 0 ? m : mult(M[padre[i]], m); } return { L, M, s, clip };
  }
  return {
    mallas, figuras, nombres: nodos.map((n) => n.name), imagen: (n) => { const b = J.bufferViews[J.images.find((i) => i.name === n).bufferView]; return new Uint8Array(ab, ini + (b.byteOffset || 0), b.byteLength); }, dura: (c) => Math.max(...clips[c].map((x) => x.t[x.t.length - 1])), estado,
    // matrices de la figura, sin su sitio en el mundo: huesos.length + 1
    huesos(e, figura, out, en = 0) { const f = figuras[figura], G = new Map([[f.raiz, null]]); for (const i of orden) { if (!G.has(padre[i])) continue; const m = trs(e.L[i].t, e.L[i].q, e.L[i].s), p = G.get(padre[i]); G.set(i, p ? mult(p, m) : m); } f.huesos.forEach((h, j) => out.set(mult(G.get(h), f.ibm.subarray(j * 16, j * 16 + 16)), en + j * 16)); out.set(G.get(f.suelto), en + f.huesos.length * 16); },
    raiz: (e, figura) => e.L[figuras[figura].raiz], nodo: (e, nombre) => e.M[nodos.findIndex((n) => n.name === nombre)],
    // cuánto se ha doblado un hueso respecto a la postura de reposo, en radianes
    dobla(e, nombre) { const i = nodos.findIndex((n) => n.name === nombre), a = e.L[i].q, b = base[i].q; return 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))); },
  };
}
