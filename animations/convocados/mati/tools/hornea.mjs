// Saca mati.glb: Mati, su Stand y sus cosas, con esqueleto, y los clips «escena5» (0…10 s) y «fila» (en bucle, para la escena 7).
//   node animations/convocados/mati/tools/hornea.mjs [salida.glb]
// La forma y la ropa son las de selecciones/sagrada (tools/mati3d.py); aquí solo se colocan y se escriben en un formato que abre cualquier motor.
import fs from 'node:fs';
import { motorFalso } from './motor-falso.mjs';
import { POSES } from './poses.mjs';
import { creaMati } from '../../../selecciones/sagrada/mati3d.js';
import { m4, mulM, invert, trs, fromQT } from '../../../selecciones/engine/math.js';
import { PLANO, MARCA, DURA, CARTA, pinza, suave, vuelo } from '../acto.js';
import { PALETAS, ZONAS } from '../paletas.js';

const FPS = 60, E = motorFalso(), M = await creaMati(E), G = await creaMati(E, { stand: true }), PK = M.PK, N = PK.skel.names, nb = N.length, I = PK.skel.index;
const ROPA = await E.pack(new URL('../../../selecciones/assets/mati3d-ropa.pack', import.meta.url));

// ---------- esqueleto ----------
const padre = (n) => { const S = n.slice(0, 2), k = n.slice(2); return { Pelvis: null, Spine: 'Pelvis', Spine1: 'Spine', Spine2: 'Spine1', Neck: 'Spine2', Head: 'Neck' }[n] ?? ({ Clavicle: 'Spine2', UpperArm: S + 'Clavicle', Forearm: S + 'UpperArm', Hand: S + 'Forearm', Thigh: 'Pelvis', Calf: S + 'Thigh', Foot: S + 'Calf', Toe0: S + 'Foot' }[k] || (k.length === 8 ? n.slice(0, -1) : k.startsWith('Finger') ? S + 'Hand' : null)); };
const PA = N.map((n) => { const p = padre(n); return p ? I[p] : -1; }), bind = (j) => PK.skel.bind.slice(j * 16, j * 16 + 16);
const cuat = (m) => { const l = [0, 4, 8].map((c) => Math.hypot(m[c], m[c + 1], m[c + 2])), r = (f, c) => m[c * 4 + f] / l[c], t = r(0, 0) + r(1, 1) + r(2, 2); let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(r(2, 1) - r(1, 2)) / s, (r(0, 2) - r(2, 0)) / s, (r(1, 0) - r(0, 1)) / s, s / 4]; } else { const a = r(0, 0) > r(1, 1) && r(0, 0) > r(2, 2) ? 0 : r(1, 1) > r(2, 2) ? 1 : 2, b = (a + 1) % 3, c = (a + 2) % 3, s = Math.sqrt(1 + r(a, a) - r(b, b) - r(c, c)) * 2; q = []; q[a] = s / 4; q[b] = (r(b, a) + r(a, b)) / s; q[c] = (r(c, a) + r(a, c)) / s; q[3] = (r(c, b) - r(b, c)) / s; } const n = Math.hypot(...q); return q.map((v) => v / n); };
const parte = (m) => ({ t: [m[12], m[13], m[14]], q: cuat(m), s: [0, 4, 8].map((c) => Math.hypot(m[c], m[c + 1], m[c + 2])) });
const piel = (X, j) => fromQT(m4(), ...X.slice(j * 8, j * 8 + 7)), hueso = (X, j) => mulM(m4(), piel(X, j), bind(j));
const locales = (X) => { const g = N.map((_, j) => hueso(X, j)); return g.map((m, j) => parte(PA[j] < 0 ? m : mulM(m4(), invert(m4(), g[PA[j]]), m))); };

// ---------- mezclar poses en giros, con las articulaciones unidas. k puede pasarse un poco de 1 ----------
const qrot = (q, v) => { const [x, y, z, w] = q, a = y * v[2] - z * v[1] + w * v[0], b = z * v[0] - x * v[2] + w * v[1], c = x * v[1] - y * v[0] + w * v[2]; return [v[0] + 2 * (y * c - z * b), v[1] + 2 * (z * a - x * c), v[2] + 2 * (x * b - y * a)]; };
const c0 = (j) => [PK.skel.bind[j * 16 + 12], PK.skel.bind[j * 16 + 13], PK.skel.bind[j * 16 + 14]];
function mezcla(A, B, k) {
  if (k <= 0) return A; const O = new Float32Array(A.length), pos = [], qs = [];
  for (let j = 0; j < nb; j++) { const o = j * 8, q = [0, 0, 0, 0]; let d = 0; for (let i = 0; i < 4; i++) d += A[o + i] * B[o + i]; for (let i = 0; i < 4; i++) q[i] = A[o + i] * (1 - k) * (d < 0 ? -1 : 1) + B[o + i] * k; const l = Math.hypot(...q), Q = q.map((v) => v / l), c = c0(j), p = PA[j]; let w; if (p < 0) { const a = qrot(A.slice(o, o + 4), c), b = qrot(B.slice(o, o + 4), c); w = [0, 1, 2].map((i) => (a[i] + A[o + 4 + i]) * (1 - k) + (b[i] + B[o + 4 + i]) * k); } else { const v = qrot(qs[p], c.map((x, i) => x - c0(p)[i])); w = pos[p].map((x, i) => x + v[i]); } pos[j] = w; qs[j] = Q; const r = qrot(Q, c); O.set(Q, o); for (let i = 0; i < 3; i++) O[o + 4 + i] = w[i] - r[i]; }
  return O;
}
const X = M.crew.pose(0), pose = (n, s) => { POSES[n](M.P, s); return X.slice(); };
const rebote = (x) => { x = pinza(x); return 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2; }, tiron = (x) => pinza(x) ** 2, calma = (x) => suave(0, 1, x);
// [desde, pose, cuánto tarda, cómo]. Cada plano empieza de cero: hay corte
const ACTO = {
  carta: [[0, 'espera'], [1.05, 'siente', .35, calma], [MARCA.caza - .36, 'carga', .24, calma], [MARCA.caza - .11, 'caza', .24, rebote], [MARCA.mira, 'mira', .42, calma]],
  careta: [[PLANO.careta, 'coge'], [MARCA.arranca - .30, 'tensa', .27, calma], [MARCA.arranca - .02, 'arranca', .11, tiron], [MARCA.arranca + .16, 'descubre', .60, rebote]],
  stand: [[PLANO.stand, 'agacha'], [PLANO.stand + .04, 'poder', .36, rebote], [MARCA.entero - .32, 'apunta', .22, calma], [MARCA.entero - .08, 'senala', .24, rebote]],
  frase: [[PLANO.frase, 'cabizbajo'], [PLANO.frase + .10, 'frase', .42, rebote], [MARCA.ofrece, 'ofrece', .38, rebote], [MARCA.rompe - .30, 'tensaCarta', .24, calma], [MARCA.rompe - .05, 'rompe', .09, tiron]],
};
const STAND = [[0, 'brota'], [MARCA.stand + .35, 'abraza', .85, calma], [MARCA.entero - .10, 'domina', .30, rebote]];
const corre = (L, s) => L.reduce((a, [t, n, d, f], i) => (i === 0 ? pose(n, s) : s <= t ? a : mezcla(a, pose(n, s), f((s - t) / d))), null);
const queda = (s) => (s < PLANO.careta ? 'carta' : s < PLANO.stand ? 'careta' : s < PLANO.frase ? 'stand' : 'frase');
const YAW = { carta: Math.PI - .18, careta: 0, stand: .10, frase: -.06 };

// ---------- la carta y la careta ----------
const en = (Y, n) => { const m = hueso(Y, I[n]); return [m[12], m[13], m[14]]; }, res = (a, b) => a.map((v, i) => v - b[i]), nor = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, cru = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const base = (x, y, z, p) => new Float32Array([...x, 0, ...y, 0, ...z, 0, ...p, 1]);
// entre las puntas del índice y el corazón: Y sigue los dedos, Z va del corazón al índice
function agarre(Y) { const a = en(Y, 'R Finger1'), b = en(Y, 'R Finger11'), c = en(Y, 'R Finger2'), d = en(Y, 'R Finger21'), up = nor([0, 1, 2].map((i) => b[i] + d[i] - a[i] - c[i])), q = res(b, d), k = q.reduce((s, v, i) => s + v * up[i], 0), z = nor(q.map((v, i) => v - k * up[i])), x = cru(up, z); return base(x, up, z, [0, 1, 2].map((i) => (b[i] + d[i]) / 2 + up[i] * (.030 + CARTA.alto * .5 - .012))); }
const raiz = (s) => trs(m4(), [0, 0, 0], [0, YAW[queda(s)], 0], 1);
const atrapada = mulM(m4(), raiz(2), agarre(corre(ACTO.carta, MARCA.caza + .1)));
function carta(s, Y) {
  if (s >= MARCA.caza - .02) { const m = mulM(m4(), raiz(s), agarre(Y)); return m; }
  const u = pinza(s / (MARCA.caza - .02)), k = vuelo(s), fin = [atrapada[12], atrapada[13], atrapada[14]], ini = [1.9, 1.05, 5.6], alto = .42 * Math.sin(Math.PI * k), pos = [0, 1, 2].map((i) => ini[i] + (fin[i] - ini[i]) * k + (i === 1 ? alto : i === 0 ? .35 * Math.sin(Math.PI * k) : 0)), g = trs(m4(), [0, 0, 0], [(1 - u) * 2.2, (1 - k) * 9.5, (1 - u) * .9], 1), r = atrapada.slice(); r[12] = r[13] = r[14] = 0; const m = mulM(m4(), r, g); m[12] = pos[0]; m[13] = pos[1]; m[14] = pos[2]; return m;
}
const HEAD = I.Head, puesta = (() => { M.P.clip('idle', 0); M.set({ pos: [0, 0, 0], yaw: 0 }); return mulM(m4(), invert(m4(), M.hueso('Head')), M.caretaPuesta()); })(), SUELTA = MARCA.arranca + .125;
const enMano = (() => { const Y = corre(ACTO.careta, MARCA.arranca - .02); return mulM(m4(), invert(m4(), hueso(Y, I['L Hand'])), mulM(m4(), hueso(Y, HEAD), puesta)); })(), vuela = mulM(m4(), hueso(corre(ACTO.careta, SUELTA), I['L Hand']), enMano);
function careta(s, Y) {
  if (s < MARCA.arranca - .02) return mulM(m4(), hueso(Y, HEAD), puesta); if (s < SUELTA) return mulM(m4(), hueso(Y, I['L Hand']), enMano);
  const d = s - SUELTA, g = vuela.slice(); g[12] = g[13] = g[14] = 0; const m = mulM(m4(), trs(m4(), [0, 0, 0], [d * 3, d * 7.5, -d * 5], 1), g); m[12] = vuela[12] + .15 * d; m[13] = vuela[13] + 1.2 * d - 2.4 * d * d; m[14] = vuela[14] + 3.4 * d; return m;      // hacia la cámara, pasándole al lado
}

const FUERA = trs(m4(), [0, -50, 0], [0, 0, 0], 1);      // desde el tercer plano la careta ya no está

// ---------- GLB ----------
const bufs = [], J = { asset: { version: '2.0', generator: 'Lerelio: convocados/mati/tools/hornea.mjs' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], skins: [], animations: [], accessors: [], bufferViews: [], buffers: [] }; let off = 0;
const mete = (d, type, target, mas = {}) => { const b = Buffer.from(d.buffer, d.byteOffset, d.byteLength), comp = d instanceof Float32Array ? 5126 : d instanceof Uint32Array ? 5125 : d instanceof Uint16Array ? 5123 : 5121, n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type]; J.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...(target ? { target } : {}) }); bufs.push(b); off += b.length; const r = (4 - off % 4) % 4; if (r) { bufs.push(Buffer.alloc(r)); off += r; } J.accessors.push({ bufferView: J.bufferViews.length - 1, componentType: comp, count: d.length / n, type, ...mas }); return J.accessors.length - 1; };
const nodo = (o) => { J.nodes.push(o); return J.nodes.length - 1; }, extremos = (d, n) => { const lo = Array(n).fill(1e9), hi = Array(n).fill(-1e9); for (let i = 0; i < d.length; i++) { const k = i % n; lo[k] = Math.min(lo[k], d[i]); hi[k] = Math.max(hi[k], d[i]); } return { min: lo.map(Math.fround), max: hi.map(Math.fround) }; };
const lin = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const REAL = { piel: '#b98362', negro: '#17171b', blanco: '#cfc8b8', oro: '#d9a441', goma: '#1a1a1d', pelo: '#17120f', ojo: '#e8e4dc', lente: '#cfe4ee', rojo: '#a01f28', forro: '#4a2768' };
const MAT = {}, material = (n, o) => (MAT[n] ??= (J.materials.push({ name: n, doubleSided: true, ...o }), J.materials.length - 1)), pbr = (rough, metal = 0, mas = {}) => ({ pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], roughnessFactor: rough, metallicFactor: metal }, ...mas });
material('piel', pbr(.5)); material('pelo', pbr(.42)); material('ropa', pbr(.85)); material('metal', pbr(.28, 1)); material('lentes', { pbrMetallicRoughness: { baseColorFactor: [.9, .95, 1, .15], roughnessFactor: .05, metallicFactor: 0 }, alphaMode: 'BLEND' }); material('careta', pbr(.6)); material('corona', pbr(.25, 1));
// _ZONA: zona de la paleta, oclusión, relieve y grosor de la tinta. TEXCOORD_1: tela y borde (mati.wgsl.js)
function malla(nombre, L) {
  J.meshes.push({ name: nombre, primitives: L.map(({ d, mat, tri, color }) => {
    const usa = new Map(), idx = tri ?? d.index, ix = new Uint32Array(idx.length); idx.forEach((v, i) => { if (!usa.has(v)) usa.set(v, usa.size); ix[i] = usa.get(v); }); const vs = [...usa.keys()], n = vs.length, coge = (a, k, T = a.constructor) => { const o = new T(n * k); vs.forEach((v, i) => { for (let c = 0; c < k; c++) o[i * k + c] = a[v * k + c]; }); return o; };
    const P = coge(d.position, 3, Float32Array), C = coge(d.color, 4), at = { POSITION: mete(P, 'VEC3', 34962, extremos(P, 3)), NORMAL: mete((() => { const q = coge(d.normal, 3, Float32Array); for (let i = 0; i < q.length; i += 3) { const l = Math.hypot(q[i], q[i + 1], q[i + 2]); if (l < 1e-6) q[i + 1] = 1; else for (let c = 0; c < 3; c++) q[i + c] /= l; } return q; })(), 'VEC3', 34962), TEXCOORD_0: mete(coge(d.uv, 2, Float32Array), 'VEC2', 34962) };
    if (d.uv2) at.TEXCOORD_1 = mete(coge(d.uv2, 2, Float32Array), 'VEC2', 34962); const real = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const c = color ? lin(color) : lin(REAL[ZONAS[Math.round(C[i * 4] / 16)]] ?? '#ffffff'), ao = color ? 1 : .35 + .65 * C[i * 4 + 1] / 255; for (let k = 0; k < 3; k++) real[i * 4 + k] = Math.round(255 * c[k] * ao); real[i * 4 + 3] = 255; }
    at.COLOR_0 = mete(real, 'VEC4', 34962, { normalized: true }); at._ZONA = mete(C, 'VEC4', 34962, { normalized: true });
    if (d.joints) { const w = coge(d.weights, 4), W = new Float32Array(n * 4); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 4; k++) s += w[i * 4 + k]; for (let k = 0; k < 4; k++) W[i * 4 + k] = s ? w[i * 4 + k] / s : k ? 0 : 1; } const jn = coge(d.joints, 4); for (let i = 0; i < jn.length; i++) if (!W[i]) jn[i] = 0; at.JOINTS_0 = mete(jn, 'VEC4', 34962); at.WEIGHTS_0 = mete(W, 'VEC4', 34962); }
    return { attributes: at, indices: mete(n < 65536 ? Uint16Array.from(ix) : ix, 'SCALAR', 34963), material: MAT[mat] };
  }) }); return J.meshes.length - 1;
}
const cu = PK.data.mati, zona = (i) => Math.round(cu.color[i * 4] / 16), trisDe = (f) => cu.index.filter((_, i) => f(zona(cu.index[i - i % 3])));
const mCuerpo = malla('cuerpo', [{ d: cu, mat: 'piel', tri: trisDe((z) => z !== 5 && z !== 3) }, { d: cu, mat: 'metal', tri: trisDe((z) => z === 3) }, { d: cu, mat: 'pelo', tri: trisDe((z) => z === 5) }]), mRopa = malla('ropa', [{ d: ROPA.data.ropa, mat: 'ropa' }]), mLentes = malla('lentes', [{ d: PK.data.lentes, mat: 'lentes' }]);
const busca = (g, n) => { for (const o of g.children) { if (o.mat?.name === n) return o; const r = busca(o, n); if (r) return r; } return null; }, llena = (d) => { const n = d.position.length / 3; return { ...d, color: d.color ?? new Uint8Array(n * 4).fill(255), uv: d.uv ?? new Float32Array(n * 2) }; };
// la foto va sin tocar; alrededor, un marco de cartulina (_ZONA.x = .65) que la mete en el dibujo como un recorte pegado. Sus normales miran hacia fuera, para que la tinta lo rodee
const conMarco = (d) => {
  const n = d.position.length / 3, foto = [...Array(n).keys()].filter((i) => d.color[i * 4] > 200), nuevo = new Map(foto.map((v, i) => [v, n + i])), m = foto.length, crece = (a, k) => { const o = new a.constructor((n + m) * k); o.set(a.subarray(0, n * k)); foto.forEach((v, i) => o.set(a.subarray(v * k, v * k + k), (n + i) * k)); return o; };
  const o = { position: crece(Float32Array.from(d.position), 3), normal: crece(Float32Array.from(d.normal), 3), uv: crece(d.uv, 2), color: crece(d.color, 4) }, tri = [];
  for (let i = n; i < n + m; i++) { const x = o.position[i * 3], y = o.position[i * 3 + 1] + .0035, r = Math.hypot(x, y) || 1, k = 1 + .0105 / Math.max(r, .05); o.position.set([x * k, y * k - .0035, o.position[i * 3 + 2] - .005], i * 3); o.normal.set([x / r, y / r, 0], i * 3); o.color[i * 4] = 166; }
  for (let i = 0; i < d.index.length; i += 3) { const t = [0, 1, 2].map((k) => nuevo.get(d.index[i + k])); if (t.every((v) => v !== undefined)) tri.push(t[0], t[1], t[2], t[0], t[2], t[1]); }
  o.index = Uint32Array.from([...d.index, ...tri]); return o;
};
const mCareta = malla('careta', [{ d: conMarco(llena(busca(M.root, 'mati3d-careta').geo)), mat: 'careta', color: '#ffffff' }]);
const cor = G.root.children.at(-1).children[0].geo, co = llena(cor); for (let i = 0; i < co.color.length; i += 4) co.color.set([0, 255, 0, 255], i); const mCorona = malla('corona', [{ d: co, mat: 'corona', color: '#ffc94d' }]);

const ibm = new Float32Array(nb * 16); for (let j = 0; j < nb; j++) ibm.set(invert(m4(), bind(j)), j * 16); const aIBM = mete(ibm, 'MAT4');
function figura(nombre, mas) {
  const reposo = new Float32Array(nb * 8); for (let i = 3; i < reposo.length; i += 8) reposo[i] = 1; const L = locales(reposo), h = N.map((n, j) => nodo({ name: `${nombre} ${n}`, translation: L[j].t, rotation: L[j].q })); N.forEach((_, j) => { if (PA[j] >= 0) (J.nodes[h[PA[j]]].children ||= []).push(h[j]); });
  J.skins.push({ name: nombre, joints: h, skeleton: h[0], inverseBindMatrices: aIBM }); const skin = J.skins.length - 1, hijos = [h[0], ...[['cuerpo', mCuerpo], ['ropa', mRopa], ['lentes', mLentes]].map(([n, mesh]) => nodo({ name: `${nombre} ${n}`, mesh, skin })), ...mas(h)];
  const r = nodo({ name: nombre, children: hijos }); J.scenes[0].nodes.push(r); return { r, h };
}
let nCareta; const FM = figura('Mati', () => [nCareta = nodo({ name: 'Mati careta', mesh: mCareta })]);
const FS = figura('Stand', (h) => { const oj = PK.data.lentes.sphere, m = mulM(m4(), invert(m4(), bind(HEAD)), trs(m4(), [0, oj[1] + .108, oj[2] - .085], [-.10, 0, 0], 1)), p = parte(m); (J.nodes[h[HEAD]].children ||= []).push(nodo({ name: 'Stand corona', mesh: mCorona, translation: p.t, rotation: p.q })); return []; });
const nCarta = nodo({ name: 'Carta' }); J.scenes[0].nodes.push(nCarta);      // sin malla: de aquí se cuelga la carta del tráiler

function clip(name, tiempos, cuadros) {      // cuadros: [{ nodo, camino, valores[] }]
  const A = { name, samplers: [], channels: [] }, ti = Float32Array.from(tiempos), aT = mete(ti, 'SCALAR', 0, extremos(ti, 1)); let a1 = null;
  for (const { n, path, v } of cuadros) {
    const w = v[0].length; if (path === 'rotation') for (let i = 1; i < v.length; i++) if (v[i].reduce((s, x, k) => s + x * v[i - 1][k], 0) < 0) v[i] = v[i].map((x) => -x);
    const fijo = v.every((q) => q.every((x, k) => Math.abs(x - v[0][k]) < 1e-5)); let input = aT, d = v; if (fijo) { a1 ??= mete(ti.slice(0, 1), 'SCALAR', 0, { min: [ti[0]], max: [ti[0]] }); input = a1; d = [v[0]]; }
    A.samplers.push({ input, output: mete(Float32Array.from(d.flat()), w === 4 ? 'VEC4' : 'VEC3'), interpolation: 'LINEAR' }); A.channels.push({ sampler: A.samplers.length - 1, target: { node: n, path } });
  } J.animations.push(A);
}
const huesos = (F, Ls) => N.flatMap((_, j) => [{ n: F.h[j], path: 'rotation', v: Ls.map((L) => L[j].q) }, { n: F.h[j], path: 'translation', v: Ls.map((L) => L[j].t) }]), suelto = (n, ms, esc = false) => { const p = ms.map(parte); return [{ n, path: 'translation', v: p.map((x) => x.t) }, { n, path: 'rotation', v: p.map((x) => x.q) }, ...(esc ? [{ n, path: 'scale', v: p.map((x) => x.s) }] : [])]; };
{ // en cada corte hay dos fotogramas pegados, para que nada se mezcle de un plano a otro
  const T = Array.from({ length: DURA * FPS + 1 }, (_, i) => i / FPS), H = 1 / 4096, cortes = [PLANO.careta, PLANO.stand, PLANO.frase, MARCA.caza - .02]; const S = [...T.filter((t) => !cortes.some((c) => Math.abs(t - c) < 2e-3)), ...cortes.flatMap((c) => [c - H, c])].sort((a, b) => a - b);
  const Y = S.map((s) => corre(ACTO[queda(s)], s)), Z = S.map((s) => corre(STAND, s)), giro = S.map((s) => raiz(s));
  clip('escena5', S, [...huesos(FM, Y.map(locales)), { n: FM.r, path: 'rotation', v: giro.map(cuat) }, ...suelto(nCareta, S.map((s, i) => (s >= PLANO.stand ? FUERA : careta(s < PLANO.careta ? 0 : s, Y[i])))), ...suelto(nCarta, S.map((s, i) => carta(Math.min(s, MARCA.rompe - .05), s > MARCA.rompe - .05 ? corre(ACTO.frase, MARCA.rompe - .05) : Y[i]))), ...huesos(FS, Z.map(locales))]);
}
{ const D = 2 * Math.PI / .7, n = Math.round(D * 30), S = Array.from({ length: n + 1 }, (_, i) => i / n * D), Y = S.map((s) => { const a = pose('fila', s), b = pose('fila', s - D), k = suave(D - 1.5, D, s); return mezcla(a, b, k); }); clip('fila', S, [...huesos(FM, Y.map(locales)), { n: FM.r, path: 'rotation', v: S.map(() => [0, 0, 0, 1]) }, ...suelto(nCareta, Y.map(() => FUERA))]); }      // en la fila va sin careta

J.buffers.push({ byteLength: off }); let js = Buffer.from(JSON.stringify(J)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); const bin = Buffer.concat(bufs), cab = Buffer.alloc(20), cb = Buffer.alloc(8); cab.write('glTF', 0); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(28 + js.length + bin.length, 8); cab.writeUInt32LE(js.length, 12); cab.writeUInt32LE(0x4E4F534A, 16); cb.writeUInt32LE(bin.length, 0); cb.writeUInt32LE(0x004E4942, 4);
const sale = process.argv[2] || new URL('../assets/mati.glb', import.meta.url).pathname; fs.mkdirSync(sale.replace(/[^/]*$/, ''), { recursive: true }); fs.writeFileSync(sale, Buffer.concat([cab, js, cb, bin])); console.log(sale, ((28 + js.length + bin.length) / 1e6).toFixed(1) + ' MB', Object.keys(PALETAS).length + ' paletas');
