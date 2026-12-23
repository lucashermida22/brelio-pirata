// Escena secreta «alex»: el partido se para, resulta que lo estaba viendo Alex en la tele de un jacuzzi en Tailandia, programando con Claude. Gol, cafetera con pajita, fiesta y vuelta al partido.
// crear({ E, t, canvas, tele, foto, people, ctx, au, M }) → { root, dur, sinFondo, aparte, entra(t), paso(u, dt, t), camara(u, t), sal(), dispose() }
import { buildDecorado, TELE, AGUA, SOL, BOLA } from './decorado.js';
import { buildAgua } from './agua.js';
import { buildGente, imprime } from './gente.js';
import { buildPortatil, buildCafetera, elefante, patito, buildFuegos, buildLaser, CAFETERA } from './cosas.js';
import { crearTele, crearPortatil, tapa, letrero, crearRotulos } from './pantallas.js';
import { crearPista } from '../audio/pista.js';
import { buildBeams } from '../world/beams.js';
import { clamp, lerp, smooth, seg, easeOut, easeIn, easeInOut, wobble, hash, spline, norm, sub, len, hex, m4 } from '../engine/math.js';

export const BPM = 128, PULSO = 60 / BPM;
// tiempos de la escena (s). El tema rompe en T.fiesta y la fiesta dura 16 pulsos justos
export const T = { sale: .7, alex: 4.6, codigo: 7.4, gol: 9.6, salto: 10.8, cafe: 12.2, fiesta: 14.6, freno: 14.6 + 16 * PULSO, vuelve: 14.6 + 16 * PULSO + .95, dur: 14.6 + 16 * PULSO + 2.2 };
const TAU = Math.PI * 2, SUELO = -.95, normal = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// la foto de Alex del selector de la app: sale siempre, juegue o no
const FOTO = 'jugadores/p1.jpg';
const esAlex = (n) => /^(alex|aleix|alejandro|alexandre|coqui)/.test(normal(n).trim()) || /coqui(ch|t)/.test(normal(n));

export async function crear({ E, canvas, tele, foto, people = [], equipos = [], X = {}, ctx, au, M }) {
  const root = E.group(), comun = { uBola: [BOLA[0], BOLA[1], BOLA[2], 0], uRit: [0, 0, 0, 0], uSol: SOL };
  const todos = [...people, ...equipos.flatMap((q) => q.members || [])], yo = todos.find((p) => esAlex(p.name)), nombre = yo?.name || 'Alex'; let cara = ctx?.url ? await carga(ctx.url(FOTO)) : null; if (!cara) for (const n of [yo?.name, 'Alex', 'Álex', 'Coquicho'].filter(Boolean)) { try { const f = await foto?.(n); if (f) { cara = typeof f === 'string' ? await carga(f) : f.decode ? (await f.decode().catch(() => {}), f) : f; if (cara) break; } } catch {} }
  const S = crearPista({ ctx, pista: 'alex' }), D = buildDecorado(E, comun), W = buildAgua(E, comun), TV = crearTele(E), PC = crearPortatil(E), G = await buildGente(E, comun, { foto: cara, emoji: yo?.emoji || '😎' });
  const L = buildPortatil(E, D.mat, PC.tx, tapa(E)), C = buildCafetera(E, D.mat, comun, letrero(E)), FU = buildFuegos(E, comun), B = buildBeams(E, { count: 4, steps: 7, name: 'haces de Alex' }), Z = buildLaser(E, 18);
  D.pant.u.uTx = TV.tx; const ele = E.obj({ geo: elefante(), mat: D.mat, pos: [3.55, 0, -2.2], rot: [0, -.75, 0], static: false }), pato = E.obj({ geo: patito(), mat: D.mat, static: false }); root.add(D.root, W.root, G.root, L.root, C.root, C.pajita, FU.obj, B.root, Z.obj, ele, pato);
  const R = crearRotulos(ctx?.fx || ctx?.stage);

  // ---- chapuzones (deterministas) ----
  const bt = (b) => T.fiesta + b * PULSO, CAE = [bt(1.35), bt(2.1)], EV = [{ t: T.salto + .06, x: 0, z: -1.2, f: 1.15 }, { t: T.salto + .52, x: .1, z: -1.0, f: .8 }, { t: CAE[0], x: 1.2, z: -.1, f: 1.7 }, { t: CAE[1], x: -1.2, z: -.05, f: 1.7 }];
  for (let b = 0; b < 16; b++) { EV.push({ t: bt(b) + .1, x: .12 * (b % 2 ? 1 : -1), z: -.72, f: .55 }); if (b > 3) EV.push({ t: bt(b) + .16, x: 1.2, z: -.1, f: .5 }, { t: bt(b) + .20, x: -1.2, z: -.05, f: .5 }); } for (let i = 0; i < 9; i++) EV.push({ t: T.cafe + .9 + i * .17, x: .05 * Math.sin(i * 4), z: -.9, f: .12 + .03 * i }); EV.sort((a, b) => a.t - b.t);
  { const q = [[-70, 26, -120, .1], [55, 34, -150, .55], [-12, 40, -170, 1.0], [95, 28, -140, 2.1], [-110, 38, -180, 2.6], [20, 30, -110, 4.0], [-46, 42, -150, 4.5], [70, 40, -170, 6.1], [-85, 26, -130, 7.0], [8, 44, -160, 8.0], [48, 30, -120, 9.6], [-30, 34, -120, 11.2], [-64, 40, -160, 12.6], [36, 36, -130, 13.4]]; q.forEach(([x, y, z, b], i) => FU.S.set([x, y, z, bt(b)], i * 4)); }

  // ---- luces ----
  const foco = { c: [0, .4, -.4], r: 5.2 }, col = (c, k) => c.map((x) => x * k), LUCES = [
    { pos: SOL.map((x) => x * 60 + (x === SOL[1] ? 6 : 0)), target: [0, .4, 0], color: [.95, .40, .15], angle: 9, soft: .5, size: 1.6, shadow: true, focus: foco, on: 1 },
    { pos: [2.9, 2.75, 3.7], target: [-.2, .3, -.9], color: [.0050, .0028, .0013], angle: 52, soft: .8, size: .25, shadow: true, focus: foco, on: 1 },
    { pos: [0, 1.9, 4.7], target: [0, .4, -1.2], color: [.0020, .0026, .0036], angle: 60, soft: .8, size: 1.2, on: 1 },
    ...[[-4.8, 4.8, 3.2], [4.8, 4.8, 3.2], [-4.6, 4.4, -3.2], [4.6, 4.4, -3.2]].map((p, i) => ({ pos: p, target: [0, 0, 0], color: [0, 0, 0], angle: 17, soft: .6, size: .2, shadow: i < 2, focus: foco, on: 0 })) ];
  const PUNTOS = [{ pos: [0, -.62, 0], color: [.10, .62, .66], radius: 3.6, soft: .25 }, { pos: [0, 2.35, 7.2], color: [5.2, 2.5, .95], radius: 10, soft: .3 }, { pos: [-2.2, 2.5, 4.0], color: [1.5, .72, .26], radius: 7, soft: .2 }, { pos: [2.2, 2.5, 4.0], color: [1.5, .72, .26], radius: 7, soft: .2 }, { pos: [21, 17, 71], color: [420, 240, 90], radius: 34, soft: 4 }, { pos: [CAFETERA.pos[0], .15, CAFETERA.pos[2]], color: [.25, .30, .75], radius: 2.2, soft: .1, on: 0 }, { pos: [0, .22, -1.15], color: [.10, .11, .12], radius: 1.4, soft: .03 }, { pos: [-9, 3, 9], color: [6, 1.6, .8], radius: 12, soft: 1 }];
  const HALOS = [], AMB = [.045, .046, .070]; let antes = null, envs = false;
  const MIRA = { exposure: 1.06, bloom: .06, streak: .10, vignette: .42, grain: .018, contrast: .12, sat: 1.08, black: 0, bar: 0, ca: .006, lift: [0, 0, 0], tint: [1, 1, 1], sharpen: .35 }, PK = Object.keys(MIRA);

  function luces(u) {
    const f = comun.uRit[0], p = comun.uRit[1], h = comun.uRit[3]; E.lights = LUCES; E.points = PUNTOS; E.halos = HALOS; E.shadowFocus = foco; E.ambient = AMB; Object.assign(E.fog, { color: [.02, .02, .03], density: .00002, falloff: .02, base: -16 }); Object.assign(E.post, MIRA); E.envDiff = lerp(u < T.alex ? 1.5 : 1.0, .8, f); E.envSpec = 1; E.setEnv(f > .5 && envs ? 'alex-noche' : envs ? 'alex-alba' : 'night');
    LUCES[0].on = 1 - f * .93; LUCES[1].on = lerp(1, .55, f); const tv = u > T.gol && u < T.salto ? 1.6 + .6 * Math.sin(u * 40) : 1; LUCES[2].on = tv * lerp(1, .8, f);
    const b = (u - T.fiesta) / PULSO; for (let i = 0; i < 4; i++) { const l = LUCES[3 + i], on = f * (.35 + 1.1 * Math.pow(Math.max(0, 1 - ((b + i * .5) % 1)), 1.6)); l.on = on; const c = tinta(h + i * .27), k = i < 2 ? .0042 : .0060; l.color[0] = (c[0] * .85 + .15) * k; l.color[1] = (c[1] * .85 + .12) * k; l.color[2] = (c[2] * .85 + .15) * k; const a = b * .9 + i * 1.57; l.target[0] = Math.sin(a) * 1.5; l.target[2] = Math.cos(a * 1.3) * 1.2 - .5; }
    const w = tinta(h + .1); for (let k = 0; k < 3; k++) PUNTOS[0].color[k] = lerp([.10, .62, .66][k], (w[k] * .8 + .1) * (1.0 + 1.3 * p), f); PUNTOS[5].on = u > T.cafe - 1.4 ? .8 + .4 * hash(Math.floor(u * 20)) : .55; PUNTOS[6].on = u < T.salto ? 1 : 0;
    // haces: cuatro focos y dieciocho láseres en abanico desde el tejado y el borde del mar
    for (let i = 0; i < 4; i++) { const l = LUCES[3 + i]; B.set(i, { pos: l.pos, dir: sub(l.target, l.pos), color: l.color.map((x) => x * 220), gain: f * l.on * 42, angle: 7, len: 9, r0: .09 }); }
    for (let i = 0; i < 18; i++) { const lado = i < 9, q = (i % 9) - 4, pas = Math.floor(b / 2) + (lado ? 0 : 1), sw = Math.sin(b * Math.PI / 4 + (lado ? 0 : 1.6)) * .55, on = f * (hash(pas * 3.1 + (i % 3)) > .25 ? 1 : 0) * (.55 + .8 * p), c = tinta(h + (lado ? .05 : .55)), a = q * .13 + sw * .5, e = lado ? .16 + .16 * Math.sin(b * .7 + q * .3) : .30 + .2 * Math.sin(b * .8 + q); Z.set(i, lado ? [q * .28, 3.35, 4.3] : [q * 1.15, .06, -3.62], lado ? [Math.sin(a), e - .06, -Math.cos(a)] : [Math.sin(a) * .8, e + .9, -.75 + .5 * Math.sin(b * .5)], lado ? 60 : 45, c, on * 2.2); } B.update(); Z.obj.visible = f > .01; Z.sube();
  }

  // ---- gente ----
  const P0 = [0, 0, 0], cab = [0, 0, 0], bola = [0, 0, 0], mz = (k, clip) => G.G[k].info[clip], ritmo = (k, clip, u) => { const i = mz(k, clip), n = Math.max(1, Math.round(i.beat / PULSO * 2) / 2); return (u - T.fiesta) * i.beat / (PULSO * n); };   // el baile va a compás del tema
  function gente(u) {
    const f = u >= T.fiesta && u < T.freno, q = u >= T.freno, b = (u - T.fiesta) / PULSO, A = { visible: true, clip2: null, blend: 0, scale: 1 }, moja = G.G.alex.moja; moja[2] = smooth(T.salto + .1, T.salto + .5, u) * .7;
    if (u < T.gol) { const m = smooth(5.3, 5.7, u) * (1 - smooth(6.5, 6.9, u)); Object.assign(A, { pos: [0, SUELO, -1.45], yaw: 0, clip: 'teclea', t: u, clip2: 'mira', t2: u, blend: m }); }
    else if (u < T.salto) Object.assign(A, { pos: [0, SUELO, -1.45], yaw: 0, clip: 'teclea', t: u, clip2: 'mira', t2: u, blend: smooth(T.gol, T.gol + .25, u) });
    else if (u < T.cafe) { const k = u - T.salto, y = Math.max(0, 1.9 * k * 1.55 - 4.9 * k * k); Object.assign(A, { pos: [0, SUELO + y * .85, lerp(-1.45, -.95, smooth(0, .3, k))], clip: 'mira', t: u, clip2: 'grita', t2: .25 + k, blend: smooth(0, .22, k) }); }
    else if (u < T.fiesta) { const k = smooth(T.cafe + .7, T.fiesta, u), j = k * k * .022; Object.assign(A, { pos: [Math.sin(u * 71) * j, SUELO + Math.sin(u * 83) * j * .6 + .03 * k, -.92 + Math.sin(u * 97) * j], yaw: Math.sin(u * 61) * j * 2, clip: 'chupa', t: u * (1 + 4 * k), scale: [1 + .05 * k * Math.sin(u * 40), 1 + .025 * k * Math.sin(u * 40 + 2), 1] }); }
    else if (!q) { const s = Math.floor(b / 4) % 4, cl = ['grita', 'baila', 'baila3', 'baila2'][s], s0 = bt(Math.floor(b / 4) * 4), pr = ['chupa', 'grita', 'baila', 'baila3'][s], hop = Math.abs(Math.sin(b * Math.PI)); Object.assign(A, { pos: [0, SUELO + .20 * hop, -.78], yaw: s === 1 ? b * .5 : 0, clip: pr, t: pr === 'chupa' ? u : pr === 'grita' ? u : ritmo('alex', pr, u), clip2: cl, t2: cl === 'grita' ? u : ritmo('alex', cl, u), blend: smooth(0, .18, u - s0) }); }
    else Object.assign(A, { pos: [0, SUELO, -.78], yaw: 0, clip: 'baila2', t: ritmo('alex', 'baila2', T.freno), clip2: 'senala', t2: u, blend: smooth(T.freno + .10, T.freno + .32, u) });
    G.set('alex', A);
    for (const [k, s, i] of [['col1', 1, 0], ['col2', -1, 1]]) { const c = CAE[i], a = c - .72, G_ = G.G[k]; G_.moja[2] = smooth(c, c + .15, u) * .8;
      if (u < T.salto + .5 || (u >= T.cafe - .02 && u < a)) G.set(k, { visible: false });
      else if (u < T.cafe) G.set(k, { visible: true, pos: [s * 3.35, 0, -.35], yaw: -s * 1.4, clip: 'grita', t: u + i, clip2: null, blend: 0 });
      else if (u < c + .02) { const v = (u - a) / (c - a), y = lerp(.55, SUELO + .1, v) + 4 * 1.25 * v * (1 - v); G.set(k, { visible: true, pos: [s * lerp(3.5, 1.2, v), y, lerp(.5, -.08, v)], yaw: -s * lerp(1.5, .3, v), clip: 'bomba', t: u, clip2: null, blend: 0 }); }
      else { const v = u - c, e = Math.min(1, v / .5), y = lerp(SUELO - .55, SUELO, easeOut(e)), bai = ['baila', 'baila3'][(Math.floor(b / 4) + i) % 2]; G.set(k, { visible: true, pos: [s * 1.2, y + (q ? 0 : .12 * Math.abs(Math.sin(b * Math.PI + i * .4))), -.08], yaw: -s * .35, clip: bai, t: q ? ritmo(k, bai, T.freno) : ritmo(k, bai, u), clip2: 'grita', t2: q ? T.freno : u, blend: q ? .3 : 1 - smooth(.5, .9, v) }); } }
    for (const [k, s, i] of [['chi1', 1, 0], ['chi2', -1, 1]]) { const on = u >= T.fiesta, cl = ['brinda', 'baila', 'baila2', 'brinda'][(Math.floor(b / 4) + i * 2) % 4 | 0] || 'brinda'; G.set(k, { visible: on, pos: [s * 1.45, 0, -3.02], yaw: q ? 0 : s * -.12, clip: cl, t: q ? ritmo(k, cl, T.freno) + (u - T.freno) * .1 : ritmo(k, cl, u) }); }
    G.flush(); G.joint('alex', 'Head', cab);
  }

  // ---- atrezo ----
  function atrezo(u) {
    const f = comun.uRit[0], p = comun.uRit[1], b = (u - T.fiesta) / PULSO, bob = .004 * Math.sin(u * 1.7), ida = easeOut(seg(u, T.salto, .9)), pa = L.root; pa.pos[0] = lerp(0, 1.02, ida); pa.pos[1] = bob + ida * .02 * Math.sin(u * 6) + f * .03 * p; pa.pos[2] = lerp(-.95, -1.42, ida); pa.rot[1] = lerp(.0, -.75, ida); pa.rot[2] = ida * .09 * Math.sin(u * 5.1); pa.rot[0] = ida * .06 * Math.sin(u * 4.3); pa.dirty = true; L.pant.u.uK = 1.35;
    pato.pos[0] = -.98 + .10 * Math.sin(u * .5); pato.pos[1] = AGUA + .01 + .012 * Math.sin(u * 2.2) + f * .05 * p; pato.pos[2] = -.30 + .12 * Math.cos(u * .4); pato.rot[1] = u * .35; pato.rot[2] = .08 * Math.sin(u * 2.6); pato.scale = 1.25; pato.dirty = true;
    ele.scale = [1 + .03 * f * p, 1 + .10 * f * p, 1 + .03 * f * p]; ele.pos[1] = f * .30 * Math.abs(Math.sin(b * Math.PI)); ele.rot[1] = -.75 + f * .25 * Math.sin(b * Math.PI / 2); ele.dirty = true;
    const k = u < T.fiesta ? smooth(T.cafe + .3, T.fiesta, u) : 0, x = C.root; x.pos[0] = CAFETERA.pos[0] + Math.sin(u * 67) * .012 * k; x.pos[1] = CAFETERA.pos[1] + Math.abs(Math.sin(u * 41)) * .035 * k + f * .05 * p; x.pos[2] = CAFETERA.pos[2] + Math.sin(u * 73) * .012 * k; x.scale = [1 + .035 * k * Math.sin(u * 33), 1 - .03 * k * Math.sin(u * 33) - f * .03 * p, 1 + .035 * k * Math.sin(u * 33)]; x.dirty = true; C.llama.mat.u.uK = .6 + 1.7 * k + f * .8;
    C.pajita.visible = u > T.cafe - .02 && u < T.fiesta + PULSO * 2; C.paj.u.uF = C.largo * 1.04 * easeInOut(seg(u, T.cafe + .15, 1.15)); C.paj.u.uPu = smooth(T.cafe + .5, T.fiesta, u);
    const by = u < T.fiesta - .5 ? 9 : lerp(9, BOLA[1], easeOut(seg(u, T.fiesta - .45, .7))); D.bola.pos[1] = D.cable.pos[1] = by; D.bola.rot[1] = u * 1.1; D.bola.dirty = D.cable.dirty = true; D.bola.visible = D.cable.visible = u > T.fiesta - .5 && u < T.vuelve + 1; comun.uBola[1] = by;
    D.farol.u.uN = lerp(.34, 1, f); FU.obj.visible = u > T.fiesta - .1 && u < T.freno + 1; FU.set(Math.min(u, T.freno + (u - T.freno) * .15)); W.vapor.u.uVapor = lerp(.6, .42, f); let i = 0; while (i < EV.length && EV[i].t <= u) i++; W.set(u, EV.slice(Math.max(0, i - 14), i), lerp(.30, .55, Math.max(f, k))); D.sigue(E.cam.pos);
  }

  // ---- cámaras ----
  const cam = { pos: [0, 0, 0], target: [0, 0, 0], fov: 40, roll: 0, focus: 0, aperture: 0, near: .05, up: [0, 1, 0] }, pon = (px, py, pz, tx, ty, tz, fov, roll = 0) => { cam.pos[0] = px; cam.pos[1] = py; cam.pos[2] = pz; cam.target[0] = tx; cam.target[1] = ty; cam.target[2] = tz; cam.fov = fov; cam.roll = roll; cam.focus = 0; cam.aperture = 0; cam.near = .05; cam.far = 9000; cam.up[0] = 0; cam.up[1] = 1; cam.up[2] = 0; };
  const nitido = (ap, x = cab) => { cam.focus = len(sub(cam.pos, x)); cam.aperture = ap; }, vert = () => Math.max(1, 1.5 * canvas.height / canvas.width), alta = () => Math.min(1.22, vert()), abre = (f, r) => 2 * Math.atan(Math.tan(f * Math.PI / 360) * r) * 180 / Math.PI;   // en vertical la cámara se aparta un poco (sin salirse de la piscina) y el resto lo pone el objetivo
  const FT = 38, lejos = () => { const a = canvas.width / canvas.height; return (a >= 16 / 9 ? TELE.w / a : TELE.h) / 2 / Math.tan(FT * Math.PI / 360); };   // distancia a la que el partido llena justo el encuadre
  const via = spline([[0, 0, 0], [.12, 1.72, .6], [.72, 1.25, -2.6], [2.4, 2.6, -8.0], [4.4, 5.6, -15.5]]), mir = spline([[0, 1.9, 4.86], [0, 1.75, 4.86], [.05, 1.35, 4.4], [.0, 1.2, 2.5], [-.2, 2.1, 3.4]]);
  const PLANOS = [
    [0, () => { const d = lejos(); pon(0, TELE.c[1], TELE.c[2] - d, 0, TELE.c[1], TELE.c[2], FT); }],
    [T.sale, (u, k) => { const d = lejos(), s = .10 * k * k * k + .90 * easeInOut(k), q = clamp(s), a = via(.0001 + q), t = mir(q), w = smooth(0, .22, q); const z0 = TELE.c[2] - d - q * 6; pon(lerp(0, a[0], w), lerp(TELE.c[1], a[1], w), lerp(z0, a[2], w), lerp(0, t[0], w), lerp(TELE.c[1], t[1], w), lerp(TELE.c[2], t[2], w), lerp(FT, 46, q)); }],
    [T.alex, (u, k) => { const z = alta(); pon(lerp(-.72, -.42, k), lerp(.72, .82, k), -1.35 + lerp(2.75, 2.05, easeInOut(k)) * z, .06, .56, -1.35, 36, lerp(-.015, .01, k)); nitido(.010); }],
    [T.codigo, (u, k) => { pon(lerp(.07, .02, k), lerp(.535, .50, k), lerp(-1.045, -1.03, k), lerp(.02, .0, k), lerp(.135, .150, k), -.845, abre(lerp(48, 41, easeInOut(k)), vert()), lerp(.05, .0, k)); cam.near = .02; cam.focus = .42; cam.aperture = .003; }],
    [T.gol, (u, k) => { const z = lerp(4.6, 3.3, easeOut(k)) * alta(); pon(.35 * (1 - k), 1.35, TELE.c[2] - z, 0, 1.95, TELE.c[2], 36, .02 * Math.sin(u * 23)); }],
    [T.salto, (u, k) => { const z = alta(); pon(lerp(.9, .55, k), .28, -1.1 + 2.5 * z, 0, lerp(.55, .98, smooth(0, .3, k)), -1.1, 42, .06); }],
    [T.cafe, (u, k) => { const z = alta(), q = easeInOut(seg(u, T.cafe, 1.25)); pon(lerp(2.35, 1.5, q) * z, lerp(1.25, 1.05, q), -1.2 + lerp(3.5, 2.7, q) * z, lerp(-1.35, -.95, q), lerp(1.45, 1.2, q), lerp(-1.75, -1.35, q), 40, -.02); }],
    [T.fiesta - .98, (u, k) => { const z = alta(), s = k * k; pon(.42 * (1 - s) + .1, .66 + .05 * s, -.92 + lerp(1.55, .92, s) * z, 0, .72, -.92, 34, .05 * Math.sin(u * 30) * s); cam.pos[0] += .02 * s * Math.sin(u * 77); cam.pos[1] += .02 * s * Math.sin(u * 91); nitido(.012); }],
    [bt(0), (u, k) => { const z = alta(); pon(lerp(.5, -.4, k), lerp(.42, .62, k), -.9 + lerp(3.1, 3.6, k) * z, 0, 1.02, -1.2, 52, lerp(-.05, .04, k)); }],
    [bt(3), (u, k) => { const a = lerp(.30, .82, k), z = alta(); pon(Math.sin(a) * 4.4 * z, lerp(3.55, 3.0, k), Math.cos(a) * 4.4 * z - .3, 0, .85, -.5, 54, .03); cam.near = 2.6; }],
    [bt(5), (u, k) => { const z = alta(); pon(lerp(.5, 1.05, k), lerp(.95, 1.15, k), -3.0 + 2.1 * z, 1.45, 1.36, -3.02, 30, -.05); nitido(.010, [1.45, 1.55, -2.95]); }],
    [bt(6), (u, k) => { const z = alta(); pon(lerp(-.5, -1.05, k), lerp(.95, 1.15, k), -3.0 + 2.1 * z, -1.45, 1.36, -3.02, 30, .05); nitido(.010, [-1.45, 1.55, -2.95]); }],
    [bt(7), (u, k) => { const a = k * 1.4 + .3, h = lerp(5.6, 4.3, k) * alta(); pon(.02, h, -.55, 0, 0, -.6, 50); cam.up[0] = Math.sin(a); cam.up[1] = 0; cam.up[2] = -Math.cos(a); }],
    [bt(9), (u, k) => { const z = alta(), a = Math.sin((u - bt(9)) / PULSO * Math.PI) * .35; pon(Math.sin(a) * 1.35 * z, .55, -.8 + Math.cos(a) * 1.35 * z, 0, .80, -.8, 46, a * .5); nitido(.008); }],
    [bt(11), (u, k) => { const z = alta(); pon(lerp(-.9, .85, k), .20, -.75 + 2.05 * z, 0, .62, -.7, 58, lerp(.08, -.08, k)); }],
    [bt(13), (u, k) => { const z = alta(); pon(lerp(-3.4, 2.6, k), lerp(2.3, 3.0, k), -6.6 * z, 0, 1.5, 1.6, 50, .02); }],
    [bt(14.5), (u, k) => { const z = alta(), a = lerp(-.9, .15, easeInOut(k)); pon(Math.sin(a) * 4.6 * z, lerp(.9, .7, k), -.9 + Math.cos(a) * 4.3 * z, 0, 1.0, -1.3, 50, lerp(.06, 0, k)); }],
    [T.freno, (u, k) => { const z = alta(); pon(0, .74, -.9 + lerp(2.95, 2.8, k) * z, 0, .92, -1.2, 50); }],
    [T.vuelve, (u, k) => { const d = lejos(), s = easeInOut(clamp(k * 1.03)), z = lerp(-2.6, TELE.c[2] - d, s); pon(lerp(.55, 0, smooth(0, .8, s)), lerp(1.05, TELE.c[1], smooth(0, .8, s)), z, 0, lerp(1.75, TELE.c[1], s), TELE.c[2], lerp(48, FT, s), .10 * Math.sin(s * Math.PI)); }],
  ];
  const plano = (u) => { let i = 0; while (i < PLANOS.length - 1 && u >= PLANOS[i + 1][0]) i++; return i; }; let ahora = -1;
  function camara(u) {
    const i = plano(u), a = PLANOS[i][0], z = PLANOS[i + 1]?.[0] ?? T.dur; PLANOS[i][1](u, clamp((u - a) / (z - a)), u - a); if (a >= T.alex && a !== T.codigo && a < T.vuelve) cam.fov = abre(cam.fov, Math.pow(vert() / alta(), .75));
    const f = u >= T.fiesta && u < T.freno, mano = i < 1 || u >= T.vuelve ? 0 : f ? .022 : .006, golpe = f ? Math.exp(-(((u - T.fiesta) / PULSO) % 1) * 6) * .025 : 0; cam.pos[0] += wobble(u * 1.1, 1) * mano; cam.pos[1] += wobble(u * 1.3, 2) * mano - golpe; cam.target[0] += wobble(u * .9, 3) * mano; cam.target[1] += wobble(u * 1.2, 4) * mano - golpe * .6; if (u > T.salto && u < T.salto + .5) cam.pos[1] += .02 * Math.sin(u * 60) * (1 - (u - T.salto) * 2);
    if (cam.pos[1] < .06 && Math.hypot(cam.pos[0], cam.pos[2]) < 2.6) cam.pos[1] = .06; return cam;
  }

  // ---- cada fotograma ----
  const hora = () => { try { return new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' }).format(new Date()); } catch { return ''; } };
  const dif = () => { try { const d = new Date(), h = Math.round((new Date(d.toLocaleString('en-US', { timeZone: 'Asia/Bangkok' })) - new Date(d.toLocaleString('en-US', { timeZone: 'Europe/Madrid' }))) / 36e5); return ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete'][h] || h; } catch { return 'seis'; } };
  function paso(u, dt, t) {
    const f = smooth(T.fiesta - .05, T.fiesta + .02, u) * (1 - smooth(T.freno, T.freno + .12, u) * .72), b = (u - T.fiesta) / PULSO; comun.uRit[0] = f; comun.uRit[1] = u >= T.fiesta && u < T.freno ? Math.exp(-(b % 1) * 4) : 0; comun.uRit[2] = u < T.freno ? u * .05 : T.freno * .05; comun.uRit[3] = u >= T.fiesta ? (Math.floor(Math.min(b, 15.9)) * .137) % 1 : 0; comun.uBola[3] = f * (u < T.freno ? .8 + .5 * comun.uRit[1] : .5);
    luces(u); gente(u); atrezo(u);
    TV.pinta(u < .62 ? 'limpia' : u < T.sale + .5 ? 'pausa' : u < T.gol ? 'vivo' : u < T.salto + .6 ? 'gol' : u < T.fiesta ? 'vivo' : u < T.freno ? 'fiesta' : u < T.vuelve + .8 ? 'pausa' : 'limpia', u - (u >= T.fiesta ? T.fiesta : 0)); const e = D.pant.u; e.uGl = Math.max(smooth(.30, .55, u) * (1 - smooth(T.sale + .1, T.sale + .8, u)), (u > T.vuelve + .55 ? 1 - smooth(T.vuelve + .7, T.vuelve + .95, u) : 0) * .8, u > T.gol && u < T.gol + .2 ? .7 : 0); e.uK = u < T.sale + .4 || u > T.vuelve + .6 ? 1 : .8; if (u >= T.codigo - .4 && u < T.gol + .1) PC.pinta(u - T.codigo - .1); else if (u < T.codigo - .4) PC.pinta(-.5); else PC.pinta(9);
    // revelado: en los dos empalmes con el partido, sin viñeta ni grano ni halo; la foto ya los trae
    const E1 = Math.max(1 - smooth(T.sale, T.sale + .5, u), smooth(T.vuelve + .7, T.dur - .25, u)), p = E.post; p.exposure = lerp(MIRA.exposure, 1, E1); p.vignette *= 1 - E1; p.grain *= 1 - E1; p.bloom *= 1 - E1; p.streak *= 1 - E1; p.ca *= 1 - E1; p.sharpen *= 1 - E1; e.uRev[0] = p.exposure; e.uRev[1] = p.contrast; e.uRev[2] = p.sat; p.flash = p.flash || [1, 1, 1, 0]; const fl = u >= T.fiesta ? Math.exp(-(u - T.fiesta) * 7) * .9 : 0; DEST[3] = fl; p.flash = DEST; p.tint = MIRA.tint;
    R.pon(...(u > 1.7 && u < T.alex - .15 ? ['tai', 'centro', 'Mientras tanto, en Tailandia…', `Allí son las ${hora()}. ${dif()[0].toUpperCase() + dif().slice(1)} horas más y ninguna prisa por volver.`] : u > T.alex + .25 && u < T.codigo - .1 ? ['yo', 'lado', nombre, 'Trabaja en remoto. Muy en remoto.'] : u > T.cafe + .15 && u < T.fiesta - .1 ? ['cafe', 'lado', 'Café en vena', 'Bueno, en pajita. Pero los cuarenta litros.'] : u > T.freno + .12 && u < T.vuelve + .55 ? ['para', 'centro', '¡Que sigue el partido!', 'Alex ya si eso vuelve en primavera.'] : ['']));
    S.paso(u); const i = plano(u); if (i !== ahora) { if (!(ahora === 0 && i === 1)) E.cut?.(); ahora = i; }
  }
  const DEST = [1, .93, .86, 0];

  function entra(t = 0) {
    antes = { lights: E.lights, points: E.points, halos: E.halos, fog: { ...E.fog }, ambient: E.ambient, envSpec: E.envSpec, envDiff: E.envDiff, env: E.env, foco: E.shadowFocus, post: { ...E.post }, near: E.cam.near, far: E.cam.far };
    // la foto del partido parado y unos segundos en bucle para la tele: hay que volver a dibujar el partido, así que se enseña un momento
    const otros = E.scene.children.filter((o) => o !== root), vis = otros.map((o) => o.visible), peli = new Set([...Object.values(X), ...Object.values(X.fx || {})].filter(Boolean).map((r) => r.root || r)); if (tele) { try { M?.descongela?.(); root.visible = false; for (const o of otros) o.visible = !X.est || peli.has(o); const n = 16, h = tele({ n, w: 320, h: 180, cols: 4, paso: .1 }); TV.hoja(h, { n, cols: 4, w: 320, h: 180 }); M?.frame?.(t, 0); TV.congela(canvas); } catch (e) { console.error('[alex] tele', e); } otros.forEach((o, i) => { o.visible = vis[i]; }); root.visible = true; }
    ahora = -1; E.cam.far = 9000; if (!envs) { try { comun.uRit[0] = 0; luces(0); gente(0); atrezo(0); E.env = null; E.captureEnv([0, .55, .2], 'alex-alba'); comun.uRit[0] = 1; comun.uRit[1] = .4; E.captureEnv([0, .55, .2], 'alex-noche'); envs = true; } catch (e) { console.error('[alex] entorno', e); } }
    S.entra(); E.cut?.();
  }
  function sal() { R.pon(''); S.sal(); if (!antes) return; E.lights = antes.lights; E.points = antes.points; E.halos = antes.halos; Object.assign(E.fog, antes.fog); E.ambient = antes.ambient; E.envSpec = antes.envSpec; E.envDiff = antes.envDiff; E.env = antes.env; E.shadowFocus = antes.foco; Object.assign(E.post, antes.post); E.cam.near = antes.near; E.cam.far = antes.far; antes = null; E.cut?.(); }
  paso(0, 0, 0);
  return { root, dur: T.dur, sinFondo: true, aparte: true, corte: ['corte', 'corte'], oye: S.oye, ve: S.ve, entra, paso, camara, sal, foto(im) { imprime(G.lienzos.alex, im, '😎'); }, dispose() { R.dispose(); S.dispose(); } };
}
const tinta = (h) => [0, .667, .333].map((k) => clamp(Math.abs((((h + k) % 1 + 1) % 1) * 6 - 3) - 1));
const carga = (u) => new Promise((r) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = u; });
export default crear;
