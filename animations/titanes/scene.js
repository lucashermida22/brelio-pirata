import { $, esc, faceInner, loadImg, photoFor, quality } from '@kit';
import { boxerGeometry, faceGeometry, faceTexture, makeBoxer, mixPose, POSE } from '../ring/boxer.js';
import { buildFx, makeTrail } from '../ring/arena.js';
import { buildWorld, makeCables, makeGas, makeBolts, gearGeometry, capeMaterial, capeTexture, bladeGeometry, makeSlash, makeWeb, makeSwirl, PERCH, STREET } from './world.js';

// Todo va en compases de la canción (145 bpm). El silencio empieza en ~13,8 y el golpe cae en el 14.
const BAR = 1.6552, BEAT = BAR / 4, FLASH = 14 * BAR, HUSH = FLASH - .34;
const OPEN = 2, CLIMB = 8, OVER = 9.2;        // panorámica · trepan la muralla · asoman por arriba
const HIT = 1.35, SLOW = 1.7;                 // victoria (igual que en el ring): impacto y cámara lenta
// victoria, en compases desde el puñetazo: desenvainan · saltan · tres tajos grandes · la siega · el colosal (brazo, ojos, piernas y nuca) · vuelta
const at_ = (c) => HIT + c * BAR, RAID = at_(3.5), BIG = [6, 7, 8].map(at_), REAP = 8.75, RISE = 10.1, ARM = at_(12), EYE = at_(12.75), LEG = at_(13.5), LEG2 = at_(13.75), KB = at_(16), HOME = at_(18.5);
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;      // sin fogonazos para quien lo pide
const COLS = ['#c22330', '#2458c9', '#d29a22', '#1f8f55', '#7440c4', '#d9611c'];
// las mallas se esculpen a trozos para que la pantalla de carga no se congele
let prep = null;
export const warm = (T) => (prep = prep || (async () => { boxerGeometry(T, !quality().mob, 'scout'); for (let v = 0; v < 5; v++) { await new Promise((r) => setTimeout(r)); boxerGeometry(T, false, 'titan' + v); } })());

const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), seg = (t, a, d) => cl((t - a) / d);
const sm = (x) => x * x * (3 - 2 * x), eo = (x) => 1 - Math.pow(1 - x, 3), lerp = (a, b, k) => a + (b - a) * k;
const rnd = (i) => { const s = Math.sin(i * 78.233 + 4.1) * 43758.5453; return s - Math.floor(s); };
// curva suave y monótona por tramos: claves [x, y, x, y, …]
const curve = (...K) => { const n = K.length / 2, X = K.filter((_, i) => !(i % 2)), Y = K.filter((_, i) => i % 2), d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (x) => { if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; let i = 0; while (x > X[i + 1]) i++; const h = X[i + 1] - X[i], t = (x - X[i]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * Y[i] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * Y[i + 1] + (b - a) * h * m[i + 1]; }; };

// salpicadura sobre el objetivo de la cámara
function lensBlood(v) {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const g = c.getContext('2d'), R = (i) => rnd(i * 1.7 + v * 311);
  for (let i = 0; i < (v ? 46 : 26); i++) {
    const edge = R(i) < .72, a = R(i + 50) * 6.283, x = edge ? 640 + Math.cos(a) * (520 + R(i + 9) * 170) : R(i + 20) * 1280, y = edge ? 360 + Math.sin(a) * (290 + R(i + 5) * 120) : R(i + 30) * 720, r = (edge ? 14 + R(i + 70) ** 2 * 84 : 5 + R(i + 70) * 13) * (v ? 1.2 : 1);
    const gr = g.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r * 1.2); gr.addColorStop(0, '#c3141c'); gr.addColorStop(.55, '#870910'); gr.addColorStop(1, '#4c0408'); g.fillStyle = gr; g.beginPath();
    for (let k = 0; k <= 40; k++) { const q = k / 40 * 6.283, w = r * (1 + .16 * Math.sin(q * 3 + i) + .1 * Math.sin(q * 7 + i * 2)); g.lineTo(x + Math.cos(q) * w, y + Math.sin(q) * w); } g.fill();
    const n = 5 + R(i + 80) * 9 | 0; for (let k = 0; k < n; k++) { const q = R(i * 31 + k) * 6.283, d = r * (1.2 + R(i * 17 + k) * 1.5), z = r * (.05 + R(i * 7 + k) * .15); g.beginPath(); g.ellipse(x + Math.cos(q) * d, y + Math.sin(q) * d, z * 1.9, z, q, 0, 7); g.fill(); }
    if (r > 34) { const L = 50 + R(i + 90) * 190, w = r * .13; g.beginPath(); g.moveTo(x - w * 1.6, y + r * .5); g.quadraticCurveTo(x - w, y + r + L * .4, x - w, y + r + L); g.arc(x, y + r + L, w * 1.25, Math.PI, 0, true); g.quadraticCurveTo(x + w, y + r + L * .4, x + w * 1.6, y + r * .5); g.fill(); }
  }
  return c;
}

export async function playTitans(X) {
  const { win } = X, layer = $('#vsLayer'), fx = $('#vsFx');
  const all = win ? (X.opts.all || X.teams) : X.teams, wi = win ? Math.max(0, X.opts.winIdx ?? 0) : -1, n = all.length, cols = all.map((t, i) => COLS[i] || t.bar || '#888888');
  const people = all.flatMap((t, ti) => t.members.map((m, k) => ({ m, k, ti, n: t.members.length })));
  const [imgs] = await Promise.all([Promise.all(people.map((p) => loadImg(photoFor(p.m.name)))), document.fonts?.load('800 40px Cinzel').catch(() => {})]);
  if (!X.isOpen()) return;
  const g = await X.three({ clear: 0x1a0806, fov: 40, tone: 'aces_filmic', exposure: 1.08, env: true, envIntensity: .25, ao: false,
    bloom: { intensity: .8, radius: .74, threshold: .9, smoothing: .3 }, vignette: { offset: .26, darkness: .66 }, ca: .0009, grain: .07 });
  if (!g) return X.fallback('kawaii');
  if (!X.isOpen()) return;
  const { T, scene, cam, tex, q } = g, v3 = (x, y, z) => new T.Vector3(x, y, z), un = (v) => ({ value: v });
  await warm(T); if (!X.isOpen()) return;
  cam.far = 900; cam.updateProjectionMatrix();
  const S = X.kit.synth(); S && X.onClose(() => S.close());
  const U = { time: un(0), dust: un(0), light: un(1), hype: un(0), px: un(800), blaze: un(0), star: un(0), lines: un(0), ink: un(0), conf: un(-1) };
  const W = buildWorld(g, U, win), F = buildFx(g, U);
  F.blaze.material.uniforms.uC1.value.set('#ffd873'); F.blaze.material.uniforms.uC2.value.set('#e2501a'); F.blaze.material.uniforms.uC3.value.set('#2a0805');

  // ---- luces: sol bajo detrás de los titanes y una luz cálida que sigue a la acción ----
  const hemi = new T.HemisphereLight(0xe08a62, 0x3d2018, .75); scene.add(hemi);
  const key = new T.DirectionalLight(0xffd9b0, 2.5); key.castShadow = true; key.shadow.mapSize.set(q.shadow, q.shadow); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60 }); key.shadow.bias = -.0006; key.shadow.normalBias = .025; key.shadow.radius = 4; scene.add(key, key.target);
  const sun = new T.DirectionalLight(0xff7a2e, 4.6); sun.position.set(6, 16, -60); scene.add(sun, sun.target);
  const boom = new T.PointLight(0xffd070, 0, 0, 1.1); scene.add(boom);

  // ---- escuadrones ----
  const geo = boxerGeometry(T, !q.mob, 'scout'), fgeo = faceGeometry(T), gear = gearGeometry(T), std = (o) => new T.MeshStandardMaterial(o), vc = (o) => std({ vertexColors: true, ...o });
  const leather = vc({ color: 0x3b2114, roughness: .5 }), cloth = vc({ color: 0xd9cfbb, roughness: .85 }), coat = vc({ color: 0x8a5a33, roughness: .7 }), metal = std({ color: 0x74787f, metalness: .85, roughness: .32 });
  const hoods = cols.map((c) => vc({ color: c, roughness: .8 })), capeT = cols.map((c) => tex(capeTexture(c))), cg = new T.PlaneGeometry(1, 1, 14, 18);
  const ang = (ti) => (n <= 2 ? (ti ? 0 : Math.PI) : Math.PI + ti * Math.PI / (n - 1));
  const nk = g.W / g.H < .9 ? .5 : 1;      // en vertical trepan más juntos, para que quepan
  const B = people.map((p, i) => {
    const { map, skin } = faceTexture(p.m.name, imgs[i], tex);
    const b = makeBoxer(T, geo, [vc({ color: skin, roughness: .5 }), hoods[p.ti], leather, cloth, coat], std({ map, roughness: .6, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .2 }), fgeo); scene.add(b.root);
    const gm = new T.Mesh(gear, metal); gm.castShadow = true; gm.position.y = .03; b.bones.hips.add(gm);
    const cape = capeMaterial(T, capeT[p.ti], U.time), cm = new T.Mesh(cg, cape.m); cm.frustumCulled = false; cm.position.set(0, .235, -.135); b.bones.chest.add(cm);
    const a = ang(p.ti), out = v3(Math.cos(a), 0, Math.sin(a)), side = v3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(p.ti === 0 ? -1 : 1), front = Math.abs(out.x) > .5;
    const r = Math.ceil(p.k / 2), sg = p.k === 0 ? 0 : (p.k % 2 ? -1 : 1), sc = n > 2 ? .62 : 1;
    const sr = (n > 2 ? 1.15 : .86) + r * .62 + (sg > 0 ? .18 : 0), ss = sg * (.35 + r * .5) * sc, sy = Math.max(.35, 1.05 + (sg < 0 ? .25 + r * .42 : sg > 0 ? -.12 - r * .17 : 0));
    const slot = out.clone().multiplyScalar(sr).addScaledVector(side, ss); slot.y = sy;
    const ld = r * .09 + (sg > 0 ? .04 : 0), sp = sg * r * 1.25;
    // de la muralla al choque, en compases
    const G = { r: curve(8, (10 + r) * nk, 8.8, (9 + r) * nk, OVER + .15, (7.6 + r * .8) * nk, 10.4, Math.max(sr + 3, (6.2 + r * .6) * nk), 11.3, sr + 2.9, 13.2, sr + .95, 13.74, sr + .05, 14, sr),
      s: curve(8, sp * 1.2, 9.4, sp, 10.6, ss * 1.8, 13, ss), y: curve(8, -19, 8.8, -8 - r, OVER + .15, 3.2 + r * .3, 10.35, 5.0 + r * .35, 11.3, sy + 1.6, 13.2, sy + .3, 13.74, sy + .02, 14, sy), z: curve(8, 7.6, 8.9, 7.2, OVER + .2, 5.2, 10.5, 2.2, 11.5, 0) };
    return { ...p, ...b, out, side, slot, sr, ss, r, sg, ld, G, front, cape, sgn: p.ti % 2 ? 1 : -1, id: i, yaw: Math.atan2(-out.x, -out.z), buf: new Float32Array(POSE.sit.length), buf2: new Float32Array(POSE.sit.length), fist3: v3(), vel: v3(),
      trail: makeTrail(T, scene, new T.Color(cols[p.ti]).lerp(new T.Color('#ffcf70'), .45), 18), hipL: v3(), hipR: v3() };
  });
  const steelM = std({ color: 0xe4e9f0, metalness: .75, roughness: .2, emissive: 0xffd9a8, emissiveIntensity: .12 }), bladeG = win ? bladeGeometry(T) : null;
  if (win) B.filter((b) => b.ti === wi).forEach((b) => { b.blades = [['haL', 1], ['haR', -1]].map(([h, sd]) => { const m = new T.Mesh(bladeG, steelM); m.position.set(sd * .085, 0, .0); m.rotation.y = sd * .35; m.castShadow = true; b.bones[h].add(m); return m; }); b.tipT = [0, 1].map(() => makeTrail(T, scene, '#79cdff', 34, .2)); });
  const stage0 = B.filter((b) => b.k === 0), D = (CLIMB - OPEN) / n, t0 = (ti) => OPEN + ti * D;
  // vuelo por la calle: f = −… en la azotea · 0 salta · 1 llega al final
  const Fx = curve(0, PERCH.x, .12, 62.5, .5, 42, 1, 14), Fy = curve(0, PERCH.y, .08, PERCH.y + 2.6, .3, -22.5, .5, -12.5, .74, -23.5, 1, -11), Fk = .3;
  const flyF = (b, beta) => ((beta - t0(b.ti)) / D - Fk) / (1 - Fk) - b.ld * .55;
  function place(b, t, o) {
    const beta = t / BAR;
    if (beta < CLIMB) { const f = flyF(b, beta), k = sm(seg(f, 0, .22)), z0 = (b.k - (b.n - 1) / 2) * Math.min(1.05, 7 / b.n); const w = f * 12 + b.k * 2.1, A = k * (b.k ? 1.15 + b.r * .55 : .9); return o.set(b.sgn * Fx(f), Fy(f) + k * .7 + Math.sin(w) * A, STREET + lerp(z0, Math.cos(w) * A * 1.25, k)); }
    const x = beta < 13.3 ? beta - b.ld * (1 - seg(beta, 11, 2.2)) : beta;
    o.copy(b.out).multiplyScalar(b.G.r(x)).addScaledVector(b.side, b.G.s(x)); o.y = b.G.y(x); if (b.front) o.z += b.G.z(x); return o;
  }

  const K = v3(), tmp = v3(), tmp2 = v3(), va = v3(), vb = v3();
  function hold(b, live) {      // el instante congelado
    b.root.position.copy(b.slot); b.root.position.y += live; b.root.rotation.y = b.yaw; b.pivot.rotation.set(.16 + (b.k % 3 - 1) * .08, 0, (b.k % 2 ? 1 : -1) * (b.k ? .08 : 0));
    b.buf.set(POSE.freeze); b.buf[24] += (rnd(b.id) - .5) * .5; b.buf[30] += (rnd(b.id + 9) - .5) * .4;
  }
  const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function actIntro(b, t) {
    const beta = t / BAR; b.lookW = .45; b.nod = 0; b.inner.rotation.y = 0; b.roll = 0;
    if (t >= FLASH) { hold(b, Math.sin((t - FLASH) * .7 + b.id * 1.3) * .035); b.cape.wind.value = .55; return; }
    place(b, t, b.root.position); place(b, t - .04, va); place(b, t + .04, vb); b.vel.subVectors(vb, va).multiplyScalar(12.5);
    const hs = Math.hypot(b.vel.x, b.vel.z), sp = b.vel.length(), f = beta < CLIMB ? flyF(b, beta) : 9;
    if (f < .02) {               // en la azotea, listos para saltar
      const k = (beta - t0(b.ti)) / D / Fk, duck = sm(seg(k, .68, .28)); b.root.rotation.y = -b.sgn * Math.PI / 2; b.pivot.rotation.set(0, 0, 0);
      mixPose(POSE.perch, POSE.crouch, duck, b.buf); b.buf[5] += Math.sin(t * 2.3 + b.id) * .03; b.nod = .25 - .3 * sm(seg(k, .05, .35)); b.cape.wind.value = .28; b.lookW = .4; return;
    }
    // orientación por la velocidad; al final, de frente al rival
    const face = beta < CLIMB ? 0 : sm(seg(beta, 10.4, .9)), yv = hs > .4 ? Math.atan2(b.vel.x, b.vel.z) : b.yaw, turn = Math.sin(t * 2.6 + b.id * 1.9);
    b.root.rotation.y = beta >= CLIMB ? b.yaw + wrapA((hs > 1 && beta < 10.4 ? yv : b.yaw) - b.yaw) * (1 - face) * .5 : yv;
    const lean = cl(hs / 14) * .95 - cl(b.vel.y / 20, -.5, .3) * .8; b.pivot.rotation.set(lerp(lean, .0, face), 0, lerp(turn * .42, (b.k % 2 ? 1 : -1) * (b.k ? .08 : 0), face));
    mixPose(POSE.crouch, POSE.fly, sm(seg(f, 0, .06)), b.buf); if (beta >= CLIMB) b.buf.set(POSE.fly);
    b.buf[24] += Math.sin(t * 3 + b.id) * .16; b.buf[30] += Math.cos(t * 2.7 + b.id * 2) * .16;
    if (beta > 10.5) { mixPose(b.buf, POSE.leap, sm(seg(beta, 10.6 + b.k * .05, .7)), b.buf2); mixPose(b.buf2, POSE.freeze, sm(seg(beta, 13.2, .54)), b.buf); b.buf[24] += (rnd(b.id) - .5) * .5 * face; b.buf[30] += (rnd(b.id + 9) - .5) * .4 * face; b.pivot.rotation.x = lerp(b.pivot.rotation.x, .16 + (b.k % 3 - 1) * .08, sm(seg(beta, 13.2, .54))); }
    // mortal al saltar, toneles por la calle, doble mortal al coronar la muralla y tirabuzón antes de cargar el puño
    { const d = b.k % 2 ? -1 : 1, bump = (x, a, w) => { const q = seg(x, a, w); return q > 0 && q < 1 ? Math.sin(q * Math.PI) : 0; }; let flip = 0, twist = 0, tuck = 0, open = 0;
      if (beta < CLIMB) { flip = sm(seg(f, .03, .19)); tuck = bump(f, .03, .19); twist = d * (sm(seg(f, .36, .15)) + 2 * sm(seg(f, .64, .24))); open = Math.max(bump(f, .36, .15), bump(f, .64, .24)); }
      else { const o = OVER - .12 + b.k * .035; twist = d * (2 * sm(seg(beta, 8.25 + b.ld, .6)) + sm(seg(beta, 10.42 + b.ld, .55))); flip = -2 * sm(seg(beta, o, .95)); tuck = bump(beta, o, .95); open = Math.max(bump(beta, 8.25 + b.ld, .6), bump(beta, 10.42 + b.ld, .55)); }
      b.pivot.rotation.x += flip * Math.PI * 2; b.inner.rotation.y = twist * Math.PI * 2; b.roll = Math.max(open, tuck);
      if (tuck > .01) { mixPose(b.buf, POSE.crouch, tuck * .85, b.buf2); b.buf.set(b.buf2); } if (open > .01) { mixPose(b.buf, POSE.spin, open * .8, b.buf2); b.buf.set(b.buf2); } }
    b.cape.wind.value = t > HUSH ? .55 : cl(.35 + sp / 16, 0, 1); b.lookW = lerp(.3, .5, face) * (1 - b.roll * .8);
  }

  // cables: devuelve cuánto está desplegado cada uno y deja el anclaje en `o`
  function cable(b, sd, t, o) {
    const beta = t / BAR;
    if (win && t > RAID - .3) {      // enganchados a los titanes y, al volver, a las almenas
      if (b.ti !== wi) return 0; const u = rtime(t), k = b.kills.find((c) => c.t > u - .02) || (b.kills.length ? null : kills[b.k % 6]);
      if (k && u < k.t + .02) { const pv = b.kills[b.kills.indexOf(k) - 1], from = pv ? pv.t + .12 : RAID - .25; o.copy(k.o.neck); o.x += sd * 3.4 * k.o.sc / 29; o.y -= 1.2; o.z += .8; return seg(u, from, .14) * (1 - seg(u, k.t - .16, .1)); }
      const H = line(b); o.set(H.x + sd * 1.3, .9, -4.4); return seg(u, HOME - 1, .15) * (1 - seg(u, HOME - .25, .15));
    }
    if (win) { o.copy(b.out).multiplyScalar(-(5 + b.r * .5)).addScaledVector(b.side, b.ss * .6 + sd * .7); o.y = .1; return 1 - seg(t, HIT - .4, .16); }
    if (beta < CLIMB) {
      const f = flyF(b, beta); if (f < -.09) return 0; const L = .19, p = f / L + (sd > 0 ? .5 : 0), m = Math.floor(p), r = p - m, fa = (m + 1.35 - (sd > 0 ? .5 : 0)) * L;
      o.set(b.sgn * Fx(Math.max(.16, fa)), -9.5 - rnd(m * 7 + b.id) * 2.5, STREET + sd * b.sgn * 7.1); return f < 0 ? seg(f, -.09, .05) : f < L * (sd > 0 ? .5 : 1) ? 1 - seg(r, .84, .16) : r < .12 ? r / .12 : 1 - seg(r, .84, .16);
    }
    if (beta < 10.2) { o.copy(b.out).multiplyScalar(b.front ? (7.4 + b.r * .6) * nk : 4.5).addScaledVector(b.side, (b.front ? 0 : b.sg * b.r * 1.1) + sd * .55); if (b.front) { o.x += sd * .6; o.z = 4.8; } o.y = .12; return 1 - seg(beta, 9.45, .14); }
    o.copy(b.out).multiplyScalar(-(5 + b.r * .5)).addScaledVector(b.side, b.ss * .6 + sd * .7); o.y = .1; return seg(beta, 10.55 + b.ld, .1);
  }

  const shots = []; if (!win) {
    const ft = (b, f) => (t0(b.ti) + D * (Fk + (1 - Fk) * (f + b.ld * .55))) * BAR, L = .19;
    B.forEach((b) => { [1, -1].forEach((sd) => { const h = sd > 0 ? .5 : 0; [-.09, ...[0, 1, 2, 3, 4, 5].map((m) => (m - h) * L)].forEach((f, i) => { if (f > .9 || (i && f < .02)) return; const a = ft(b, f), z = ft(b, f + (i ? .12 * L : .05)); shots.push({ b, sd, t: a, hit: z, at: v3() }); });
      const a = (10.55 + b.ld) * BAR; shots.push({ b, sd, t: a, hit: a + .1 * BAR, at: v3() }); }); });
    shots.sort((a, b) => a.t - b.t); shots.forEach((s) => { cable(s.b, s.sd, s.hit + .01, s.at); s.from = place(s.b, s.t, v3()); s.from.y += .98; s.from.z += s.sd * .22; });
  }

  // ---- victoria: mismo golpe que en el ring, pero sobre la muralla ----
  const E3 = v3(), E4 = v3();
  const warp = (t) => { const x = t - HIT; if (x < 0) return x; if (x < SLOW) return x * .05; const y = x - SLOW; return SLOW * .05 + (y < .5 ? .05 * y + .95 * y * y : .05 * .5 + .95 * .25 + (y - .5)); };
  const wTeam = B.filter((b) => b.ti === wi), losers = B.filter((b) => b.ti !== wi);
  if (win) {
    const p = v3(), h = v3(), camP = v3(0, 2, 6);
    losers.forEach((b) => { hold(b, 0); b.pose(b.buf); b.look(camP, .3); b.headPos(b.h0 = v3()); });
    wTeam.forEach((b, i) => { hold(b, 0); b.pose(POSE.strike); b.root.updateMatrixWorld(true); b.fist(-1, p); const L = losers.length ? losers[i % losers.length] : null; b.target = L; if (L && !L.by) { L.by = b; L.order = i; }
      b.adv = L ? h.copy(L.h0).sub(p).addScaledVector(b.out, .2).clone() : b.out.clone().multiplyScalar(-.4); b.adv.y -= i >= losers.length ? .35 : .02; b.late = i ? .07 + (i % 4) * .09 : 0; });
    losers.forEach((b, i) => { if (!b.by) { b.by = wTeam[i % wTeam.length]; b.order = i; } b.late = b.order ? .07 + (b.order % 4) * .09 : 0; b.fly = b.out.clone().addScaledVector(b.side, (rnd(b.id + 3) - .5) * .5).normalize(); });
  }
  const line = (b) => ({ x: (b.k - (b.n - 1) / 2) * Math.min(1.12, 6 / b.n), z: b.n > 1 ? .35 - Math.abs(b.k - (b.n - 1) / 2) * .16 : .3 });
  // ---- asalto a los titanes: cada uno tiene su ruta de nuca en nuca, con los tajos a compás ----
  const P_ = {}, cuts = [];
  const wStop = 12 * BAR + RAID - HIT - SLOW, kills = [], KILL1 = BIG[0], post = (b) => ({ x: (b.k - (b.n - 1) / 2) * Math.min(1.5, 7 / b.n), z: -2.7 });
  // cada tajo grande congela el golpe, sigue a cámara lenta y luego recupera el tiempo perdido
  const rt = curve(0, 0, ...BIG.flatMap((k) => [k - .32, k - .32, k, k, k + .3, k + .03, k + .78, k + .34, k + 1.2, k + 1.2]), ...[ARM, EYE, LEG2].flatMap((k) => [k - .2, k - .2, k, k, k + .26, k + .025, k + .62, k + .26, k + .95, k + .95]), KB - .5, KB - .5, KB - .16, KB - .3, KB + .02, KB, KB + .42, KB + .04, KB + 1.3, KB + .5, KB + 2.6, KB + 2.2, KB + 3.4, KB + 3.4, 90, 90), rtime = (t) => (t < BIG[0] - .4 || t > KB + 3.4 ? t : rt(t));
  if (win) {
    W.march(wStop, BAR); W.giants.forEach((b) => { b.root.updateMatrixWorld(true); b.bones.neck.localToWorld(b.neck = v3(0, .075, 0)); });
    const front = W.giants.filter((b) => b.row === 0).sort((a, b) => Math.abs(a.x) - Math.abs(b.x)), back = W.giants.filter((b) => b.row).sort((a, b) => a.x - b.x);
    // puntos del colosal en cada momento de la pelea
    const see = v3(0, 20, -40), at2 = (st, n, x, y, z) => { W.bossPose({ ...st, eye: see }); W.boss.root.updateMatrixWorld(true); return W.bossPoint(n, x, y, z, v3()); };
    P_.elbow = at2({ up: 1, go: .8 }, 'faR', 0, 0, 0); P_.arm = W.forearm(); P_.eyes = at2({}, 'head', 0, .185, .16); P_.ankL = at2({}, 'ftL', 0, .06, .02); P_.ankR = at2({}, 'ftR', 0, .06, .02); W.boss.neck = at2({ kneel: 1 }, 'neck', 0, .075, 0); W.boss.root.visible = false;
    front.forEach((o, i) => kills.push({ o, t: i < 3 ? BIG[i] : at_(REAP + (i - 3) * .375), big: i < 3, b: wTeam[i % wTeam.length], sx: o.x < 0 ? -1 : 1 }));
    back.forEach((o, i) => kills.push({ o, t: at_(REAP + .125 + i * .15), b: null, sx: i % 2 ? 1 : -1 }));
    const boss = { o: W.boss, t: KB, b: null, sx: 1, big: true, boss: true }; kills.push(boss);
    const part = (t, p, big, dir) => ({ o: { neck: p.clone(), sc: 34 }, t, b: null, sx: 1, big, part: true, dir }), parts = [part(ARM, P_.elbow, true, [.5, .5, .7]), part(EYE, P_.eyes, true, [0, .25, 1]), part(LEG, P_.ankL, false, [.5, .6, .6]), part(LEG2, P_.ankR, true, [-.5, .6, .6])]; cuts.push(...kills, ...parts);
    const M = q.mob ? .4 : 1;
    cuts.forEach((k) => { const z = k.o.sc / 29; if (k.big) k.web = makeWeb(T, scene); k.fx = [makeSlash(T, scene), ...(k.boss ? [makeSlash(T, scene), makeSlash(T, scene)] : [])]; k.fx.forEach((f, i) => { f.d.value = i % 2 ? -k.sx : k.sx; });
      k.steam = F.burst(q.mob ? 22 : 46, { color: '#e8a88a', speed: 13 * z, up: 9 * z, grav: -.5, drag: 1, size: 5 * z, add: false, life: 3.4, floor: -40 });
      k.jet = F.burst(Math.round((k.boss ? 1500 : k.big ? 420 : 150) * M), { color: '#6e0409', speed: (k.boss ? 34 : 24), up: 9, grav: 13, drag: .55, size: k.boss ? 1.9 : k.part ? 1.7 : k.big ? 1.2 : 1.25, cone: .82, add: false, solid: true, life: 3.2, emit: k.boss ? 2.6 : 1.7, floor: -40 }); k.jet.d.value.set(...(k.dir || [0, 1, 0]));      // surtidor del muñón
      k.gush = F.burst(Math.round((k.boss ? 1100 : k.big ? 320 : 110) * M), { color: '#7d060c', speed: 21 * z, up: 4, grav: 10, drag: 1.3, size: k.boss ? 1.5 : k.part ? 1.4 : k.big ? 1.1 : 1.15, flat: .72, add: false, solid: true, life: 1.9, floor: -40 }); });      // abanico del tajo
    wTeam.forEach((b) => {
      const P = post(b), H = line(b), pts = [[RAID, P.x, 0, P.z], [RAID + .5, P.x * 2.2, 9 + b.r * 2, -13]], mine = kills.filter((k) => k.b === b).sort((a, c) => a.t - c.t); b.kills = mine;
      if (!mine.length) { const k = kills[b.k % 6]; pts.push([KILL1, k.o.neck.x + b.sg * 9, k.o.neck.y + 7, k.o.neck.z + 8], [KILL1 + 1.5, -k.o.neck.x, 17, -40]); }
      else if (mine[0].t > RAID + 3) pts.push([RAID + 1.6, mine[0].o.neck.x * .8 + b.sg * 6, 19 + b.r * 2, -30], [mine[0].t - 1.1, mine[0].o.neck.x + mine[0].sx * 13, 17, -36]);
      const lone = mine.slice(); b.kills = [...mine, ...parts, boss];
      lone.forEach((k, i) => { const N = k.o.neck, prev = i ? mine[i - 1].t : RAID, gap = k.t - prev, s1 = k.sx, w = Math.min(1, gap / 1.2);
        if (gap > .8) pts.push([k.t - Math.min(.95, gap * .5), N.x + s1 * 8, N.y + 5, N.z + 13]);
        pts.push([k.t - .3 * w, N.x + s1 * 7.5, N.y + 1.5, N.z - 3.5], [k.t, N.x + s1 * .4, N.y - 1.25, N.z - 3.3], [k.t + .3 * w, N.x - s1 * 7.5, N.y + 2, N.z - 2]); });
      // el colosal: suben en espiral y se cruzan en aspa delante de su garganta
      const Z = W.boss.neck, e = b.k % 2 ? 1 : -1, j = b.r * 1.3, lag = Math.min(.24, b.k * .05), A = P_.elbow, E = P_.eyes, L = P_.ankL, R = P_.ankR, q = (t, p, x, y, z) => pts.push([t + lag, p.x + x, p.y + y + (b.k % 3) * .9, p.z + z + j]);
      pts.push([at_(RISE + .35), H.x * 5, 15 + b.r * 2, -22], [at_(10.95), e * (9 + j), 16 + j, -42]);
      q(at_(11.5), A, -13, 9, 20); q(ARM - .28, A, -9, 5, 6); q(ARM, A, 0, 2.6, 1.5); q(ARM + .28, A, 9, 4, 5); q(EYE - .32, E, -15, -4, 9); q(EYE, E, 0, -1.2, 5.6); q(EYE + .32, E, 15, 3, 8);
      q(LEG - .45, L, 15, 26, 16); q(LEG - .14, L, 7, 3, 7); q(LEG, L, 0, .5, 4.6); q(LEG2, R, 0, .5, 4.6); q(LEG2 + .35, R, -12, 6, 7);
      pts.push([at_(14.3), -15 - j, 34 + j, -72], [at_(14.7), -5 + e * j * .7, 58 + j * .5, Z.z - 6], [at_(15.25), e * j * .7, 61 + j * .5, Z.z - 9], [KB - .34, -e * (15 + j), Z.y + 11, Z.z - 15], [KB, e * (.5 + j * .4), Z.y - 1.1 + (b.k % 3 - 1) * .9, Z.z - 5.4 - b.r * .4], [KB + .34, e * (17 + j), Z.y - 3 + j, Z.z - 14], [KB + 1.3, e * (22 + j), Z.y + 14, -76]);
      pts.push([HOME - .95, H.x * 3, 15, -24], [HOME - .4, H.x * 1.4, 6.5, -6], [HOME, H.x, 0, H.z]); pts.sort((a, c) => a[0] - c[0]);
      const K_ = pts.filter((p, i) => !i || p[0] - pts[i - 1][0] > .04); b.path = [1, 2, 3].map((c) => curve(...K_.flatMap((p) => [p[0], p[c]])));
    });
  }
  const raidPos = (b, t, o) => o.set(b.path[0](t), b.path[1](t), b.path[2](t));
  function actRaid(b, tr) {      // vuelo, giro con las cuchillas abiertas en cada nuca y aterrizaje
    const t = rtime(tr); raidPos(b, t, b.root.position); raidPos(b, t - .03, va); raidPos(b, t + .03, vb); b.vel.subVectors(vb, va).multiplyScalar(16.6);
    const hs = Math.hypot(b.vel.x, b.vel.z), end = sm(seg(t, HOME - .5, .45)), k = b.kills.reduce((m, c) => Math.max(m, 1 - Math.abs(t - c.t) / .3), 0), sp = sm(cl(k * 1.6));
    b.root.rotation.y = lerp(hs > .3 ? Math.atan2(b.vel.x, b.vel.z) : Math.PI, 0, end); if (hs > .3) b.yaw0 = b.root.rotation.y;
    b.pivot.rotation.set(lerp(lerp(cl(hs / 16) * .9 - cl(b.vel.y / 26, -.4, .4), 1.35, sp), 0, end), 0, 0); b.inner.rotation.y = sp * t * 26;
    mixPose(POSE.crouch, POSE.fly, sm(seg(t, RAID, .22)), b.buf); mixPose(b.buf, POSE.spin, sp, b.buf2);
    const land = sm(seg(t, HOME - .22, .22)), up = sm(seg(t, HOME + .5, .55)); mixPose(b.buf2, POSE.land, land, b.buf); mixPose(b.buf, [POSE.win0, POSE.win1, POSE.win2][b.k % 3], up, b.buf2); b.buf.set(b.buf2);
    b.cape.wind.value = lerp(1, .42, land); b.lookW = lerp(.3, .55, end); b.nod = -.1 * up;
  }
  function actWin(b, t) {
    const s = warp(t) - b.late, won = b.ti === wi, R = -.17; hold(b, Math.sin(t * .8 + b.id * 1.3) * .03 * (1 - seg(t, HIT - .3, .2))); b.lookW = .5; b.nod = 0; b.cape.wind.value = .5;
    b.inner.rotation.y = 0; if (won && t >= RAID) return actRaid(b, t);
    if (won) {
      const k = sm(seg(s, R, .17)); mixPose(b.buf, POSE.strike, k, b.buf2); b.buf.set(b.buf2); b.root.position.addScaledVector(b.adv, eo(seg(s, R, .17)));
      if (s > .1) {
        const f = s - .1, y0 = b.root.position.y, tl = Math.sqrt(y0 / 4.6); b.root.position.y = Math.max(0, y0 - 4.6 * f * f);
        const la = sm(seg(f, tl - .22, .24)), P = post(b), turn = sm(seg(f, tl + .3, .45)), pose = POSE.sword;
        mixPose(b.buf, POSE.land, la, b.buf2); mixPose(b.buf2, pose, turn, b.buf); b.pivot.rotation.x *= 1 - la; b.pivot.rotation.z *= 1 - la;
        const go = sm(seg(f, tl - .3, 1.3)); b.root.position.x = lerp(b.root.position.x, P.x, go); b.root.position.z = lerp(b.root.position.z, P.z, go); b.root.rotation.y = b.yaw + wrapA(Math.PI - b.yaw) * turn; const duck = sm(seg(t, RAID - .4, .36)); if (duck) { mixPose(b.buf, POSE.crouch, duck, b.buf2); b.buf.set(b.buf2); }
        b.cape.wind.value = lerp(.75, .42, la); b.nod = -.25 * turn; b.lookW = .5 * (1 - turn);
      }
    } else if (s > 0) {
      mixPose(b.buf, POSE.hit, eo(seg(s, 0, .1)), b.buf2); const x0 = Math.hypot(b.slot.x, b.slot.z), k = seg(s, 0, .62), y0 = b.root.position.y, end = 2.9 + rnd(b.id) * .6, e = 1 - Math.pow(1 - k, 1.7); b.root.position.addScaledVector(b.fly, (end - x0) * e);
      const T1 = .78, d = seg(s, 0, T1), ly = -.78; b.root.position.y = s < T1 ? lerp(y0, ly, d * d) + Math.sin(d * Math.PI) * .75 : ly + Math.abs(Math.sin(seg(s, T1, .45) * Math.PI)) * .16;
      const flips = b.order !== 0 && b.id % 3 === 1 ? 1 : 0; b.pivot.rotation.set(lerp(b.pivot.rotation.x, -Math.PI / 2 - flips * Math.PI * 2, Math.pow(d, .9)), 0, Math.sin(d * Math.PI) * .4 * (b.id % 2 ? 1 : -1));
      mixPose(b.buf2, POSE.down, sm(seg(s, .45, .5)), b.buf); b.lookW = .35; b.cape.wind.value = lerp(.8, 0, d);
    }
  }
  stage0.forEach((b) => { hold(b, 0); b.pose(b.buf); b.root.updateMatrixWorld(true); K.add(b.fist(-1, tmp)); }); K.multiplyScalar(1 / stage0.length);
  if (n === 2) K.x = 0; else if (n > 2) K.x = K.z = 0; else K.addScaledVector(stage0[0].out, -.35);
  const maxN = Math.max(...all.map((t) => t.members.length));

  // ---- efectos ----
  const cables = makeCables(T, scene, B.length * 2), PUFF = q.mob ? 16 : 30, gas = makeGas(T, scene, B.length * PUFF, U), NB = q.mob ? 7 : 12, bolts = makeBolts(T, scene, NB);
  const sparks = F.burst(q.mob ? 260 : 700, { color: '#ffd35e', speed: 9, grav: 2.2, drag: 1.5, size: .05, life: 2.6 }), sweat = F.burst(q.mob ? 120 : 300, { color: '#ffe9c0', speed: 7, grav: 5, drag: 1.6, size: .022, cone: .55, life: 1 });
  const slam = F.burst(q.mob ? 120 : 300, { color: '#a98a6c', speed: 4.2, up: 1, grav: .6, drag: 2, size: .34, flat: .93, add: false, life: 1.7 });
  const POOL = q.mob ? 7 : 14, mk = (n, o) => Array.from({ length: win ? 0 : POOL }, () => F.burst(n, o));
  const muz = mk(q.mob ? 14 : 34, { color: '#e9ddd0', speed: 5, up: .8, drag: 3.6, size: .34, cone: .8, add: false, life: .8, floor: -40 }), muzF = mk(q.mob ? 14 : 30, { color: '#ffc46a', speed: 11, drag: 4, size: .05, cone: .85, life: .35, floor: -40 });
  const bite = mk(q.mob ? 30 : 80, { color: '#ffb347', speed: 12, grav: 13, drag: 1.4, size: .075, life: .95, floor: -40 }), chips = mk(q.mob ? 14 : 34, { color: '#a08268', speed: 6, up: 1.5, grav: 9, drag: 1.6, size: .5, add: false, life: 1.2, floor: -40 }), ping = win ? [] : Array.from({ length: 8 }, () => F.wave());
  const recent = (key, i, n, t) => { let r = null; for (let j = i; j < shots.length; j += n) { if (shots[j][key] <= t) r = shots[j]; else break; } return r; };
  const w1 = F.wave(), w2 = F.wave(), wG = F.wave(); wG.m.rotation.x = -Math.PI / 2; wG.m.scale.setScalar(4.5); wG.m.position.y = .04;

  const swirl = makeSwirl(T, scene, U.time);
  const rain = win ? F.burst(q.mob ? 260 : 800, { color: '#6e0409', speed: 8, grav: 7, drag: .3, size: .2, flat: .85, add: false, solid: true, life: 4.2, emit: 3.6 }) : null; if (rain) rain.o.value.set(0, 17, -1.5);

  // ---- interfaz ----
  const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; fx.appendChild(d); return d; };
  const redL = el('tt-red'), darkQ = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uA: { value: 0 } }, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform float uA; void main(){ gl_FragColor=vec4(.004,.004,.012,uA); }' }));
  darkQ.renderOrder = 23; darkQ.frustumCulled = false; darkQ.visible = false; scene.add(darkQ);
  const blood = win ? el('tt-blood') : null; if (blood) [0, 1].forEach((v) => blood.appendChild(lensBlood(v)));
  const white2 = el('tt-white'), badge = (t) => t.members.map((m, k) => `<p style="--i:${k}"><i>${faceInner(m.name)}</i><span>${esc(m.name)}</span></p>`).join('');
  const open = el('tt-open', '<b>Ataque a la pachanga</b><small>Equipos de maniobras tridimensionales</small>');
  const names = all.map((t, ti) => { const e = el('tt-lower' + (ti % 2 ? ' r' : ''), `<b>${esc(t.name)}</b><ul>${t.members.map((m) => `<li>${esc(m.name)}</li>`).join('')}</ul>`); e.style.setProperty('--c', cols[ti]); return e; });
  const roster = el('tt-roster n' + Math.min(4, n), all.map((t, ti) => `<section class="${ti % 2 ? 'r' : 'l'}${t.members.length > 5 ? ' two' : ''}" style="--c:${cols[ti]}"><h3>${esc(t.name)}</h3>${badge(t)}</section>`).join(''));
  const champ = win ? el('tt-champ', `<small>La muralla resiste</small><b>${esc(all[wi].name)}</b><div>${badge(all[wi])}</div>`) : null; if (champ) champ.style.setProperty('--c', cols[wi]);
  const on = (e, a, b, t) => e.classList.toggle('on', t >= a && t < b);

  // ---- cámara ----
  const portrait = () => g.W / g.H < .9, wide = (f) => (portrait() ? Math.min(88, f * 1.38) : f);
  const fit = (d, half, fov) => Math.max(d, half / (Math.tan(wide(fov) * Math.PI / 360) * (g.W / g.H)));
  const shot = { p: v3(), l: v3(), f: 38, r: 0 }, set = (px, py, pz, lx, ly, lz, f = 38, r = 0) => { shot.p.set(px, py, pz); shot.l.set(lx, ly, lz); shot.f = wide(f); shot.r = r; };
  const stillHalf = 1.9 + Math.ceil((maxN - 1) / 2) * .55;
  const stillShot = (x) => { const a = Math.sin(x * .16) * .13, d = fit(5.2, stillHalf * (portrait() ? 1.05 : 1.3), 38); set(Math.sin(a) * d, portrait() ? 1.5 : .85, Math.cos(a) * d, 0, K.y - (portrait() ? .1 : .2), 0, 38, Math.sin(x * .21) * .012); };
  function camIntro(t) {
    const beta = t / BAR;
    if (beta < .62) { const o = W.giants[1] || W.giants[0], P = o.root.position, k = beta / .62; return set(P.x + lerp(7, 4.5, k), -29.2, P.z + lerp(17, 14.5, k) * (portrait() ? 1.4 : 1), P.x, lerp(-27.6, -26.6, k), P.z, 46, -.12); }      // la pisada
    if (beta < 1) { const o = W.giants.find((b) => b.v === 1) || W.giants[0]; return eyeShot(o, lerp(.3, .22, (beta - .62) / .38), .0, 36, .08); }      // la mirada
    if (beta < OPEN) { const k = beta - 1; return set(lerp(-22, 4, sm(k)), lerp(-4, 2, k), lerp(80, 58, k), lerp(-5, 1, k), lerp(0, 2.5, k), -10, 44, lerp(-.06, .02, k)); }
    if (beta < CLIMB) {
      const ti = Math.min(n - 1, Math.floor((beta - OPEN) / D)), k = (beta - t0(ti)) / D, b = stage0[ti], s = b.sgn, quick = D < 1.9, p = place(b, t, tmp), c = (a, z) => cl((k - a) / (z - a)), sway = Math.sin(t * 2.6);
      if (k < (quick ? Fk + .03 : .15)) { const j = c(0, .15), hw = Math.min(1.05, 7 / b.n) * (b.n - 1) / 2 + .7, d = fit(3.3, hw, 44); return set(s * (PERCH.x - d * lerp(1, .9, j)), PERCH.y + .35, STREET + lerp(1.3, .5, j), s * PERCH.x, PERCH.y + 1.15, STREET, 44, s * .05); }      // el escuadrón en la azotea
      if (!quick) {
        if (k < .225) return closeUp(b, lerp(1.5, 1.2, c(.15, .225)), s * .35, -.05, 36, s * .1);
        if (k < .335) { b.root.updateMatrixWorld(true); const h = b.bones.hips.localToWorld(E3.set(.24, .02, 0)), j = c(.225, .335); return set(h.x - s * lerp(1.15, 1.7, j), h.y + lerp(.15, -.1, j), h.z + lerp(1.05, 1.5, j), h.x - s * .25, h.y + .05, h.z, 46, s * lerp(.2, .05, j)); }      // el gancho sale disparado
        if (k < .43) { const j = c(.335, .43); return set(s * (PERCH.x - lerp(8.2, 9.5, j)), PERCH.y - lerp(2.6, 4.5, j), STREET + 2.6, p.x, p.y + .9, p.z, 58, s * .22); }      // desde abajo: el mortal contra el cielo
      }
      if (k < .54) return set(p.x + s * 5.2, p.y + 2.3, p.z + .9 + sway * .4, p.x - s * 6, p.y + .4, p.z, 64, sway * .2);      // detrás
      if (k < .645) { const j = c(.54, .645); return set(p.x - s * lerp(3.5, -1, j), p.y + lerp(-1.4, .8, j), STREET + 5.6, p.x, p.y + 1, p.z, 60, s * lerp(-.2, .12, j)); }      // de lado, pegado a las fachadas
      if (k < .725) return closeUp(b, 1.55, s * .5, 0, 38, s * -.2);
      if (k < .845) { const j = c(.725, .845); return set(p.x - s * lerp(1, 4, j), p.y + lerp(8.5, 6.5, j), p.z + .8, p.x - s * 1.5, p.y, p.z, 60, lerp(-.5, .6, j) * s); }      // cenital, girando con él
      return set(s * (Fx(.93) - 1), -15.5, STREET + 2.6, p.x, p.y + .8, p.z, 62, s * .1);      // le pasa por encima
    }
    if (beta < 8.5) { const k = (beta - CLIMB) / .5, w_ = 9 * nk; return set(lerp(-2, 1, k), lerp(5, 3.5, k), 9.5 + (portrait() ? 5 : 0), 0, -16, 7, Math.min(74, 40 + w_ * 3.4), lerp(.12, -.06, k)); }      // desde el borde: suben a por la cámara
    if (beta < 9.05) { const k = beta - CLIMB, d = Math.min(21, fit(17, 11.5 * nk, 56)); return set(lerp(-1.5, 1, k), -23, 7 + d * .8, 0, lerp(-9, -3, k), 3, 56, .03); }
    if (beta > 10.02 && beta < 10.45) { const k = (beta - 10.02) / .43; return set(lerp(-3, 2, k), lerp(9.5, 8, k), -fit(10, 8 * nk, 58) + 1, 0, 3.8, 1.5, 58, lerp(.2, -.05, k)); }      // por detrás, con la ciudad abajo
    if (beta < 10.45) { const k = seg(beta, 9.05, 1.4), d = 4.5 + fit(9.5, 8.8 * nk, 54); return set(lerp(1.6, -.6, k), lerp(.4, 1.0, k), d * lerp(1.05, .94, k), 0, lerp(2.2, 4, sm(k)), 0, 54, -.02); }
    const m = Math.max(1, Math.min(2, n)), D2 = 2.5 / m;
    for (let i = 0; i < m; i++) if (beta < 10.45 + D2 * (i + 1)) { const b = stage0[i], k = (beta - 10.45 - D2 * i) / D2, p = b.root.position; if (k < .3 && beta > 10.75) return closeUp(b, lerp(1.7, 1.45, k / .3), (i ? .5 : -.5), 0, 36, (i ? -1 : 1) * .18); const dd = portrait() ? 3.9 : 3.0; tmp.copy(p).addScaledVector(b.out, -dd * lerp(.9, .66, k)).addScaledVector(b.side, dd * lerp(.4, .8, k)); tmp.y = p.y + lerp(.3, .95, k); return set(tmp.x, tmp.y, tmp.z, p.x + b.out.x * .1, p.y + 1.4, p.z + b.out.z * .1, 42, (i ? -1 : 1) * lerp(.12, .02, k)); }
    if (beta < 14) { const k = seg(beta, 12.95, 1.05), a = lerp(-.5, 0, sm(k)), d = fit(lerp(5.4, 5.2, k), stillHalf * 1.3, 38); return set(Math.sin(a) * d, lerp(2.6, .85, sm(k)), Math.cos(a) * d, 0, lerp(2.2, K.y - .2, k), 0, 38, lerp(.06, 0, k)); }
    stillShot(t - FLASH);
  }
  // primer plano de la cara en pleno vuelo, y plano detalle de los ojos de un titán
  let solo = null;
  const closeUp = (b, d, sd, up, f, r) => { solo = b; b.root.updateMatrixWorld(true); const h = b.headPos(E3), y = b.root.rotation.y, fx = Math.sin(y), fz = Math.cos(y), dd = d * (portrait() ? 1.2 : 1); return set(h.x + fx * dd + fz * sd, h.y + up, h.z + fz * dd - fx * sd, h.x, h.y - .06, h.z, f, r); };
  const eyeShot = (o, d, x, f, r) => { if (portrait()) d *= 2.1; const h = o.bones.head.localToWorld(E3.set(x, .19, .15)), e = o.bones.head.localToWorld(E4.set(x * 1.6, .2, .15 + d)); return set(e.x, e.y, e.z, h.x, h.y, h.z, f, r); };
  function camWin(t) {
    if (t < HIT - .42) return stillShot(t * .5);
    const w0 = wTeam[0], x = t - HIT;
    if (x < SLOW + .12) { const L = w0.target || w0, h = L.h0 || K, k = seg(x, -.42, SLOW + .5), d = portrait() ? 3.1 : 2.35, a = lerp(-.32, .42, k) * (wi % 2 ? -1 : 1) + (Math.abs(w0.out.z) > .5 ? 1.15 : 0), mv = x > 0 && w0.target, mx = mv ? (L.root.position.x - L.slot.x) * .6 : 0, mz = mv ? (L.root.position.z - L.slot.z) * .6 : 0, sx = -w0.out.x;
      return set(h.x + mx * .7 + Math.sin(a) * d - sx * .22, h.y + lerp(-.42, .1, k), h.z + Math.cos(a) * d, h.x + mx - sx * .2, h.y - .1, h.z + mz, lerp(42, 36, eo(cl(k * 3))), (wi % 2 ? -1 : 1) * .09 * (1 - k)); }
    if (x < SLOW + 1.35) { const k = seg(x, SLOW + .12, 1.2), d = fit(7, 3.9, 42); return set(lerp(1.4, .2, k) * (wi % 2 ? -1 : 1), lerp(1.1, .75, k), d, 0, 1.4, 0, 42); }
    const c = x / BAR, cap = wTeam[0], u = rtime(t), k1 = kills[0], N = k1.o.neck;
    const hw0 = wTeam.length * Math.min(1.5, 7 / wTeam.length) / 2 + .5, vp = portrait();
    if (c < 2.75) { const k = seg(c, 1.85, .9), d = fit(4.4, hw0, 50); return set(lerp(.9, -.3, k), lerp(.55, .4, k), -2.7 + d * lerp(1, .93, k), 0, lerp(2.2, 3.4, k), -14, 50, .02); }      // de espaldas, ante los titanes
    if (c < 3.5) { const k = seg(c, 2.75, .75), h = cap.root.position; return set(h.x + lerp(.95, .5, k), h.y + lerp(1.0, 1.25, k), h.z - lerp(2.3, 1.75, k) * (vp ? 1.25 : 1), h.x, h.y + 1.5, h.z, 40, lerp(-.14, -.05, k)); }      // la mirada del capitán
    if (c < 4.45) { const p = raidPos(cap, u, tmp), j = seg(c, 3.5, .95); tmp2.copy(N).sub(p); tmp2.y *= .4; tmp2.normalize(); return set(p.x - tmp2.x * lerp(6.5, 5, j) + 1.2, p.y + 2.6, p.z - tmp2.z * lerp(6.5, 5, j), lerp(p.x, N.x, .35), lerp(p.y + 1, N.y, .35), lerp(p.z, N.z, .35), 62, k1.sx * -.12); }   // persiguiendo al capitán
    if (c < 4.62) return eyeShot(kills[0].o, .24, -.01, 34, .1);      // le ve venir
    if (c < 5.2) { const p = raidPos(cap, u, tmp), j = seg(c, 4.45, .75); return set(p.x + k1.sx * lerp(8, 6, j), p.y + lerp(4.5, 3, j), p.z + lerp(7, 5, j), lerp(p.x, N.x, .45), p.y - 1.5, lerp(p.z, N.z, .4), 62, k1.sx * .14); }      // esquiva el manotazo
    if (c < 5.45) return closeUp(cap, 1.5, k1.sx * .5, .05, 38, k1.sx * -.22);
    if (c < 6.72) { const j = seg(c, 5.2, 1.5), dd = vp ? 1.5 : 1; return set(N.x - k1.sx * lerp(10, 7, j) * dd, N.y + lerp(-1.5, 2, j), N.z - lerp(15.5, 12.5, j) * dd, N.x + k1.sx * .6, N.y + lerp(.3, .8, j), N.z - 1, 52, k1.sx * lerp(.14, -.04, j)); }                          // la nuca, desde atrás
    if (c < 7.7) { const o = kills[1], P = o.o.neck, j = seg(c, 6.72, .98), dd = vp ? 1.35 : 1; return set(P.x - o.sx * lerp(7, 3, j), P.y + lerp(-5, -3, j), P.z + lerp(20, 17, j) * dd, P.x, P.y + lerp(1.8, .8, j), P.z, 50, o.sx * lerp(-.12, .06, j)); }      // de frente: la cabeza se descuelga hacia cámara
    if (c < 8.62) { const o = kills[2], P = o.o.neck, j = seg(c, 7.7, .92), dd = vp ? 1.35 : 1; return set(P.x + o.sx * lerp(13, 9, j) * dd, P.y + lerp(8, 11, j) * dd, P.z - lerp(9, 5, j) * dd, P.x, P.y - .5, P.z, 52, o.sx * lerp(.2, .05, j)); }      // desde arriba, sobre el hombro
    if (c < RISE && vp) { const L_ = kills.filter((k) => !k.big && k.b), k = L_.find((o) => o.t > t - .3) || L_[L_.length - 1], X_ = k.o.neck.x, j = seg(c, 8.62, RISE - 8.62); return set(X_ * .82 + lerp(-8, 8, j), 5 + 6 * j, -14, X_, 6, -62, 50, k.sx * .08); }      // en vertical, uno a uno
    if (c < RISE) { const j = seg(c, 8.62, RISE - 8.62), hw = vp ? 41 : 50, d = Math.min(vp ? 135 : 95, fit(40, hw, 50)); return set(lerp(-16, 12, sm(j)), lerp(7, 15, j), -58 + d * lerp(1.12, .98, j), lerp(-5, 4, j), lerp(6, 5, j), -60, 50, lerp(-.04, .03, j)); }                // la fila entera, segada a compás
    const Z = W.boss.neck;
    const k_ = (a, z) => seg(c, a, z - a), A = P_.elbow, E = P_.eyes, dv = vp ? 1.5 : 1, bs = W.boss;
    if (c < 10.95) { const k = k_(RISE, 10.95); return set(lerp(-3, 1, k), lerp(1.2, 1.6, k), vp ? 16 : 5, 0, lerp(7, vp ? 24 : 31, sm(cl(k * 1.2))), -80, lerp(58, 64, k), lerp(-.03, .03, k)); }      // el colosal se levanta
    if (c < 11.2) return eyeShot(bs, lerp(.28, .22, k_(10.95, 11.2)), .0, 34, -.05);
    if (c < 11.45) return closeUp(cap, 1.55, -.55, 0, 36, lerp(.2, .12, k_(11.2, 11.45)));
    if (c < 11.82) { const p = raidPos(cap, u, tmp), k = k_(11.45, 11.82); return set(p.x - 5, p.y + 2.2, p.z + 8, lerp(p.x, A.x, .5), lerp(p.y, A.y, .5), lerp(p.z, A.z, .5), 66, lerp(.25, .05, k)); }      // el brazo se le viene encima
    if (c < 12.3) { const k = k_(11.82, 12.3); return set(A.x - lerp(12, 7, k) * dv, A.y + lerp(3, 7, k), A.z + lerp(21, 24, k) * dv, A.x + 1, A.y + .5, A.z, 50, lerp(-.2, -.05, k)); }      // brazo
    if (c < 12.48) return eyeShot(bs, .24, .01, 34, .12);
    if (c < 13.08) { const k = k_(12.48, 13.08); return set(E.x + lerp(20, 14, k) * dv, E.y + lerp(-4, 0, k), E.z + lerp(17, 22, k) * dv, E.x + 2, E.y - .8, E.z - 1, 50, lerp(.14, .02, k)); }      // ojos
    if (c < 13.28) return closeUp(cap, 1.5, .6, -.1, 36, -.3);
    if (c < 13.98) { const k = k_(13.28, 13.98), Y = P_.ankL.y; return set(lerp(5, -5, sm(k)), Y + lerp(1.2, 3, k), P_.ankL.z + lerp(24, 30, k) * dv, lerp(3, -3, k), Y + lerp(1.5, 4, k), P_.ankL.z, 54, lerp(.1, -.06, k)); }      // piernas, a ras de suelo
    if (c < 14.4) { const k = k_(13.98, 14.4); return set(-22 * dv, lerp(6, 4, k), -28 + (vp ? 30 : 0), 0, lerp(38, 22, sm(k)), -100, 62, -.05); }      // cae de rodillas
    if (c < 15.05) { const k = k_(14.4, 15.05); return closeUp(cap, lerp(2.0, 1.55, k), lerp(-.9, -.6, k), lerp(-.25, -.05, k), 34, lerp(-.12, -.04, k)); }      // calma: suspendido en lo alto
    if (c < 15.42) { const p = raidPos(cap, u, tmp), k = k_(15.05, 15.42); return set(p.x + .8, p.y + lerp(7, 4.5, k), p.z + 2.5, lerp(p.x, 0, .3), Z.y + 20, lerp(p.z, Z.z, .4), 68, lerp(0, .7, k)); }      // en picado, girando
    if (c < 15.6) return closeUp(cap, 1.35, .3, 0, 40, .3);
    if (c < 17) { const k = k_(15.6, 17); return set(lerp(-9, 7, sm(k)) * dv, Z.y + lerp(7, 3, k), Z.z - lerp(23, 29, k) * dv, 0, Z.y + lerp(1, 2, k), Z.z, 52, lerp(-.14, .05, k)); }      // la nuca
    if (c < 17.85) { const k = k_(17, 17.85); return set(lerp(6, 2, k), 2, vp ? 20 : 9, 0, lerp(24, 14, k), -80, 60, lerp(.04, 0, k)); }      // cae mientras llueve sangre
    const y = (c - 17.85) * BAR, a = Math.sin(y * .22) * .3, hw = wTeam.length * Math.min(1.12, 6 / wTeam.length) / 2 + .55, d = fit(lerp(6.4, 4.9, sm(cl(y / 2.4))), hw * 1.12, 38); set(Math.sin(a) * d, lerp(.25, .5, sm(cl(y / 3))), Math.cos(a) * d + .3, 0, lerp(portrait() ? 1.6 : 2.2, portrait() ? 1.3 : 1.55, sm(cl(y / 1.6))), .2, 38);
  }

  // ---- sonido por encima de la canción ----
  const sfx = (f, ...a) => S && S[f] && S[f](...a);
  const cues = win ? [[HIT - .42, () => sfx('heart')], [HIT - .22, () => sfx('whoosh')], [HIT, () => { sfx('punch', 1); sfx('boom', true); }], [HIT + SLOW + .4, () => sfx('punch', .7)], [HIT + SLOW + .95, () => sfx('punch', .8)], [at_(1.98), () => sfx('blade', .9)], [at_(3.0), () => sfx('heart')], [at_(3.25), () => sfx('heart')], [RAID - .2, () => sfx('hook', .9)], [RAID, () => { sfx('gas', 1, 1.2); sfx('whoosh'); }], [at_(4.3), () => { sfx('hook', .7); sfx('gas', .8); }], [at_(4.85), () => sfx('whoosh')],
    ...BIG.map((k) => [k - .3, () => sfx('whoosh')]), ...cuts.map((k) => [k.t, () => { sfx('blade', k.big ? 1 : .5); sfx('splat', k.big ? 1 : .45); if (k.big) sfx('boom', true); }]),
    [at_(RISE), () => { sfx('rumble', 4); sfx('boom', true); }], [at_(RISE + .5), () => sfx('roar', 1)], [at_(11.2), () => { sfx('hook', .9); sfx('gas', 1, 1.2); }], [ARM - .3, () => sfx('whoosh')], [EYE + .25, () => sfx('roar', .7)], [LEG - .3, () => sfx('gas', .9)], [LEG2 + .95, () => { sfx('boom', true); sfx('rumble', 2.5); }], [at_(14.45), () => sfx('heart')], [at_(14.75), () => sfx('heart')], [at_(15.05), () => { sfx('hook', .9); sfx('whoosh'); }], [KB + .22, () => { sfx('punch', 1); sfx('rumble', 3.5); }], [at_(17.3), () => sfx('boom', true)],
    [HOME, () => { sfx('punch', .9); }], [HOME + .55, () => sfx('blade', .6)], [HOME + 1.4, () => X.done()]] : [
    [.02, () => { sfx('boom', true); sfx('rumble', 2); }], [BAR, () => sfx('boom', true)],
    ...shots.filter((h) => h.b.k === 0 || h.b.id % 4 === 1).flatMap((h) => [[h.t, () => sfx('hook', h.b.k ? .22 : .5)], [h.hit, () => sfx('clunk')]]), ...all.flatMap((_, ti) => { const f = (q) => (t0(ti) + D * (Fk + (1 - Fk) * q)) * BAR; return [[f(0), () => { sfx('gas', .9, .9); sfx('whoosh'); }], [f(.36), () => { sfx('gas', .6); sfx('whoosh'); }], [f(.64), () => { sfx('gas', .7); sfx('whoosh'); }]]; }),
    [CLIMB * BAR, () => { sfx('hook', .7); sfx('gas', .9, 1.4); }], [OVER * BAR, () => sfx('whoosh')], [10.55 * BAR, () => sfx('hook', .9)], [10.7 * BAR, () => sfx('gas', .8, .8)], [HUSH + .06, () => sfx('heart')], [FLASH, () => { sfx('boom', true); sfx('rumble', 3); }], [FLASH + 2.4, () => X.done()]];

  // ---- fotograma ----
  let last = -1; const Zv = v3(0, 0, 1), Xv = v3(.6, .5, .62).normalize(), foc = v3(), E1 = v3(), E2 = v3();
  function frame(t) {
    U.time.value = t; if (t > last) cues.forEach(([c, f]) => { if (c > last && c <= t && t - c < .4) f(); });
    const beta = t / BAR, x = t - FLASH, s = win ? warp(t) : 0, froz = win ? t < HIT - .17 : t > HUSH;
    // tras el silencio, el mundo se queda casi parado
    U.dust.value = win ? 40 + (t < HIT ? t * .1 : t < HIT + SLOW ? .1 * t : t - SLOW * .9) : t > HUSH ? HUSH + (t - HUSH) * .1 : t;
    const wt = win ? 12 * BAR + (t < HIT + SLOW ? 0 : t - HIT - SLOW) : Math.min(t, HUSH), sp = win ? (t < HIT ? .1 : 1) : 1; W.march(win ? Math.min(wt, wStop) : wt, BAR, win && t > HIT + 1.9 * BAR ? wTeam[0].root.position : null); if (win) { const u = rtime(t), cp = wTeam[0].root.position; W.swat(kills[0].o, seg(t, at_(4.35), 1.35)); W.bossPose({ k: seg(t, at_(RISE), 1.2), roar: sm(seg(t, at_(RISE + .3), .45)), up: sm(seg(u, at_(11.2), .45)) * (1 - sm(seg(u, ARM + .3, .7))), go: sm(seg(u, at_(11.62), .6)) * .8 + .2 * seg(u, ARM, .4), kneel: Math.pow(seg(u, LEG2 + .12, 1.0), 1.8), t: u, eye: cp, arm: u < ARM + .02, sight: u < EYE }); { const a = u - ARM, M = P_.arm.m; M.visible = a > .02 && a < 4; if (M.visible) { M.position.copy(P_.arm.p0); M.position.x += a * 9; M.position.y += a * 7 - a * a * 9; M.position.z += a * 5; M.quaternion.setFromAxisAngle(Xv, a * 1.6).multiply(P_.arm.q0); } }
      if (u > ARM) W.bossPoint('uaR', -.27, 0, 0, cuts[kills.length].o.neck); if (u > EYE) W.bossPoint('head', 0, .185, .15, cuts[kills.length + 1].o.neck); kills.forEach((k) => W.slain(k.o, u - k.t)); } U.time.value = froz ? (win ? 30 : HUSH) + (win ? t : t - HUSH) * .25 : win ? 30 + t * sp : t;
    const tb = win ? t - HIT : t - FLASH, beat = Math.exp(-(((tb % BEAT) + BEAT) % BEAT) * 7), hush = win ? seg(t, HIT - .34, .06) * (t < HIT ? 1 : 0) : t > HUSH && x < 0 ? 1 : 0;

    const fl = win ? 1 - seg(t, HIT, .2) : x < 0 ? 0 : 1, pre = win ? 0 : seg(t, HUSH - .5, .5), kick0 = win || x < 0 ? 0 : Math.exp(-x * 2.2), pulse = .92 + beat * .22, hk = win && t > HIT ? Math.exp(-(t - HIT) * 6) : 0;
    key.intensity = 2.5 * (1 - fl * .6) * (1 - hush * .45); sun.intensity = 4.6 * (1 - fl * .45); hemi.intensity = .75 * (1 - fl * .35) * (1 - hush * .4);
    boom.position.copy(K).addScaledVector(Zv, .15); boom.intensity = win ? fl * 9 * pulse + 16 * hk : x < 0 ? pre * pre * 9 : 9 * pulse + kick0 * 40; if (win && t > HIT) boom.position.copy(wTeam[0].fist3);
    U.blaze.value = win ? fl * .94 : x < 0 ? 0 : .94 + kick0 * .6; U.star.value = win ? fl * .65 * pulse + 1.3 * Math.exp(-(t - HIT) * 8) * (t > HIT ? 1 : 0) : x < 0 ? pre * pre * .8 : .65 * pulse + kick0 * 2;
    U.hype.value = 0;

    B.forEach((b) => { win ? actWin(b, t) : actIntro(b, t); b.pose(b.buf); b.root.visible = win || beta >= CLIMB || (beta >= t0(b.ti) && beta < t0(b.ti) + D); });
    if (win) { const close = t > HIT - .42 && t < HIT + SLOW + .12, w0 = wTeam[0]; B.forEach((b) => { b.root.visible = !close || b === w0 || b === w0.target || (n === 2 && b.slot.z < w0.slot.z + .1); }); }

    solo = null; win ? camWin(t) : camIntro(t); if (solo) B.forEach((b) => { if (b !== solo && b.root.position.distanceTo(solo.root.position) < 6) b.root.visible = false; });
    let sh = 0; const hs = (c, a, d) => { if (t > c) sh += a * Math.exp(-(t - c) * d); };
    if (win) { hs(HIT, .1, 3.2); hs(HIT + SLOW + .95, .07, 5); cuts.forEach((k) => hs(k.t, k.boss ? .9 : k.big ? .34 : k.b ? .2 : .1, k.boss ? 2 : k.big ? 3.6 : 7)); hs(at_(RISE), .35, 1.3); hs(LEG2 + .9, .5, 2.2); hs(at_(17.3), .3, 2.4); hs(HOME, .08, 5); if (t > RAID && t < KILL1 - .6) sh += .03; if (t > at_(11.4) && t < at_(14.3)) sh += .05; } else { hs(FLASH, .17, 2.6); if (t < HUSH) { const br = Math.exp(-(t % BAR) * 6); sh += (beta < .62 ? .55 : beta < 1 ? .12 : beta < OPEN ? .16 : beta > CLIMB && beta < 10.45 ? .07 : .018) * br; if (beta > OPEN && beta < CLIMB) sh += .025; } }
    if (froz) sh += win ? 0 : 0;
    cam.position.copy(shot.p).add(tmp.set(Math.sin(t * 61) * sh, Math.sin(t * 73 + 2) * sh, Math.sin(t * 53 + 4) * sh * .5)); cam.up.set(Math.sin(shot.r), Math.cos(shot.r), 0); cam.lookAt(shot.l); if (cam.fov !== shot.f) { cam.fov = shot.f; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
    U.px.value = g.H * g.pixelRatio / (2 * Math.tan(cam.fov * Math.PI / 360)); W.sky.position.copy(cam.position);
    // la sombra acompaña a la acción
    const raidCam = win && t > RAID && t < at_(17), lead = !win && beta < CLIMB && beta > OPEN ? stage0[Math.min(n - 1, Math.floor((beta - OPEN) / D))] : null; lead ? foc.copy(lead.root.position) : raidCam ? foc.copy(wTeam[0].root.position) : foc.set(0, .5, 0); key.target.position.copy(foc); key.position.copy(foc).add(tmp.set(lead ? -lead.sgn * 12 : 5, 17, 15)); key.target.updateMatrixWorld();

    // cuerpos listos: miradas, estelas, cables y gas
    B.forEach((b, i) => {
      b.look(cam.position, b.lookW, b.nod); b.fist(-1, b.fist3); const vis = b.root.visible;
      const ta = !vis ? 0 : win ? (b.ti === wi ? seg(t, HIT - .2, .1) * (1 - seg(s, .25, .3)) : 0) : beta > 11 ? .32 * seg(beta, 11, .3) * (x < 0 ? 1 : Math.exp(-x * 1.2)) : 0; b.trail.a.value = ta; b.trail.m.visible = ta > .01; b.trail.push(b.fist3, cam.position);
      if (b.blades) { const out = seg(t, HIT + 1.95 * BAR, .16), far = b.root.position.distanceTo(cam.position), tt = t > RAID && t < HOME - .3 ? 1 : 0; b.blades.forEach((m, j) => { m.visible = out > 0; m.scale.set(1, 1, Math.max(.01, out)); m.updateWorldMatrix(true, false); const T_ = b.tipT[j]; T_.a.value = tt * .85; T_.m.visible = tt > 0 && vis; m.rotation.y = (j ? -1 : 1) * lerp(.35, -1.35, sm(seg(t, HOME + .5, .5))); if (T_.m.visible) { const u0 = rtime(t); T_.path((h, o) => { const w = Math.max(RAID, u0 - h * .016); raidPos(b, w, o); o.y += .95; const A = w * 17 + j * Math.PI, R = Math.min(1.1, .5 + far * .004); o.x += Math.cos(A) * R; o.y += Math.sin(A) * R; }, cam.position, .035 + far * .0026); } }); }
      b.bones.hips.localToWorld(b.hipL.set(.2, .1, .04)); b.bones.hips.localToWorld(b.hipR.set(-.2, .1, .04));
      [1, -1].forEach((sd, j) => { const k = vis ? cable(b, sd, t, E1) : 0; const near = b.hipL.distanceTo(cam.position); cables.set(i * 2 + j, sd > 0 ? b.hipL : b.hipR, E1, k, .0055 + Math.min(.03, near * .0009)); });
      const raidB = win && vis && b.ti === wi && t > RAID && t < HOME - .2, flying = raidB || (vis && !win && beta > OPEN && beta < 13.8), dt = .03, base = Math.floor(t / dt);
      for (let k = 0; k < PUFF; k++) { const o = i * PUFF + k, j = base - k, tj = j * dt, age = (t - tj) / (PUFF * dt), bj = tj / BAR; let a = 0;
        if (raidB) { if (tj > RAID) a = 1; } else if (flying && t - tj >= 0 && (bj < CLIMB) === (beta < CLIMB)) { const f = bj < CLIMB ? flyF(b, bj) : 1, on_ = bj < CLIMB ? (f > .0 && ((f * 5.3 + b.id * .13) % 1) < .62) : bj < 10.4 || (bj > 10.6 && bj < 12.2) || bj > 13.2; if (on_) a = 1; }
        gas.a[o * 2] = age; gas.a[o * 2 + 1] = a; if (a) { raidB ? raidPos(b, rtime(tj), E2) : place(b, tj, E2); const R = age * .32; gas.p[o * 3] = E2.x + (rnd(j * 3 + i) - .5) * R; gas.p[o * 3 + 1] = E2.y + .95 + (rnd(j * 5 + i) - .5) * R - age * .15; gas.p[o * 3 + 2] = E2.z + (rnd(j * 7 + i) - .5) * R; } }
    });
    cables.flush(); gas.flush();

    // rayos: se cargan en los puños, estallan con el golpe y siguen chisporroteando
    const sd = Math.floor(t * 20), P0 = win && t > HIT ? wTeam[0].fist3 : K, big = win ? (t > HIT ? Math.exp(-(t - HIT) * 4) : 0) : x > 0 ? Math.exp(-x * 1.5) : 0;
    for (let i = 0; i < NB; i++) {
      const r1 = rnd(sd * 1.3 + i * 9), r2 = rnd(sd * 2.1 + i * 5), a = (i + r1 * .8) / NB * 6.283; let k = 0, w = .1;
      if (big > .04) { const sky = i < 3, L = sky ? 0 : 3.5 + r2 * 6; sky ? E1.set(P0.x + (i - 1) * 3 + r1 * 2, P0.y + 26, P0.z - 6) : E1.set(P0.x + Math.cos(a) * L, P0.y + Math.sin(a) * L * .7, P0.z + (r1 - .5) * 3); k = big * (r2 > .25 ? 1.5 : .3) * (win ? .5 : 1); w = sky ? .5 : win ? .06 : .16; sky ? bolts.set(i, E1, P0, k, sd, cam.position, w) : bolts.set(i, P0, E1, k, sd, cam.position, w); continue; }
      const idle = (win ? t < HIT : x > 0), charge = !win && x < 0 ? pre : 0; if ((idle && r2 > .66) || charge * r2 > .35) { const L = .5 + r1 * (idle ? 2.4 : .9); E1.set(P0.x + Math.cos(a) * L, P0.y + Math.sin(a) * L, P0.z + (r2 - .5)); k = idle ? .8 : charge; w = .05; bolts.set(i, P0, E1, k, sd, cam.position, w); } else bolts.set(i, P0, P0, 0, 0, cam.position, 0);
    } bolts.flush();

    // destello
    F.star.position.copy(P0); F.star.quaternion.copy(cam.quaternion); const near = Math.min(1.15, cam.position.distanceTo(P0) / 5.4); F.star.scale.setScalar(3.4 * near); F.star.visible = U.star.value > .01;
    F.blaze.visible = U.blaze.value > .01; if (F.blaze.visible) { tmp.copy(K).sub(cam.position); F.blaze.position.copy(K).addScaledVector(tmp.normalize(), 3.1); F.blaze.quaternion.copy(cam.quaternion); F.blaze.scale.setScalar(15 * near); }
    F.lines.material.uniforms.uAs.value = g.W / g.H; if (!win && beta < CLIMB) F.lines.material.uniforms.uC.value.set(0, 0); else { tmp.copy(P0).project(cam); F.lines.material.uniforms.uC.value.set(tmp.x, tmp.y); }
    const flyNow = !win && beta > OPEN && beta < CLIMB && ((beta - OPEN) % D) / D > Fk + .05;
    U.lines.value = win ? (t > HIT - .4 && t < HIT + .5 ? .75 : 0) + (t > HIT + SLOW && t < HIT + SLOW + .5 ? .3 : 0) + (t > RAID && t < at_(5.2) || t > at_(11.1) && t < at_(14.35) || t > at_(15.05) && t < KB ? .16 : 0) + cuts.reduce((m, k) => k.big ? Math.max(m, Math.exp(-Math.abs(t - k.t) * 7)) : m, 0) * .8 : flyNow ? .19 : beta > 13.15 && t < HUSH ? .5 : beta > 10.45 && t < HUSH ? .1 : 0;
    const y = win ? t - HIT : x, C = win ? (wTeam[0].target ? wTeam[0].target.h0 : K) : K;
    w1.c.value.set('#ffe2a0').multiplyScalar(win ? .3 : 1); w2.c.value.copy(w1.c.value); w1.k.value = y < 0 ? -1 : y / (win ? 1.1 : .9); w2.k.value = y < .2 ? -1 : (y - .2) / 1.7;
    [w1, w2].forEach((w, i) => { w.m.position.copy(C); w.m.quaternion.copy(cam.quaternion); if (win && !i) w.m.rotateY((wi % 2 ? -1 : 1) * 1.05); w.m.scale.setScalar(win ? (i ? 3.6 : 2.2) : i ? 7 : 4.5); });
    sparks.o.value.copy(K);
    if (win) { const xs = Math.max(0, s), G = HIT + SLOW + .95; sparks.t.value = t < HIT ? .42 + t * .02 : .5 + xs * 1.5; sweat.t.value = t < HIT ? -1 : .02 + xs * 1.3; sweat.o.value.copy(C); sweat.d.value.copy(wTeam[0].out).multiplyScalar(-1); sweat.d.value.y = .35; const G2 = t > HOME - .3 ? HOME : G; slam.t.value = t < G2 ? -1 : t - G2; slam.o.value.set(0, .05, .2); wG.k.value = t < G2 ? -1 : (t - G2) / .9;
      const u = rtime(t); cuts.forEach((k) => { const a = u - k.t, live = a >= 0 && a < 6 && t < at_(17.85), N = k.o.neck, big = k.boss || k.part;
        k.fx.forEach((f, i) => { const m = f.m, b_ = a - i * .05, du = big ? 1.0 : .75; f.k.value = b_ < -.03 ? -1 : (b_ + .03) / du; m.visible = b_ > -.04 && b_ < du - .04; if (m.visible) { m.position.copy(N); if (k.boss && i) { m.position.z -= 5; m.rotation.set(0, 0, i === 1 ? .7 : -.7); m.scale.set(k.o.sc * .5, k.o.sc * .1, 1); } else if (k.part) { m.quaternion.copy(cam.quaternion); m.rotateZ(k.t === EYE ? .12 : .8); m.rotateX(1.1); m.scale.setScalar(13); } else { m.rotation.set(-Math.PI / 2 + .3, k.sx * .28, 0); m.scale.setScalar(k.o.sc * .21); } } });
        if (k.web) { const w = k.web, r = (t - k.t - .12) / 1.25; w.k.value = r; w.m.visible = r > 0 && r < 1; if (w.m.visible) { w.m.position.copy(N).addScaledVector(tmp.copy(cam.position).sub(N).normalize(), k.boss ? 5 : 3); w.m.position.x -= k.sx * k.o.sc * .06; w.m.position.y += k.o.sc * .08; w.m.quaternion.copy(cam.quaternion); w.m.scale.setScalar(k.o.sc * (k.boss ? .36 : .34) * (.55 + .45 * Math.min(1, r * 3))); } }
        [k.steam, k.jet, k.gush].forEach((b) => { b.m.visible = live; b.t.value = live ? a : -1; b.o.value.copy(N); }); if (!k.part) k.jet.o.value.y = N.y - Math.max(0, a - .3) * (k.boss ? 6 : 5); });
      // remolino del capitán en cada tajo grande
      { const c0 = wTeam[0].root.position, q = cuts.reduce((m, k) => k.big ? Math.max(m, 1 - Math.abs(u - .06 - k.t) / .34) : m, 0); swirl.a.value = Math.max(0, q) * 1.1; swirl.m.visible = q > 0; if (q > 0) { swirl.m.position.copy(c0); swirl.m.position.y += .95; swirl.m.quaternion.copy(cam.quaternion); swirl.m.rotateY(.5); swirl.m.scale.setScalar(Math.max(2.6, c0.distanceTo(cam.position) * .13)); } }
      const ra = t - at_(17.05); rain.m.visible = ra > 0 && ra < 9; rain.t.value = ra; 
      const lens = Math.max(...cuts.filter((k) => k.big && k !== kills[0] && k.t !== ARM).map((k) => { const a = t - k.t - (k.boss ? .5 : .42); return a < 0 ? 0 : Math.max(0, 1 - a / (k.boss ? 1.5 : .7)) * (k.boss ? .95 : k.part ? .6 : .8); })); blood.style.opacity = lens; blood.style.transform = `translateY(${(1 - lens) * 3}vh)`; blood.classList.toggle('b', t > at_(9)); wG.c.value.set('#ffc070').multiplyScalar(.6); }
    else { for (let i = 0; i < POOL; i++) { const a = recent('t', i, POOL, t), h = recent('hit', i, POOL, t);
        [muz[i], muzF[i]].forEach((m) => { const g_ = a ? t - a.t : -1; m.m.visible = g_ >= 0 && g_ < 1; m.t.value = g_; if (m.m.visible) { m.o.value.copy(a.from); m.d.value.copy(a.at).sub(a.from).normalize(); } });
        [bite[i], chips[i]].forEach((m) => { const g_ = h ? t - h.hit : -1; m.m.visible = g_ >= 0 && g_ < 1.3; m.t.value = g_; if (m.m.visible) m.o.value.copy(h.at); }); }
      ping.forEach((w, i) => { const h = recent('hit', i, 8, t), g_ = h ? (t - h.hit) / .4 : -1; w.k.value = g_ > 1 ? -1 : g_; w.m.visible = g_ >= 0 && g_ <= 1; if (w.m.visible) { w.c.value.set('#ffd9a0'); w.m.position.copy(h.at); w.m.quaternion.copy(cam.quaternion); w.m.scale.setScalar(.95); } });
      { const L_ = beta < CLIMB ? stage0[Math.max(0, Math.min(n - 1, Math.floor((beta - OPEN) / D)))] : stage0[0], q_ = beta > OPEN && beta < 11.2 ? L_.roll || 0 : 0; swirl.m.visible = q_ > .05; swirl.a.value = q_ * .36; if (q_ > .05) { swirl.m.position.copy(L_.root.position); swirl.m.position.y += .95; swirl.m.quaternion.copy(cam.quaternion); swirl.m.scale.setScalar(Math.max(1.9, L_.root.position.distanceTo(cam.position) * .16)); } }
      const f = Math.max(0, x); sparks.t.value = x < 0 ? -1 : .42 * (1 - Math.exp(-f * 3)) + f * .02; }

    // fotogramas de impacto: el golpe es doble (0 y +0,2 s), como en la canción
    const im = y, neg = (im >= .045 && im < .12) || (!win && im >= .2 && im < .26), hu = hush ? 'saturate(.35) contrast(1.15) brightness(.8)' : ''; g.canvas.style.filter = neg ? (win ? 'grayscale(1) contrast(1.7)' : im < .15 ? 'grayscale(1) invert(1) contrast(2.4)' : 'grayscale(1) contrast(2)') : hu;
    // tajos grandes: ráfaga de fotogramas de tinta (negro, papel y rojo) mientras el golpe está congelado
    let dark = 0, red = 0; let k1 = -1, kBoss = false; if (win) { const k = cuts.find((o) => o.big && t >= o.t && t < o.t + .45); if (k) { k1 = t - k.t; kBoss = !!k.boss; } }
    U.ink.value = 0; if (k1 >= 0 && !calm) { const f = Math.floor(k1 / .055), seq = kBoss ? [1, 4, 3, 4, 4, 2, 3, 4] : [1, 4, 3, 4, 4], m = seq[f] || 0; U.ink.value = m === 1 || m === 3 ? 1 : 0; dark = m === 4 ? .94 : 0; if (m === 3) red = 1;
      if (m && m < 4) g.canvas.style.filter = ['', 'grayscale(1) brightness(1.45) contrast(6)', 'grayscale(1) contrast(5) invert(1)', 'grayscale(1) brightness(1.5) contrast(5)'][m]; }
    if (!win) { if (beta > .62 && beta < 1) red = .62; redL.style.opacity = red; }
    if (win) { const c = (t - HIT) / BAR; if ((c > 4.45 && c < 4.62) || (c > 10.95 && c < 11.2) || (c > 12.3 && c < 12.48)) red = .62; darkQ.material.uniforms.uA.value = dark; darkQ.visible = dark > 0; redL.style.opacity = red; }
    white2.style.opacity = win && k1 >= 0 && k1 < .4 ? (k1 < .03 ? .85 : 0) : win ? (im >= 0 && im < .045 ? .9 : im >= .12 ? .35 * Math.exp(-(im - .12) * 12) : 0) : im < 0 ? 0 : im < .045 ? 1 : im < .12 ? 0 : im < .2 ? .35 : im < .26 ? 0 : Math.exp(-(im - .26) * 2.8);
    if (g.post.ca) { const c = .0009 + (im > 0 ? .006 * Math.exp(-im * 4) : flyNow ? .0012 : 0); g.post.ca.offset.set(c, c); }
    layer.classList.toggle('tt-bars', win ? t > HIT - .4 && t < HOME - .9 : t < FLASH);
    on(open, BAR - .02, OPEN * BAR - .12, win ? -1 : t); names.forEach((e, i) => on(e, t0(i) * BAR + .1, (t0(i) + D) * BAR - .25, win ? -1 : t)); on(roster, FLASH + 1.1, 1e9, win ? -1 : t); champ && on(champ, HOME + .15, 1e9, t);
    last = t;
  }
  frame(0); last = -1;
  // el reloj sigue a la canción (si no suena, corre solo)
  const at = win ? X.A.winAt : 0; let clk = 0;
  g.start((et, dt) => {
    clk += Math.min(dt, .25); const a = X.song; if (a && !a.paused && !a.ended && a.currentTime > at + .02) { const d = a.currentTime - at - clk; clk += Math.abs(d) > .2 ? d : d * .12; }
    frame(window.__ringT ?? Math.max(0, clk));
  });
}
