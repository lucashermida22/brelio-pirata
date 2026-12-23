// La película: monta todas las piezas y dibuja el instante t. No sabe nada de la página (eso es play.js), así que las fotos de prueba usan esto mismo.
import { createEngine } from './engine/index.js';
import { hex, smooth, seg, clamp, lerp, easeOut, easeIn, easeInOut, rng, mul, add, sub, wobble } from './engine/math.js';
import { nightRig } from './rig.js';
import { camAt, winCam, heliAt, formacion, enTunel, BAR, BEAT, CORO, T_FILA, GOL, PODIO, ALZA, ABRAZO } from './camaras.js';
import { COUNTRIES, countryByName } from './people/countries.js';
import { buildPeople } from './people/names.js';

const MODS = import.meta.glob(['./world/*.js', './people/{kits,players}.js', './dep/dep.js']);
const mod = async (k) => { try { return MODS[k] ? await MODS[k]() : null; } catch (e) { console.error('[selecciones] ' + k, e); return null; } };
export const precarga = () => Promise.all([...Object.keys(MODS).map(mod), mod('./world/fx.js').then((m) => m?.precargaFx?.())]);

const VACIO = [];
export async function crearPelicula({ canvas, teams, all = teams, win = false, photoFor = () => null, emojiFor = () => '⚽', quality = 'high', preserve = false, larga = false, rnd = Math.random, turno = null, tick = () => new Promise((r) => setTimeout(r)).then(turno || (() => {})), size, alMotor }) {
  const T00 = performance.now(), E = createEngine(canvas, { quality, preserve, turno }), hi = quality !== 'low', q = hi ? 1 : .45; alMotor?.(E); if (size) E.resize(...size); else E.resize();
  const paises = all.map((t, i) => countryByName(t.name) || COUNTRIES[i % COUNTRIES.length]), wi = win ? Math.max(0, all.indexOf(teams[0]) >= 0 ? all.indexOf(teams[0]) : all.findIndex((t) => t.name === teams[0].name)) : -1;
  const gente = buildPeople(all, paises, { photo: photoFor, emoji: emojiFor }); let F = formacion(all, { larga });
  await Promise.all(gente.map(async (p) => { p.photo = p.photoUrl ? await img(p.photoUrl) : null; }));
  const led = paises.length > 1 ? [paises[0].led, paises[1].led] : [paises[0].led, paises[0].led], LED = win ? paises[wi].led.map((c) => hex(c)) : [hex(led[0][0]), hex(led[0][1]), hex(led[1][0]), hex(led[1][1])];
  const S = { t: 0, cut: '', cam: E.cam, lights: 1, hype: .4, teams: all.map((t, i) => ({ name: t.name, country: paises[i], members: t.members, led: paises[i].led.map((c) => hex(c)) })), led: LED, win: win ? wi : null, people: gente, mode: win ? 'win' : 'intro' };
  const X = {}, upd = []; const put = (k, r) => { if (!r) return null; X[k] = r; if (r.root) E.scene.add(r.root); else if (r.world) E.scene.add(r); if (r.update) upd.push(r); return r; };
  const build = async (file, fn, opts, k = fn) => { const m = await mod(file); if (!m || !m[fn]) return null; try { const t0 = performance.now(), r = await m[fn](E, { q, teams: S.teams, S, ...opts }); put(k, r); const d = performance.now() - t0; if (d > 30) console.debug(`[selecciones] ${fn}: ${Math.round(d)} ms`); await tick(); return r; } catch (e) { console.error('[selecciones] ' + fn, e); return null; } };

  const est = await build('./world/stadium.js', 'buildStadium', {}, 'est');
  const seats = est?.seats || (await mod('./world/seats.js'))?.seatPlan?.({}).seats || null;
  await build('./world/pitch.js', 'buildPitch', {}, 'campo');
  await build('./world/sky.js', 'buildSky', {}, 'cielo');
  if (!win) await build('./world/city.js', 'buildCity', {}, 'ciudad');
  if (seats) await build('./world/crowd.js', 'buildCrowd', { seats }, 'publico');
  if (!win || hi) await build('./world/heli.js', 'buildHeli', {}, 'heli');
  const K = await mod('./people/kits.js'); if (K) await K.loadFont?.();
  const elenco = win ? gente.filter((p) => p.team === wi) : gente;
  await build('./people/players.js', 'createPlayers', { people: elenco, paintKit: K?.paintKit, kits: K }, 'jug');
  if (win) { const LC = paises[wi].led.map((c) => hex(c)); await build('./world/trophy.js', 'buildTrophy', { colors: LC, podium: { w: Math.max(6.5, Math.min(elenco.length, 11) * .74 + 2.6), text: 'CAMPEONES · ' + paises[wi].name.toUpperCase() } }, 'copa'); await build('./world/ball.js', 'buildBall', {}, 'balon'); }
  await build('./world/gags.js', 'buildGags', { people: elenco, F, larga, rnd }, 'gags');
  const fx = await mod('./world/fx.js'); X.fx = {};
  const mkfx = async (n, o = {}) => { if (!fx?.[n]) return; try { const r = fx[n](E, { q, S, led: LED, ...o }); X.fx[n] = r; if (r.root) E.scene.add(r.root); else if (r.world) E.scene.add(r); } catch (e) { console.error('[selecciones] fx ' + n, e); } await tick(); };
  for (const n of ['fireworks', 'flames', 'beams', 'mist', 'smoke', 'flares', ...(win ? ['confetti', 'sparks'] : [])]) await mkfx(n, { lamps: est?.lamps });

  const rig = nightRig(E), key = [...E.lights], halos = [...E.halos], fogBase = { ...E.fog, color: [...E.fog.color] }, extraL = [], extraP = [];
  const vis = (o, v) => { const r = o && (o.root || o); if (r && r.visible !== v) r.visible = v; };
  const grupo = { aire: ['cielo', 'persecucion'], calle: ['calle'], tunel: ['tunel'] };
  const zona = (p) => (grupo.aire.includes(p) ? 'aire' : p === 'calle' ? 'calle' : p === 'tunel' ? 'tunel' : 'campo');
  // qué se ve, con qué luz y con qué revelado en cada zona
  const LOOK = {
    aire: { exposure: 1.25, env: 'aire', fog: .00042, amb: [.02, .026, .042], key: .55, halo: 1.6, bloom: .07, streak: .16, focus: [[0, 6, 0], 120], contrast: .2, tint: [1.02, 1, 1.03] },
    calle: { exposure: 1.35, env: 'calle', fog: .0009, amb: [.026, .03, .045], key: .3, halo: 1, bloom: .07, streak: .14, focus: [[20, 2, 170], 50], contrast: .18, tint: [1.02, 1, 1.02] },
    tunel: { exposure: 1.1, env: 'tunel', fog: .004, amb: [.05, .052, .058], key: 1, halo: 0, bloom: .09, streak: .1, focus: [[0, 1, 52], 14], contrast: .22, tint: [.98, 1, 1.04] },
    campo: { exposure: 1, env: 'campo', fog: .0011, amb: [.012, .014, .02], key: 1, halo: 1, bloom: .05, streak: .12, focus: [[0, 1, 8], 14], contrast: .16, tint: [1.01, 1, 1] },
  };
  let zonaAct = '', planoAct = '';
  function ponZona(z) {
    zonaAct = z; const a = z === 'aire', c = z === 'calle', t = z === 'tunel', f = z === 'campo';
    vis(X.ciudad, a || c); vis(X.cielo, true); vis(X.publico, !c); vis(X.campo, !c); vis(X.jug, t || f); vis(X.heli, a || c || f); if (est) { vis(est.root, true); if (est.ext) vis(est.ext, a || c); if (est.int) vis(est.int, !c); if (est.tunnel) vis(est.tunnel, t || f); }
    const L = LOOK[z]; if (E.envs.has(L.env)) E.setEnv(L.env); E.shadowFocus.c = L.focus[0]; E.shadowFocus.r = L.focus[1]; E.ambient = L.amb; E.fog.density = L.fog;
    Object.assign(E.post, { exposure: L.exposure, bloom: L.bloom, streak: L.streak, contrast: L.contrast, tint: L.tint });
  }
  // reflejos y luz ambiente tomados de la propia escena, zona a zona
  const DESDE = win ? { campo: [0, 5, 4] } : { aire: [-300, 105, 430], calle: [28, 3, 198], tunel: [0, 1.7, 56], campo: [0, 5, 9] }, CUANDO = { aire: 3, calle: 10, tunel: 14, campo: win ? 7 : 20 };
  const situa = (k) => { ponZona(k); aplica({ zona: k }, 1); paso(CUANDO[k], 0, true); };
  function reflejo(k) { E.setEnv('night'); situa(k); E.env = E.presetEnv(k === 'campo' || k === 'tunel' ? 'stadium' : 'night'); E.captureEnv(DESDE[k], k); zonaAct = planoAct = ''; }
  function aplica(o, lv) { const L = LOOK[o.zona]; for (const l of key) l.on = L.key * lv; for (const h of halos) h.on = L.halo * lv; }

  // ---- jugadores ----
  const J = X.jug, dirWalk = Math.PI, n = elenco.length, est0 = elenco.map(() => ({ pos: [0, 0, 0], yaw: 0, clip: 'idle', t: 0, clip2: null, t2: 0, blend: 0, visible: true })); const bal = X.balon, copa = X.copa;
  const marca = J?.marks || {}, clips = J?.clips || {}, tiene = (...L) => L.find((c) => !clips || Object.keys(clips).length === 0 || clips[c]) || L[L.length - 1];
  const IDLE = ['idle', 'idle2', 'idle3'], CHEER = ['cheer1', 'cheer2', 'cheer3', 'cheer4', 'jump', 'clap'];
  function jugadores(t, cam) {
    if (!J || !J.root.visible) return;
    if (S.mode === 'win') return ganadores(t);
    for (let i = 0; i < n; i++) {
      const s = F.slots[i], e = est0[i]; if (t < CORO) { e.pos = enTunel(s, F, t); e.yaw = dirWalk + Math.sin(i * 3.1) * .04; e.clip = tiene(i % 3 === 1 ? 'walk2' : 'walk', 'walk'); e.t = t * 1.35 / (J.info?.[e.clip]?.speed || 1.35) + i * .37; e.blend = 0; e.clip2 = null; }
      else if (F.himnos.length && t < F.himnos[F.himnos.length - 1].b && t >= T_FILA) {      // himnos: la selección que canta, abrazada; las demás, firmes
        const h = F.himnos.find((q) => t < q.b), suya = h.team === s.team, k = s.j - (s.n - 1) / 2, L0 = F.slots.find((q) => q.team === s.team), m = L0.x + (s.n - 1) / 2 * F.gap;
        e.pos = suya ? [m + k * ABRAZO, 0, s.z] : [s.x, 0, s.z]; e.yaw = suya ? 0 : Math.sin(i * 2.7) * .05; e.clip = suya ? (s.n === 1 ? tiene('anthem', 'idle') : tiene(s.j === 0 ? 'armsL' : s.j === s.n - 1 ? 'armsR' : 'arms', 'arms', 'anthem', 'idle')) : IDLE[i % 3]; e.t = suya ? t + s.team * 1.7 : t + i * 1.13; e.clip2 = null; e.blend = 0;
      } else {
        e.pos = [s.x, 0, s.z + Math.sin(i * 5.3) * .05]; e.yaw = Math.sin(i * 2.7) * .06; const anth = i % 3 !== 2; e.clip = tiene(anth ? 'anthem' : IDLE[i % 3], 'idle'); e.t = t + i * 1.13; e.clip2 = null; e.blend = 0;
        const c = F.cards[i], u = t - c.a; if (u > -.1 && u < F.D + .5) { const esp = i % 4 === 3, g = esp ? 'idle' : [tiene('crossed', 'clap'), tiene('wave', 'idle'), tiene('badge', 'clap'), tiene('cheer1', 'clap')][(i + (i >> 2)) % 4]; e.clip2 = g; e.t2 = Math.max(0, u + .1); e.blend = smooth(-.1, .22, u) * (1 - smooth(F.D, F.D + .5, u)); if (!esp) e.yaw += (i % 2 ? -1 : 1) * (i % 4 === 1 ? .42 : .12) * smooth(-.1, .3, u); }
        if (t > F.tFinal) { e.clip2 = tiene(CHEER[i % CHEER.length], 'clap', 'idle'); e.t2 = t + i * .41; e.blend = smooth(F.tFinal + (i % 7) * .08, F.tFinal + .7 + (i % 7) * .08, t); }
      }
      J.set(i, e);
    }
    J.flush?.();
  }
  const cap = 0, SAQUE = [44.1, .11, 1.35], TARIMA = X.copa?.podium || 0;
  function ganadores(t) {
    const W = n, R = rng(5);
    for (let i = 0; i < n; i++) {
      const e = est0[i];
      if (t < PODIO) {       // el que marca (capitán) y el resto llegando
        const slow = S.tGol; if (i === cap) { e.yaw = Math.PI / 2 + .34; e.scale = 1; e.pos = J.kickPos ? J.kickPos(SAQUE, e.yaw) : [43.4, 0, 1.2]; e.clip = tiene('kick', 'run', 'idle'); e.t = slow - .72 + (marca.kick?.contact ?? 1); } else { const a = i * 1.7; e.pos = [39.5 - (i % 4) * 2.6 + slow * 1.8, 0, -6 + (i * 4.7) % 15]; e.yaw = Math.PI / 2; e.clip = tiene(slow > 1.45 ? CHEER[i % 4] : 'run', 'idle'); e.t = slow + a; }
        e.blend = 0; e.clip2 = null;
      } else {               // en el podio: el capitán en el centro y delante, los demás en dos filas
        const j = i < cap ? i + 1 : i, k = i === cap ? 0 : Math.ceil(j / 2) * (j % 2 ? 1 : -1), row = Math.abs(k) > 5 ? 1 : 0, kk = row ? Math.sign(k) * (Math.abs(k) - 5) : k; e.scale = undefined; e.pos = [kk * .74 + Math.sign(kk) * .22, TARIMA, i === cap ? .62 : -.1 - row * .72]; e.yaw = -kk * .05;
        const lift = i === cap; if (lift) { e.clip = tiene('lift', 'cheer1', 'idle'); e.t = Math.max(0, t - ALZA + .75); e.clip2 = tiene('lifthold', 'cheer2', 'lift'); e.t2 = Math.max(0, t - ALZA - .5); e.blend = clips.lifthold ? smooth(ALZA + .45, ALZA + .8, t) : 0; } else { e.clip = tiene('clap', 'idle'); e.t = t + i * .3; e.clip2 = tiene(CHEER[i % 5], 'clap'); e.t2 = t + i * .57; e.blend = smooth(ALZA - .35 + (i % 5) * .05, ALZA + .1 + (i % 5) * .05, t); }
      }
      J.set(i, e);
    }
    if (J.setTrophy && copa) J.setTrophy(t >= PODIO ? cap : null, copa); J.flush?.();
  }

  // ---- un paso de tiempo: coloca todo sin dibujar ----
  // al final de cada himno la realización pincha al que se ha colado, si lo hay
  const gagCam = (t) => { if (!X.gags?.cam || !larga) return null; const h = F.himnos.find((q) => t >= q.b - 2.4 && t < q.b); const c = h && X.gags.cam(t); return c ? { near: .1, far: 900, ...c, plano: 'gag', team: h.team } : null; };
  const flash = [0, 0, 0]; const heliP = { pos: [0, 0, 0] };
  function paso(t, dt, captura) {
    const W = S.mode === 'win', cam = W ? winCam(t, n) : gagCam(t) || camAt(t, F), z = W ? 'campo' : zona(cam.plano); S.t = t; S.cut = cam.plano; const corte = cam.plano + (cam.card ?? '') + (cam.team ?? '');
    if (z !== zonaAct) ponZona(z); if (corte !== planoAct) { planoAct = corte; E.cut(); }
    Object.assign(E.cam, { roll: 0, focus: 0, aperture: 0 }, cam); if (captura) E.cam.focus = 0; const po = E.post, L = LOOK[z];
    // luz por momentos: los focos suben al salir del túnel, el coro lo enciende todo
    let lv = 1, ex = L.exposure, fl = 0; S.hype = W ? .9 : z === 'aire' ? .5 : z === 'tunel' ? .6 : t < T_FILA ? 1 : t < F.tFinal ? .45 : 1;
    S.himno = !W && t >= T_FILA && t < (F.himnos.at(-1)?.b ?? 0); S.scarf = !W && t >= T_FILA && t < F.tFinal ? .75 : 0; S.wave = S.ola ? smooth(0, .8, t - S.ola) * (1 - smooth(9, 11, t - S.ola)) : 0; if (X.publico?.tifo) X.publico.tifo.open = W ? 0 : smooth(CORO + .3, CORO + 3.4, t);
    if (X.campo?.flagCentre) X.campo.flagCentre.visible = !W && t < T_FILA;
    if (z === 'tunel') { const k = easeIn(seg(t, 15.5, 1.16)); ex *= 1 + k * 1.6; fl = Math.pow(k, 4) * .9; }
    if (!W && t >= CORO && t < CORO + 1.4) { fl = .85 * Math.exp(-(t - CORO) * 11); ex *= 1 + Math.exp(-(t - CORO) * 5.5); }
    if (W) { S.tGol = t < .5 ? t * 1.5 : t < 1.8 ? .75 + (t - .5) * .42 : 1.296 + (t - 1.8) * .55; S.hype = t < GOL ? .5 : 1; fl = Math.max(fl, .8 * Math.exp(-Math.abs(t - PODIO) * 9)); }
    po.flash[3] = fl; po.exposure = ex; po.black = captura ? 0 : W ? 1 - smooth(0, .25, t) : 1 - smooth(0, .7, t); po.shutter = dt > 0 ? clamp(.0095 / dt, .04, .6) : .5;
    if (z === 'campo') { const pc = cam.plano === 'salida' || cam.plano === 'final' || cam.plano === 'campeones' || cam.plano === 'gag'; E.shadowFocus.r = pc ? 30 : cam.plano === 'gol' ? 12 : cam.plano === 'podio' ? 8 : 6; E.shadowFocus.c = cam.plano === 'gol' ? [47, .8, 0] : W ? [0, 1, 0] : pc ? [0, .5, 6] : [cam.target[0], 1, 8]; }
    if (z === 'tunel') E.shadowFocus.c = [0, 1, E.cam.pos[2] - 5];
    aplica({ zona: z }, lv);
    // helicóptero y su foco
    if (X.heli && X.heli.root.visible) { const h = heliAt(t); X.heli.set?.(h); heliP.pos = h.pos; }
    // goles y balón
    if (W && bal) { const u = S.tGol, k = seg(u, .72, .62), p = [lerp(SAQUE[0], 54.1, k), .11 + Math.sin(Math.min(1, k) * 2.2) * 2.15 * (k > 0 ? 1 : 0) * (1 - k * .18), lerp(SAQUE[2], -2.5, k) + Math.sin(k * Math.PI) * .8]; vis(bal, t < PODIO); bal.spin?.(k >= 1 ? [54.1 - (u - 1.34) * .6, Math.max(.11, p[1] - (u - 1.34) ** 2 * 3), p[2]] : p, [.3, .25, -1], Math.max(0, u - .72) * 16); if (!S.gol && X.campo?.goals) { S.gol = true; X.campo.goals[1]?.hit?.([54.2, 1.75, -2.5], GOL, { power: .9 }); } }
    if (copa) vis(copa, W && t >= PODIO);
    for (const m of upd) if (!m.root || m.root.visible) m.update(t, dt, S);
    jugadores(t, cam);
    // pirotecnia
    const f = X.fx, on = z === 'campo', T0 = W ? ALZA : CORO; let fw = null;
    for (const k in f) { const r = f[k], v = k === 'confetti' || k === 'sparks' ? W && t >= ALZA - .05 : k === 'fireworks' ? (on && (W ? t > ALZA - .1 : t < T_FILA + .5 || t > F.tFinal - .2)) : k === 'flames' ? on && (W ? t >= PODIO : t < T_FILA) : on; vis(r, v); if (!v || !r.update) continue; const lt = k === 'fireworks' && !W && t > F.tFinal - .3 ? t - F.tFinal + .2 : t - T0; r.update(k === 'beams' || k === 'mist' || k === 'flares' ? t : lt, dt, S); if (k === 'fireworks') fw = r; }
    // luces extra de las piezas visibles
    extraL.length = extraP.length = 0; const EL = VACIO; let nh = halos;
    for (const k in X) { const m = X[k]; if (k === 'fx' || !m.root?.visible) continue; if (m.lights) extraL.push(...m.lights); if (m.points) extraP.push(...m.points); if (m.halos) nh = nh.concat(m.halos); } for (const k in f) { const m = f[k]; if (!(m.root || m).visible) continue; if (m.lights) extraL.push(...m.lights); if (m.points) extraP.push(...m.points); }
    E.lights = extraL.length ? [...key, ...extraL].slice(0, 8) : key; E.points = extraP; E.halos = nh; if (fw?.flash) { const a = typeof fw.flash === 'function' ? fw.flash() : fw.flash; E.ambient = [L.amb[0] + (a[0] || 0) * .06, L.amb[1] + (a[1] || 0) * .06, L.amb[2] + (a[2] || 0) * .06]; } else E.ambient = L.amb;
    return cam;
  }
  // escenas secretas: la película se queda quieta en el campo y otro lleva la cámara
  const congela = (z) => { ponZona(z); if (X.campo?.flagCentre) X.campo.flagCentre.visible = false; planoAct = ''; E.cut(); };
  function fondo(t, dt, { estrella = -1 } = {}) {
    S.t = t; const L = LOOK.campo; Object.assign(E.post, { exposure: L.exposure, black: 0 }); E.post.flash[3] = 0; aplica({ zona: 'campo' }, S.lights); E.shadowFocus.c = [0, 1, 6]; E.shadowFocus.r = 16;
    if (X.heli?.root.visible) X.heli.set?.(heliAt(Math.max(t, 20))); for (const m of upd) if (!m.root || m.root.visible) m.update(t, dt, S); for (const k in X.fx) vis(X.fx[k], false);
    if (J?.root.visible) { if (S.mode === 'win') ganadores(Math.max(t, ALZA + 2)); else for (let i = 0; i < n; i++) { const s = F.slots[i], e = est0[i]; e.pos = [s.x, 0, s.z]; e.yaw = 0; e.clip = tiene(i === estrella ? 'cheer1' : IDLE[i % 3], 'idle'); e.t = t + i * 1.13; e.blend = 0; e.clip2 = null; J.set(i, e); } J.flush?.(); }
    E.lights = key; E.points = VACIO; E.halos = halos;
  }
  const descongela = () => { Object.assign(E.fog, fogBase, { color: [...fogBase.color] }); zonaAct = planoAct = ''; S.lights = 1; vis(X.jug, true); E.cut(); };
  // Arranque por tandas: primero los shaders y reflejos de los dos primeros escenarios (aire y calle) y, con la película ya en marcha, el resto.
  // Los reflejos que faltan se toman en los cortes de plano. listo() dice si ya se puede entrar en el túnel.
  await tick(); let pend = win ? [] : ['tunel', 'campo'], todo = win; const prisa = win ? ['campo'] : ['aire', 'calle'], tc = performance.now(), L1 = new Set();
  if (E.poco) { await E.compilaPoco(E.scene, 2, () => E.poco); todo = E.poco; }      // por adelantado no hay prisa: todos los programas, de dos en dos. Si la lanzan a medias (poco: false), sigue como siempre
  for (const k of prisa) { situa(k); for (const p of E.programas(E.scene, { vistos: true })) L1.add(p); } await E.compile([...L1]); const tr = performance.now(); for (const k of prisa) { reflejo(k); await tick(); }
  console.debug(`[selecciones] compilar ${Math.round(tr - tc)} ms (${L1.size}) · reflejos ${Math.round(performance.now() - tr)} ms · total ${Math.round(performance.now() - T00)} ms`);
  let resto = null; const sigue = () => resto ||= win ? Promise.resolve() : E.compilaPoco().then(() => { todo = true; }), listo = () => todo && !pend.length, unReflejo = () => { if (todo && pend.length) { reflejo(pend.shift()); E.cut(); } };
  const completa = async () => { await sigue(); while (pend.length) { await tick(); unReflejo(); } };
  // Por adelantado (previa.js): lo que falta, y todo dibujado una vez en la tarjeta. Al salir queda como a mitad de partido, que es como esperan encontrarlo las escenas secretas
  const ensaya = async (sigue = () => true) => { await completa(); if (!sigue()) return; await E.calienta(E.scene, { tope: 60000 }); for (const t of win ? [1, 4, 7] : [1, 5, 10, 14, 18, 22]) { await tick(); if (!sigue()) return; paso(t, 1 / 60); E.frame(t); } E.cut(); };
  let ult = 'cielo'; const M = { listo, sigue, completa, ensaya, E, S, X, gente, elenco, paises, wi, win, paso, congela, fondo, descongela, frame(t, dt, antes) { if (pend.length && todo) { const p = camAt(t, F).plano; if (p !== ult || t > 11.5) { ult = p; unReflejo(); } } const c = paso(t, dt); antes?.(); E.frame(t); return c; }, get F() { return F; },
    alarga(v) { larga = v; F = formacion(all, { larga: v }); X.gags?.plan?.(F, v); M.tEnd = F.tDone; return F; }, still(t, k = 6) { const c = paso(Math.max(0, t - 1 / 60), 1 / 60); paso(t, 1 / 60); E.still(t, k); return c; }, tEnd: win ? 10 : F.tDone, dispose() { E.dispose(); K?.clearKitCache?.(); } }; return M;
}
const img = (src) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
