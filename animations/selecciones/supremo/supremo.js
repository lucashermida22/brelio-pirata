// «supremo»: el easter egg de los easter eggs. Álvaro toca el botón, se cruzan todas las bromas de la app en una sola jugada y acaba en gol en propia Luna.
// Cada plano reaprovecha las piezas que ya existen (memes, dep, sarrios, Jaime I, espontáneos); aquí solo se dirige. Los tiempos están en tiempos.js.
// De las otras animaciones de la app, unas se escapan de la pantalla en 3D (otras.js) y el resto entra a pantalla completa (supremo-cortes.mp4) o tras el cristal roto (supremo-pantalla.mp4).
import './supremo.css';
import { m4, lerp, lerp3, clamp, smooth, seg, norm, mulM } from '../engine/math.js';
import { buildBall } from '../world/ball.js';
import { createKit } from '../memes/kit.js';
import { coloca, desplaza, RELLANO, REPISA } from '../memes/cosas.js';
import { plantado, muletaEnMano } from '../memes/mati.js';
import { montado } from '../memes/alvaro.js';
import { boton } from '../memes/nuclear.js';
import * as Z from '../memes/apocalipsis.js';
import { createDep } from '../dep/dep.js';
import { buildSarrios } from '../sarrios/sarrio.js';
import { buildCaballo } from '../ana/caballo.js';
import { buildJinete } from '../ana/jinete.js';
import { T, RELOJ, CORTES } from './tiempos.js';
import { createOtras } from './otras.js';
import { createPantalla, celda } from './pantalla.js';
import { crearPista } from '../audio/pista.js';

const MM = 0, AA = 1, PI = Math.PI, DER = PI / 2, VACIO = [], G = 9.8, ZB = 11.6, ZS = -1.5;
const az = (i, k) => { const s = Math.sin(i * 12.9 + k * 78.2) * 43758.5; return s - Math.floor(s); };
const COLORES = [[1, .05, .5], [.1, .3, 1], [.1, 1, .35], [1, .45, .02], [.6, .1, 1]];
const MUDO = new Proxy({}, { get: () => () => ({ stop() {}, gain() {} }) });

// monta las piezas de tres en tres y deja pasar un fotograma entre medias: son muchas, y de golpe el partido se quedaría parado
async function porTurnos(E, ff) { const r = []; let i = 0; const foto = () => new Promise((f) => { const id = setTimeout(f, 50); requestAnimationFrame(() => { clearTimeout(id); f(); }); }); await Promise.all([0, 1, 2].map(async () => { while (i < ff.length) { const k = i++; await E.turno(); r[k] = await ff[k](); await foto(); } })); return r; }

export async function crear(o) {
  const { E, M, S, X, ctx } = o, son = crearPista({ ctx, pista: 'supremo' }), K = createKit({ ...o, au: MUDO }), root = K.root; K.win = false; K.base = [];
  await Promise.race([document.fonts?.load('400 104px Anton'), new Promise((r) => setTimeout(r, 1200))]).catch(() => {});
  const low = E.quality === 'low', SC = X.est?.screens?.[0], NS = low ? 26 : 44;
  const [A, Gi, Bo, Mo, Mi, Si, Es, Pa, Mu, Ti, Mn, Pl, Lx, Ba, Bg, Tz, Pm, On, Ex, Pp, Cr, Dp, SR, C, J, Pn, Ot] = await porTurnos(E, [
    () => K.amigos(), () => K.pieza('gigante', async () => { const { createAmigos } = await import('../memes/cuerpos.js'); return createAmigos(E, X.jug, o.url); }), () => K.pieza('boton', () => boton(E)), () => K.moto(), () => K.pieza('misil', () => Z.createMisil(E)), () => K.pieza('silo', () => Z.createSilo(E)), () => K.pieza('estela', () => Z.createEstela(E, { n: 90 })),
    () => K.polvo('despegue', { n: 60, r: 17, alto: 5, seed: 33, tint: [.80, .78, .76], amb: [.05, .05, .06] }), () => K.muleta(), () => K.tiburon(), () => K.montana(), () => K.pieza('planeta', () => Z.createPlaneta(E)), () => K.explosion('luna', { r: 95, n: 60, seed: 12 }), () => K.pieza('balon', () => buildBall(E)), () => K.pieza('balon gigante', () => buildBall(E, { r: 62 })),
    () => K.trozos('tierra', { n: 200, origen: [0, .2, -6], radio: 7.5, vel: [6, 17], abre: 6, tam: [.07, .5], dura: .7 }), () => K.polvo('monte', { r: 8.5, alto: 3 }), () => K.onda('golpe'), () => K.explosion('golpe', { r: 2.2, n: 50, seed: 4 }), () => K.polvo('pato', { n: 36, r: 5, alto: 1.2, seed: 9 }),
    () => K.trozos('cristal', { n: 150, origen: [0, 0, 0], radio: 3, vel: [1, 7], abre: 7, tam: [.05, .34], color: [.30, .42, .5], cesped: 0, dura: .3, suelo: 0, seed: 17 }), () => K.pieza('dep', () => createDep(E, { teams: S.teams, stands: false })), () => K.pieza('sarrios', () => buildSarrios(E, { cerca: low ? 2 : 4, total: NS })), () => K.pieza('caballo', () => buildCaballo(E)),
    () => K.pieza('jinete', () => buildJinete(E, { q: .4 })), () => K.pieza('pantalla', () => createPantalla(E, { video: o.url('selecciones/supremo-pantalla.mp4') })), () => K.pieza('otras', () => createOtras(E, o.url)), () => Promise.race([son.listo, new Promise((r) => setTimeout(r, 4000))]),
  ]);
  for (const n of Dp.root.children.slice(5)) n.remove();      // aquí no hacen falta sus haces de luz ni sus pétalos
  const caja = Dp.root.children[3];
  const D = SR.dur, sx = SR.X, LUNA = [980, 620, -420];

  // ---- vídeos por encima del 3D: la pantalla partida y la repetición ----
  const capa = (cls, src) => { const e = document.createElement('div'); e.className = 'sup ' + cls; const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; e.append(v); const V = { e, v, on: false, blob: '' }; V.listo = fetch(src).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((b) => { v.src = V.blob = URL.createObjectURL(b); }).catch(() => { v.src = src; }); return V; };      // bajado entero: salta a cada corte aunque el servidor no sirva trozos
  const Vp = capa('cortes', o.url('selecciones/supremo-cortes.mp4')), Vk = capa('var', o.url('approved/aprobado-1.mp4')); await Promise.race([Promise.all([Vp.listo, Vk.listo]), new Promise((r) => setTimeout(r, 6000))]);
  const muestra = (V, si, t = 0) => { if (V.on !== si) { V.on = si; V.e.classList.toggle('on', si); if (si) { if (Math.abs(V.v.currentTime - t) > .08) V.v.currentTime = Math.max(0, t); V.v.play().catch(() => {}); } else V.v.pause(); } else if (si && !V.v.seeking && V.v.readyState > 2 && Math.abs(V.v.currentTime - t) > .25 && t < (V.v.duration || 99) - .1) V.v.currentTime = t; };

  const corte = (u) => CORTES.find((c) => u >= c.t && u < c.t + c.d), prepara = (u) => { const c = CORTES.find((q) => q.t > u); if (c && !Vp.on && !Vp.v.seeking && Math.abs(Vp.v.currentTime - c.en) > .02) Vp.v.currentTime = c.en; };      // el siguiente corte espera ya colocado

  // ---- estado de cada función ----
  let plano = '', ant = -1, antes = null, tapados = [], cap = null, reloj = null, t0 = 0, zona = '', L = [], foco = [], cam = null, tumba = null, frente = null, guante = null;
  const di = (u, m, f) => { if (u >= m && ant < m) f(); }, fuera = () => { K.quita(cap); cap = null; }, rot = (...a) => { fuera(); cap = K.rotulo(...a); };
  const c_ = (pos, target, fov, x) => ({ pos, target, fov, roll: 0, focus: 0, aperture: 0, near: .1, far: 1500, ...x }), toma = (k, a, b, x) => ({ ...K.toma(clamp(k), a, b), ...x });
  // el espacio es otro mundo: se tapa el estadio entero
  const mundo = (z) => { if (z === zona) return; for (const n of tapados) n.visible = true; tapados = []; zona = z; if (z === 'espacio') { M.congela('aire'); tapados = E.scene.children.filter((n) => n !== root && n.visible); for (const n of tapados) n.visible = false; } else { M.congela('campo'); S.cut = 'fila'; } };

  // ---- repertorio ----
  const mati = (pos, yaw, f = (P) => P, mul = [.03, 1, .05], tt = 0) => { f(plantado(A, tt)); A.set(MM, { pos, yaw }); K.ve(A, true); K.ve(Mu, true); A.flush(); muletaEnMano(K, A, Mu, mul); };
  const sinA = () => { A.set(MM, { visible: false }); A.set(AA, { visible: false }); };
  const jugadores = (f) => { for (let i = 0; i < K.n; i++) K.jug(i, { clip2: null, blend: 0, scale: 1, visible: true, ...f(i, K.sitio(i)) }); K.flush(); };
  const bola = (p, w = 0, eje = [.3, .2, 1]) => { K.ve(Ba, true); Ba.spin(p, eje, w); };
  const tiro = (a, b, k, h) => { const p = lerp3(a, b, k); p[1] += 4 * h * k * (1 - k); return p; };
  const pinta = (i) => [az(i, 1) * 2 - 1, az(i, 2) * .7, az(i, 3), 0];
  const bota = (i, pos, yaw, t, h = .8, x) => { const q = ((t / D.bota) % 1 + 1) % 1, a = clamp((q - sx.apoyo) / (1 - sx.apoyo)); SR.pon(i, { pos: [pos[0], pos[1] + h * 4 * a * (1 - a), pos[2]], yaw, clip: 'bota', t: q * D.bota, data: pinta(i), ...x }); };
  const sarrio = (i, pos, yaw, clip, t, x) => SR.pon(i, { pos, yaw, clip, t: t % D[clip], data: pinta(i), ...x });
  const rey = (m, clip, t) => { K.ve(C, true); K.ve(J, true); C.root.matrix = m; C.set({ clip, t }); J.set({ clip, t: t + (clip === 'galope' ? C.fase * .5 : 0) }); C.monta(J); J.root.dirty = true; };
  const portadores = (pos, yaw, t, sube = 0) => { K.ve(Dp, true); Dp.update(clamp(t, 0, 16), 0, null); Dp.root.matrix = desplaza(coloca(m4(), pos, yaw), [-caja.matrix[12], 0, -caja.matrix[14]]); if (sube) { caja.matrix[13] += sube; caja.dirty = true; } };
  const punta = () => { const q = J.punta([0, 0, 0]), m = J.root.matrix; return [0, 1, 2].map((r) => m[r] * q[0] + m[4 + r] * q[1] + m[8 + r] * q[2] + m[12 + r]); };
  const reparto = (fn) => X.gags?.libre?.(fn);
  const altura = (v) => (v <= 0 ? 0 : 3.4 * v * v + .9 * v * v * v);

  const PLANOS = {
    // 1 · Álvaro y el botón. Y lo de siempre
    boton(u) {
      const ap = smooth(.9, 1.5, u), baja = smooth(1.75, 1.95, u), P = A.P[AA]; P.clip('idle', u); P.gira('Spine1', [1, 0, 0], .10 * ap).gira('Head', [1, 0, 0], .22 * ap * (1 - smooth(2.3, 2.5, u))); P.alcanza('R', [lerp(-.28, -.30, ap), lerp(.95, 1.16 - .11 * baja, ap), lerp(.15, .50, ap)], [-1, -.3, -.4]);
      A.set(MM, { visible: false }); A.set(AA, { pos: [.35, 0, ZB - .55], yaw: 0 }); K.ve(A, true); A.flush(); K.ve(Bo, true); Bo.root.pos = [0, 0, ZB]; Bo.root.dirty = true; Bo.set(baja); S.lights = u < 2.1 ? 1 : .22; jugadores((i, s) => ({ pos: s, yaw: 0, clip: 'idle', t: u + i }));
      if (u > 2.1) { const g = u * 5.2; foco.push(...[0, 1, 2].map((i) => ({ pos: [[-34, 24, 6], [34, 24, 6], [0, 30, -40]][i], target: [Math.sin(g + i * 2.1) * 12, 0, ZS + 7 + Math.cos(g + i * 2.1) * 10], color: [3.6, .10, .05], angle: 17, soft: .7, size: 1 }))); L.push({ pos: [-1.6, 2.4, ZB + 2.4], color: [9, 2.4, 1.6], radius: 8 }); E.post.tint = [1.12, .98, .95]; }
      di(u, .35, () => rot('quepodria arriba', 'Álvaro', '¿qué podría salir mal?')); di(u, 2.1, () => rot('grito rojo abajo tiembla', '¡ÁLVARO, NO!')); E.shadowFocus.c = [0, .8, ZB - 1]; E.shadowFocus.r = 5;
      cam = K.tiembla(u < 2.9 ? toma(u / 2.9, { pos: [-1.5, 1.35, ZB + 3.6], target: [.12, 1.12, ZB - .4], fov: 38 }, { pos: [-.9, 1.25, ZB + 2.3], target: [.1, 1.12, ZB - .4], fov: 35 }) : toma((u - 2.9) / 1.3, { pos: [5.2, 7, ZS + 10], target: [0, 0, ZS], fov: 46 }, { pos: [3.6, 5.6, ZS + 8], target: [0, 0, ZS], fov: 46 }), u, .5 * smooth(2.1, 2.3, u));
      if (u > 2.4) { const s = smooth(2.5, 3.6, u); K.ve(Si, true); Si.set([0, 0, ZS], s, .2); K.ve(Mi, u > 3); Mi.set(Z.apunta([0, lerp(-15.5, -6, smooth(3, 4.2, u)), ZS], [0, 1, 0]), { fuego: 0 }); L.push({ pos: [0, 1, ZS], color: [70 * s, 5 * s, 2 * s], radius: 24 }); }
    },
    // 2 · Y sale un misil con él encima
    despega(u, v) {
      const w = v - .25, y = w < 0 ? lerp(-6, .15, smooth(-.25, 0, w)) : .15 + altura(w), f = w < 0 ? .4 : 1, m = Z.apunta([Math.sin(u * 71) * .04, y, ZS + Math.cos(u * 63) * .04], [0, 1, 0]); S.lights = .22; sinA(); K.ve(Si, true); Si.set([0, 0, ZS], 1, f); K.ve(Mi, true); Mi.set(m, { fuego: f, largo: lerp(4, 26, smooth(-.1, .9, w)) }); montado(K, A, Mo, K.por(m, Z.MONTURA), 0, { brazo: smooth(.4, .7, w), t: u }); A.flush();
      K.ve(Pa, true); Pa.luz([0, Math.max(1, y), ZS], 6, [800, 330, 100].map((c) => c * clamp(w * 2 + .4))); Pa.set(w + .35, [0, 0, ZS]); K.ve(Es, w > .2); Es.luz([0, y - 3, ZS], 4, [2600, 1100, 330]); Es.set((q) => [0, .15 + altura(q) - 1.5, ZS], w, { dura: 3.4, r: 1.3, crece: 3.4, abre: 1.8 });
      L.push({ pos: [0, Math.max(1.2, y - 2), ZS + .1], color: [1500, 640, 200].map((c) => c * f), radius: 170 }); E.post.flash[3] = .5 * Math.exp(-Math.max(0, w) * 5); E.shadowFocus.c = [0, 2, 4]; E.shadowFocus.r = 14;
      jugadores((i, s) => { const q = Math.max(0, w + .1 - az(i, 1) * .4); return { pos: [s[0] * (1 + .1 * q), 0, s[2] + 6.2 * q], yaw: (az(i, 3) - .5) * .5, clip: q > 0 ? 'run' : 'idle', t: u * 1.35 + i * .37 }; });
      di(u, T.despega + .5, () => rot('grito rojo abajo tiembla', '¡SE VA AL ESPACIO!', 'y se lleva el partido')); cam = K.tiembla(toma(w / 2.4, { pos: [-2.4, .7, 19], target: [0, 5.5, ZS], fov: 62 }, { pos: [-2, .9, 22], target: [0, 5.5 + Math.min(20, y * .62), ZS], fov: 70 }), u, 2.6 * Math.exp(-Math.max(0, w) * .5));
    },
    // 3 · El balonazo rompe el videomarcador y se escapa todo lo demás
    pantalla(u, v) {
      const W0 = SC?.world, P = W0 && W0[13] ? [W0[12], W0[13], W0[14]] : [-40, 32, -24], a = (SC?.rot?.[1] ?? -2.2) + PI, n = [Math.sin(a), 0, Math.cos(a)], d = [n[2], 0, -n[0]], en = (x, y, z) => [P[0] + d[0] * x + n[0] * z, P[1] + y, P[2] + d[2] * x + n[2] * z], G0 = 1.25, W = 21, H = 11.8, w = v - G0, golpe = [.56, .44], gp = en((golpe[0] - .5) * W, (.5 - golpe[1]) * H, .5);
      K.ve(Pn, w > -.02); Pn.pon(en(0, 0, .45), a); Pn.set(w, golpe); E.post.flash[3] = .55 * Math.exp(-Math.abs(w) * 12); S.lights = .5;
      const k = clamp(v / G0), ini = en(6, -34, 40); bola(w < 0 ? tiro(ini, gp, k, 5) : [gp[0] + n[0] * 9 * w, gp[1] + 2 * w - 4.9 * w * w, gp[2] + n[2] * 9 * w], v * 14); Cr.root.pos = gp; Cr.root.dirty = true; Cr.set(w);
      L.push({ pos: en(0, 0, 9), color: [60, 56, 52].map((c) => c * smooth(0, .3, w)), radius: 60 });
      const q = Ba.root.pos || gp, vu = (f, z) => { const c = celda(f), p = en((c[0] - .5) * W, (.5 - c[1]) * H, 0); return { target: p, pos: en((c[0] - .5) * W * .75, (.5 - c[1]) * H * .8 - .5, z) }; };
      if (w < 0) cam = c_(lerp3(en(7, -33, 45), en(3, -10, 24), k * k), lerp3(tiro(ini, gp, clamp(k + .12), 5), gp, k), lerp(58, 46, k), { near: .3 });
      else if (w < 1.3) cam = K.tiembla(toma(w / 1.3, { ...{ target: en(0, 0, 0), pos: en(2, -3, 19) }, fov: 44 }, { target: en(0, 0, 0), pos: en(0, -1, 16.5), fov: 44 }), u, 2.2 * Math.exp(-w * 3));
      else if (w < 3.9) { const s = (w - 1.3) / 2.6; const A1 = vu(5, 9.4), B1 = vu(8, 9.0); cam = toma(s, { ...A1, fov: 44 }, { ...B1, fov: 44 }, { roll: lerp(-.05, .05, s) }); }
      else cam = toma((w - 3.9) / .85, { target: en(0, 0, 0), pos: en(0, 0, 15.5), fov: 46 }, { target: en(-.5, .5, 0), pos: en(-.5, .5, 3), fov: 60 });
      void q; di(u, T.pantalla + G0 + .1, () => rot('grito abajo chico2', '¡LA PANTALLA!', 'ahí dentro vivían las otras animaciones')); di(u, T.pantalla + 5.8, fuera); E.shadowFocus.c = [P[0], P[1], P[2]]; E.shadowFocus.r = 14;
    },
    // 4 · Se escapan: los de la feria, los de Fast & Furious, los del ring y los titanes
    suelta(u, v) {
      const cae = (t, h = 9) => (t < 0 ? h + 12 * -t : Math.abs(Math.sin(Math.min(t, .9) * 3.49)) * 1.5 * Math.exp(-t * 3.2)); fondoFila(u); alto(u, v > 4.7 ? 'ruge' : 'asoma', Math.max(0, v - 4.8)); E.shadowFocus.c = [0, .8, 7]; E.shadowFocus.r = 9;
      if (v < 2.3) { for (let i = 0; i < 6; i++) { const t0 = .25 + i * .2, w = v - t0, g = Math.max(0, w - .35), x = -6.5 + i * 2.6; Ot.choque(i, [x - (w < 0 ? 14 * w : 0) * -1 + Math.sin(g * 3 + i) * .8, w < 0 ? -w * 19 : cae(w), 6.4 + (i % 2) * 2.1 + g * 1.6], .5 * Math.sin(i * 2.1) + g * (i % 2 ? 2.6 : -2.2), 1, w < 0 ? .5 : .12 * Math.sin(w * 16) * Math.exp(-w * 4)); if (w > 0) L.push({ pos: [x, .7, 7.4], color: [14, 12, 18].map((c) => c * Math.exp(-w * 6)), radius: 7 }); }
        cam = K.tiembla(toma(v / 2.3, { pos: [-3.5, .7, 16.5], target: [0, 2.4, 6], fov: 56 }, { pos: [2.6, .8, 15.6], target: [0, 1.4, 6], fov: 54 }), u, .8); }
      else if (v < 3.8) { const w = v - 2.3; for (let i = 0; i < 3; i++) { const q = (w - .12 - i * .16) / .95, x = lerp(-15, 13, q); Ot.veloz(i, [x, Math.max(0, 2.5 * 4 * clamp(q) * (1 - clamp(q)) - .3), 6.4 + i * 1.7 - 2], DER - .25 * smooth(.75, 1.1, q), .28 * (1 - 2 * clamp(q)), .07 * Math.sin(q * 6)); } cam = K.tiembla(c_([1.5, .55, 13.4], [lerp(-6, 6, smooth(0, 1.4, w)), 1.9, 5.6], 58), u, .9); }
      else if (v < 4.8) { const w = v - 3.8; for (const i of [0, 1]) { const q = w - .12 - i * .18; Ot.boxea(i, [i ? 1.25 : -1.25, q < 0 ? -q * 24 : 0, 8.4], i ? -.75 : .75, 'guardia', u + i * .5); } Pp.set(w - .12, [0, 0, 8.4]); cam = K.tiembla(toma(w, { pos: [-1.1, .7, 13.2], target: [0, 1.2, 8.4], fov: 40 }, { pos: [-.5, .8, 12.5], target: [0, 1.15, 8.4], fov: 38 }), u, 1.4 * Math.exp(-Math.max(0, w - .12) * 4)); }
      else cam = K.tiembla(toma((v - 4.8) / 1.8, { pos: [2, 1.2, 26], target: [0, 24, -60], fov: 60 }, { pos: [0, 2.2, 28], target: [0, 32, -60], fov: 60 }), u, 1.5 * smooth(4.9, 5.3, v));
      di(u, T.suelta + .3, () => rot('stand', 'LOS COCHES DE CHOQUE')); di(u, T.suelta + 2.4, () => rot('stand', 'FAST & FURIOUS')); di(u, T.suelta + 3.95, () => rot('stand', 'LOS DEL RING')); di(u, T.suelta + 5.1, () => rot('grito rojo abajo tiembla', '¡Y LOS TITANES!')); di(u, T.reunios - .1, fuera);
    },
    // 5 · Pachangueros, reuníos
    reunios(u, v) {
      const f = 2.6, k = clamp(v / 6), z0 = 9; S.lights = .55; K.ve(A, true); const P = A.P[MM]; plantado(A, u, 1); P.alcanza('R', [-.34, lerp(.95, 1.98, smooth(3.6, 4.2, v)), .12], [-1, -.1, -.3]).puño('R'); A.set(MM, { pos: [-.1, 0, z0 + 3.2], yaw: 0 }); montado(K, A, Mo, coloca(m4(), [2.7, 0, z0 + 1.6], -.28), 0, { brazo: .5 + .5 * Math.sin(u * 3), t: u }); A.flush(); K.ve(Mu, true); muletaEnMano(K, A, Mu);
      portadores([-4.6, 0, z0 - 1.8], .22, 4.2 + v); rey(coloca(m4(), [4.9, 0, z0 - 1.6], -.35), v > 3.2 ? 'encabritado' : 'quieto', v > 3.2 ? Math.min(3.15, v - 3.2) : u); K.ve(SR, true); SR.vacia(); for (let i = 0; i < Math.min(NS, 24); i++) { const s = i % 2 ? 1 : -1, r = 1 + Math.floor(i / 6); (i % 3 ? (a, b, c) => sarrio(i, a, b, i % 2 ? 'mira' : 'cima', u + c) : (a, b, c) => bota(i, a, b, u + c, .7))([s * (6.6 + r * 1.0 + az(i, 4) * 2.2) * (1 - .12 * k), 0, z0 - 3.6 + (i % 6) * 1.15], -s * .3, i * .37); }
      K.ve(Mn, true); tierra(lerp(-1, 0, smooth(1.6, 2.6, v)), -12); K.ve(Mn.cumbre, false); K.ve(Ti, v > 2.2);  Ti.set({ boca: .15 + .55 * smooth(2.8, 3.2, v) * (1 - smooth(4.6, 5, v)), giro: .2 * Math.sin(u * 1.5), onda: .05, brasa: .8 }); Pm.set(v - 1.6, [0, 0, -9]);
      jugadores((i, s) => ({ pos: [s[0] * 1.25, 0, z0 - 2.6 - (i % 2) * .9], yaw: 0, clip: v > 3.4 ? ['cheer1', 'cheer4', 'cheer3'][i % 3] : 'idle', t: u + i })); reparto((g) => troupe(g, u, z0, v > 3.4));
      foco.push({ pos: [-10, 14, 24], target: [0, 1.5, z0], color: [.9, .82, .68].map((c) => c * .04), angle: 34, soft: .6, size: 2, shadow: false }, { pos: [0, 16, -20], target: [0, 2, z0], color: [.5, .75, 1.3].map((c) => c * .05), angle: 40, soft: .6, size: 2 }); E.post.contrast = .24; E.shadowFocus.c = [0, 1, z0]; E.shadowFocus.r = 10;
      if (v > 5.4) { const b = v - 5.4; bola([lerp(-10, -6, b / f), 16 - 5 * b, lerp(-4, 9, b / f)], u * 9); }
      di(u, T.reunios + 3.4, () => rot('grito tiembla', '¡PACHANGUEROS…')); di(u, T.reunios + 4.8, () => rot('grito rojo', '…REUNÍOS!')); for (const e of [0, 1]) { const x = e ? 7.6 : -7.6; Ot.boxea(e, [e ? 2.1 : -2.3, 0, z0 + 1.2], e ? -.2 : .2, v > 3.4 ? 'gana' : 'guardia', u + e * .4); Ot.veloz(e, [x * 1.25, 0, z0 - 2.6], e ? -.5 : .5); } for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; Ot.choque(i, [s * (6.6 + (i >> 1) * 2.6), 0, z0 + 2.2 - (i >> 1) * .5 + .25 * Math.sin(u * 5 + i * 2)], -s * .5 + .2 * Math.sin(u * 4 + i)); } di(u, T.reunios + 7.2, fuera); alto(u, 'asoma');
      cam = v < 3.3 ? toma(v / 3.3, { pos: [-7.4, .55, z0 + 6.4], target: [-4.2, 1.5, z0 - 1], fov: 42 }, { pos: [5.6, .7, z0 + 6.8], target: [3.6, 1.6, z0 - 1], fov: 42 }) : v < 6.2 ? K.tiembla(toma((v - 3.3) / 2.9, { pos: [0, .55, z0 + 8.2], target: [0, 2.3, z0 - 4], fov: 52 }, { pos: [0, 1.1, z0 + 11.5], target: [0, 2.9, z0 - 4], fov: 54 }), u, .35) : toma((v - 6.2) / 1.8, { pos: [0, 1.3, z0 + 11.7], target: [0, 3.2, z0 - 4], fov: 54 }, { pos: [3, 7.5, z0 + 13.5], target: [-3, 3.5, z0 - 4], fov: 56 });
    },
    // 6 · La jugada: el balón cae en plena pista de coches de choque…
    choque(u, v) {
      const PT = [[-9, 8, 3], [-4.6, 1.2, 6.2], [-.6, 1.3, 8.6], [1.6, 1.2, 4.6], [5.2, 1.25, 8.2], [7, 7.5, 4]], TT = [0, .75, 1.35, 1.95, 2.55, 3.4], k = Math.min(4, TT.findLastIndex((t) => v >= t)), q = clamp((v - TT[k]) / (TT[k + 1] - TT[k])); fondoFila(u); alto(u, 'asoma'); bola(tiro(PT[k], PT[k + 1], q, k && k < 4 ? .7 : 0), u * 16);
      for (let i = 0; i < 6; i++) { const m = i < 4 ? TT[i + 1] : 9, w = v - m, h = i < 4 ? PT[i + 1] : [i > 4 ? 8 : -7.6, 0, 9.4 - i * .8], s = i % 2 ? 1 : -1, ac = clamp(1 + w * 1.4), y = i < 4 ? (s > 0 ? PI : 0) + s * .5 : v * 2.2 + i, dz = i < 4 ? (s > 0 ? 1 : -1) * (1.15 + (w < 0 ? -w * 5.2 : 1.1 * (1 - Math.exp(-w * 5)))) : Math.sin(v * 2.4 + i) * .8; void ac; Ot.choque(i, [h[0] + (i < 4 ? .4 * s * Math.max(0, w) : Math.cos(v * 2.4) * .8), w > 0 ? .28 * Math.exp(-w * 6) * Math.abs(Math.sin(w * 18)) : 0, h[2] + dz], w > 0 ? y + s * 1.5 * (1 - Math.exp(-w * 4)) : y, 1, w > 0 ? .22 * Math.exp(-w * 5) * Math.cos(w * 18) : 0); if (Math.abs(w) < .5) golpes(w, h); }
      E.shadowFocus.c = [0, 1, 7]; E.shadowFocus.r = 9; di(u, T.choque + .1, () => rot('stand', 'LOS COCHES DE CHOQUE la mueven')); cam = K.tiembla(toma(v / 3.4, { pos: [-5.4, 3.9, 16], target: [-2, .9, 6.6], fov: 50 }, { pos: [4.6, 2.9, 15.4], target: [2.6, 1.3, 6.4], fov: 50 }), u, .4 + Math.max(...TT.slice(1, 5).map((t) => 1.3 * Math.exp(-Math.abs(v - t) * 9))));
    },
    // …un boxeador la caza de un gancho…
    ring(u, v) {
      const TG = 1.1, w = v - TG; fondoFila(u); alto(u, 'asoma'); Ot.boxea(1, [3.1, 0, 5.6], -1.1, 'guardia', u); Ot.boxea(0, [0, 0, 7], .5, w > -.42 ? 'gancho' : 'guardia', w > -.42 ? w + .42 : u); if (!guante) { Ot.boxea(0, [0, 0, 7], .5, 'gancho', .42); const p = Ot.puño(0); guante = [p[0] + .1, p[1] + .05, p[2] + .24]; Ot.boxea(0, [0, 0, 7], .5, w > -.42 ? 'gancho' : 'guardia', w > -.42 ? w + .42 : u); }
      const g = guante; bola(w < 0 ? [g[0] - 5 * w, g[1] - 2.2 * w - 4.9 * w * w * .4, g[2] - 1.5 * w] : [g[0] + 13 * w, g[1] + 6 * w - 4.9 * w * w * .6, g[2] + 2 * w], u * 14); golpes(w, g); E.shadowFocus.c = [1, 1, 6.6]; E.shadowFocus.r = 5; di(u, T.ring + .1, () => rot('stand', 'LOS DEL RING la rematan de gancho')); cam = K.tiembla(toma(v / 2.4, { pos: [2.2, 1.1, 11.4], target: [.5, 1.35, 6.8], fov: 40 }, { pos: [2.9, 1.0, 11.1], target: [1.5, 1.7, 6.8], fov: 44 }), u, 1.8 * Math.exp(-Math.abs(w) * 5));
    },
    // …y un coche de Fast & Furious se la lleva en el capó por encima de todos
    veloz(u, v) {
      const TG = .75, V = 10, x = (t) => -9 + t * V, y = (t) => { const k = clamp((t - .35) / 1.7); return 3.1 * 4 * k * (1 - k); }, cab = .34 * (1 - 2 * clamp((v - .35) / 1.7)) * smooth(.2, .4, v) * (1 - smooth(2, 2.2, v)), z = 6.2, w = v - TG, gp = [x(TG) + 1.7, y(TG) + 1.25, z]; alto(u, 'asoma'); Ot.veloz(0, [x(v), y(v), z], DER, cab); for (const i of [1, 2]) Ot.veloz(i, [x(v) - 4.6 - i * 2.4, 0, z - 1.6 * i], DER);
      jugadores((i) => ({ pos: [(i - (K.n - 1) / 2) * .82, 0, z + .1 + (i % 2) * .5], yaw: PI * .1 * (az(i, 2) - .5), clip: ['cheer1', 'cheer3', 'cheer4'][i % 3], t: u + i })); bola(w < 0 ? [gp[0] - 6 * w * -1 * -1, gp[1] - 4 * w, gp[2] + .6 * w] : [x(v) + 1.6 + 1.4 * w, y(v) + 1.3 + .55 * w, z], u * 9); golpes(w, gp); E.shadowFocus.c = [x(v), 1.5, z]; E.shadowFocus.r = 8;
      di(u, T.veloz + .1, () => rot('stand', 'TORETTO la lleva en el capó')); cam = K.tiembla(c_([lerp(-2, 4.5, v / 2.6), .8, z + 8.6], [x(v) * .72 + .8, 2.3, z], 56), u, .7);
    },
    // …cabezazo de sarrio…
    sarrio(u, v) {
      const s = [-14, 0, 5], ya = DER, TG = 1.25, i = 0, t1 = TG - D.cabezazo * .5; fondoFila(u); K.ve(SR, true); SR.vacia(); if (v < t1) sarrio(i, s, ya, 'cima', u); else if (v < t1 + D.cabezazo) sarrio(i, s, ya, 'cabezazo', v - t1); else bota(i, s, ya, v - t1 - D.cabezazo, .9);
      if (!frente) { const q = { ...SR.L[i] }; sarrio(i, s, ya, 'cabezazo', D.cabezazo * .5); const m = SR.hueso(i, 'cabeza', m4()); Object.assign(SR.L[i], q); frente = [m[12] + .20, m[13] + .08, m[14]]; }
      for (let j = 1; j < Math.min(NS, 20); j++) bota(j, [-17 + az(j, 5) * 12, 0, .5 - az(j, 6) * 8], DER * .6 + az(j, 7), u + j * .31, .7 + az(j, 8) * .4);
      const w = v - TG; bola(w < 0 ? [frente[0] + 5 * w * .6, frente[1] - 3.2 * w - 4.9 * w * w, frente[2] + .8 * w] : [frente[0] + 11 * w, frente[1] + 4.6 * w - 4.9 * w * w * .6, frente[2]], u * 12); golpes(w, frente); di(u, T.sarrio + .1, () => rot('stand', 'SARRIO la peina de cabeza')); E.shadowFocus.c = [-13, 1, 4]; E.shadowFocus.r = 6;
      cam = K.tiembla(toma(v / 2.6, { pos: [-10.6, .75, 9.4], target: [-13.2, 1.3, 4.6], fov: 42 }, { pos: [-10.0, .85, 9.8], target: [-10.8, 1.6, 4.6], fov: 46 }), u, 1.2 * Math.exp(-Math.abs(w) * 5));
    },
    // …Jaime I la cruza al galope, espada en alto…
    lanza(u, v) {
      const TG = 1.45, V = 9, x = (t) => 1 + (t - TG) * V, z = 4.4; fondoFila(u); K.ve(SR, true); SR.vacia(); for (let j = 0; j < Math.min(NS, 12); j++) { const q = u * 6.2 / sx.v2; sarrio(j, [x(v) - 5 - j * 1.1 + 2 * az(j, 1), 0, z - 3 - 4 * az(j, 2)], DER, 'galopa', (q + j * .21) % D.galopa); }
      rey(coloca(m4(), [x(TG), 0, z], DER), 'galope', TG); const gp = tumba ||= punta(); rey(coloca(m4(), [x(v), 0, z], DER), 'galope', v); const w = v - TG; bola(w < 0 ? [gp[0] + 7 * w, gp[1] - 3.4 * w - 4.9 * w * w, gp[2]] : [gp[0] + 17 * w, gp[1] + 4.5 * w - 5 * w * w, gp[2] - 1.5 * w], u * 14); golpes(w, gp); E.shadowFocus.c = [x(v), 1.4, z]; E.shadowFocus.r = 6;
      di(u, T.lanza + .1, () => rot('stand', 'JAIME I la cruza al galope')); cam = K.tiembla(c_([x(v) + lerp(4.6, 2.4, v / 2.7), .85, z + 6.2], [x(v) + .4 + 2.4 * smooth(TG, 2.7, v), 1.9, z], 46), u, .35 + 1.1 * Math.exp(-Math.abs(w) * 5));
    },
    // …y los del ataúd la bajan con la caja, a compás
    caja(u, v) {
      const TG = 1.2, p = [15, 0, 3.4], w = v - TG, y = w > -.12 ? .34 * Math.exp(-Math.max(0, w) * 5) * Math.cos(Math.max(0, w) * 16) * smooth(-.12, 0, w) : 0; fondoFila(u); portadores(p, 1.12, 4.6 + v, y); const gp = [p[0] + .1, 2.32, p[2] + .5]; bola(w < 0 ? [gp[0] + 9 * w, gp[1] - 3 * w - 4.9 * w * w, gp[2] + .5 * w] : [gp[0] - 5 * w, gp[1] + 11 * w - 4.9 * w * w * .7, gp[2] - 6 * w], u * 10); golpes(w, gp);
      di(u, T.caja + .1, () => rot('stand', 'LOS DEL ATAÚD la dejan botar')); E.shadowFocus.c = [p[0], 1, p[2]]; E.shadowFocus.r = 5; cam = K.tiembla(toma(v / 2.7, { pos: [p[0] - .6, 2.5, p[2] + 6.6], target: [p[0], 1.15, p[2]], fov: 44 }, { pos: [p[0] - .9, 1.9, p[2] + 6.8], target: [p[0] - .4, 1.7, p[2] - .3], fov: 50 }), u, 1.2 * Math.exp(-Math.abs(w) * 5));
    },
    // 7 · El tiburón de montaña le da el toque final
    monte(u, v) {
      const ZM = -4, my = lerp(-6.8, 0, 1 - Math.pow(1 - clamp((v + .1) / .8), 2.6)), ty = lerp(-6.5, RELLANO - .42, 1 - Math.pow(1 - clamp((v - .35) / .6), 3)), co = 1.75, es = 2.75; K.ve(Mn, true); Mn.root.matrix = coloca(m4(), [0, my, ZM], 0); K.ve(Mn.cumbre, false); Tz.set(v + .05); Pm.set(v, [0, 0, -6]); K.ve(Ti, true); const rug = smooth(.7, 1, v) * (1 - smooth(co, co + .1, v)) + smooth(es - .1, es, v); Ti.root.matrix = coloca(m4(), [.1, my + ty, ZM - 2.1], 0, -(.10 + .22 * smooth(.6, 1, v) - .15 * smooth(es - .2, es, v))); Ti.set({ boca: .10 + .75 * rug + .12 * Math.abs(Math.sin(v * 14)) * smooth(co + .1, co + .2, v) * (1 - smooth(es - .2, es - .1, v)), giro: .1 * Math.sin(u * 3), onda: .05, brasa: .3 + .9 * rug });
      const b = [.1, my + RELLANO + 2.0, ZM + .4]; K.ve(Ba, v < co || v > es); if (v < co) bola([lerp(9, b[0], v / co), lerp(13, b[1], v / co) + 3 * (v / co) * (1 - v / co), lerp(3, b[2], v / co)], u * 12); else if (v > es) { const w = v - es; bola([b[0] + 1.5 * w, b[1] - 1.5 * w, b[2] + 13 * w], w * 20); }
      jugadores((i, s) => ({ pos: [s[0] * 1.5, 0, 6.2], yaw: PI, clip: ['cheer1', 'clap', 'cheer3', 'cheer4'][i % 4], t: u + i })); mati([0, my + Mn.alto(REPISA[0], REPISA[2]) + .02, ZM + REPISA[2]], .06, undefined, undefined, u);
      L.push({ pos: [0, 7, 1], color: [40, 28, 16], radius: 14 }, { pos: [-3, 5, 0], color: [16, 9, 2], radius: 9 }); E.shadowFocus.c = [0, 3, ZM]; E.shadowFocus.r = 9; di(u, T.monte + .75, () => rot('grito rojo abajo tiembla', '¡ROAAAAR!')); di(u, T.monte + 2.0, () => rot('grito abajo chico2', '¡EL TOQUE FINAL!')); cam = K.tiembla(toma(v / 4, { pos: [-3.4, 1.5, 7.4], target: [.1, 4.4, ZM - 1], fov: 50 }, { pos: [-1.8, 1.9, 6.4], target: [.2, 4.9, ZM - 1], fov: 46 }), u, 2 * Math.exp(-v * 2) + .9 * rug);
    },
    // 8 · Queda un segundo. ¡Za Warudo!
    tiempo(u, v) {
      const T1 = .8, TG = T.golpe - T.tiempo, par = v > T1 && v < TG, q = Math.min(v, T1), k = smooth(T1, T1 + .25, v) * (1 - smooth(TG - .05, TG + .2, v)), z = 9.4, bp = v < 3.4 ? [1.6, 1.75, z] : lerp3([1.6, 1.75, z], [.75, .98, z + .05], smooth(3.4, 4.2, v)), xM = lerp(-6.2, -.15, clamp((v - 1) / 2.3)), anda = v > 1 && v < 3.3;
      K.ve(SR, true); SR.vacia(); for (let j = 0; j < 9; j++) bota(j, [-5.5 + j * 1.45, 0, z - 3.2 - (j % 3) * 1.1], DER * (j % 2 ? 1 : -1), .31 + j * .17 + q, 1.0); rey(coloca(m4(), [4.6, 0, z - 2.2], -1.0), 'encabritado', 1.0 + q * .5); portadores([-4.4, 0, z - 4.2], .3, 5.2 + q, .5);
      jugadores((i) => ({ pos: [(i - (K.n - 1) / 2) * 1.05, .35 + .3 * az(i, 9), z - 1.9 - (i % 2) * .8], yaw: (az(i, 4) - .5) * 1.4, clip: 'jump', t: .5 }));
      const g = smooth(TG - .75, TG - .25, v), h = smooth(TG - .1, TG + .06, v), P = A.P[MM]; if (anda) { P.clip('walk2', v * 1.15); P.alcanza('L', [.36, .95, .20 + .16 * Math.sin(v * 5.4)], [.6, -.1, -.8]).puño('L'); } else { plantado(A, u); if (v > 3.3 && v < 4.3) P.alcanza('R', [.32 * smooth(3.3, 3.6, v) - .3, lerp(1, 1.5, smooth(3.3, 3.6, v)), .5], [-.6, -.4, -.3]); if (g > 0) { P.gira('Spine1', [0, 1, 0], -.9 * g + 1.6 * h); P.alcanza('L', [.30 - .45 * g + .7 * h, 1.2, .36], [.5, -.6, -.4]).alcanza('R', [.08 - .45 * g + .7 * h, 1.12, .40], [-.5, -.6, -.4]).puño('L').puño('R'); } }
      A.set(AA, { visible: false }); A.set(MM, { pos: [xM, 0, z + .1], yaw: anda ? DER : DER * .15 * (1 - g) }); K.ve(A, true); K.ve(Mu, true); A.flush(); if (g > .02) { const y = A.hueso(MM, 'L Finger2'); Mu.matrix = K.apoyo([y[12], y[13], y[14]], norm([lerp(.4, 1.1, g) - 2.2 * h, lerp(1, .35, g), lerp(-.1, -.3, g)])); } else muletaEnMano(K, A, Mu, anda ? [-.22 * Math.sin(v * 5.4), 1, .05] : [.03, 1, .05]);
      const w = v - TG; bola(w < 0 ? bp : [bp[0] + 9 * w, bp[1] + 42 * w, bp[2] - 24 * w], w < 0 ? .4 : w * 26); K.ve(Ex, w > 0); Ex.set(w, bp); On.set(w, { pos: [bp[0], 0, bp[2]], r: 26, v: 30 }); if (w > 0) L.push(Ex.luz());
      const inv = Math.exp(-Math.abs(v - T1 - .05) * 11), F = E.post; F.sat = 1 - .86 * k; F.tint = [1.01 - .10 * k, 1 - .06 * k, 1 + .24 * k]; F.exposure = 1.02 - .16 * k; F.ca = .0012 + .012 * inv; F.flash[3] = .75 * inv + .6 * Math.exp(-Math.abs(w) * 12); E.shadowFocus.c = [0, .9, z - 1]; E.shadowFocus.r = 7;
      di(u, T.tiempo + T1, () => rot('grito', '¡ZA WARUDO!', 'queda un segundo. Y a Mati le sobra')); di(u, T.tiempo + 3, fuera); di(u, T.tiempo + 3.5, () => rot('quepodria', 'Mati', 'un poquito a la izquierda…')); di(u, T.golpe - .7, fuera); di(u, T.golpe + .1, () => rot('grito rojo abajo tiembla', '¡MULETAZO!'));
      cam = v < 1.2 ? toma(v / 1.2, { pos: [.4, 1.2, z + 7.4], target: [.2, 1.5, z - 1.5], fov: 50 }, { pos: [.2, 1.2, z + 6.8], target: [.2, 1.5, z - 1.5], fov: 48 }) : v < 3.4 ? c_([xM + 1.5, 1.25, z + 4.6], [xM + .4, 1.2, z - 1], 46) : v < TG - .7 ? toma((v - 3.4) / 1.5, { pos: [1.5, 1.35, z + 2.7], target: [.6, 1.3, z], fov: 40 }, { pos: [1.35, 1.3, z + 2.5], target: [.5, 1.25, z], fov: 39 }) : K.tiembla(toma((v - TG + .7) / 2, { pos: [2.6, .5, z + 5.0], target: [.2, 1.5, z - 1], fov: 48 }, { pos: [2.9, .5, z + 5.6], target: [.3, 2.8, z - 2], fov: 56 }), u, w > 0 ? 2.4 * Math.exp(-w * 2.6) : 0); return par;
    },
    // 9 · Gol. En propia Luna
    luna(u, v) {
      const GO = 1.85, x = Math.max(0, v - GO), e = 1 - Math.exp(-x * 1.1), lp = [LUNA[0] + 210 * e, LUNA[1] + 60 * e, LUNA[2] - 130 * e], n = norm([-LUNA[0], 420 - LUNA[1], -LUNA[2]]), en = LUNA.map((c, i) => c + n[i] * 205), k = clamp(v / GO), q = x > 0 ? [en[0] - 330 * x, en[1] + 130 * x, en[2] + 420 * x] : [lerp(0, en[0], k), lerp(200, en[1], k) + 190 * Math.sin(k * PI), lerp(0, en[2], k)];
      K.ve(Pl, true); Pl.sol([-.62, .06, -1]); Pl.u.uOnda = -1; Pl.u.uQuem = 0; Pl.u.uFl = 0; Pl.luna.matrix = coloca(m4(), lp, 2.2 * e, 0, .9 * e, [0, 0, 0], 150); Pl.golpe.uP = n; Pl.golpe.uG = x > 0 ? .25 + .5 * smooth(0, 1.2, x) : 0; K.ve(Bg, true); Bg.spin(q, [.4, .3, 1], v * 7); K.ve(Lx, x > 0); Lx.set(x * .8, LUNA.map((c, i) => c + n[i] * 150));
      L.push({ pos: [q[0] + 90, q[1] + 170, q[2] + 330], color: [2.6e5, 2.4e5, 2.1e5], radius: 1600 }); E.post.flash[3] = x > 0 ? .5 * Math.exp(-x * 7) : 0; E.post.exposure = 1.05; di(u, T.luna + GO, () => rot('golazo', '¡GOOOOL!', 'en propia Luna')); cam = toma(v / 3.9, { pos: [-480, 800, 1650], target: [250, 80, -200], fov: 48 }, { pos: [-250, 930, 1850], target: [360, 160, -200], fov: 50 }, { near: 5, far: 20000 });
    },
    // …y Álvaro vuelve a casa
    pato(u, v) {
      const TC = 1.0, w = v - TC, yb = 3.05, sq = w > 0 ? .30 * Math.exp(-w * 3.4) * Math.cos(w * 13) : 0, y = w < 0 ? yb + 34 * -w : yb - 1.3 * sq + (w > .16 ? Math.max(0, 5.4 * (w - .16) - 4.9 * (w - .16) ** 2) : 0), P = A.P[AA]; P.clip('jump', .5); for (const [s, d] of [['L', 1], ['R', -1]]) { P.gira(s + ' UpperArm', [0, 0, 1], d * (1.7 + .5 * Math.sin(u * 17 + d))); P.gira(s + ' Thigh', [1, 0, 0], .7 * Math.sin(u * 15 + (d > 0 ? 0 : 3.1))); } A.set(MM, { visible: false }); A.set(AA, { matrix: coloca(m4(), [0, y, 6.1], u * 1.1, w < 0 ? 1.4 + u * 2 : 1.45, 0, [0, .9, 0], 1) }); K.ve(A, true); A.flush();
      fondoFila(u); reparto((g) => { g.mete(g.obj('pato'), mulM(m4(), coloca(m4(), [0, 1.45 - .5 * sq, 6], .35), new Float32Array([1 + .5 * sq, 0, 0, 0, 0, 1 - sq, 0, 0, 0, 0, 1 + .5 * sq, 0, 0, 0, 0, 1]))); g.pon('segur', 0, -3.6, 5.6, .8, w > 0 ? 'risa' : 'mira', u, { data: [0, 0, 0, 0] }); g.pon('segur', 1, 3.6, 5.2, -.8, w > 0 ? 'viva' : 'saluda', u, { data: [0, 0, 0, 0] }); });
      Pp.set(w, [0, 0, 6]); di(u, T.pato + TC + .1, () => rot('quepodria', 'Álvaro', 'todo controlado')); E.shadowFocus.c = [0, 1.6, 6]; E.shadowFocus.r = 6; cam = K.tiembla(toma(v / 2.1, { pos: [-3.4, 1.0, 15.5], target: [0, 2.9, 6], fov: 46 }, { pos: [-2.8, 1.1, 14.6], target: [0, 2.5, 6], fov: 45 }), u, 1.8 * Math.exp(-Math.abs(w) * 4));
    },
    // 11 · La fiesta de todos
    fiesta(u, v) { fiesta(u, v, false); },
    foto(u, v) { fiesta(u, v + T.foto - T.fiesta, true); },
    // 12 · Y el botón se queda solo
    final(u, v) {
      S.lights = .3; sinA(); K.ve(Bo, true); Bo.root.pos = [0, 0, ZB]; Bo.root.dirty = true; const TG = 2.25, sa = smooth(TG - .4, TG, v), x = lerp(-3.4, -.42, clamp(v / 1.6)), an = v < 1.6; Bo.set(smooth(TG - .06, TG, v)); K.jug(0, {}); jugadores((i, s) => ({ pos: s, visible: false }));
      reparto((g) => { const o = g.mete(g.obj('ganso', g.hacer.ganso), coloca(m4(), [lerp(x, -.05, sa), an ? .05 * Math.abs(Math.sin(v * 13)) : sa * .98 + .35 * Math.sin(sa * PI), ZB - .02 - .3 * (1 - sa)], lerp(DER, .25, smooth(1.5, 2.2, v)), 0, 0, [0, 0, 0], 1.25)); o.mat.u.uG = [sa > 0 && sa < 1 ? .9 * Math.sin(v * 34) : .1, an ? v * 24 : 0, sa > 0 && sa < 1 ? 1 : 0]; });
      L.push({ pos: [-1.2, 2.6, ZB + 1.6], color: [12, 9, 6], radius: 8 }); E.shadowFocus.c = [-.6, .6, ZB]; E.shadowFocus.r = 4; E.post.black = smooth(TG + .22, TG + .26, v); di(u, T.final + TG + .02, () => rot('quepodria arriba', 'CUAC')); di(u, T.final + TG + .24, fuera); cam = toma(v / 2.4, { pos: [-1.3, 1.0, ZB + 4.4], target: [-.5, .72, ZB], fov: 40 }, { pos: [-.7, 1.1, ZB + 2.9], target: [-.12, .92, ZB], fov: 37 });
    },
  };
  // la montaña y el tiburón, en grande, al fondo
  function tierra(k, z, gira = 0) { const S_ = 2.6; Mn.root.matrix = coloca(m4(), [0, k * 7 * S_, z], 0, 0, 0, [0, 0, 0], S_); Ti.root.matrix = coloca(m4(), [0, (k * 7 + RELLANO - .4) * S_, z - 2 * S_], gira, -.2, 0, [0, 0, 0], S_); }
  // los dos titanes, detrás de la grada
  function alto(u, clip, t = u) { const H = 60; Ot.titan(0, [-34, -4, -112], .16, H, clip, t); Ot.titan(1, [38, -8, -116], -.18, H * 1.08, clip, t + (clip === 'ruge' ? -.15 : .7)); L.push({ pos: [0, 104, -52], color: [1500, 1000, 640].map((c) => c * 7), radius: 190 }); }
  // golpe de balón: onda y chispazo cortos en el punto de contacto
  function golpes(w, p) { On.set(w, { pos: [p[0], .02, p[2]], r: 9, v: 22 }); E.post.flash[3] = .4 * Math.exp(-Math.abs(w) * 18); if (w > 0) L.push({ pos: [p[0], p[1], p[2] + .8], color: [13, 10, 5].map((c) => c * Math.exp(-w * 7)), radius: 10 }); }
  function fondoFila(u) { jugadores((i, s) => ({ pos: [s[0] * 1.6 + (cam?.target?.[0] || 0), 0, -4 - (i % 2)], yaw: 0, clip: ['cheer1', 'clap', 'cheer3', 'cheer4'][i % 4], t: u + i })); }
  // los espontáneos de todos los himnos, juntos por una vez
  function troupe(g, u, z, baila) {
    const L_ = [['sport', 0, -6.4, 1.2, 1], ['fan', 0, 6.7, 1.4, 2], ['segur', 0, -2.4, .6, 2], ['segur', 1, 1.5, .4, 2], ['segur', 2, -8.6, -.6, 0], ['segur', 3, 8.8, -.8, 0], ['medico', 0, 9.8, .6, 1], ['jardin', 0, -9.8, .8, 0]]; for (const [k, i, x, dz, d] of L_) g.pon(k, i, x, z + dz, -x * .03, baila ? (k === 'sport' || i % 2 ? 'baila' : 'viva') : 'idle', u + i * .7 + x * .3, { data: [d, 0, 0, 0] });
    const c = g.donde('sport', 0, 'Pelvis'); c[1] += .10; g.coloca('flotador', c, 0, Math.sin(u * 7) * .07, 0); g.lleva('sport', 0, 'Head', 'gafasNadar'); g.lleva('fan', 0, 'Head', 'oso'); g.lleva('jardin', 0, 'Head', 'sombreroPaja'); g.pon('fan', 1, -11.6, z - 3.4, .3, 'saluda', u, { data: [1, 0, 0, 0] }); g.lleva('fan', 1, 'Head', 'gorroWally');
  }
  function fiesta(u, v, foto) {
    const b = u * 2.0, golpe = Math.exp(-(b % 1) * 4), z = 8.6, F = v > T.foto - T.fiesta + 1.15, tt = F ? T.foto + 1.15 : u, bb = tt * 2, H = 44; S.lights = foto ? .8 : .28; K.ve(A, true);
    const P = A.P[MM]; P.clip('dance2', tt * 1.1); P.alcanza('L', [.36, .95 + .06 * golpe, .16], [.6, -.1, -.8]).puño('L'); A.set(MM, { pos: [-.8, 0, z + 2.6], yaw: .25 * Math.sin(bb) }); A.P[AA].clip('dance', tt * 1.15 + 3); A.set(AA, { pos: [.8, 0, z + 2.6], yaw: -.2 }); A.flush(); K.ve(Mu, true); muletaEnMano(K, A, Mu, [.12 * Math.sin(bb), 1, .05]);
    portadores([-4.7, 0, z - .8], .3, 4.4 + ((tt - T.fiesta) % 9)); rey(coloca(m4(), [4.6, 0, z - .8], -.45), 'encabritado', .9 + .8 * (.5 + .5 * Math.sin(tt * 2.2))); K.ve(SR, true); SR.vacia(); for (let i = 0; i < NS; i++) { const a = i / NS * PI * 2, r = 12.5 + (i % 3) * 2.2; bota(i, [Math.sin(a + tt * .1) * r, 0, z - 6 + Math.cos(a + tt * .1) * r * .72 - 3], a + tt * .1 + DER, tt + i * .31, .8 + az(i, 1) * .4); }
    K.ve(Mn, true); tierra(0, -14, .15 * Math.sin(bb)); K.ve(Mn.cumbre, false); K.ve(Ti, true);  Ti.set({ boca: .2 + .4 * golpe, giro: .3 * Math.sin(bb * .5), onda: .05, brasa: .7 });
    jugadores((i, s) => ({ pos: [s[0] * 1.15, 0, z + .4 - (i % 2) * .9], yaw: .35 * Math.sin(bb * PI + i), clip: ['dance', 'dance2', 'cheer4', 'dance2'][i % 4], t: tt * 1.12 + i * 1.7 }));
    for (let i = 0; i < 6; i++) { const a = tt * 1.1 + i * 1.047; Ot.choque(i, [Math.sin(a) * 9.6, 0, z - 4.5 + Math.cos(a) * 3.8], a + DER, 1); } for (const e of [0, 1]) { const x = e ? 9.6 : -9.6; Ot.veloz(e, [x, .12 * golpe, z - 6.6], e ? -.7 : .7, .10 * golpe); Ot.boxea(e, [e ? 6.6 : -6.6, 0, z + 1.9], e ? -.35 : .35, 'gana', tt + e * .4); } alto(tt, 'baila');
    reparto((g) => { troupe(g, tt, z, true); g.mete(g.obj('pato'), coloca(m4(), [8.6, 1.45 + .35 * Math.abs(Math.sin(bb * DER)), z - 4.4], -.4, 0, .06 * Math.sin(bb))); g.coloca('sofa', [-8.4, .15, z + 1.9], .5); const o = g.mete(g.obj('ganso', g.hacer.ganso), coloca(m4(), [2.3, 0, z + 3.0], -.3 + .4 * Math.sin(bb), 0, 0, [0, 0, 0], 1.3)); o.mat.u.uG = [.25 + .85 * Math.sin(tt * 20), tt * 14, 1]; });
    // y el que mira por encima de la grada
    const Q = Gi.P[MM]; Q.clip('dance2', tt * .45); K.ve(Gi, true); Gi.set(AA, { visible: false }); Gi.set(MM, { matrix: coloca(m4(), [-13, -4, -106], .1, 0, 0, [0, 0, 0], [H * 1.4, H * 1.36, H * 1.4]) }); Gi.flush(); L.push({ pos: [12, 88, -46], color: [1500, 1120, 760].map((c) => c * 7), radius: 150 }, { pos: [-56, 112, -66], color: [420, 560, 1000].map((c) => c * 6), radius: 140 });
    for (let j = 0; j < 4; j++) { const a = tt * .9 + j * 1.57, c = COLORES[(j + Math.floor(bb / 4)) % 5]; L.push({ pos: [Math.sin(a) * 6.5, 3.4, z + Math.cos(a) * 3.4], color: c.map((q) => q * (30 + 60 * golpe)), radius: 13 }); } L.push({ pos: [0, 2.6, z + 6], color: [16, 13, 10].map((c) => c * (foto ? 2 : 1)), radius: 13 });
    const fw = X.fx?.fireworks; if (fw?.update) { (fw.root || fw).visible = true; fw.update(v + .8, 1 / 60, S); } E.shadowFocus.c = [0, 1, z]; E.shadowFocus.r = 10; E.post.exposure = 1.12;
    if (foto) { const q = v - (T.foto - T.fiesta) - 1.15; E.post.flash[3] = q > -.04 ? .95 * Math.exp(-Math.max(0, q) * 6) : 0; if (q > 0) E.post.sat = .9; di(u, T.foto + 1.2, () => { fuera(); const m = K.rotulo('marco', 'PACHANGA SUPREMA · EDICIÓN ÚNICA'); cap = m; }); di(u, T.final - .02, fuera); cam = toma(F ? 1 : (v - 6.4) / 1.15, { pos: [0, 1.6, z + 12.5], target: [0, 3.2, z - 6], fov: 52 }, { pos: [0, 1.7, z + 11.4], target: [0, 3.4, z - 6], fov: 52 }); return; }
    di(u, T.fiesta + .15, () => rot('grito abajo chico2', 'FIESTA SUPREMA', 'han venido todos')); di(u, T.fiesta + 3.2, fuera);
    if (v < 3.2) { const a = lerp(-.55, .35, v / 3.2); cam = c_([Math.sin(a) * 7, .8, z + 1 + Math.cos(a) * 6.6], [0, 1.5, z - 1], 52, { roll: .04 * Math.sin(b * DER) }); } else { const k = (v - 3.2) / 3.2; cam = toma(k, { pos: [9, 3, z + 11], target: [0, 1.6, z - 3], fov: 54 }, { pos: [-6, 11.5, z + 17], target: [-2, 9, z - 14], fov: 60 }); }
  }

  const CUAL = Object.entries(T).filter(([k]) => PLANOS[k] || k === 'var' || CORTES.some((c) => c.n === k)), cual = (u) => CUAL.findLast(([, a]) => u >= a) || CUAL[0];
  function marcador(u) { const si = u > T.muro + 1 && u < T.agujero; if (!si) { K.quita(reloj); reloj = null; return; } if (!reloj) reloj = K.rotulo('reloj', '1:00'); let s = 60; for (let i = 0; i + 1 < RELOJ.length; i++) { const [a, x] = RELOJ[i], [b, y] = RELOJ[i + 1]; if (u >= a) s = lerp(x, y, clamp((u - a) / (b - a))); } const n = Math.ceil(s - .001), tx = `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; if (reloj.firstChild.textContent !== tx) reloj.firstChild.textContent = tx; reloj.classList.toggle('rojo', n <= 10); reloj.classList.toggle('parado', u > T.tiempo + .8 && u < T.golpe); }
  // estreno sin parón: todo se dibuja una vez, en un píxel, con el partido aún en pantalla
  if (E.calienta) { root.visible = false; E.scene.add(root); const c = await E.calienta(root); root.remove(); root.visible = true; if (c) console.debug('[selecciones] supremo: ensayo', JSON.stringify(c)); }
  return {
    root, dur: T.dur, sinFondo: true, corte: ['ruido', 'corte'], T, oye: son.oye, ve: son.ve,
    entra(t) {
      if (import.meta.env.DEV) window.__meme = 'supremo';
      t0 = t; plano = zona = ''; ant = -1; cap = reloj = tumba = frente = guante = null; antes = { apagon: S.apagon, cut: S.cut, near: E.cam.near, far: E.cam.far, envSpec: E.envSpec, envDiff: E.envDiff, shutter: E.post.shutter, gags: X.gags?.root?.visible, copa: X.copa?.root?.visible }; K.apaga(); K.tele(false); o.hud?.clear?.(); (ctx.fx || document.body).append(Vp.e, Vk.e); Vp.v.currentTime = Vk.v.currentTime = 0; Pn.anda(); son.entra();
    },
    paso(u, dt) {
      const [p, a] = cual(u), v = u - a; if (p !== plano) { plano = p; E.cut(); if (!/despega|foto/.test(p)) fuera(); if (p === 'luna') mundo('espacio'); else mundo('campo'); }
      son.paso(u); const F = E.post; Object.assign(F, { sat: 1, contrast: .16, ca: .0012, lift: [0, 0, 0] }); F.tint = [1.01, 1, 1]; F.flash[0] = F.flash[1] = F.flash[2] = 1; F.shutter = dt > 0 ? clamp(.0085 / dt, .04, .6) : .5; S.lights = 1; S.hype = 1; L = []; foco = []; K.apaga(); Ot.apaga();
      const parado = p === 'tiempo' && v > .8 && u < T.golpe; if (X.gags) X.gags.root.visible = p !== 'luna'; if (p !== 'luna') M.fondo(t0 + u, parado ? 0 : dt); else for (const n of tapados) n.visible = false; if (X.gags) X.gags.libre?.(() => {}); F.black = 0;
      const c = corte(u); if (PLANOS[p] && !(c && c.n === p)) PLANOS[p](u, v); else cam = c_([0, 60, 10], [0, 90, 0], 30);
      muestra(Vp, !!c, c ? c.en + u - c.t : 0); if (!c) prepara(u); muestra(Vk, p === 'var', v); if (p !== 'pantalla') Pn.set(9);
      di(u, T.cine + 1.7, () => rot('grito abajo chico2', 'EL SUPREMO', 'con todas las animaciones de la casa')); di(u, T.adios + .3, () => rot('quepodria arriba', 'Álvaro se va', '«si tú te vas…»')); di(u, T.muro + .4, () => rot('grito abajo chico2', 'TODAS A LA VEZ')); di(u, T.muro + 5.4, () => rot('grito rojo abajo tiembla', '¡QUE SE ESCAPAN!'));
      di(u, T.agujero + .5, () => rot('grito abajo chico2', '¡SE LO TRAGA!', 'un agujero negro. Normal')); di(u, T.tinder + .5, () => rot('grito abajo chico2', '¡ES UN MATCH!', '⚽ el balón y la Luna 🌕')); di(u, T.boda + .3, () => rot('grito abajo chico2', '¡YO ME OPONGO!', 'a ese gol'));
      di(u, T.var + .15, () => rot('revision', 'VAR · ¿vale un gol en propia Luna?')); di(u, T.var + 2.6, () => rot('golazo', 'GOL LEGAL')); marcador(u);
      if (zona === 'espacio') { E.lights = foco; E.points = L; E.halos = VACIO; E.fog.density = 0; E.ambient = [.010, .013, .020]; E.envSpec = E.envDiff = .25; } else { E.envSpec = antes.envSpec; E.envDiff = antes.envDiff; E.points = [...(E.points || []), ...L].slice(-8); if (foco.length) E.lights = [...E.lights, ...foco].slice(0, 8); }
      Object.assign(E.cam, { roll: 0, focus: 0, aperture: 0 }, cam); if (SR.root.visible) SR.manda(E.cam); Ot.mira(E.cam); ant = u;
    },
    sal() {
      if (import.meta.env.DEV) window.__meme = null;
      son.sal(); for (const n of tapados) n.visible = true; tapados = []; zona = plano = ''; for (const V of [Vp, Vk]) { V.on = false; V.v.pause(); V.e.classList.remove('on'); V.e.remove(); } Pn.para(); K.limpia(); K.tele(true); K.apaga(); S.lights = 1; S.apagon = antes.apagon; S.cut = antes.cut; Object.assign(E, { envSpec: antes.envSpec, envDiff: antes.envDiff }); E.cam.near = antes.near; E.cam.far = antes.far; Object.assign(E.post, { sat: 1, tint: [1.01, 1, 1], lift: [0, 0, 0], ca: .0012, contrast: .16, black: 0, shutter: antes.shutter }); E.post.flash[3] = 0;
      const Y = X.jug; if (Y) { for (let j = 0; j < M.elenco.length; j++) Y.set(j, { matrix: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), scale: 1, visible: true }); Y.bodies.state.forEach((q) => { q.matrix = null; }); } if (X.gags) X.gags.root.visible = antes.gags;
    },
    dispose() { son.dispose(); Pn.dispose(); for (const V of [Vp, Vk]) { V.v.removeAttribute('src'); V.v.load(); V.e.remove(); if (V.blob) URL.revokeObjectURL(V.blob); } },
  };
}
