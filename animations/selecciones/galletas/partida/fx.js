// Los efectos de la partida jugable, en directo: los mismos dibujos que partida-fx.js, pero en un anillo de huecos que se van reescribiendo, porque aquí nadie sabe qué va a pasar.
//   const X = creaFx(E)   X.pon({ d, p, v, r, c, k, en }): nace ya, o dentro de `en` segundos · X.rayo(a, b, d, ancho) · X.grito(p, yaw) · X.paso(t, cam) una vez por fotograma
import { CORTE, LIN } from '../partida-laminas.js';
import { PINTURA } from '../partida-fx.js';

const { FX_V, FX, FXO, RAYO_V, S_RAYO, GRITO_V, S_GRITO, OPACA } = PINTURA, R = Math.random, TAU = Math.PI * 2;
export const FUEGO = [1, .50, .10], ORO = [1, .74, .22], ROSA = [1, .28, .62], AZUL = [.45, .80, 1], TIERRA = [.62, .54, .40], VERDE = [.45, 1, .45], MIGA = [.88, .66, .36];
export function creaFx(E) {
  const gl = E.gl, uX = [1, 0, 0], uY = [0, 1, 0], root = E.group(); let t = 0;
  const mat = (o) => E.mat({ unlit: true, side: 'double', cast: false, ...o, glsl: CORTE.glsl, surf: CORTE.abre(o.surf), uniforms: { uLin: LIN, ...o.uniforms } });
  // cada efecto es un cuadrado: cuatro vértices con todo lo que necesita el dibujo
  function anillo(n, m, order) {
    const A = { position: new Float32Array(n * 12), normal: new Float32Array(n * 12), uv: new Float32Array(n * 8), uv2: new Float32Array(n * 8).fill(-9), color: new Uint8Array(n * 16) }, L = { position: 12, normal: 12, uv: 8, uv2: 8, color: 16 }, ix = new Uint32Array(n * 6); for (let i = 0; i < n; i++) ix.set([0, 1, 2, 0, 2, 3].map((v) => v + i * 4), i * 6);
    const geo = E.geo({ ...A, index: ix }), o = E.obj({ geo, mat: m, cull: false, bounds: [0, 0, 0, 1e4], order }); root.add(o); let i = 0, a = 0, llenos = 0;
    return {
      o, pon(q, t0) { const z = q.az ?? R() * .98; for (let e = 0; e < 4; e++) { const j = i * 4 + e; A.position.set(q.p, j * 3); A.normal.set(q.v || [0, 0, 0], j * 3); A.uv[j * 2] = e + z; A.uv[j * 2 + 1] = q.r ?? .2; A.uv2[j * 2] = t0; A.uv2[j * 2 + 1] = q.d; for (let h = 0; h < 3; h++) A.color[j * 4 + h] = q.c[h] * 255; A.color[j * 4 + 3] = q.k; } i = (i + 1) % n; llenos++; },
      sube() { if (!llenos) return; gl.bindVertexArray(null); const T = llenos >= n ? [[0, n]] : a < i ? [[a, i]] : [[a, n], [0, i]]; for (const k in A) { gl.bindBuffer(gl.ARRAY_BUFFER, geo.buf[k].b); for (const [d, h] of T) if (h > d) gl.bufferSubData(gl.ARRAY_BUFFER, d * L[k] * A[k].BYTES_PER_ELEMENT, A[k], d * L[k], (h - d) * L[k]); } a = i; llenos = 0; },
    };
  }
  const uF = () => ({ uU: 0, uX, uY, uFac: 1 }), luces = anillo(1600, mat({ name: 'jugable-fx', blend: 'add', uniforms: uF(), vert: FX_V, surf: FX }), 9), cosas = anillo(700, mat({ name: 'jugable-fx2', blend: 'alpha', uniforms: uF(), vert: FX_V, surf: FXO }), 8);
  const rp = [], ri = []; for (const s of [0, 1]) for (let i = 0; i <= 1; i++) rp.push(-1, i, s, 1, i, s); for (const s of [0, 4]) ri.push(s, s + 1, s + 3, s, s + 3, s + 2);
  const uR = () => ({ uA0: [0, 0, 0], uA1: [0, 0, 0], uB: [0, 0, 1], uW: .3, uOjo: [0, 10, 10], uU: 0, uFac: 1 }), gR = E.geo({ position: new Float32Array(rp), normal: new Float32Array(rp.length), uv: new Float32Array(16), index: new Uint16Array(ri) }), mR = mat({ name: 'jugable-rayo', blend: 'add', uniforms: uR(), vert: RAYO_V, surf: S_RAYO });
  const rayos = [0, 1, 2].map(() => { const o = E.obj({ geo: gR, mat: mR, cull: false, bounds: [0, 0, 0, 1e4], order: 10 }); o.u = uR(); o.visible = false; root.add(o); return { o, fin: -1 }; });
  const gp = [], gi = [], N = 28; for (let j = 0; j < 4; j++) for (let i = 0; i <= N; i++) { const o = gp.length / 3; gp.push(i / N * 2 - 1, 0, j, i / N * 2 - 1, 1, j); if (i < N) gi.push(o, o + 1, o + 3, o, o + 3, o + 2); }
  const uG = () => ({ uO: [0, 0, 0], uYaw: Math.PI, uV: 9, uFac: 1 }), gG = E.geo({ position: new Float32Array(gp), normal: new Float32Array(gp.length), uv: new Float32Array(gp.length / 3 * 2), index: new Uint16Array(gi) }), mG = mat({ name: 'jugable-grito', blend: 'add', uniforms: uG(), vert: GRITO_V, surf: S_GRITO });
  const gritos = [0, 1].map(() => { const o = E.obj({ geo: gG, mat: mG, cull: false, bounds: [0, 0, 0, 1e4], order: 11 }); o.u = uG(); o.visible = false; root.add(o); return { o, t0: -9 }; });

  const pon = (q) => (OPACA.has(q.k) ? cosas : luces).pon(q, t + (q.en || 0));
  const X = { root, uX, uY, pon,
    chispas(p, c, n = 10, f = 5, r = .17, en = 0) { for (let i = 0; i < n; i++) { const a = R() * TAU, w = f * (.45 + .75 * R()); pon({ en, d: .28 + .30 * R(), p, v: [Math.sin(a) * w, f * (.25 + .9 * R()), Math.cos(a) * w], r: r * (.7 + .6 * R()), c, k: 0 }); } },
    impacto(p, c, r = .9, en = 0) { pon({ en, d: .20, p, r, c, k: 1 }); X.chispas(p, c, 5, 4.5 * Math.sqrt(r), .13 * Math.sqrt(r) + .03, en); },
    anillo(p, c, r, d = .5, en = 0) { pon({ en, d, p: [p[0], .07 + R() * .03, p[2]], r, c, k: 3 }); },
    polvo(p, n, r, c = [.80, .70, .52], en = 0) { for (let i = 0; i < n; i++) { const a = (i + R()) / n * TAU; pon({ en: en + R() * .05, d: .5 + .4 * R(), p: [p[0] + Math.sin(a) * r * .35, .25 + .2 * R(), p[2] + Math.cos(a) * r * .35], v: [Math.sin(a) * r, .3 + .5 * R(), Math.cos(a) * r], r: .35 + .13 * r * (.6 + R()), c, k: 8 }); } },
    migas(p, n, f, r = .16, en = 0) { for (let i = 0; i < n; i++) { const a = R() * TAU, w = f * (.2 + .9 * R()); pon({ en, d: .8 + .9 * R(), p: [p[0], p[1] + (R() - .3) * .5, p[2]], v: [Math.sin(a) * w, f * (.5 + 1.1 * R()), Math.cos(a) * w], r: r * (.5 + 1.1 * R()), c: [.88, .63 + .1 * R(), .33], k: 9 }); } },
    columna(p, c, r = 1, d = .7, en = 0) { pon({ en, d, p: [p[0], 0, p[2]], r, c, k: 11 }); },
    brasas(p, c, n, r, d = 1, en = 0) { for (let i = 0; i < n; i++) pon({ en: en + R() * d, d: .6 + .4 * R(), p: [p[0] + (R() - .5) * r, .2, p[2] + (R() - .5) * r * .8], v: [(R() - .5) * .6, 1.8 + R() * 1.6, 0], r: .12, c, k: 2 }); },
    fuego(p, r, d, en = 0) { pon({ en, d, p: [p[0], .05, p[2]], r, c: FUEGO, k: 7 }); },
    tajo(p, c, r, en = 0) { pon({ en, d: .22, p, r, c, k: 6 }); },
    vuela(a, b, d, c, r = .34, arco = false, en = 0) { pon({ en, d, p: a, v: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], r, c, k: arco ? 5 : 4 }); },
    confeti(n, ancho = 18) { for (let i = 0; i < n; i++) pon({ en: R() * .7, d: 2.6 + R(), p: [(R() - .5) * ancho, 5 + R() * 5, (R() - .5) * 12 - 1], v: [(R() - .5) * 3, 1 + R() * 2, (R() - .5) * 3], r: .16, c: [[1, .75, .15], [.85, .12, .12], [.30, .62, 1], [1, 1, .92]][i % 4], k: 10 }); },
    rayo(a, b, d, ancho = .46) { const q = rayos.find((x) => x.fin < t) || rayos[0]; q.fin = t + d; q.t0 = t; q.ancho = ancho; for (let j = 0; j < 3; j++) { q.o.u.uA0[j] = a[j] - uX[j] * .15; q.o.u.uA1[j] = a[j] + uX[j] * .15; } q.b = b; q.de = a; },
    grito(p, yaw) { const q = gritos.find((x) => t - x.t0 > 1.2) || gritos[0]; q.t0 = t; q.o.u.uO[0] = p[0]; q.o.u.uO[1] = 1.3; q.o.u.uO[2] = p[2]; q.o.u.uYaw = yaw; },
    paso(ahora, cam) {
      t = ahora; const x = cam.pos[0] - cam.target[0], y = cam.pos[1] - cam.target[1], z = cam.pos[2] - cam.target[2], l = Math.hypot(x, y, z), h = Math.hypot(x, z) || 1e-4; uX[0] = z / h; uX[2] = -x / h; uY[0] = -x * y / (l * h); uY[1] = h / l; uY[2] = -z * y / (l * h); luces.o.mat.u.uU = cosas.o.mat.u.uU = t; luces.sube(); cosas.sube();
      for (const q of rayos) { q.o.visible = t < q.fin; if (!q.o.visible) continue; const v = t - q.t0, k = Math.min(1, v * 14) * Math.min(1, (q.fin - t) * 12), u = q.o.u, e = Math.min(1, v * 9); u.uU = t; u.uOjo = cam.pos; u.uW = q.ancho * k; for (let j = 0; j < 3; j++) u.uB[j] = q.de[j] + (q.b[j] - q.de[j]) * e; }
      for (const q of gritos) { const v = t - q.t0; q.o.visible = v < 1.2; q.o.u.uV = v * .9; }
    },
  };
  return X;
}
