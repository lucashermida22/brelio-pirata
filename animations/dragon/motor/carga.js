// Lee los ficheros del plano: valle, sombra de la montaña, dragón y cámara.
import { mult, trs, giro } from '../../../motor/webgpu/mates.js';
import { baja } from '../../../motor/webgpu/baja.js';

async function abre(url, cuenta) {
  let b = await baja(url, cuenta);
  // algunos servidores ya lo entregan descomprimido
  if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = new DataView(b.buffer, b.byteOffset).getUint32(4, true);
  return { cab: JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))), b, o: 8 + n };
}

/** Roca: 20 bytes por vértice, listos para la GPU. */
export async function valle(url, cuenta) {
  const { cab, b, o } = await abre(url, cuenta), { nv, ni } = cab;
  const vb = new Uint8Array(nv * 20), v16 = new Uint16Array(vb.buffer), ib = new Uint32Array(ni);
  let p = o;
  for (let k = 0; k < 3; k++) { let a = 0; for (let i = 0; i < nv; i++) { a = (a + b[p + i] + (b[p + nv + i] << 8)) & 65535; v16[i * 10 + k] = a; } p += nv * 2; }
  const nx = b.subarray(p, p + nv), nz = b.subarray(p + nv, p + nv * 2); p += nv * 2;
  for (let i = 0; i < nv; i++) { vb[i * 20 + 9] = nx[i]; vb[i * 20 + 11] = nz[i]; }
  for (let k = 0; k < 8; k++) { let a = 0; for (let i = 0; i < nv; i++) { a = (a + b[p + i]) & 255; vb[i * 20 + 12 + k] = a; } p += nv; }
  let a = 0;
  for (let i = 0; i < ni; i++) { const z = (b[p + i] | (b[p + ni + i] << 8) | (b[p + ni * 2 + i] << 16) | (b[p + ni * 3 + i] << 24)) >>> 0; a += (z >>> 1) ^ -(z & 1); ib[i] = a; }
  p += ni * 4;
  const n = cab.relieve, rel = new Uint16Array(b.slice(p, p + n * n * 2).buffer);
  return { ...cab, vb, ib, rel };
}

/** Distancia al sol de lo primero que toca, con toda la montaña. */
export async function sombra(url, cuenta) {
  const { cab, b, o } = await abre(url, cuenta), n = cab.n, d = new Uint16Array(n * n);
  for (let j = 0; j < n; j++) { let a = 0; for (let i = j * n, e = i + n; i < e; i++) { const z = b[o + i] | (b[o + n * n + i] << 8); a = (a + ((z >>> 1) ^ -(z & 1))) & 65535; d[i] = a; } }
  return { ...cab, d };
}

const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, T = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

// Las fotos del dragón son las mismas en todas las zonas (seis de 4096): se abren una vez y llevan su `llave`, para que el motor suba una sola copia a la gráfica.
// Un rato después de la última zona se olvidan aquí y luego se cierran, que abiertas ocupan 400 MB y el navegador no se da prisa en soltarlas; las de la gráfica las suelta el motor.
const abiertas = new Map(); let olvida = 0;
function suelta() { const L = [...abiertas.values()]; abiertas.clear(); setTimeout(() => { for (const p of L) p.then((b) => b.close(), () => {}); }, 40000); }
function comun(datos, tipo) {
  let h = 2166136261; const paso = Math.max(1, datos.length >> 12); for (let i = 0; i < datos.length; i += paso) h = Math.imul(h ^ datos[i], 16777619);
  const llave = `${datos.length}-${h >>> 0}`; clearTimeout(olvida); olvida = setTimeout(suelta, 20000);
  if (!abiertas.has(llave)) abiertas.set(llave, createImageBitmap(new Blob([datos], { type: tipo }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).then((b) => Object.assign(b, { llave })));
  return abiertas.get(llave);
}

/** Fotograma de la pose. cortes: segundos en que cambia de sitio de golpe; ahí no se mezcla el de antes con el de después. */
export const enCorte = (x, { cortes, fps }) => (cortes?.some((c) => Math.floor(x) === Math.round(c * fps) - 1) ? Math.floor(x) : x);

/** Dragón: vértices empaquetados, texturas si las trae, y su pose en cada fotograma del plano ya en el mundo. piel: otro GLB del que sacar las texturas, si este solo trae el movimiento.
 *  Para dirigir a quien sea sin tocar su clip, el plano puede traer hora(t) → segundo del clip, gesto(huesos, t), que retoca los huesos ya puestos (gesto.js), dragon.talla y lleva(nodo) → false para lo que no se pinta. pegados: nombres de nodos sin piel que hueso() también sabrá seguir, como la palma de una mano. */
export async function dragon(url, plano, cuenta, piel) {
  const b = (await baja(url, cuenta)).buffer, dv = new DataView(b);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('El dragón no es un GLB');
  const nj = dv.getUint32(12, true), g = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, nj))), bin = 28 + nj;
  const lee = (i) => {
    const a = g.accessors[i], w = g.bufferViews[a.bufferView], C = T[a.componentType], n = N[a.type], o = bin + (w.byteOffset || 0) + (a.byteOffset || 0), paso = w.byteStride;
    if (!paso || paso === n * C.BYTES_PER_ELEMENT) return new C(b.slice(o, o + a.count * n * C.BYTES_PER_ELEMENT));
    const s = new C(a.count * n);
    for (let k = 0; k < a.count; k++) s.set(new C(b.slice(o + k * paso, o + k * paso + n * C.BYTES_PER_ELEMENT)), k * n);
    return s;
  };
  const prims = g.nodes.flatMap((n) => (n.mesh !== undefined && n.skin !== undefined && (!plano.lleva || plano.lleva(n)) ? g.meshes[n.mesh].primitives : []));
  const nv = prims.reduce((s, p) => s + g.accessors[p.attributes.POSITION].count, 0), ni = prims.reduce((s, p) => s + g.accessors[p.indices].count, 0);
  const vb = new ArrayBuffer(nv * 64), F = new Float32Array(vb), U = new Uint32Array(vb), ib = new Uint32Array(ni), tono = new Float32Array(nv).fill(1), partes = [];
  // sin foto ni tangentes, el color por vértice es su pintura y viaja donde irían las tangentes, con un 2 detrás; si es gris, es oscuridad de contacto
  const pintado = (p) => p.attributes.COLOR_0 !== undefined && p.attributes.TANGENT === undefined && !g.materials[p.material]?.pbrMetallicRoughness?.baseColorTexture, tinta = prims.some((p) => { if (!pintado(p)) return false; const C = lee(p.attributes.COLOR_0), k = C.length / g.accessors[p.attributes.POSITION].count, u = C instanceof Float32Array ? 1 : C instanceof Uint8Array ? 255 : 65535; for (let i = 0; i < C.length; i += k * 7) if (Math.abs(C[i] - C[i + 2]) > u * 0.08) return true; return false; });
  let v0 = 0, i0 = 0;
  for (const p of prims) {
    const A = p.attributes, P = lee(A.POSITION), Q = lee(A.NORMAL), t = lee(A.TEXCOORD_0), G = A.TANGENT !== undefined ? lee(A.TANGENT) : null, J = lee(A.JOINTS_0), W = lee(A.WEIGHTS_0), n = P.length / 3, I = lee(p.indices);
    const kw = W instanceof Float32Array ? 1 : W instanceof Uint8Array ? 1 / 255 : 1 / 65535, kt = t instanceof Float32Array ? 1 : 1 / 65535;
    for (let i = 0; i < n; i++) {
      const o = (v0 + i) * 16;
      F.set([P[i * 3], P[i * 3 + 1], P[i * 3 + 2], t[i * 2] * kt, Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2], t[i * 2 + 1] * kt], o);
      F.set(G ? [G[i * 4], G[i * 4 + 1], G[i * 4 + 2], G[i * 4 + 3]] : [1, 0, 0, 1], o + 8);
      const w = [0, 1, 2, 3].map((k) => W[i * 4 + k] * kw), s = w[0] + w[1] + w[2] + w[3] || 1;
      U[o + 12] = J[i * 4] | (J[i * 4 + 1] << 16); U[o + 13] = J[i * 4 + 2] | (J[i * 4 + 3] << 16);
      U[o + 14] = Math.round((w[0] / s) * 65535) | (Math.round((w[1] / s) * 65535) << 16); U[o + 15] = Math.round((w[2] / s) * 65535) | (Math.round((w[3] / s) * 65535) << 16);
    }
    if (A.COLOR_0 !== undefined) { const C = lee(A.COLOR_0), pa = C.length / n, kc = C instanceof Float32Array ? 1 : C instanceof Uint8Array ? 1 / 255 : 1 / 65535; for (let i = 0; i < n; i++) if (tinta && pintado(p)) F.set([C[i * pa] * kc, C[i * pa + 1] * kc, C[i * pa + 2] * kc, 2], (v0 + i) * 16 + 8); else tono[v0 + i] = C[i * pa] * kc; }      // oscuridad de contacto, si la trae
    for (let i = 0; i < I.length; i++) ib[i0 + i] = I[i] + v0;
    const m = g.materials[p.material];
    partes.push({ i: i0, n: I.length, v: v0, nv: n, ala: /ala|wing/i.test(m.name || ''), nombre: m.name, mat: m });
    v0 += n; i0 += I.length;
  }
  let gt = g, bt = b, bint = bin;
  if (piel) { bt = (await baja(piel, cuenta)).buffer; const n = new DataView(bt).getUint32(12, true); gt = JSON.parse(new TextDecoder().decode(new Uint8Array(bt, 20, n))); bint = 28 + n; for (const p of partes) p.mat = gt.materials.find((m) => m.name === p.nombre) || p.mat; }
  const foto = async (r) => {
    if (!r) return null;
    const x = gt.textures[r.index], im = gt.images[x.extensions?.EXT_texture_webp?.source ?? x.source], w = gt.bufferViews[im.bufferView];
    return comun(new Uint8Array(bt, bint + (w.byteOffset || 0), w.byteLength), im.mimeType);
  };
  for (const p of partes) { const m = p.mat, r = m.pbrMetallicRoughness || {}; p.fotos = { color: await foto(r.baseColorTexture), normal: await foto(m.normalTexture), orm: await foto(r.metallicRoughnessTexture) }; p.color = r.baseColorFactor || [1, 1, 1, 1]; }

  // poses
  const clips = Object.fromEntries((g.animations || []).map((a) => [a.name, { canales: a.channels.map((c) => ({ nodo: c.target.node, que: c.target.path, t: lee(a.samplers[c.sampler].input), v: lee(a.samplers[c.sampler].output) })) }]));
  for (const c of Object.values(clips)) c.dur = Math.max(...c.canales.map((k) => k.t[k.t.length - 1]));
  const pon = (loc, c, t, k) => {
    for (const { nodo, que, t: T, v } of c.canales) {
      let i = 0, j = T.length - 1; while (j - i > 1) { const m = (i + j) >> 1; if (T[m] <= t) i = m; else j = m; }
      const f = Math.min(1, Math.max(0, (t - T[i]) / (T[j] - T[i] || 1))), n = que === 'rotation' ? 4 : 3, A = Array.from(v.subarray(i * n, i * n + n)), B = Array.from(v.subarray(j * n, j * n + n)), l = loc[nodo];
      const x = n === 4 ? giro(A, B, f) : A.map((a, q) => a + (B[q] - a) * f);
      l[que] = k >= 1 ? x : n === 4 ? giro(l[que], x, k) : l[que].map((a, q) => a + (x[q] - a) * k);
    }
  };
  const S = g.skins[0], ibm = lee(S.inverseBindMatrices), nh = S.joints.length, padre = new Int32Array(g.nodes.length).fill(-1);
  g.nodes.forEach((n, i) => (n.children || []).forEach((c) => { padre[c] = i; }));
  const orden = []; const hijos = (i) => { orden.push(i); (g.nodes[i].children || []).forEach(hijos); };
  g.nodes.forEach((_, i) => { if (padre[i] < 0) hijos(i); });
  const nudo = Object.fromEntries(g.nodes.map((n, i) => [n.name, i]));
  const nf = plano.dragon.pos.length, H = new Float32Array(nf * nh * 12), donde = new Float32Array(nf * nh * 3), aparte = (plano.pegados || []).map((nombre) => ({ nombre, j: g.nodes.findIndex((n) => n.name === nombre), p: new Float32Array(nf * 3) })).filter((x) => x.j >= 0), propio = clips[plano.clip];
  for (let f = 0; f < nf; f++) {
    const t = plano.hora ? plano.hora(f / plano.fps) : f / plano.fps, loc = g.nodes.map((n) => ({ translation: n.translation || [0, 0, 0], rotation: n.rotation || [0, 0, 0, 1], scale: n.scale || [1, 1, 1] }));
    const tr = plano.tramos?.length > 1 && plano.tramos.findLast((x) => t >= x.desde), suyo = tr && clips[tr.clip];
    if (suyo) {      // con plano.funde, los segundos que tarda en pasar del movimiento anterior al siguiente
      const va = (r, s) => { const i = r.findIndex((c) => c[0] > s); return i < 0 ? r.at(-1)[1] : i ? r[i - 1][1] + (r[i][1] - r[i - 1][1]) * (s - r[i - 1][0]) / (r[i][0] - r[i - 1][0]) : r[0][1]; }, en = (x) => (x.ritmo ? va(x.ritmo, t - x.desde) : t - x.desde);      // ritmo: [[segundos desde que empieza, segundo del clip]]
      const de = plano.funde && plano.tramos[plano.tramos.indexOf(tr) - 1], u = de ? Math.min(1, (t - tr.desde) / plano.funde) : 1; if (u < 1) pon(loc, clips[de.clip], Math.min(en(de), clips[de.clip].dur), 1);
      pon(loc, suyo, Math.min(en(tr), suyo.dur), u < 1 ? Math.max(1e-4, u * u * (3 - 2 * u)) : 1);
    }
    else if (propio) { pon(loc, propio, Math.min(t, propio.dur), 1); if (plano.sigue && t > propio.dur) { const x = Math.min(1, (t - propio.dur) * 2); pon(loc, propio, plano.sigue + t - propio.dur, Math.min(.999, x * x * (3 - 2 * x))); } }      // pasado el final, enlaza con otro aleteo (cola.js)
    else { const c = clips.vuela || Object.values(clips)[0]; if (c) pon(loc, c, (t * 0.8) % c.dur, 1); if (clips.ruge) pon(loc, clips.ruge, Math.min(4.9, Math.max(0, t - 4.6)), Math.min(1, Math.max(0, Math.min(t - 5, 8.4 - t))) * 0.999); }
    plano.mueve?.((n) => loc[nudo[n]], f / plano.fps);      // retoques a mano: (hueso por su nombre, segundo)
    plano.gesto?.({ loc, padre, nodos: g.nodes }, f / plano.fps);
    const e = plano.dragon.talla || 1, raiz = trs(plano.dragon.pos[f], plano.dragon.quat[f], [e, e, e]), M = [];
    for (const i of orden) { const l = loc[i], m = trs(l.translation, l.rotation, l.scale); M[i] = mult(padre[i] < 0 ? raiz : M[padre[i]], m); }
    aparte.forEach(({ j, p }) => p.set(M[j].slice(12, 15), f * 3));
    S.joints.forEach((j, k) => { donde.set(M[j].slice(12, 15), (f * nh + k) * 3); const m = mult(M[j], ibm.subarray(k * 16, k * 16 + 16)), o = (f * nh + k) * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) H[o + r * 4 + c] = m[c * 4 + r]; });
  }
  const pose = (i, f) => {   // un vértice en un fotograma, para saber cuándo toca el agua
    const o = i * 16, x = F[o], y = F[o + 1], z = F[o + 2], r = [0, 0, 0], j = [U[o + 12] & 65535, U[o + 12] >>> 16, U[o + 13] & 65535, U[o + 13] >>> 16], w = [U[o + 14] & 65535, U[o + 14] >>> 16, U[o + 15] & 65535, U[o + 15] >>> 16];
    for (let k = 0; k < 4; k++) if (w[k]) { const h = (f * nh + j[k]) * 12, q = w[k] / 65535; for (let a = 0; a < 3; a++) r[a] += q * (H[h + a * 4] * x + H[h + a * 4 + 1] * y + H[h + a * 4 + 2] * z + H[h + a * 4 + 3]); }
    return r;
  };
  const lineal = (p, paso, desde) => (t) => { const x = Math.min(nf - 1.001, Math.max(0, t * plano.fps)), i = Math.floor(x), a = i * paso + desde, b = a + paso; return [0, 1, 2].map((c) => p[a + c] + (p[b + c] - p[a + c]) * (x - i)); };
  const hueso = (nombre) => {      // (t) => dónde está ese hueso en el segundo t: para pegarle una zona de estilo, unas chispas…
    const s = aparte.find((x) => x.nombre === nombre); if (s) return lineal(s.p, 3, 0);
    const k = S.joints.findIndex((j) => g.nodes[j].name === nombre); if (k < 0) throw new Error(`El dragón no tiene el hueso ${nombre}`);
    return lineal(donde, nh * 3, k * 3);
  };
  return { vb, ib, tono, partes, nv, H, nh, nf, pose, hueso, nombres: S.joints.map((j) => g.nodes[j].name), propio: !!propio };
}
