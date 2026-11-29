import { $, esc, faceCanvas, glowCanvas, loadImg, photoFor, emojiFor, shuffle } from '@kit';

// =====================================================================
//  GOLPE FINAL → OPENING
//  1) Arranca una animación 2D normal al azar (kawaii o reggaetón).
//  2) A los pocos segundos la corta un «golpe final»: banda roja en diagonal,
//     líneas de velocidad y la cara de un jugador al azar entrando de lado.
//  3) Opening de anime en 3D (mundo virtual original: muro de código dorado,
//     anillos de luz, paneles flotantes). En cada entrada de «ella» un jugador
//     va al equipo A (blanco) y en cada entrada de «él», al equipo B (negro).
// =====================================================================
const INTRO_MS = 4200;
// tiempos del audio recortado (s): entradas de ella (A) y de él (B)
const CUE_A = [12, 18.2, 22, 48, 52];
const CUE_B = [2, 6, 36, 40, 44];
const FINALE = 50.5, END = 56;

export async function playSmash(X) {
  const { teams, later } = X;
  const layer = $('#vsLayer'), fx = $('#vsFx');
  const everyone = teams.flatMap((t) => t.members.map((m) => m.name));
  const hero = everyone[Math.floor(Math.random() * everyone.length)];

  // ---------- 1. animación «normal» de tapadera ----------
  let fake = true;
  const pick = Math.random() < .5 ? 'kawaii' : 'perreo';
  const mod = (await import(`../${pick}/index.js`)).default;
  const introSong = await X.audio(mod.song);
  if (introSong) { introSong.currentTime = 0; introSong.play().catch(() => {}); }
  const proxy = { ...X, A: { ...mod, hold: 99999 },
    later: (fn, ms) => X.later(() => { if (fake) fn(); }, ms), every: (fn, ms) => X.every(() => { if (fake) fn(); }, ms),
    done() {}, close() {} };
  try { mod.play(proxy); } catch (e) { /* si falla la tapadera, seguimos */ }
  const [heroImg, imgs] = await Promise.all([loadImg(photoFor(hero)), Promise.all(teams.flatMap((t) => t.members.map((m) => loadImg(photoFor(m.name)))))]);
  await new Promise((r) => later(r, INTRO_MS));
  if (!X.isOpen()) return;

  // ---------- 2. el golpe final ----------
  fake = false;
  const cut = document.createElement('div'); cut.className = 'sm-cut';
  cut.innerHTML = `<div class="sm-dim"></div><div class="sm-band"><div class="sm-lines"></div></div>
    <div class="sm-face">${heroImg ? `<img src="${esc(photoFor(hero))}" alt="">` : `<span>${emojiFor(hero)}</span>`}</div>
    <div class="sm-name">${esc(hero.toUpperCase())}</div><div class="sm-flash"></div>`;
  layer.appendChild(cut);
  if (introSong) { const v0 = introSong.volume, t0 = performance.now(); const iv = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / 400); introSong.volume = v0 * (1 - k); if (k >= 1) { clearInterval(iv); introSong.pause(); } }, 30); }
  const S = X.kit.synth && X.kit.synth(); S && S.boom && S.boom(true);

  // la escena 3D se prepara mientras dura el golpe
  const song = await X.audio('sao/opening.mp3');
  const g = await X.three({ clear: 0x000000, fov: 50, tone: 'aces_filmic', env: false, ao: false,
    bloom: { intensity: 1.4, threshold: .55, radius: .8 }, vignette: { offset: .3, darkness: .6 }, ca: .0012 });
  await new Promise((r) => later(r, 2200));
  if (!X.isOpen()) return;
  // fuera la tapadera
  layer.classList.remove('p3d'); layer.classList.add('sm-op');
  [...fx.children].forEach((el) => { if (!el.classList.contains('three-cv')) el.remove(); });
  $('#vsArena') && ($('#vsArena').innerHTML = '');
  later(() => cut.remove(), 400);
  if (!g) { X.done(); later(X.close, 3000); return; }

  // ---------- 3. el opening ----------
  const { T, scene, cam, tex, q } = g;
  const AB = { transparent: true, blending: T.AdditiveBlending, depthWrite: false };
  const hdr = (c, k) => new T.Color(c).multiplyScalar(k);
  const cA = '#ff5a8a', cB = '#4aa8ff';
  scene.fog = new T.FogExp2(0x02040a, .028);

  // muro de código dorado (textura de glifos que cae)
  const codeC = document.createElement('canvas'); codeC.width = 512; codeC.height = 1024;
  { const c = codeC.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 512, 1024); c.font = 'bold 22px monospace';
    for (let x = 0; x < 512; x += 18) for (let y = 0; y < 1024; y += 24) { const k = Math.random(); c.fillStyle = `rgba(255,${180 + k * 60 | 0},${60 + k * 60 | 0},${.15 + k * .85})`; c.fillText(String.fromCharCode(0x30a0 + Math.random() * 90 | 0), x, y); } }
  const codeT = tex(codeC); codeT.wrapS = codeT.wrapT = T.RepeatWrapping; codeT.repeat.set(4, 2);
  const wall = new T.Mesh(new T.CylinderGeometry(30, 30, 40, 48, 1, true), new T.MeshBasicMaterial({ map: codeT, side: T.BackSide, color: hdr(0xffffff, 1.1), transparent: true, opacity: .85 }));
  scene.add(wall);
  // anillos de luz
  const rings = [3.2, 4.6, 6.4].map((r, i) => { const m = new T.Mesh(new T.TorusGeometry(r, .03, 8, 128), new T.MeshBasicMaterial({ color: hdr(i % 2 ? 0x7cc4ff : 0xffd27a, 3), ...AB }));
    m.rotation.x = Math.PI / 2 + (i - 1) * .3; scene.add(m); return m; });
  // partículas azules
  const PN = q.mob ? 900 : 2200, pp = new Float32Array(PN * 3);
  for (let i = 0; i < PN; i++) { const r = 4 + Math.random() * 22, a = Math.random() * 6.283, y = (Math.random() - .5) * 26; pp.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); }
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3));
  const dots = new T.Points(pg, new T.PointsMaterial({ map: tex(glowCanvas([[0, 'rgba(200,235,255,1)'], [.4, 'rgba(90,170,255,.6)'], [1, 'rgba(40,100,255,0)']])), size: .35, ...AB, color: hdr(0xffffff, 2) }));
  scene.add(dots);
  // paneles hexagonales flotantes
  const hexG = new T.CircleGeometry(.9, 6), hexM = new T.MeshBasicMaterial({ color: hdr(0x4aa8ff, 1.4), transparent: true, opacity: .18, side: T.DoubleSide, depthWrite: false });
  const hexes = Array.from({ length: q.mob ? 24 : 48 }, () => { const h = new T.Mesh(hexG, hexM); const a = Math.random() * 6.283, r = 7 + Math.random() * 12;
    h.position.set(Math.cos(a) * r, (Math.random() - .5) * 14, Math.sin(a) * r); h.lookAt(0, h.position.y, 0); h.userData.s = .2 + Math.random() * .5; scene.add(h); return h; });

  // cartas de los jugadores
  const cards = []; let ii = 0;
  const cardG = new T.PlaneGeometry(1.5, 1.75);
  teams.forEach((t, ti) => t.members.forEach((m, k) => {
    const col = ti % 2 ? cB : cA;
    const mat = new T.MeshBasicMaterial({ map: tex(faceCanvas(m.name, col, imgs[ii++], m.name)), transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false });
    const mesh = new T.Mesh(cardG, mat); mesh.visible = false; mesh.renderOrder = 10; scene.add(mesh);
    const glow = new T.Sprite(new T.SpriteMaterial({ map: tex(glowCanvas([[0, col], [1, 'rgba(0,0,0,0)']])), ...AB, opacity: 0 })); glow.scale.set(3.2, 3.2, 1); mesh.add(glow); glow.position.z = -.05;
    cards.push({ mesh, glow, ti, k, col });
  }));
  // reparto de entradas: cada equipo usa sus entradas en orden (si hay más jugadores que entradas, entran de dos en dos)
  const queue = (ti, cues) => { const mine = cards.filter((c) => c.ti === ti); mine.forEach((c, i) => { c.cue = cues[Math.floor(i * cues.length / Math.max(mine.length, cues.length))] + (i >= cues.length ? .6 : 0); }); };
  teams.forEach((t, ti) => queue(ti, ti % 2 ? CUE_B : CUE_A));
  // tajo de espada en cada entrada
  const slashG = new T.PlaneGeometry(14, .12);
  const slashes = [cA, cB].map((c) => { const s = new T.Mesh(slashG, new T.MeshBasicMaterial({ color: hdr(c, 6), ...AB, opacity: 0 })); scene.add(s); return s; });
  // espadas cruzadas del final (originales: hoja, guarda y empuñadura)
  const sword = (col) => { const s = new T.Group();
    const blade = new T.Mesh(new T.BoxGeometry(.16, 4.2, .04), new T.MeshBasicMaterial({ color: hdr(col, 2.4) })); blade.position.y = 2.3; s.add(blade);
    const guard = new T.Mesh(new T.BoxGeometry(.9, .14, .14), new T.MeshStandardMaterial({ color: 0xc9a14a, metalness: 1, roughness: .3, emissive: 0x332200 })); s.add(guard);
    const grip = new T.Mesh(new T.CylinderGeometry(.06, .06, .8, 8), new T.MeshStandardMaterial({ color: 0x1a1a1a })); grip.position.y = -.45; s.add(grip);
    s.visible = false; scene.add(s); return s; };
  const swA = sword(0xfff2f6), swB = sword(0x0a1a3a);
  scene.add(new T.AmbientLight(0xffffff, 1.2));

  // rótulos
  const title = document.createElement('div'); title.className = 'sm-title'; title.innerHTML = '<b>LERELIO ONLINE</b><small>LINK START</small>'; fx.appendChild(title);
  const hud = document.createElement('div'); hud.className = 'sm-hud'; fx.appendChild(hud);
  const labs = teams.map((t, ti) => { const el = document.createElement('div'); el.className = 'sm-team'; el.style.setProperty('--c', ti % 2 ? cB : cA); el.textContent = t.name;
    el.style.left = (teams.length === 1 ? 50 : 18 + ti * 64 / (teams.length - 1)) + '%'; fx.appendChild(el); return el; });

  // posiciones finales: columnas por equipo
  // posiciones en el encuadre (siempre delante de la cámara, una columna por equipo)
  const vR = new T.Vector3(), vU = new T.Vector3(), vF = new T.Vector3(), narrow = g.W / g.H < .9;
  const slots = (c) => { const n = teams[c.ti].members.length, side = teams.length === 1 ? 0 : (c.ti / (teams.length - 1) - .5) * 2;
    const cols2 = narrow ? 1 : 2, rows = Math.ceil(n / cols2), x = side * (narrow ? 1.1 : 2.3) + ((c.k % cols2) - (cols2 - 1) / 2) * 1.1, y = 1.2 - Math.floor(c.k / cols2) * (2.6 / Math.max(1, rows - 1 || 1));
    cam.matrixWorld.extractBasis(vR, vU, vF);
    return new T.Vector3().copy(cam.position).addScaledVector(vF, -5.5).addScaledVector(vR, x).addScaledVector(vU, Math.min(1.2, y)); };
  const tmp = new T.Vector3(), ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

  if (song) { song.currentTime = 0; song.play().catch(() => {}); }
  later(() => title.classList.add('on'), 200); later(() => title.classList.remove('on'), 2600);
  const t0 = performance.now(); let doneF = false, lastSlash = -9;
  g.start((et, dt) => {
    const t = song && !song.paused ? song.currentTime : (performance.now() - t0) / 1000;
    const fin = t >= FINALE;
    // cámara: entra en el túnel de código y gira despacio
    const a = t * .12;
    cam.position.set(Math.sin(a) * (fin ? 9 : 7), Math.sin(t * .3) * .6 + (fin ? .6 : 0), Math.cos(a) * (fin ? 9 : 7) + (fin ? 0 : Math.max(0, 6 - t * 2)));
    cam.lookAt(0, fin ? .3 : 0, 0);
    if (t - lastSlash < .25) cam.position.addScaledVector(tmp.set(Math.random() - .5, Math.random() - .5, 0), .25 * (1 - (t - lastSlash) / .25));
    codeT.offset.y -= dt * .12; wall.rotation.y += dt * .02;
    rings.forEach((r, i) => { r.rotation.z += dt * (.2 + i * .15) * (i % 2 ? -1 : 1); r.scale.setScalar(1 + Math.sin(t * 2 + i) * .03); });
    dots.rotation.y += dt * .05;
    hexes.forEach((h, i) => { h.position.y += Math.sin(t * h.userData.s + i) * dt * .3; });
    // entradas
    cards.forEach((c) => {
      const u = t - c.cue;
      if (u < 0) { c.mesh.visible = false; return; }
      c.mesh.visible = true;
      if (!c.hit) { c.hit = true; lastSlash = t; const s = slashes[c.ti % 2]; s.material.opacity = 1; s.rotation.z = (c.ti % 2 ? -1 : 1) * (.4 + Math.random() * .3);
        S && S.zap && S.zap(.6); hud.style.setProperty('--c', c.col); hud.textContent = `${teams[c.ti].members[c.k].name}  ›  ${teams[c.ti].name}`; hud.classList.add('on'); later(() => hud.classList.remove('on'), 1600); }
      // 0–1,2 s: aparece grande delante de la cámara girando; luego vuela a su columna
      const p0 = tmp.copy(cam.position).lerp(new T.Vector3(0, 0, 0), .55);
      const fly = ease((u - 1.2) / .9), dst = slots(c);
      c.mesh.position.copy(p0).lerp(dst, fly);
      c.mesh.quaternion.copy(cam.quaternion);
      const sc = (1 + (1 - ease(u / .35)) * 1.5) * (1 - fly * (narrow ? .35 : .2));
      c.mesh.scale.setScalar(sc); c.mesh.rotateY((1 - ease(u / .5)) * Math.PI * 2 * (c.ti % 2 ? -1 : 1));
      c.mesh.material.opacity = ease(u / .25); c.glow.material.opacity = (1 - fly) * .9 + .25;
    });
    slashes.forEach((s) => { s.material.opacity *= Math.pow(.02, dt); s.scale.x = 1 + (1 - s.material.opacity) * .6; s.position.copy(cam.position).lerp(tmp.set(0, 0, 0), .5); s.quaternion.copy(cam.quaternion); s.rotateZ(s.rotation.z); });
    // final: atardecer y espadas cruzadas
    if (fin) {
      const f = ease((t - FINALE) / 2);
      g.renderer.setClearColor(new T.Color(0x000000).lerp(new T.Color(0x3a1408), f));
      wall.material.opacity = .85 * (1 - f * .7); scene.fog.color.setRGB(.04 + f * .25, .02 + f * .08, .03);
      [swA, swB].forEach((s, i) => { s.visible = true; s.position.set(0, -2.6 + f * .4, -1.5); s.rotation.set(0, 0, (i ? -1 : 1) * (.55 * f)); });
      labs.forEach((l) => l.classList.add('on'));
      if (!doneF && t >= END - 2) { doneF = true; X.done(); later(X.close, 6000); }
    }
  });
  if (song) song.addEventListener('ended', () => { if (!doneF) { doneF = true; X.done(); later(X.close, 6000); } });
}
