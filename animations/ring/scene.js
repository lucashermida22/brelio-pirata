import { $, esc, faceInner, loadImg, photoFor, emojiFor, quality } from '@kit';
import { boxerGeometry, faceGeometry, makeBoxer, mixPose, POSE } from './boxer.js';
import { buildArena, buildFx, makeTrail } from './arena.js';

// Tiempos (s). Todo sale de `t`, sin simulación: se puede pausar, rebobinar o atar a la canción.
const SYNC = { flash: null };                 // con música: segundo exacto del destello (null = lo que dure la presentación)
const INTRO = 3.4, AIR = 5.4;                 // presentación del pabellón · duración del salto
const HIT = 1.35, SLOW = 1.7;                 // victoria: segundo del impacto · cuánto dura la cámara lenta
const CORNER = ['#d3202b', '#1f5fe0', '#e0a21b', '#1c9a58', '#7c3fd6', '#e2661a'];   // roja, azul, dorada…

export const warm = (T) => { boxerGeometry(T, !quality().mob); };

const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t, a, d) => cl((t - a) / d);
const sm = (x) => x * x * (3 - 2 * x), eo = (x) => 1 - Math.pow(1 - x, 3), ei = (x) => x * x * x, lerp = (a, b, k) => a + (b - a) * k;
const rnd = (i) => { const s = Math.sin(i * 78.233 + 4.1) * 43758.5453; return s - Math.floor(s); };

function faceTexture(name, img, tex) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#e9b890'; g.fillRect(0, 0, 512, 512);
  let skin = '#d9a077';
  if (img) {
    const s = Math.min(img.width, img.height); g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 512, 512);
    try {                                          // el cuerpo toma el tono de la piel de la foto (si parece piel)
      const d = g.getImageData(176, 230, 160, 110).data, a = [0, 0, 0]; for (let i = 0; i < d.length; i += 16) { a[0] += d[i]; a[1] += d[i + 1]; a[2] += d[i + 2]; }
      const [r, gg, b] = a.map((v) => v / (d.length / 16)); if (r > gg * 1.06 && gg > b * 1.02 && r > 60 && r < b * 3) skin = `rgb(${r * .85 + 22 | 0},${gg * .85 + 16 | 0},${b * .85 + 12 | 0})`;
    } catch (e) { /* lienzo no legible */ }
  } else { g.font = '390px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emojiFor(name), 256, 284); }
  const v = g.createRadialGradient(256, 256, 170, 256, 256, 262); v.addColorStop(0, 'rgba(20,6,4,0)'); v.addColorStop(1, 'rgba(20,6,4,.6)'); g.fillStyle = v; g.fillRect(0, 0, 512, 512);   // sombra del casco
  return { map: tex(c), skin };
}
function shortsTexture(col, tex) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = col; g.fillRect(0, 0, 512, 256); g.fillStyle = '#f4efe4';
  g.fillRect(0, 0, 30, 256); g.fillRect(482, 0, 30, 256);                     // raya lateral (costura exterior)
  g.fillRect(0, 212, 512, 11);
  return tex(c);
}

export async function playRing(X) {
  const { win, later } = X, layer = $('#vsLayer'), fx = $('#vsFx');
  const all = win ? (X.opts.all || X.teams) : X.teams, wi = win ? Math.max(0, X.opts.winIdx ?? 0) : -1, n = all.length;
  const cols = all.map((t, i) => CORNER[i] || t.bar || '#888888');
  const people = all.flatMap((t, ti) => t.members.map((m, k) => ({ m, k, ti, n: t.members.length })));
  const [imgs] = await Promise.all([Promise.all(people.map((p) => loadImg(photoFor(p.m.name)))), document.fonts?.load('40px Anton').catch(() => {})]);
  if (!X.isOpen()) return;
  const g = await X.three({ clear: 0x04050a, fov: 38, tone: 'aces_filmic', exposure: 1.05, env: true, envIntensity: .22, ao: false,
    bloom: { intensity: .75, radius: .72, threshold: .92, smoothing: .3 }, vignette: { offset: .28, darkness: .62 }, ca: .0009, grain: .05 });
  if (!g) return X.fallback('kawaii');
  if (!X.isOpen()) return;
  const { T, scene, cam, tex, q } = g, v3 = (x, y, z) => new T.Vector3(x, y, z);
  const S = X.kit.synth(); S && X.onClose(() => S.close());
  const un = (v) => ({ value: v });
  const U = { time: un(0), dust: un(0), light: un(0), lightA: un(0), lightB: un(0), hype: un(0), px: un(800), blaze: un(0), star: un(0), lines: un(0), ink: un(0), conf: un(-1) };
  const arena = buildArena(g, [cols[0], cols[1] || cols[0]], U), F = buildFx(g, U);

  // ---- luces ----
  const hemi = new T.HemisphereLight(0x9fb4e6, 0x3a2a22, .25); scene.add(hemi);
  const key = new T.SpotLight(0xfff0d8, 0, 0, .62, .55, 0); key.position.set(1.4, 9.5, 2.6); key.target.position.set(0, 0, 0); key.castShadow = true;
  key.shadow.mapSize.set(q.shadow, q.shadow); key.shadow.camera.near = 3; key.shadow.camera.far = 16; key.shadow.bias = -.0005; key.shadow.normalBias = .02; key.shadow.radius = 4; scene.add(key, key.target);
  const rim = [0, 1].map((i) => { const l = new T.SpotLight(new T.Color(cols[i] || cols[0]).lerp(new T.Color('#ffffff'), .25), 0, 0, .9, .8, 0); l.position.set(i ? 6 : -6, 4.4, -5); l.target.position.set(0, 1.2, 0); scene.add(l, l.target); return l; });
  const boom = new T.PointLight(0xffdca0, 0, 0, 1.1); scene.add(boom);

  // ---- boxeadores ----
  const geo = boxerGeometry(T, !q.mob), fgeo = faceGeometry(T);
  const std = (o) => new T.MeshStandardMaterial({ vertexColors: true, ...o });
  const kit = cols.map((c) => ({ team: std({ color: c, roughness: .33 }), sh: std({ map: shortsTexture(c, tex), roughness: .5 }) }));
  const black = std({ color: 0x16171c, roughness: .45 }), white = std({ color: 0xefe9dc, roughness: .55 });
  const ang = (ti) => (n <= 2 ? (ti ? 0 : Math.PI) : Math.PI + ti * Math.PI / (n - 1))   /* con más de dos, en semicírculo: nadie da la espalda a la cámara */;
  const sitH = new T.CylinderGeometry(.2, .22, .06, 24), leg = new T.CylinderGeometry(.018, .022, .44, 8), red = kit.map((k) => new T.MeshStandardMaterial({ color: k.team.color, roughness: .5 }));
  const B = people.map((p, i) => {
    const { map, skin } = faceTexture(p.m.name, imgs[i], tex);
    const b = makeBoxer(T, geo, [std({ color: skin, roughness: .44 }), kit[p.ti].team, black, white, kit[p.ti].sh], new T.MeshStandardMaterial({ map, roughness: .6, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .16 }), fgeo);
    scene.add(b.root);
    const a = ang(p.ti), out = v3(Math.cos(a), 0, Math.sin(a)), side = v3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(p.ti === 0 ? -1 : 1);   // side apunta a cámara (+z) en los dos equipos
    const sp = Math.min(1, (n <= 2 ? 5.4 : n === 3 ? 3.4 : 2.4) / Math.max(1, p.n)), off = (p.k - (p.n - 1) / 2) * sp;
    const seat = out.clone().multiplyScalar(2.95 - Math.abs(off) * .06).addScaledVector(side, off);
    // en el aire: el primero llega al centro y los demás se abren en abanico, los de atrás más altos
    const r = Math.ceil(p.k / 2), sg = p.k === 0 ? 0 : (p.k % 2 ? -1 : 1), sc = n > 2 ? .62 : 1;
    const slot = out.clone().multiplyScalar((n > 2 ? 1.15 : .92) + r * .62 + (sg > 0 ? .18 : 0)).addScaledVector(side, sg * (.35 + r * .5) * sc);
    slot.y = 1.05 + (sg < 0 ? .25 + r * .42 : sg > 0 ? -.12 - r * .17 : 0); slot.y = Math.max(.35, slot.y);
    const st = new T.Group(); const top = new T.Mesh(sitH, red[p.ti]); top.position.y = .45; st.add(top); [0, 1, 2, 3].forEach((j) => { const l = new T.Mesh(leg, arena.stoolMat); const A = j * Math.PI / 2 + .78; l.position.set(Math.cos(A) * .15, .22, Math.sin(A) * .15); l.rotation.set(Math.sin(A) * .16, 0, -Math.cos(A) * .16); st.add(l); });
    st.traverse((o) => { o.castShadow = o.receiveShadow = true; }); st.position.copy(seat); scene.add(st);
    return { ...p, ...b, out, side, seat, slot, stool: st, yaw: Math.atan2(-out.x, -out.z), id: i, buf: new Float32Array(POSE.sit.length), buf2: new Float32Array(POSE.sit.length), fist3: v3(), trail: makeTrail(T, scene, new T.Color(cols[p.ti]).lerp(new T.Color('#ffd9a0'), .15), 18) };
  });
  const stage0 = B.filter((b) => b.k === 0);
  const ghost = v3();

  // ---- coreografía de la presentación ----
  const per = n <= 1 ? 3.4 : n === 2 ? 3.1 : Math.max(1.5, 7 / n);
  let bell = INTRO + per * n, leap = bell + 1.75;
  let flash = leap + AIR;
  if (SYNC.flash) { const d = SYNC.flash - flash; bell += d; leap += d; flash += d; }
  const DONE = flash + 2.4;
  const airU = (x) => (x < .42 ? .4 * eo(x / .42) : x < AIR - .4 ? .4 + .42 * (x - .42) / (AIR - .82) : .82 + .18 * ei(cl((x - AIR + .4) / .4)));

  function inAir(b, u, live) {
    const e = b.root.position; e.lerpVectors(ghost.copy(b.seat).addScaledVector(b.out, -.55), b.slot, u); e.y = b.slot.y * Math.sin(Math.min(1, u * 1.02) * Math.PI / 2) + live;
    b.pivot.rotation.set(lerp(-.1, .16, u) + (b.k % 3 - 1) * .08, 0, (b.k % 2 ? 1 : -1) * .08 * (b.k ? 1 : 0));
    mixPose(POSE.crouch, POSE.leap, sm(cl(u / .3)), b.buf); mixPose(b.buf, POSE.freeze, sm(seg(u, .84, .16)), b.buf);
    b.buf[24] += (rnd(b.id) - .5) * .5; b.buf[30] += (rnd(b.id + 9) - .5) * .4;   // cada uno con sus piernas
  }
  function actIntro(b, t) {
    b.root.rotation.y = b.yaw; b.pivot.rotation.set(0, 0, 0);
    const br = Math.sin(t * 2.1 + b.id * 1.7), up = INTRO + per * b.ti + .5 + b.k / Math.max(1, b.n) * (per - 1);
    if (t < leap) {
      const rise = sm(seg(t, bell + .05 + rnd(b.id) * .18, .55)), duck = sm(seg(t, leap - .5, .42));
      const k = sm(seg(t, up, .55)); mixPose(POSE.sit, POSE.ready, k, b.buf);
      b.buf[5] += br * .025; b.buf[8] += br * .02;
      const bump = Math.sin(seg(t, up + .45, .5) * Math.PI) * .22; b.buf[14] -= bump; b.buf[20] += bump;     // choca los guantes
      b.nod = lerp(.75, .05, k) * (1 - rise); b.lookW = lerp(.12, .42, k);
      if (rise > 0) { mixPose(b.buf, POSE.guard, rise, b.buf2); mixPose(b.buf2, POSE.crouch, duck, b.buf); b.buf[1] = cl((rise - .35) / .4); b.buf[0] = lerp(-.425, 0, rise); }
      b.root.position.copy(b.seat).addScaledVector(b.out, -.55 * rise); b.root.position.y = rise > .9 && !duck ? Math.abs(Math.sin(t * 7 + b.id)) * .035 : 0;
    } else {
      const u = t < flash ? airU(t - leap) : 1, live = t > flash ? Math.sin((t - flash) * .7 + b.id * 1.3) * .035 : 0;
      inAir(b, u, live); b.lookW = .5;
    }
  }

  // ---- coreografía de la victoria ----
  // tiempo de la escena: congelado → golpe → cámara lenta → normal
  const warp = (t) => { const x = t - HIT; if (x < 0) return x; if (x < SLOW) return x * .05; const y = x - SLOW; return SLOW * .05 + (y < .5 ? .05 * y + .95 * y * y : .05 * .5 + .95 * .25 + (y - .5)); };
  const wTeam = B.filter((b) => b.ti === wi), losers = B.filter((b) => b.ti !== wi);
  if (win) {
    const p = v3(), h = v3(), camP = v3(0, 2, 6);
    losers.forEach((b) => { inAir(b, 1, 0); b.root.rotation.y = b.yaw; b.pose(b.buf); b.look(camP, .3); b.headPos(b.h0 = v3()); });
    wTeam.forEach((b, i) => {
      inAir(b, 1, 0); b.root.rotation.y = b.yaw; b.pose(POSE.strike); b.root.updateMatrixWorld(true); b.fist(-1, p);
      const L = losers.length ? losers[i % losers.length] : null; b.target = L; if (L && !L.by) { L.by = b; L.order = i; }
      b.adv = L ? h.copy(L.h0).sub(p).addScaledVector(b.out, .24).clone() : b.out.clone().multiplyScalar(-.4);
      b.adv.y -= i >= losers.length ? .35 : .02; b.late = i ? .07 + (i % 4) * .09 : 0;
    });
    losers.forEach((b, i) => { if (!b.by) { b.by = wTeam[i % wTeam.length]; b.order = i; } b.late = b.order ? .07 + (b.order % 4) * .09 : 0;
      b.fly = b.out.clone().addScaledVector(b.side, (rnd(b.id + 3) - .5) * .5).normalize(); });
  }
  const line = (b) => ({ x: (b.k - (b.n - 1) / 2) * Math.min(1.12, 6 / b.n), z: b.n > 1 ? .35 - Math.abs(b.k - (b.n - 1) / 2) * .16 : .3 });
  function actWin(b, t) {
    const s = warp(t) - b.late, won = b.ti === wi, live = Math.sin(t * .8 + b.id * 1.3) * .03 * (1 - seg(t, HIT - .3, .2));
    inAir(b, 1, live); b.root.rotation.y = b.yaw; b.lookW = .5; b.nod = 0;
    const R = -.17;
    if (won) {
      const k = sm(seg(s, R, .17)); mixPose(b.buf, POSE.strike, k, b.buf2); b.buf.set(b.buf2);
      b.root.position.addScaledVector(b.adv, eo(seg(s, R, .17)));
      if (s > .1) {
        const f = s - .1, y0 = b.root.position.y, y = y0 - 4.6 * f * f, tl = Math.sqrt(y0 / 4.6);
        b.root.position.y = Math.max(0, y);
        const la = sm(seg(f, tl - .22, .24)), P = line(b), turn = sm(seg(f, tl + .62, .6)), pose = [POSE.win0, POSE.win1, POSE.win2][b.k % 3];
        mixPose(b.buf, POSE.land, la, b.buf2); mixPose(b.buf2, pose, turn, b.buf);
        b.pivot.rotation.x *= 1 - la; b.pivot.rotation.z *= 1 - la;
        const go = sm(seg(f, tl - .3, 1.3)); b.root.position.x = lerp(b.root.position.x, P.x, go); b.root.position.z = lerp(b.root.position.z, P.z, go);
        b.root.rotation.y = b.yaw + Math.atan2(Math.sin(-b.yaw), Math.cos(-b.yaw)) * turn;
        if (f > tl + 1.2) { const j = f - tl - 1.2; b.root.position.y = Math.max(0, Math.sin(j * 4.4 + b.k * 1.1)) * .12 * sm(cl(j)); }
        b.lookW = lerp(.5, .55, turn); b.nod = -.1 * turn;
      }
    } else if (s > 0) {
      mixPose(b.buf, POSE.hit, eo(seg(s, 0, .1)), b.buf2);
      const x0 = Math.hypot(b.slot.x, b.slot.z), dur = .62, k = seg(s, 0, dur), y0 = b.root.position.y, end = 2.75 + rnd(b.id) * .35;
      const e = 1 - Math.pow(1 - k, 1.7); b.root.position.addScaledVector(b.fly, (end - x0) * e);
      const T1 = .78, d = seg(s, 0, T1), lying = -.8; b.root.position.y = s < T1 ? lerp(y0, lying, d * d) + Math.sin(d * Math.PI) * .75 : lying + Math.abs(Math.sin(seg(s, T1, .45) * Math.PI)) * .16;
      const flips = b.order !== 0 && b.id % 3 === 1 ? 1 : 0; b.pivot.rotation.set(lerp(b.pivot.rotation.x, -Math.PI / 2 - flips * Math.PI * 2, Math.pow(d, .9)), 0, Math.sin(d * Math.PI) * .4 * (b.id % 2 ? 1 : -1));
      mixPose(b.buf2, POSE.down, sm(seg(s, .45, .5)), b.buf); b.lookW = .35;
    }
  }

  // punto del choque: entre los puños de los que llegan primero
  const K = v3(), tmp = v3(), tmp2 = v3();
  stage0.forEach((b) => { inAir(b, 1, 0); b.root.rotation.y = b.yaw; b.pose(b.buf); b.root.updateMatrixWorld(true); K.add(b.fist(-1, tmp)); }); K.multiplyScalar(1 / stage0.length);
  if (n === 2) { K.x = 0; } else if (n > 2) { K.x = K.z = 0; }
  if (n === 1) K.addScaledVector(stage0[0].out, -.35);
  const maxN = Math.max(...all.map((t) => t.members.length));

  // ---- efectos puntuales ----
  const sparks = F.burst(q.mob ? 260 : 700, { color: '#ffc46a', speed: 9, grav: 2.2, drag: 1.5, size: .05, life: 2.6 });
  const embers = F.burst(q.mob ? 160 : 420, { color: '#ff9a3c', speed: 3.4, grav: -.25, drag: .7, size: .045, life: 7 });
  const kick = all.map(() => F.burst(q.mob ? 90 : 220, { color: '#b9ab98', speed: 3.2, up: 1.3, grav: .8, drag: 2.4, size: .3, flat: .9, add: false, life: 1.3 }));
  const sweat = F.burst(q.mob ? 160 : 420, { color: '#dff0ff', speed: 7, grav: 5, drag: 1.6, size: .02, cone: .55, life: 1 });
  const slam = F.burst(q.mob ? 120 : 300, { color: '#c2b49e', speed: 4.2, up: 1, grav: .6, drag: 2, size: .34, flat: .93, add: false, life: 1.7 });
  const w1 = F.wave(), w2 = F.wave(), w3 = F.wave(), wG = F.wave(); wG.m.rotation.x = -Math.PI / 2; wG.m.scale.setScalar(4.5); wG.m.position.y = .03;

  // ---- interfaz ----
  const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; fx.appendChild(d); return d; };
  const white2 = el('rg-white'), names = all.map((t, ti) => el('rg-lower' + (ti % 2 ? ' r' : ''), `<small>${n === 2 ? (ti ? 'y en el lado contrario' : 'en este lado') : 'asalto ' + (ti + 1)}</small><b>${esc(t.name)}</b><ul>${t.members.map((m) => `<li>${esc(m.name)}</li>`).join('')}</ul>`));
  names.forEach((x, i) => x.style.setProperty('--c', cols[i]));
  const open = el('rg-open', '<small>lerelio boxing presenta</small><b>El último asalto</b>');
  const roster = el('rg-roster n' + Math.min(4, n), all.map((t, ti) => `<section class="${ti % 2 ? 'r' : 'l'}${t.members.length > 5 ? ' two' : ''}" style="--c:${cols[ti]}"><h3>${esc(t.name)}</h3>${t.members.map((m, k) => `<p style="--i:${k}"><i>${faceInner(m.name)}</i><span>${esc(m.name)}</span></p>`).join('')}</section>`).join(''));
  const ko = el('rg-ko', '<b>K.O.</b>');
  const champ = win ? el('rg-champ', `<small>ganador por K.O.</small><b>${esc(all[wi].name)}</b><div>${all[wi].members.map((m, k) => `<p style="--i:${k}"><i>${faceInner(m.name)}</i><span>${esc(m.name)}</span></p>`).join('')}</div>`) : null;
  if (champ) champ.style.setProperty('--c', cols[wi]);
  const on = (e, a, b, t) => e.classList.toggle('on', t >= a && t < b);

  // ---- cámara ----
  const portrait = () => g.W / g.H < .9;
  const wide = (f) => (portrait() ? f * 1.38 : f);   // en vertical, más angular
  const fit = (d, half, fov) => Math.max(d, half / (Math.tan(wide(fov) * Math.PI / 360) * (g.W / g.H)));
  const shot = { p: v3(), l: v3(), f: 38, r: 0 };
  const set = (px, py, pz, lx, ly, lz, f = 38, r = 0) => { shot.p.set(px, py, pz); shot.l.set(lx, ly, lz); shot.f = wide(f); shot.r = r; };
  const stillHalf = 1.9 + Math.ceil((maxN - 1) / 2) * .55;
  function stillShot(x) {      // el encuadre final, con un vaivén lentísimo
    const a = Math.sin(x * .16) * .13, d = fit(5.2, stillHalf * (portrait() ? 1.05 : 1.3), 38);
    set(Math.sin(a) * d, portrait() ? 1.7 : 1.15, Math.cos(a) * d, 0, K.y - (portrait() ? .1 : .28), 0, 38, Math.sin(x * .21) * .012);
  }
  function camIntro(t) {
    if (t < INTRO) { const k = sm(t / INTRO), a = lerp(.95, .35, k), d = fit(lerp(13, 8.6, k), 4.4, 40); return set(Math.sin(a) * d, lerp(6.2, 2.3, k), Math.cos(a) * d, 0, lerp(1.6, .95, k), 0, 40); }
    if (t < bell) {
      const ti = Math.min(n - 1, Math.floor((t - INTRO) / per)), k = (t - INTRO - ti * per) / per, T0 = B.filter((b) => b.ti === ti), b0 = T0[0], b1 = T0[T0.length - 1];
      const c = tmp.lerpVectors(b0.seat, b1.seat, lerp(.12, .88, sm(k)));
      if (T0.length === 1) c.addScaledVector(b0.side, lerp(-.25, .25, k));
      const d = portrait() ? 2.5 : 2.05; tmp2.copy(c).addScaledVector(b0.out, -d).addScaledVector(b0.side, lerp(.95, .35, k));
      return set(tmp2.x, lerp(.72, .98, k), tmp2.z, c.x, 1.0, c.z, 40, (ti % 2 ? 1 : -1) * .035);
    }
    if (t < leap - .55) { const k = sm(seg(t, bell, 1.2)), d = fit(6.6, 3.7, 40); return set(lerp(-.8, .5, k), lerp(.5, .42, k), d, 0, 1.15, 0, 40); }
    const x = t - leap;
    if (x < .75) { const k = (x + .55) / 1.3, d = fit(5.4, 3.6, 46); return set(.3, .28, d * lerp(1, .93, k), 0, lerp(.75, 2.1, sm(seg(x, 0, .6))), 0, 46, -.03); }   // despegue a ras de lona
    const m = Math.max(1, Math.min(2, n)), D = 1.5;
    for (let i = 0; i < m; i++) if (x < .75 + D * (i + 1)) {   // plano corto de cada capitán, puño atrás
      const b = stage0[i], k = (x - .75 - D * i) / D, p = b.root.position, dd = portrait() ? 3.9 : 3.15;
      tmp.copy(p).addScaledVector(b.out, -dd * lerp(.86, .62, k)).addScaledVector(b.side, dd * lerp(.42, .85, k)); tmp.y = p.y + lerp(.5, 1.0, k);
      const c = tmp2.copy(p).addScaledVector(b.out, .1); return set(tmp.x, tmp.y, tmp.z, c.x, p.y + 1.45, c.z, 40, (i ? -1 : 1) * lerp(.1, .02, k));
    }
    if (x < AIR) { const k = seg(x, .75 + D * m, AIR - .75 - D * m), a = lerp(-.55, 0, sm(k)), d = fit(lerp(5.2, 5.4, k), stillHalf * 1.2, 42); return set(Math.sin(a) * d, lerp(3.2, 1.15, sm(k)), Math.cos(a) * d, 0, lerp(2.1, K.y - .28, k), 0, lerp(46, 38, k), lerp(.07, 0, k)); }
    stillShot(t - flash);
  }
  function camWin(t) {
    if (t < HIT - .42) return stillShot(t * .5);
    const w0 = wTeam[0], x = t - HIT;
    if (x < SLOW + .12) {        // el guante en la cara, a cámara lenta
      const L = w0.target || w0, h = L.h0 || K, k = seg(x, -.42, SLOW + .5), d = portrait() ? 3.1 : 2.35, a = lerp(-.32, .42, k) * (wi ? -1 : 1) + (Math.abs(w0.out.z) > .5 ? 1.15 : 0), fx_ = x > 0 && w0.target ? (L.root.position.x - L.slot.x) * .6 : 0, fz_ = x > 0 && w0.target ? (L.root.position.z - L.slot.z) * .6 : 0;
      const sx = -w0.out.x; return set(h.x + fx_ * .7 + Math.sin(a) * d - sx * .22, h.y + lerp(-.42, .1, k), h.z + Math.cos(a) * d, h.x + fx_ - sx * .2, h.y - .1, h.z + fz_, lerp(42, 36, eo(cl(k * 3))), (wi ? -1 : 1) * .09 * (1 - k));
    }
    if (x < SLOW + 1.35) { const k = seg(x, SLOW + .12, 1.2), d = fit(7, 3.9, 42); return set(lerp(1.4, .2, k) * (wi ? -1 : 1), lerp(1.1, .75, k), d, 0, 1.25, 0, 42); }
    const y = x - SLOW - 1.35, a = Math.sin(y * .22) * .32, hw = wTeam.length * Math.min(1.12, 6 / wTeam.length) / 2 + .55, d = fit(lerp(5.6, 4.7, sm(cl(y / 2))), hw * (portrait() ? 1.05 : 1.15), 36);
    set(Math.sin(a) * d, lerp(.38, .72, sm(cl(y / 3))), Math.cos(a) * d + .3, 0, portrait() ? 1.2 : 1.32, .2, 36);
  }

  // ---- sonido (sintetizado mientras no hay canción) ----
  const mute = !!X.song, sfx = (f, ...a) => S && S[f] && S[f](...a);
  const cues = win ? [
    [.05, () => sfx('heart')], [.75, () => sfx('heart')], [HIT - .3, () => sfx('whoosh')], [HIT, () => { sfx('punch', 1); sfx('boom', true); }],
    [HIT + SLOW + .35, () => { sfx('punch', .8); }], [HIT + SLOW + .95, () => { sfx('punch', .9); sfx('crowd', 6); }], [HIT + SLOW + 1.3, () => { sfx('bell', 3); if (!mute) sfx('chord'); }],
  ] : [
    [.25, () => { if (!mute) sfx('drone'); sfx('crowd', 4); }], [.55, () => sfx('clunk')], [1.15, () => sfx('clunk')], [1.6, () => sfx('clunk')],
    ...B.map((b) => [INTRO + per * b.ti + .95 + b.k / b.n * (per - 1), () => sfx('punch', .28)]),
    [bell, () => { sfx('bell', 1); sfx('crowd', 4); }], [leap, () => { sfx('punch', .8); sfx('whoosh'); }], [leap + .75, () => sfx('heart')], [leap + 1.55, () => sfx('heart')], [leap + 2.3, () => sfx('heart')], [leap + 3.05, () => sfx('heart')],
    [flash - 2.1, () => { if (!mute) sfx('riser', 2.1); }], [flash, () => { sfx('boom', true); sfx('rumble', 4.5); }],
  ];
  if (win) { cues.push([HIT + SLOW + 2.6, () => X.done()]); } else cues.push([DONE, () => X.done()]);

  // ---- fotograma ----
  let last = -1; const Z = v3(0, 0, 1), side = arena.sides;
  function frame(t, dt) {
    U.time.value = t;
    if (t > last) cues.forEach(([c, f]) => { if (c > last && c <= t && t - c < .4) f(); });
    const s = win ? warp(t) : 0, air = !win && t > leap, froz = win ? t < HIT - .17 : t > flash;
    U.dust.value = win ? 40 + (froz ? t * .1 : t) : t > flash ? flash + (t - flash) * .1 : t;

    // luces del pabellón
    const flick = (a) => (t < a ? 0 : t < a + .06 ? 1.4 : t < a + .12 ? .2 : 1);
    const L = win ? 1 : flick(1.6), LA = win ? 1 : flick(.55), LB = win ? 1 : flick(1.15);
    const fl = win ? 1 - seg(t, HIT, .2) : (t < flash ? 0 : 1), pre = win ? 0 : seg(t, flash - .4, .4);    // el resplandor del choque
    const wg = win ? sm(seg(t, HIT + SLOW + 1, 1)) : 0;
    U.light.value = L * (1 - fl * .55); U.lightA.value = LA * (1 - fl * .4) * (win ? (wi === 0 ? 1 + wg : 1 - wg * .7) : 1); U.lightB.value = LB * (1 - fl * .4) * (win ? (wi === 1 ? 1 + wg : 1 - wg * .7) : 1);
    key.intensity = 5.2 * L * (1 - fl * .72); key.color.set(0xfff0d8); hemi.intensity = .16 + .3 * L * (1 - fl * .3);
    const rk = air || win ? 9 : 5; rim[0].intensity = rk * LA; rim[1].intensity = rk * LB;
    arena.lampM.color.setScalar(.05 + 5 * L);
    U.hype.value = win ? sm(seg(t, HIT + SLOW, 1)) : (t > bell ? .35 : .05);

    // el destello
    const x = t - flash, kick0 = win ? 0 : x < 0 ? 0 : Math.exp(-x * 2.2), pulse = 1 + Math.sin(t * 1.9) * .05;
    boom.position.copy(K).addScaledVector(Z, .15);
    boom.intensity = win ? fl * 10 * pulse + 16 * Math.exp(-Math.max(0, t - HIT) * 6) * (t > HIT ? 1 : 0) : pre * pre * 22 * (x < 0 ? 1 : 0) + (x >= 0 ? 10 * pulse + kick0 * 40 : 0);
    U.blaze.value = win ? fl : (x < 0 ? 0 : 1 + kick0 * .6);
    U.star.value = win ? fl * .7 * pulse + (t > HIT ? 1.3 * Math.exp(-(t - HIT) * 8) : 0) : (x < 0 ? pre * pre * .9 : .7 * pulse + kick0 * 2);
    if (win && t > HIT) boom.position.copy(wTeam[0].fist3);

    // boxeadores
    B.forEach((b) => { win ? actWin(b, t) : actIntro(b, t); b.pose(b.buf); });

    // en el primer plano del golpe, fuera los compañeros que taparían la acción
    if (win) { const close = t > HIT - .42 && t < HIT + SLOW + .12, w0 = wTeam[0]; B.forEach((b) => { b.root.visible = !close || b === w0 || b === w0.target || (n === 2 && b.slot.z < w0.slot.z + .1); }); }

    // cámara
    win ? camWin(t) : camIntro(t);
    let sh = 0; const hitS = (c, a, d) => { if (t > c) sh += a * Math.exp(-(t - c) * d); };
    if (win) { hitS(HIT, .1, 3.2); hitS(HIT + SLOW + .95, .07, 5); } else { hitS(leap, .05, 5); hitS(flash, .16, 2.6); if (t > leap + .75 && t < flash) sh += .006; }
    cam.position.copy(shot.p).add(tmp.set(Math.sin(t * 61) * sh, Math.sin(t * 73 + 2) * sh, Math.sin(t * 53 + 4) * sh * .5));
    cam.up.set(Math.sin(shot.r), Math.cos(shot.r), 0); cam.lookAt(shot.l); if (cam.fov !== shot.f) { cam.fov = shot.f; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
    U.px.value = g.H * g.pixelRatio / (2 * Math.tan(cam.fov * Math.PI / 360));
    // las cuerdas que quedan entre la cámara y la acción se apartan
    const cp = cam.position; side[0].visible = cp.z < HALF_ || (!win && t < INTRO); side[2].visible = cp.z > -HALF_; side[1].visible = cp.x < HALF_ + 2.4 || !air; side[3].visible = cp.x > -HALF_ - 2.4 || !air;

    B.forEach((b) => {
      b.look(cam.position, b.lookW, b.nod); b.fist(-1, b.fist3);
      const ta = win ? (b.ti === wi ? seg(t, HIT - .2, .1) * (1 - seg(s, .25, .3)) : 0) : air ? seg(t, leap, .2) * (x < 0 ? .75 : .75 * Math.exp(-x * 1.2)) : 0;
      b.trail.a.value = ta; b.trail.m.visible = ta > .01; b.trail.push(b.fist3, cam.position);
    });

    // efectos anclados a cámara y al choque
    F.star.position.copy(win && t > HIT ? wTeam[0].fist3 : K); F.star.quaternion.copy(cam.quaternion); const near = Math.min(1.15, cam.position.distanceTo(F.star.position) / 5.4); F.star.scale.setScalar(3.4 * near); F.star.visible = U.star.value > .01;
    F.blaze.visible = U.blaze.value > .01; if (F.blaze.visible) { tmp.copy(K).sub(cam.position); F.blaze.position.copy(K).addScaledVector(tmp.normalize(), 3.1); F.blaze.quaternion.copy(cam.quaternion); F.blaze.scale.setScalar(15 * near); }
    F.lines.material.uniforms.uAs.value = g.W / g.H; tmp.copy(F.star.position).project(cam); F.lines.material.uniforms.uC.value.set(tmp.x, tmp.y);
    let li = 0; if (win) li = (t > HIT - .4 && t < HIT + .5 ? .75 : 0) + (t > HIT + SLOW && t < HIT + SLOW + .5 ? .3 : 0); else if (air && x < 0) li = t < leap + .75 ? .35 : t > flash - .45 ? .7 : .09;
    U.lines.value = li;
    const bt = (b, c, o) => { b.t.value = t >= c ? t - c : -1; if (o) b.o.value.copy(o); };
    if (!win) {
      kick.forEach((b, i) => { bt(b, leap - .02); const c = stage0[i]; b.o.value.copy(c.seat).addScaledVector(c.out, -.55); b.o.value.y = .06; });
      const f = Math.max(0, x); sparks.t.value = x < 0 ? -1 : .42 * (1 - Math.exp(-f * 3)) + f * .02; sparks.o.value.copy(K); embers.t.value = x < 0 ? -1 : .9 + ((f * .3) % 5.5); embers.o.value.copy(K);
      w1.k.value = x < 0 ? -1 : x / .9; w2.k.value = x < .12 ? -1 : (x - .12) / 1.5;
      [w1, w2].forEach((w, i) => { w.m.position.copy(K); w.m.quaternion.copy(cam.quaternion); w.m.scale.setScalar(i ? 7 : 4.5); });
      wG.k.value = seg(t, leap, .7) || -1; if (t > leap + .7) wG.k.value = -1; wG.c.value.setScalar(.25);
    } else {
      const c0 = wTeam[0], C = c0.target ? c0.target.h0 : K, xs = Math.max(0, s);
      sparks.t.value = t < HIT ? .42 + t * .02 : .5 + xs * 1.5; sparks.o.value.copy(K); embers.t.value = t < HIT ? .9 + t * .3 : -1; embers.o.value.copy(K);
      sweat.t.value = t < HIT ? -1 : .02 + xs * 1.3; sweat.o.value.copy(C); sweat.d.value.copy(c0.out).multiplyScalar(-1); sweat.d.value.y = .35;
      const y = t - HIT; w1.c.value.set('#ffe2b0').multiplyScalar(.3); w2.c.value.copy(w1.c.value); w1.k.value = y < 0 ? -1 : y / 1.1; w2.k.value = y < .1 ? -1 : (y - .1) / 1.9;
      [w1, w2].forEach((w, i) => { w.m.position.copy(C); w.m.quaternion.copy(cam.quaternion); if (!i) w.m.rotateY((wi ? -1 : 1) * 1.05); w.m.scale.setScalar(i ? 3.6 : 2.2); });
      const G = HIT + SLOW + .95; bt(slam, G); slam.o.value.set(0, .05, .2); wG.k.value = t < G ? -1 : (t - G) / .9; wG.c.value.set('#ffd48a').multiplyScalar(.6);
      U.conf.value = t - (HIT + SLOW + 1.1);
    }

    // fotogramas de impacto y pantallazo
    const im = win ? t - HIT : x; const neg = im >= .045 && im < .12; g.canvas.style.filter = neg ? (win ? 'grayscale(1) contrast(1.7)' : 'grayscale(1) invert(1) contrast(2.4)') : '';
    white2.style.opacity = win ? (im >= 0 && im < .045 ? .9 : im >= .12 ? .35 * Math.exp(-(im - .12) * 12) : 0) : (im >= 0 && im < .045 ? 1 : im >= .12 ? Math.exp(-(im - .12) * 2.6) : 0);
    if (g.post.ca) { const c = .0009 + (im > 0 ? .006 * Math.exp(-im * 4) : 0); g.post.ca.offset.set(c, c); }
    // bandas y textos
    layer.classList.toggle('rg-bars', win ? t > HIT - .4 && t < HIT + SLOW + 1 : t < flash);
    on(open, .5, INTRO - .25, win ? -1 : t); names.forEach((e, i) => on(e, INTRO + per * i + .25, INTRO + per * (i + 1) - .12, win ? -1 : t)); on(roster, flash + 1.1, 1e9, win ? -1 : t);
    on(ko, HIT + SLOW + .1, HIT + SLOW + 1.55, win ? t : -1); champ && on(champ, HIT + SLOW + 1.75, 1e9, t);
    last = t;
  }
  const HALF_ = 3.4;
  frame(0, 0); last = -1;
  g.start((et, dt) => frame(window.__ringT ?? et, dt));
}
