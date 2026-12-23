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
export const leeFigura = (url, [, clip, s, pos, g], n, fps, cuenta) => lee(url, { fps, clip, dragon: { pos: Array(n).fill(pos), quat: Array(n).fill([0, Math.sin(g / 2), 0, Math.cos(g / 2)]) }, tramos: [{ desde: -99, clip }, { desde: -s, clip }] }, cuenta).then((f) => ({ ...f, sitio: pos }));

export async function creaFiguras(k, figuras) {
  if (!figuras.length) return null;
  const { G, plano, forma, grupo, bufer, pila, capa, pinta, L0 } = k, B = GPUBufferUsage, Lp = forma('r r b', 3), Lt = forma('t', 2), l = capa(L0, Lp, Lt), [piel, sombra] = await Promise.all([pinta(FIGURA, l, { n: 'figuras', pro: 'si' }), pinta(FIGURA, l, { n: 'figuras sombra', vs: 'vsDra', sin: 1, pro: 'si' })]);
  const todas = figuras.map((f) => { const bD = bufer(new Float32Array(4), B.UNIFORM); return { f, bD, g: grupo(Lp, [bufer(new Float32Array(f.vb), B.STORAGE), bufer(f.H, B.STORAGE), bD]), i: bufer(f.ib, B.INDEX), t: f.partes.map((p) => ({ ...p, g: grupo(Lt, [pila([p.fotos.color], 'rgba8unorm-srgb')]) })) }; });
  const traza = (q, p) => { q.setPipeline(p); for (const x of todas) { q.setBindGroup(1, x.g); q.setIndexBuffer(x.i, 'uint32'); for (const p of x.t) { q.setBindGroup(2, p.g); q.drawIndexed(p.n, 1, p.i); } } }, en = (f, t) => Math.min(f.nf - 1.01, Math.max(0, t * plano.fps));
  return { prepara(f) { for (const x of todas) { G.queue.writeBuffer(x.bD, 0, new Float32Array([en(x.f, f.t), en(x.f, f.tAnt), x.f.nh, 0])); } }, sombra: (q) => traza(q, sombra), opaco: (q) => traza(q, piel) };
}

/** Lo que hace falta para sacar los cubos: la piel del dragón en pequeño, leída antes de que pase a la gráfica */
export function pielPequena(dr) {
  return dr.partes.map((p) => { const c = new OffscreenCanvas(512, 512).getContext('2d', { willReadFrequently: true }); c.drawImage(p.fotos.color, 0, 0, 512, 512); return { ...p, T: c.getImageData(0, 0, 512, 512).data }; });
}
// Cubos de lado l pegados al cuerpo, en los ejes del dragón: celda → color medio. Solo lo que quede detrás de hasta (el morro mira a +z).
function celdas(dr, partes, x, l, hasta) {
  const { nh, H, plano: { dragon: { pos, quat } } } = dr, F = (dr.F ||= new Float32Array(dr.vb)), U = (dr.U ||= new Uint32Array(dr.vb)), V = (dr.V ||= new Float32Array(dr.nv * 3)), i0 = Math.floor(x), f = x - i0, m = nh * 12, h = (dr.h ||= new Float32Array(m)), cel = new Map();
  for (let i = 0; i < m; i++) h[i] = H[i0 * m + i] * (1 - f) + H[(i0 + 1) * m + i] * f;
  const p = v.mezcla(pos[i0], pos[i0 + 1], f), [a, b, c, w] = giro(quat[i0], quat[i0 + 1], f), R = [[1 - 2 * (b * b + c * c), 2 * (a * b + c * w), 2 * (a * c - b * w)], [2 * (a * b - c * w), 1 - 2 * (a * a + c * c), 2 * (b * c + a * w)], [2 * (a * c + b * w), 2 * (b * c - a * w), 1 - 2 * (a * a + b * b)]];
  for (let i = 0; i < dr.nv; i++) {
    const o = i * 16, X = F[o], Y = F[o + 1], Z = F[o + 2]; let r0 = 0, r1 = 0, r2 = 0;
    for (let q = 0; q < 4; q++) { const s = q & 1 ? 16 : 0, e = ((U[o + 14 + (q >> 1)] >>> s) & 65535) / 65535; if (!e) continue; const j = ((U[o + 12 + (q >> 1)] >>> s) & 65535) * 12; r0 += e * (h[j] * X + h[j + 1] * Y + h[j + 2] * Z + h[j + 3]); r1 += e * (h[j + 4] * X + h[j + 5] * Y + h[j + 6] * Z + h[j + 7]); r2 += e * (h[j + 8] * X + h[j + 9] * Y + h[j + 10] * Z + h[j + 11]); }
    r0 -= p[0]; r1 -= p[1]; r2 -= p[2]; for (let q = 0; q < 3; q++) V[i * 3 + q] = (R[q][0] * r0 + R[q][1] * r1 + R[q][2] * r2) / l;
  }
  const { ib } = dr;
  for (const { i: d, n, T } of partes) for (let t = d; t < d + n; t += 3) {
    const A = ib[t] * 3, B = ib[t + 1] * 3, C = ib[t + 2] * 3; if (V[A + 2] * l > hasta) continue; let g = 0; for (let q = 0; q < 3; q++) g = Math.max(g, Math.abs(V[B + q] - V[A + q]), Math.abs(V[C + q] - V[A + q])); const N = Math.min(12, Math.ceil(g * 1.5));
    const o = ((Math.floor(F[ib[t] * 16 + 7] * 512) & 511) * 512 + (Math.floor(F[ib[t] * 16 + 3] * 512) & 511)) * 4;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) { const r = N ? i / N : 0, s = N ? j / N : 0, e = (q) => Math.floor(V[A + q] + (V[B + q] - V[A + q]) * r + (V[C + q] - V[A + q]) * s) + 512, k = e(0) * 1048576 + e(1) * 1024 + e(2); let c = cel.get(k); if (!c) cel.set(k, (c = [0, 0, 0, 0])); c[0] += T[o]; c[1] += T[o + 1]; c[2] += T[o + 2]; c[3]++; }
  }
  return { cel, p, E: R.map((e) => v.por(e, l)) };
}
const VEC = [-1024, 1024, -1, 1, -1048576, 1048576];

/** El dragón de cubos. suelto: lo que da creaMundo para pintar caras que cambian; quien(t): el guion del segundo t, con lado y hasta; fijos: [centro, dibujo, color], cubos que no se mueven; mas: { centro, pon(lista, t) }, para añadir caras sueltas propias, siempre las mismas y en el mismo orden. */
export function creaCubos(k, dr, partes, { quien, suelto, nueva, gana = 2, fijos = [], mas }) {
  const { G, plano } = k, blanca = nueva(new Uint8Array(1024).map((_, i) => (i % 4 === 3 ? 255 : ((i >> 2) & 15) === 15 || i >> 6 === 15 ? 205 : 240)));
  const lista = () => { const b = new ArrayBuffer(CARAS * 32); return { max: CARAS, n: 0, v: new DataView(b), u: new Uint8Array(b), g: { x: 0, z: 0 }, cara: Vivos.prototype.cara, cubo: Vivos.prototype.cubo }; }, en = (t) => Math.min(dr.nf - 1.01, Math.max(0, t * plano.fps));
  let hay = false, ahora = lista(), antes = lista(), ultimo = null;
  return {
    prepara(f) {
      const d = quien(f.t), sigue = !d?.lado && !f.corte && ultimo === f.tAnt; if (sigue) [ahora, antes] = [antes, ahora]; else antes.n = 0; ahora.n = 0; ultimo = d?.lado ? null : f.t; const c = d?.lado ? plano.dragon.pos[Math.floor(en(f.t))] : mas?.centro || fijos[0]?.[0]; hay = !!c; f.boca = d?.lado ? [0, 0, 0, d.hasta > 90 ? 1 : 0] : [0, 0, 0, -1]; if (!hay) return;
      ahora.g.x = antes.g.x = Math.round(c[0]); ahora.g.z = antes.g.z = Math.round(c[2]);
      if (d?.lado) {
        const A = celdas(dr, partes, en(f.t), d.lado, d.hasta), ant = f.corte ? A : { p: v.mezcla(plano.dragon.pos[Math.floor(en(f.tAnt))], plano.dragon.pos[Math.floor(en(f.tAnt)) + 1], en(f.tAnt) % 1), E: A.E }, sitio = (Q, x, y, z) => [0, 1, 2].map((i) => Q.p[i] + Q.E[0][i] * x + Q.E[1][i] * y + Q.E[2][i] * z);
        for (const [q, e] of A.cel) { let s = 0; VEC.forEach((w, i) => { if (!A.cel.has(q + w)) s |= 1 << i; }); if (!s) continue; const x = Math.floor(q / 1048576) - 511.5, y = (Math.floor(q / 1024) % 1024) - 511.5, z = (q % 1024) - 511.5, col = e.slice(0, 3).map((w) => Math.min(255, (w / e[3]) * gana + 6)); ahora.cubo(sitio(A, x, y, z), ...A.E, blanca, col, 0, 240, s); antes.cubo(sitio(ant, x, y, z), ...ant.E, blanca, col, 0, 240, s); }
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
