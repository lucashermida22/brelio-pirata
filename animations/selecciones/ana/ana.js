// «ana» / «nana»: Jaime I entra a caballo en el partido y se emite un documental de 82 s sobre Aragón, para Ana.
// Aquí solo está la dirección: qué mundo, qué cámara y qué hace cada pieza en cada segundo. El guion, con la narración, manda: media/selecciones/ana.mp3 va mezclado de una pieza.
import { clamp, lerp, smooth, easeInOut, curve, wobble, m4, trs, mulM } from '../engine/math.js';
import { loadFont } from '../people/kits.js';
import { buildPaisaje } from './paisaje.js';
import { buildMapa } from './mapa.js';
import { buildAtrezo } from './atrezo.js';
import { buildOro } from './oro.js';
import { buildJinete } from './jinete.js';
import { buildCaballo } from './caballo.js';
import { buildBurro, buildTeruel } from './memes-aragon.js';
import { buildJaca } from './jaca.js';
import { buildPilar } from './pilar.js';
import { buildLocuras, TL } from './locuras.js';
import { crearRotulos, pantalla } from './rotulos.js';

export const T = { salto: 5.4, aerea: 7.9, castillo: 13, nobles: 16.4, campana: 20, petronila: 25.2, mesa: 28.8, cresta: 31.7, nino: 36.1, mapa: 40.1, flecha: 46.9, imperio: 53.6, pez: 57.2, galope: 59.8, jaca: 62.4, ana: 65.6, corona: 67.25, final: 68.9, pilar: 75.1, vuelta: 77.2, fin: 82 };
const ESC = .94;      // escala del caballo: el rey tiene que imponer

export async function crear({ E, M, S, X, ctx, au, url }) {
  const son = url ? fetch(url('selecciones/ana.mp3')).then((r) => r.blob()).catch(() => null) : null; loadFont?.();
  const [P, Ma, A, O, J, C, B, Te, Jc, Pi] = await Promise.all([buildPaisaje(E, { q: 1 }), buildMapa(E, { q: 1 }), buildAtrezo(E, { q: 1 }), buildOro(E, { q: 1 }), buildJinete(E), buildCaballo(E), buildBurro(E), buildTeruel(E), buildJaca(E, { q: 1 }), buildPilar(E)]), L = await buildLocuras(E, { P, A, C, J, q: 1 });
  TL.castillo[0] = TL.castillo[1] = 99;      // las piernas del castillo, hasta que calcen con Loarre
  const root = E.group(), gO = E.group(), rey = E.group(); gO.add(O.root); rey.add(C.root, J.root); root.add(P.root, Ma.root, A.root, Jc.root, Pi.root, L.campo, gO, rey); P.root.add(B.root); Te.root.scale = 1.25; Te.asienta(Ma); Ma.root.add(Te.root);
  const R = crearRotulos(ctx.fx || ctx.stage), pant = ['senyera', 'marcador'].map((k) => E.tex(pantalla(k), { wrap: 'clamp', aniso: 1 })), SC = X.est?.screens || [];

  // ---- mundos: cada uno con su luz, su niebla, su revelado y sus reflejos ----
  const MUNDO = { monte: [P.root, P.look, 'ana-monte'], sala: [A.root, A.look, 'ana-sala'], mapa: [Ma.root, Ma.look, 'ana-mapa'], jaca: [Jc.root, Jc.look, 'ana-monte'], pilar: [Pi.root, Pi.look, 'ana-pilar'] }; let base = null, mundo = '', reflejos = false;
  const copia = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? [...v] : v]));
  const NEUTRO = { exposure: 1, bloom: .05, streak: .1, vignette: .3, contrast: .16, sat: 1, tint: [1, 1, 1], lift: [0, 0, 0], grain: .015, black: 0, ao: 1, aoRadius: .5 };
  function guarda() { base = { lights: E.lights, points: E.points, halos: E.halos, ambient: E.ambient, envSpec: E.envSpec, envDiff: E.envDiff, clear: E.clear, shadowFocus: E.shadowFocus, env: E.env, fog: copia(E.fog), post: copia(E.post), near: E.cam.near, far: E.cam.far, S: { hype: S.hype, lights: S.lights } }; }
  function repon() { for (const k of ['lights', 'points', 'halos', 'ambient', 'envSpec', 'envDiff', 'clear', 'shadowFocus', 'env']) E[k] = base[k]; Object.assign(E.fog, copia(base.fog)); Object.assign(E.post, copia(base.post)); E.cam.near = base.near; E.cam.far = base.far; }
  const estadio = () => [X.est, X.campo, X.publico, X.cielo].map((o) => o?.root).filter(Boolean), fuera = () => { for (const k in X) if (k !== 'fx') { const r = X[k]?.root; if (r) r.visible = false; } for (const k in X.fx || {}) { const r = X.fx[k]?.root || X.fx[k]; if (r) r.visible = false; } };
  function luces(K) { E.lights = K.lights; E.points = K.points; E.halos = K.halos; E.ambient = K.ambient; E.envSpec = K.envSpec; E.envDiff = K.envDiff; E.clear = K.clear; E.shadowFocus = K.shadowFocus; Object.assign(E.fog, copia(K.fog)); Object.assign(E.post, copia(base.post), NEUTRO, K.post); E.post.flash[3] = 0; }
  function ve(n) {
    if (n === mundo) return; mundo = n; for (const k in MUNDO) MUNDO[k][0].visible = k === n; L.campo.visible = n === 'estadio'; fuera();
    if (n === 'estadio') { repon(); M.congela('campo'); fuera(); for (const r of estadio()) r.visible = true; if (X.campo?.flagCentre) X.campo.flagCentre.visible = false; }
    else { luces(MUNDO[n][1]); E.setEnv(MUNDO[n][2]); }
  }
  // reflejos de cada mundo, uno por toma
  const q3 = [0, 0, 0], TOMAS = [
    () => { ve('monte'); E.setEnv('studio'); P.cams.cresta(0, 0); E.captureEnv(P.look.capture, 'ana-monte'); },
    () => { ve('monte'); E.setEnv('studio'); P.cams.cresta(0, 0); sitioOro(); enOro(O.capture, q3); E.captureEnv(q3, 'ana-oro'); },
    () => { ve('sala'); E.setEnv('studio'); A.set('nobles'); A.update(0); E.captureEnv(A.look.capture, 'ana-sala'); },
    () => { ve('mapa'); E.setEnv('studio'); Ma.set('aragon', 1); Ma.cams.jaime(0); E.captureEnv(Ma.look.capture, 'ana-mapa'); },
    () => { ve('pilar'); E.setEnv('studio'); Pi.cams.rio(0, 0); E.captureEnv(Pi.look.capture, 'ana-pilar'); },
  ];
  function toma(f) { const v = [gO, rey, B.root, Te.root, L.monte, L.sala].map((o) => [o, o.visible]); for (const [o] of v) o.visible = false; f(); for (const [o, x] of v) o.visible = x; mundo = ''; }
  function refleja() { if (reflejos) return; reflejos = true; TOMAS.forEach(toma); }
  // Ensayo con el partido aún en pantalla: se estrena todo en la tarjeta y se toman los reflejos, uno por fotograma, para que al levantar la cortina no haya parón.
  // Cada toma apaga el partido, dibuja en sus propios destinos y lo deja todo como estaba.
  async function ensaya() {
    const sigue = () => !ctx.isOpen || ctx.isOpen(), foto = () => new Promise((r) => { const id = setTimeout(r, 50); requestAnimationFrame(() => { clearTimeout(id); r(); }); });
    root.visible = false; E.scene.add(root); const c = await E.calienta(root); if (c) console.debug('[selecciones] ana: ensayo', JSON.stringify(c));
    for (const f of TOMAS) { await foto(); if (!sigue()) return; const v = [...new Set([...E.scene.children, ...Object.values(X), ...Object.values(X.fx || {})].map((o) => o?.root || o).filter((o) => o && 'visible' in o))].map((o) => [o, o.visible]); guarda(); for (const o of E.scene.children) o.visible = o === root; toma(f); repon(); for (const [o, x] of v) o.visible = x; }
    reflejos = true;
  }

  // ---- el oro, en la cresta o en el círculo central ----
  const cr = P.spots.cresta.pos, giro = -.45, cg = Math.cos(giro), sg = Math.sin(giro), enOro = (a, b) => { b[0] = a[0] * cg + a[2] * sg + cr[0]; b[1] = a[1] + cr[1] - .12; b[2] = -a[0] * sg + a[2] * cg + cr[2]; return b; };
  function sitioOro() { gO.pos = [cr[0], cr[1] - .12, cr[2]]; gO.rot = [0, giro, 0]; gO.dirty = true; O.opciones.confeti.uCaida[2] = -60; O.relleno([.85, .66, .44], giro); const s = P.sol.pos; O.contraluz([s[0] - cr[0], s[1] - cr[1], s[2] - cr[2]], [3.15, 2.18, 1.26]); }
  function oroCampo() { gO.pos = [0, 0, 0]; gO.rot = [0, 0, 0]; gO.dirty = true; O.opciones.confeti.uCaida[2] = 0; O.relleno([.34, .27, .19]); O.contraluz([0, 0, 1], [0, 0, 0]); }

  // ---- el rey a caballo ----
  const mR = m4(), mP = m4(), v3 = [0, 0, 0], r3 = [0, 0, 0], CERO = [0, 0, 0], pose = {}, poseJ = {};
  // caballo y jinete con el mismo clip salvo que se diga otro; en el galope el rey bota con la silla
  function cabalga(x, y, z, yaw, pitch, c, j = {}, esc = 1) {
    v3[0] = x; v3[1] = y; v3[2] = z; r3[0] = r3[2] = 0; r3[1] = yaw; trs(mR, v3, r3, ESC); r3[0] = -pitch; r3[1] = 0; mulM(C.root.matrix, mR, trs(mP, CERO, r3, 1));
    pose.clip = c.clip; pose.t = c.t; pose.clip2 = c.clip2 || null; pose.t2 = c.t2 || 0; pose.blend = c.blend || 0; C.set(pose); const f = C.fase * .5, g = (k, t) => (k === 'galope' ? t + f : t);
    poseJ.clip = j.clip || c.clip; poseJ.t = j.clip ? j.t : g(c.clip, c.t); poseJ.clip2 = c.clip2 || null; poseJ.t2 = c.clip2 ? g(c.clip2, c.t2 || 0) : 0; poseJ.blend = c.blend || 0; J.set(poseJ); C.monta(J, esc); C.root.dirty = J.root.dirty = true;
  }
  // encabritarse desde quieto: t0 = segundo en que empieza; a los .9 s está arriba y a los 3,2 vuelve a estar en el suelo
  const est = {}; function encabrita(u, t0) { const w = u - t0; if (w < 0 || w > 3.2) { est.clip = 'quieto'; est.t = u; est.clip2 = null; est.blend = 0; } else { est.clip = 'encabritado'; est.t = w; est.clip2 = 'quieto'; est.t2 = u; est.blend = Math.max(1 - smooth(0, .18, w), smooth(2.85, 3.2, w)); } return est; }

  // ---- cámara ----
  const cam = { pos: [0, 0, 0], target: [0, 0, 0], fov: 35, roll: 0, focus: 0, aperture: 0, near: .1, far: 2000, up: [0, 1, 0] }; let ojo = cam;
  const cabeza = new Float32Array(16), mira = [0, 0, 0];
  const pon = (px, py, pz, tx, ty, tz, fov, focus = 0, aperture = 0, roll = 0, near = .1, far = 2000) => { cam.pos[0] = px; cam.pos[1] = py; cam.pos[2] = pz; cam.target[0] = tx; cam.target[1] = ty; cam.target[2] = tz; cam.fov = fov; cam.focus = focus; cam.aperture = aperture; cam.roll = roll; cam.near = near; cam.far = far; return cam; };
  const tMapa = curve(40.1, 1.3, 41.2, 3.2, 42.6, 5.25, 43.4, 6.1, 45.1, 8.0, 46.9, 9.7), tImp = curve(53.6, .25, 54.5, 1.25, 55.4, 2.3, 56.2, 3.25, 56.7, 4.25, 57.2, 4.6), g0 = { pos: [0, 0, 0], yaw: 0, pitch: 0 }, bPri = [...P.spots.primer.pos];
  { const s = P.spots.galope(1.1, g0).pos, x = s[0] - 6, z = s[2] - 26; B.root.pos = [x, P.height(x, z) + .15, z]; B.root.rot = [0, .12, 0]; B.lado = 1; B.root.dirty = true; }

  const XC = 10, PLANOS = [
    // 0–5,4 el partido se para: al fondo, un caballo
    [0, 'estadio', (u) => { S.lights = lerp(1, .55, smooth(.2, 1.2, u)); S.hype = .35; const w = u - 1.2, x = XC - 6.6 - 13 * (T.salto - Math.max(u, 1.2)) + 0; est.clip = 'quieto'; est.t = u; est.clip2 = w > 0 ? 'galope' : null; est.t2 = u; est.blend = smooth(0, .35, w); cabalga(x, 0, 0, Math.PI / 2, 0, est);
      if (u < 2.3) { const k = easeInOut(u / 2.6); return pon(lerp(6, -8, k), lerp(17, 11, k), lerp(34, 25, k), lerp(-14, -38, k), lerp(2, 1.5, k), 0, lerp(42, 27, k), 0, 0, wobble(u, 1) * .004); }
      const k = clamp((u - 2.3) / 3.1); return pon(XC, .42 + .02 * Math.sin(u * 26) * k, .75, x, 1.45, 0, lerp(9, 30, k * k), XC - x, .012, wobble(u * 2.4, 3) * .012 * k); }, 2.3],
    // 5,4–7,9 salta por encima de la cámara, a cámara lenta
    [T.salto, 'estadio', (u, v) => { S.lights = .55; const k = v / 2.5, x = XC - 6.6 + 9.6 * k, y = 1.75 * Math.sin(Math.PI * clamp(k * 1.05)) ** 1.2, t = T.salto + v * .16; cabalga(x, y, 0, Math.PI / 2, .30 * Math.cos(Math.PI * clamp(k * 1.02)), { clip: 'galope', t }); const h = clamp(k * 1.1); return pon(XC + .5, .30, 1.15 - .25 * k, lerp(x, x + .8, h), y + lerp(1.5, 1.75, h), 0, lerp(42, 60, Math.sin(Math.PI * k)), 3.2, .006, lerp(-.02, .07, k), .05); }],
    [T.aerea, 'monte', (u, v) => P.cams.aerea(v, v / 5.1)],
    [T.castillo, 'monte', (u, v) => P.cams.castillo(v, v / 3.4)],
    [T.nobles, 'sala', (u, v) => A.cams.nobles(v)],
    [T.campana, 'sala', (u, v) => A.cams.campana(v), 2.86],
    [T.petronila, 'sala', (u, v) => A.cams.petronila(v)],
    [T.mesa, 'sala', (u, v) => A.cams.mesa(v)],
    // 31,7 y entonces llega él
    [T.cresta, 'monte', (u, v) => { const p = P.spots.cresta; cabalga(p.pos[0], p.pos[1], p.pos[2], p.yaw, 0, encabrita(u, 32.48)); return P.cams.cresta(v, v / 4.4); }],
    // 36,1 rey a los cinco años
    [T.nino, 'monte', (u, v) => { const p = P.spots.primer.pos, k = v / 4; cabalga(p[0], p[1], p[2], P.spots.primer.yaw, 0, { clip: 'quieto', t: u }, {}, .46); P.cams.primer(v, 0); const a = lerp(.62, .36, k), r = lerp(6.4, 5.4, k); return pon(p[0] + Math.sin(a) * r, p[1] + lerp(1.25, 1.55, k), p[2] + Math.cos(a) * r, p[0], p[1] + lerp(1.45, 1.75, k), p[2] + .25, lerp(33, 27, k), r, .012, 0, .1, 60000); }],
    [T.mapa, 'mapa', (u) => { Ma.set('aragon', 1); Ma.set('mallorca', (u - 41.05) / .8); Ma.set('menorca', (u - 41.3) / .8); Ma.set('valencia', (u - 42.45) / .8); Ma.set('cataluna', (u - 44.95) / .9); const k = clamp((u - 43.5) / .55); Te.root.visible = k > 0; Te.set(k); Te.update(Math.max(0, u - 43.5)); return Ma.cams.jaime(tMapa(u)); }],
    // 46,9 la flecha: a galope, el prado pasa de largo
    [T.flecha, 'monte', (u, v) => { if (u < TL.cepo[1]) { for (let k = 0; k < 3; k++) P.spots.primer.pos[k] = bPri[k]; return P.cams.primer(0, 0); } const p = P.spots.primer, s = v * 6.5, y = p.yaw; p.pos[0] = bPri[0] - Math.sin(y) * (20 - s); p.pos[2] = bPri[2] - Math.cos(y) * (20 - s); p.pos[1] = P.height(p.pos[0], p.pos[2]); cabalga(p.pos[0], p.pos[1] - .12, p.pos[2], y, 0, { clip: 'galope', t: u }, { clip: 'flecha', t: u - 47 }); const c = P.cams.primer(v, v / 6.7), h = J.jointW('Head', cabeza), k = .7; mira[0] = h[12] - p.pos[0]; mira[1] = h[13] - p.pos[1]; mira[2] = h[14] - p.pos[2]; const dx = mira[0] * k, dy = (mira[1] + .1 - (c.target[1] - p.pos[1])) * k, dz = mira[2] * k;
      c.pos[0] += dx; c.pos[1] += dy; c.pos[2] += dz; c.target[0] += dx + .3; c.target[1] += dy; c.target[2] += dz; c.focus = Math.hypot(h[12] - c.pos[0], h[13] + .1 - c.pos[1], h[14] - c.pos[2]); c.aperture = .022; return c; }],
    [T.imperio, 'mapa', (u) => { for (const n of ['aragon', 'mallorca', 'menorca', 'valencia', 'cataluna']) Ma.set(n, 1); Te.root.visible = false; Ma.barcos(0); Ma.set('cerdena', (u - 54.35) / .8); Ma.set('sicilia', (u - 55.25) / .8); Ma.set('napoles', (u - 56.05) / .8); Ma.set('atenas', (u - 56.55) / .7); return Ma.cams.imperio(tImp(u)); }],
    [T.pez, 'mapa', (u, v) => { Ma.pez(.06 + (u - 58) * .72 / 1.3); return Ma.cams.pez(v); }],
    // 59,8 casi mil años de reyes, castillos y batallas… y un burro que no se aparta
    [T.galope, 'monte', (u, v) => { B.root.visible = true; B.update(u, v + 2.3); const g = P.spots.galope(v, g0); cabalga(g.pos[0], g.pos[1], g.pos[2], g.yaw, g.pitch, { clip: 'galope', t: u }); return P.cams.galope(v, v / 7); }],
    // 62,4 todo… para llegar a Jaca
    [T.jaca, 'jaca', (u, v) => { Jc.update(u); return Jc.cams.vuelo(u, v / 3.2); }],
    // 65,6 Ana
    [T.ana, 'monte', (u, v) => { oro(u, v); P.cams.cresta(0, 0); const f = E.shadowFocus; f.c[0] = cr[0]; f.c[1] = cr[1] + 3; f.c[2] = cr[2]; f.r = 16; for (const l of P.look.lights) if (l.focus) { l.focus.c = f.c; l.focus.r = 16; } E.setEnv('ana-oro'); const q = u < T.corona ? O.cams.heroe(v * 1.6) : O.cams.corona((u - T.corona) * 1.2); enOro(q.pos, cam.pos); enOro(q.target, cam.target); cam.pos[1] = Math.max(cam.pos[1], P.height(cam.pos[0], cam.pos[2]) + .5); cam.fov = q.fov; cam.focus = 0; cam.aperture = 0; cam.roll = 0; cam.near = .1; cam.far = 60000; return cam; }, T.corona - T.ana],
    // 68,9 final del partido
    [T.final, 'estadio', campo, 2.6],
    // 75,1 en Zaragoza se han enterado
    [T.pilar, 'pilar', (u, v) => { Pi.update(u); return Pi.cams.rio(u, v / (T.vuelta - T.pilar)); }],
    [T.vuelta, 'estadio', campo],
  ];
  // el césped al final: letras, corona, confeti y el rey; antes de Zaragoza dos planos, después la subida
  function campo(u) { const v = u - T.final; S.lights = 1; S.hype = 1; oroCampo(); gO.visible = true; O.update(u); O.letras(1); O.corona(1); O.banderas((u - 69.4) / 1.2); O.confeti(u - 70, u > 69.8 ? 1 : 0); const t0 = u < 75 ? 71.1 : 78.9; cabalga(7.2, 0, 2.6, .30, 0, encabrita(u, t0));
    if (v < 2.6) return O.cams.lejos(v, v / 5); if (v < 6.2) { const k = (v - 2.6) / 3.6; return pon(lerp(4.4, 5.3, k), lerp(.9, 1.25, k), lerp(10.4, 9.4, k), lerp(6.0, 6.7, k), 2.15, 2.2, 36, 7.4, .008, -.01); }
    const k = easeInOut((u - T.vuelta) / 4.7); return pon(lerp(-2, 3, k), lerp(1.6, 13, k), lerp(17, 34, k), lerp(1.6, 1, k), lerp(2.4, 4.4, k), 0, lerp(42, 45, k), 0, 0, 0);
  }
  function oro(u, v) { sitioOro(); gO.visible = true; rey.visible = false; O.update(u); O.letras((u - 65.45) / .9); O.corona((u - 67.41) / 1.2); O.banderas(0); O.confeti(0, 0); }

  // cortes: principio de cada plano y los de dentro
  let plano = -1, trozo = -1, loco = '', pista = null, pantallas = [], cual = -1;
  const pone = (i) => { if (i === cual) return; cual = i; SC.forEach((s, j) => { s.mat.u.uMap = i < 0 ? pantallas[j] : pant[i]; }); };
  await Promise.all([Promise.race([son, new Promise((r) => setTimeout(r, 4000))]), ensaya()]); root.remove(); root.visible = true;

  return {
    root, dur: T.fin, sinFondo: true, aparte: true, corte: ['ruido', 'tele'],
    entra() { guarda(); pantallas = SC.map((s) => s.mat.u.uMap); cual = -1; plano = trozo = -1; loco = ''; pista = null; mundo = ''; refleja(); repon(); },
    paso(u, dt, t) {
      if (!pista && u < T.fin - 1) pista = au?.music?.('ana', { at: u }) || null;      // la imagen manda: si el fichero llega tarde, entra ya por su segundo
      let i = 0; while (i < PLANOS.length - 1 && u >= PLANOS[i + 1][0]) i++; const [t0, n, f, ...dentro] = PLANOS[i], v = u - t0, z = dentro.reduce((a, c) => a + (v >= c), 0), nuevo = i !== plano; if (nuevo || z !== trozo) { plano = i; trozo = z; E.cut(); }
      ve(n); if (nuevo) { gO.visible = B.root.visible = Te.root.visible = false; rey.visible = true; J.nino(t0 === T.nino); if (n !== 'monte') { rey.visible = n === 'estadio'; } if (t0 === T.castillo || t0 === T.aerea) rey.visible = false; if (t0 !== T.flecha) for (let k = 0; k < 3; k++) P.spots.primer.pos[k] = bPri[k]; if (n === 'monte') E.setEnv('ana-monte'); if (t0 !== T.pez) Ma.pez(0); }
      if (n === 'estadio') { M.fondo(t + u, dt); pone(u < T.aerea ? 0 : 1); } if (n === 'sala') A.update(u); if (n === 'mapa') Ma.update(u);
      ojo = L.paso(u, f(u, v)); if (L.corte !== loco) { loco = L.corte; E.cut(); } if (n === 'monte') P.update(u, dt, S); else if (n === 'sala') Object.assign(E.post, A.look.post);
      if (n === 'estadio') { E.shadowFocus.c = [u < T.aerea ? C.root.matrix[12] : 2, 1, 1]; E.shadowFocus.r = u < T.aerea ? 7 : 13; }
      const F = E.post.flash; F[0] = 1; F[1] = .95; F[2] = .85; F[3] = Math.max(.75 * Math.exp(-Math.abs(u - T.aerea) * 9) * (u > T.aerea - .12 ? 1 : 0), u > 33.38 ? .35 * Math.exp(-(u - 33.38) * 9) : 0, u > T.final ? .8 * Math.exp(-(u - T.final) * 7) : 0); E.post.shutter = dt > 0 ? clamp(.0095 / dt, .04, .6) : .5; R.paso(u);
    },
    camara() { return ojo; },
    sal() { L.sal(); R.fuera(); pone(-1); mundo = ''; for (const k in MUNDO) MUNDO[k][0].visible = false; for (let k = 0; k < 3; k++) P.spots.primer.pos[k] = bPri[k]; Ma.barcos(0); fuera(); repon(); E.post.flash[3] = 0; Object.assign(S, base.S); },
    dispose() { R.fuera(); for (const x of pant) x.dispose(); },
  };
}
