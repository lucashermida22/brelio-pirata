import { $, esc, faceCanvas, glowCanvas, loadImg, photoFor, emojiFor } from '@kit';

// =====================================================================
//  GOLPE FINAL → OPENING
//  1) Arranca una animación 2D normal al azar (kawaii o reggaetón), con su fondo.
//  2) La congela un «golpe final»: zoom, rayos radiales, banda de fuego en diagonal,
//     la cara de un jugador al azar entrando con estela, brillo y corte en dos.
//  3) Opening de anime en 3D con nueve escenas propias encadenadas a la música
//     (enlace, túnel de código, cristales, coliseo, bosque de luz, tormenta,
//     ventanas de sistema, islas en el cielo y atardecer). En cada entrada de
//     «ella» un jugador va al equipo A y en cada entrada de «él», al equipo B.
// =====================================================================
const INTRO_MS = 4200, CUT_MS = 2600;
const CUE_A = [11.8, 18.2, 22.6, 26, 30, 48, 52, 64, 66.5];
const CUE_B = [4.8, 8.6, 15.5, 33.5, 36, 40, 44, 56, 61];   // la primera, ya sin el título encima
const END = 76;
// tramos del vídeo original a pantalla completa (s de la canción), intercalados con las escenas 3D
const VID = [];   // sin vídeo a pantalla completa: el vídeo vuela por la pantalla en paneles
// vuelos de paneles con trozos del vídeo (s de la canción)
const FLY = [5, 8.2, 13.5, 17, 20.5, 24, 28.5, 32, 36.5, 40, 44, 46, 48, 50, 52, 55.5, 58.5, 61.5];
// nueve escenas, todas largas (la canción entera del opening: 76 s)
const SC = { link: [0, 4.6], code: [4.4, 12.2], shards: [12, 19.2], arena: [19, 27.2], forest: [27, 35.2], storm: [35, 43.2], windows: [43, 54.2], sky: [54, 64.7], dusk: [64.5, 99] };

export async function playSmash(X) {
  const { teams, later } = X;
  const layer = $('#vsLayer'), fx = $('#vsFx');
  const everyone = teams.flatMap((t) => t.members.map((m) => m.name));
  const hero = everyone[Math.floor(Math.random() * everyone.length)];

  // ---------- 1. animación «normal» de tapadera (con su propio fondo) ----------
  let fake = true;
  // cualquier otra animación sirve de tapadera (las muy pesadas o con vídeo propio no: tardarían en arrancar)
  const POOL = ['kawaii', 'perreo', 'bruh', 'jojo', 'mati', 'ggez', 'feria', 'three'];   // cine y tinder tardan en enseñar algo: fuera
  const pick = window.__smPick || POOL[Math.floor(Math.random() * POOL.length)];
  const mod = (await import(`../${pick}/index.js`)).default;
  const introGL = ['ggez', 'feria', 'three'].includes(pick);
  layer.dataset.anim = pick;
  const introSong = mod.song ? await X.audio(mod.song) : null;
  if (introSong) { introSong.currentTime = mod.soundAt || 0; introSong.play().catch(() => {}); }
  const proxy = { ...X, A: { ...mod, hold: 99999 },
    later: (fn, ms) => X.later(() => { if (fake) fn(); }, ms), every: (fn, ms) => X.every(() => { if (fake) fn(); }, ms),
    onType() {}, fallback() {}, done() {}, close() {} };
  const introP = (async () => { try { await mod.play(proxy); } catch (e) { /* si falla la tapadera, seguimos */ } })();
  const [heroImg, imgs] = await Promise.all([loadImg(photoFor(hero)), Promise.all(teams.flatMap((t) => t.members.map((m) => loadImg(photoFor(m.name)))))]);
  const [song, sIn, sOut] = await Promise.all([X.audio('sao/opening.mp3'), X.audio('sao/smash-in.mp3'), X.audio('sao/smash-out.mp3')]);
  const clips = document.createElement('video'); clips.muted = true; clips.playsInline = true; clips.preload = 'auto'; clips.src = X.url('sao/clips.mp4');
  X.onClose(() => { clips.pause(); clips.removeAttribute('src'); clips.load(); });
  if (introGL) await Promise.race([introP, new Promise((r) => later(r, 2500))]);
  let g = null, op = null;
  const make3D = async () => { g = await X.three({ clear: 0x000000, fov: 50, tone: 'aces_filmic', env: false, ao: false,
    bloom: { intensity: 1.3, threshold: .6, radius: .8 }, vignette: { offset: .3, darkness: .6 }, ca: .001 });
    if (g) { g.canvas.style.opacity = '0'; g.canvas.style.transition = 'opacity .25s'; op = buildOpening(X, g, imgs, teams, song, clips); } };
  if (!introGL) await make3D();   // con tapadera 2D, el 3D se prepara ya; con tapadera 3D, durante el golpe
  await new Promise((r) => later(r, INTRO_MS));
  if (!X.isOpen()) return;

  // ---------- 2. el golpe final ----------
  fake = false;
  layer.classList.add('sm-freeze');
  const face = heroImg ? `<img src="${esc(photoFor(hero))}" alt="">` : `<span>${emojiFor(hero)}</span>`;
  const cut = document.createElement('div'); cut.className = 'sm-cut';
  cut.innerHTML = `<div class="sm-dim"></div><div class="sm-rays"></div>
    <div class="sm-band"><div class="sm-fire"></div><div class="sm-lines"></div><div class="sm-shine"></div></div>
    <div class="sm-face g2">${face}</div><div class="sm-face g1">${face}</div><div class="sm-face">${face}</div>
    <div class="sm-name" data-t="${esc(hero.toUpperCase())}">${esc(hero.toUpperCase())}</div>
    <div class="sm-impact">${face}</div>
    <div class="sm-split a"></div><div class="sm-split b"></div><div class="sm-flash"></div>`;
  layer.appendChild(cut);
  if (introSong) { const v0 = introSong.volume, t0 = performance.now(); const iv = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / 350); introSong.volume = v0 * (1 - k); if (k >= 1) { clearInterval(iv); introSong.pause(); } }, 30); }
  if (sIn) { sIn.currentTime = 0; sIn.volume = 1; sIn.play().catch(() => {}); }       // el sonido del golpe final
  if (introGL) { const st = X.getStop(); if (st) { try { st(); } catch (e) { /* nada */ } X.setStop(null); } [...fx.querySelectorAll('canvas.three-cv')].forEach((cv) => cv.remove()); await make3D(); }
  later(() => { if (sOut) { sOut.currentTime = 0; sOut.play().catch(() => {}); } }, CUT_MS - 520);
  await new Promise((r) => later(r, CUT_MS - 300));
  if (!X.isOpen()) return;
  layer.dataset.anim = 'smash'; layer.classList.remove('p3d', 'sm-freeze'); layer.classList.add('sm-op');
  [...fx.children].forEach((el) => { if (!el.classList.contains('three-cv') && !el.classList.contains('sm-keep')) el.remove(); });
  const arena = $('#vsArena'); if (arena) arena.innerHTML = '';
  cut.classList.add('out'); later(() => cut.remove(), 700);
  if (!op) { X.done(); later(X.close, 3000); return; }
  g.canvas.style.opacity = '1';
  op.start();
}


// ---------------------------------------------------------------------
function buildOpening(X, g, imgs, teams, song, clips) {
  const { later } = X;
  const fx = $('#vsFx');
  const { T, scene, cam, tex, q } = g;
  const AB = { transparent: true, blending: T.AdditiveBlending, depthWrite: false };
  const hdr = (c, k) => new T.Color(c).multiplyScalar(k);
  const cA = '#ff5a8a', cB = '#4aa8ff', mob = q.mob;
  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const vis = (r, t) => smooth(r[0] - .35, r[0] + .25, t) * (1 - smooth(r[1] - .25, r[1] + .35, t));
  const dotT = tex(glowCanvas([[0, 'rgba(255,255,255,1)'], [.35, 'rgba(160,210,255,.6)'], [1, 'rgba(40,100,255,0)']]));
  const fogC = new T.Color(); scene.fog = new T.FogExp2(0x02040a, .03);
  // vídeo original (recortado, sin subtítulos) como textura, sincronizado con la canción
  const vT = new T.VideoTexture(clips); vT.colorSpace = T.SRGBColorSpace;
  const vidM = (k = 1.3) => new T.MeshBasicMaterial({ map: vT, color: hdr(0xffffff, k), side: T.DoubleSide, depthWrite: false, fog: false });
  const groups = {}, mats = {};
  const G = (k) => { const gr = new T.Group(); gr.visible = false; scene.add(gr); groups[k] = gr; return gr; };
  const collect = () => { for (const k in groups) { const ms = new Set(); groups[k].traverse((o) => { if (o.material) ms.add(o.material); });
    mats[k] = [...ms].map((m) => { m.transparent = true; return { m, op: m.opacity ?? 1 }; }); } };
  const fade = (k, a) => mats[k].forEach(({ m, op }) => { if (m.uniforms && m.uniforms.op) m.uniforms.op.value = a; else m.opacity = op * a; });

  // 1) enlace: estrellas estiradas en un túnel de velocidad
  const gl = G('link'), WN = mob ? 500 : 1200, wp = new Float32Array(WN * 6);
  for (let i = 0; i < WN; i++) { const a = Math.random() * 6.283, r = .6 + Math.random() * 6, z = -Math.random() * 80; wp.set([Math.cos(a) * r, Math.sin(a) * r, z, Math.cos(a) * r, Math.sin(a) * r, z - 1.5], i * 6); }
  const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.BufferAttribute(wp, 3));
  const warp = new T.LineSegments(wg, new T.LineBasicMaterial({ color: hdr(0x9fd8ff, 3), ...AB })); gl.add(warp);
  const core = new T.Sprite(new T.SpriteMaterial({ map: dotT, ...AB, color: hdr(0xffffff, 4) })); core.scale.set(8, 8, 1); core.position.z = -60; gl.add(core);

  // 2) túnel de código dorado
  const gc = G('code'), codeC = document.createElement('canvas'); codeC.width = 512; codeC.height = 1024;
  { const c = codeC.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 512, 1024); c.font = 'bold 22px monospace';
    for (let x = 0; x < 512; x += 18) for (let y = 0; y < 1024; y += 24) { const k = Math.random(); c.fillStyle = `rgba(255,${180 + k * 60 | 0},${60 + k * 60 | 0},${.12 + k * .88})`; c.fillText(String.fromCharCode(0x30a0 + Math.random() * 90 | 0), x, y); } }
  const codeT = tex(codeC); codeT.wrapS = codeT.wrapT = T.RepeatWrapping; codeT.repeat.set(5, 3);
  const tunnel = new T.Mesh(new T.CylinderGeometry(7, 7, 120, 40, 1, true), new T.MeshBasicMaterial({ map: codeT, side: T.BackSide, color: hdr(0xffffff, 1.3) }));
  tunnel.rotation.x = Math.PI / 2; tunnel.position.z = -50; gc.add(tunnel);

  // 3) cristales que estallan
  const gs = G('shards'), SN = mob ? 160 : 360;
  const shards = new T.InstancedMesh(new T.TetrahedronGeometry(.35, 0), new T.MeshStandardMaterial({ color: 0xbfe6ff, metalness: .9, roughness: .08, emissive: 0x1a3a66, flatShading: true }), SN); gs.add(shards);
  const sh = Array.from({ length: SN }, () => ({ p: new T.Vector3((Math.random() - .5) * 2, (Math.random() - .5) * 2, (Math.random() - .5) * 2), v: new T.Vector3().randomDirection().multiplyScalar(2 + Math.random() * 7), r: new T.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(6), s: .4 + Math.random() * 1.4 }));
  gs.add(new T.PointLight(0x7cc4ff, 200, 30), new T.AmbientLight(0x88aaff, 1.2));
  const dObj = new T.Object3D();

  // 4) coliseo rojo con miles de figuras en las gradas
  const ga = G('arena'), CN = mob ? 1400 : 3600;
  const fig = new T.InstancedMesh(new T.CapsuleGeometry(.12, .3, 2, 5), new T.MeshBasicMaterial({ color: 0x3a0a0e }), CN);
  for (let i = 0; i < CN; i++) { const row = i % 18, a = (i / CN) * 6.283 * 18 + row * .13, r = 9 + row * .9; dObj.position.set(Math.cos(a) * r, row * .55 - 1.5, Math.sin(a) * r); dObj.updateMatrix(); fig.setMatrixAt(i, dObj.matrix); }
  ga.add(fig);
  const floorA = new T.Mesh(new T.CircleGeometry(9, 64), new T.MeshBasicMaterial({ color: 0x5a0b12 })); floorA.rotation.x = -Math.PI / 2; floorA.position.y = -1.8; ga.add(floorA);
  ga.add(new T.Mesh(new T.SphereGeometry(40, 24, 12), new T.MeshBasicMaterial({ color: 0x8a1018, side: T.BackSide })));
  const pillar = new T.Mesh(new T.CylinderGeometry(.5, .5, 30, 24, 1, true), new T.MeshBasicMaterial({ color: hdr(0xff4040, 3), ...AB, opacity: .5 })); pillar.position.y = 12; ga.add(pillar);

  // 5) bosque de luz
  const gf = G('forest'), TN = mob ? 40 : 90;
  const trunkM = new T.MeshBasicMaterial({ color: hdr(0x9fe0ff, 1.6), opacity: .55 });
  for (let i = 0; i < TN; i++) { const tr = new T.Mesh(new T.ConeGeometry(.15 + Math.random() * .25, 4 + Math.random() * 6, 5), trunkM); const side = i % 2 ? 1 : -1;
    tr.position.set(side * (2 + Math.random() * 8), 1, -i * 1.6 - Math.random() * 2); tr.rotation.z = (Math.random() - .5) * .3; gf.add(tr); }
  const FN = mob ? 400 : 900, fp = new Float32Array(FN * 3); for (let i = 0; i < FN; i++) fp.set([(Math.random() - .5) * 20, Math.random() * 8 - 1, -Math.random() * 140], i * 3);
  const ffG = new T.BufferGeometry(); ffG.setAttribute('position', new T.BufferAttribute(fp, 3));
  gf.add(new T.Points(ffG, new T.PointsMaterial({ map: dotT, size: .35, ...AB, color: hdr(0x7cf0ff, 2.5) })));

  // 6) tormenta de rayos
  const gt = G('storm');
  const plat = new T.Mesh(new T.CylinderGeometry(6, 7, 1, 8), new T.MeshStandardMaterial({ color: 0x24304a, roughness: .9, flatShading: true })); plat.position.y = -2; gt.add(plat);
  const stormL = new T.DirectionalLight(0x9fd8ff, 0); stormL.position.set(0, 10, 3); gt.add(stormL, new T.AmbientLight(0x223355, 1));
  const bolts = Array.from({ length: 4 }, () => { const pts = []; for (let i = 0; i < 14; i++) pts.push(new T.Vector3((Math.random() - .5) * 1.2, 14 - i * 1.15, (Math.random() - .5) * 1.2));
    const b = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: hdr(0xdff4ff, 6), ...AB, opacity: 0 })); b.userData.bolt = true; gt.add(b); return b; });

  // 7) ventanas de sistema
  const gw = G('windows'), winC = document.createElement('canvas'); winC.width = 256; winC.height = 160;
  { const c = winC.getContext('2d'); c.fillStyle = 'rgba(10,30,60,.75)'; c.fillRect(0, 0, 256, 160); c.strokeStyle = '#7cc4ff'; c.lineWidth = 4; c.strokeRect(2, 2, 252, 156);
    c.fillStyle = '#7cc4ff'; c.fillRect(0, 0, 256, 26); c.fillStyle = '#cfe9ff'; for (let i = 0; i < 5; i++) c.fillRect(16, 42 + i * 22, 80 + Math.random() * 140, 8); }
  const winM = new T.MeshBasicMaterial({ map: tex(winC), side: T.DoubleSide, depthWrite: false, color: hdr(0xffffff, 1.4) }), winV = vidM(1.2);
  const wins = Array.from({ length: mob ? 40 : 80 }, () => { const m = new T.Mesh(new T.PlaneGeometry(2.4, 1.5), Math.random() < .45 ? winV : winM); m.position.set((Math.random() - .5) * 18, (Math.random() - .5) * 10, -Math.random() * 64); m.rotation.y = (Math.random() - .5) * .8; gw.add(m); return m; });

  // 8) islas en el cielo
  const gk = G('sky'), skyV = 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
  gk.add(new T.Mesh(new T.SphereGeometry(60, 24, 12), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, transparent: true, fog: false, uniforms: { op: { value: 1 } }, vertexShader: skyV,
    fragmentShader: 'uniform float op; varying vec3 p; void main(){ float h = normalize(p).y; vec3 c = mix(vec3(.55,.8,1.), vec3(.08,.3,.85), clamp(h * 1.6, 0., 1.)); gl_FragColor = vec4(pow(c, vec3(2.2)) * 1.4, op); }' })));
  const islandM = new T.MeshStandardMaterial({ color: 0x5f8f4a, roughness: .9, flatShading: true }), rockM = new T.MeshStandardMaterial({ color: 0x6b5a4a, roughness: 1, flatShading: true });
  const isles = Array.from({ length: 7 }, () => { const isl = new T.Group(); const top = new T.Mesh(new T.CylinderGeometry(1.6 + Math.random() * 2, 1.4, .5, 7), islandM); const bot = new T.Mesh(new T.ConeGeometry(1.5 + Math.random(), 3 + Math.random() * 3, 7), rockM);
    bot.rotation.x = Math.PI; bot.position.y = -2; isl.add(top, bot); isl.position.set((Math.random() - .5) * 26, (Math.random() - .5) * 6, -8 - Math.random() * 30); isl.userData.ph = Math.random() * 6; gk.add(isl); return isl; });
  const cloudM = new T.MeshBasicMaterial({ color: 0xffffff, opacity: .85 });
  for (let i = 0; i < (mob ? 20 : 45); i++) { const cl = new T.Mesh(new T.SphereGeometry(1.5 + Math.random() * 2.5, 10, 8), cloudM); cl.scale.y = .4; cl.position.set((Math.random() - .5) * 50, -7 + Math.random(), -Math.random() * 50); gk.add(cl); }
  const sunK = new T.DirectionalLight(0xffffff, 3); sunK.position.set(5, 10, 5); gk.add(sunK, new T.HemisphereLight(0xcfe8ff, 0x445533, 1.5));

  // 9) atardecer con dos espadas
  const gd = G('dusk');
  gd.add(new T.Mesh(new T.SphereGeometry(60, 24, 12), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, transparent: true, fog: false, uniforms: { op: { value: 1 } }, vertexShader: skyV,
    fragmentShader: 'uniform float op; varying vec3 p; void main(){ vec3 n = normalize(p); float h = n.y; vec3 c = mix(vec3(1.,.55,.2), vec3(.25,.08,.2), clamp(h * 2.2 + .1, 0., 1.)); c += vec3(1.,.6,.25) * pow(max(0., 1. - length(n.xy - vec2(0., .02)) * 3.), 3.); gl_FragColor = vec4(pow(c, vec3(2.2)) * 1.6, op); }' })));
  const hill = new T.Mesh(new T.SphereGeometry(30, 32, 12, 0, 6.283, 0, .5), new T.MeshStandardMaterial({ color: 0x2a1410, roughness: 1 })); hill.position.y = -29.2; gd.add(hill);
  const sword = (col) => { const s = new T.Group();
    const blade = new T.Mesh(new T.BoxGeometry(.16, 4.2, .04), new T.MeshBasicMaterial({ color: hdr(col, 2.4) })); blade.position.y = 2.3; s.add(blade);
    s.add(new T.Mesh(new T.BoxGeometry(.9, .14, .14), new T.MeshStandardMaterial({ color: 0xc9a14a, metalness: 1, roughness: .3, emissive: 0x332200 })));
    const grip = new T.Mesh(new T.CylinderGeometry(.06, .06, .8, 8), new T.MeshStandardMaterial({ color: 0x1a1a1a })); grip.position.y = -.45; s.add(grip);
    gd.add(s); return s; };
  const swA = sword(0xfff2f6), swB = sword(0x0a1a3a);
  gd.add(new T.DirectionalLight(0xffb070, 2.5));
  // pantalla del vídeo en el coliseo y en el cielo
  const bigA = new T.Mesh(new T.PlaneGeometry(16, 5.6), vidM(1.1)); bigA.position.set(0, 6, -9); ga.add(bigA);
  const bigK = new T.Mesh(new T.PlaneGeometry(12, 4.2), vidM(1.2)); bigK.position.set(0, 3, -22); gk.add(bigK);
  // paneles que cruzan la pantalla volando con trozos del vídeo
  const clips2 = clips.cloneNode(); clips2.muted = true; clips2.playsInline = true; X.onClose(() => { clips2.pause(); clips2.removeAttribute('src'); clips2.load(); });
  const vT2 = new T.VideoTexture(clips2); vT2.colorSpace = T.SRGBColorSpace;
  const frameC = document.createElement('canvas'); frameC.width = 4; frameC.height = 4; frameC.getContext('2d').fillStyle = '#fff'; frameC.getContext('2d').fillRect(0, 0, 4, 4);
  const flyers = FLY.map((t0, i) => { const gr = new T.Group(); gr.visible = false; scene.add(gr);
    const m = new T.Mesh(new T.PlaneGeometry(3.4, 1.45), new T.MeshBasicMaterial({ map: i % 2 ? vT2 : vT, color: hdr(0xffffff, 1.25), transparent: true, depthTest: false, depthWrite: false, fog: false })); m.renderOrder = 5; gr.add(m);
    const fr = new T.Mesh(new T.PlaneGeometry(3.56, 1.6), new T.MeshBasicMaterial({ color: hdr(i % 2 ? 0x7cc4ff : 0xffd27a, 2.5), ...AB, depthTest: false, fog: false })); fr.renderOrder = 4; fr.position.z = -.01; gr.add(fr);
    const dir = i % 2 ? -1 : 1, y = [.9, -.7, .2, -1.1, 1.2][i % 5], rz = dir * (.08 + (i % 3) * .05), d = 6.2 + (i % 3) * .9;
    return { gr, m, fr, t0, dir, y, rz, d, dur: 2.9 }; });
  // anillos de luz (los de la primera versión): acompañan a la cámara en todas las escenas
  const ringG = new T.Group(); scene.add(ringG);
  const rings = [3.2, 4.6, 6.4].map((r, i) => { const m = new T.Mesh(new T.TorusGeometry(r, .03, 8, 128), new T.MeshBasicMaterial({ color: hdr(i % 2 ? 0x7cc4ff : 0xffd27a, 3), ...AB, fog: false }));
    m.rotation.x = Math.PI / 2 + (i - 1) * .3; ringG.add(m); return m; });
  collect();

  // ---- cartas de jugadores ----
  const cards = []; let ii = 0; const cardG = new T.PlaneGeometry(1.5, 1.75), trailG = new T.PlaneGeometry(1, .08);
  teams.forEach((t, ti) => t.members.forEach((m, k) => {
    const col = ti % 2 ? cB : cA;
    const mesh = new T.Mesh(cardG, new T.MeshBasicMaterial({ map: tex(faceCanvas(m.name, col, imgs[ii++], m.name)), transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false }));
    mesh.visible = false; mesh.renderOrder = 10; scene.add(mesh);
    const glow = new T.Sprite(new T.SpriteMaterial({ map: tex(glowCanvas([[0, col], [1, 'rgba(0,0,0,0)']])), ...AB, opacity: 0, depthTest: false, fog: false })); glow.renderOrder = 9; glow.scale.set(3.4, 3.4, 1); glow.visible = false; scene.add(glow);
    const trail = new T.Mesh(trailG, new T.MeshBasicMaterial({ color: hdr(col, 5), ...AB, opacity: 0, depthTest: false, fog: false })); trail.renderOrder = 8; trail.visible = false; scene.add(trail);
    const pc = document.createElement('canvas'); pc.width = 256; pc.height = 128; { const x2 = pc.getContext('2d'), gr = x2.createLinearGradient(0, 0, 256, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.3, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); x2.fillStyle = gr; x2.beginPath(); x2.moveTo(40, 0); x2.lineTo(256, 0); x2.lineTo(216, 128); x2.lineTo(0, 128); x2.fill();
      x2.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 6; i++) x2.fillRect(60 + i * 30, 0, 2, 128); }
    const panel = new T.Mesh(new T.PlaneGeometry(2.6, 1.3), new T.MeshBasicMaterial({ map: tex(pc), ...AB, opacity: 0, depthTest: false, fog: false })); panel.renderOrder = 8; panel.visible = false; scene.add(panel);
    cards.push({ mesh, glow, trail, panel, ti, k, col, pos: new T.Vector3(), prev: new T.Vector3() });
  }));
  teams.forEach((t, ti) => { const cues = ti % 2 ? CUE_B : CUE_A; cards.filter((c) => c.ti === ti).forEach((c, i) => { c.cue = cues[i % cues.length] + Math.floor(i / cues.length) * .5; }); });
  const slashes = [cA, cB].map((c) => { const s = new T.Mesh(new T.PlaneGeometry(16, .14), new T.MeshBasicMaterial({ color: hdr(c, 7), ...AB, opacity: 0, depthTest: false, fog: false })); s.renderOrder = 11; scene.add(s); return s; });
  const vq = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false,
    uniforms: { map: { value: vT }, p: { value: 0 }, dir: { value: 1 }, ar: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D map; uniform float p, dir, ar; varying vec2 vUv;
      void main(){ vec2 uv = vUv; float va = ${(640 / 274).toFixed(4)};            // vídeo recortado: ~2,34:1
        if (ar > va) { uv.y = .5 + (uv.y - .5) * va / ar; } else { uv.x = .5 + (uv.x - .5) * ar / va; }
        vec3 col = texture2D(map, uv).rgb;
        float d = vUv.x * .82 + vUv.y * .18;                                         // barrido en diagonal
        float m = dir > 0. ? smoothstep(p - .06, p, d) : 1. - smoothstep(1. - p, 1. - p + .06, d);
        float edge = 1. - smoothstep(0., .025, abs(d - (dir > 0. ? p : 1. - p)));
        vec2 q = vUv - .5; col *= 1. - dot(q, q) * .9;                               // viñeta
        col = pow(col, vec3(2.2)) * 1.15 + vec3(.9, .95, 1.) * edge * 2.5;
        gl_FragColor = vec4(col, m * (p > 0. ? 1. : 0.)); }` }));
  vq.renderOrder = 6; vq.frustumCulled = false; scene.add(vq);
  const insert = new T.Mesh(new T.PlaneGeometry(7.2, 2.5), new T.MeshBasicMaterial({ map: vT, color: hdr(0xffffff, 1.25), transparent: true, opacity: 0, depthTest: false, fog: false }));
  insert.renderOrder = 7; scene.add(insert); let insT = -9, insRz = 0;
  const burstN = 240, bp = new Float32Array(burstN * 3), bv = new Float32Array(burstN * 3);
  const bG = new T.BufferGeometry(); bG.setAttribute('position', new T.BufferAttribute(bp, 3));
  const burstM = new T.PointsMaterial({ map: dotT, size: .22, ...AB, opacity: 0, depthTest: false, fog: false }); const burst = new T.Points(bG, burstM); burst.renderOrder = 12; burst.frustumCulled = false; scene.add(burst);

  // ---- rótulos ----
  const title = document.createElement('div'); title.className = 'sm-title sm-keep'; title.innerHTML = '<b>LERELIO ONLINE</b><small>LINK START</small>'; fx.appendChild(title);
  const hud = document.createElement('div'); hud.className = 'sm-hud sm-keep'; fx.appendChild(hud);
  const roster = document.createElement('div'); roster.className = 'sm-roster sm-keep'; fx.appendChild(roster);
  const cols = teams.map((t, ti) => { const el = document.createElement('div'); el.className = 'sm-col ' + (ti % 2 ? 'r' : 'l'); el.style.setProperty('--c', ti % 2 ? cB : cA);
    el.innerHTML = `<div class="sm-colh"><b>${esc(t.name)}</b><small>0 / ${t.members.length}</small></div><div class="sm-list"></div>`; roster.appendChild(el); return el; });
  const addRoster = (c) => { const col = cols[c.ti], m = teams[c.ti].members[c.k], src = photoFor(m.name), it = document.createElement('div'); it.className = 'sm-it' + (c.k === 0 ? ' cap' : '');
    it.innerHTML = `<i>${src ? `<img src="${esc(src)}" alt="">` : emojiFor(m.name)}</i><span>${esc(m.name)}</span>`; col.querySelector('.sm-list').appendChild(it);
    const n = col.querySelectorAll('.sm-it').length; col.querySelector('small').textContent = `${n} / ${teams[c.ti].members.length}`; col.classList.add('on'); };
  const labs = teams.map((t, ti) => { const el = document.createElement('div'); el.className = 'sm-team'; el.style.setProperty('--c', ti % 2 ? cB : cA); el.textContent = t.name;
    el.style.left = (teams.length === 1 ? 50 : 18 + ti * 64 / (teams.length - 1)) + '%'; fx.appendChild(el); return el; });

  const narrow = g.W / g.H < .9, vR = new T.Vector3(), vU = new T.Vector3(), vF = new T.Vector3(), tmp = new T.Vector3(), tmp2 = new T.Vector3();
  // formación anime: capitán delante y más grande, el resto en escalera diagonal hacia fuera, cartas inclinadas
  const slot = (c, out) => { const nT = teams.length, side = nT === 1 ? 0 : (c.ti / (nT - 1) - .5) * 2, sg = side >= 0 ? 1 : -1;
    const k = c.k, step = narrow ? .42 : .62, rise = narrow ? .5 : .42;
    const x = side * (narrow ? .7 : 1.45) + sg * k * step * (k % 2 ? 1.18 : 1), y = -1.05 + k * rise - (k % 2 ? .18 : 0), z = k === 0 ? .9 : -k * .25;
    c.tilt = -sg * (.1 + k * .02); c.big = k === 0 ? 1.28 : Math.max(.72, 1 - k * .05);
    return out.copy(cam.position).addScaledVector(vF, -5.5 + z).addScaledVector(vR, x).addScaledVector(vU, y); };

  // cámara por escena, suavizada
  const camGoal = new T.Vector3(), lookGoal = new T.Vector3(), look = new T.Vector3(0, 0, -10);
  let scKey = '', shakeT = -9;
  const shot = (t) => {
    if (t < SC.link[1]) { camGoal.set(0, 0, 4 - t * 2); lookGoal.set(0, 0, -60); return 'link'; }
    if (t < SC.code[1]) { const u = t - SC.code[0]; camGoal.set(Math.sin(u * .5) * 1.2, Math.cos(u * .4) * .8, -u * 5); lookGoal.set(0, 0, -u * 5 - 20); return 'code'; }
    if (t < SC.shards[1]) { const u = t - SC.shards[0]; camGoal.set(Math.sin(u * .3) * (9 - u * .4), 1.2, Math.cos(u * .3) * (9 - u * .4)); lookGoal.set(0, 0, 0); return 'shards'; }
    if (t < SC.arena[1]) { const u = t - SC.arena[0]; camGoal.set(Math.sin(u * .2) * (4 + u * .5), 14 - u * 1.3, Math.cos(u * .2) * (4 + u * .5) + 2); lookGoal.set(0, -1.2, 0); return 'arena'; }
    if (t < SC.forest[1]) { const u = t - SC.forest[0]; camGoal.set(Math.sin(u * .6) * 1.5, 1.2, -u * 11); lookGoal.set(0, 1, -u * 11 - 15); return 'forest'; }
    if (t < SC.storm[1]) { const u = t - SC.storm[0]; camGoal.set(Math.sin(u * .3) * 10, 2 + u * .3, Math.cos(u * .3) * 10); lookGoal.set(0, 1, 0); return 'storm'; }
    if (t < SC.windows[1]) { const u = t - SC.windows[0]; camGoal.set(Math.sin(u * .4) * 2, Math.cos(u * .3), 4 - u * 4.5); lookGoal.set(Math.sin(u * .6) * 2, 0, -u * 4.5 - 10); return 'windows'; }
    if (t < SC.sky[1]) { const u = t - SC.sky[0]; camGoal.set(-8 + u * 1.6, 1 + Math.sin(u * .5), 8 - u * .9); lookGoal.set(0, 0, -15); return 'sky'; }
    const u = t - SC.dusk[0]; camGoal.set(0, .6 + u * .05, 4 - u * .2); lookGoal.set(0, 1.2, -6); return 'dusk';
  };
  const spawnBurst = (p, col) => { burstM.color.set(col).multiplyScalar(4); burstM.opacity = 1;
    for (let i = 0; i < burstN; i++) { bp[i * 3] = p.x; bp[i * 3 + 1] = p.y; bp[i * 3 + 2] = p.z; tmp2.randomDirection().multiplyScalar(2 + Math.random() * 6); bv[i * 3] = tmp2.x; bv[i * 3 + 1] = tmp2.y; bv[i * 3 + 2] = tmp2.z; }
    bG.attributes.position.needsUpdate = true; };

  let doneF = false, started = false;
  const finish = () => { if (doneF) return; doneF = true; X.done(); later(X.close, 6000); };
  const start = () => {
    if (started) return; started = true;
    if (song) { song.currentTime = 0; song.play().catch(() => {}); song.addEventListener('ended', finish); }
    later(() => title.classList.add('on'), 150); later(() => title.classList.remove('on'), 2700);
    const t0 = performance.now();
    g.start((et, dt) => {
      const t = song && !song.paused && song.currentTime > 0 ? song.currentTime : (performance.now() - t0) / 1000;
      let vp = 0, vdir = 1;
      for (const [a, b] of VID) { if (t >= a - .1 && t < b + .4) { const fin = smooth(a - .1, a + .35, t), fout = smooth(b, b + .4, t); vp = fout > 0 ? 1 - fout : fin; vdir = fout > 0 ? -1 : 1; } }
      const vOn = vp > .001, uni = vq.material.uniforms; uni.p.value = vOn ? vp * 1.15 : 0; uni.dir.value = vdir; uni.ar.value = g.W / g.H;
      vq.visible = vOn; vq.position.copy(cam.position).addScaledVector(vF, -1); vq.quaternion.copy(cam.quaternion);
      { const hgt = 2 * Math.tan(T.MathUtils.degToRad(cam.fov / 2)); vq.scale.set(hgt * cam.aspect * 1.02, hgt * 1.02, 1); }
      const fullV = vp > .98;
      for (const k in SC) { const a = vis(SC[k], t); groups[k].visible = a > .01; if (a > .01) fade(k, a); }
      fogC.setRGB(0, 0, 0);
      if (t >= SC.arena[0] && t < SC.arena[1]) fogC.setRGB(.25, .02, .03);
      if (t >= SC.forest[0] && t < SC.storm[1]) fogC.setRGB(.01, .04, .09);
      if (t >= SC.sky[0] && t < SC.sky[1]) fogC.setRGB(.3, .5, .78);
      if (t >= SC.dusk[0]) fogC.setRGB(.55, .25, .12);
      scene.fog.color.lerp(fogC, Math.min(1, dt * 5)); scene.fog.density = t >= SC.sky[0] ? .006 : .03;
      g.renderer.setClearColor(scene.fog.color);
      // vida de cada escena
      warp.position.z = (t * 40) % 40; codeT.offset.y -= dt * .25; codeT.offset.x += dt * .03;
      if (groups.shards.visible) { const u = Math.max(0, t - SC.shards[0] - .4);
        for (let i = 0; i < SN; i++) { const s = sh[i]; dObj.position.copy(s.p).addScaledVector(s.v, ease(u / 2.5) * (1 + u * .1)); dObj.rotation.set(s.r.x * u, s.r.y * u, s.r.z * u); dObj.scale.setScalar(s.s); dObj.updateMatrix(); shards.setMatrixAt(i, dObj.matrix); }
        shards.instanceMatrix.needsUpdate = true; }
      pillar.material.opacity = (.3 + Math.sin(t * 6) * .2) * vis(SC.arena, t);
      if (groups.storm.visible) { const u = t - SC.storm[0], bt = u * 2.15, ph = bt % 1, n = Math.floor(bt);
        stormL.intensity = ph < .12 ? 12 : stormL.intensity * Math.pow(.02, dt);
        bolts.forEach((b, i) => { b.material.opacity = (ph < .15 && (n + i) % 3 === 0) ? 1 : b.material.opacity * Math.pow(.01, dt); b.position.x = Math.sin(i * 7 + n) * 4; }); }
      for (let i = 0; i < wins.length; i++) wins[i].rotation.y += dt * .2 * (i % 2 ? 1 : -1);
      for (const isl of isles) isl.position.y += Math.sin(t * .6 + isl.userData.ph) * dt * .25;
      if (groups.dusk.visible) { const f = ease((t - SC.dusk[0]) / 2.5);
        swA.position.set(-.5, 3.4 - f * 2.9, -4); swB.position.set(.5, 3.4 - f * 2.9, -4); swA.rotation.z = Math.PI + .25 + f * .1; swB.rotation.z = Math.PI - .25 - f * .1;
        labs.forEach((l) => l.classList.add('on')); }
      // cámara: suave dentro de la escena, corte limpio entre escenas
      const key = shot(t), k = 1 - Math.pow(.0005, dt);
      if (key !== scKey) { scKey = key; cam.position.copy(camGoal); look.copy(lookGoal); }
      else { cam.position.lerp(camGoal, k); look.lerp(lookGoal, k); }
      const sk = Math.max(0, 1 - (t - shakeT) / .35) * .18; cam.position.x += (Math.random() - .5) * sk; cam.position.y += (Math.random() - .5) * sk;
      cam.lookAt(look); cam.updateMatrixWorld(); cam.matrixWorld.extractBasis(vR, vU, vF);
      // entradas de jugadores
      for (const c of cards) {
        const u = t - c.cue;
        if (u < 0 || (fullV && u > 1.9 && !(t >= SC.dusk[0]))) { c.mesh.visible = c.glow.visible = c.trail.visible = c.panel.visible = false; continue; }
        c.mesh.visible = c.glow.visible = c.trail.visible = c.panel.visible = true;
        if (!c.hit) { c.hit = true; shakeT = t; const s = slashes[c.ti % 2]; s.material.opacity = 1; s.userData.rz = (c.ti % 2 ? -1 : 1) * (.35 + Math.random() * .35);
          spawnBurst(tmp.copy(cam.position).addScaledVector(vF, -3.2), c.col); 
          addRoster(c); }
        const fly = ease((u - 1.1) / .85);
        c.prev.copy(c.pos);
        tmp.copy(cam.position).addScaledVector(vF, -3.2);
        c.pos.copy(tmp).lerp(slot(c, tmp2), fly);
        if (u < .02) c.prev.copy(c.pos);
        c.mesh.position.copy(c.pos); c.glow.position.copy(c.pos); c.mesh.quaternion.copy(cam.quaternion);
        c.mesh.rotateY((1 - ease(u / .55)) * Math.PI * 2 * (c.ti % 2 ? -1 : 1)); c.mesh.rotateZ((c.tilt || 0) * fly);
        c.mesh.scale.setScalar((1.6 - ease(u / .4) * .6) * (1 + fly * ((c.big || 1) * (narrow ? .7 : .85) - 1)) * (1 + Math.sin(t * 8.6 + c.k) * .02 * fly));
        c.mesh.material.opacity = ease(u / .2);
        c.glow.material.opacity = (1 - fly) * .9 + .2;
        c.panel.position.copy(c.pos).addScaledVector(vR, (c.ti % 2 ? 1 : -1) * .35 * fly).addScaledVector(vF, .05); c.panel.quaternion.copy(cam.quaternion); c.panel.rotateZ((c.tilt || 0) * 1.6);
        c.panel.scale.setScalar(c.mesh.scale.x * .9); c.panel.material.opacity = fly * (.55 + Math.max(0, Math.sin(t * 4.3 * Math.PI)) * .2);
        const sp = c.pos.distanceTo(c.prev);
        c.trail.position.copy(c.pos).lerp(c.prev, .5); c.trail.quaternion.copy(cam.quaternion); c.trail.scale.x = Math.min(8, sp * 12);
        c.trail.material.opacity = fly > 0 && fly < 1 ? Math.min(1, sp * 8) : 0;
        tmp.subVectors(c.pos, c.prev); c.trail.rotateZ(Math.atan2(tmp.dot(vU), tmp.dot(vR)));
      }
      for (const s of slashes) { s.material.opacity *= Math.pow(.015, dt); s.position.copy(cam.position).addScaledVector(vF, -3); s.quaternion.copy(cam.quaternion); s.rotateZ(s.userData.rz || 0); s.scale.x = 1 + (1 - s.material.opacity) * .8; }
      if (burstM.opacity > .01) { const dmp = Math.pow(.15, dt); for (let i = 0; i < burstN * 3; i++) { bp[i] += bv[i] * dt; bv[i] *= dmp; } bG.attributes.position.needsUpdate = true; burstM.opacity *= Math.pow(.08, dt); }
      { const iu = t - insT, a = iu < .08 ? iu / .08 : Math.max(0, 1 - (iu - .5) / .35);
        insert.visible = a > .01; insert.material.opacity = a * .95; insert.position.copy(cam.position).addScaledVector(vF, -4.2); insert.quaternion.copy(cam.quaternion); insert.rotateZ(insRz);
        insert.scale.set(1 + iu * .1, 1, 1); }
      if (clips.readyState >= 2) { if (clips.paused) clips.play().catch(() => {}); if (Math.abs(clips.currentTime - t) > .3) clips.currentTime = t; }
      const fz = Math.max(0, 1 - t / .7); cam.fov = 50 + fz * fz * 40; cam.updateProjectionMatrix();
      for (const f of flyers) { const u = (t - f.t0) / f.dur; if (u < 0 || u > 1 || t > SC.dusk[0] - .3) { f.gr.visible = false; continue; }
        f.gr.visible = true; const e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, hw = Math.tan(T.MathUtils.degToRad(cam.fov / 2)) * f.d * cam.aspect + 2.2;
        f.gr.position.copy(cam.position).addScaledVector(vF, -f.d).addScaledVector(vR, f.dir * (-hw + e * 2 * hw)).addScaledVector(vU, f.y + Math.sin(u * 3.14) * .25);
        f.gr.quaternion.copy(cam.quaternion); f.gr.rotateZ(f.rz); f.gr.rotateY(f.dir * (.35 - u * .7));
        const a = Math.min(1, Math.min(u, 1 - u) * 8); f.m.material.opacity = a; f.fr.material.opacity = a * .9; }
      if (clips2.readyState >= 2) { if (clips2.paused) clips2.play().catch(() => {}); const t2 = (t + 31) % 76; if (Math.abs(clips2.currentTime - t2) > .4) clips2.currentTime = t2; }
      ringG.position.copy(cam.position).addScaledVector(vF, -7); ringG.visible = vp < .98;
      rings.forEach((r, i) => { r.rotation.z += dt * (.2 + i * .15) * (i % 2 ? -1 : 1); r.scale.setScalar(1 + Math.sin(t * 2 + i) * .03 + Math.max(0, 1 - (t - shakeT) / .4) * .12);
        r.material.opacity = (1 - vp) * (1 - smooth(SC.code[0], SC.code[0] + 1.2, t)); });   // solo al principio
      ringG.visible = ringG.visible && t < SC.code[0] + 1.3;
      if (t >= END - 2) finish();
    });
  };
  return { start };
}
