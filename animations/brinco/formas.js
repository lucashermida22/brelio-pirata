// Formas sencillas en masa: cajas, bolas, cilindros y conos, con aspecto de lana, piedra, paja o metal. Para el prado y para lo provisional.
//   const f = await creaFormas(k, { fijas: [...], tope: 200 });   f es una pieza del motor;  f.pon(lista) cambia las que se mueven, en prepara
//   FORMA  { que: 'caja'|'bola'|'guija' (bola de pocas caras)|'cilindro'|'cono', m: matriz 4×4 por columnas, color: [r, g, b], tipo: 'lana', antes?: matriz del fotograma anterior, lejos?: metros a los que deja de pintarse, si es fija }
// Medidas de partida: caja y bola de lado 1 centradas; cilindro y cono de alto 1 y ancho 1, con la base en y = 0.
import { trs } from '../../motor/webgpu/mates.js';

export const QUIETA = { fps: 1, camara: { pos: Array(3601).fill([0, 5, 0]), target: Array(3601).fill([0, 5, 1]), fov: Array(3601).fill(55) } };
export const TIPOS = { liso: 0, lana: 1, piedra: 2, paja: 3, metal: 4, luz: 5 };
export const pone = (pos, tam = [1, 1, 1], giro = 0) => trs(pos, [0, Math.sin(giro / 2), 0, Math.cos(giro / 2)], tam);

function mallas() {
  const v = [], de = {}, cara = (...p) => { for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) for (const q of [p[i], p[j], p[k]]) v.push(...q); };
  const hace = (n, f) => { const a = v.length / 6; f(); de[n] = [a, v.length / 6 - a]; };
  hace('caja', () => { for (let e = 0; e < 3; e++) for (const s of [-1, 1]) { const q = (a, b) => { const p = [0, 0, 0], n = [0, 0, 0]; p[e] = s / 2; p[(e + 1) % 3] = a * s / 2; p[(e + 2) % 3] = b / 2; n[e] = s; return [...p, ...n]; }; cara(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)); } });
  for (const [nombre, A, B] of [['bola', 28, 16], ['guija', 10, 7]]) hace(nombre, () => { const q = (i, j) => { const a = (i / A) * 2 * Math.PI, b = (j / B) * Math.PI, n = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; return [...n.map((x) => x / 2), ...n]; }; for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) cara(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)); });
  const torno = (n, A, arriba) => hace(n, () => { const q = (i, y) => { const a = (i / A) * 2 * Math.PI, r = y ? arriba / 2 : 0.5, i2 = 1 - arriba, l = Math.hypot(1, i2 / 2); return [Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a) / l, i2 / 2 / l, Math.sin(a) / l]; }; for (let i = 0; i < A; i++) { cara(q(i, 0), q(i, 1), q(i + 1, 1), q(i + 1, 0)); if (arriba) { const t = (j) => { const p = q(j, 1); return [p[0], 1, p[2], 0, 1, 0]; }; cara([0, 1, 0, 0, 1, 0], t(i + 1), t(i), t(i)); } } });
  torno('cilindro', 24, 1); torno('cono', 20, 0); torno('brizna', 4, 0);
  return { v: new Float32Array(v), de };
}

export const LUZ = /* wgsl */`
fn deDonde(N: vec3f) -> vec3f { let c = cielo(normalize(vec3f(N.x, max(N.y, .05) + .15, N.z)), 6.); return mix(vec3f(.16, .19, .10) * lum(ESOL) * .32, c, .5 + .5 * N.y); }
// punto de jersey: uves apiladas. Da relieve (xy) y sombra entre puntos (z)
fn punto(q: vec2f) -> vec3f { let f = vec2f(fract(q.x) - .5, fract(q.y + abs(fract(q.x) - .5) * 1.1) - .5); let l = abs(abs(f.x) - .25); let h = sat(1. - l * 3.6) * sat(1. - abs(f.y) * 1.7); return vec3f((abs(f.x) - .25) * sign(f.x) * 3., f.y * 1.6, h); }
fn pinta(p: vec3f, N0: vec3f, c0: vec3f, o: vec3f, tipo: i32, s: vec2f) -> vec3f {
  let V = normalize(M.cam.xyz - p); let S = M.sol.xyz; let lej = length(M.cam.xyz - p); var N = N0; var c = c0; var rug = .85; var metal = 0.; var env = .35; var oc = 1.; let ru = textureSampleLevel(tRui, sRep, o * .21, 0.);
  if (tipo == 5) { return c0 * 9.; }
  if (tipo == 1) { let r2 = textureSampleLevel(tRui, sRep, o * 1.3, 0.); let r3 = textureSampleLevel(tRui, sRep, o * 4.1, 0.); let k = sat(1.4 - lej / 40.); N = normalize(N + (vec3f(r2.b, r2.a, r3.b) - vec3f(.5, .45, .5)) * 1.1 * k); c *= mix(1., .55 + r2.a * .55 + r3.b * .35, k); env = .55; }
  if (tipo == 2) { let r2 = textureSampleLevel(tRui, sRep, o * .7, 0.); N = normalize(N + (vec3f(ru.a, r2.a, r2.b) - .5) * .9); c *= .5 + r2.a * .9; oc = .55 + .45 * smoothstep(.2, .55, r2.a); }
  if (tipo == 3) { let r2 = textureSampleLevel(tRui, sRep, o * vec3f(2.6, .35, 2.6), 0.); N = normalize(N + (vec3f(r2.b, .5, r2.a) - .5) * 1.1); c *= .5 + r2.b; }
  if (tipo == 4) { metal = 1.; rug = .34 + ru.b * .3; env = 0.; }
  let so = solPared(p, N0, .0004, grano(s)) * solDragon1(p + N0 * .04 + S * .05); let nl = dot(N, S); let dif = sat((nl + env) / (1. + env)) * so;
  var L = c * (1. - metal) * (deDonde(N) * oc + ESOL * dif); let F0 = mix(vec3f(.03), c, metal); L += brillo(N, V, S, rug, F0) * ESOL * PI * so;
  if (metal > 0.) { let R = reflect(-V, N); L += mix(deDonde(R), cielo(normalize(vec3f(R.x, abs(R.y) + .05, R.z)), 4.), sat(R.y + .5)) * entorno(F0, rug, sat(dot(N, V))); }
  if (tipo == 1) { L += c * pow(1. - sat(dot(N0, V)), 3.) * (deDonde(N0) + ESOL * so * .3) * .9; }      // la pelusa que coge luz en el borde
  return L;
}
`;

const FORMAS = LUZ + /* wgsl */`
struct Fo { a: mat3x4f, b: mat3x4f, c: vec4f };      // matriz por filas, la de antes, color y tipo (+8 si es la criatura)
@group(1) @binding(0) var<storage, read> F: array<Fo>;
struct V { @builtin(position) s: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) o: vec3f, @location(3) q: vec3f, @location(4) @interpolate(flat) c: vec4f };
fn aplica(m: mat3x4f, p: vec4f) -> vec3f { return vec3f(dot(m[0], p), dot(m[1], p), dot(m[2], p)); }
@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @builtin(instance_index) i: u32) -> V {
  let f = F[i]; var v: V; v.p = aplica(f.a, vec4f(p, 1.)); v.q = aplica(f.b, vec4f(p, 1.)); let e = vec3f(dot(vec3f(f.a[0].x, f.a[1].x, f.a[2].x), vec3f(f.a[0].x, f.a[1].x, f.a[2].x)), dot(vec3f(f.a[0].y, f.a[1].y, f.a[2].y), vec3f(f.a[0].y, f.a[1].y, f.a[2].y)), dot(vec3f(f.a[0].z, f.a[1].z, f.a[2].z), vec3f(f.a[0].z, f.a[1].z, f.a[2].z)));
  v.n = normalize(aplica(f.a, vec4f(n / max(e, vec3f(1e-6)), 0.))); v.o = p * sqrt(e) + select(vec3f(0.), vec3f(f.a[0].w, f.a[1].w, f.a[2].w), f.c.w < 8.); v.c = f.c; v.s = M.vp * vec4f(v.p, 1.); return v;
}
@vertex fn vsSol(@location(0) p: vec3f, @builtin(instance_index) i: u32) -> @builtin(position) vec4f { return M.solVP * vec4f(aplica(F[i].a, vec4f(p, 1.)), 1.); }
@vertex fn vsCria(@location(0) p: vec3f, @builtin(instance_index) i: u32) -> @builtin(position) vec4f { return M.draVP * vec4f(aplica(F[i].a, vec4f(p, 1.)), 1.); }
@fragment fn fs(v: V, @builtin(front_facing) cara: bool) -> Sale {
  let cria = v.c.w >= 8.; var N = normalize(v.n); if (dot(N, M.cam.xyz - v.p) < 0.) { N = -N; } let L = pinta(v.p, N, v.c.rgb, v.o, i32(v.c.w) % 8, v.s.xy);
  let z = dot(v.p - M.cam.xyz, M.f.xyz); return Sale(vec4f(conBruma(L, v.s.xy * M.tam.zw, z), 1.), vec4f(vel(v.p, v.q), select(0., 1., cria), 1.));
}`;

const ANCHO = 28;
function escribe(D, l, i) {
  const a = l.m, b = l.antes || a; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { D[i + r * 4 + c] = a[c * 4 + r]; D[i + 12 + r * 4 + c] = b[c * 4 + r]; }
  D.set(l.color, i + 24); D[i + 27] = (TIPOS[l.tipo] ?? 1) + (l.cria ? 8 : 0);
}
const NOMBRES = ['caja', 'bola', 'guija', 'cilindro', 'cono', 'brizna'];
export async function creaFormas(k, { fijas = [], tope = 0, sombra = true } = {}) {
  const { G, forma, grupo, bufer, capa, pinta, L0 } = k, U = GPUBufferUsage, { v, de } = mallas(), bV = bufer(v, U.VERTEX), Lf = forma('r', 3), capas = capa(L0, Lf), buffers = [{ arrayStride: 24, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }] }];
  const [pP, pS, pC] = await Promise.all([pinta(FORMAS, capas, { n: 'formas', pro: 'si', buffers }), pinta(FORMAS, capas, { n: 'formas sombra', vs: 'vsSol', sin: 1, pro: 'si', buffers }), pinta(FORMAS, capas, { n: 'formas criatura', vs: 'vsCria', sin: 1, pro: 'si', buffers })]);
  // las fijas van por trozos de 24 m: solo se pintan los que quedan delante y a tiro
  const trocea = (lista, D) => { const T = new Map(); for (const l of lista) { const c = `${l.que} ${l.lejos || 1e4} ${Math.floor(l.m[12] / 24)} ${Math.floor(l.m[14] / 24)}`; if (!T.has(c)) T.set(c, []); T.get(c).push(l); } let n = 0; return [...T].map(([c, ls]) => { const a = n, [que, lejos] = c.split(' '); for (const l of ls) escribe(D, l, n++ * ANCHO); const e = [12, 13, 14].map((i) => { const v = ls.map((l) => l.m[i]); return [Math.min(...v), Math.max(...v)]; }); return [...de[que], a, n - a, e.map(([x, y]) => (x + y) / 2), Math.hypot(...e.map(([x, y]) => y - x)) / 2 + 6, Number(lejos)]; }); };
  const ordena = (lista, D) => { const t = []; let n = 0; for (const q of NOMBRES) { const a = n; for (const l of lista) if (l.que === q) escribe(D, l, n++ * ANCHO); if (n > a) t.push([...de[q], a, n - a]); } return t; };
  const juego = (n) => { const D = new Float32Array(Math.max(1, n) * ANCHO), b = bufer(D, U.STORAGE); return { D, b, g: grupo(Lf, [b]), t: [] }; }, A = juego(fijas.length), B = juego(tope);
  A.t = trocea(fijas, A.D); G.queue.writeBuffer(A.b, 0, A.D);
  const dibuja = (q, p, x, cam) => { if (!x.t.length) return 0; q.setPipeline(p); q.setBindGroup(1, x.g); q.setVertexBuffer(0, bV); let n = 0; for (const [a, c, i, m, e, r, lejos] of x.t) { if (cam && e) { const d = e.map((y, j) => y - cam.pos[j]); if (d[0] * cam.f[0] + d[1] * cam.f[1] + d[2] * cam.f[2] < -r || Math.hypot(...d) - r > lejos) continue; } q.draw(c, m, a, i); n += (c / 3) * m; } return n; };
  if (sombra && fijas.length) { const e = G.createCommandEncoder(); for (const s of k.sombras) { const q = e.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: s.vista, depthLoadOp: 'load', depthStoreOp: 'store' } }); q.setBindGroup(0, s.g0); dibuja(q, pS, A); q.end(); } G.queue.submit([e.finish()]); }
  return {
    pon(lista) { if (lista.length > tope) throw new Error(`Caben ${tope} formas y llegan ${lista.length}`); B.t = ordena(lista, B.D); if (lista.length) G.queue.writeBuffer(B.b, 0, B.D, 0, lista.length * ANCHO); },
    sombra: (q) => dibuja(q, pC, B), opaco(q, f) { f.cuenta(dibuja(q, pP, A, f.cam) + dibuja(q, pP, B)); },
  };
}
