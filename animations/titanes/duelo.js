// El duelo del adarve: llegada, esgrima por parejas, choque sostenido (el mismo en el reparto y en la victoria), rotura de
// la hoja, golpe decisivo y caída de los perdedores. Cada pareja tiene UNA línea de tiempo continua hecha de claves y las
// cámaras la van recorriendo; las manos y las hojas se colocan por cálculo, así que los aceros se cruzan justo en la chispa.
import { POSE, mixPose } from '../ring/boxer.js';
import { corre } from './actor.js';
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

export function makeDuelo({ T, cam, F, B, q, set, portrait, fit, ST, BAR, n, win, wi, FLASH, HUSH, HIT, RAID, post, apunta, CU, calm }) {
  const S = { imp: 0, ip: null, is: 0, sh: 0, lines: 0, dark: 0, white: 0, foco: 0, look: '' }, KT = makeKit({ T, cam, set, portrait, ST, S }), { v3, look, face, golpe } = KT, UP = v3(0, 1, 0), HB = HUSH / BAR, vert = portrait();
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
    if (a.corre) { const w = sm(seg(u, 0, .12)) * (1 - sm(seg(u, .8, .2))), len = Math.abs(a.d - z.d), f = (a.d - d) / 2.3; if (a.alm && u < .75) y = 1 + Math.abs(Math.sin((c.x + (j ? 1 : -1) * d) / 2.6 * Math.PI + Math.PI / 2)) * .5; mixPose(a.buf, z.buf, sm(seg(u, .75, .25)), b.buf); if (len > .8) { corre(tmpB, f + b.id * .3, 1); mixPose(b.buf, tmpB, w, b.buf); } } else mixPose(a.buf, z.buf, k, b.buf);
    const sx = c.x - fv.x * d + rv.x * lat, sz = c.z - fv.z * d + rv.z * lat; b.root.visible = true; b.root.position.set(sx, y, cl(sz, -4.42, 4.2)); b.root.rotation.set(0, Math.atan2(fv.x, fv.z) + yaw, 0); b.pivot.rotation.set(0, 0, 0); b.inner.rotation.y = 0;
    fb.copy(fv).applyAxisAngle(UP, yaw); rb.crossVectors(fb, UP); [['L', 0], ['R', 1]].forEach(([n_, m]) => { l3(a[n_][0], z[n_][0], k, st[n_][0]); const p = st[n_][0]; Hw[m].copy(b.root.position).addScaledVector(fb, p[0]).addScaledVector(UP, p[1]).addScaledVector(rb, p[2]); });
    brazos(b, Hw);
    // hojas: siguen su arco y, al llegar, apuntan exactamente al punto de cruce
    const wc = h && !h.o.sin && (j < 2 || h.tres) ? (t >= h.t ? 1 : ei(seg(t, h.t - .05, .05), 2)) : 0; if (wc) cruce(h, CC, em);
    [['L', 0], ['R', 1]].forEach(([n_, m]) => { const p = l3(a[n_][1], z[n_][1], k, st[n_][1]); dw.set(0, 0, 0).addScaledVector(fb, p[0]).addScaledVector(UP, p[1]).addScaledVector(rb, p[2]).normalize(); if (wc && (m || (h.o.dos && j < 2))) { b.blades[m].getWorldPosition(og); w1.copy(CC); if (!m) w1.y -= .26; if (j === 2) w1.y += .1; w1.sub(og).normalize(); dw.lerp(w1, wc).normalize(); } apunta(b, m, dw, rb); });
    b.hoja = 1; b.cape.wind.value = ts >= 0 ? .55 : cl(.4 + Math.abs(z.d - a.d) * .12 + (z.y > .3 ? .3 : 0), 0, 1); b.lookW = .38; b.nod = 0; b.lz = null; return d;
  }
  const forcejeo = (g, ts) => (1 - Math.exp(-ts * 2)) * (Math.sin(ts * .9 + g.i * 1.7) * .045 + (calm ? 0 : Math.sin(ts * 13 + g.i) * .003));
  function vigia(b, t, ts) { const p = b.vg, k = win ? 1 : sm(seg(t, 10.02, .35)); b.root.visible = true; b.root.position.set(p.x + (1 - k) * Math.sign(p.x || 1) * 5, p.y + (1 - k) * 5, p.z); b.root.rotation.set(0, -Math.sign(p.x) * .35, 0); mixPose(POSE.fly, POSE.perch, k, b.buf); mixPose(b.buf, POSE.ready2, .5 + .5 * Math.sin((ts >= 0 ? ts * .6 : t * 1.5) + b.id * 2), tmpB); b.buf.set(tmpB); b.pose(b.buf); b.root.updateMatrixWorld(true); apunta(b, 0, dw.set(.7, -.5, .3).normalize(), w1.set(1, 0, 0)); apunta(b, 1, dw.set(-.6, .6, .35).normalize(), w1.set(1, 0, 0)); b.hoja = 1; b.lookW = .4; b.nod = 0; b.lz = null; b.cape.wind.value = .55; }

  // ---- EL CHOQUE: una sola función para el fotograma sostenido y para el arranque de la victoria ----
  const C0 = cruce(G[0] ? G[0].hits[G[0].hits.length - 1] : { ce: { x: 0, z: 0, th: 0 }, o: GOLPES.choque0, ata: 0 }, v3()), todos = [...G.flatMap((g) => g.P)];
  function colocaChoque(ts) { todos.forEach((b) => lucha(b, 14, ts)); VIG.forEach((b) => vigia(b, 14, ts)); }
  const visto = G.slice(0, 7).reduce((m, g) => Math.max(m, Math.abs(g.fin[0]) + (vert ? .75 : 1.25)), 1.6), medio = vert ? Math.min(2.15, visto) : Math.min(5.2, visto * .82);
  function camaraChoque(ts, k = 1) { const a = Math.sin(ts * .16) * .13, d = fit(5.4, medio, 38); set(Math.sin(a) * d, lerp(2.4, vert ? 2.5 : .95, k), Math.cos(a) * d, 0, vert ? .95 : 1.35, 0, 38, Math.sin(ts * .21) * .012); }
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
    const r = RR(beta), ts = t - FLASH; S.imp = 0; S.sh = 0; S.lines = 0; S.foco = 0; S.look = 'llano'; if (ts >= 0) { efectos(beta); memoria.ts = ts; memoria.visto = ts > 1.8; return choque(ts); }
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

  // ==================== victoria ====================
  const lento = [[0, 0], [.1, .006], [.45, .05], [.95, .2], [1.35, .46], [1.65, .78], [90, 89.13]], des = (x) => { if (x <= 0) return x; let i = 0; while (i < lento.length - 2 && x > lento[i + 1][0]) i++; const [a, b] = lento[i], [c, d] = lento[i + 1]; return b + (x - a) / (c - a) * (d - b); };
  const GAN = B.filter((b) => b.ti === wi), PER = B.filter((b) => b.ti !== wi), Kw = C0.clone(), ORD = []; let gw = G[0];
  // golpe decisivo: s del impacto, altura y distancia del vuelo, cuánto dura, mortales en el aire y vueltas por el suelo
  const REM = { cruza: { s: .30, H: .75, D: 1.7, T: .62, m: 0, v: 1 }, patada: { s: .36, H: .7, D: 3.0, T: .6, m: 0, v: 1 }, gancho: { s: .30, H: 1.9, D: 1.7, T: .86, m: 1, v: 0 }, hombro: { s: .22, H: .45, D: 2.7, T: .5, m: 0, v: 2 }, onda: { s: .10, H: .9, D: 2.2, T: .66, m: 1, v: 0 } };
  if (win) {
    colocaChoque(0); gw = (GAN[0].g) || G[0]; cruce(gw.hits[gw.hits.length - 1], Kw); ORD.push(gw, ...G.filter((g) => g !== gw));
    ORD.forEach((g, i) => { const W_ = g.P.filter((b) => b.ti === wi), L = g.P.filter((b) => b.ti !== wi); g.w = W_[0] || null; g.rem = !g.w ? 'onda' : ['cruza', 'patada', 'gancho', 'hombro'][i % 4]; g.tarde = i ? .10 + (i % 4) * .16 : 0; g.P.forEach((b) => { b.late = g.tarde; }); L.forEach((b, m) => { const o = REM[g.rem], p = b.root.position, d = v3(); if (g.w) d.subVectors(p, g.w.root.position); else d.subVectors(p, Kw); d.y = 0; if (d.lengthSq() < 1e-4) d.set(b.out.x || 1, 0, 0); d.normalize(); b.p0 = p.clone(); b.fin = p.clone().addScaledVector(d, o.D * (1 + .15 * m)); b.o = { ...o, s: o.s + g.tarde + m * .1 }; if (Math.abs(b.fin.z) > 3.4) b.fin.z = 3.4 * Math.sign(b.fin.z); }); W_.forEach((b, m) => { b.papel = m; b.target = L[0]; b.p0 = b.root.position.clone(); }); });
    VIG.forEach((b) => { b.late = .2; b.p0 = b.vg.clone(); if (b.ti !== wi) { b.fin = v3(b.vg.x * 1.25 + Math.sign(b.vg.x || 1), 0, -1.2 + rnd(b.id)); b.o = { ...REM.onda, s: .3 }; } });
    // los tumbados no se pisan entre sí ni estorban a los que se van a plantar ante los titanes
    const hw = (GAN.length - 1) / 2 * Math.min(1.5, 7 / GAN.length); for (let it = 0; it < 160; it++) { PER.forEach((b, i) => { PER.forEach((c, j) => { if (j <= i) return; const dx = c.fin.x - b.fin.x, dz = c.fin.z - b.fin.z, l = Math.hypot(dx * .6, dz * 1.2) || .01; if (l < 1.15) { const e = (1.15 - l) * .4, ux = dx * .6 / l || .1, uz = dz * 1.2 / l || .1; b.fin.x -= ux * e; c.fin.x += ux * e; b.fin.z -= uz * e; c.fin.z += uz * e; } }); if (b.fin.z < -1.5 && Math.abs(b.fin.x) < hw + 1.3) b.fin.z += .15; if (Math.abs(b.fin.x) < 1.7 && b.fin.z > -.6) b.fin.x += (b.fin.x >= 0 ? 1 : -1) * .12; b.fin.z = cl(b.fin.z, -3.3, 3.3); }); }
    PER.forEach((b) => { b.dir = b.fin.clone().sub(b.p0).setY(0); if (b.dir.lengthSq() < .01) b.dir.set(1, 0, 0); b.dir.normalize(); });
  }
  const buf2 = new Float32Array(N37), buf3 = new Float32Array(N37);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function pierde(b, s, ts) {      // recibe, vuela, bota, rueda y queda tumbado encima del suelo
    const o = b.o, a = s - o.s; if (b.g) lucha(b, 14, ts); else vigia(b, 14, ts); const y0 = b.root.position.y, x0 = b.root.position.x, z0 = b.root.position.z, r0 = b.root.rotation.y; b.hoja = 1; b.lookW = .4;
    // la hoja cede: se le abren los brazos y se le va el cuerpo atrás
    const ab = eo(seg(s - b.late, .0, .16), 2); mixPose(b.buf, POSE.hit, ab * .75, buf2); b.buf.set(buf2);
    if (a <= 0) { if (y0 < .05) { b.buf[1] = 1; b.buf[0] = 0; } b.pose(b.buf); b.root.updateMatrixWorld(true); CU.apoya(b, 0); return; }
    const k = seg(a, 0, o.T), g_ = Math.max(0, a - o.T), TR = .34 + o.v * .22, u = eo(seg(g_, 0, TR), 1.8), par = o.v ? .7 : .86, av = par * k + (1 - par) * u, yawF = Math.atan2(-b.dir.x, -b.dir.z);
    b.root.position.set(lerp(x0, b.fin.x, av), 0, lerp(z0, b.fin.z, av)); b.root.rotation.y = r0 + wrap(yawF - r0) * sm(seg(a, 0, .16));
    mixPose(b.buf, POSE.hit, sm(seg(a, 0, .08)), buf2); const roll = o.v ? Math.sin(Math.PI * cl(g_ / TR)) : 0, down = sm(seg(a, o.T * .55, o.T * .5)); mixPose(buf2, POSE.down, down, buf3); mixPose(buf3, POSE.rueda, Math.max(roll * .9, o.m ? Math.sin(Math.PI * k) * .75 : 0), b.buf); b.buf[1] = 0;
    b.pivot.rotation.set(-(Math.PI / 2 + o.m * Math.PI * 2) * Math.pow(k, .85) - o.v * Math.PI * 2 * u, 0, 0); b.inner.rotation.y = 0; b.pose(b.buf); b.root.updateMatrixWorld(true);
    const suelo = -CU.bajo(b); let y; if (k < 1) y = Math.max(suelo, lerp(y0, -.78, k * k) + o.H * 4 * k * (1 - k)); else y = suelo + (o.v ? .1 * Math.abs(Math.sin(cl(g_ / TR) * Math.PI * 2)) * (1 - g_ / TR > 0 ? 1 - g_ / TR : 0) : Math.sin(Math.PI * seg(g_, 0, .3)) * .24 + Math.sin(Math.PI * seg(g_, .3, .18)) * .06);
    b.root.position.y = y; b.root.updateMatrixWorld(true); b.cape.wind.value = lerp(.8, .02, seg(a, o.T * .8, .4)); b.lookW = .3; [0, 1].forEach((m) => b.blades[m].quaternion.setFromAxisAngle(UP, (m ? -1 : 1) * .35));
  }
  const pD = v3();
  function gana(b, s, t, ts) {
    const g = b.g, P = post(b); if (g) lucha(b, 14, ts); else vigia(b, 14, ts); const p0 = pD.copy(b.root.position).clone(), r0 = b.root.rotation.y, a = s - b.late; let fin = p0.clone(), yaw = r0, pose = null;
    b.hoja = 1; const L = g && g.P.find((x) => x.ti !== wi), rem = g && !b.papel ? g.rem : 'aux', si = g && REM[g.rem] ? REM[g.rem].s : .3; fv.set(Math.sin(r0), 0, Math.cos(r0)); rv.crossVectors(fv, UP); const f0 = fv.clone(), r_ = rv.clone();
    if (a > 0) { let A = [0, 0, 0], y = 0, giro = 0, R = null, dR = null; const sep = L ? Math.hypot(L.p0.x - b.p0.x, L.p0.z - b.p0.z) : 2;
      if (rem === 'cruza') { const k = ei(seg(a, .1, .3), 1.4), e = eo(seg(a, .4, .35), 2); A = [(sep + .5) * k + .15 * e, 0, .52 * Math.sin(Math.PI * cl(k * 1.1))]; mixPose(b.buf, POSE.cargaI, sm(seg(a, 0, .12)), buf2); mixPose(buf2, POSE.duelo5, sm(seg(a, .16, .2)), b.buf); R = [lerp(.1, .3, k), 1.15, lerp(-.42, .58, sm(seg(a, .16, .16)))]; const w = lerp(-2.3, 1.5, sm(seg(a, .14, .18))); dR = [Math.cos(w), .05, Math.sin(w)]; }
      else if (rem === 'patada') { const k = sm(seg(a, .06, .28)), e = sm(seg(a, .52, .3)); A = [Math.max(0, sep - .98) * k, 0, 0]; giro = -6.283 * sm(seg(a, .06, .3)); mixPose(b.buf, POSE.cargaI, sm(seg(a, 0, .14)), buf2); mixPose(buf2, POSE.patada, sm(seg(a, .2, .14)) * (1 - e), b.buf); if (a > .2) y = .1 * Math.sin(Math.PI * seg(a, .18, .4)); }
      else if (rem === 'gancho') { const k = ei(seg(a, .06, .24), 1.3), e = eo(seg(a, .3, .5), 2); A = [Math.max(0, sep - .66) * k, 0, .1]; mixPose(b.buf, POSE.crouch, sm(seg(a, 0, .16)), buf2); mixPose(buf2, POSE.win1, sm(seg(a, .22, .14)) * .9, b.buf); y = .5 * Math.sin(Math.PI * seg(a, .26, .5)); R = [.42, lerp(.8, 1.95, sm(seg(a, .2, .12))), .12]; dR = [-.2, .9, .3]; }
      else if (rem === 'hombro') { const k = ei(seg(a, .0, .22), 1.5); A = [Math.max(0, sep - .5) * k + .7 * eo(seg(a, .22, .3), 2), 0, .0]; mixPose(b.buf, POSE.cargaI, sm(seg(a, 0, .12)), buf2); mixPose(buf2, POSE.fondo, sm(seg(a, .24, .2)), b.buf); }
      else { mixPose(b.buf, POSE.sword, sm(seg(a, .1, .4)), buf2); b.buf.set(buf2); }
      fin = p0.clone().addScaledVector(f0, A[0]).addScaledVector(r_, A[2]); const caida = Math.max(0, p0.y - 4.6 * a * a); fin.y = caida + y; if (fin.y < .02) { fin.y = 0; } b.buf[1] = Math.max(b.buf[1], sm(seg(a, .1, .3)) * (y > .02 ? .6 : 1)); yaw = r0 + giro; pose = [R, dR];
      // aterriza, trota a su sitio y se planta ante los titanes
      const T0 = HIT + 2.12 + b.late * .7, go = seg(t, T0, 1.25), P1 = v3(P.x, 0, P.z); if (go > 0) { const f = fin.clone().setY(0), D = f.distanceTo(P1), k = sm(go), y1 = Math.atan2(P1.x - f.x, P1.z - f.z); fin.lerpVectors(f, P1, k); const w = sm(seg(go, 0, .15)) * (1 - sm(seg(go, .8, .2))); if (D > .5) { corre(buf3, D * k / 1.9, .75); mixPose(b.buf, buf3, w, buf2); mixPose(buf2, POSE.sword, sm(seg(go, .72, .28)), b.buf); yaw += wrap(y1 - yaw) * sm(seg(go, 0, .2)); } else { mixPose(b.buf, POSE.sword, sm(go), buf2); b.buf.set(buf2); } yaw += wrap(Math.PI - yaw) * sm(seg(go, .7, .3)); pose = null; if (go >= 1) yaw = Math.PI; const du = sm(seg(t, RAID - .4, .36)); if (du) { mixPose(b.buf, POSE.crouch, du, buf2); b.buf.set(buf2); } b.nod = -.25 * sm(seg(go, .7, .3)); b.lookW = .4 * (1 - sm(seg(go, .7, .3))); } }
    else return;
    b.root.position.copy(fin); b.root.rotation.set(0, yaw, 0); fb.set(Math.sin(yaw), 0, Math.cos(yaw)); rb.crossVectors(fb, UP);
    if (pose && pose[0]) { Hw[1].copy(fin).addScaledVector(fb, pose[0][0]).addScaledVector(UP, pose[0][1]).addScaledVector(rb, pose[0][2]); brazos(b, [null, Hw[1]]); } else { b.pose(b.buf); b.root.updateMatrixWorld(true); }
    CU.apoya(b, 0); const solt = sm(seg(a, .02, .14)); [0, 1].forEach((m) => { const q0 = b.blades[m].quaternion.clone(); qa.setFromAxisAngle(UP, (m ? -1 : 1) * .35); if (m && pose && pose[1]) { dw.set(0, 0, 0).addScaledVector(fb, pose[1][0]).addScaledVector(UP, pose[1][1]).addScaledVector(rb, pose[1][2]).normalize(); apunta(b, 1, dw, rb); qa.copy(b.blades[1].quaternion); } b.blades[m].quaternion.slerpQuaternions(q0, qa, solt); });
    b.cape.wind.value = lerp(.85, .42, seg(t, HIT + 2, 1));
  }
  // de una pareja a otra, nadie ocupa el sitio de nadie (en pleno cruce no hace falta: cada duelo tiene el suyo)
  const pc = B.map(() => v3()); function separa(w) { if (w <= 0) return; const mv = new Set(); B.forEach((b, i) => b.bones.hips.getWorldPosition(pc[i])); for (let it = 0; it < 4; it++) B.forEach((b, i) => B.forEach((c, j) => { if (j <= i || (b.g && b.g === c.g)) return; const p = pc[i], o = pc[j], l3_ = p.distanceTo(o); if (l3_ > .62) return; let dx = o.x - p.x, dz = o.z - p.z; if (Math.hypot(dx, dz) < .05) { dx = .02; dz = .05; } const e = (.62 - l3_) * .5 * w / Math.hypot(dx, dz); [[b, p, -e], [c, o, e]].forEach(([k, q_, f]) => { q_.x += dx * f; q_.z += dz * f; k.root.position.x += dx * f; k.root.position.z += dz * f; mv.add(k); }); })); mv.forEach((b) => b.root.updateMatrixWorld(true)); }
  // de camino a su sitio nadie se cruza con nadie ni pisa a un caído
  function aparta(t) { const w = 1 - sm(seg(t, HIT + 3.1, .5)), M_ = new Set(); if (w <= 0) return; for (let it = 0; it < 6; it++) { GAN.forEach((b, i) => { const p = b.root.position; GAN.forEach((c, j) => { if (j <= i) return; const o = c.root.position; let dx = o.x - p.x, dz = o.z - p.z; const l = Math.hypot(dx, dz) || .01; if (l < .9) { if (l < .05) { dx = .05; dz = .02 * (i + 1); } const e = (.9 - l) * .5 * w / Math.hypot(dx, dz); p.x -= dx * e; p.z -= dz * e; o.x += dx * e; o.z += dz * e; M_.add(b).add(c); } }); PER.forEach((c) => { c.bones.hips.getWorldPosition(w1); const dx = p.x - w1.x, dz = p.z - w1.z, l = Math.hypot(dx, dz) || .01; if (l < .6 && w1.y < .6) { const e = (.6 - l) * w / l; p.x += dx * e; p.z += dz * e; M_.add(b); } }); }); } M_.forEach((b) => b.root.updateMatrixWorld(true)); }
  function victoria(c, t) {
    const x = t - HIT, s = des(x), ts = memoria.ts + Math.min(t, HIT) + Math.max(0, s) * .3; S.imp = 0; S.sh = 0; S.lines = 0; S.foco = 0; S.look = 'choque';
    if (x < 0) colocaChoque(ts); else { GAN.forEach((b) => gana(b, s, t, ts)); PER.forEach((b) => pierde(b, s, ts)); separa(sm(seg(s, .2, .2)) * (1 - sm(seg(t, HIT + 3, .5)))); if (t > HIT + 1.6) aparta(t); }
    // polvo de cada caída
    chis.forEach((e) => pega(e, -1, 1)); pol.forEach((e) => pega(e, -1, 1)); PER.forEach((b, i) => { const a = s - b.o.s - b.o.T; if (a >= 0 && a < 1 && i < 4) pega(pol[i], a, 1, w1.set(b.root.position.x, .06, b.root.position.z)); if (a >= 0) S.sh += (x < 1.9 ? .05 : .03) * Math.exp(-a * 8); });
    const cap = GAN[0], L = cap.target, W = KT.wide(), sg = Math.sign((L ? L.p0.x - cap.p0.x : 1)) || 1;
    if (x < -.36) return camaraChoque(ts);
    if (x < .5) { const k = seg(x, -.36, .86), kick = x > 0 ? Math.exp(-x * 9) : 0; soloG(gw); look(v3(Kw.x + lerp(-.5, .45, k) * sg, Kw.y - .28 + .2 * k, Kw.z + lerp(1.75, 1.5, k) * W - kick * .15), v3(Kw.x + sg * .1 * k, Kw.y - .06, Kw.z), lerp(44, 38, k) - kick * 5, sg * (.14 + kick * .08)); S.foco = .028; S.sh += .012 + .1 * kick; return; }      // las hojas, y una que se parte
    const cx = L ? (L.root.position.x + cap.root.position.x) / 2 : cap.root.position.x, cz = L ? (L.root.position.z + cap.root.position.z) / 2 : cap.root.position.z;
    if (x < 1.62) { const k = seg(x, .5, 1.12), d = fit(3.0, 1.55, 46); look(v3(lerp(Kw.x, cx, .7) + lerp(-1.1, .9, k) * sg, lerp(.7, 1.15, k), Kw.z + d), v3(lerp(Kw.x, cx, .8), lerp(1.3, 1.05, k), lerp(Kw.z, cz, .6)), 46, sg * lerp(-.1, .04, k)); S.lines = .22 * (1 - k); S.sh += .2 * Math.exp(-Math.max(0, s - .3) * 14) * (s > .3 ? 1 : 0) * .5; B.forEach((b) => { if (b.g !== gw && b.root.position.z > Kw.z + .3) b.root.visible = false; });
      if (gw.rem === 'cruza' && L) { const a = s - .26, p = w1.copy(L.p0).setY(1.2).clone(); ST.add(p.clone().add(v3(-1.3 * sg, .35, .3)), p.clone().add(v3(0, .05, .75)), p.clone().add(v3(1.6 * sg, -.25, .1)), .1, a * 1.6, .5, { seed: 3 }); } return; }
    if (x < 2.52) { const k = seg(x, 1.62, .9), d = fit(6.6, Math.min(medio * 1.15, 4.8), 44); set(lerp(1.0, .1, k) * sg, lerp(vert ? 2.4 : 1.0, vert ? 2.2 : .8, k), d, lerp(.4, 0, k) * sg, vert ? .9 : 1.25, 0, 44, sg * lerp(.05, 0, k)); return; }      // todos los duelos se resuelven
    if (c < 1.85) { const k = seg(x, 2.52, .55), b = L || cap, h = b.root.position; look(v3(h.x + lerp(.9, .6, k), .42, h.z + 2.3 * W), v3(h.x, .35, h.z), 42, .06); return; }      // el rival, tendido en la piedra
    const hw0 = GAN.length * Math.min(1.5, 7 / GAN.length) / 2 + .5; S.sh *= .4;
    if (c < 2.75) { const k = seg(c, 1.85, .9), d = fit(4.4, hw0, 50); return set(lerp(.9, -.3, k), lerp(.75, .5, k), -2.7 + d * lerp(1, .93, k), 0, lerp(2.2, 3.4, k), -14, 50, .02); }      // de espaldas, ante los titanes
    { const k = seg(c, 2.75, .75), h = cap.root.position; S.foco = .03; set(h.x + lerp(.95, .5, k), h.y + lerp(1.0, 1.25, k), h.z - lerp(2.3, 1.75, k) * (vert ? 1.25 : 1), h.x, h.y + 1.5, h.z, 40, lerp(-.14, -.05, k)); }      // la mirada del capitán
  }
  // sonidos, pegados a los golpes de verdad: [segundos de escena, efecto, opciones]. Suena fuerte la pareja que está en plano
  const SON = []; if (!win) { const plano = (r) => (r >= 19.2 && r < 19.72 ? g1 : r >= 20.12 && r < 20.5 ? g2 : G[0]); G.forEach((g) => g.hits.forEach((h, i) => { if (h.tipo === 'choque') return; const v = g === plano(h.r) ? 1 : g.i < 4 ? .22 : 0, t = h.t * BAR, pan = cl(g.cen[0] / 14, -.6, .6); if (!v) return; SON.push([t - .12, 'pasada', { gain: .4 * v, pan, rate: 1.15 + .1 * (i % 3) }]); if (h.o.sin) return; SON.push([t, 'acero', { gain: .8 * v, pan, rate: .92 + .07 * (i % 4) }]); if (h.o.wy) SON.push([t, 'impacto', { gain: .5 * v, pan }]); if (h.tipo === 'traba' && v === 1) SON.push([t + .1, 'roce', { gain: .9 }], [I(21.02) * BAR, 'pasada', { gain: .6 }], [I(21.05) * BAR, 'botas', { gain: .6 }]); }));
    SON.push([10.04 * BAR, 'gancho', { gain: .8, pan: -.4 }], [10.08 * BAR, 'cable', { gain: .7 }], [10.33 * BAR, 'botas', { gain: .9, pan: -.3 }], [10.43 * BAR, 'botas', { gain: .8, pan: .3 }], [I(16.98) * BAR, 'latido', { gain: 1 }], [I(17.22) * BAR, 'latido', { gain: 1.1 }], [I(20.8) * BAR, 'latido', { gain: 1 }], [I(21.42) * BAR, 'gas_largo', { gain: .7 }], [13.5 * BAR, 'desenfunda', { gain: .7 }]); }
  else { const cuando = (s) => { let x = 0; while (x < 5 && des(x) < s) x += .01; return HIT + x; }; ORD.slice(0, 5).forEach((g, i) => { const L = PER.find((b) => b.g === g); if (!L) return; SON.push([cuando(L.o.s) - .02, g.rem === 'cruza' ? 'tajo' : 'impacto', { gain: i ? .45 : .9, pan: i ? (i % 2 ? -.4 : .4) : 0 }], [cuando(L.o.s + L.o.T), 'piedra', { gain: i ? .3 : .6, rate: 1.2 }], [cuando(L.o.s + L.o.T) + .03, 'botas', { gain: .5 }]); }); }
  return { S, SON, C0, Kw, des, G, colocaChoque, choque, desde: DUELO.desde, on: (beta) => beta >= DUELO.desde, run: win ? victoria : reparto, off() { chis.forEach((e) => pega(e, -1, 1)); pol.forEach((e) => pega(e, -1, 1)); } };
}
