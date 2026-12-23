// El duelo del adarve: llegada, esgrima por parejas, choque sostenido (el mismo en el reparto y en la victoria), rotura de
// la hoja, golpe decisivo y caída de los perdedores. Cada pareja tiene UNA línea de tiempo continua hecha de claves y las
// cámaras la van recorriendo; las manos y las hojas se colocan por cálculo, así que los aceros se cruzan justo en la chispa.
import { POSE, mixPose } from '../ring/boxer.js';
import { corre } from './actor.js';
import { makeMerienda } from './merienda.js';
import { makeKit } from './batalla.js';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, eo = (x, p = 3) => 1 - Math.pow(1 - cl(x), p), ei = (x, p = 3) => Math.pow(cl(x), p), lerp = (a, b, k) => a + (b - a) * k, seg = (x, a, d) => cl((x - a) / d);
const rnd = (i) => { const s = Math.sin(i * 91.17 + 7.3) * 43758.5453; return s - Math.floor(s); };
// compás de la canción → compás de la escena (el inverso de RITMO en este tramo) y vuelta
const I = (r) => (r < 21.3 ? 10 + (r - 16) * 3.3 / 5.3 : 13.3 + (r - 21.3)), RR = (b) => (b < 13.3 ? 16 + (b - 10) * 5.3 / 3.3 : 21.3 + (b - 13.3));
export const DUELO = { desde: 10.02 };
// lo último que se vio en el reparto: la victoria arranca en ese mismo instante
export const memoria = { ts: 30 };

// Golpes. Todo en el sistema de cada cual: [hacia el rival, arriba, a su derecha]. sep = distancia entre caderas, c = en qué
// parte del hueco se cruzan las hojas (desde el atacante), h = altura del cruce. w = la carga previa del atacante.
const IZQ = [[-.02, .98, -.46], [-.35, -.35, -.86]], ALTO = [[.42, 1.3, .3], [.4, .85, .1]];
const GOLPES = {
  tajo: { sep: 1.95, c: .5, h: 1.5, a: 'duelo1', d: 'duelo2', da: [.78, .42, -.42], dd: [.42, .86, .22], wa: 'carga', wh: [-.12, 1.82, .42], wd: [-.62, .7, .32] },
  reves: { sep: 1.9, c: .5, h: 1.42, a: 'fondo', d: 'duelo2', da: [.82, .26, .46], dd: [.42, .85, -.3], wa: 'cargaI', wh: [.12, 1.36, -.5], wd: [-.55, .45, -.7] },
  estocada: { sep: 2.15, c: .56, h: 1.26, a: 'fondo', d: 'carga', da: [.98, .06, -.12], dd: [.42, -.78, -.34], wa: 'carga', wh: [-.26, 1.12, .34], wd: [.97, .12, -.1] },
  giro: { sep: 1.9, c: .5, h: 1.36, a: 'duelo5', d: 'duelo2', da: [.84, .2, .42], dd: [.4, .84, -.3], wa: 'cargaI', wh: [.2, 1.3, .42], wd: [.1, .1, 1], vuelta: 1 },
  barrido: { sep: 2.0, c: .5, h: .62, a: 'duelo5', d: 'duelo2', da: [.86, -.12, -.42], dd: [.34, -.88, .16], wa: 'crouch', wh: [-.05, .72, .5], wd: [-.35, -.1, .9] },
  mandoble: { sep: 1.62, c: .5, h: 1.86, a: 'duelo3', d: 'duelo4', ya: .42, wy: 1.45, da: [.84, -.3, -.12], dd: [.3, .24, -.9], wa: 'leap', wh: [-.05, 1.95, .16], wd: [-.6, .78, .1], wsep: 2.6 },
  esquiva: { sep: 1.75, c: .55, h: 1.72, a: 'fondo', d: 'crouch', da: [.9, .1, -.36], dd: null, wa: 'carga', wh: [-.1, 1.62, .5], wd: [-.4, .2, .9], sin: 1 },
  salto: { sep: 1.8, c: .5, h: .34, a: 'duelo5', d: 'duelo6', yd: .95, da: [.9, -.16, -.4], dd: null, wa: 'crouch', wh: [-.05, .7, .5], wd: [-.35, -.1, .9], sin: 1 },
  traba: { sep: 1.62, c: .5, h: 1.52, a: 'traba', d: 'traba', da: [.52, .78, -.34], dd: [.52, .78, -.34], wa: 'carga', wh: [-.1, 1.7, .4], wd: [-.5, .8, .3], dos: 1 },
  // los cruces del fotograma sostenido
  choque0: { sep: 2.0, c: .5, h: 1.62, a: 'duelo1', d: 'duelo2', da: [.70, .64, -.3], dd: [.58, .76, -.26], wa: 'carga', wh: [-.12, 1.8, .4], wd: [-.6, .74, .3], dos: 1, wsep: 3.3 },
  choque1: { sep: 1.66, c: .5, h: 1.84, a: 'duelo3', d: 'duelo4', ya: .5, wy: 1.5, da: [.86, -.26, -.2], dd: [.34, .34, -.86], wa: 'leap', wh: [-.05, 1.95, .16], wd: [-.6, .78, .1], dos: 1, wsep: 3.4 },
  choque2: { sep: 2.05, c: .5, h: 1.12, a: 'duelo5', d: 'duelo6', yd: .42, da: [.86, .22, -.34], dd: [.8, -.36, -.3], wa: 'cargaI', wh: [.1, 1.1, -.45], wd: [-.5, .1, -.8], dos: 1, wsep: 3.3 },
  choque3: { sep: 1.7, c: .5, h: 1.5, a: 'traba', d: 'traba', da: [.56, .74, -.34], dd: [.56, .74, -.34], wa: 'carga', wh: [-.1, 1.7, .4], wd: [-.5, .8, .3], dos: 1, wsep: 3.2 },
};
// quién hace qué y en qué compás de la canción: [compás, golpe, quién ataca, giro acumulado de la pareja]
const GUION = [
  [[17.9, 'tajo', 0, 0], [18.3, 'reves', 1, .5], [18.64, 'estocada', 0, .2], [18.98, 'esquiva', 1, .8], [19.34, 'giro', 0, 2.0], [19.9, 'mandoble', 1, 3.14], [20.22, 'barrido', 0, 4.4], [20.56, 'traba', 1, 6.283]],
  [[17.94, 'mandoble', 1, 0], [18.36, 'tajo', 0, -.3], [18.72, 'barrido', 1, .15], [19.08, 'salto', 0, .3], [19.42, 'giro', 1, .1], [19.78, 'estocada', 0, -.35], [20.14, 'reves', 1, -.1], [20.6, 'traba', 0, 0]],
  [[17.98, 'estocada', 0, 0], [18.36, 'reves', 1, .35], [18.72, 'giro', 0, .6], [19.08, 'tajo', 1, .1], [19.5, 'barrido', 0, -.3], [19.96, 'mandoble', 1, -.1], [20.3, 'giro', 0, .25], [20.64, 'traba', 1, 0]],
];

export function makeDuelo({ T, scene, W, capeG, cam, F, B, q, set, portrait, fit, ST, BAR, n, win, wi, FLASH, HUSH, HIT, RAID, post, apunta, CU, calm, toma }) {
  const S = { imp: 0, ip: null, is: 0, sh: 0, lines: 0, dark: 0, white: 0, foco: 0, look: '' }, KT = makeKit({ T, cam, set, portrait, ST, S }), { v3, look, face, golpe } = KT, UP = v3(0, 1, 0), HB = HUSH / BAR, vert = portrait();
  KT.toma = toma;
  const N37 = POSE.sit.length, tmpB = new Float32Array(N37), w1 = v3(), w2 = v3(), w3 = v3(), w4 = v3(), CC = v3(), qa = new T.Quaternion();

  // ---- parejas: siempre de equipos distintos, los capitanes primero; quien sobra se suma a un duelo o vigila en las almenas ----
  const quedan = []; B.forEach((b) => { (quedan[b.ti] = quedan[b.ti] || []).push(b); }); const G = [];
  for (;;) { const L = quedan.filter((e) => e && e.length).sort((a, b) => b.length - a.length || a[0].k - b[0].k || a[0].ti - b[0].ti); if (L.length < 2) break; const a = L[0].shift(), b = L[1].shift(); G.push({ P: a.ti < b.ti ? [a, b] : [b, a] }); }
  const sobra = quedan.flat().filter(Boolean), VIG = []; sobra.forEach((b, i) => { if (i < Math.min(G.length, 3)) G[i].P.push(b); else VIG.push(b); });
  const SL = vert ? [[0, .9], [-1.25, -.75], [1.3, -1.6], [-1.05, -2.6], [1.15, -3.55], [-3, -2.2], [3, -2.4]] : [[0, .8], [-2.75, -.7], [2.75, -1.4], [-5.1, -2.1], [5.1, -2.8], [-1.55, -3.1], [1.6, -3.7]];
  const DU = [[0, .9], [-4.7, -1.1], [4.7, -.5], [-9.4, .6], [9.4, -1.2], [-14, -.6], [14, .4]];
  G.forEach((g, i) => { const m = Math.floor(i / 7); g.i = i; g.fin = SL[i % 7].slice(); g.fin[1] -= m * .9; g.fin[0] += m * .8; g.cen = DU[i % 7].slice(); g.cen[0] += Math.sign(g.cen[0] || 1) * m * 14; g.vt = [0, 1, 2, 3, 0, 1, 2][i % 7]; g.P.forEach((b, j) => { b.g = g; b.j = j; }); });
  VIG.forEach((b, i) => { const s = b.ti % 2 ? 1 : -1, X = vert ? [1.3, -1.3, 2.6, -2.6, 0, 3.9, -3.9] : [1.3, -1.3, 3.9, -3.9, 6.5, -6.5, 0]; b.vg = v3(X[i % 7] * (vert ? 1 : s), Math.abs(X[i % 7] % 2.6) > .5 ? 1.0 : .32, -4.4 - Math.floor(i / 7) * .1); });

  // ---- claves ----
  const clave = (t, o) => ({ t, d: 1, y: 0, giro: 0, lat: 0, pose: 'ready2', R: ALTO, L: IZQ, e: sm, ...o });
  // coloca a los dos en el instante del cruce: la mano queda a .6 del punto de contacto, en la línea de la hoja
  const mano = (sep, c, h, d, y, r = .6, lat = 0) => { const l = Math.hypot(...d); return [c * sep - d[0] / l * r, h - y - d[1] / l * r, lat - d[2] / l * r]; };
  function golpeClaves(o, tc, ata, j, vuelta) {      // claves de un combatiente para un golpe: carga y contacto
    const at = j === ata, dir = at ? o.da : o.dd, y = (at ? o.ya : o.yd) || 0, c = at ? o.c : 1 - o.c, yaw = vuelta * 6.283;
    const R = dir ? [mano(o.sep, c, o.h, dir, y), dir] : [[.1, 1.25 - (o.yd ? 0 : .45), .42], [-.1, .75, .65]], L = o.dos && dir ? [mano(o.sep, c, o.h - .26, [dir[0], dir[1] * .8, -dir[2]], y), [dir[0], dir[1] * .8, -dir[2]]] : IZQ;
    return { con: { d: o.sep / 2, y, giro: yaw, pose: at ? o.a : o.d, R, L }, car: at ? { d: (o.wsep || o.sep + .35) / 2, y: o.wy || 0, giro: yaw + (o.vuelta ? 4.2 : 0), pose: o.wa, R: [o.wh, o.wd], L: IZQ } : { d: (o.wsep || o.sep + .3) / 2, giro: yaw, y: (o.yd || 0) * .5, pose: o.yd ? 'crouch' : 'ready2', R: ALTO, L: IZQ } };
  }
  G.forEach((g) => {
    const gu = GUION[g.i % 3], ds = (g.i > 2 ? .09 : 0) + Math.floor(g.i / 3) * .03, fi = { ...GOLPES['choque' + g.vt] }; g.cho = fi; g.at = g.i % 2; g.hits = []; g.K = [[], [], []]; g.C = [];
    const cx = g.cen[0], cz = g.cen[1], vt = [0, 0, 0]; let px = 0;
    g.C.push({ t: 9, x: cx, z: cz, th: 0 });
    // llegada: colgados del cable, aterrizan derrapando y echan a correr
    [0, 1].forEach((j) => { const b = g.P[j], alm = g.i % 3 === 1 && j === GUION[1][0][2], z0 = 4.4 + cz, e = g.i * .02 + j * .10; b.alm = alm; const K = g.K[j]; const lt = alm ? (j ? -1 : 1) * -z0 : 0;      // lat = a su derecha
      K.push(clave(9.9, { d: 15.5, y: 6.4, lat: lt * .5, pose: 'fly', R: [[-.4, 1.1, .5], [-.8, -.2, .5]] }), clave(10.19 + e, { d: 11.2, y: alm ? 3.4 : 2.7, lat: lt, pose: 'spin', giro: 0, R: [[.1, 1.4, .6], [-.1, .2, 1]] }), clave(10.33 + e, { d: 9.4, y: alm ? 1 : 0, lat: lt, pose: 'land', R: [[-.35, 1.05, .5], [-.8, .4, .5]], e: (x) => ei(x, 1.4) }), clave(10.44 + e, { d: 8.5, y: alm ? 1 : 0, lat: lt, pose: 'frena', R: [[-.35, 1.05, .5], [-.8, .4, .5]], e: (x) => eo(x, 1.6), corre: 1, alm })); });
    gu.forEach(([r, tipo, ata, th], i) => { const o = GOLPES[tipo], tc = I(r + ds), dur = I(17.14) - I(17), hold = tipo === 'traba' ? I(21.02) - I(20.56 + ds) - .01 : (I(17.13) - I(17)); if (o.vuelta) vt[ata] -= 1; px += (ata ? -1 : 1) * .28; const ce = { t: tc, x: cx + px, z: cz, th };
      g.C.push(ce, { ...ce, t: tc + hold, x: cx + px + (tipo === 'traba' ? .15 : 0) });
      [0, 1].forEach((j) => { const k = golpeClaves(o, tc, ata, j, vt[j]); g.K[j].push(clave(tc - (o.wy ? dur * 1.35 : dur), { ...k.car, ...(i ? {} : { d: k.car.d + .5, lat: g.P[j].alm ? g.K[j][3].lat * .35 : 0 }), e: sm }), clave(tc, { ...k.con, e: (x) => ei(x, o.wy ? 1.5 : 2.3) }), clave(tc + hold, { ...k.con, d: k.con.d - (tipo === 'traba' ? .02 : .03) })); });
      g.hits.push({ t: tc, fin: tc + hold, o, ata, ce, r: r + ds, tipo }); });
    // se separan de un empujón, derrapan, y cargan a la vez hacia el choque
    const t1 = I(21.02), th1 = g.C[g.C.length - 1].th, f = [0, 1].map((j) => golpeClaves(fi, 14, g.at, j, vt[j])), W3 = Math.min(vert ? 2.5 : 2.9, 3.4); g.th1 = th1;
    g.C.push({ t: I(21.3), x: lerp(cx, g.fin[0], .6), z: lerp(cz, g.fin[1], .6), th: th1 }, { t: I(21.42), x: g.fin[0], z: g.fin[1], th: th1 }, { t: 14, x: g.fin[0], z: g.fin[1], th: th1 });
    [0, 1].forEach((j) => { g.K[j].push(clave(I(21.3), { d: W3, giro: vt[j] * 6.283, pose: 'frena', R: [[-.3, 1.1, .5], [-.8, .45, .45]], e: (x) => eo(x, 2.2) }), clave(I(21.4), { d: W3 + .12, giro: vt[j] * 6.283, pose: 'crouch', R: [[-.35, .85, .45], [-.8, .1, .55]], corre: 1 }), clave(13.6, { ...f[j].car, e: (x) => ei(x, 1.25) }), clave(14, { ...f[j].con, e: (x) => { const h = (HB - 13.6) / .4; return x < h ? .8 * ei(x / h, 1.5) : x < .93 ? .8 + .1 * (x - h) / (.93 - h) : .9 + .1 * ei((x - .93) / .07, 2); } })); });
    g.hits.push({ t: 14, fin: 1e9, o: fi, ata: g.at, ce: g.C[g.C.length - 1], r: 22, tipo: 'choque' });
    // el tercero entra y sale por el fondo, y su hoja se suma al cruce
    if (g.P[2]) { const K = g.K[2], ale = g.P[0].ti === g.P[2].ti ? 0 : g.P[1].ti === g.P[2].ti ? 1 : -1; K.push(clave(9.9, { d: 6, y: 7, pose: 'fly' }), clave(10.4, { d: 2.7, y: 0, pose: 'land', e: (x) => x }), clave(10.7, { d: 2.5, pose: 'ready2' }));
      g.hits.forEach((h, i) => { if (h.tipo === 'choque') { K.push(clave(I(21.4), { d: 2.6, pose: 'crouch' }), clave(13.6, { d: 2.1, y: .5, pose: 'leap', R: [[-.05, 1.9, .2], [-.6, .75, .2]] }), clave(14, { d: 1.12, pose: 'duelo1', R: [[.55, h.o.h - .1, .1], [.95, .25, 0]], e: K0fin })); return; } if (h.o.sin || (ale < 0 ? i % 3 !== 1 : h.ata !== ale) || h.tipo === 'traba' || h.o.wy) return; const dur = .1; K.push(clave(h.t - dur, { d: 1.7, pose: 'carga', R: [[-.1, 1.7, .4], [-.6, .7, .3]] }), clave(h.t, { d: 1.2, pose: 'duelo1', R: [[.6, h.o.h - .15, .1], [.95, .25, 0]], e: (x) => ei(x, 2.2) }), clave(h.fin, { d: 1.2, pose: 'duelo1', R: [[.6, h.o.h - .15, .1], [.95, .25, 0]] }), clave(h.fin + .1, { d: 2.3, pose: 'ready2' })); h.tres = 1; }); g.hits[g.hits.length - 1].tres = 1; }
    g.K.forEach((K) => { K.sort((a, b) => a.t - b.t); K.forEach((k) => { k.buf = POSE[k.pose]; }); });
  });
  function K0fin(x) { return ei(x, 1.6); }

  // ---- evaluación ----
  const E_ = { x: 0, z: 0, th: 0 }, tramo = (K, t) => { let i = 0; while (i < K.length - 2 && t >= K[i + 1].t) i++; return i; };
  const centro = (g, t, o = {}) => { const K = g.C, i = tramo(K, t), a = K[i], b = K[i + 1], k = sm(seg(t, a.t, b.t - a.t)); o.x = lerp(a.x, b.x, k); o.z = lerp(a.z, b.z, k); o.th = lerp(a.th, b.th, k); return o; };
  const ejes = (j, th, f, r) => { const c = Math.cos(th), s = Math.sin(th); j === 0 ? f.set(c, 0, s) : j === 1 ? f.set(-c, 0, -s) : f.set(-s, 0, c); r.crossVectors(f, UP); };
  const cruce = (h, o, dx = 0) => { const c = h.ce, a = h.ata ? -1 : 1, d = a * (h.o.c - .5) * h.o.sep + dx; return o.set(c.x + Math.cos(c.th) * d, h.o.h, c.z + Math.sin(c.th) * d); };
  const l3 = (a, b, k, o) => { for (let i = 0; i < 3; i++) o[i] = a[i] + (b[i] - a[i]) * k; return o; };
  const st = { R: [[0, 0, 0], [0, 0, 0]], L: [[0, 0, 0], [0, 0, 0]] }, fv = v3(), rv = v3(), fb = v3(), rb = v3();
  // brazos por cálculo: la mano (donde nace la hoja) va a su sitio y el codo cae hacia fuera
  const L1 = .28, L2 = .26, MANO = .085, sh = [v3(), v3()], qi = new T.Quaternion();
  function brazos(b, H) {      // H = [izquierda, derecha] en el mundo (null = la de la postura)
    b.pose(b.buf); b.root.updateMatrixWorld(true); ['uaL', 'uaR'].forEach((k, i) => { b.inner.worldToLocal(b.bones[k].getWorldPosition(sh[i])); });
    [0, 1].forEach((i) => { if (!H[i]) return; const o = i ? 17 : 11, sd = i ? -1 : 1, w = b.inner.worldToLocal(w1.copy(H[i])); let fx = 0, fy = 0, fz = 1; for (let m = 0; m < 3; m++) { w2.set(w.x - fx * MANO, w.y - fy * MANO, w.z - fz * MANO).sub(sh[i]); const d = cl(w2.length(), .14, .535); w2.normalize(); const c = cl((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1); w3.set(sd * .7, -.7, -.15); w3.addScaledVector(w2, -w3.dot(w2)).normalize(); w4.copy(w2).multiplyScalar(c * L1).addScaledVector(w3, Math.sqrt(1 - c * c) * L1); const ex = w4.x, ey = w4.y, ez = w4.z; w4.copy(w2).multiplyScalar(d); fx = w4.x - ex; fy = w4.y - ey; fz = w4.z - ez; const l = Math.hypot(fx, fy, fz) || 1; b.buf.set([ex, ey, ez, fx, fy, fz], o); fx /= l; fy /= l; fz /= l; } });
    b.pose(b.buf); b.root.updateMatrixWorld(true);
  }
  const Hw = [v3(), v3()], dw = v3(), og = v3();
  // coloca a un combatiente en el instante t (compases de escena). ts = segundos del forcejeo sostenido; af = cuánto sigue mandando el cruce
  function lucha(b, t, ts = -1) {
    const g = b.g, j = b.j, K = g.K[j], c = centro(g, t, E_), i = tramo(K, t), a = K[i], z = K[i + 1], u = seg(t, a.t, z.t - a.t), k = z.e(u), h = g.hits.find((o) => t < o.fin && t > o.t - .09) || null;
    ejes(j, c.th, fv, rv); let d = lerp(a.d, z.d, k), y = lerp(a.y, z.y, k), lat = lerp(a.lat, z.lat, k), yaw = lerp(a.giro, z.giro, k), em = 0;
    if (z.y > a.y + .5 && !a.corre) y = lerp(a.y, z.y, Math.sin(u * Math.PI / 2)); if (ts >= 0) { em = forcejeo(g, ts); const s = j === 0 ? 1 : j === 1 ? -1 : 0; d -= s * em; if (y > .1) y += Math.sin(ts * .9 + g.i) * .03 * (1 - Math.exp(-ts)); }
    if (a.corre) { const w = sm(seg(u, 0, .12)) * (1 - sm(seg(u, .8, .2))), len = Math.abs(a.d - z.d), f = (a.d - d) / 2.3; if (a.alm && u < .75) y = 1 + Math.abs(Math.sin((c.x + (j ? 1 : -1) * d) / 2.6 * Math.PI + Math.PI / 2)) * .5; mixPose(a.buf, z.buf, sm(seg(u, .75, .25)), b.buf); if (len > .8) { corre(tmpB, f + b.id * .3, 1); mixPose(b.buf, tmpB, w, b.buf); } } else { mixPose(a.buf, z.buf, k, b.buf);      // cambio de guardia con desplazamiento: los pies dan pasos en vez de patinar
      const len = Math.hypot(a.d - z.d, a.lat - z.lat) + Math.abs(z.giro - a.giro) * .35, w = ts < 0 && y < .1 ? Math.sin(Math.PI * cl(u)) * cl((len - .12) / .5) * .8 : 0; if (w > 0) { corre(tmpB, k * Math.max(.5, Math.round(len / 1.1) * .5) * (z.d < a.d ? 1 : -1) + j * .25, .62); for (let i = 23; i < 35; i++) b.buf[i] = lerp(b.buf[i], tmpB[i], w); y += .05 * w; } }
    const sx = c.x - fv.x * d + rv.x * lat, sz = c.z - fv.z * d + rv.z * lat; b.root.visible = true; b.root.position.set(sx, y, cl(sz, -4.42, 4.2)); b.root.rotation.set(0, Math.atan2(fv.x, fv.z) + yaw, 0); b.pivot.rotation.set(0, 0, 0); b.inner.rotation.y = 0;
    fb.copy(fv).applyAxisAngle(UP, yaw); rb.crossVectors(fb, UP); [['L', 0], ['R', 1]].forEach(([n_, m]) => { l3(a[n_][0], z[n_][0], k, st[n_][0]); const p = st[n_][0]; Hw[m].copy(b.root.position).addScaledVector(fb, p[0]).addScaledVector(UP, p[1]).addScaledVector(rb, p[2]); });
    if (ts >= 0) { const r = Math.sin(ts * 2.4 + b.id * 1.3) * (1 - Math.exp(-ts)); b.buf[8] += r * .035; b.buf[5] += r * .02; if (b.buf[1] > .5) b.root.position.y -= 0; }
    brazos(b, Hw);
    // hojas: siguen su arco y, al llegar, apuntan exactamente al punto de cruce
    const wc = h && !h.o.sin && (j < 2 || h.tres) ? (t >= h.t ? 1 : ei(seg(t, h.t - .05, .05), 2)) : 0; if (wc) cruce(h, CC, em);
    [['L', 0], ['R', 1]].forEach(([n_, m]) => { const p = l3(a[n_][1], z[n_][1], k, st[n_][1]); dw.set(0, 0, 0).addScaledVector(fb, p[0]).addScaledVector(UP, p[1]).addScaledVector(rb, p[2]).normalize(); if (wc && (m || (h.o.dos && j < 2))) { b.blades[m].getWorldPosition(og); w1.copy(CC); if (!m) w1.y -= .26; if (j === 2) w1.y += .1; w1.sub(og).normalize(); dw.lerp(w1, wc).normalize(); } apunta(b, m, dw, rb); });
    b.hoja = 1; b.cape.wind.value = ts >= 0 ? .55 : cl(.4 + Math.abs(z.d - a.d) * .12 + (z.y > .3 ? .3 : 0), 0, 1); b.lookW = .38; b.nod = 0; b.lz = null; return d;
  }
  const forcejeo = (g, ts) => (1 - Math.exp(-ts * 2)) * (Math.sin(ts * .9 + g.i * 1.7) * .045 + (calm ? 0 : Math.sin(ts * 13 + g.i) * .003 + Math.sin(ts * 47 + g.i * 3) * .0035 * (.5 + .5 * Math.sin(ts * .7 + g.i))));
  function vigia(b, t, ts) { const p = b.vg, k = win ? 1 : sm(seg(t, 10.02, .35)); b.root.visible = true; b.root.position.set(p.x + (1 - k) * Math.sign(p.x || 1) * 5, p.y + (1 - k) * 5, p.z); b.root.rotation.set(0, -Math.sign(p.x) * .35, 0); mixPose(POSE.fly, POSE.perch, k, b.buf); mixPose(b.buf, POSE.ready2, .5 + .5 * Math.sin((ts >= 0 ? ts * .6 : t * 1.5) + b.id * 2), tmpB); b.buf.set(tmpB); b.pose(b.buf); b.root.updateMatrixWorld(true); apunta(b, 0, dw.set(.7, -.5, .3).normalize(), w1.set(1, 0, 0)); apunta(b, 1, dw.set(-.6, .6, .35).normalize(), w1.set(1, 0, 0)); b.hoja = 1; b.lookW = .4; b.nod = 0; b.lz = null; b.cape.wind.value = .55; }

  // ---- EL CHOQUE: una sola función para el fotograma sostenido y para el arranque de la victoria ----
  const C0 = cruce(G[0] ? G[0].hits[G[0].hits.length - 1] : { ce: { x: 0, z: 0, th: 0 }, o: GOLPES.choque0, ata: 0 }, v3()), todos = [...G.flatMap((g) => g.P)];
  function colocaChoque(ts) { todos.forEach((b) => lucha(b, 14, ts)); VIG.forEach((b) => vigia(b, 14, ts)); }
  const visto = G.slice(0, 7).reduce((m, g) => Math.max(m, Math.abs(g.fin[0]) + (vert ? .75 : 1.25)), 1.6), medio = vert ? Math.min(2.15, visto) : Math.min(5.2, visto * .82);
  function camaraChoque(ts, k = 1) { const a = Math.sin(ts * .16) * .13, d = fit(5.4, medio, 38); set(Math.sin(a) * d, lerp(2.4, vert ? 2.5 : .95, k), Math.cos(a) * d, 0, vert ? .95 : 1.35, 0, 38, Math.sin(ts * .21) * .012); }
  // mientras aguantan, las hojas siguen soltando chispas: una pareja cada vez, al ritmo del forcejeo
  function chisporroteo(ts) { if (ts < .5) return; [0, 1, 2].forEach((m) => { const x = ts / .9 + m / 3, i = Math.floor(x), a = (x - i) * .9, g = m ? G[Math.floor(rnd(i * 3 + m) * G.length)] : G[0]; if (!g) return; pega(chis[m], a, .75, cruce(g.hits[g.hits.length - 1], CC, forcejeo(g, ts))); }); }
  function choque(ts) { colocaChoque(ts); camaraChoque(ts); S.look = 'choque'; S.lines = 0; S.sh = calm ? 0 : .17 * Math.exp(-ts * 2.6); }

  // ---- chispas, polvo de las botas y destello en cada cruce ----
  const M = q.mob ? .4 : 1, chis = [0, 1, 2, 3].map(() => F.burst(Math.round(90 * M), { color: '#ffcf6a', speed: 7.5, up: 1.6, grav: 9, drag: 1.6, size: .045, life: .75 })), pol = [0, 1, 2, 3].map(() => F.burst(Math.round(60 * M), { color: '#b0917a', speed: 3.4, up: .9, grav: .7, drag: 2.4, size: .42, flat: .9, add: false, life: 1 })), pega = (e, a, max, p) => { e.m.visible = a >= 0 && a < max; e.t.value = e.m.visible ? a : -1; if (e.m.visible && p) e.o.value.copy(p); };
  const TH = G.flatMap((g) => g.hits.filter((h) => !h.o.sin && h.tipo !== 'choque').map((h) => ({ t: h.t, h, g, p: cruce(h, v3()) }))).sort((a, b) => a.t - b.t), TP = G.flatMap((g) => [0, 1].flatMap((j) => [[g.K[j][2].t, g.K[j][2].d], [I(21.04), 1.4], ...g.hits.filter((h) => h.o.wy).map((h) => [h.t + .1, .8])].map(([t, d]) => { const c = centro(g, t, {}); return { t, p: v3(c.x + (j ? 1 : -1) * Math.cos(c.th) * d, g.P[j].alm && t < 10.8 ? 1.05 : .05, g.P[j].alm && t < 10.8 ? -4.4 : c.z + (j ? 1 : -1) * Math.sin(c.th) * d) }; }))).sort((a, b) => a.t - b.t);
  const ultimos = (L, t, m, nn) => { const o = []; for (let i = L.length - 1; i >= 0 && o.length < nn; i--) if (L[i].t <= t && t - L[i].t < m) o.push([L[i], i]); return o; };
  function efectos(t) {
    chis.forEach((c) => pega(c, -1, 1)); ultimos(TH, t, .5, 4).forEach(([e, i]) => { const c = chis[i % 4], a = (t - e.t) * BAR * 1.35; if (c.t.value < 0) pega(c, a, .8, e.p); if (a < .16) { const s = .34 * (1 - a / .2), an = rnd(i) * 3; [0, 1.57].forEach((x) => { const u = w1.set(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(Math.cos(an + x) * s).addScaledVector(w2.set(0, 1, 0).applyQuaternion(cam.quaternion), Math.sin(an + x) * s).clone(); ST.add(e.p.clone().sub(u), e.p.clone(), e.p.clone().add(u), .05, .06, .3, { stay: 1, seed: i }); }); } });
    pol.forEach((c) => pega(c, -1, 1)); ultimos(TP, t, .6, 4).forEach(([e, i]) => { const c = pol[i % 4]; if (c.t.value < 0) pega(c, (t - e.t) * BAR * 1.2, 1, e.p); });
  }
  const g1 = G[1] || G[0], g2 = G[2] || g1, cab = (b, o) => b.headPos(o);
  const tiembla = (g, t) => { let s = 0; g.hits.forEach((h) => { if (t >= h.t && h.tipo !== 'choque') s += (h.o.wy ? .16 : h.o.sin ? 0 : .08) * Math.exp(-(t - h.t) * BAR * 9); }); return s; };
  // cámara alrededor de una pareja: az = ángulo respecto a la perpendicular de la pareja
  const ronda = (g, t, az, dist, alt, mira, f, r, half = 1.5) => { const c = centro(g, t, {}), a = az + g.i * 0, d = fit(dist, half * (vert ? 1.16 : 1), f); const x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d; return set(cl(x, -40, 40), Math.max(.22, alt), z, c.x, mira, c.z, f, r); };
  const soloG = (g) => B.forEach((b) => { if (b.g !== g) b.root.visible = false; });

  function reparto(beta, t) {
    const r = RR(beta), ts = t - FLASH; S.imp = 0; S.sh = 0; S.lines = 0; S.foco = 0; S.look = 'llano'; if (ts >= 0) { efectos(beta); chisporroteo(ts); memoria.ts = ts; memoria.visto = ts > 1.8; return choque(ts); }
    todos.forEach((b) => lucha(b, beta)); VIG.forEach((b) => vigia(b, beta, -1)); separa(sm(seg(r, 21.02, .1)) * (1 - sm(seg(r, 21.65, .1)))); efectos(beta);
    // cables de llegada
    G.forEach((g) => [0, 1].forEach((j) => { const b = g.P[j], K = g.K[j]; if (beta < K[1].t + .02) { const c = centro(g, beta, {}), s = j ? 1 : -1; b.lz = [v3(c.x + s * 9.5, .95, -4.4), v3(c.x + s * 7.6, .95, -4.4)]; } }));
    const c0 = G[0].P[0], c1 = G[0].P[1], W = KT.wide(), h0 = cab(c0, v3()), h1 = cab(c1, v3());
    if (r < 16.55) { const k = seg(r, 16, .55), p = c0.root.position; look(v3(p.x + lerp(6.2, 4.2, k) * W, lerp(.5, .75, k), 1.0 + lerp(2.4, 1.5, k)), v3(p.x - .6, p.y + lerp(1.6, 1.1, k), .2), lerp(60, 50, k), lerp(-.1, .03, k)); S.sh = .02 + .12 * Math.exp(-Math.max(0, beta - G[0].K[0][2].t) * 14) * (beta > G[0].K[0][2].t ? 1 : 0); S.lines = .1; return; }
    if (r < 16.98) { const k = seg(r, 16.55, .43), p = c1.root.position; look(v3(p.x - lerp(4.6, 3.6, k) * W, 2.2 - k, -1.6), v3(p.x + .8, p.y + 1.05, .7), 54, lerp(.14, -.02, k)); S.sh = .02; S.lines = .12; return; }
    if (r < 17.22) { const k = seg(r, 16.98, .24); face(c0, lerp(1.25, 1.0, k), .38, .02, 34, .1); S.foco = .03; S.lines = .14; B.forEach((b) => { if (b !== c0) b.root.visible = false; }); return; }
    if (r < 17.46) { const k = seg(r, 17.22, .24); face(c1, lerp(1.25, 1.0, k), -.38, .02, 34, -.1); S.foco = .03; S.lines = .14; B.forEach((b) => { if (b !== c1) b.root.visible = false; }); return; }
    if (r < 18.3) { const k = seg(r, 17.46, .84), x = (c0.root.position.x + c1.root.position.x) / 2, sep = Math.abs(c0.root.position.x - c1.root.position.x); const d = fit(4.4, Math.max(1.9, sep / 2 + .8), 46); look(v3(x + lerp(-1.4, 1.2, k), lerp(.55, 1.2, k), G[0].cen[1] + d), v3(x, lerp(1.5, 1.2, k), G[0].cen[1]), 46, lerp(-.06, .05, k)); S.lines = r < 17.9 ? .3 : 0; S.sh = tiembla(G[0], beta); const h = G[0].hits[0]; if (!calm) golpe(cruce(h, CC), (r - h.r) * BAR, [1, 2]); return; }
    if (r < 19.22) { const k = seg(r, 18.3, .92), c = centro(G[0], beta, {}); ronda(G[0], beta, lerp(-.75, .55, sm(k)) - c.th * .55, 2.9, lerp(1.9, .9, k), 1.2, 44, lerp(.07, -.07, k), 1.42); S.sh = tiembla(G[0], beta); return; }
    if (r < 19.72 && G.length > 1) { const k = seg(r, 19.22, .5); ronda(g1, beta, lerp(.55, -.2, k), 2.9, lerp(.5, 1.3, k), 1.15, 44, lerp(-.08, .04, k), 1.42); S.sh = tiembla(g1, beta); return; }
    if (r < 20.12) { const k = seg(r, 19.72, .4), g = G[0]; ronda(g, beta, lerp(.3, -.35, k), 3.1, .28, lerp(1.75, 1.3, sm(k)), 50, lerp(.14, .02, k), 1.35); S.sh = tiembla(g, beta); S.lines = r < 19.9 ? .28 : .05; const h = g.hits.find((o) => o.tipo === 'mandoble'); if (!calm) golpe(cruce(h, CC), (r - h.r) * BAR, [1]); return; }
    if (r < 20.54 && G.length > 1) { const k = seg(r, 20.12, .42), g = g2; ronda(g, beta, lerp(-.6, .25, k), 3.0, lerp(2.3, 1.2, k), 1.1, 44, lerp(.08, -.03, k), 1.42); S.sh = tiembla(g, beta); return; }
    if (r < 20.56) { ronda(G[0], beta, .3, 3, 1.4, 1.2, 44, 0, 1.4); return; }
    const X = cruce(G[0].hits.find((h) => h.tipo === 'traba'), CC);
    if (r < 20.8) { const k = seg(r, 20.56, .24); look(v3(X.x + lerp(.5, .1, k), X.y + .1, X.z + lerp(1.2, .95, k) * W), v3(X.x, X.y + .02, X.z), 34, lerp(.25, .1, k)); S.foco = .03; S.sh = .012 + tiembla(G[0], beta); soloG(G[0]); const a = ((r * 14) % 1) * .3; pega(chis[0], a, .5, X); return; }      // las hojas rozando
    if (r < 21.02) { const k = seg(r, 20.8, .22), a = k < .5 ? c0 : c1, b = k < .5 ? c1 : c0, h = k < .5 ? h0 : h1, o = k < .5 ? h1 : h0; const d = w1.copy(o).sub(h).setY(0).normalize().clone(), z = v3(-d.z, 0, d.x); if (z.z < 0) z.negate(); look(h.clone().addScaledVector(d, .95 * (vert ? 1.15 : 1)).addScaledVector(z, .5).add(v3(0, .02, 0)), h.clone().addScaledVector(d, .08), 34, k < .5 ? .1 : -.1); b.root.visible = false; soloG(G[0]); S.foco = .03; S.sh = .015; return; }      // la mirada entre los aceros
    if (r < 21.42) { const k = seg(r, 21.02, .4), c = centro(G[0], beta, {}), d = fit(5, 3.6, 50); look(v3(c.x + lerp(-.9, -.2, k), lerp(.4, .7, k), c.z + d), v3(c.x, 1.15, c.z), 50, lerp(-.07, .02, k)); S.sh = .14 * Math.exp(-(r - 21.02) * 7); S.lines = .12 * (1 - k); return; }
    if (r < 21.62) { const k = seg(r, 21.42, .2), p = c0.root.position; look(v3(p.x - lerp(2.0, 1.7, k) * W, 1.75, p.z + .95), v3(lerp(p.x, c1.root.position.x, .7), 1.2, p.z - .2), 52, -.1); S.lines = .3; S.sh = .03; return; }      // por encima del hombro
    { const k = seg(r, 21.62, .38), a = lerp(-.42, 0, sm(k)), d = fit(5.4, medio, 38) * lerp(.94, 1, sm(k)); set(Math.sin(a) * d, lerp(vert ? 2.9 : 1.6, vert ? 2.5 : .95, sm(k)), Math.cos(a) * d, 0, vert ? .95 : 1.35, 0, 38, lerp(.05, 0, sm(k))); if (t >= HUSH) S.look = 'silencio'; else S.lines = .2; S.sh = t < HUSH ? .015 : 0; }
  }

  // de una pareja a otra, nadie ocupa el sitio de nadie (en pleno cruce no hace falta: cada duelo tiene el suyo)
  const pc = B.map(() => v3()); function separa(w, todos_ = false) { if (w <= 0) return; const mv = new Set(); B.forEach((b, i) => b.bones.hips.getWorldPosition(pc[i])); for (let it = 0; it < 4; it++) B.forEach((b, i) => B.forEach((c, j) => { if (j <= i || (!todos_ && b.g && b.g === c.g)) return; const p = pc[i], o = pc[j], l3_ = p.distanceTo(o); if (l3_ > .62) return; let dx = o.x - p.x, dz = o.z - p.z; if (Math.hypot(dx, dz) < .05) { dx = .02; dz = .05; } const e = (.62 - l3_) * .5 * w / Math.hypot(dx, dz); [[b, p, -e], [c, o, e]].forEach(([k, q_, f]) => { q_.x += dx * f; q_.z += dz * f; k.root.position.x += dx * f; k.root.position.z += dz * f; mv.add(k); }); })); mv.forEach((b) => b.root.updateMatrixWorld(true)); }
  // ==================== victoria: empujón y merienda (merienda.js) ====================
  let ME = null; if (win) { colocaChoque(0); const gw = B.find((b) => b.ti === wi).g || G[0]; ME = makeMerienda({ T, scene, W, F, q, B, G, gw, wi, S, KT, set, fit, vert, medio, ST, BAR, HIT, RAID, post, apunta, CU, calm, lucha, vigia, colocaChoque, camaraChoque, chisporroteo, separa, VIG, capeG, golpe, chis, pol, pega, memoria }); }
  // sonidos, pegados a los golpes de verdad: [segundos de escena, efecto, opciones]. Suena fuerte la pareja que está en plano
  const SON = []; if (!win) { const plano = (r) => (r >= 19.2 && r < 19.72 ? g1 : r >= 20.12 && r < 20.5 ? g2 : G[0]); G.forEach((g) => g.hits.forEach((h, i) => { if (h.tipo === 'choque') return; const v = g === plano(h.r) ? 1 : g.i < 4 ? .22 : 0, t = h.t * BAR, pan = cl(g.cen[0] / 14, -.6, .6); if (!v) return; SON.push([t - .12, 'pasada', { gain: .4 * v, pan, rate: 1.15 + .1 * (i % 3) }]); if (h.o.sin) return; SON.push([t, 'acero', { gain: .8 * v, pan, rate: .92 + .07 * (i % 4) }]); if (h.o.wy) SON.push([t, 'impacto', { gain: .5 * v, pan }]); if (h.tipo === 'traba' && v === 1) SON.push([t + .1, 'roce', { gain: .9 }], [I(21.02) * BAR, 'pasada', { gain: .6 }], [I(21.05) * BAR, 'botas', { gain: .6 }]); }));
    SON.push([10.04 * BAR, 'gancho', { gain: .8, pan: -.4 }], [10.08 * BAR, 'cable', { gain: .7 }], [10.33 * BAR, 'botas', { gain: .9, pan: -.3 }], [10.43 * BAR, 'botas', { gain: .8, pan: .3 }], [I(16.98) * BAR, 'latido', { gain: 1 }], [I(17.22) * BAR, 'latido', { gain: 1.1 }], [I(20.8) * BAR, 'latido', { gain: 1 }], [I(21.42) * BAR, 'gas_largo', { gain: .7 }], [13.5 * BAR, 'desenfunda', { gain: .7 }]); }
  else SON.push(...ME.SON);
  return { S, SON, C0, G, seg: ME ? ME.seg : (x) => x, colocaChoque, choque, desde: DUELO.desde, on: (beta) => beta >= DUELO.desde, run: win ? ME.run : reparto, off() { if (ME) ME.off(); chis.forEach((e) => pega(e, -1, 1)); pol.forEach((e) => pega(e, -1, 1)); } };
}
