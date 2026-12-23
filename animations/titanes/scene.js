import { $, esc, faceInner, loadImg, photoFor, quality } from '@kit';
import { boxerGeometry, faceGeometry, faceTexture, makeBoxer, mixPose, POSE } from '../ring/boxer.js';
import { buildFx, makeTrail } from '../ring/arena.js';
import { makeSound } from './sonido.js';
import { makeHuevos } from './huevos.js';
import { makeBlood } from './sangre.js';
import { BESTIA, makeFinale, makeStrokes } from './bestia.js';
import { cargaEscenario } from './escenario.js';
import { CAZA } from './caza.js';
import { makeBatalla } from './batalla.js';
import { makeCuerpos } from './cuerpos.js';
import { skyEnv } from './cine.js';
import { makeMotor } from './motor.js';
import { makeCabeza } from './cabeza.js';
import { loadTitans } from './titan.js';
import { buildWorld, CARNE, makeCables, makeGas, makeBolts, gearGeometry, capeMaterial, capeTexture, bladeGeometry, makeSwirl, PERCH, STREET } from './world.js';

// Todo va en compases de la canción (145 bpm). El silencio empieza en ~13,8 y el golpe cae en el 14.
const BAR = 1.6552, BEAT = BAR / 4, FLASH = 14 * BAR, HUSH = FLASH - .34;
const OPEN = 2, CLIMB = 8, OVER = 9.2;        // panorámica · trepan la muralla · asoman por arriba
const HIT = 1.35, SLOW = 1.7;                 // victoria (igual que en el ring): impacto y cámara lenta
// victoria, en compases desde el puñetazo: desenvainan · saltan · tres tajos grandes · la siega · la Bestia (bestia.js) · vuelta
// la caza (compases 100 a 104) se cuela en CUT y empuja lo que viene detrás
const CUT = 8.62, EX = CAZA.hasta - CAZA.desde, at_ = (c) => HIT + (c >= 100 ? CUT + c - 100 : c >= CUT ? c + EX : c) * BAR, bar = (t) => { const c = (t - HIT) / BAR; return c < CUT ? c : c < CUT + EX ? 100 + c - CUT : c - EX; }, RAID = at_(3.5), BIG = [6, 7, 8].map(at_), REAP = 8.75, RISE = 10.1, BACK = at_(BESTIA.fin), HOME = at_(BESTIA.fin + .9), POSA = HOME + 1.35;
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;      // sin fogonazos para quien lo pide
const COLS = ['#c22330', '#2458c9', '#d29a22', '#1f8f55', '#7440c4', '#d9611c'];
// las mallas se esculpen a trozos para que la pantalla de carga no se congele
let prep = null;
export const warm = (T) => (prep = prep || (async () => { boxerGeometry(T, !quality().mob, 'scout'); await loadTitans(CARNE(quality().mob)).catch(() => {}); })());

const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), seg = (t, a, d) => cl((t - a) / d);
const sm = (x) => x * x * (3 - 2 * x), eo = (x) => 1 - Math.pow(1 - x, 3), lerp = (a, b, k) => a + (b - a) * k;
const rnd = (i) => { const s = Math.sin(i * 78.233 + 4.1) * 43758.5453; return s - Math.floor(s); };
// curva suave y monótona por tramos: claves [x, y, x, y, …]
const curve = (...K) => { const n = K.length / 2, X = K.filter((_, i) => !(i % 2)), Y = K.filter((_, i) => i % 2), d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (x) => { if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; let i = 0; while (x > X[i + 1]) i++; const h = X[i + 1] - X[i], t = (x - X[i]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * Y[i] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * Y[i + 1] + (b - a) * h * m[i + 1]; }; };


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
  await warm(T); if (win) { await new Promise((r) => setTimeout(r, 30)); boxerGeometry(T, false, 'titan5'); } if (!X.isOpen()) return;
  cam.far = 900; cam.updateProjectionMatrix();
  const S = X.kit.synth(); S && X.onClose(() => S.close());
  const U = { time: un(0), dust: un(0), light: un(1), hype: un(0), px: un(800), blaze: un(0), star: un(0), lines: un(0), ink: un(0), conf: un(-1) };
  let carne = null; try { carne = await loadTitans(CARNE(q.mob)); } catch (e) { console.warn('titanes de carne:', e); } if (!X.isOpen()) return;
  U.sun = new T.DirectionalLight(0xff7a2e, 4.6); U.sun.position.set(6, 16, -60);
  await cargaEscenario(q.mob); if (!X.isOpen()) return;
  let cabeza = null; if (win) { try { cabeza = await makeCabeza(T, U, un(0)); } catch (e) { console.warn('cabeza:', e); } if (!X.isOpen()) return; }
  const W = buildWorld(g, U, win, carne, cabeza), F = buildFx(g, U);
  F.blaze.material.uniforms.uC1.value.set('#ffd873'); F.blaze.material.uniforms.uC2.value.set('#e2501a'); F.blaze.material.uniforms.uC3.value.set('#2a0805');

  // ---- luces: sol bajo detrás de los titanes y una luz cálida que sigue a la acción ----
  const hemi = new T.HemisphereLight(0xf0bda2, 0x5a362a, .75); scene.add(hemi);
  const key = new T.DirectionalLight(0xffd9b0, 2.5); key.castShadow = true; key.shadow.mapSize.set(q.shadow, q.shadow); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60 }); key.shadow.bias = -.0006; key.shadow.normalBias = .025; key.shadow.radius = 4; scene.add(key, key.target);
  const sun = U.sun; scene.add(sun, sun.target); W.kit && W.kit.sync(); if (!q.mob) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.target.position.set(0, -4, -40); sun.position.set(6, 16, -60).multiplyScalar(2.4).add(sun.target.position); Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 42, bottom: -34, near: 5, far: 330 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .12; sun.shadow.radius = 3; }
  const envRT = skyEnv(T, g, scene, W.sky, new T.Vector3(6, 16, -60)); scene.environmentIntensity = .62; X.onClose(() => { envRT.dispose(); W.wet.dispose(); }); const lens = makeMotor({ T, g, q, U, sun, key, calm }); X.onClose(() => lens.dispose && lens.dispose());
  const boom = new T.PointLight(0xffd070, 0, 0, 1.1); scene.add(boom);

  // ---- escuadrones ----
  const geo = boxerGeometry(T, !q.mob, 'scout'), fgeo = faceGeometry(T), gear = gearGeometry(T), std = (o) => new T.MeshStandardMaterial(o), vc = (o) => std({ vertexColors: true, ...o });
  const leather = vc({ color: 0x3b2114, roughness: .5 }), cloth = vc({ color: 0xd9cfbb, roughness: .85 }), coat = vc({ color: 0x8a5a33, roughness: .7 }), metal = std({ color: 0x9aa0a8, metalness: 1, roughness: .24, envMapIntensity: 1.7 });
  // del muñeco original solo quedan la cabeza y la capucha; el cuerpo es el del soldado
  const sold = carne && carne.soldado, headG = sold ? (() => { const o = new T.BufferGeometry(), P = geo.attributes.position, id = geo.index.array, I = []; Object.keys(geo.attributes).forEach((k) => o.setAttribute(k, geo.attributes[k])); geo.groups.forEach((r) => { const s0 = I.length; if (r.materialIndex < 2) for (let i = r.start; i < r.start + r.count; i += 3) { const y = (P.getY(id[i]) + P.getY(id[i + 1]) + P.getY(id[i + 2])) / 3, x = Math.abs(P.getX(id[i])); if (r.materialIndex === 1 || (y > 1.5 && x < .22)) I.push(id[i], id[i + 1], id[i + 2]); } if (I.length > s0) o.addGroup(s0, I.length - s0, r.materialIndex); }); o.setIndex(I); return o; })() : null, soldG = sold && W.kit.geos('soldado', sold).base, soldM = sold && W.kit.uniform(sold);
  const hoods = cols.map((c) => vc({ color: c, roughness: .8 })), capeT = cols.map((c) => tex(capeTexture(c))), cg = new T.PlaneGeometry(1, 1, 14, 18);
  const ang = (ti) => (n <= 2 ? (ti ? 0 : Math.PI) : Math.PI + ti * Math.PI / (n - 1));
  const nk = g.W / g.H < .9 ? .5 : 1;      // en vertical trepan más juntos, para que quepan
  const LANCE = [[['duelo1', 0, 1.12], ['duelo2', 0, 1.02]], [['duelo3', .72, .95], ['duelo4', 0, .8]], [['duelo5', 0, 1.1], ['duelo6', .5, 1.15]], [['duelo2', 0, 1.02], ['duelo1', 0, 1.12]], [['duelo4', 0, .8], ['duelo3', .72, .95]]];
  // cada hoja: cuánto va hacia el rival, hacia arriba y hacia el costado
  const GUARDIA = { duelo1: [[.72, .62, .18], [.84, .40, -.2]], duelo2: [[.55, .80, .15], [.72, .62, -.2]], duelo3: [[.80, -.42, .2], [.86, -.25, -.2]], duelo4: [[.22, .30, .93], [.26, .42, -.87]], duelo5: [[.86, .06, .42], [.90, .22, -.25]], duelo6: [[.68, -.22, .4], [.80, -.05, -.35]], ready2: [[.5, .8, .2], [.4, -.4, -.7]] };
  const B = people.map((p, i) => {
    const { map, skin } = faceTexture(p.m.name, imgs[i], tex);
    const b = makeBoxer(T, headG || geo, [vc({ color: skin, roughness: .5 }), hoods[p.ti], leather, cloth, coat], std({ map, roughness: .6, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .2 }), fgeo); scene.add(b.root); if (soldG) { const m = new T.SkinnedMesh(soldG, soldM); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; b.mesh.parent.add(m); m.bind(b.mesh.skeleton, b.mesh.bindMatrix); }
    const gm = new T.Mesh(gear, metal); gm.castShadow = true; gm.position.y = .03; b.bones.hips.add(gm);
    const cape = capeMaterial(T, capeT[p.ti], U.time), cm = new T.Mesh(cg, cape.m); cm.frustumCulled = false; cm.position.set(0, .235, -.135); b.bones.chest.add(cm);
    const a = ang(p.ti), out = v3(Math.cos(a), 0, Math.sin(a)), side = v3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(p.ti === 0 ? -1 : 1), front = Math.abs(out.x) > .5;
    const r = Math.ceil(p.k / 2), sg = p.k === 0 ? 0 : (p.k % 2 ? -1 : 1), sc = n > 2 ? .62 : 1;
    let sr = (n > 2 ? 1.3 : 1.02) + r * .62 + (sg > 0 ? .18 : 0), ss = sg * (.35 + r * .5) * sc, sy = Math.max(.35, 1.05 + (sg < 0 ? .25 + r * .42 : sg > 0 ? -.12 - r * .17 : 0));
    let slot = out.clone().multiplyScalar(sr).addScaledVector(side, ss), pd = null; slot.y = sy;
    // con dos equipos, cada uno se bate con su pareja: cinco duelos escalonados, cada cual con su lance
    if (n === 2) { const vert = g.W / g.H < .9, par = p.k < Math.min(all[0].members.length, all[1].members.length), P_ = vert ? [[0, .7], [-1.35, -1.2], [1.35, -1.2], [-.9, -3], [1.1, -3.1]] : [[0, .7], [-2.75, -.9], [2.75, -.9], [-5, -2.3], [5, -2.3]]; pd = par ? LANCE[p.k % LANCE.length][p.ti] : ['ready2', 0, 1.2]; const q_ = par ? P_[p.k % P_.length] : [out.x * (2 + (p.k % 3) * 1.15), -2.6 - (p.k % 2) * .8]; slot.set(q_[0] + (par ? out.x * pd[2] : 0), pd[1], q_[1] + Math.floor(p.k / 5) * -1.2); sr = slot.dot(out); ss = slot.z; sy = slot.y; }
    const ld = r * .09 + (sg > 0 ? .04 : 0), sp = sg * r * 1.25;
    // de la muralla al choque, en compases
    const G = { r: curve(8, (10 + r) * nk, 8.8, (9 + r) * nk, OVER + .15, (7.6 + r * .8) * nk, 10.4, Math.max(sr + 3, (6.2 + r * .6) * nk), 11.3, sr + 2.9, 13.2, sr + .95, 13.74, sr + .05, 14, sr),
      s: curve(8, sp * 1.2, 9.4, sp, 10.6, ss * 1.8, 13, ss), y: curve(8, -19, 8.8, -8 - r, OVER + .15, 3.2 + r * .3, 10.35, 5.0 + r * .35, 11.3, sy + 1.6, 13.2, sy + .3, 13.74, sy + .02, 14, sy), z: curve(8, 7.6, 8.9, 7.2, OVER + .2, 5.2, 10.5, 2.2, 11.5, 0) };
    return { ...p, ...b, out, side, slot, sr, ss, r, sg, ld, G, front, cape, lance: pd ? pd[0] : ['freeze', 'duelo3', 'duelo6', 'freeze', 'duelo1'][p.k % 5], gd: pd ? GUARDIA[pd[0]] : null, enpie: pd && pd[0] !== 'duelo3' && pd[0] !== 'duelo6', sgn: p.ti % 2 ? 1 : -1, id: i, yaw: Math.atan2(-out.x, -out.z), buf: new Float32Array(POSE.sit.length), buf2: new Float32Array(POSE.sit.length), fist3: v3(), vel: v3(),
      trail: makeTrail(T, scene, new T.Color(cols[p.ti]).lerp(new T.Color('#ffcf70'), .45), 18), hipL: v3(), hipR: v3() };
  });
  const steelM = std({ color: 0xeef3fa, metalness: 1, roughness: .11, envMapIntensity: 2.2, emissive: 0xffd9a8, emissiveIntensity: .06 }), bladeG = bladeGeometry(T); bladeG.computeBoundingBox(); const tipS = bladeG.boundingBox.max.z > -bladeG.boundingBox.min.z ? 1 : -1;
  B.forEach((b) => { b.blades = [['haL', 1], ['haR', -1]].map(([h, sd]) => { const m = new T.Mesh(bladeG, steelM); m.position.set(sd * .085, 0, .0); m.rotation.y = sd * .35; m.castShadow = true; b.bones[h].add(m); return m; }); b.tip3 = v3(); if (win && b.ti === wi) b.tipT = [0, 1].map(() => makeTrail(T, scene, '#79cdff', 34, .2)); });
  // hacia dónde apunta cada hoja: w = cuánto manda la guardia cruzada, k = cuánto ha bajado el tajo
  const bq = new T.Quaternion(), bq2 = new T.Quaternion(), bd = v3(), bs_ = v3(), bn = v3(), bm = new T.Matrix4(), UPV = v3(0, 1, 0);
  function aim(b, w, k) { b.blades.forEach((m, j) => { bq.setFromAxisAngle(UPV, (j ? -1 : 1) * .35); if (w > 0) { const f = b.gd ? b.gd[j] : j ? [.62, .80, 0] : [.80, .34, .34], z = j ? [.62, -.72, -.25] : [-.55, .25, .75]; bd.set(0, 0, 0).addScaledVector(b.out, -(f[0] + (z[0] - f[0]) * k)).addScaledVector(UPV, f[1] + (z[1] - f[1]) * k + (j ? .5 : 0) * Math.sin(k * Math.PI)).addScaledVector(b.side, f[2] + (z[2] - f[2]) * k).normalize(); bs_.crossVectors(b.side, bd).normalize(); bn.crossVectors(bd, bs_).normalize(); bm.makeBasis(bs_, bn, bd); if (tipS < 0) bm.makeBasis(bs_, bn.negate(), bd.negate()); bq2.setFromRotationMatrix(bm); m.parent.updateWorldMatrix(true, false); bq2.premultiply(m.parent.getWorldQuaternion(new T.Quaternion()).invert()); bq.slerp(bq2, w); } m.quaternion.copy(bq); }); b.blades[1].updateWorldMatrix(true, false); b.blades[1].localToWorld(b.tip3.set(0, 0, tipS * 1.2)); }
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

  const CU = makeCuerpos(T), K = v3(), tmp = v3(), tmp2 = v3(), va = v3(), vb = v3();
  function hold(b, live) {      // el instante congelado
    b.root.position.copy(b.slot); b.root.position.y += live; b.root.rotation.y = b.yaw; b.pivot.rotation.set(b.enpie ? 0 : .16 + (b.k % 3 - 1) * .08, 0, b.enpie ? 0 : (b.k % 2 ? 1 : -1) * (b.k ? .08 : 0)); if (b.enpie) { b.root.position.y -= live; b.buf.set(POSE[b.lance]); b.buf[5] += live * .9; b.buf[8] -= live * .6; return; }
    b.buf.set(POSE[b.lance]); b.buf[24] += (rnd(b.id) - .5) * .5; b.buf[30] += (rnd(b.id + 9) - .5) * .4;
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
    if (beta > 10.5) { mixPose(b.buf, POSE.leap, sm(seg(beta, 10.6 + b.k * .05, .7)), b.buf2); mixPose(b.buf2, POSE[b.lance], sm(seg(beta, 13.0, .74)), b.buf); if (!b.enpie) { b.buf[24] += (rnd(b.id) - .5) * .5 * face; b.buf[30] += (rnd(b.id + 9) - .5) * .4 * face; } b.pivot.rotation.x = lerp(b.pivot.rotation.x, b.enpie ? 0 : .16 + (b.k % 3 - 1) * .08, sm(seg(beta, 13.2, .54))); }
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
    if (win || (n === 2 && beta > 10.5)) { if (win) return 0; o.copy(b.out).multiplyScalar(6 + b.r).addScaledVector(b.side, b.slot.z); o.y = .4; o.z = -4.4; return seg(beta, 10.55 + b.ld, .1) * (1 - seg(beta, 11.7 + b.ld, .2)); }
    if (win) { o.copy(b.out).multiplyScalar(-(5 + b.r * .5)).addScaledVector(b.side, b.ss * .6 + sd * .7); o.y = .1; return 1 - seg(t, HIT - .4, .16); }
    if (beta < CLIMB) {
      const f = flyF(b, beta); if (f < -.09) return 0; const L = .19, p = f / L + (sd > 0 ? .5 : 0), m = Math.floor(p), r = p - m, fa = (m + 1.35 - (sd > 0 ? .5 : 0)) * L;
      o.set(b.sgn * Fx(Math.max(.16, fa)), -9.5 - rnd(m * 7 + b.id) * 2.5, STREET + sd * b.sgn * 7.1); return f < 0 ? seg(f, -.09, .05) : f < L * (sd > 0 ? .5 : 1) ? 1 - seg(r, .84, .16) : r < .12 ? r / .12 : 1 - seg(r, .84, .16);
    }
    if (beta < 10.2) { o.copy(b.out).multiplyScalar(b.front ? (7.4 + b.r * .6) * nk : 4.5).addScaledVector(b.side, (b.front ? 0 : b.sg * b.r * 1.1) + sd * .55); if (b.front) { o.x += sd * .6; o.z = 4.8; } o.y = .12; return 1 - seg(beta, 9.45, .14); }
    o.copy(b.out).multiplyScalar(-(5 + b.r * .5)).addScaledVector(b.side, b.ss * .6 + sd * .7); o.y = .1; return seg(beta, 10.55 + b.ld, .1) * (1 - seg(beta, 11.7 + b.ld, .2));
  }

  const shots = []; if (!win) {
    const ft = (b, f) => (t0(b.ti) + D * (Fk + (1 - Fk) * (f + b.ld * .55))) * BAR, L = .19;
    B.forEach((b) => { [1, -1].forEach((sd) => { const h = sd > 0 ? .5 : 0; [-.09, ...[0, 1, 2, 3, 4, 5].map((m) => (m - h) * L)].forEach((f, i) => { if (f > .9 || (i && f < .02)) return; const a = ft(b, f), z = ft(b, f + (i ? .12 * L : .05)); shots.push({ b, sd, t: a, hit: z, at: v3() }); });
      const a = (10.55 + b.ld) * BAR; shots.push({ b, sd, t: a, hit: a + .1 * BAR, at: v3() }); }); });
    shots.sort((a, b) => a.t - b.t); shots.forEach((s) => { cable(s.b, s.sd, s.hit + .01, s.at); s.from = place(s.b, s.t, v3()); s.from.y += .98; s.from.z += s.sd * .22; });
  }

  const BL = makeBlood({ T, g, scene, cam, q, sun: sun.position }); if (BL) X.onClose(() => BL.dispose());
  // ---- victoria: mismo golpe que en el ring, pero sobre la muralla ----
  const E3 = v3(), E4 = v3();
  // el golpe: el mundo se clava en el contacto, avanza a cámara muy lenta mientras el puño se hunde y luego suelta
  const slowmo = curve(0, 0, .15, .003, .5, .016, .9, .038, 1.3, .066, 1.7, .115, 2, .22, 2.2, .3475, 2.6, .7475, 90, 88.1475), warp = (t) => (t < HIT ? t - HIT : slowmo(t - HIT));
  const wTeam = B.filter((b) => b.ti === wi), losers = B.filter((b) => b.ti !== wi);
  if (win) {
    const p = v3(), h = v3(), camP = v3(0, 2, 6);
    losers.forEach((b) => { hold(b, 0); b.pose(b.buf); b.look(camP, .3); b.headPos(b.h0 = v3()); });
    wTeam.forEach((b, i) => { hold(b, 0); b.pose(POSE.strike); b.root.updateMatrixWorld(true); b.fist(-1, p); const L = losers.length ? losers[i % losers.length] : null; b.target = L; if (L && !L.by) { L.by = b; L.order = i; }
      b.adv = b.out.clone().multiplyScalar(L ? -.62 : -.4); b.adv.y -= i >= losers.length ? .35 : .12; b.late = i ? .07 + (i % 4) * .09 : 0; });
    losers.forEach((b, i) => { if (!b.by) { b.by = wTeam[i % wTeam.length]; b.order = i; } b.late = b.order ? .07 + (b.order % 4) * .09 : 0; b.fly = b.out.clone().addScaledVector(b.side, (rnd(b.id + 3) - .5) * .5).normalize(); });
  }
  const line = (b) => ({ x: (b.k - (b.n - 1) / 2) * Math.min(1.12, 6 / b.n), z: b.n > 1 ? .35 - Math.abs(b.k - (b.n - 1) / 2) * .16 : .3 });
  // ---- asalto a los titanes: cada uno tiene su ruta de nuca en nuca, con los tajos a compás ----
  const cuts = [];
  const wStop = 12 * BAR + RAID - HIT - SLOW, kills = [], KILL1 = BIG[0], post = (b) => ({ x: (b.k - (b.n - 1) / 2) * Math.min(1.5, 7 / b.n), z: -2.7 });
  // cada tajo grande congela el golpe, sigue a cámara lenta y luego recupera el tiempo perdido
  const rt = curve(0, 0, ...BIG.flatMap((k) => [k - .32, k - .32, k, k, k + .3, k + .03, k + .78, k + .34, k + 1.2, k + 1.2]), 90, 90), rtime = (t) => (t < BIG[0] - .4 || t > BIG[2] + 1.25 ? t : rt(t));
  if (win) {
    W.march(wStop, BAR); W.giants.forEach((b) => { b.root.updateMatrixWorld(true); b.bones.neck.localToWorld(b.neck = v3(0, .075, 0)); });
    const front = W.giants.filter((b) => b.row === 0).sort((a, b) => Math.abs(a.x) - Math.abs(b.x)), back = W.giants.filter((b) => b.row).sort((a, b) => a.x - b.x);
    front.forEach((o, i) => (o.cx = o.x < 0 ? 1 : -1, o.dec = i < 3, kills).push({ o, t: i < 3 ? BIG[i] : at_(REAP + (i - 3) * .375), big: i < 3, b: wTeam[i % wTeam.length], sx: o.x < 0 ? -1 : 1 }));
    back.forEach((o, i) => (o.cx = i % 2 ? -1 : 1, kills).push({ o, t: at_(REAP + .125 + i * .15), b: null, sx: i % 2 ? 1 : -1 }));
    if (carne) { const L = kills.filter((k, i) => i > 2 && k.o.row === 0 && k.o.carne), pr = ['a', 'b', 'e', 'c'].map((c) => L.find((k) => k.o.key === c)).find(Boolean); if (pr) { pr.presa = 1; pr.b = null; pr.t = at_(CAZA.nuca); pr.big = false; } const Z_ = kills.filter((k, i) => i > 2 && !k.presa).sort((a, b) => a.o.x - b.o.x); if (Z_.length > 1) Z_.forEach((k, i) => { k.siega = 1; k.b = null; k.t = at_(8.75 + i * Math.min(.14, 1.02 / Z_.length)); }); }
    cuts.push(...kills);
    const M = q.mob ? .4 : 1;
    cuts.forEach((k) => { const z = k.o.sc / 29;
      k.steam = F.burst(q.mob ? 22 : 46, { color: '#e8a88a', speed: 13 * z, up: 9 * z, grav: -.5, drag: 1, size: 5 * z, add: false, life: 3.4, floor: -40 });
      k.jet = BL.burst(Math.round((k.big ? 620 : 170) * M), { speed: 25, up: 9, grav: 13, drag: .55, size: k.big ? 1.25 : 1.2, cone: .82, life: 3.2, emit: 1.5 });      // surtidor del muñón
      k.vap = F.burst(q.mob ? 26 : 70, { color: '#f0c9ae', speed: 7 * z, up: 13 * z, grav: -1.1, drag: .8, size: 8 * z, flat: .55, add: false, life: 3.4, floor: -40 });
      k.gush = BL.burst(Math.round((k.big ? 520 : 130) * M), { speed: 23 * z, up: 4, grav: 10, drag: 1.3, size: k.big ? 1.15 : 1.1, flat: .5, cone: .5, life: 1.9 }); });      // abanico del tajo
    wTeam.forEach((b) => {
      const P = post(b), H = line(b), pts = [[RAID, P.x, 0, P.z], [RAID + .5, P.x * 2.2, 9 + b.r * 2, -13]], mine = kills.filter((k) => k.b === b).sort((a, c) => a.t - c.t); b.kills = mine;
      if (!mine.length) { const k = kills[b.k % 6]; pts.push([KILL1, k.o.neck.x + b.sg * 9, k.o.neck.y + 7, k.o.neck.z + 8], [KILL1 + 1.5, -k.o.neck.x, 17, -40]); }
      else if (mine[0].t > RAID + 3) pts.push([RAID + 1.6, mine[0].o.neck.x * .8 + b.sg * 6, 19 + b.r * 2, -30], [mine[0].t - 1.1, mine[0].o.neck.x + mine[0].sx * 13, 17, -36]);
      const lone = mine.slice(); b.kills = mine;
      lone.forEach((k, i) => { const N = k.o.neck, prev = i ? mine[i - 1].t : RAID, gap = k.t - prev, s1 = k.sx, w = Math.min(1, gap / 1.2);
        if (gap > .8) pts.push([k.t - Math.min(.95, gap * .5), N.x + s1 * 8, N.y + 5, N.z + 13]);
        pts.push([k.t - .3 * w, N.x + s1 * 7.5, N.y + 1.5, N.z - 3.5], [k.t, N.x + s1 * .4, N.y - 1.25, N.z - 3.3], [k.t + .3 * w, N.x - s1 * 7.5, N.y + 2, N.z - 2]); });
      pts.push([at_(RISE + .1), H.x * 5, 15 + b.r * 2, -22], [BACK - .1, H.x * 6, 24 + b.r * 2, -44]);
      pts.push([HOME - .95, H.x * 3, 15, -24], [HOME - .4, H.x * 1.4, 6.5, -6], [HOME, H.x, 0, H.z]); pts.sort((a, c) => a[0] - c[0]);
      const K_ = pts.filter((p, i) => !i || p[0] - pts[i - 1][0] > .04); b.path = [1, 2, 3].map((c) => curve(...K_.flatMap((p) => [p[0], p[c]])));
    });
  }
  const raidPos = (b, t, o) => o.set(b.path[0](t), b.path[1](t), b.path[2](t));
  function actRaid(b, tr) {      // vuelo, giro con las cuchillas abiertas en cada nuca y aterrizaje
    const t = rtime(tr); raidPos(b, t, b.root.position); raidPos(b, t - .03, va); raidPos(b, t + .03, vb); b.vel.subVectors(vb, va).multiplyScalar(16.6);
    const hs = Math.hypot(b.vel.x, b.vel.z), end = sm(seg(t, HOME - .5, .45)), k = b.kills.reduce((m, c) => Math.max(m, 1 - Math.abs(t - c.t) / .3), 0), sp = sm(cl(k * 1.6));
    b.root.rotation.x = b.root.rotation.z = 0; b.root.rotation.y = t < POSA ? Math.PI : 0; if (hs > .3) b.yaw0 = b.root.rotation.y;
    b.pivot.rotation.set(lerp(lerp(cl(hs / 16) * .9 - cl(b.vel.y / 26, -.4, .4), 1.35, sp), 0, end), 0, 0); b.inner.rotation.y = sp * t * 26;
    mixPose(POSE.crouch, POSE.fly, sm(seg(t, RAID, .22)), b.buf); mixPose(b.buf, POSE.spin, sp, b.buf2);
    const land = sm(seg(t, HOME - .22, .22)), up = sm(seg(t, POSA + .15, .6)), jad = sm(seg(t, HOME + .3, .45)); mixPose(b.buf2, POSE.land, land, b.buf); if (jad) { b.buf2.set(POSE.limp); const re = Math.sin((t - HOME) * 6 + b.k); b.buf2[5] += .12 + re * .05; b.buf2[8] += re * .07; mixPose(b.buf, b.buf2, jad * .85, b.buf2); b.buf.set(b.buf2); } mixPose(b.buf, [POSE.win0, POSE.win1, POSE.win2][b.k % 3], up, b.buf2); b.buf.set(b.buf2); const sal = sm(seg(t, POSA + 2.1, .28)); if (sal) { mixPose(b.buf, POSE.salute, sal, b.buf2); b.buf.set(b.buf2); }      // puño al corazón
    b.cape.wind.value = lerp(1, .42, land); b.lookW = lerp(.3, .55, end); b.nod = -.1 * up;
  }
  // la cara se aplasta contra el puño, rebota como goma y el cuello latiga
  const sqA = v3(), sqQ = new T.Quaternion(); function squash(b) { const H = b.bones.head, q_ = b.sq; if (!q_) { H.scale.set(1, 1, 1); return; } const sg = b.out.x * 1 >= 0 ? 1 : -1; H.quaternion.multiply(sqQ.setFromAxisAngle(sqA.set(0, 1, 0), q_.yaw * sg)).multiply(sqQ.setFromAxisAngle(sqA.set(1, 0, 0), -q_.nod)).multiply(sqQ.setFromAxisAngle(sqA.set(0, 0, 1), q_.yaw * .35 * sg)); H.scale.set(1 + q_.k * .42, 1 + q_.k * .3, 1 - q_.k); H.updateMatrixWorld(true); }
  function actWin(b, t) {
    const s = warp(t) - b.late, won = b.ti === wi, R = -.17; hold(b, Math.sin(t * .8 + b.id * 1.3) * .03 * (1 - seg(t, HIT - .3, .2))); b.lookW = .5; b.nod = 0; b.cape.wind.value = .5;
    b.sq = null; b.inner.rotation.y = 0; if (won && t >= RAID) return actRaid(b, t);
    if (won) {
      const k = Math.pow(seg(s, R, .17), 2.1), w = sm(seg(t, HIT - .42, .24)) * (1 - k), ft = eo(seg(s, .012, .12), 2); mixPose(b.buf, POSE.strike, sm(seg(s, R, .15)) * .35 + k * .65, b.buf2); b.buf.set(b.buf2); b.root.position.addScaledVector(b.adv, k).addScaledVector(b.out, .17 * w - (b.target ? .3 : 0) * ft);
      b.buf[9] += .4 * ft - .42 * w; b.buf[6] += .24 * ft - .22 * w; b.buf[3] += .16 * ft - .2 * w; b.buf[8] += .14 * ft; b.cape.wind.value = .5 + .4 * k;      // carga la cadera, descarga y sigue de largo
      if (s > .1) {
        const f = s - .1, y0 = Math.max(.02, b.root.position.y), tl = Math.sqrt(y0 / 4.6); b.root.position.y = Math.max(0, y0 - 4.6 * f * f);
        const la = sm(seg(f, tl - .22, .24)), P = post(b), turn = sm(seg(f, tl + .3, .45)), pose = POSE.sword;
        mixPose(b.buf, POSE.land, la, b.buf2); mixPose(b.buf2, pose, turn, b.buf); b.pivot.rotation.x *= 1 - la; b.pivot.rotation.z *= 1 - la;
        const go = sm(seg(f, tl - .3, 1.3)); b.root.position.x = lerp(b.root.position.x, P.x, go); b.root.position.z = lerp(b.root.position.z, P.z, go); b.root.rotation.y = b.yaw + wrapA(Math.PI - b.yaw) * turn; const duck = sm(seg(t, RAID - .4, .36)); if (duck) { mixPose(b.buf, POSE.crouch, duck, b.buf2); b.buf.set(b.buf2); }
        b.cape.wind.value = lerp(.75, .42, la); b.nod = -.25 * turn; b.lookW = .5 * (1 - turn);
      }
    } else if (s > 0) {
      // la onda recorre el cuerpo: cabeza, pecho, cintura, brazos y, al final, las piernas
      const lag = (d) => eo(seg(s, d, .085), 2.4), H_ = POSE.hit; b.buf2.set(b.buf); [[8, 11, .008, 1.35], [5, 8, .02, 1.2], [0, 5, .032, 1], [11, 23, .045, 1], [23, 37, .055, 1]].forEach(([i0, i1, d, g_]) => { const k = lag(d) * (1 + (g_ - 1) * Math.exp(-Math.max(0, s - d - .08) * 9)); for (let i = i0; i < i1; i++) b.buf2[i] = b.buf[i] + (H_[i] - b.buf[i]) * k; });
      const s0 = s; { const f_ = Math.max(0, s - .03); b.root.position.addScaledVector(b.side, .02 * Math.sin(t * 170 + b.id) * Math.exp(-Math.max(0, t - HIT) * 7) * (s < .03 ? 1 : 0)); b.sq = { k: 0, yaw: .5 * (.3 * seg(t - b.late, HIT, .06) + .75 * eo(seg(s, .004, .07), 2)) * (1 - .55 * sm(seg(s, .2, .5))), nod: .55 * eo(seg(s, .006, .08), 2) * (1 - sm(seg(s, .25, .4))) }; b.late_ = f_; }
      const x0 = Math.hypot(b.slot.x, b.slot.z), k = seg(s, .03, .62), y0 = b.root.position.y, end = 2.9 + rnd(b.id) * .6 + .7 * eo(seg(s, .78, .7), 2), e = 1 - Math.pow(1 - k, 1.7); b.root.position.addScaledVector(b.fly, (end - x0) * e);
      const T1 = .78, d = seg(s, .03, T1 - .03), ly = -.78; b.root.position.y = s < T1 ? lerp(y0, ly, d * d) + Math.sin(d * Math.PI) * .75 : ly + Math.abs(Math.sin(seg(s, T1, .34) * Math.PI)) * .3 + Math.abs(Math.sin(seg(s, T1 + .34, .22) * Math.PI)) * .08;
      const flips = b.order !== 0 && b.id % 3 === 1 ? 1 : 0; b.pivot.rotation.set(lerp(b.pivot.rotation.x, -Math.PI / 2 - flips * Math.PI * 2, Math.pow(d, .9)), 0, Math.sin(d * Math.PI) * .4 * (b.id % 2 ? 1 : -1));
      mixPose(b.buf2, POSE.down, sm(seg(s, .45, .5)), b.buf); b.lookW = .35; b.cape.wind.value = lerp(.8, 0, d);
    }
  }
  stage0.forEach((b) => { hold(b, 0); b.pose(b.buf); b.root.updateMatrixWorld(true); K.add(b.fist(-1, tmp)); }); K.multiplyScalar(1 / stage0.length);
  K.y += .62; if (n === 2) K.x = 0; else if (n > 2) K.x = K.z = 0; else K.addScaledVector(stage0[0].out, -.35);
  const maxN = Math.max(...all.map((t) => t.members.length));

  // de los perdedores solo quedan botas y capas tiradas en el adarve (a ellos se los han comido)
  const RESTOS = win ? (() => { const o = new T.Group(), cuero = new T.MeshStandardMaterial({ color: 0x2c1c13, roughness: .7 }), cana = new T.CylinderGeometry(.075, .06, .3, 10, 1, true).translate(0, .19, 0), pie = new T.SphereGeometry(.075, 12, 8).scale(.85, .75, 1.9).translate(0, .05, .07); cuero.side = T.DoubleSide;
    losers.slice(0, 4).forEach((b, i) => { const x = (i % 2 ? 1 : -1) * (2.5 + Math.floor(i / 2) * 1.5 + rnd(i) * .5), z = -1.5 - rnd(i + 4) * .5; [0, 1].forEach((j) => { const m = new T.Group(); m.add(new T.Mesh(cana, cuero), new T.Mesh(pie, cuero)); m.position.set(x + j * .34 - .2, j ? .07 : .01, z + j * .22); m.rotation.set(0, rnd(i * 3 + j) * 6, j ? 1.5 : 0, 'YXZ'); o.add(m); });
      if (i % 2 === 0) { const c = new T.PlaneGeometry(.95, .8, 14, 12).rotateX(-Math.PI / 2), P_ = c.attributes.position; for (let k = 0; k < P_.count; k++) { const u = P_.getX(k), w = P_.getZ(k); P_.setY(k, .035 + .05 * (Math.sin(u * 13 + w * 5 + i) + Math.sin(w * 15 - u * 6)) * .5 + .04); } c.computeVertexNormals(); const m = new T.Mesh(c, new T.MeshStandardMaterial({ color: new T.Color(cols[b.ti]).multiplyScalar(.55), roughness: .95, side: T.DoubleSide })); m.position.set(x + .55, 0, z + .25); m.rotation.y = rnd(i + 9) * 3; o.add(m); } });
    o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); o.visible = false; scene.add(o); return o; })() : null;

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
  const rain = win ? BL.burst(q.mob ? 300 : 800, { speed: 9, grav: 7, drag: .3, size: .1, flat: .85, life: 4.2, emit: 3.6, floor: .03 }) : null; if (rain) rain.o.value.set(0, 17, -1.5);

  const ST = makeStrokes(T, scene), FIN = win ? makeFinale({ T, scene, cam, g, W, F, q, wTeam, set: (...a) => set(...a), portrait: () => portrait(), at_, BAR, ST, BL, kills, boxer: (g_, m_) => makeBoxer(T, g_, m_, null, null) }) : null;

  // la hoja se parte por sus muescas, como un cúter, y los trozos salen girando
  const SH = [], shardM = steelM.clone(); shardM.emissive.set(0xffa04a); if (win) { losers.forEach((b) => { hold(b, 0); b.pose(b.buf); b.root.updateMatrixWorld(true); aim(b, 1, 0); const A = wTeam[0].out.clone().multiplyScalar(-1); b.blades.forEach((m, j) => { for (let i = 0; i < 6; i++) { const p = m.localToWorld(v3(0, 0, tipS * (.32 + i * .15))), e = SH.length, r_ = (k) => rnd(e * 7.3 + k); SH.push({ b, p, q: m.getWorldQuaternion(new T.Quaternion()), v: A.clone().multiplyScalar(1.5 + r_(1) * 4.5).add(v3((r_(2) - .5) * 3, .6 + r_(3) * 3.6, .6 + r_(4) * 4 - (r_(6) > .7 ? 5 : 0))), ax: v3(r_(5) - .5, r_(6) - .5, r_(7) - .5).normalize(), w: 9 + r_(8) * 22 }); } }); }); }
  const shG = new T.BoxGeometry(.056, .007, .148), shI = new T.InstancedMesh(shG, shardM, Math.max(1, SH.length)); shI.frustumCulled = false; shI.castShadow = true; shI.visible = false; scene.add(shI);
  const sq_ = new T.Quaternion(), sm_ = new T.Matrix4(), one = v3(1, 1, 1), sp_ = v3();
  const shards = (s, t) => { shI.visible = win && s > 0 && t < RAID; if (!shI.visible) return; shardM.emissiveIntensity = .55 * Math.exp(-s * 7); SH.forEach((h, i) => { const x = Math.max(0, s - h.b.late), dr = (1 - Math.exp(-1.1 * x)) / 1.1; sp_.copy(h.p).addScaledVector(h.v, dr); sp_.y -= 4.9 * x * x; const g_ = sp_.y < .02; if (g_) sp_.y = .02; sq_.setFromAxisAngle(h.ax, g_ ? h.w * .6 : h.w * x).multiply(h.q); shI.setMatrixAt(i, sm_.compose(sp_, sq_, one)); }); shI.instanceMatrix.needsUpdate = true; };
  const vaho = F.burst(q.mob ? 40 : 110, { color: '#f0d9c4', speed: 9, up: 1.5, grav: -.5, drag: 1.7, size: .8, flat: .9, add: false, life: 2.4 });

  // ---- interfaz ----
  const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; fx.appendChild(d); return d; };
  const redL = el('tt-red'), darkQ = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uA: { value: 0 } }, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform float uA; void main(){ gl_FragColor=vec4(.004,.004,.012,uA); }' }));
  darkQ.renderOrder = 30; darkQ.frustumCulled = false; darkQ.visible = false; scene.add(darkQ);
  const white2 = el('tt-white'), badge = (t) => t.members.map((m, k) => `<p style="--i:${k}"><i>${faceInner(m.name)}</i><span>${esc(m.name)}</span></p>`).join('');
  const open = el('tt-open', '<b>Ataque a la pachanga</b><small>Equipos de maniobras tridimensionales</small>');
  const bocaV = el('tt-boca'), tst = el('tt-toast'), au = makeSound(X); let tT = 0; const toast = (m) => { tst.textContent = m; tst.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => tst.classList.remove('on'), 3200); }; X.onClose(() => clearTimeout(tT));
  const eggs = makeHuevos({ X, T, scene, cam, W, B, tex, win: win ? { ti: wi } : null, au, U, BL, q, bar: BAR, fgeo, toast });
  const names = all.map((t, ti) => { const e = el('tt-lower' + (ti % 2 ? ' r' : ''), `<b>${esc(t.name)}</b><ul>${t.members.map((m) => `<li>${esc(m.name)}</li>`).join('')}</ul>`); e.style.setProperty('--c', cols[ti]); return e; });
  const roster = el('tt-roster n' + Math.min(4, n), all.map((t, ti) => `<section class="${ti % 2 ? 'r' : 'l'}${t.members.length > 5 ? ' two' : ''}" style="--c:${cols[ti]}"><h3>${esc(t.name)}</h3>${badge(t)}</section>`).join(''));
  const champ = win ? el('tt-champ', `<small>La muralla resiste</small><b>${esc(all[wi].name)}</b><div>${badge(all[wi])}</div>`) : null; if (champ) champ.style.setProperty('--c', cols[wi]);
  const on = (e, a, b, t) => e.classList.toggle('on', t >= a && t < b);

  // ---- cámara ----
  const portrait = () => g.W / g.H < .9, wide = (f) => (portrait() ? Math.min(88, f * 1.38) : f);
  const fit = (d, half, fov) => Math.max(d, half / (Math.tan(wide(fov) * Math.PI / 360) * (g.W / g.H)));
  const shot = { p: v3(), l: v3(), f: 38, r: 0 }, set = (px, py, pz, lx, ly, lz, f = 38, r = 0) => { shot.p.set(px, py, pz); shot.l.set(lx, ly, lz); shot.f = wide(f); shot.r = r; };
  const stillHalf = n === 2 ? (portrait() ? (maxN < 2 ? 1.7 : 2.15) : maxN < 2 ? 1.9 : maxN < 4 ? 3.05 : 4.1) : 2.25 + Math.ceil((maxN - 1) / 2) * .55, miraY = () => (n === 2 ? (portrait() ? 1.25 : 1.3) : K.y - (portrait() ? .1 : .2));
  const stillShot = (x) => { const a = Math.sin(x * .16) * .13, d = fit(5.2, stillHalf * (n === 2 ? 1.28 : portrait() ? 1.05 : 1.3), 38); set(Math.sin(a) * d, portrait() ? 1.5 : .85, Math.cos(a) * d, 0, miraY(), 0, 38, Math.sin(x * .21) * .012); };
  function camIntro(t) {
    const beta = t / BAR;
    if (beta < .62) { const o = W.giants[1] || W.giants[0], P = o.root.position, k = beta / .62; return set(P.x + lerp(7, 4.5, k), -29.2, P.z + lerp(17, 14.5, k) * (portrait() ? 1.4 : 1), P.x, lerp(-27.6, -26.6, k), P.z, 46, -.12); }      // la pisada
    if (beta < 1) { const o = W.giants.find((b) => b.v === 1) || W.giants[0]; return eyeShot(o, lerp(.3, .22, (beta - .62) / .38), .0, 36, .08); }      // la mirada
    if (beta < OPEN) { const k = beta - 1, e = eo(k * .9, 2.6); return set(lerp(-34, 4, e), lerp(38, 1.5, e), lerp(150, 60, e), lerp(-6, 1, e), lerp(-14, 2.8, e), lerp(20, -12, e), lerp(58, 44, e), lerp(-.22, .02, e)); }      // picado sobre el distrito hasta la muralla
    if (beta < CLIMB) {
      const ti = Math.min(n - 1, Math.floor((beta - OPEN) / D)), k = (beta - t0(ti)) / D, b = stage0[ti], s = b.sgn, quick = D < 1.9, p = place(b, t, tmp), c = (a, z) => cl((k - a) / (z - a)), sway = Math.sin(t * 2.6);
      if (k < (quick ? Fk + .03 : .15)) { const j = c(0, .15), hw = Math.min(1.05, 7 / b.n) * (b.n - 1) / 2 + .7, d = fit(3.3, hw, 44); return set(s * (PERCH.x - d * lerp(1, .9, j)), PERCH.y + .35, STREET + lerp(1.3, .5, j), s * PERCH.x, PERCH.y + 1.15, STREET, 44, s * .05); }      // el escuadrón en la azotea
      if (!quick) {
        if (k < .225) return closeUp(b, lerp(1.5, 1.2, c(.15, .225)), s * .35, -.05, 36, s * .1);
        if (k < .335) { b.root.updateMatrixWorld(true); const h = b.bones.hips.localToWorld(E3.set(.24, .02, 0)), j = c(.225, .335); return set(h.x - s * lerp(1.15, 1.7, j), h.y + lerp(.15, -.1, j), h.z + lerp(1.05, 1.5, j), h.x - s * .25, h.y + .05, h.z, 46, s * lerp(.2, .05, j)); }      // el gancho sale disparado
        if (k < .43) { const j = c(.335, .43); return set(s * (PERCH.x - lerp(8.2, 9.5, j)), PERCH.y - lerp(2.6, 4.5, j), STREET + 2.6, p.x, p.y + .9, p.z, 58, s * .22); }      // desde abajo: el mortal contra el cielo
      }
      if (k < .54 && (ti % 2 || n === 1)) { b.root.updateMatrixWorld(true); const j = c(.43, .54), e = b.bones.hips.localToWorld(E3.set(s * -.62, .34, -.95)), l = b.bones.hips.localToWorld(E4.set(s * -.05, .02, .55)); return set(e.x, e.y, e.z, l.x, l.y, l.z, 74, sway * .5 + s * lerp(-.3, .3, j)); }      // cámara atornillada al equipo: gira el mundo, no él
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
    if (beta < 14) { const k = seg(beta, 12.95, 1.05), a = lerp(-.5, 0, sm(k)), d = fit(lerp(5.4, 5.2, k), stillHalf * (n === 2 ? 1.28 : 1.3), 38); return set(Math.sin(a) * d, lerp(2.6, .85, sm(k)), Math.cos(a) * d, 0, lerp(2.2, miraY(), k), 0, 38, lerp(.06, 0, k)); }
    stillShot(t - FLASH);
  }
  // primer plano de la cara en pleno vuelo, y plano detalle de los ojos de un titán
  let solo = null;
  const closeUp = (b, d, sd, up, f, r) => { solo = b; foco.a = .035; b.root.updateMatrixWorld(true); const h = b.headPos(E3), y = b.root.rotation.y, fx = Math.sin(y), fz = Math.cos(y), dd = d * (portrait() ? 1.2 : 1); return set(h.x + fx * dd + fz * sd, h.y + up, h.z + fz * dd - fx * sd, h.x, h.y - .06, h.z, f, r); };
  const eyeShot = (o, d, x, f, r) => { if (portrait()) d *= 2.1; const J_ = o.carne && o.d.h, ex = J_ ? Math.abs(J_.eyes[0][0]) * Math.sign(x || 1) * .75 : x, ey = J_ ? J_.eyes[0][1] - 1.58 : .19, ez = J_ ? J_.eyes[0][2] : .15, h = o.bones.head.localToWorld(E3.set(ex, ey - .012, ez)), e = o.bones.head.localToWorld(E4.set(ex * 1.6, ey + .01, ez + d * 1.15)); foco.a = .05; return set(e.x, e.y, e.z, h.x, h.y, h.z, f, r); };
  function camWin(t) {
    if (t < HIT - .42) return stillShot(t * .5);
    const w0 = wTeam[0], x = t - HIT;
    if (x > -.3 && x < .75) { const fz = Math.abs(w0.out.z) > .5, k = seg(x, -.3, 1.05), kick = x > 0 ? Math.exp(-x * 9) : 0, d = (portrait() ? 2.9 : 2.15) - .25 * eo(k), a = lerp(-.45, .35, k) * (wi % 2 ? -1 : 1) + (fz ? 1.2 : 0);      // primerísimo plano: los aceros cruzados, y uno que se parte
      foco.a = .028; return set(K.x + Math.sin(a) * d - w0.out.x * kick * .12, K.y - .55 + .35 * k, K.z + Math.cos(a) * d, K.x - w0.out.x * (kick * .2 + .12 * k), K.y - .2, K.z - w0.out.z * .1, lerp(46, 40, eo(k)) - kick * 6, (wi % 2 ? -1 : 1) * (.12 + kick * .1)); }
    if (x < SLOW + .12) { const L = w0.target || w0, h = L.h0 || K, k = seg(x, -.42, SLOW + .5), d = portrait() ? 3.1 : 2.35, a = lerp(-.32, .42, k) * (wi % 2 ? -1 : 1) + (Math.abs(w0.out.z) > .5 ? 1.15 : 0), mv = x > 0 && w0.target, mx = mv ? (L.root.position.x - L.slot.x) * .6 : 0, mz = mv ? (L.root.position.z - L.slot.z) * .6 : 0, sx = -w0.out.x;
      return set(h.x + mx * .7 + Math.sin(a) * d - sx * .22, h.y + lerp(-.42, .1, k), h.z + Math.cos(a) * d, h.x + mx - sx * .2, h.y - .1, h.z + mz, lerp(42, 36, eo(cl(k * 3))), (wi % 2 ? -1 : 1) * .09 * (1 - k)); }
    if (x < SLOW + 1.35) { const k = seg(x, SLOW + .12, 1.2), d = fit(7, 3.9, 42); return set(lerp(1.4, .2, k) * (wi % 2 ? -1 : 1), lerp(1.1, .75, k), d, 0, 1.4, 0, 42); }
    const c = bar(t), cap = wTeam[0], u = rtime(t), k1 = kills[0], N = k1.o.neck;
    const chase = (o, x_, y_, z_, w_) => { const e_ = u - o.t; if (e_ < 0) return [x_, y_, z_]; W.headAt(o.o, tmp2); const m = w_ * sm(cl(e_ / .5)); return [lerp(x_, tmp2.x, m), lerp(y_, tmp2.y, m), lerp(z_, tmp2.z, m)]; };
    const hw0 = wTeam.length * Math.min(1.5, 7 / wTeam.length) / 2 + .5, vp = portrait();
    if (c < 2.75) { const k = seg(c, 1.85, .9), d = fit(4.4, hw0, 50); return set(lerp(.9, -.3, k), lerp(.55, .4, k), -2.7 + d * lerp(1, .93, k), 0, lerp(2.2, 3.4, k), -14, 50, .02); }      // de espaldas, ante los titanes
    if (c < 3.5) { const k = seg(c, 2.75, .75), h = cap.root.position; foco.a = .03; return set(h.x + lerp(.95, .5, k), h.y + lerp(1.0, 1.25, k), h.z - lerp(2.3, 1.75, k) * (vp ? 1.25 : 1), h.x, h.y + 1.5, h.z, 40, lerp(-.14, -.05, k)); }      // la mirada del capitán
    if (c < 4.45) { const p = raidPos(cap, u, tmp), j = seg(c, 3.5, .95); tmp2.copy(N).sub(p); tmp2.y *= .4; tmp2.normalize(); return set(p.x - tmp2.x * lerp(6.5, 5, j) + 1.2, p.y + 2.6, p.z - tmp2.z * lerp(6.5, 5, j), lerp(p.x, N.x, .35), lerp(p.y + 1, N.y, .35), lerp(p.z, N.z, .35), 62, k1.sx * -.12); }   // persiguiendo al capitán
    if (c < 4.62) return eyeShot(kills[0].o, .24, -.01, 34, .1);      // le ve venir
    if (c > 6.72 && c < 8.62) { kills[0].o.root.visible = false; if (c > 7.7) kills[1].o.root.visible = false; }      // que no se cruce por delante el que ya ha caído
    if (c < 5.2) { const p = raidPos(cap, u, tmp), j = seg(c, 4.45, .75); return set(p.x + k1.sx * lerp(8, 6, j), p.y + lerp(4.5, 3, j), p.z + lerp(7, 5, j), lerp(p.x, N.x, .45), p.y - 1.5, lerp(p.z, N.z, .4), 62, k1.sx * .14); }      // esquiva el manotazo
    if (c < 5.45) return closeUp(cap, 1.5, k1.sx * .5, .05, 38, k1.sx * -.22);
    if (c < 6.72) { const j = seg(c, 5.2, 1.5), dd = vp ? 1.5 : 1; return set(N.x - k1.sx * lerp(10, 7, j) * dd, N.y + lerp(-1.5, 2, j), N.z - lerp(20, 20, j) * dd, ...chase(k1, N.x + k1.sx * .6, N.y + lerp(.3, .8, j), N.z - 1, .5), 52, k1.sx * lerp(.14, -.04, j)); }                          // la nuca, desde atrás
    if (c < 7.7) { const o = kills[1], P = o.o.neck, j = seg(c, 6.72, .98), dd = vp ? 1.35 : 1; return set(P.x - o.sx * lerp(7, 3, j), P.y + lerp(-5, -3, j), P.z + lerp(21, 19, j) * dd, ...chase(o, P.x, P.y + lerp(1.8, .8, j), P.z, .5), 50, o.sx * lerp(-.12, .06, j)); }      // de frente: la cabeza se descuelga hacia cámara
    if (c < 8.62) { const o = kills[2], P = o.o.neck, j = seg(c, 7.7, .92), dd = vp ? 1.35 : 1; return set(P.x + o.sx * lerp(15, 14, j) * dd, P.y + lerp(9, 14, j) * dd, P.z - lerp(12, 9, j) * dd, ...chase(o, P.x, P.y - .5, P.z, .6), 54, o.sx * lerp(.2, .05, j)); }      // desde arriba, sobre el hombro
    if (c < RISE && vp) { const L_ = kills.filter((k) => !k.big && k.b), k = L_.find((o) => o.t > t - .3) || L_[L_.length - 1], X_ = k.o.neck.x, j = seg(c, 8.62, RISE - 8.62); return set(X_ * .82 + lerp(-8, 8, j), 5 + 6 * j, -14, X_, 6, -62, 50, k.sx * .08); }      // en vertical, uno a uno
    if (c < RISE) { const j = seg(c, 8.62, RISE - 8.62), hw = vp ? 41 : 50, d = Math.min(vp ? 135 : 95, fit(40, hw, 50)); return set(lerp(-16, 12, sm(j)), lerp(7, 15, j), -58 + d * lerp(1.12, .98, j), lerp(-5, 4, j), lerp(6, 5, j), -60, 50, lerp(-.04, .03, j)); }                // la fila entera, segada a compás
    const paso_ = Math.min(1.12, 6 / wTeam.length), hw = (wTeam.length - 1) / 2 * paso_ + .75;
    // de vuelta: caen en el adarve con la ciudad entera a la espalda, sin aliento
    if (t < POSA) { const j = sm(seg(t, BACK, POSA - BACK)), d = fit(5.6 - .5 * j, hw, 40); return set(lerp(1.5, .5, j), lerp(2.7, 2.35, j), .3 - d, 0, vp ? 1 : 1.05, .5, 40, lerp(.04, 0, j)); }
    // la pose: ojos a la altura de las caras, los pies dentro del cuadro y el sol por encima de las cabezas
    const y = t - POSA, j = sm(cl(y / 2.6)), d = fit(lerp(7, 6.2, j), hw, 38); const hueco = wTeam.length < 2 ? 1.3 : paso_ * (wTeam.length % 2 ? .5 : 1), z_ = d * .1;      // el sol, siempre en el hueco entre dos cabezas
    set(hueco - z_ + Math.sin(y * .25) * .05, lerp(1.0, 1.25, j), .3 + d, 0, vp ? 1.05 : 1.14, .3, 38);
  }

  // ---- sonido por encima de la canción ----
  const sfx = (f, ...a) => S && S[f] && S[f](...a);
  const BT = win ? null : makeBatalla({ T, scene, cam, W, F, BL, B, q, set: (...a) => set(...a), portrait: () => portrait(), ST, BAR, n, D, t0, GROUND: -30, STREET });
  const pn = (x) => Math.max(-.8, Math.min(.8, x / 22)), F_ = (n, o) => () => au.fx(n, o), L_ = (n, g, f) => () => au.loop(n, g, f), J = (...f) => () => f.forEach((h) => h());
  const cues = win ? [
    // el acero se parte
    [0, J(F_('subida', { rate: 1.4 / HIT, gain: .8 }), L_('viento', .5, .3))], [HIT - 1.3, F_('roce', { gain: .8 })], [HIT - .95, F_('latido', { gain: .9 })], [HIT - .42, F_('latido')],
    [HIT, J(F_('rotura'), F_('impacto', { gain: .7 }), F_('rayo', { gain: .6, delay: .03 }))], [HIT + .45, F_('silencio', { gain: .7 })], [HIT + 1.15, F_('acero', { gain: .3, rate: 1.5, pan: .4 })], [HIT + SLOW - .15, F_('pasada', { gain: .7 })], [HIT + SLOW + .95, F_('botas')],
    // la escuadra frente a los titanes
    [at_(1.15), F_('campana', { gain: .7, pan: -.4 })], [at_(1.8), J(L_('marcha', .8, .8), L_('jadeo', .7, .8))], [at_(1.98), F_('desenfunda', { gain: .9 })], [at_(2.05), () => eggs.flare(at_(2.05), [-9, -4, -18], [2.4, 30, -3], '#22c04a')], [at_(2.25), F_('pisada', { gain: .6, duck: 0 })], [at_(2.75), J(F_('pisada', { gain: .7, duck: 0, pan: .3 }), F_('capa'))], [at_(3), F_('latido')], [at_(3.25), F_('latido')],
    // salto
    [RAID - .15, J(F_('gancho', { pan: -.3 }), F_('gancho', { gain: .7, rate: 1.1, pan: .35, delay: .06 }))], [RAID, J(F_('gas_largo'), F_('pasada'), L_('cable_bucle', .6, .1), L_('viento', 1, .5), L_('marcha', .4, 1))], [RAID + .12, F_('clava_piedra', { gain: .7, pan: .4 })], [RAID + 1.3, L_('cable_bucle', 0, .3)],
    [at_(4.3), J(F_('gancho', { gain: .8, pan: .3 }), F_('gas', { gain: .8 }))], [at_(4.38), F_('clava_carne', { gain: .8, pan: .3 })], [at_(4.5), F_('rugido2', { gain: .45, rate: .9, pan: -.3 })], [at_(4.75), F_('manotazo')], [at_(4.95), F_('pasada')], [at_(5.3), J(F_('gas'), L_('cable_bucle', .5, .2))], [at_(5.95), L_('cable_bucle', 0, .2)],
    // cada nuca: pasada → tajo → carne → (los grandes) golpe, chorro, desplome y evaporación
    ...cuts.filter((k) => !k.presa).flatMap((k, i) => { const p = pn(k.o.neck.x), g = k.big ? 1 : .6; return [[k.t - (k.big ? .42 : .2), F_('pasada', { gain: k.big ? .9 : .4, pan: p * .4 })], [k.t, J(F_('tajo', { gain: g * 1.05, pan: p }), F_('acero', { gain: g * .35, pan: p }))], ...(k.big ? [] : [[k.t + .1, F_('chorro', { gain: .4, pan: p })], ...(i % 3 ? [] : [[k.t + 2.1, F_('evapora', { gain: .4, pan: p })]])])]; }),
    ...BIG.flatMap((c) => [[c + .28, J(F_('carne', { gain: 1.1 }), F_('impacto', { gain: .7 }), F_('chorro', { delay: .08 }))], [c + .75, F_('gemido', { gain: .6, rate: .85 })], [c + 2.2, F_('desplome')], [c + 2.6, F_('evapora', { gain: .7 })]]),
    [at_(9), J(L_('marcha', 0, .8), L_('jadeo', 0, .8))], [at_(9.9), F_('vapor', { gain: .8 })],
    // la caza: hojas nuevas, rasante, la mano, la boca, el corte y el aspa
    ...(FIN.CZ ? [[at_(100.02), J(F_('acero', { gain: .6 }), L_('viento', 1, .2))], [at_(100.15), F_('funda', { gain: 1 })], [at_(100.25), J(F_('desenfunda', { gain: 1.1 }), F_('acero', { gain: .6 }))], [at_(100.5), J(F_('gas_largo'), F_('pasada'), L_('cable_bucle', .7, .1))], [at_(100.78), F_('pasada', { pan: -.6 })], [at_(100.95), F_('pasada', { pan: .6 })], [at_(101.1), F_('gas')], [at_(101.2), L_('cable_bucle', 0, .2)], [at_(CAZA.talon) - .12, F_('pasada', { gain: .7 })], [at_(CAZA.talon), J(F_('tajo'), F_('carne'), F_('impacto', { gain: .7 }), F_('chorro', { gain: .7, delay: .06 }))],
      [at_(101.5), F_('manotazo', { gain: 1.2 })], [at_(CAZA.presa), J(F_('impacto', { gain: 1.1 }), F_('desplome', { gain: .5 }), F_('silencio', { gain: .4 }))], [at_(101.86), J(F_('gemido', { gain: .9, rate: .8 }), L_('jadeo', 1.5, .3), L_('viento', .3, .3))], [at_(102.24), F_('latido', { gain: 1.2 })], [at_(102.4), F_('latido', { gain: 1.3 })], [at_(102.56), J(F_('latido', { gain: 1.4 }), L_('jadeo', 0, .1))], [at_(102.6), J(F_('desenfunda', { rate: 1.2 }), F_('gas'))], [at_(CAZA.mano) - .16, F_('pasada', { gain: 1.1 })],
      [at_(CAZA.mano), J(F_('tajo', { gain: 1.2 }), F_('carne', { gain: 1.2 }), F_('impacto'), F_('rayo', { gain: .35 }))], [at_(CAZA.mano) + .3, J(F_('rugido2', { gain: 1.1 }), F_('chorro'), L_('viento', 1, .3))], [at_(103.12), J(F_('gancho', { gain: .8 }), F_('gas_largo', { gain: .8 }), F_('capa'))], [at_(103.44), J(F_('pasada', { pan: -.5 }), F_('pasada', { pan: .5, delay: .07 }))], [at_(CAZA.nuca), J(F_('choque'), F_('tajo', { gain: 1.2 }), F_('carne', { gain: 1.2 }), F_('impacto'), F_('chorro', { delay: .1 }))], [at_(CAZA.nuca) + .42, F_('evapora', { gain: .7 })]] : []),
    // la bestia
    ...(() => { const E = (n, k = 0) => at_(BESTIA.de[n] + BESTIA.dura[n] * k); return [
      [E('ojos'), J(F_('trueno', { gain: 1.1 }), F_('silencio', { gain: .5, duck: [.5, .6] }))], [E('ojos', .35), F_('latido', { gain: 1.1 })], [E('ojos', .65), J(F_('impacto'), F_('desplome', { gain: .6 }), F_('piedra', { gain: .8, delay: .1 }))],
      [E('sombra', .02), F_('pisada')], [E('sombra', .46), F_('pisada', { gain: 1.15, rate: .92 })], [E('sombra', .7), F_('desenfunda', { gain: .8 })], [E('sombra', .9), F_('pisada', { gain: 1.2, rate: .86 })],
      [E('zarpazo', .1), F_('manotazo', { gain: 1.2, rate: .8 })], [E('zarpazo', .24), J(F_('piedra', { gain: .9 }), F_('desplome', { gain: .5 }))], [E('zarpazo', .45), J(F_('capa'), F_('gas'))], [E('rugido'), F_('rugido')],
      ...[0, .36, .72].map((k, i) => [E('entero', k), J(F_('pisada', { gain: 1.1, rate: 1.1 }), F_('botas', { gain: .5, pan: i % 2 ? .3 : -.3 }))]), ...[.2, .62].map((k) => [E('escarba', k), F_('piedra', { gain: .7, rate: .8 })]), [E('escarba', .5), F_('vapor', { gain: .7 })], [E('escarba', .75), F_('gemido', { gain: .7, rate: .6 })],
      ...[0, .3, .52, .68, .8, .9].map((k, i) => [E('embestida', k), F_('pisada', { gain: .9 + i * .07, rate: 1.05 + i * .03 })]), [E('embestida', .3), F_('piedra', { gain: .8, rate: .6 })], [E('embestida', .7), J(F_('gas_largo', { gain: .8 }), F_('pasada', { gain: 1 }))],
      [E('cabezazo', .06), F_('botas')], [E('cabezazo', .25), F_('botas', { rate: 1.1 })], [E('cabezazo', .46), J(F_('choque'), F_('impacto', { gain: 1.2 }), F_('desplome', { gain: 1.1 }), F_('piedra', { gain: 1.1, delay: .12 }), F_('rotura', { gain: .6 }))], [E('cabezazo', .52), F_('capa')], [E('cabezazo', .8), F_('gemido', { gain: .8, rate: .7 })],
      // el trozo de muralla: tres tirones, se desgaja, giro de cadera y lanzamiento
      ...[.2, .4, .6].map((k, i) => [E('arranca', k), J(F_('piedra', { gain: .7 + i * .15, rate: .8 }), F_('gemido', { gain: .4 + i * .15, rate: .6 }))]), [E('arranca', .72), J(F_('rotura', { gain: 1 }), F_('piedra', { gain: 1.1 }), F_('desplome', { gain: .8, delay: .05 }))],
      [E('lanza', .1), F_('gemido', { gain: .7, rate: .5 })], [E('lanza', .5), F_('manotazo', { gain: 1.2, rate: .75 })], [E('lanza', .62), J(F_('rugido2', { gain: .8 }), F_('pasada', { gain: 1.1 }))], [E('lanza', .85), F_('gancho')],
      ...[.16, .34, .52, .72].flatMap((k, i) => [[E('muro', k) - .14, F_('pasada', { gain: .8, pan: i % 2 ? .6 : -.6 })], [E('muro', k), J(F_('impacto', { gain: .9 + i * .08, pan: i % 2 ? .4 : -.4 }), F_('piedra', { gain: 1, pan: i % 2 ? .4 : -.4 }), F_('desplome', { gain: .5 }))]]), [E('muro', .4), F_('gas_largo', { gain: .6 })], [E('muro', .9), F_('cable')],
      [E('cornada', .12), J(F_('piedra', { gain: 1, rate: .7 }), F_('impacto', { gain: .5 }))], [E('cornada', .34), F_('piedra', { gain: .8, rate: .6 })], [E('cornada', .56), J(F_('desplome', { gain: 1.1, rate: 1.1 }), F_('piedra', { gain: 1.1, delay: .05 }), F_('rugido2', { gain: .7 }))],
      ...[.17, .34, .5].map((k, i) => [E('rocas', k), J(F_('botas', { gain: .9, rate: 1 + i * .06 }), F_('piedra', { gain: .4, rate: 1.2 }))]), ...[.3, .44, .62, .85].map((k, i) => [E('rocas', k), F_('piedra', { gain: .8, rate: .8, pan: i % 2 ? .6 : -.6 })]), [E('rocas', .6), F_('pasada')], [E('rocas', .7), J(F_('tajo', { gain: 1.1 }), F_('rotura', { gain: .8 }), F_('piedra', { gain: .8, delay: .05 }))], [E('rocas', .84), F_('gas_largo', { gain: .8 })],
      [E('mirada', .1), F_('desenfunda', { gain: .8, rate: 1.15 })], [E('salto', .05), F_('gancho')], [E('salto', .2), J(F_('clava_carne'), L_('cable_bucle', .6, .08))], [E('salto', .4), F_('manotazo', { gain: 1.1, rate: .9 })], [E('salto', .86), J(L_('cable_bucle', 0, .1), F_('botas', { gain: 1 }))],
      ...[.05, .12, .19, .26].map((k, i) => [E('brazo', k), J(F_('botas', { gain: .6, rate: 1 + i * .03 }), F_('acero3', { gain: .3 }))]), [E('brazo', .3), F_('gas', { gain: .9 })], [E('brazo', .365), J(F_('madera', { gain: 1.2, rate: .6 }), F_('impacto', { gain: .7 }))], [E('brazo', .43), F_('gas_largo', { gain: .7 })],
      ...[.5, .565, .63, .695, .76, .82].map((k, i) => [E('brazo', k), J(F_('tajo', { gain: .75, rate: 1 + i * .03, pan: i % 2 ? .35 : -.35 }), F_('carne', { gain: .4 }))]), [E('brazo', .93), F_('pasada')],
      [E('cuencas'), J(F_('tajo', { gain: 1.1 }), F_('carne'), F_('impacto', { gain: .7 }), F_('chorro', { delay: .06 }))], [E('grito1'), F_('rugido2', { gain: 1.05, rate: .85 })], [E('mordisco', .5), J(F_('madera', { gain: 1.3, rate: .55 }), F_('impacto'))], [E('mordisco', .56), F_('gas')],
      [E('coz', .22), F_('manotazo', { gain: 1.1 })], [E('coz', .4), J(F_('impacto', { gain: 1.2 }), F_('choque', { gain: .6 }), F_('silencio', { gain: .4, delay: .1 }))], [E('caida', .02), L_('viento', 1.3, .2)], [E('caida', .1), F_('gas_largo')], [E('caida', .72), J(F_('gancho', { gain: .8 }), F_('capa'))], [E('remonta', .3), J(F_('pasada', { gain: 1.1 }), F_('cable'))], [E('remonta', .6), F_('gas')], [E('remonta', .95), L_('viento', .5, .3)],
      ...['talonA', 'talonB'].flatMap((n, i) => [[E(n), F_('gas', { gain: .6 })], [E(n, .42), J(F_('tajo', { pan: i ? -.4 : .4 }), F_('carne', { gain: .9 }), F_('impacto', { gain: .5 }))]]), [E('grito2'), F_('rugido', { gain: .75, rate: .8, duck: [.5, .5] })], [E('desplome', .5) - .06, J(F_('desplome', { gain: 1.2, rate: .85 }), F_('piedra', { gain: .8, delay: .14 }))],
      // calma: solo respiran ellos
      [E('cielo'), J(F_('silencio'), L_('viento', .4, .4), F_('evapora', { gain: .6, delay: .3 }))], [E('cielo', .45), F_('latido', { gain: 1.1 })], [E('cara'), F_('latido', { gain: 1.1 })], [E('posa', .45), F_('botas', { gain: 1.1 })], ...[.05, .15, .25, .35].map((k, i) => [E('espalda', k), J(F_('botas', { gain: .7 }), F_('tajo', { gain: .35, pan: i % 2 ? .4 : -.4 }))]), [E('espalda', .42), F_('gas')], [E('espalda', .5), F_('gemido', { gain: .8, rate: .75 })], ...[.7, .82].map((k) => [E('espalda', k), F_('botas', { gain: .8 })]), [E('danza', -.03), J(F_('gas'), L_('viento', 1, .3))],
      // danza y remate
  ...FIN.passes.flatMap((o, i) => { const p = i % 2 ? .5 : -.5; return [[o.t - .2, F_('pasada', { gain: .7, pan: p * .5 })], [o.t, o.hit ? J(F_('tajo', { pan: p }), F_('carne', { gain: .6, pan: p })) : F_('acero', { gain: .7, pan: p })]]; }), [E('danza', .27), F_('rugido2', { gain: .5 })], [E('danza', .57), F_('rugido2', { gain: .55, rate: .9 })], [FIN.close, J(F_('impacto', { gain: .9 }), F_('acero'))],
      [E('remate') - .75, F_('subida', { rate: 1.4 / .75 })], [E('aliento', .1), F_('latido')], [E('aliento', .7), F_('pasada')], [E('remate'), J(F_('acero', { pan: -.4 }), F_('acero', { pan: .4, delay: .03 }), L_('viento', 0, .1))],
      [E('remate') + .34, J(F_('choque', { gain: .9 }), F_('carne', { gain: 1.2 }), F_('impacto'), F_('rayo', { gain: .5, delay: .05 }), F_('chorro', { delay: .15 }))], [E('remate') + .95, F_('silencio', { gain: .8 })], [E('cabeza') + .1, L_('viento', .6, .8)], [E('cabeza') + .55, F_('desplome', { gain: .8, rate: 1.1 })], [E('cuerpo', .12), F_('gemido', { gain: .6, rate: .6 })], [E('cuerpo', .46), J(F_('desplome', { gain: 1.3, rate: .75 }), F_('impacto'), F_('piedra', { gain: .7, delay: .15 }))], [E('cuerpo', .75), F_('evapora')],
    ]; })(),
    // en casa
    [BACK + .1, J(F_('gas_largo', { gain: .8 }), F_('pasada', { gain: .8 }))], [HOME, J(F_('botas', { gain: 1.2 }), L_('viento', .45, .6))], [HOME + .2, F_('capa')], [HOME + .5, L_('jadeo', .7, .2)], [POSA, L_('jadeo', 0, .3)], [POSA + .15, F_('desenfunda', { gain: .8 })], [POSA + .4, F_('campana', { gain: .8 })], [POSA + 1.85, F_('funda')], [POSA + 2.1, F_('saludo', { gain: 1.1 })],
  ] : [
    // pies de gigante, ojo, muralla
    [0, J(L_('viento', .5, .3), L_('marcha', 1, .25), L_('jadeo', .5, .5))], [.02, F_('pisada')], [.31 * BAR, F_('pisada', { gain: .8, pan: .4, rate: 1.08 })], [.6 * BAR, F_('pisada', { gain: .9, pan: -.4, rate: .94 })], [.66 * BAR, J(L_('jadeo', 1.3, .2), F_('latido'))], [.86 * BAR, F_('latido')], [BAR, J(L_('jadeo', .4, .4), F_('piedra', { gain: .5 }))],
    [1.02 * BAR, () => eggs.flare(1.02 * BAR, [-26, -20, 12], [3, 30, -4], '#ff2b1c')], [1.3 * BAR, () => eggs.flare(1.3 * BAR, [22, -20, 16], [-2, 33, -5], '#ff2b1c')], [1.15 * BAR, F_('campana', { pan: -.4 })], [1.7 * BAR, F_('campana', { gain: .7, pan: -.4 })], ...[2, 3, 4, 5, 6, 7].map((i) => [i * BAR + .02, F_('pisada_lejos', { gain: .9, pan: i % 2 ? .5 : -.5 })]),
    // vuelos por escuadras
    [OPEN * BAR, J(L_('marcha', .35, .8), L_('jadeo', 0, .6), L_('viento', .9, .5), L_('cable_bucle', .3, .4))],
    ...shots.filter((h) => h.b.k === 0 || h.b.id % 4 === 1).flatMap((h) => [[h.t, F_('gancho', { gain: h.b.k ? .22 : .5, rate: .94 + h.b.id % 5 * .03, pan: h.sd * .5 })], [h.hit, F_('clava_piedra', { gain: h.b.k ? .18 : .4, pan: h.sd * .6 })]]),
    ...all.flatMap((_, ti) => { const f = (q) => (t0(ti) + D * (Fk + (1 - Fk) * q)) * BAR; return [[t0(ti) * BAR, F_('capa', { gain: .7 })], [f(0), J(F_('gas_largo'), F_('pasada'))], [f(.36), J(F_('gas', { gain: .7 }), F_('pasada', { gain: .8 }))], [f(.64), J(F_('gas', { gain: .8 }), F_('pasada'))]]; }),
    ...(BT ? BT.marcas.flatMap((m, i) => { const p = i % 2 ? -.3 : .3; return [[m.pasos[0] * BAR, J(F_('gemido', { gain: .7, rate: .8 }), L_('marcha', .9, .2))], ...[.1, .4, .7].map((q) => [lerp(m.pasos[0], m.pasos[1], q) * BAR, F_('pisada', { gain: 1, duck: 0, pan: p })]), [m.golpe * BAR - .22, F_('manotazo', { gain: 1.1 })], [m.golpe * BAR, J(F_('impacto', { gain: 1 }), F_('piedra', { gain: .9 }), F_('madera', { gain: .8, delay: .05 }))], [m.sube * BAR, J(F_('gancho'), F_('gas_largo', { gain: .9 }), L_('cable_bucle', .7, .08))], [m.sube * BAR + .12, F_('clava_carne', { gain: .8 })], [m.tajo * BAR - .3, J(F_('desenfunda', { gain: .7 }), F_('pasada'))], [m.tajo * BAR, J(F_('tajo', { gain: 1.1 }), F_('carne'), F_('impacto', { gain: .8 }), F_('chorro', { delay: .06 }), L_('cable_bucle', .2, .2), L_('marcha', .3, .4))], [m.tajo * BAR + .3, F_('desplome', { gain: .7 })]]; }) : []),
    ...(BT ? [[8.65 * BAR, J(F_('impacto'), F_('piedra', { pan: -.5 }))], [8.77 * BAR, J(F_('impacto', { gain: .9 }), F_('piedra', { pan: .5 }))], [9.04 * BAR, J(F_('rugido2', { gain: 1 }), F_('gas_largo', { gain: .9 }))], [9.3 * BAR, F_('pasada')], [9.6 * BAR, J(F_('tajo', { gain: 1.2 }), F_('carne', { gain: 1.1 }), F_('impacto'), F_('chorro', { delay: .08 }))], [9.85 * BAR, F_('desplome', { gain: .8 })]] : []),
    // muralla arriba y al otro lado
    [CLIMB * BAR, J(F_('gancho', { pan: -.3 }), F_('gancho', { gain: .7, pan: .4, rate: 1.08, delay: .07 }), F_('gas_largo'), L_('cable_bucle', .7, .1))], [CLIMB * BAR + .14, F_('clava_piedra', { gain: .8 })], [(CLIMB + .6) * BAR, F_('gas', { gain: .7 })], [OVER * BAR, J(F_('pasada'), F_('gas', { delay: .15 }), L_('cable_bucle', 0, .2), L_('viento', 1.3, .3))], [OVER * BAR + .3, J(L_('marcha', .9, .8), L_('jadeo', .7, .8))],
    [10 * BAR, F_('rugido', { gain: .4, rate: .8, pan: .3 })], [10.55 * BAR, J(F_('gancho'), F_('cable', { gain: .8, delay: .08 }))], [10.7 * BAR, F_('gas_largo', { gain: .9 })], [11.4 * BAR, F_('pasada', { gain: .8 })], [12 * BAR, L_('marcha', 1.2, 1)], [12.2 * BAR, F_('gas', { gain: .7 })], [12.72 * BAR, F_('desenfunda')], [12.85 * BAR, F_('desenfunda', { gain: .6, rate: 1.1, pan: .5 })],
    // aspiración, silencio y choque
    [HUSH - 1.4, F_('subida')], [HUSH, J(...['viento', 'marcha', 'jadeo', 'cable_bucle'].map((k) => L_(k, 0, .06)))], [HUSH + .04, F_('latido', { gain: 1.2 })],
    [FLASH, J(F_('choque'), F_('impacto', { gain: .8 }), F_('rayo', { gain: .8, delay: .02 }))], [FLASH + .35, J(F_('vapor', { gain: .8 }), L_('viento', .5, .8))], [FLASH + 1.5, F_('roce', { gain: .55 })], [FLASH + 1.9, F_('trueno', { gain: .6, pan: .4 })],
  ];

  // cuándo se dibuja un impacto, dónde y con qué secuencia (1 tinta, 2 negativo, 3 rojo)
  const golpes = win ? [{ t: HIT + .045, L: [1, 2], p: () => K }, { t: BIG[2] + .3, L: [1], p: () => kills[2].o.neck }, ...FIN.golpes] : [{ t: FLASH + .045, L: [1, 2], p: () => K }];

  // ---- fotograma ----
  const foco = { d: 10, a: 0 }; let hecho = false;      // el aviso de fin no puede perderse aunque un equipo lento se salte fotogramas
  let last = -1; const Zv = v3(0, 0, 1), Xv = v3(.6, .5, .62).normalize(), foc = v3(), E1 = v3(), E2 = v3();
  function frame(t) {
    U.time.value = t; if (!hecho && t >= (win ? POSA : FLASH) + (win ? .9 : 2.4)) { hecho = true; X.done(); } if (t > last) cues.forEach(([c, f]) => { if (c > last && c <= t && t - c < .4) f(); });
    const fin = win && FIN.on(bar(t)), beta = t / BAR, x = t - FLASH, s = win ? warp(t) : 0, froz = win ? t < HIT - .17 : t > HUSH;
    // tras el silencio, el mundo se queda casi parado
    U.dust.value = win ? 40 + (t < HIT ? t * .1 : t < HIT + SLOW ? .1 * t : t - SLOW * .9) : t > HUSH ? HUSH + (t - HUSH) * .1 : t;
    const wt = win ? 12 * BAR + (t < HIT + SLOW ? 0 : t - HIT - SLOW) : Math.min(t, HUSH), sp = win ? (t < HIT ? .1 : 1) : 1, act = BT && BT.on(beta) ? BT : null; B.forEach((b) => { b.root.rotation.set(0, b.root.rotation.y, 0); b.root.scale.setScalar(1); b.pivot.rotation.set(0, 0, 0); b.inner.rotation.set(0, 0, 0); }); if (BT) BT.pre(beta); else B.forEach((b) => { b.lz = null; }); eggs.pre(); W.march(win ? Math.min(wt, wStop) : wt, BAR, eggs.eye || (win && t > HIT + 1.9 * BAR ? wTeam[0].root.position : null)); if (win) { const u = rtime(t), cp = wTeam[0].root.position; W.swat(kills[0].o, seg(t, at_(4.35), 1.35)); if (!fin) W.beast.root.visible = false; kills.forEach((k) => W.slain(k.o, u - k.t)); } FIN && FIN.CZ && FIN.CZ.pre(t); eggs.update(t, (g_) => win && kills.some((k) => k.o === g_ && rtime(t) >= k.t)); shards(s, t); { const f_ = win ? t - HIT : x; vaho.m.visible = f_ > 0 && f_ < 5; vaho.t.value = f_ > 0 ? (win ? (s > .1 ? (s - .1) * 1.3 : -1) : f_ * .55) : -1; vaho.o.value.copy(K); vaho.o.value.y -= .9; } U.time.value = froz ? (win ? 30 : HUSH) + (win ? t : t - HUSH) * .25 : win ? 30 + t * sp : t;
    const tb = win ? t - HIT : t - FLASH, beat = Math.exp(-(((tb % BEAT) + BEAT) % BEAT) * 7), hush = win ? seg(t, HIT - .34, .06) * (t < HIT ? 1 : 0) : t > HUSH && x < 0 ? 1 : 0;

    const fl = win ? 1 - seg(t, HIT - .02, .07) : x < 0 ? 0 : 1, pre = win ? 0 : seg(t, HUSH - .5, .5), kick0 = win || x < 0 ? 0 : Math.exp(-x * 2.2), pulse = .92 + beat * .22, hk = win && t > HIT ? Math.exp(-(t - HIT) * 6) : 0;
    key.intensity = 2.9 * (1 - fl * .12) * (1 - hush * .45); sun.intensity = 4.6 * (1 - fl * .45); hemi.intensity = 1.15 * (1 + fl * .25) * (1 - hush * .4);
    boom.position.copy(K).addScaledVector(Zv, .15); boom.intensity = win ? fl * 9 * pulse + 5 * hk : x < 0 ? pre * pre * 9 : 9 * pulse + kick0 * 16; if (win && t > HIT) boom.position.copy(wTeam[0].fist3);
    { const k = Math.min(.7, boom.intensity * .011); lens.halo && lens.halo(0, boom.position, k > .02 ? [k * 1.2, k * .72, k * .3] : null, .5); }
    U.blaze.value = win ? fl * .42 : x < 0 ? 0 : .42 + kick0 * .5; U.star.value = win ? fl * .28 * pulse + .4 * Math.exp(-(t - HIT) * 14) * (t > HIT ? 1 : 0) : x < 0 ? pre * pre * .4 : .28 * pulse + kick0 * .9;
    U.hype.value = 0;

    ST.begin(g.W / g.H); if (win) { W.dartOff(); fin ? FIN.run(bar(t), t) : FIN.reset(); }
    if (RESTOS) RESTOS.visible = t >= RAID; B.forEach((b) => { if (win && b.ti !== wi && t >= RAID) { b.root.visible = false; return; } if (fin && b.ti === wi) return; win ? actWin(b, t) : actIntro(b, t); b.pose(b.buf); b.root.visible = win || beta >= CLIMB || (beta >= t0(b.ti) && beta < t0(b.ti) + D); });
    if (win && !fin) { const close = t > HIT - .42 && t < HIT + SLOW + .12, w0 = wTeam[0]; B.forEach((b) => { if (b.ti !== wi && t >= RAID) return; b.root.visible = !close || b === w0 || b === w0.target || (n === 2 && b.slot.z < w0.slot.z + .1); }); }

    solo = null; foco.a = 0; foco.l = null; if (act) act.run(beta, t); else if (!fin) win ? camWin(t) : camIntro(t); if (solo) B.forEach((b) => { if (b !== solo && b.root.position.distanceTo(solo.root.position) < 6) b.root.visible = false; });
    let sh = 0; const hs = (c, a, d) => { if (t > c) sh += a * Math.exp(-(t - c) * d); };
    if (win) { hs(HIT, .1, 3.2); hs(HIT + SLOW + .95, .07, 5); cuts.forEach((k) => { hs(k.t, k.big ? .2 : k.b ? .2 : .1, 7); if (k.big) { if (t > k.t && t < k.t + .28) sh += .05; hs(k.t + .28, .5, 5); } }); hs(HOME, .08, 5); if (t > RAID && t < KILL1 - .6) sh += .03; } else { hs(FLASH, .17, 2.6); if (t < HUSH) { const br = Math.exp(-(t % BAR) * 6); sh += (beta < .62 ? .55 : beta < 1 ? .12 : beta < OPEN ? .16 : beta > CLIMB && beta < 10.45 ? .07 : .018) * br; if (beta > OPEN && beta < CLIMB) sh += .025; } }
    if (fin) sh += FIN.S.sh; if (act) sh = act.S.sh;
    cam.position.copy(shot.p).add(tmp.set(Math.sin(t * 61) * sh, Math.sin(t * 73 + 2) * sh, Math.sin(t * 53 + 4) * sh * .5)); cam.up.set(Math.sin(shot.r), Math.cos(shot.r), 0); cam.lookAt(shot.l); if (cam.fov !== shot.f) { cam.fov = shot.f; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
    U.px.value = g.H * g.pixelRatio / (2 * Math.tan(cam.fov * Math.PI / 360)); W.sky.position.copy(cam.position);
    // la sombra acompaña a la acción
    const raidCam = win && t > RAID && t < BACK, lead = !win && beta < CLIMB && beta > OPEN ? stage0[Math.min(n - 1, Math.floor((beta - OPEN) / D))] : null; lead ? foc.copy(lead.root.position) : fin ? foc.copy(shot.l) : raidCam ? foc.copy(wTeam[0].root.position) : foc.set(0, .5, 0); key.target.position.copy(foc); key.position.copy(foc).add(tmp.set(lead ? -lead.sgn * 12 : 5, 17, 15)); key.target.updateMatrixWorld();

    // cuerpos listos: miradas, estelas, cables y gas
    B.forEach((b, i) => {
      b.look(cam.position, b.lookW, b.nod); if (win && !(b.ti === wi)) squash(b); b.fist(-1, b.fist3); const vis = b.root.visible;
      const ta = !vis ? 0 : win ? (b.ti === wi ? seg(t, HIT - .2, .1) * (1 - seg(s, .25, .3)) * (t > HIT ? Math.max(t > HIT + .62 ? .35 : .05, Math.exp(-(t - HIT) * 16)) : 1) : 0) : beta > 11 ? .32 * seg(beta, 11, .3) * (x < 0 ? 1 : Math.exp(-x * 1.2)) : 0; b.trail.a.value = ta; b.trail.m.visible = ta > .01; b.trail.push(b.tip3, cam.position);
      { const lk = win ? (t < HIT + SLOW + .5 ? 1 - sm(seg(s, .14, .16)) : 0) : sm(seg(beta, 12.7, .9)), wn = win && b.ti === wi; aim(b, lk, wn ? Math.pow(seg(s, -.12, .17), 1.7) : 0); if (!wn) b.blades.forEach((m) => { m.visible = vis && !eggs.patata; m.scale.set(1, 1, win && s - b.late > -.004 ? .2 : 1); }); }
      if (b.tipT) { const out = 1 - seg(t, POSA + 1.85, .12), far = b.root.position.distanceTo(cam.position), tt = !fin && t > RAID && t < HOME - .3 ? 1 : 0; b.blades.forEach((m, j) => { m.visible = out > 0 && !eggs.patata; m.scale.set(1, 1, Math.max(.01, out * (fin ? FIN.S.hoja : 1))); m.updateWorldMatrix(true, false); const T_ = b.tipT[j]; T_.a.value = tt * .28; T_.m.visible = tt > 0 && vis; if (t > HOME) m.rotation.set(0, (j ? -1 : 1) * lerp(.35, -1.35, sm(seg(t, POSA + .15, .5))), 0); if (T_.m.visible) { const u0 = rtime(t); T_.path((h, o) => { const w = Math.max(RAID, u0 - h * .016); raidPos(b, w, o); o.y += .95; const A = w * 17 + j * Math.PI, R = Math.min(1.1, .5 + far * .004); o.x += Math.cos(A) * R; o.y += Math.sin(A) * R; }, cam.position, .035 + far * .0026); } }); }
      b.bones.hips.localToWorld(b.hipL.set(.2, .1, .04)); b.bones.hips.localToWorld(b.hipR.set(-.2, .1, .04));
      [1, -1].forEach((sd, j) => { const k = b.lz && vis ? (E1.copy(b.lz[j]), 1) : vis && !fin && !act ? cable(b, sd, t, E1) : 0; const near = b.hipL.distanceTo(cam.position); cables.set(i * 2 + j, sd > 0 ? b.hipL : b.hipR, E1, k, .0055 + Math.min(.05, near * .0012)); });
      const raidB = win && !fin && vis && b.ti === wi && t > RAID && t < HOME - .2, flying = raidB || (vis && !act && !win && beta > OPEN && beta < 13.8), dt = .03, base = Math.floor(t / dt);
      for (let k = 0; k < PUFF; k++) { const o = i * PUFF + k, j = base - k, tj = j * dt, age = (t - tj) / (PUFF * dt), bj = tj / BAR; let a = 0;
        if (raidB) { if (tj > RAID) a = 1; } else if (act) a = 0; else if (flying && t - tj >= 0 && (bj < CLIMB) === (beta < CLIMB)) { const f = bj < CLIMB ? flyF(b, bj) : 1, on_ = bj < CLIMB ? (f > .0 && ((f * 5.3 + b.id * .13) % 1) < .62) : bj < 10.4 || (bj > 10.6 && bj < 12.2) || bj > 13.2; if (on_) a = 1; }
        gas.a[o * 2] = age; gas.a[o * 2 + 1] = a; if (a) { raidB ? raidPos(b, rtime(tj), E2) : place(b, tj, E2); const R = age * .32; gas.p[o * 3] = E2.x + (rnd(j * 3 + i) - .5) * R; gas.p[o * 3 + 1] = E2.y + .95 + (rnd(j * 5 + i) - .5) * R - age * .15; gas.p[o * 3 + 2] = E2.z + (rnd(j * 7 + i) - .5) * R; } }
    });
    cables.flush(); gas.flush();

    // rayos: se cargan en los puños, estallan con el golpe y siguen chisporroteando
    const sd = Math.floor(t * 20), P0 = win && t > HIT ? wTeam[0].fist3 : K, big = win ? (t > HIT ? Math.exp(-(t - HIT) * 4) : 0) : x > 0 ? Math.exp(-x * 1.5) : 0;
    for (let i = 0; i < NB; i++) {
      const r1 = rnd(sd * 1.3 + i * 9), r2 = rnd(sd * 2.1 + i * 5), a = (i + r1 * .8) / NB * 6.283; let k = 0, w = .1;
      if (big > .04) { const sky = i < 3, L = sky ? 0 : 3.5 + r2 * 6; sky ? E1.set(P0.x + (i - 1) * 3 + r1 * 2, P0.y + 26, P0.z - 6) : E1.set(P0.x + Math.cos(a) * L, P0.y + Math.sin(a) * L * .7, P0.z + (r1 - .5) * 3); k = big * (sky ? .8 : r2 > .6 ? .3 : 0) * (win ? .4 : 1); w = sky ? .5 : win ? .06 : .16; sky ? bolts.set(i, E1, P0, k, sd, cam.position, w) : bolts.set(i, P0, E1, k, sd, cam.position, w); continue; }
      const idle = (win ? t < HIT : x > 0), charge = !win && x < 0 ? pre : 0; if ((idle && r2 > .66) || charge * r2 > .35) { const L = .5 + r1 * (idle ? 2.4 : .9); E1.set(P0.x + Math.cos(a) * L, P0.y + Math.sin(a) * L, P0.z + (r2 - .5)); k = idle ? .22 : charge * .3; w = .05; bolts.set(i, P0, E1, k, sd, cam.position, w); } else bolts.set(i, P0, P0, 0, 0, cam.position, 0);
    } bolts.flush();

    // destello
    F.star.position.copy(P0); F.star.quaternion.copy(cam.quaternion); const near = Math.min(1.15, cam.position.distanceTo(P0) / 5.4); F.star.scale.setScalar(3.4 * near); F.star.visible = U.star.value > .01;
    F.blaze.visible = U.blaze.value > .01; if (F.blaze.visible) { tmp.copy(K).sub(cam.position); F.blaze.position.copy(K).addScaledVector(tmp.normalize(), 3.1); F.blaze.quaternion.copy(cam.quaternion); F.blaze.scale.setScalar(15 * near); }
    F.lines.material.uniforms.uAs.value = g.W / g.H; if (!win && beta < CLIMB) F.lines.material.uniforms.uC.value.set(0, 0); else { tmp.copy(P0).project(cam); F.lines.material.uniforms.uC.value.set(tmp.x, tmp.y); }
    const flyNow = !win && beta > OPEN && beta < CLIMB && ((beta - OPEN) % D) / D > Fk + .05;
    U.lines.value = win ? (t > HIT - .4 && t < HIT + .5 ? .75 : 0) + (t > HIT + SLOW && t < HIT + SLOW + .5 ? .3 : 0) + (t > RAID && t < at_(5.2) ? .16 : 0) + cuts.reduce((m, k) => k.big ? Math.max(m, Math.exp(-Math.abs(t - k.t) * 7)) : m, 0) * .8 + (fin ? FIN.S.lines : 0) : act ? act.S.lines : flyNow ? .19 : beta > 13.15 && t < HUSH ? .18 : beta > 10.45 && t < HUSH ? .1 : 0; U.lines.value *= .6;
    const y = win ? t - HIT : x, C = win ? (wTeam[0].target ? wTeam[0].target.h0 : K) : K;
    w1.c.value.set('#ffe2a0').multiplyScalar(win ? .3 : 1); w2.c.value.copy(w1.c.value); w1.k.value = y < 0 ? -1 : y / (win ? 1.1 : .9); w2.k.value = y < .2 ? -1 : (y - .2) / 1.7;
    [w1, w2].forEach((w, i) => { w.m.position.copy(C); w.m.quaternion.copy(cam.quaternion); if (win && !i) w.m.rotateY((wi % 2 ? -1 : 1) * 1.05); w.m.scale.setScalar(win ? (i ? 3.6 : 2.2) : i ? 7 : 4.5); });
    sparks.o.value.copy(K);
    if (win) { const xs = Math.max(0, s), G = HIT + SLOW + .95; sparks.t.value = t < HIT ? .42 + t * .02 : .5 + xs * 1.5; sweat.t.value = -1; sweat.o.value.copy(C); sweat.d.value.copy(wTeam[0].out).multiplyScalar(-1); sweat.d.value.y = .35; const G2 = t > HOME - .3 ? HOME : G; slam.t.value = t < G2 ? -1 : t - G2; slam.o.value.set(0, .05, .2); wG.k.value = t < G2 ? -1 : (t - G2) / .9;
      const u = rtime(t); fin || W.sinewOff(); cuts.forEach((k) => { const a = u - k.t, live = a >= 0 && a < 6 , N = k.o.neck;
        { const e = a - 2.05, on = e > 0 && a < 6; k.vap.m.visible = on; k.vap.t.value = on ? e : -1; if (on) { k.vap.o.value.copy(N); k.vap.o.value.y = -22; } } [k.steam, k.jet, k.gush].forEach((b) => { b.m.visible = live; b.t.value = live ? a : -1; b.o.value.copy(N); }); if (live && a < 3.6) { if (a < 1.25 || !k.at) { k.at = W.stumpAt(k.o, k.at || v3(), k.dn || (k.dn = v3())).clone(); } k.jet.o.value.copy(k.at); k.jet.d.value.copy(k.dn); k.gush.d.value.set(-k.sx * .95, .3, .25); } if (k.big && a >= 0 && a < 1.6) W.sinew(k.o, a, .06, .085, -.03, .17); });
      // remolino del capitán en cada tajo grande
      { const c0 = wTeam[0].root.position, q = fin ? 0 : cuts.reduce((m, k) => k.big ? Math.max(m, 1 - Math.abs(u - .06 - k.t) / .34) : m, 0); swirl.a.value = Math.max(0, q) * .22; swirl.m.visible = q > 0; if (q > 0) { swirl.m.position.copy(c0); swirl.m.position.y += .95; swirl.m.quaternion.copy(cam.quaternion); swirl.m.rotateY(.5); swirl.m.scale.setScalar(Math.max(2.6, c0.distanceTo(cam.position) * .13)); } }
      const ra = t - at_(BESTIA.de.remate + .9); rain.m.visible = ra > 0 && ra < 9; rain.t.value = ra; 
      const lens = Math.max(fin ? FIN.S.lens : 0, ...cuts.filter((k) => k.big && k !== kills[0]).map((k) => { const a = t - k.t - (.42); return a < 0 ? 0 : Math.max(0, 1 - a / (.7)) * (.8); })); BL.lens(lens, t > at_(9)); wG.c.value.set('#ffc070').multiplyScalar(.6); }
    else { for (let i = 0; i < POOL; i++) { const a = recent('t', i, POOL, t), h = recent('hit', i, POOL, t);
        [muz[i], muzF[i]].forEach((m) => { const g_ = a ? t - a.t : -1; m.m.visible = g_ >= 0 && g_ < 1; m.t.value = g_; if (m.m.visible) { m.o.value.copy(a.from); m.d.value.copy(a.at).sub(a.from).normalize(); } });
        [bite[i], chips[i]].forEach((m) => { const g_ = h ? t - h.hit : -1; m.m.visible = g_ >= 0 && g_ < 1.3; m.t.value = g_; if (m.m.visible) m.o.value.copy(h.at); }); }
      ping.forEach((w, i) => { const h = recent('hit', i, 8, t), g_ = h ? (t - h.hit) / .4 : -1; w.k.value = g_ > 1 ? -1 : g_; w.m.visible = g_ >= 0 && g_ <= 1; if (w.m.visible) { w.c.value.set('#ffd9a0'); w.m.position.copy(h.at); w.m.quaternion.copy(cam.quaternion); w.m.scale.setScalar(.95); } });
      if (act) swirl.m.visible = false; else { const L_ = beta < CLIMB ? stage0[Math.max(0, Math.min(n - 1, Math.floor((beta - OPEN) / D)))] : stage0[0], q_ = beta > OPEN && beta < 11.2 ? L_.roll || 0 : 0; swirl.m.visible = q_ > .05; swirl.a.value = q_ * .1; if (q_ > .05) { swirl.m.position.copy(L_.root.position); swirl.m.position.y += .95; swirl.m.quaternion.copy(cam.quaternion); swirl.m.scale.setScalar(Math.max(1.9, L_.root.position.distanceTo(cam.position) * .16)); } }
      const f = Math.max(0, x); sparks.t.value = x < 0 ? -1 : .42 * (1 - Math.exp(-f * 3)) + f * .02; }

    // fotogramas de impacto: el golpe es doble (0 y +0,2 s), como en la canción
    const im = y, neg = !lens.impacto && ((im >= .045 && im < .12) || (!win && im >= .2 && im < .26)), hu = hush ? 'saturate(.35) contrast(1.15) brightness(.8)' : ''; g.canvas.style.filter = neg ? (win ? 'grayscale(1) contrast(1.7)' : im < .15 ? 'grayscale(1) invert(1) contrast(2.4)' : 'grayscale(1) contrast(2)') : hu;
    // tajos grandes: blanco, escena a oscuras con las pinceladas y vuelta
    let dark = 0, red = 0, wht = -1; U.ink.value = 0; if (win && !fin) { const k = cuts.find((o) => o.big && t >= o.t - .02 && t < o.t + .5); if (k) { const a = t - k.t, N = k.o.neck, R = k.o.sc * .3, e = k.sx, p = (x, y, z) => v3(N.x + x * R, N.y + y * R, N.z + z * R), i = kills.indexOf(k); if (!calm) { wht = a > .27 && a < .3 ? .35 : 0; }
      const in_ = Math.min(1, a / .28), bite = lerp(1.5, -.2, eo(in_, 2.4)); if (a >= 0 && a < .3) ST.add(p(e * 2.1, .32, -.5), p(e * 1, .1, i === 1 ? .9 : -.9), p(e * bite, .02, i === 1 ? .5 : -.5), .1, .09, .3, { seed: 1.3 + i + Math.floor(t * 12), stay: 1 });      // la hoja entra y se frena
      ST.add(p(e * 1.9, .3, -.6), p(0, .1, i === 1 ? 1.5 : -1.6), p(-e * 2.3, -.3, .3), .2, a - .27, .34, { seed: 4.1 + i }); ST.add([e * 1.3, .55 - i * .3], [.1, .05], [-e * 1.35, -.5 + i * .35], .12, a - .3, .22, { seed: 7.7 + i }); } }
    if (win) kills.forEach((k, i) => { if (!k.big) { const N = k.o.neck, R = k.o.sc * .22; ST.add(v3(N.x + k.sx * R * 1.6, N.y + R * .5, N.z + 3), v3(N.x, N.y + R * .3, N.z + R * 1.8), v3(N.x - k.sx * R * 1.6, N.y - R * .4, N.z + 3), .03, t - k.t, .26, { seed: i }); } });
    if (fin) { const Q = FIN.S; dark = Q.dark; red = Q.red; wht = Q.white; if (calm) { dark *= .5; wht *= .3; } if (Q.ink && !calm) g.canvas.style.filter = 'grayscale(1) contrast(3) invert(1)'; }
    if (win && !fin && t >= BACK && t < BACK + .9) wht = .97 * Math.exp(-(t - BACK) * 5);
    const k1 = wht;
    if (!win) { if (beta > .62 && beta < 1) red = .62; redL.style.opacity = red; }
    if (win) { const c = bar(t); if (c > 4.45 && c < 4.62) red = .62; darkQ.material.uniforms.uA.value = dark; darkQ.visible = dark > 0; redL.style.opacity = red; } ST.end(cam);
    white2.style.opacity = win && k1 >= 0 ? k1 : win ? (im >= 0 && im < .045 ? .9 : im >= .12 ? .16 * Math.exp(-(im - .12) * 14) : 0) : im < 0 ? 0 : im < .045 ? 1 : im < .12 ? 0 : im < .2 ? .35 : im < .26 ? 0 : Math.exp(-(im - .26) * 2.8);
    // fotogramas de impacto dibujados: tinta, negativo y rojo, a 24 por segundo
    { let m = 0, p = null, sd_ = 0; if (!calm && lens.impacto) { const SI = fin ? FIN.S : act ? act.S : null; if (SI && SI.imp) { m = SI.imp; p = SI.ip; sd_ = SI.is; } else for (const o of golpes) { const i = Math.floor((t - o.t) / .0417); if (t >= o.t && i < o.L.length) { m = o.L[i]; p = o.p(); sd_ = i + Math.floor(o.t * 7); break; } } }
      if (lens.impacto) { let x_ = .5, y_ = .5; if (p) { tmp.copy(p).project(cam); if (tmp.z < 1) { x_ = cl(tmp.x * .5 + .5, .05, .95); y_ = cl(tmp.y * .5 + .5, .05, .95); } } lens.impacto(m, x_, y_, sd_); bocaV.style.opacity = fin ? FIN.S.vin : 0; }
      if (m) { g.canvas.style.filter = ''; white2.style.opacity = 0; darkQ.visible = false; redL.style.opacity = 0; } }
    if (g.post.ca) { const c = fin && FIN.S.imp || golpes.some((o) => t >= o.t && t < o.t + o.L.length * .0417) ? 0 : .0009 + (im > 0 ? .006 * Math.exp(-im * 4) : flyNow ? .0012 : 0); g.post.ca.offset.set(c, c); }
    layer.classList.toggle('tt-bars', win ? t > HIT - .4 && t < HOME - .9 : t < FLASH);
    on(open, BAR - .02, OPEN * BAR - .12, win ? -1 : t); names.forEach((e, i) => on(e, t0(i) * BAR + .1, (t0(i) + D) * BAR - .25, win ? -1 : t)); on(roster, FLASH + 1.1, 1e9, win ? -1 : t); champ && on(champ, POSA + .25, 1e9, t);
    BL && BL.render(); W.wet.render(cam, [W.sky], key.shadow.map && (!sun.castShadow || sun.shadow.map) && !fin && cam.position.y > .05 && cam.position.y < 14 && Math.abs(cam.position.z) < 40); if (fin && FIN.S.foco) foco.a = FIN.S.foco; if (act && act.S.foco) foco.a = act.S.foco; if (lens.mirada) { const c = win ? bar(t) : 0; lens.mirada(win ? (c < 1.85 ? 'choque' : c >= 100 ? (c > 102.24 && c < 102.58 ? 'boca' : 'llano') : c < 10.1 ? 'llano' : c < BESTIA.de.sombra ? 'noche' : c < BESTIA.de.cabeza ? 'bestia' : 'triunfo') : act ? act.S.look : beta < 1 ? 'llano' : beta < OPEN ? 'choque' : beta < CLIMB ? 'calle' : t < HUSH ? 'llano' : x < 0 ? 'silencio' : 'choque'); } if (foco.a) foco.d = cam.position.distanceTo(foco.l || shot.l); lens.focus(foco.d, foco.a); lens.halo && lens.halo(win && t >= POSA ? .22 : 1); lens.set(cam, t, calm ? 0 : 1); last = t;
  }
  if (window.__qa) { window.__qaW = W; window.__qaFn = (t) => { frame(t); cam.updateMatrixWorld(); return CU.auditoria(t, { B, titanes: W.beast ? [...W.giants, W.beast] : W.giants, cam }); }; }
  frame(0); last = -1; BL && BL.ready();
  // el reloj sigue a la canción (si no suena, corre solo)
  const at = win ? X.A.winAt : 0; let clk = 0;
  // compases de la canción → compases de la escena: donde hay coreografía el tiempo va más despacio; en los golpes, a la par
  const RITMO = win ? [[0, 0], [3.5, 3.5], [19.4, 14.1], [19.4 + (BESTIA.fin + EX - 14.1) * 1.25, BESTIA.fin + EX], [120, BESTIA.fin + EX + 100.6 - (BESTIA.fin + EX - 14.1) * 1.25]] : [[0, 0], [3, 2], [13, 8], [16, 10], [21.3, 13.3], [22, 14], [90, 82]], fuera = win ? HIT : 0;
  const ritmo = (t) => { const c = (t - fuera) / BAR; if (c <= 0) return t; let i = 0; while (i < RITMO.length - 2 && c > RITMO[i + 1][0]) i++; const [a, x] = RITMO[i], [b, y] = RITMO[i + 1]; return fuera + (x + (c - a) / (b - a) * (y - x)) * BAR; };
  g.start((et, dt) => {
    clk += Math.min(dt, .25); const a = X.song; if (a && !a.paused && !a.ended && a.currentTime > at + .02) { const d = a.currentTime - at - clk; clk += Math.abs(d) > .2 ? d : d * .12; }
    frame(window.__ringT ?? ritmo(Math.max(0, clk)));
  });
}
