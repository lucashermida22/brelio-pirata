// Coreografía de los portadores, por código: el ataúd manda y los cuerpos cuelgan de él.
// Todo sale de una función del tiempo (sin estado): caja → pies plantados → torso → brazos por IK.
// Salida: por hueso, cuaternión + traslación de «piel» (v' = q·v + t), igual que los clips de los packs.
import { clamp, lerp, smooth, curve, hash } from '../engine/math.js';

export const BEAT = 60 / 126, DROP = 8, DUR = 18, N = 7;             // 6 portadores + el maestro de ceremonias
const TAU = Math.PI * 2, rad = Math.PI / 180;

// ---- caja (medidas en metros; +Z = pies por delante) ----
export const BOX = { len: 2.04, h: .34, prof: [[-1.02, .2], [-.44, .312], [1.02, .172]] };
export const half = (z) => { const p = BOX.prof; return z < p[1][0] ? lerp(p[0][1], p[1][1], clamp((z - p[0][0]) / (p[1][0] - p[0][0]))) : lerp(p[1][1], p[2][1], clamp((z - p[1][0]) / (p[2][0] - p[1][0]))); };
const ROW = [.68, 0, -.68], EDGE = ROW.map(half);
const YS = 1.462;                                                     // altura del hombro cargado

const pul = (b, k = 1.4) => Math.pow(.5 + .5 * Math.cos(b * TAU), k);  // 1 en cada golpe
const win = (b, a, c, f = .35) => smooth(a - f, a + f, b) * (1 - smooth(c - f, c + f, b));

const kZ = curve(-1, -5.9, 0, -5.45, 8, -2.0, 16, .35, 18, .55, 22, .75, 24, .9, 27, 1.15, 30, 2.35, 31.5, 2.5, 36, 2.9, 38, 2.95);
const kYaw = curve(0, 0, 16, 0, 16.6, .25, 17.5, 1.1, 20.5, 5.0, 21.5, 6.05, 22.1, TAU, 40, TAU);
const kY = curve(0, YS - .012, 7, YS - .012, 7.75, YS - .15, 8.3, YS + .012, 8.8, YS - .02, 16, YS - .02, 17, YS - .06, 21.3, YS - .06, 21.9, YS - .13, 22.35, YS + .02, 22.6, YS - .02, 23.0, 1.17, 23.4, .74, 23.75, .66, 24.4, .8, 27, .8, 27.6, .47, 30, .45, 30.45, .37, 30.8, .74, 31.2, 1.72, 31.5, 2.03, 31.9, 1.98, 36, 1.98, 36.25, 1.86, 36.6, YS - .12, 37.1, YS - .02, 40, YS - .02);
const kPel = curve(0, .87, 22.3, .885, 23.1, .8, 23.65, .62, 24.3, .75, 26.8, .75, 27.5, .57, 30, .57, 30.45, .5, 31.15, .86, 31.5, .885, 32, .86, 36, .86, 36.5, .78, 37.1, .86, 40, .87);

// caja en el compás b → c = [x, y(base), z, guiñada, cabeceo, alabeo]
export function coffin(b, c) {
  const gr = win(b, 8, 16), hi = win(b, 31.6, 36, .25), cr = win(b, 24.2, 27.1), lo = win(b, 27.4, 30.2), sp = win(b, 16.4, 21.6);
  const sw = Math.sin((b - 8) / 4 * TAU), rk = Math.sin((b - 24) / 2 * TAU);
  const wv = win(b, 12, 16, .3), tail = win(b, 36.9, 60, .3);
  c[0] = gr * .2 * sw + cr * .15 * rk + hi * .11 * Math.sin((b - 32) / 2 * TAU) + lo * .05 * Math.sin((b - 27.5) * TAU);
  c[1] = kY(b) - gr * .075 * pul(b) - sp * .025 * pul(b * 2) - win(b, 0, 7.2) * .014 * pul(b) + cr * .05 * rk * rk - lo * .02 * pul(b * 2) - hi * .05 * pul(b) - tail * .02 * pul(b);
  c[2] = kZ(b); c[3] = kYaw(b) + gr * .05 * sw;
  c[4] = wv * 3.6 * rad * Math.sin((b - 12) / 2 * TAU) + win(b, 22.6, 23.5, .2) * 3 * rad + win(b, 30.6, 31.3, .2) * -7 * rad + hi * 2.2 * rad * Math.sin(b * TAU / 2) + win(b, 0, 7) * .5 * rad * Math.sin(b * Math.PI);
  c[5] = -gr * 3.2 * rad * sw * (1 - wv * .6) - cr * 13 * rad * rk + hi * 5 * rad * Math.sin((b - 32) / 2 * TAU + .5) + lo * 2.4 * rad * Math.sin((b - 27.5) * TAU) + win(b, 0, 7) * .8 * rad * Math.sin(b * Math.PI + 1);
  return c;
}

// ---- cuaterniones y vectores sin reservar memoria ----
const Q = () => new Float64Array(4), V = () => new Float64Array(3);
const qset = (o, a, s, x, y, z) => { const k = Math.sin(a / 2); o[0] = x * k; o[1] = y * k; o[2] = z * k; o[3] = Math.cos(a / 2); return o; };
function qmul(o, a, b) { const ax = a[0], ay = a[1], az = a[2], aw = a[3], x = b[0], y = b[1], z = b[2], w = b[3]; o[0] = aw * x + ax * w + ay * z - az * y; o[1] = aw * y - ax * z + ay * w + az * x; o[2] = aw * z + ax * y - ay * x + az * w; o[3] = aw * w - ax * x - ay * y - az * z; return o; }
function qrot(o, q, x, y, z) { const a = q[0], b = q[1], c = q[2], w = q[3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[0] = x + w * tx + b * tz - c * ty; o[1] = y + w * ty + c * tx - a * tz; o[2] = z + w * tz + a * ty - b * tx; return o; }
function qlerp(o, a, b, k) { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -k : k, u = 1 - k; let l = 0; for (let i = 0; i < 4; i++) { o[i] = a[i] * u + b[i] * s; l += o[i] * o[i]; } l = Math.sqrt(l); for (let i = 0; i < 4; i++) o[i] /= l; return o; }
const _x = Q(), _y = Q(), _z = Q();
function euler(o, yaw, roll, pitch) { qset(_y, yaw, 0, 0, 1, 0); qset(_z, roll, 0, 0, 0, 1); qset(_x, pitch, 0, 1, 0, 0); return qmul(o, qmul(o, _y, _z), _x); }   // Y·Z·X (cabeceo + = hacia delante)
const nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; };
const crs = (o, a, b) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o; };
const dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const w0 = V(), w1 = V();
// giro que lleva la base (u0,h0) a (u1,h1), ambas ortonormales
function qbasis(o, u0, h0, u1, h1) {
  crs(w0, u0, h0); crs(w1, u1, h1);
  const m = (r, c) => u1[r] * u0[c] + h1[r] * h0[c] + w1[r] * w0[c], a = m(0, 0), e = m(1, 1), i = m(2, 2), t = a + e + i;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; o[3] = s / 4; o[0] = (m(2, 1) - m(1, 2)) / s; o[1] = (m(0, 2) - m(2, 0)) / s; o[2] = (m(1, 0) - m(0, 1)) / s; }
  else if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; o[3] = (m(2, 1) - m(1, 2)) / s; o[0] = s / 4; o[1] = (m(0, 1) + m(1, 0)) / s; o[2] = (m(0, 2) + m(2, 0)) / s; }
  else if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; o[3] = (m(0, 2) - m(2, 0)) / s; o[0] = (m(0, 1) + m(1, 0)) / s; o[1] = s / 4; o[2] = (m(1, 2) + m(2, 1)) / s; }
  else { const s = Math.sqrt(1 + i - a - e) * 2; o[3] = (m(1, 0) - m(0, 1)) / s; o[0] = (m(0, 2) + m(2, 0)) / s; o[1] = (m(1, 2) + m(2, 1)) / s; o[2] = s / 4; }
  return o;
}

export function createCoreo(skel) {
  const nb = skel.names.length, J = {}; skel.names.forEach((n, i) => { J[n] = i; });
  const B = Array.from({ length: nb }, (_, i) => [skel.bind[i * 16 + 12], skel.bind[i * 16 + 13], skel.bind[i * 16 + 14]]);
  const D = Array.from({ length: nb }, Q), P = Array.from({ length: nb }, V);          // giro respecto al reposo y posición
  const dist = (a, b) => Math.hypot(B[a][0] - B[b][0], B[a][1] - B[b][1], B[a][2] - B[b][2]);
  const dir = (a, b) => nrm([B[b][0] - B[a][0], B[b][1] - B[a][1], B[b][2] - B[a][2]]);
  const side = ['L', 'R'].map((s, k) => {
    const g = (n) => J[`${s} ${n}`], sg = k ? -1 : 1;
    const o = { sg, cl: g('Clavicle'), ua: g('UpperArm'), fa: g('Forearm'), ha: g('Hand'), th: g('Thigh'), ca: g('Calf'), fo: g('Foot'), to: g('Toe0'), th0: g('Finger0'), th1: g('Finger01'), f: [1, 2, 3, 4].map((i) => [g(`Finger${i}`), g(`Finger${i}1`)]) };
    o.l1 = dist(o.ua, o.fa); o.l2 = dist(o.fa, o.ha); o.u0 = dir(o.ua, o.fa); o.v0 = dir(o.fa, o.ha); o.h0 = nrm(crs([], o.u0, o.v0));
    o.k1 = dist(o.th, o.ca); o.k2 = dist(o.ca, o.fo); o.t0 = dir(o.th, o.ca); o.s0 = dir(o.ca, o.fo); o.g0 = nrm(crs([], o.t0, o.s0));
    o.f0 = dir(o.ha, o.f[1][0]); const kn = dir(o.f[3][0], o.f[0][0]); o.n0 = nrm(k ? crs([], kn, o.f0) : crs([], o.f0, kn)); o.kn = nrm(crs([], o.n0, o.f0)); if (dt(o.kn, kn) < 0) o.kn = o.kn.map((x) => -x);
    o.hv = nrm(crs([], o.v0, o.h0)); return o;
  });

  // ---- por dónde va cada uno (x, z, guiñada) en el compás b ----
  const xo = curve(0, .15, 22.2, .15, 23.2, .3, 27, .31, 30.4, .33, 31.25, .22, 31.9, -.01, 35.6, -.01, 36.3, .15, 40, .15);
  const kIn = curve(0, 0, 23.2, 0, 24.1, 1, 26.6, 1, 27.3, 0, 40, 0);                  // se vuelven hacia la caja para mecerla
  const c0 = new Float64Array(6);
  const kLz = curve(-1, -3.55, 0, -3.1, 8, .35, 12, 1.35, 16, 2.75, 22, 3.0, 24, 3.05, 27, 3.3, 30, 4.45, 31.5, 4.5, 36, 4.75, 38, 4.75);
  const kLy = curve(0, 0, 13.9, 0, 14.4, 1.0, 15.4, 5.3, 16, TAU, 24.2, TAU, 25, TAU + 2.7, 26.8, TAU + 2.7, 27.6, TAU, 31, TAU, 31.4, TAU + .5, 32.6, TAU * 2 - .5, 33.2, TAU * 2, 40, TAU * 2);
  function root(i, b, o) {
    if (i === 6) { const gr = win(b, 8, 14), pt = win(b, 16.4, 22); o[0] = gr * .32 * Math.sin((b - 8) / 4 * TAU) + pt * .28 * Math.sin((b - 16) / 4 * TAU) + win(b, 33, 36) * .15 * Math.sin((b - 32) / 2 * TAU); o[1] = kLz(b); o[2] = kLy(b); return o; }
    const s = i % 2 ? -1 : 1, r = i >> 1; coffin(b, c0);
    const x = s * (EDGE[r] + xo(b)), z = ROW[r], cy = Math.cos(c0[3]), sy = Math.sin(c0[3]);
    o[0] = c0[0] + x * cy + z * sy; o[1] = c0[2] - x * sy + z * cy; o[2] = c0[3] - s * kIn(b) * 62 * rad; return o;
  }
  // ---- pisadas: cada pie cae clavado en su sitio y no resbala ----
  const plan = [];
  for (let i = 0; i < N; i++) {
    const T = []; const add = (a, c, d) => { for (let b = a; b < c - 1e-6; b += d) T.push([b, d]); };
    if (i === 6) { add(-2, 14, 1); add(14, 16, .5); add(16, 24, 1); add(24, 25, .5); add(25, 27, 1); add(27, 30, .5); add(30, 31, 1); add(31, 33, .5); add(33, 36.5, 1); }
    else { add(-2, 16, 1); add(16, 22, .5); add(22, 27, 1); add(27, 30, .5); T.push([30, .5], [31, .8]); add(32, 37, 1); }
    const F = [[], []], q = [0, 0, 0]; const dl = (hash(i + 3) - .5) * .05;
    T.forEach(([b, d], k) => {
      const f = k % 2, sg = f ? -1 : 1, m = b + d * .72; root(i, m, q);
      const st = .1 + .035 * win(b, 8, 16) + .05 * win(b, 22.5, 31) + .04 * win(b, 31.5, 36) + (i === 6 ? .03 : 0), dz = (hash(i * 7 + k) - .5) * .04 + (i === 6 ? 0 : win(b, 22.6, 27) * sg * -.05);
      const cy = Math.cos(q[2]), sy = Math.sin(q[2]), x = sg * st, yaw = q[2] + sg * (.12 + .16 * win(b, 23, 31)) + (hash(k * 3 + i) - .5) * .08;
      F[f].push({ b: b + dl * (b > 8 ? 1 : .4), sw: d * (b < 7.5 ? .62 : .58), h: b < 7.5 ? .055 : d < .7 ? .07 : i === 6 ? .13 : .1, walk: b < 7.5, x: q[0] + x * cy + dz * sy, z: q[1] - x * sy + dz * cy, yaw });
    });
    plan.push(F);
  }
  const foot = [{ x: 0, y: 0, z: 0, yaw: 0, a: 0, up: 0 }, { x: 0, y: 0, z: 0, yaw: 0, a: 0, up: 0 }];
  function feet(i, b) {
    for (let f = 0; f < 2; f++) {
      const L = plan[i][f], o = foot[f]; let k = 0; while (k < L.length - 1 && L[k + 1].b <= b) k++;
      const A = L[k], n = L[k + 1]; o.x = A.x; o.z = A.z; o.yaw = A.yaw; o.y = 0; o.a = 0; o.up = 0;
      if (n && b > n.b - n.sw) { const u = (b - n.b + n.sw) / n.sw, e = u * u * (3 - 2 * u); o.x = lerp(A.x, n.x, e); o.z = lerp(A.z, n.z, e); o.yaw = lerp(A.yaw, n.yaw, e); o.y = n.h * Math.sin(Math.PI * Math.pow(u, .85)); o.up = Math.sin(Math.PI * u); o.a = n.walk ? .5 * (1 - smooth(0, .55, u)) * smooth(0, .12, u) - .28 * smooth(.55, .85, u) * (1 - smooth(.93, 1, u)) : .45 * Math.sin(Math.PI * Math.pow(u, .7)); }
      else if (n) { const u = 1 - clamp((n.b - n.sw - b) / .22); o.a = n.walk ? .28 * u * u : .2 * u * u; }
    }
  }

  // ---- manos: objetivo = muñeca, dirección de dedos, palma y puño; se mezclan por pesos ----
  const H = [0, 1].map(() => ({ w: V(), f: V(), n: V(), curl: 0, k: 0, pole: V(), free: 0 }));
  const cq = Q(), tv = V(), tu = V(), tn = V(), rq = Q(), cb = new Float64Array(6);
  function grip(h, k, x, y, z, fx, fy, fz, nx, ny, nz, curl, px, py, pz, back) {        // en ejes de la caja
    if (k <= 0) return;
    qrot(tu, cq, fx, fy, fz); nrm(tu); qrot(tn, cq, nx, ny, nz); nrm(tn); qrot(tv, cq, x, y, z);
    for (let a = 0; a < 3; a++) { h.w[a] += k * (cb[a] + tv[a] - tu[a] * .075 - tn[a] * back); h.f[a] += k * tu[a]; h.n[a] += k * tn[a]; }
    qrot(tv, rq, px, py, pz); for (let a = 0; a < 3; a++) h.pole[a] += k * tv[a]; h.curl += k * curl; h.k += k;
  }
  const chest = Q(), sh = V();
  function free(h, k, sg, x, y, z, curl, px, py, pz, twist) {                          // en ejes del pecho, desde el hombro (x hacia fuera)
    if (k <= 0) return;
    qrot(tv, chest, sg * x, y, z); for (let a = 0; a < 3; a++) h.w[a] += k * (sh[a] + tv[a]);
    qrot(tv, chest, sg * px, py, pz); for (let a = 0; a < 3; a++) h.pole[a] += k * tv[a]; h.curl += k * curl; h.free += k; h.tw = (h.tw || 0) + k * twist; h.k += k;
  }

  // gestos del brazo libre: [x fuera, y, z delante, puño, codo x,y,z, giro]
  const mv = { x: 0, y: 0, z: 0, c: 0, px: 0, py: 0, pz: 0, t: 0 };
  function swing(b, amp, ph) { const s = Math.sin(b * Math.PI + ph); mv.x = .1; mv.y = -.5 + .07 * Math.abs(s) * amp; mv.z = .06 + .24 * s * amp; mv.c = .55; mv.px = .4; mv.py = -.2; mv.pz = -1; mv.t = 0; }
  function pump(b, ph) { const p = pul(b + ph, 1.2); mv.x = .2 + .03 * p; mv.y = -.2 + .26 * (1 - p); mv.z = .26 + .1 * p; mv.c = 1.35; mv.px = .8; mv.py = -1; mv.pz = -.35; mv.t = 0; }
  function wide(b, ph) { const s = Math.sin((b + ph) * Math.PI); mv.x = .47; mv.y = .1 * s - .02; mv.z = .1 + .06 * s; mv.c = .15; mv.px = .1; mv.py = -1; mv.pz = -.5; mv.t = 1.2; }
  function roof(b) { const p = pul(b, 1.1); mv.x = .16; mv.y = .32 + .14 * (1 - p); mv.z = .2; mv.c = .05; mv.px = 1; mv.py = -.6; mv.pz = .1; mv.t = 2.6; }
  function point(b, up) { const e = up; mv.x = lerp(.05, .3, e); mv.y = lerp(-.3, .46, e); mv.z = lerp(.25, .2, e); mv.c = .9; mv.px = .8; mv.py = -.7; mv.pz = -.3; mv.t = .5; }
  const put = (h, k, sg) => free(h, k, sg, mv.x, mv.y, mv.z, mv.c, mv.px, mv.py, mv.pz, mv.t);

  const pel = Q(), head = Q(), clv = Q(), tmp = Q(), yq = Q(), u1 = V(), v1 = V(), hg = V(), pp = V(), dd = V(), rt = [0, 0, 0], el = V(), e0 = V(), fw = V();
  const APEX = [.172, 1.484, .012];                                                   // punto del hombro que toca la caja (en reposo)
  function child(j, par, q) { qrot(tv, D[par], B[j][0] - B[par][0], B[j][1] - B[par][1], B[j][2] - B[par][2]); P[j][0] = P[par][0] + tv[0]; P[j][1] = P[par][1] + tv[1]; P[j][2] = P[par][2] + tv[2]; if (q) D[j].set(q); }
  let miss = 0;
  // dos huesos: S→T con la articulación hacia `pole`; deja u1,v1 (direcciones) y hg (bisagra)
  function ik(S, T, a, c, pole) {
    dd[0] = T[0] - S[0]; dd[1] = T[1] - S[1]; dd[2] = T[2] - S[2]; let d = Math.hypot(dd[0], dd[1], dd[2]); miss = Math.max(0, d - (a + c) * .998); nrm(dd); d = clamp(d, Math.abs(a - c) + .06, (a + c) * .998);
    const k = dt(pole, dd); pp[0] = pole[0] - dd[0] * k; pp[1] = pole[1] - dd[1] * k; pp[2] = pole[2] - dd[2] * k; nrm(pp);
    const m = (a * a - c * c + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - m * m));
    for (let q = 0; q < 3; q++) { el[q] = S[q] + dd[q] * m + pp[q] * h; u1[q] = (el[q] - S[q]) / a; v1[q] = S[q] + dd[q] * d - el[q]; }
    nrm(u1); nrm(v1); crs(hg, pp, dd); nrm(hg);
  }
  const sc = { pr: 0, pp: 0, py: 0, cr: 0, cp: 0, cy: 0, hr: 0, hp: 0, hy: 0, sx: 0, y: 0 };
  const debug = { hand: [0, 0], leg: [0, 0], apex: V() };

  function pose(i, t, out, off = 0) {
    const lead = i === 6, s = i % 2 ? -1 : 1, r = i >> 1, b = t / BEAT, jit = (hash(i * 5 + 1) - .5) * .07, bb = b + (b > 8 ? jit : jit * .5), amp = .85 + .3 * hash(i + 11);
    root(i, b, rt); feet(i, b); coffin(b, cb); euler(cq, cb[3], cb[5], cb[4]);
    const walk = win(b, -5, 7.4), gr = win(b, 8, 16), sp = win(b, 16.3, 21.8), cat = win(b, 22.8, 24, .3), cr = win(b, 24.1, 27), lo = win(b, 27.4, 30.4), hi = win(b, 31.3, 36.1, .25), end = smooth(36.4, 37, b);
    const wS = lead ? 0 : 1 - smooth(22.3, 22.65, b) + smooth(36.35, 36.7, b);
    const side2 = Math.sin(bb * Math.PI), p1 = pul(bb), p2 = pul(bb * 2), wt = foot[0].up - foot[1].up;                   // wt>0: el peso está en el derecho
    // torso
    const S = sc; S.sx = -wt * .035; S.pr = wt * 4.5 * rad * (walk * .6 + 1 - walk); S.py = Math.sin((bb + .5) * Math.PI) * 5 * rad; S.pp = 3 * rad;
    S.cr = -wt * 3 * rad; S.cp = 2 * rad; S.cy = -S.py * .8; S.hr = 0; S.hp = 0; S.hy = 0; S.y = kPel(b);
    if (!lead) {
      const keep = wS; S.cr = S.cr * (1 - keep * .75) - s * keep * 3.5 * rad; S.cy *= 1 - keep * .7;
      S.pp += (cat * 14 + cr * 8 + lo * 22 - hi * 4) * rad; S.cp += (cat * 20 + cr * (15 + 5 * p1) + lo * (30 + 5 * p2) - hi * 5) * rad; S.y -= cr * .05 * p1 + lo * .03 * p2 - hi * (.05 - .035 * p1);
      S.hr = -s * keep * 8 * rad + gr * 5 * rad * Math.sin(bb * Math.PI) * (1 - .5 * keep); S.hp = (5 * walk + gr * 9 * p1 + sp * 5 * p2 - lo * 6 - hi * 14 + cr * 6 * p1 - cat * 4) * rad;
      S.hy = -s * (sp * 12 + cr * 10) * rad + gr * 16 * rad * smooth(-.4, .4, Math.sin((bb - 8) * Math.PI / 2 + r * .7)) * (r === 1 ? -1 : 1) + s * lo * 25 * rad * Math.sin(bb * Math.PI / 2) - s * end * 14 * rad;
    } else {
      const lw = win(b, 24.2, 30.3), up = win(b, 31.3, 36.2); S.y = .865 - gr * .1 * p1 - sp * .08 * p1 - win(b, 22.6, 24.2, .25) * .2 - lw * (.17 + .05 * p1) - win(b, 30, 31, .25) * .16 - up * .08 * p1 - end * .02 - win(b, 7.3, 7.9, .25) * .16;
      S.cr = -wt * 7 * rad * (1 - walk) + gr * 7 * rad * Math.sin(bb * Math.PI); S.cp = (2 + gr * 7 * p1 + lw * 16 + win(b, 22.6, 24.2, .25) * 18 - up * 6 + win(b, 7.2, 8, .2) * 16 - win(b, 8.1, 9, .25) * 14) * rad; S.pp = (3 + lw * 8) * rad; S.cy = -S.py + gr * 9 * rad * Math.cos(bb * Math.PI); S.sx *= 1.7;
      S.hr = gr * 7 * rad * Math.sin(bb * Math.PI + .6) + sp * 8 * rad * Math.sin(bb * Math.PI); S.hp = (6 * walk + 11 * p1 * (1 - walk) - lw * 14 - up * 8 - win(b, 16, 22) * 8 + end * 10) * rad; S.hy = end * -.1;
    }
    const cy = Math.cos(rt[2]), sy = Math.sin(rt[2]);
    euler(pel, rt[2] + S.py, S.pr, S.pp); euler(chest, rt[2] + S.cy, S.cr, S.cp); euler(head, rt[2] + S.hy, S.hr, S.hp);
    const rx = rt[0] + S.sx * cy - Math.sin(S.cp) * .1 * sy, rz = rt[1] - S.sx * sy - Math.sin(S.cp) * .1 * cy;
    D[J.Pelvis].set(pel); P[J.Pelvis][0] = rx; P[J.Pelvis][1] = S.y; P[J.Pelvis][2] = rz;
    child(J.Spine, J.Pelvis, qlerp(tmp, pel, chest, .3)); child(J.Spine1, J.Spine, qlerp(tmp, pel, chest, .68)); child(J.Spine2, J.Spine1, chest);
    // clavículas: la del hombro cargado sube
    for (let k = 0; k < 2; k++) {
      const o = side[k], sg = o.sg, inner = !lead && sg === -s, lift = inner ? (wS * 5 + hi * 15) : hi * (lead ? 9 : 15); qset(clv, sg * lift * rad, 0, 0, 0, 1);
      child(o.cl, J.Spine2, qmul(tmp, chest, clv));
    }
    // el hombro toca la base de la caja: todo el cuerpo se cuelga de ese punto
    if (wS > 0) {
      const o = side[s > 0 ? 1 : 0], dip = win(b, 12, 15.6, .2) * .1 * Math.pow(pul((b - 12 - r) / 3), 6);
      qrot(tv, D[o.cl], o.sg * APEX[0] - B[o.cl][0], APEX[1] - B[o.cl][1], APEX[2] - B[o.cl][2]);
      const ax = P[o.cl][0] + tv[0], ay = P[o.cl][1] + tv[1], az = P[o.cl][2] + tv[2]; qrot(tv, cq, s * (EDGE[r] - .022), 0, ROW[r]);
      const ex = (cb[0] + tv[0] - ax) * wS, ey = (cb[1] + tv[1] - ay - dip) * wS, ez = (cb[2] + tv[2] - az) * wS;
      for (const j of [J.Pelvis, J.Spine, J.Spine1, J.Spine2, side[0].cl, side[1].cl]) { P[j][0] += ex; P[j][1] += ey; P[j][2] += ez; }
      debug.apex[0] = ex; debug.apex[1] = ey; debug.apex[2] = ez;
    }
    qlerp(tmp, chest, head, .45); child(J.Neck, J.Spine2, tmp); child(J.Head, J.Neck, head);

    // brazos
    qset(rq, rt[2], 0, 0, 1, 0);
    for (let k = 0; k < 2; k++) {
      const o = side[k], sg = o.sg, h = H[k], inner = sg === -s; child(o.ua, o.cl, null); sh.set(P[o.ua]);
      h.w.fill(0); h.f.fill(0); h.n.fill(0); h.pole.fill(0); h.curl = h.k = h.free = h.tw = 0;
      if (!lead) {
        const e = EDGE[r], z = ROW[r];
        const kCr = cr * smooth(23.0, 23.6, b), kOv = smooth(30.9, 31.3, b) * (1 - smooth(36.25, 36.6, b));
        if (inner) {
          const kLo = Math.max(0, smooth(22.35, 22.9, b) * (1 - smooth(30.9, 31.3, b)) - kCr), kSh = Math.max(0, 1 - kLo - kCr - kOv);
          grip(h, kSh, s * (e - .075), -.004, z + .235, -s * .72, 0, -.55, 0, 1, 0, .12, -s * .1, -.8, 1, .026);
          grip(h, kLo, s * (e + .062), .15, z + .04, -s * .1, -1, .12, -s, 0, 0, 1.45, s * .5, .1, -1, .022);
          grip(h, kCr, s * (e - .03), -.004, z + (s * sg > 0 ? .16 : -.16), -s, 0, .1, 0, 1, 0, .35, s * .3, -1, -.4, .026);
          grip(h, kOv, s * (e - .09), -.004, z - .1, -s * .35, 0, -1, 0, 1, 0, .08, s * .25, -.4, 1, .026);
        } else {
          const kF = Math.max(0, 1 - kCr - kOv);
          grip(h, kCr, s * (e - .03), -.004, z + .16, -s, 0, .1, 0, 1, 0, .35, s * .3, -1, -.4, .026);
          grip(h, kOv, s * (e - .02), -.004, z + .13, -s * .2, 0, -1, 0, 1, 0, .08, s * .8, -.4, .6, .026);
          if (kF > 0) {
            const up = win(b, 8, 12, .3), wv = win(b, 12, 16, .3), rest = Math.max(0, 1 - up - wv - sp - lo - end), al = r % 2 ? 1 : 0;
            swing(bb, .55 * walk + .9 * (1 - walk), (sg > 0 ? 0 : Math.PI)); put(h, rest * kF, sg);
            pump(bb, al * .5); put(h, up * kF, sg); wide(bb, r * .5); put(h, wv * kF, sg);
            wide(bb * .5, r * .3); mv.y += .12; mv.x -= .02; put(h, sp * kF, sg); swing(bb * 2, 1.1, sg > 0 ? 0 : Math.PI); mv.y += .1; put(h, lo * kF, sg);
            mv.x = .16; mv.y = -.42; mv.z = -.06; mv.c = .8; mv.px = 1; mv.py = 0; mv.pz = -.7; mv.t = -.6; put(h, end * kF, sg);
          }
        }
      } else {
        // maestro de ceremonias (bastón en la derecha)
        const R = k === 1, open = win(b, 8, 9, .22), roll = win(b, 9.1, 13.8, .3), tw = win(b, 14.1, 16, .3), pt = win(b, 16.4, 22.2, .3), dr = win(b, 22.6, 24.3, .25), cl = win(b, 24.6, 27, .3), dk = win(b, 27.3, 30.3, .3), rf = win(b, 31, 36.2, .3);
        const w = [walk * (1 - open), open, roll, tw, pt, dr, cl, dk, rf, end]; let sum = 0; for (const q of w) sum += q; w[0] += Math.max(0, 1 - sum); const kk = 1 / Math.max(1, sum);
        if (R) { const u = pul(b / 2, .8); mv.x = .16; mv.y = -.36 + .04 * u; mv.z = .24 + .05 * Math.sin(b * Math.PI); mv.c = 1.4; mv.px = .6; mv.py = -.4; mv.pz = -1; mv.t = 0; } else { mv.x = -.1; mv.y = -.17; mv.z = .2; mv.c = .5; mv.px = 1; mv.py = -.5; mv.pz = -.2; mv.t = .3; }
        put(h, w[0] * kk, sg);
        mv.x = .44; mv.y = .26; mv.z = .08; mv.c = R ? 1.4 : .05; mv.px = .2; mv.py = -1; mv.pz = -.4; mv.t = 1.8; put(h, w[1] * kk, sg);
        { const a = bb * TAU * .5 + k * Math.PI; mv.x = .12 + .1 * Math.cos(a); mv.y = -.1 + .16 * Math.sin(a); mv.z = .33 + .07 * Math.cos(a); mv.c = R ? 1.4 : .9; mv.px = 1; mv.py = -.6; mv.pz = -.2; mv.t = 0; put(h, w[2] * kk, sg); }
        mv.x = .3; mv.y = -.12; mv.z = .22; mv.c = R ? 1.4 : .2; mv.px = .8; mv.py = -.6; mv.pz = -.6; mv.t = .4; put(h, w[3] * kk, sg);
        { const e = .5 + .5 * Math.sin(clamp(Math.sin(bb * Math.PI + (R ? 0 : Math.PI)) * 1.7, -1, 1) * Math.PI / 2); point(bb, e); if (R) mv.c = 1.4; put(h, w[4] * kk, sg); }
        mv.x = .42; mv.y = -.18; mv.z = .2; mv.c = R ? 1.4 : .1; mv.px = .2; mv.py = 1; mv.pz = -.5; mv.t = .6; put(h, w[5] * kk, sg);
        { const a = pul(bb, 1.2); mv.x = .3 - .14 * a; mv.y = .08 + .1 * a; mv.z = .32; mv.c = R ? 1.4 : .1; mv.px = 1; mv.py = -.7; mv.pz = 0; mv.t = 1.5; put(h, w[6] * kk, sg); }
        swing(bb * 2, 1.15, k * Math.PI); mv.y += .16; if (R) mv.c = 1.4; put(h, w[7] * kk, sg); roof(bb); if (R) mv.c = 1.4; put(h, w[8] * kk, sg);
        if (R) { mv.x = .2; mv.y = -.38; mv.z = .22; mv.c = 1.4; mv.px = .8; mv.py = -.3; mv.pz = -.8; mv.t = 0; } else { mv.x = -.06; mv.y = .27; mv.z = .2; mv.c = .55; mv.px = 1; mv.py = -.3; mv.pz = .1; mv.t = 1; }       // se lleva la mano al ala del sombrero
        put(h, w[9] * kk, sg);
      }
      if (h.k > 1e-6) { for (let a = 0; a < 3; a++) h.w[a] /= h.k; h.curl /= h.k; h.tw /= h.k; h.free /= h.k; }
      nrm(h.pole); ik(sh, h.w, o.l1, o.l2, h.pole); debug.hand[k] = h.free < .02 ? miss : 0;
      qbasis(D[o.ua], o.u0, o.h0, u1, hg); child(o.fa, o.ua, null); qbasis(D[o.fa], o.v0, o.h0, v1, hg);
      // mano libre: sigue al antebrazo con un giro propio; mano que agarra: orientación de la caja
      qset(tmp, sg * h.tw, 0, v1[0], v1[1], v1[2]); qmul(tmp, tmp, D[o.fa]);
      if (h.free < .999) { nrm(h.f); const q = dt(h.n, h.f); for (let a = 0; a < 3; a++) h.n[a] -= h.f[a] * q; nrm(h.n); qbasis(clv, o.f0, o.n0, h.f, h.n); qlerp(tmp, clv, tmp, smooth(0, 1, h.free)); }
      // el antebrazo absorbe parte del giro de la muñeca
      qrot(e0, tmp, o.h0[0], o.h0[1], o.h0[2]); { const q = dt(e0, v1); for (let a = 0; a < 3; a++) e0[a] -= v1[a] * q; } if (Math.hypot(e0[0], e0[1], e0[2]) > .2) { nrm(e0); crs(fw, hg, e0); const an = Math.atan2(dt(fw, v1), dt(hg, e0)); qset(clv, clamp(an, -2.2, 2.2) * .55, 0, v1[0], v1[1], v1[2]); qmul(D[o.fa], clv, D[o.fa]); }
      child(o.ha, o.fa, tmp);
      for (let f = 0; f < 4; f++) { const c = h.curl * (1 + (f - 1.5) * .06), [a, d] = o.f[f]; qset(clv, -sg * c * .62, 0, o.kn[0], o.kn[1], o.kn[2]); child(a, o.ha, qmul(D[a], tmp, clv)); qset(clv, -sg * c * 1.5, 0, o.kn[0], o.kn[1], o.kn[2]); child(d, a, qmul(D[d], tmp, clv)); }
      qset(clv, sg * h.curl * .35, 0, o.f0[0], o.f0[1], o.f0[2]); child(o.th0, o.ha, qmul(D[o.th0], tmp, clv)); child(o.th1, o.th0, D[o.th0]);
    }

    // piernas
    for (let k = 0; k < 2; k++) {
      const o = side[k], F = foot[k]; child(o.th, J.Pelvis, null); let a = F.a;
      const c = Math.cos(F.yaw), q = Math.sin(F.yaw), tx = B[o.to][0] - B[o.fo][0], tz = B[o.to][2] - B[o.fo][2], hy = B[o.fo][1], L = (o.k1 + o.k2) * .996;
      for (let n = 0; n < 14; n++) {                                                   // si no llega, levanta el talón
        euler(yq, F.yaw, 0, a);
        if (a >= 0) { qrot(tv, yq, -tx, hy, -tz); e0[0] = F.x + tx * c + tz * q + tv[0]; e0[1] = F.y + tv[1]; e0[2] = F.z - tx * q + tz * c + tv[2]; } else { e0[0] = F.x; e0[1] = F.y + hy; e0[2] = F.z; }
        if (Math.hypot(e0[0] - P[o.th][0], e0[1] - P[o.th][1], e0[2] - P[o.th][2]) < L || a > .95) break; a = Math.max(a, 0) + .07;
      }
      const ky = rt[2] * .5 + F.yaw * .5 + o.sg * (.1 + .22 * (lo + cat)); fw[0] = Math.sin(ky); fw[1] = .1; fw[2] = Math.cos(ky);
      ik(P[o.th], e0, o.k1, o.k2, fw); debug.leg[k] = miss; qbasis(D[o.th], o.t0, o.g0, u1, hg); child(o.ca, o.th, null); qbasis(D[o.ca], o.s0, o.g0, v1, hg); child(o.fo, o.ca, yq);
      if (a > 0) { qset(yq, F.yaw, 0, 0, 1, 0); if (F.up > .05) { euler(tmp, F.yaw, 0, a); qlerp(yq, yq, tmp, F.up); } } child(o.to, o.fo, yq);
    }
    // piel
    if (out) for (let j = 0; j < nb; j++) { const q = D[j], o = off + j * 8; qrot(tv, q, B[j][0], B[j][1], B[j][2]); out[o] = q[0]; out[o + 1] = q[1]; out[o + 2] = q[2]; out[o + 3] = q[3]; out[o + 4] = P[j][0] - tv[0]; out[o + 5] = P[j][1] - tv[1]; out[o + 6] = P[j][2] - tv[2]; out[o + 7] = 0; }
    return debug;
  }
  return { pose, coffin, joints: J, D, P, bones: nb, side };
}
