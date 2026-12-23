// Pieza: lo que se mueve en el mundo de cubos. Las figuras de píxeles (los amigos y el ciervo) y el dragón cuando se vuelve de cubos.
import { POSE } from '../../motor/escena.wgsl.js';
import { v, giro } from '../../../../motor/webgpu/mates.js';
import { dragon as lee } from '../../motor/carga.js';
import { Vivos } from '../bloques/vivos.js';

const CARAS = 65536;      // tope de caras del dragón de cubos
const FIGURA = POSE.replaceAll('M.pose', 'Pe[0]') + /* wgsl */`
@group(1) @binding(2) var<uniform> Pe: array<vec4f, 1>;      // fotograma, anterior, huesos
@group(2) @binding(0) var tF: texture_2d<f32>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) q: vec3f, @location(2) n: vec3f, @location(3) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V { let e = Vs[i]; let m = matriz(e, Pe[0].x); var v: V; v.p = aplica(m, vec4f(e.p, 1.)); v.q = aplica(matriz(e, Pe[0].y), vec4f(e.p, 1.)); v.n = aplica(m, vec4f(e.n, 0.)); v.uv = vec2f(e.u, e.v); v.s = M.vp * vec4f(v.p, 1.); return v; }
@vertex fn vsDra(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { let e = Vs[i]; return M.draVP * vec4f(aplica(matriz(e, Pe[0].x), vec4f(e.p, 1.)), 1.); }
@fragment fn fs(v: V, @builtin(front_facing) cara: bool) -> Sale {
  let me = vec2f(textureDimensions(tF)); let w = max(fwidth(v.uv * me), vec2f(1e-5)); let f = fract(v.uv * me) - .5; let u = (floor(v.uv * me) + .5 + clamp((abs(f) - .5) / w + .5, vec2f(0.), vec2f(.5)) * sign(f)) / me; let t = textureSample(tF, sFij, u); if (t.a < .5) { discard; }      // el píxel, nítido y con el borde suavizado
  var N = normalize(v.n); if (!cara) { N = -N; } let g = grano(v.s.xy); let c = t.rgb * (cupula(N) * factorInd() * select(1., 2.4, NETHER) + ESOL * max(dot(N, M.sol.xyz), 0.) * solAqui(v.p, N, g));
  return Sale(vec4f(conBruma(c, v.s.xy * M.tam.zw, dot(v.p - M.cam.xyz, M.f.xyz)), 1.), vec4f(vel(v.p, v.q), 0., 1.));
}`;

/** quien: [nombre, clip, segundo del clip al empezar, sitio, giro] */
export const leeFigura = (url, [, clip, s, pos, g, hasta = Infinity], n, fps, cuenta) => lee(url, { fps, clip, dragon: { pos: Array(n).fill(pos), quat: Array(n).fill([0, Math.sin(g / 2), 0, Math.cos(g / 2)]) }, tramos: [{ desde: -99, clip }, { desde: -s, clip }] }, cuenta).then((f) => ({ ...f, sitio: pos, hasta: hasta - s }));

export async function creaFiguras(k, figuras) {
  if (!figuras.length) return null;
  const { G, plano, forma, grupo, bufer, pila, capa, pinta, L0 } = k, B = GPUBufferUsage, Lp = forma('r r b', 3), Lt = forma('t', 2), l = capa(L0, Lp, Lt), [piel, sombra] = await Promise.all([pinta(FIGURA, l, { n: 'figuras', pro: 'si' }), pinta(FIGURA, l, { n: 'figuras sombra', vs: 'vsDra', sin: 1, pro: 'si' })]);
  const todas = figuras.map((f) => { const bD = bufer(new Float32Array(4), B.UNIFORM); return { f, bD, g: grupo(Lp, [bufer(new Float32Array(f.vb), B.STORAGE), bufer(f.H, B.STORAGE), bD]), i: bufer(f.ib, B.INDEX), t: f.partes.map((p) => ({ ...p, g: grupo(Lt, [pila([p.fotos.color], 'rgba8unorm-srgb')]) })) }; });
  let t = 0; const traza = (q, p) => { q.setPipeline(p); for (const x of todas) { if (t >= x.f.hasta) continue; q.setBindGroup(1, x.g); q.setIndexBuffer(x.i, 'uint32'); for (const p of x.t) { q.setBindGroup(2, p.g); q.drawIndexed(p.n, 1, p.i); } } }, en = (f, t) => Math.min(f.nf - 1.01, Math.max(0, t * plano.fps));
  return { prepara(f) { t = f.t; for (const x of todas) G.queue.writeBuffer(x.bD, 0, new Float32Array([en(x.f, f.t), en(x.f, f.tAnt), x.f.nh, 0])); }, sombra: (q) => traza(q, sombra), opaco: (q) => traza(q, piel) };
}

/** Lo que hace falta para sacar los cubos: la piel del dragón en pequeño, leída antes de que pase a la gráfica */
export function pielPequena(dr) {
  return dr.partes.map((p) => { const c = new OffscreenCanvas(512, 512).getContext('2d', { willReadFrequently: true }); c.drawImage(p.fotos.color, 0, 0, 512, 512); return { ...p, T: c.getImageData(0, 0, 512, 512).data }; });
}
const RANURAS = 1 << 17;      // tabla de celdas ocupadas; la mitad de sobra para el dragón entero a 0,12
/** Lo que no cambia de un fotograma a otro: huesos y pesos sueltos, el color de cada vértice y la tabla de celdas */
function prepara(dr, partes) {
  const { nv, ib } = dr, F = new Float32Array(dr.vb), U = new Uint32Array(dr.vb), J = new Uint16Array(nv * 4), W = new Float32Array(nv * 4), P = new Float32Array(nv * 3), C = new Float32Array(nv * 3), sale = new Uint8Array(nv);
  for (let i = 0; i < nv; i++) { const o = i * 16; for (let q = 0; q < 3; q++) P[i * 3 + q] = F[o + q]; for (let q = 0; q < 4; q++) { const s = q & 1 ? 16 : 0; W[i * 4 + q] = ((U[o + 14 + (q >> 1)] >>> s) & 65535) / 65535; J[i * 4 + q] = (U[o + 12 + (q >> 1)] >>> s) & 65535; } }
  for (const { i: d, n, T } of partes) for (let t = d; t < d + n; t++) { const i = ib[t]; if (sale[i]) continue; sale[i] = 1; const o = ((Math.floor(F[i * 16 + 7] * 512) & 511) * 512 + (Math.floor(F[i * 16 + 3] * 512) & 511)) * 4; for (let q = 0; q < 3; q++) C[i * 3 + q] = T[o + q]; }
  return { J, W, P, C, sale, V: new Float32Array(nv * 3), M: new Float32Array(dr.nh * 12), clave: new Int32Array(RANURAS).fill(-1), suma: new Float32Array(RANURAS * 4), orden: new Int32Array(RANURAS), n: 0 };
}
const ranura = (clave, k) => { let h = Math.imul(k, 0x9e3779b1) >>> 15; while (clave[h] !== -1 && clave[h] !== k) h = (h + 1) & (RANURAS - 1); return h; };
// Cubos de lado l pegados al cuerpo, en los ejes del dragón: celda → color medio. Solo lo que quede detrás de hasta (el morro mira a +z).
function celdas(dr, partes, x, l, hasta, corta) {
  const { nh, nv, H, ib, plano: { dragon: { pos, quat } } } = dr, D = (dr.celdas ||= prepara(dr, partes)), { J, W, P, C, sale, V, M, clave, suma, orden } = D, i0 = Math.floor(x), f = x - i0, m = nh * 12;
  const p = v.mezcla(pos[i0], pos[i0 + 1], f), [a, b, c, w] = giro(quat[i0], quat[i0 + 1], f), R = [[1 - 2 * (b * b + c * c), 2 * (a * b + c * w), 2 * (a * c - b * w)], [2 * (a * b - c * w), 1 - 2 * (a * a + c * c), 2 * (b * c + a * w)], [2 * (a * c + b * w), 2 * (b * c - a * w), 1 - 2 * (a * a + b * b)]];
  // cada hueso, directamente en celdas
  for (let j = 0; j < nh; j++) for (let k = 0; k < 4; k++) { const h = (r) => { const o = i0 * m + j * 12 + r * 4 + k; return H[o] * (1 - f) + H[o + m] * f - (k === 3 ? p[r] : 0); }, X = h(0), Y = h(1), Z = h(2); for (let r = 0; r < 3; r++) M[j * 12 + r * 4 + k] = (R[r][0] * X + R[r][1] * Y + R[r][2] * Z) / l; }
  for (let i = 0; i < nv; i++) {
    const X = P[i * 3], Y = P[i * 3 + 1], Z = P[i * 3 + 2]; let r0 = 0, r1 = 0, r2 = 0;
    for (let q = i * 4; q < i * 4 + 4; q++) { const e = W[q]; if (e === 0) continue; const j = J[q] * 12; r0 += e * (M[j] * X + M[j + 1] * Y + M[j + 2] * Z + M[j + 3]); r1 += e * (M[j + 4] * X + M[j + 5] * Y + M[j + 6] * Z + M[j + 7]); r2 += e * (M[j + 8] * X + M[j + 9] * Y + M[j + 10] * Z + M[j + 11]); }
    V[i * 3] = r0; V[i * 3 + 1] = r1; V[i * 3 + 2] = r2;
  }
  // corta: { p, n }, un plano del mundo; solo queda lo que cae del lado de n
  const [n0, n1, n2] = corta ? R.map((e) => v.punto(e, corta.n) * l) : [0, 0, 0], nd = corta ? v.punto(corta.n, v.menos(corta.p, p)) : 0, tope = hasta / l;
  for (let i = 0; i < D.n; i++) clave[orden[i]] = -1; D.n = 0;
  const mete = (X, Y, Z, i) => {
    if (Z > tope || n0 * X + n1 * Y + n2 * Z < nd) return; const k = (Math.floor(X) + 512) * 1048576 + (Math.floor(Y) + 512) * 1024 + Math.floor(Z) + 512, h = ranura(clave, k), o = h * 4;
    if (clave[h] !== k) { if (D.n > RANURAS * 0.7) return; clave[h] = k; orden[D.n++] = h; suma[o] = suma[o + 1] = suma[o + 2] = suma[o + 3] = 0; } suma[o] += C[i * 3]; suma[o + 1] += C[i * 3 + 1]; suma[o + 2] += C[i * 3 + 2]; suma[o + 3]++;
  };
  for (let i = 0; i < nv; i++) if (sale[i]) mete(V[i * 3], V[i * 3 + 1], V[i * 3 + 2], i);
  // los triángulos que no caben en una celda, como la tela del ala, se rellenan por dentro
  for (const { i: d, n } of partes) for (let t = d; t < d + n; t += 3) {
    const i = ib[t], A = i * 3, B = ib[t + 1] * 3, Q = ib[t + 2] * 3, x0 = V[A], y0 = V[A + 1], z0 = V[A + 2], bx = V[B] - x0, by = V[B + 1] - y0, bz = V[B + 2] - z0, cx = V[Q] - x0, cy = V[Q + 1] - y0, cz = V[Q + 2] - z0, g = Math.max(Math.abs(bx), Math.abs(by), Math.abs(bz), Math.abs(cx), Math.abs(cy), Math.abs(cz)); if (g < 0.7) continue; const N = Math.min(12, Math.ceil(g * 1.5));
    for (let r = 0; r <= N; r++) for (let q = 0; q <= N - r; q++) mete(x0 + (bx * r + cx * q) / N, y0 + (by * r + cy * q) / N, z0 + (bz * r + cz * q) / N, i);
  }
  return { n: D.n, clave, suma, orden, p, E: R.map((e) => v.por(e, l)) };
}
// Las seis caras de un cubo: hacia qué celda miran y dónde empieza cada una
const VEC = [-1024, 1024, -1, 1, -1048576, 1048576], ESQUINA = [[0, 0, 1], [0, 1, 0], [1, 1, 0], [0, 1, 1], [0, 1, 0], [1, 1, 1]];

/** El dragón de cubos. suelto: lo que da creaMundo para pintar caras que cambian; quien(t): el guion del segundo t, con lado, hasta y, si sale de un portal, corta: { p, n }; fijos: [centro, dibujo, color], cubos que no se mueven; mas: { centro, pon(lista, t) }, para añadir caras sueltas propias, siempre las mismas y en el mismo orden. */
export function creaCubos(k, dr, partes, { quien, suelto, nueva, gana = 2, fijos = [], mas }) {
  const { G, plano } = k, blanca = nueva(new Uint8Array(1024).map((_, i) => (i % 4 === 3 ? 255 : ((i >> 2) & 15) === 15 || i >> 6 === 15 ? 205 : 240)));
  const lista = (max) => { const b = new ArrayBuffer(max * 32); return { max, n: 0, v: new DataView(b), u: new Uint8Array(b), w: new Uint32Array(b), h: new Int16Array(b), g: { x: 0, z: 0 }, cara: Vivos.prototype.cara, cubo: Vivos.prototype.cubo }; }, en = (t) => Math.min(dr.nf - 1.01, Math.max(0, t * plano.fps));
  let hay = false, ahora = lista(CARAS), antes = lista(CARAS), molde = lista(6), ultimo = null;
  return {
    prepara(f) {
      const d = quien(f.t), sigue = !d?.lado && !f.corte && ultimo === f.tAnt; if (sigue) [ahora, antes] = [antes, ahora]; else antes.n = 0; ahora.n = 0; ultimo = d?.lado ? null : f.t; const c = d?.lado ? plano.dragon.pos[Math.floor(en(f.t))] : mas?.centro || fijos[0]?.[0]; hay = !!c; f.boca = d?.lado || d?.oculto ? [0, 0, 0, d.oculto || d.hasta > 90 ? 1 : 0] : [0, 0, 0, -1]; if (!hay) return;
      ahora.g.x = antes.g.x = Math.round(c[0]); ahora.g.z = antes.g.z = Math.round(c[2]);
      if (d?.lado) {
        const A = celdas(dr, partes, en(f.t), d.lado, d.hasta, d.corta), { clave, suma, orden, E } = A, atras = f.corte ? A.p : v.mezcla(plano.dragon.pos[Math.floor(en(f.tAnt))], plano.dragon.pos[Math.floor(en(f.tAnt)) + 1], en(f.tAnt) % 1);
        // todas las caras que miran al mismo lado son iguales: se copia su molde y se le ponen sitio y color
        molde.n = 0; molde.cubo([0, 0, 0], ...E, blanca, [0, 0, 0], 0, 240); const e = E.map((q) => v.por(q, 64)), listas = [[ahora, A.p], [antes, atras]].map(([L, p]) => [L, (p[0] - L.g.x) * 64, p[1] * 64, (p[2] - L.g.z) * 64]), tinte = (o, i) => Math.min(255, (suma[o + i] / suma[o + 3]) * gana + 6);
        for (let c = 0; c < A.n; c++) {
          const o = orden[c] * 4, q = clave[orden[c]], r0 = tinte(o, 0), r1 = tinte(o, 1), r2 = tinte(o, 2);
          for (let i = 0; i < 6; i++) {
            if (clave[ranura(clave, q + VEC[i])] !== -1) continue; const X = (q >> 20) - 512 + ESQUINA[i][0], Y = ((q >> 10) & 1023) - 512 + ESQUINA[i][1], Z = (q & 1023) - 512 + ESQUINA[i][2];
            for (const [L, x, y, z] of listas) {
              if (L.n >= L.max) continue; const n = L.n++; for (let w = 0; w < 8; w++) L.w[n * 8 + w] = molde.w[i * 8 + w];
              L.h[n * 16] = Math.round(x + e[0][0] * X + e[1][0] * Y + e[2][0] * Z); L.h[n * 16 + 1] = Math.round(y + e[0][1] * X + e[1][1] * Y + e[2][1] * Z); L.h[n * 16 + 2] = Math.round(z + e[0][2] * X + e[1][2] * Y + e[2][2] * Z); L.u[n * 32 + 18] = r0; L.u[n * 32 + 19] = r1; L.u[n * 32 + 20] = r2;
            }
          }
        }
        if (d.hasta <= 90) { const n = v.norma(A.E[2]); f.boca = [...n, v.punto(n, A.p) + d.hasta]; }      // la piel, solo de ahí en adelante
      }
      for (const [p, dibujo, col] of fijos) for (const w of sigue ? [ahora] : [ahora, antes]) w.cubo(p, [1, 0, 0], [0, 1, 0], [0, 0, 1], dibujo, col, 0, 240);
      if (mas) { mas.pon(ahora, f.t); if (!sigue) mas.pon(antes, f.corte ? f.t : f.tAnt); }
      suelto.pon([ahora.g.x, ahora.g.z], ahora.u.subarray(0, ahora.n * 32), antes.u.subarray(0, antes.n * 32));
    },
    sombra(q) { if (hay) suelto.sombra(q, ahora.n); },
    opaco(q, f) { if (hay) { suelto.opaco(q, ahora.n); f.cuenta(ahora.n * 2); } },
  };
}
/** La malla del dragón cuando manda f.boca: con [0, 0, 0, 1] no se pinta; con un plano, solo lo de delante (lo recorta ambiente(), en cubos.wgsl.js). */
export const soloPiel = (c) => ({ ...c, sombra(q, f) { if (f.boca[3] !== 1 || f.boca[0] || f.boca[2]) c.sombra(q, f); }, opaco(q, f) { if (f.boca[3] !== 1 || f.boca[0] || f.boca[2]) c.opaco(q, f); } });
