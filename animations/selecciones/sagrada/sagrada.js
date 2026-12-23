// «sagrada» / «gaudi»: a la Sagrada Família solo le faltaba una piedra del tamaño de nuestro balón. Todo el mundo va a por él y acaba despegando.
// Aquí solo se dirige: planos, llegadas y golpes. Los tiempos están en tiempos.js y mandan también en el sonido (tools/sagrada_sonido.py).
//   fuera.js: basílica y barrio · dentro.js: nave · gente.js: Gaudí y el pavo · elenco.js: Lucas, Ana, Alex y el atrezo · el resto sale de los memes, dep, supremo y ana.
// Tres mundos: 'campo' (nuestro estadio), 'fuera' (el barrio al atardecer) y 'dentro' (la nave). Solo se dibuja uno a la vez.
import './sagrada.css';
import { m4, lerp, lerp3, clamp, smooth, sub, norm } from '../engine/math.js';
import { buildBall } from '../world/ball.js';
import { createKit } from '../memes/kit.js';
import { coloca, desplaza } from '../memes/cosas.js';
import { plantado, muletaEnMano } from '../memes/mati.js';
import { montado } from '../memes/alvaro.js';
import { boton } from '../memes/nuclear.js';
import { createDep } from '../dep/dep.js';
import { buildSarrios } from '../sarrios/sarrio.js';
import { buildCaballo } from '../ana/caballo.js';
import { createOtras } from '../supremo/otras.js';
import { crearPista } from '../audio/pista.js';
import { buildFuera } from './fuera.js';
import { buildDentro } from './dentro.js';
import { buildRezo } from './rezo.js';
import { buildGente } from './gente.js';
import { createLucas, createAna, createAlex, createCosas } from './elenco.js';
import { crearJojo } from './jojo.js';
import { crearDominio } from './dominio.js';
import { crearRave } from './rave.js';
import { T, SITIO } from './tiempos.js';

const MM = 0, AA = 1, PI = Math.PI, DER = PI / 2, VACIO = [], H = SITIO.hueco, DY = SITIO.andamio.y, Z = 52.3, AGUA = [97, -.4, 6];      // Z: por dónde se anda en el andamio
const az = (i, k) => { const s = Math.sin(i * 12.9 + k * 78.2) * 43758.5; return s - Math.floor(s); };
const MUDO = new Proxy({}, { get: () => () => ({ stop() {}, gain() {} }) });
const REBOTES = [.2, .68, 1.12, 1.52, 1.88, 2.2, 2.48, 2.76, 3, 3.24, 3.44, 3.64].map((x) => T.pinball + x), CINCEL = [1.26, 1.5, 1.74, 2.16, 2.4].map((x) => T.cartel + x), CHOQUES = [T.choques + .8, T.choques + 1.6, T.choques + 2.4, T.flotador + 1.5, T.flotador + 2.3];
const NEUTRO = { pelicula: 0, contacto: [0, 0], rebote: 0, aoSombra: 0, streak: 0, flash: [1, 1, 1, 0], black: 0 };

// monta las piezas de tres en tres y deja pasar un fotograma entre medias, para que el partido no se pare
async function porTurnos(E, ff) { const r = []; let i = 0; const foto = () => new Promise((f) => { const id = setTimeout(f, 50); requestAnimationFrame(() => { clearTimeout(id); f(); }); }); await Promise.all([0, 1, 2].map(async () => { while (i < ff.length) { const k = i++; await E.turno(); r[k] = await ff[k](); await foto(); } })); return r; }
const copia = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) || ArrayBuffer.isView(v) ? Array.from(v) : v]));

export async function crear(o) {
  const { E, M, S, X, ctx } = o, son = crearPista({ ctx, pista: 'sagrada' }), K = createKit({ ...o, au: MUDO }), root = K.root; K.win = false; K.base = [];
  await Promise.race([document.fonts?.load('400 104px Anton'), new Promise((r) => setTimeout(r, 1200))]).catch(() => {});
  const low = E.quality === 'low', q = low ? .45 : 1, NS = low ? 8 : 16;
  const [Fu, De, Ge, A, Mu, Mo, Ti, Lu, An, Al, C, SR, Dp, Ot, Bo, Ba, Bg, Co, Pp, Pm, Hu, Tp, Re] = await porTurnos(E, [
    () => K.pieza('fuera', () => buildFuera(E, { q, url: undefined })), () => K.pieza('dentro', () => buildDentro(E, { q, url: o.url })), () => K.pieza('gente', () => buildGente(E, { q })), () => K.amigos(), () => K.muleta(), () => K.moto(), () => K.tiburon(),
    () => K.pieza('lucas', () => createLucas(E, o.url)), () => K.pieza('ana', () => createAna(E, o.url)), () => K.pieza('alex', () => createAlex(E, o.url)), () => K.pieza('caballo', () => buildCaballo(E)), () => K.pieza('sarrios', () => buildSarrios(E, { cerca: low ? 2 : 4, total: NS })),
    () => K.pieza('dep', () => createDep(E, { teams: S.teams, stands: false })), () => K.pieza('otras', () => createOtras(E, o.url)), () => K.pieza('boton', () => boton(E)), () => K.pieza('balon', () => buildBall(E)), () => K.pieza('balon grande', () => buildBall(E, { r: 5 })),
    () => K.pieza('cosas', () => createCosas(E, { hueco: H, pie: DY, soga: [-6.2, 7.6, DY + 1.12, Z - .55] })), () => K.polvo('golpe', { n: 36, r: 2.4, alto: 1.2, seed: 9 }), () => K.polvo('caida', { n: 60, r: 34, alto: 12, seed: 21, tint: [.74, .68, .58] }), () => K.polvo('cemento', { n: 40, r: 5, alto: 2.4, seed: 5, tint: [.8, .8, .78] }),
    () => K.trozos('piedra', { n: 90, origen: [H[0], H[1], H[2] + .3], radio: .8, vel: [1, 6], abre: 5, tam: [.02, .16], color: [.46, .36, .24], cesped: 0, dura: .2, suelo: DY, seed: 6 }),
    () => K.pieza('rezo', async () => buildRezo(E, { q, vidrio: (await K.pieza('dentro')).vidrio })),
  ]);
  await Promise.race([Promise.all([son.listo, De.listo]), new Promise((r) => setTimeout(r, 4000))]);
  for (const n of Dp.root.children.slice(5)) n.remove(); const caja = Dp.root.children[3];
  const casa = E.group(); casa.visible = false; root.add(casa);      // la basílica cuando ya no está en su barrio
  const { gaudi: G, pavo: P } = Ge, KN = Math.min(K.n, 9), DG = G.dur, DP = P.dur;

  // ---- estado de la función ----
  let plano = '', ant = -1, antes = null, tapados = [], cap = null, puntos = null, t0 = 0, zona = '', L = [], foco = [], cam = null, post = null;
  const di = (u, m, f) => { if (u >= m && ant < m) f(); }, fuera = () => { K.quita(cap); cap = null; }, rot = (...a) => { cap?.remove(); cap = K.rotulo(...a); }, dice = (quien, tx) => rot('bocata', tx, quien);
  const c_ = (pos, target, fov, x) => ({ pos, target, fov, roll: 0, focus: 0, aperture: 0, near: .08, far: 9000, ...x }), toma = (k, a, b, x) => ({ ...K.toma(clamp(k), a, b), near: .08, far: 9000, ...x });
  const suelta = () => { for (const n of tapados) n.visible = true; tapados = []; };
  const mundo = (z) => {
    if (z === zona) return; suelta(); zona = z; if (Fu.entera.parent !== (z === 'campo' ? casa : Fu.root)) (z === 'campo' ? casa : Fu.root).add(Fu.entera);
    Fu.entera.pos = [0, 0, 0]; Fu.entera.rot = [0, 0, 0]; Fu.entera.dirty = true; Fu.enciende(0);
    if (z === 'campo') { M.descongela(); M.congela('campo'); S.cut = 'fila'; E.setEnv(antes.env); return; }
    M.congela('aire'); const quedan = [root, X.jug?.root, X.gags?.root]; tapados = E.scene.children.filter((n) => !quedan.includes(n) && n.visible); for (const n of tapados) n.visible = false; if (X.jug) X.jug.root.visible = true;
    const W = z === 'fuera' ? Fu : De; E.setEnv(E.envs.get('sagrada ' + z) || 'studio'); Object.assign(E.fog, copia(W.look.fog));
  };

  // ---- repertorio ----
  const mati = (pos, yaw, f = (B) => B, mul = [.03, 1, .05], tt = 0) => { f(plantado(A, tt)); A.set(MM, { pos, yaw }); A.set(AA, { visible: false }); K.ve(A, true); K.ve(Mu, true); A.flush(); muletaEnMano(K, A, Mu, mul); };
  const sinJug = () => { for (let i = 0; i < K.n; i++) K.jug(i, { visible: false }); K.flush(); };
  const jugadores = (f, n = K.n) => { for (let i = 0; i < K.n; i++) K.jug(i, { clip2: null, blend: 0, scale: 1, visible: i < n, ...(i < n ? f(i) : {}) }); K.flush(); };
  const bola = (p, w = 0, eje = [.3, .2, 1]) => { K.ve(Ba, true); Ba.spin(p, eje, w); };
  const gaudi = (s) => { K.ve(Ge, true); G.crew.visible = true; G.set({ visible: true, matrix: null, scale: 1, clip2: null, blend: 0, ...s }); }, pavo = (s) => { K.ve(Ge, true); P.set({ visible: true, matrix: null, scale: 1, ...s }); };
  const portadores = (pos, yaw, t) => { K.ve(Dp, true); Dp.update(clamp(t, 0, 16), 0, null); Dp.root.matrix = desplaza(coloca(m4(), pos, yaw), [-caja.matrix[12], 0, -caja.matrix[14]]); caja.visible = false; K.ve(Co, true); Co.apaga(); Co.pon(Co.cemento, K.por(Dp.root.matrix, caja.matrix)); };
  // caballo con Ana encima; m: matriz del caballo
  const jinete = { root: { matrix: m4(), visible: true, dirty: false }, puno: undefined };
  const amazona = (m, clip, t, brazo = 0) => { K.ve(C, true); C.root.matrix = m; C.set({ clip, t }); C.monta(jinete); K.ve(An, true); An.set({ matrix: jinete.root.matrix, clip: 'idle', t, posa(B) { const p = B.pos('Pelvis'); B.mueve([-p[0], .10 - p[1], -p[2]]).gira('Spine1', [1, 0, 0], .12); for (const [l, s] of [['L', 1], ['R', -1]]) { B.alcanza(l, [s * .36, -.62, .10], [s * .8, .3, 1], true); B.alcanza(l, l === 'R' && brazo ? [-.30, lerp(.42, 1.25, brazo), lerp(.40, .05, brazo)] : [s * .10, .42, .42], [s, -.5, -.3]); } } }); };
  const nadie = () => { A.set(MM, { visible: false }); A.set(AA, { visible: false }); };
  const sombra = (x, y, z, r) => Fu.apunta(x, y, z, r);
  // luz de relleno, como el reflector de un rodaje: sale de cerca de la cámara y llega igual de fuerte a cualquier distancia
  const relleno = (k) => { const d = Math.hypot(...sub(cam.target, cam.pos)), p = lerp3(cam.pos, cam.target, .15); L.push({ pos: [p[0] - .12 * d, p[1] + .22 * d, p[2]], color: [1, .80, .60].map((c) => c * k * d * d), radius: d * 3 }); };
  // corro de mirones en el andamio, de cara al hueco
  const mirones = (u, clips, x0 = 2.2, paso = .78) => jugadores((i) => { const x = x0 + (i >> 1) * paso * 1.3 + (i % 2) * .35; return { pos: [x, DY, Z + (i % 2 ? .95 : -.1)], yaw: -DER - .25 + .3 * az(i, 3), clip: clips[i % clips.length], t: u + i * 1.3 }; }, KN);
  const flota = (g, m, clip, u) => { const c0 = g; c0.pon('sport', 0, m[12], m[14], 0, clip, u, { y: m[13], matrix: m, data: [1, 0, 0, 0] }); const c = c0.donde('sport', 0, 'Pelvis'); c[1] += .10; c0.coloca('flotador', c, Math.atan2(m[8], m[10]), 0, 0); c0.lleva('sport', 0, 'Head', 'gafasNadar'); };

  // recorrido del balón de la ciudad: del estadio al hueco
  const VA = [[430, 60, 1130], [250, 235, 640], [52, 60, 250], [H[0], H[1], H[2] + .02]], vuela = (k) => { const a = 1 - k, c = [a * a * a, 3 * a * a * k, 3 * a * k * k, k * k * k]; return [0, 1, 2].map((j) => VA.reduce((s, p, i) => s + p[j] * c[i], 0)); };
  // rebotes: de torre en torre, siempre por la cara que se ve
  const altas = Fu.torres.map((t) => ({ x: t.pos[0], z: t.pos[2] ?? t.pos[1], r: t.r, h: t.h })).sort((a, b) => a.x - b.x), PT = [[H[0], H[1], H[2] + 4], ...REBOTES.map((_, i) => { const t = altas[(i % 2 ? altas.length - 1 - ((i * 3) % 6) : (i * 2) % 6)], y = Math.min(t.h * .84, 52 + ((i * 37) % 61)), r = t.r * .62 * (1 - .6 * y / t.h) + 3.6; return [t.x + (i % 2 ? .35 : -.35) * r, y, t.z + r]; }), [6, 165, 90]], TT = [T.pinball, ...REBOTES, T.boton + .15];
  const pinball = (u) => { let k = 0; while (k < TT.length - 2 && u >= TT[k + 1]) k++; const a = clamp((u - TT[k]) / (TT[k + 1] - TT[k])), p = lerp3(PT[k], PT[k + 1], a); p[1] += 9 * (TT[k + 1] - TT[k]) * 4 * a * (1 - a); p[2] += 14 * 4 * a * (1 - a) * (TT[k + 1] - TT[k]); return [p, k]; };
  const subida = (w) => (w <= 0 ? 0 : 1.6 * w * w + 1.5 * w * w * w);
  // la basílica dentro del estadio: detrás de la portería, con la Gloria mirando al campo
  const POSADA = [142, -4, 0], ponCasa = (y, tumba = 0) => { K.ve(casa, true); Fu.entera.pos = [POSADA[0], POSADA[1] + y, POSADA[2]]; Fu.entera.rot = [0, -DER, tumba]; Fu.entera.dirty = true; foco.push({ pos: [-10, 50, 120], target: [POSADA[0], 90, 0], color: [6.5, 4.3, 2.2], angle: 34, soft: .5, size: 2, shadow: false }, { pos: [-10, 50, -120], target: [POSADA[0], 95, 0], color: [1.8, 2.4, 4.2], angle: 34, soft: .5, size: 2, shadow: false }); };

  const PLANOS = {
    // 1 · Penalti decisivo. A las nubes
    chut(u) {
      const g = u - T.golpeo, p = [41.5, .11, 0]; jugadores((i) => (i ? { pos: [30 - (i % 3) * 1.6, 0, (i - K.n / 2) * 2.1], yaw: DER, clip: g > .7 ? 'crossed' : ['idle', 'clap'][i % 2], t: u + i } : { pos: [p[0] - .47, 0, -.1], yaw: DER, clip: 'kick', t: Math.max(0, u - T.golpeo + 1) }));
      if (g > 0) { p[0] += 27 * g; p[1] += 21 * g - 1.5 * g * g; p[2] += 1.2 * g; } bola(p, g > 0 ? -g * 26 : 0, [0, 0, 1]); E.shadowFocus.c = [40, .8, 0]; E.shadowFocus.r = 6;
      cam = g < .12 ? toma(u / 1.7, { pos: [37.2, .55, 3.6], target: [41.2, .9, -.2], fov: 44 }, { pos: [38.4, .42, 2.5], target: [42.2, .6, 0], fov: 44 }, { focus: 3.6, aperture: .01 }) : K.tiembla(c_([38.4, .42, 2.5], lerp3([42.2, .6, 0], p, smooth(.12, .4, g)), lerp(44, 34, smooth(.2, 1.4, g))), u, .9 * Math.exp(-g * 3)); di(u, T.golpeo + .75, () => rot('grito abajo chico2', '¡A LAS NUBES!')); di(u, T.vuelo - .05, fuera);
    },
    // 2 · Se sale del estadio
    vuelo(u, v) {
      const p = [40 + 30 * v, 34 + 19 * v - 2 * v * v, 4 + 6 * v]; bola(p, -v * 20, [0, 0, 1]); jugadores((i) => ({ pos: [30 - (i % 3) * 1.6, 0, (i - K.n / 2) * 2.1], yaw: DER, clip: 'crossed', t: u + i })); const d = lerp(5.2, 2.1, smooth(0, 2.4, v)); cam = c_([p[0] - d, p[1] + .55 + .8 * v, p[2] + d * .32], [p[0] + 3, p[1] - .4 - .25 * v, p[2]], 58);
    },
    // 3 · Y cruza Barcelona hasta encajar en el único hueco que quedaba
    ciudad(u, v) {
      const f = (t) => vuela(clamp(1 - Math.pow(1 - clamp(t / (T.pam - T.ciudad)), 1.25))), p = f(v), a = f(v + .05), d = norm(sub(a[2] < p[2] - .01 ? a : [p[0], p[1], p[2] - 1], p)), atras = lerp(2.6, 1.15, smooth(2.6, 4.1, v)), al = lerp(.62, .30, smooth(2.6, 4.1, v)); K.ve(Ba, v < 4.16); Ba.spin(p, [1, .15, .1], -v * 17); Fu.hueco(1); sombra(0, 60, 20, 120); if (v > 3.4) sombra(0, 24, 51, 10);
      cam = K.tiembla(c_([p[0] - d[0] * atras + .28, p[1] - d[1] * atras + al, p[2] - d[2] * atras], [p[0] + d[0] * 8, p[1] + d[1] * 8 - .1, p[2] + d[2] * 8], lerp(66, 58, v / 4.2), { roll: .16 * Math.sin(v * 1.5) * (1 - smooth(3, 4, v)) }), u, .25 + .5 * smooth(2.5, 4, v));
      di(u, T.ciudad + .5, () => rot('stand', 'BARCELONA')); di(u, T.ciudad + 2.4, fuera);
    },
    // 4 · ¡Pam!
    pam(u, v) {
      const d = 1.15 * Math.exp(clamp((v - .35) / 2.3) * Math.log(205 / 1.15)), k = smooth(.3, 2.4, v); Fu.hueco(0); sombra(0, lerp(24, 70, k), lerp(51, 0, k), Math.max(7, d * .8)); Pp.set(v + .05, [H[0], H[1] - .5, H[2] + .3], .55); K.ve(Pp, true); post.flash[3] = .7 * Math.exp(-v * 9);
      cam = K.tiembla(c_([H[0] + .22 * d, H[1] + .16 * d, H[2] + d * .97], [0, H[1] + 56 * k * k, H[2] - 45 * k * k], lerp(46, 54, k)), u, 1.5 * Math.exp(-v * 4)); di(u, T.pam, () => rot('grito tiembla', '¡PAM!')); di(u, T.pam + 1.15, () => rot('quepodria', 'La última piedra', 'encajada de penalti')); di(u, T.obra - .1, fuera);
    },
    // 5 · Gaudí llora. El pavo da la obra por terminada
    obra(u, v) {
      Fu.hueco(0); const w = u - 15.6; gaudi({ pos: [-1.15, DY, 51.25], yaw: w < 0 ? DER * 1.25 : .2, clip: w < 0 ? 'llora' : 'salta', t: v }); pavo({ pos: [1.5, DY, 51.5], yaw: w < 0 ? -.75 : .12, clip: w < -.05 ? 'mira' : 'cierra', t: w < -.05 ? u : Math.max(0, w) }); if (u > 16.9) { Te.root.visible = true; Te.root.matrix = coloca(m4(), [1.7, DY + 1.95 + .5 * Math.exp(-(u - 16.9) * 14), H[2] + .3], 0, 0, .02); Te.root.dirty = true; } sombra(0, 24, 51.5, 5);
      cam = w < 0 ? toma(v / 2.6, { pos: [1.6, DY + 1.45, 54.0], target: [-.75, DY + 1.25, 50.8], fov: 40 }, { pos: [.7, DY + 1.42, 53.2], target: [-.85, DY + 1.32, 50.9], fov: 38 }) : toma(w / 2.4, { pos: [.6, DY + 1.15, 54.05], target: [1.2, DY + .85, 51.3], fov: 40 }, { pos: [1.15, DY + 1.05, 53.5], target: [1.42, DY + .92, 51.4], fov: 38 });
      di(u, T.obra + .4, () => dice('Antoni Gaudí', '144 años… ¡y era un balón!')); di(u, 15.6, fuera); di(u, 16.9, () => rot('quepodria', 'El capataz', 'firmado, sellado y a casa')); di(u, T.saco - .08, fuera);
    },
    // 6 · Que era el único balón
    saco(u, v) {
      const corre = u - 20, SX = [18.48, 19], s = SX.reduce((a, m) => a + Math.exp(-Math.abs(u - m) * 9), 0), j = [0, 0, 8.6]; jugadores((i) => { const x = i ? (i % 2 ? 1 : -1) * (.95 + (i >> 1) * .82) : 0, z = i ? 7.6 - (i % 3) * .5 : j[2], c = corre - i * .06; return { pos: [x + (c > 0 ? c * (x * .1) : 0), 0, z + (c > 0 ? 6.4 * c : 0)], yaw: c > 0 ? 0 : i ? -x * .16 : 0, clip: c > 0 ? 'sprint' : i ? 'idle' : 'lift', t: c > 0 ? u * 1.1 + i * .3 : i ? u + i : .5 }; });
      if (corre < .1) { K.ve(Co, true); Co.apaga(); const h = X.jug?.bodies.joint?.(0, 'R Hand', m4()); const p = h ? [h[12], h[13], h[14]] : [0, 1.25, 9]; Co.pon(Co.saco, coloca(m4(), [p[0], p[1] - .03 + .10 * s, p[2] + .04], v, .25 * Math.sin(v * 20) * s, 0)); }
      E.shadowFocus.c = [0, .9, 9]; E.shadowFocus.r = 7; cam = corre < 0 ? toma(v / 2, { pos: [1.7, 1.35, 13.2], target: [0, 1.25, 8.2], fov: 40 }, { pos: [1.0, 1.35, 11.6], target: [0, 1.2, 8.4], fov: 40 }) : K.tiembla(toma(corre / 2, { pos: [1.2, .5, 15.5], target: [0, 1.2, 8], fov: 54 }, { pos: [.8, .45, 21.5], target: [0, 1.3, 14], fov: 54 }), u, .8);
      di(u, T.saco + .25, () => dice('Todos', '¿Pero no hay otro balón?')); di(u, 19.55, () => rot('grito abajo chico2', 'NO.')); di(u, 20.3, () => rot('grito rojo abajo tiembla', '¡A POR ÉL!')); di(u, T.alex - .1, fuera);
    },
    // 7 · Alex aterriza con el jacuzzi puesto
    alex(u, v) {
      const w = u - 24.58, y = DY + (w < 0 ? 5.4 * -w + .8 * w * w * smooth(0, -1, w) : .09 * Math.abs(Math.sin(w * 15)) * Math.exp(-w * 6)), x = -4.6 - .9 * Math.min(0, w), m = coloca(m4(), [x, y, Z + .1], .25 + (w < 0 ? .5 * w : 0), .10 * Math.sin(v * 2.1) * (w < 0 ? 1 : 0), .12 * Math.sin(v * 2.7) * (w < 0 ? 1 : 0)); K.ve(Al, true); Al.set(m, { clip: w < .1 ? 'mira' : 'grita', t: u, vuela: w < 0 ? 1 : 1 - smooth(0, .35, w), agita: w > 0 ? Math.exp(-w * 2.4) : .06, yaw: .25 }); Pp.set(w, [x, DY - .1, Z], .7); K.ve(Pp, w > 0);
      Fu.hueco(0); gaudi({ pos: [-1.0, DY, 51.2], yaw: -DER + .3, clip: w < 0 ? 'espera' : 'manos', t: u }); pavo({ pos: [.5, DY, 51.7], yaw: -DER + .2, clip: 'apunta', t: v % 3 }); sombra(-3, DY + (w < 0 ? 2 : 1), 51.6, w < -.8 ? 14 : 6);
      cam = w < -.55 ? toma(v / 2, { pos: [1.3, DY + 9.5, 73], target: [x, y + 3.6, Z], fov: 40 }, { pos: [-.4, DY + 4.5, 69], target: [x, y + 2.8, Z], fov: 40 }) : K.tiembla(toma((w + .55) / 1.3, { pos: [-1.6, DY + 1.55, 55.9], target: [-3.7, DY + 1.35, 51.7], fov: 50 }, { pos: [-2.3, DY + 1.5, 55.4], target: [-4.1, DY + 1.25, 51.7], fov: 46 }), u, w > 0 ? 1.8 * Math.exp(-w * 4) : 0);
      di(u, T.alex + .3, () => rot('stand', 'ALEX, DIRECTO DESDE TAILANDIA')); di(u, 24.7, () => dice('Alex', 'He visto el balón desde Bangkok')); di(u, T.mati - .08, fuera);
    },
    // 8 · Mati cae del cielo en el estanque. Y no está solo
    mati(u, v) {
      const CA = T.sepia + .1, w = u - CA, y = AGUA[1] + (w < 0 ? 2 + 21 * -w : -.2 - 6 * w), Bm = A.P[MM]; Bm.clip('jump', .5); for (const [l, d] of [['L', 1], ['R', -1]]) { Bm.gira(l + ' UpperArm', [0, 0, 1], d * (1.5 + .5 * Math.sin(u * 13 + d))); Bm.gira(l + ' Thigh', [1, 0, 0], .6 * Math.sin(u * 11 + (d > 0 ? 0 : 3.1))); } nadie(); A.set(MM, { matrix: coloca(m4(), [AGUA[0], y, AGUA[2]], .4 + u * .8, 1.1 + .5 * Math.sin(u * 2), 0, [0, .9, 0], 1.08), visible: w < .15 }); K.ve(A, w < .15); A.flush(); K.ve(Mu, w < .1); muletaEnMano(K, A, Mu, [Math.sin(u * 4), Math.cos(u * 4), .3]);
      Pp.set(w, [AGUA[0], AGUA[1], AGUA[2]], 1); K.ve(Pp, w > 0); K.ve(Ti, w > .06); Ti.root.matrix = coloca(m4(), [AGUA[0], AGUA[1] - 5.2 + 3.6 * smooth(.06, .36, w), AGUA[2] - .6], .55, -.2); Ti.set({ boca: .15 + .75 * smooth(.2, .38, w), giro: 0, onda: .04, brasa: .8 }); Fu.hueco(0); sinJug(); sombra(AGUA[0], 2, AGUA[2], 10);
      cam = w < -1 ? toma(v / 2, { pos: [AGUA[0] + 4.6, y - .6, AGUA[2] + 6], target: [AGUA[0], y + 1.6, AGUA[2]], fov: 34 }, { pos: [AGUA[0] + 4, y + 1.5, AGUA[2] + 6], target: [AGUA[0], y, AGUA[2]], fov: 40 }) : K.tiembla(c_([AGUA[0] + 6.4, 2.3, AGUA[2] + 9.4], [AGUA[0], lerp(clamp(y, 1.2, 15), 1.5, smooth(-.35, 0, w)), AGUA[2]], 44), u, w > 0 ? 1.6 * Math.exp(-w * 3) : 0);
      di(u, T.mati + .35, () => rot('grito', 'MATI', 'ha venido volando. Sin avión')); di(u, CA - .5, fuera);
    },
    // 9 · Álvaro sube por la fachada
    alvaro(u, v) {
      const y = -1 + 5.2 * v + 1.35 * v * v, x = 12.4 - .35 * Math.sin(v * 2), m = coloca(m4(), [x, y, H[2] + .12 + .05 * Math.abs(Math.sin(v * 17))], PI, DER, .06 * Math.sin(v * 3)); nadie(); montado(K, A, Mo, m, y / .31, { brazo: smooth(1.1, 1.6, v), mira: 0, t: u }); A.flush(); Fu.hueco(0); sinJug(); sombra(x, y, H[2], 9);
      cam = v < 1.5 ? K.tiembla(toma(v / 1.5, { pos: [x + 3.4, .7, H[2] + 4.2], target: [x, y + 1.0, H[2] + .6], fov: 52 }, { pos: [x + 3.2, 3.2, H[2] + 4.2], target: [x, y + .8, H[2] + .6], fov: 50 }), u, .5) : K.tiembla(c_([x - 1.7, y + 3.4, H[2] + 3.5], [x, y - .1, H[2] + .5], 56, { roll: .12 }), u, .6);
      di(u, T.alvaro + .35, () => rot('quepodria', 'Álvaro', '¿el ascensor? eso es para cobardes')); di(u, T.ana - .1, fuera);
    },
    // 10 · Ana, a caballo, con la caballería de montaña. Y no, no venden galletas
    ana(u, v) {
      Fu.hueco(0); sinJug(); if (v < 1.75) { const p = [3, 0, 66]; amazona(coloca(m4(), p, 1.05), 'encabritado', .5 + v * 1.0, smooth(.2, .6, v)); K.ve(SR, true); SR.vacia(); for (let i = 0; i < NS; i++) SR.pon(i, { pos: [p[0] + (i % 2 ? 1 : -1) * (1.9 + (i >> 1) * .8), 0, p[2] - 1.4 - az(i, 2) * 2], yaw: -.4 + .5 * az(i, 3), clip: 'mira', t: u + i, data: [az(i, 1) * 2 - 1, az(i, 2) * .7, az(i, 3), 0] }); sombra(p[0], 1.4, p[2], 6); cam = toma(v / 1.75, { pos: [5.4, 1.9, 71.0], target: [3.1, 2.0, 66], fov: 42 }, { pos: [5.0, 1.8, 70.2], target: [3.0, 2.3, 66], fov: 42 }); }
      else { const w = v - 1.75, y = 1.5 + 11.5 * w, x = -12.6, zz = H[2] + .15; amazona(coloca(m4(), [x, y, zz], PI, DER), 'galope', w); K.ve(SR, true); SR.vacia(); for (let i = 0; i < NS; i++) SR.pon(i, { pos: [x, y - 2, zz], matrix: coloca(m4(), [x + (i % 2 ? 1 : -1) * (1.5 + (i % 4) * .7), y - 1.5 - (i >> 1) * 1.7 + az(i, 5), zz], PI + .1 * (az(i, 2) - .5), DER), clip: 'galopa', t: (w * 1.05 + i * .13) % SR.dur.galopa, data: [az(i, 1) * 2 - 1, az(i, 2) * .7, az(i, 3), 0] }); sombra(x, y, zz, 8); cam = K.tiembla(c_([x + 2.0, y + 3.6, zz + 4.6], [x, y - .5, zz + 1.0], 54, { roll: -.10 }), u, .5); }
      di(u, T.ana + .15, () => dice('Ana, scout', '¡Que NO vendemos galletas!')); di(u, T.ana + 1.75, () => rot('stand', 'LA CABALLERÍA DE MONTAÑA')); di(u, T.lucas - .1, fuera);
    },
    // 11 · Lucas trae el acelerador. Se lo traga todo menos el balón
    lucas(u, v) {
      const tr = v - .45; Fu.hueco(0); K.ve(Lu, true); Lu.set({ pos: [1.75, DY, 52.1], yaw: PI + .75, clip: 'pulsa', t: 1.5 + v * .8 }); K.ve(Co, true); Co.apaga(); Co.traga(tr); Co.pon(Co.aro, coloca(m4(), [H[0], H[1], H[2] + .28], 0)); gaudi({ pos: [-1.7, DY, 51.4], yaw: DER * .9, clip: 'manos', t: u }); L.push({ pos: [H[0], H[1], H[2] + 1.1], color: [1.5, 9, 14].map((c) => c * clamp(tr * 2) * (.8 + .3 * Math.sin(u * 40))), radius: 8 }); sombra(0, 24, 51.5, 5);
      mirones(u, ['run', 'jump', 'cheer2'], 3.2); cam = K.tiembla(toma(v / 2.6, { pos: [1.2, DY + 1.75, 55.8], target: [.1, DY + 1.15, 50.6], fov: 48 }, { pos: [.35, DY + 1.45, 54.4], target: [0, DY + 1.2, 50.4], fov: 42 }), u, .25 + .7 * smooth(.4, 1.6, v)); di(u, T.lucas + .2, () => rot('quepodria', 'Lucas', 'lo saca con un acelerador de partículas')); di(u, T.lucas + 1.7, () => rot('grito abajo chico2', 'TODO MENOS EL BALÓN')); di(u, T.multa - .08, fuera);
    },
    // 12 · Multa para todos
    multa(u, v) {
      Fu.hueco(0); const h = [T.multa + .84, T.multa + 1.24, T.multa + 1.52]; pavo({ pos: [.6, DY, 52], yaw: .05, clip: 'multas', t: v }); mirones(u, ['crossed', 'idle'], 1.7); K.ve(Lu, true); Lu.set({ pos: [-.9, DY, 51.5], yaw: .45, clip: 'idle', t: u }); sombra(.4, DY + .8, 51.8, 4); cam = toma(v / 2, { pos: [.35, DY + 1.05, 54.1], target: [.62, DY + .8, 51.9], fov: 40 }, { pos: [.5, DY + .98, 53.5], target: [.62, DY + .86, 51.9], fov: 38 });
      ['ALEX: APARCAR UN JACUZZI', 'ÁLVARO: MOTO POR LA FACHADA', 'ANA: 16 SARRIOS SIN CASCO'].forEach((x, i) => di(u, h[i], () => rot('stand', x))); di(u, T.silencio - .05, fuera);
    },
    // 13 · Silencio
    silencio(u, v) { calma(u); reza(u); cam = De.camaras.silencio(clamp(v / (T.suelo - T.silencio))); },
    suelo(u, v) { calma(u); reza(u); cam = De.camaras.suelo(clamp(v / (T.piedra - T.suelo))); },
    piedra(u, v) { calma(u); reza(u); cam = De.camaras.piedra(clamp(v / (T.manos - T.piedra))); },
    manos(u, v) { calma(u); const m = reza(u), k = smooth(0, 1, v / (T.reza - T.manos)); cam = c_([m[0] + lerp(.36, .29, k), m[1] + lerp(.135, .10, k), m[2] - lerp(.24, .19, k)], [m[0] - .01, m[1] - .025, m[2]], lerp(35, 33, k), { focus: lerp(.45, .36, k), aperture: .012 }); },
    reza(u, v) { calma(u); reza(u); cam = De.camaras.reza(clamp(v / (T.puerta - T.reza))); },
    // 14 · Los coches de choque entran en fila y en silencio, por no molestar… hasta que a uno se le escapa el claxon
    puerta(u, v) {
      const w = u - T.claxon, c1 = 2.6, x = fila(3, 9);
      calma(u); De.abre(clamp((v - .1) / 3.4)); coches(u, -1); if (u > T.puerta + 2.85 && u < T.puerta + 3.2) { const q = fila(0, v); L.push({ pos: [q[0], 2.6, q[2]], color: [40, 52, 80].map((c) => c * Math.exp(-(u - T.puerta - 2.85) * 14)), radius: 7 }); }      // chispa tímida de la pértiga, con su chasquido
     
      cam = v < c1 ? toma(v / c1, { pos: [.9, 1.0, 33.5], target: [0, 2.3, 48], fov: 44 }, { pos: [.6, .9, 35], target: [0, 1.8, 48], fov: 44 }) : w < 0 ? toma((v - c1) / (T.claxon - T.puerta - c1), { pos: [-3.7, .75, 40.5], target: [0, .95, 45.6], fov: 46 }, { pos: [-3.5, .7, 38.2], target: [0, .9, 42.6], fov: 46 }) : c_([x[0] - 1.15, 1.35, x[2] - 2.1 + .1 * smooth(0, 1.2, w)], [x[0] + .02, 1.34, x[2] + .1], 44); post.exposure *= lerp(1, .42, smooth(c1 - 1.4, c1 + .4, v));
      if (w > 0 && w < .3) cam = K.tiembla(cam, u, .5); di(u, T.claxon, () => rot('bocata', '¡MEEEC!')); di(u, T.claxon + .55, () => dice('El de los choques', 'perdón')); di(u, T.choques - .05, fuera);
    },
    choques(u, v) {
      De.abre(1); De.feria(smooth(0, .5, v)); coches(u, v); golpeA(u); cam = K.tiembla(toma(v / 3.2, { pos: [2.6, 1.0, 21.5], target: [0, 1.6, 40], fov: 54 }, { pos: [-1.4, 1.5, 18.5], target: [0, 1.4, 30], fov: 56 }), u, 1.4 * Math.exp(-v * 3) + golpe(u));
      di(u, T.choques + .1, () => rot('grito rojo abajo tiembla', '¡CHOQUES!', 'otro viaje, otro viaje')); di(u, T.cemento - .08, fuera);
    },
    // 15 · Marchando el cemento
    cemento(u, v) { De.abre(1); De.feria(1); coches(u, v + 3.2, 1); portadores([0, 0, lerp(24, 26.6, v / 2.6)], 0, 4.4 + v); L.push({ pos: [0, 4.4, 31], color: [44, 34, 24], radius: 14 }); cam = toma(v / 2.6, { pos: [-3.6, 2.7, 29.6], target: [0, 1.5, 24.4], fov: 46 }, { pos: [3.4, 2.9, 31.0], target: [0, 1.5, 26.4], fov: 46 }); di(u, T.cemento + .2, () => rot('stand', 'CEMENTO A DOMICILIO')); di(u, T.flotador - .08, fuera); },
    // 16 · El del flotador, en tirolina
    flotador(u, v) {
      De.abre(1); De.feria(1); const c1 = 1.5, c2 = 2.3, a = [-1.5, 21, -2], b = [2.4, 1.5, 27], d = [-5.5, 1.0, 31]; let p, cab = 0, giro = Math.atan2(b[0] - a[0], b[2] - a[2]); if (v < c1) { const k = Math.pow(v / c1, 1.35); p = lerp3(a, b, k); p[1] -= 1.6 * Math.sin(k * PI); cab = -.35 + .25 * Math.sin(v * 9); } else { const k = clamp((v - c1) / (c2 - c1)), z = Math.max(0, v - c2); p = lerp3(b, d, k); p[1] = lerp(b[1], .35, k) + 3.0 * 4 * k * (1 - k) * .6 + .5 * Math.abs(Math.sin(z * 9)) * Math.exp(-z * 5); cab = -1.4 * smooth(0, .3, k) - 5.1 * k; giro += 3 * k; }
      X.gags?.libre?.((g) => flota(g, coloca(m4(), p, giro, cab, 0, [0, .9, 0], 1), v < c1 ? 'viva' : 'vuela', u)); coches(u, v + 5.8, 1); golpeA(u); L.push({ pos: [p[0], p[1] + 2.2, p[2] + 2.5], color: [26, 20, 18], radius: 12 });
      cam = K.tiembla(v < c1 ? c_([p[0] + lerp(2.6, 3.6, v / c1), Math.max(1.1, p[1] - lerp(.4, 1.2, v / c1)), p[2] + lerp(4.2, 7.4, v / c1)], [p[0], p[1] + .75, p[2]], 46) : c_([5.5, 1.3, 35.6], [lerp(b[0], -1.6, smooth(c1, c2, v)), 1.4, 29], 50), u, .3 + golpe(u)); di(u, T.flotador + .15, () => rot('bocata', '¡PAAAASO!')); di(u, T.flotador + 1.55, fuera);
    },
    // 17 · Tira y afloja
    tira(u, v) {
      const tt = u, e = .10 * Math.sin(v * 2.6) + .04 * Math.sin(v * 9), si = (i) => .30 + .14 * Math.sin(v * 5.2 + i * .5); cuerda(u, e, si, tt); if (v < 2.7) sombra(2.4, DY + 1, 51.6, 7); else sombra(-.4, DY + 1, 51.5, 5); const f = v > .5 ? .12 + .35 * smooth(3, 5.8, v) : 0; Fu.crac(0);
      cam = K.tiembla(v < 2.6 ? toma(v / 2.6, { pos: [7.8, DY + 2.5, 59.5], target: [2.6, DY + .9, 51.6], fov: 46 }, { pos: [-1.6, DY + 1.9, 58.4], target: [1.6, DY + .95, 51.6], fov: 48 }) : v < 4.3 ? toma((v - 2.6) / 1.7, { pos: [.9, DY + 1.35, 53.5], target: [-.2, DY + 1.2, 50.5], fov: 40 }, { pos: [.6, DY + 1.3, 52.7], target: [0, DY + 1.2, 50.3], fov: 36 }) : toma((v - 4.3) / 1.7, { pos: [-3.4, DY + 1.5, 55.8], target: [1.2, DY + 1.0, 51.4], fov: 50 }, { pos: [-2.4, DY + 1.4, 55.4], target: [1.2, DY + 1.0, 51.4], fov: 46 }), u, f);
      di(u, T.tira + .5, () => dice('Gaudí', '¡NO SE TOCA!')); di(u, T.tira + 2.7, () => rot('grito abajo chico2', '¡TIRAD!')); di(u, T.tira + 4.05, fuera); di(u, T.tira + 4.4, () => dice('El pavo', 'Esto se va a mover y yo no he firmado nada')); di(u, T.para - .1, fuera);
    },
    para(u, v) { parado(u, u - T.para); },
    // 19 · Vuelve el tiempo. Y se oye un crac
    listo(u, v) {
      Fu.hueco(1); Fu.crac(0); const f = smooth(0, .35, v); caidos(u, f, v); mati([.35, DY, 52.35], .15, (B) => { B.alcanza('R', [-.26, 1.42, .34], [-1, -.3, -.2]); return B; }, [.03, 1, .05], u); bola(dedos(), .4); gaudi({ pos: [-1.5, DY, 51.4], yaw: DER * .8, clip: 'vacio', t: v }); pavo({ pos: [-2.7, DY, 51.8], yaw: 1.1, clip: 'mira', t: u }); sombra(.4, DY + 1, 51.8, 5); cam = toma(v / 1.2, { pos: [.1, DY + 1.5, 55.6], target: [.3, DY + 1.1, 51.5], fov: 48 }, { pos: [.1, DY + 1.45, 54.6], target: [.1, DY + 1.2, 51.3], fov: 44 });
    },
    crac(u, v) { Fu.hueco(1); Fu.crac(smooth(0, .7, v)); sinJug(); nadie(); Tp.set(v); K.ve(Tp, true); sombra(0, 24, 50.6, 5); cam = K.tiembla(toma(v / .8, { pos: [.5, H[1] + .15, H[2] + 1.6], target: [0, H[1], H[2]], fov: 44 }, { pos: [1.0, H[1] + .3, H[2] + 6.6], target: [0, H[1] + .2, H[2]], fov: 50 }), u, 1.4 * Math.exp(-v * 3) + .4); di(u, T.crac + .05, () => rot('bocata', 'crac')); di(u, T.pinball - .03, fuera); },
    // 20 · Pinball
    pinball(u, v) {
      const [p, k] = pinball(u), w = k ? u - TT[k] : 9; Fu.hueco(1); Fu.crac(1); sinJug(); nadie(); K.ve(Bg, true); Bg.spin(p, [.4, .3, 1], v * 11); sombra(0, 70, 0, 130); const h = PT[k]; if (k) L.push({ pos: [h[0], h[1], h[2] + 7], color: [[2600, 1500, 200], [2600, 260, 420], [240, 1300, 2600]][k % 3].map((c) => c * 2.2 * Math.exp(-w * 5)), radius: 70 }); post.flash[3] = .12 * Math.exp(-w * 10); Fu.luz(1 + 2.2 * Math.exp(-w * 6));
      cam = K.tiembla(toma(v / 4, { pos: [40, 62, 178], target: [p[0] * .5, 60 + p[1] * .3, 0], fov: 50 }, { pos: [-38, 88, 150], target: [p[0] * .6, 50 + p[1] * .42, 0], fov: 50 }), u, .8 * Math.exp(-w * 7), 0);
      REBOTES.forEach((m, i) => di(u, m, () => { if (!puntos) puntos = K.rotulo('puntos', 'BASÍLICA PINBALL', '0'); puntos.lastChild.textContent = ((i + 1) * (i + 2) * 720).toLocaleString('es-ES'); })); di(u, T.pinball + 3.7, () => rot('grito tiembla abajo', '¡BOLA EXTRA!')); di(u, T.boton - .05, () => { fuera(); K.quita(puntos); puntos = null; });
    },
    // 21 · Alguien tenía que tocar el botón
    boton(u, v) {
      const ap = smooth(-.3, .2, v), baja = smooth(.24, .36, v), bp = [-2, DY, 52.4], g = (x, y, z) => [bp[0] + z, bp[1] + y, bp[2] - x]; const B = A.P[AA]; B.clip('idle', u); B.gira('Spine1', [1, 0, 0], .10 * ap).gira('Head', [1, 0, 0], .22 * ap * (1 - smooth(.7, .9, v))); B.alcanza('R', [lerp(-.28, -.30, ap), lerp(.95, 1.16 - .11 * baja, ap), lerp(.15, .50, ap)], [-1, -.3, -.4]); A.set(MM, { visible: false }); A.set(AA, { pos: g(.35, 0, -.55), yaw: DER }); K.ve(A, true); A.flush(); K.ve(Bo, true); Bo.root.pos = bp; Bo.root.rot = [0, DER, 0]; Bo.root.dirty = true; Bo.set(baja);
      Fu.hueco(1); Fu.crac(1); sinJug(); sombra(bp[0], DY + 1, bp[2], 4); cam = K.tiembla(toma(v / 1.6, { pos: g(-1.3, 1.45, 3.1), target: g(.1, 1.1, -.1), fov: 40 }, { pos: g(-.8, 1.3, 2.2), target: g(.1, 1.12, -.2), fov: 38 }), u, 1.6 * smooth(.5, 1.3, v)); di(u, T.boton + .8, () => rot('quepodria', 'Álvaro', 'uy')); di(u, T.boton + 1.3, fuera);
    },
    // 22 · Despega
    despega(u, v) {
      const w = v - .5, y = subida(w); Fu.hueco(1); Fu.crac(1); sinJug(); nadie(); Fu.enciende(smooth(-.5, .3, w)); Fu.entera.pos = [Math.sin(u * 61) * .06, y, Math.cos(u * 53) * .06]; Fu.entera.dirty = true; sombra(0, 60 + y, 0, 140); post.flash[3] = .35 * Math.exp(-Math.max(0, w) * 4);
      cam = v < 2.3 ? K.tiembla(toma(v / 2.3, { pos: [72, 46, 190], target: [0, 62, 0], fov: 54 }, { pos: [60, 58, 206], target: [0, 62 + y * .8, 0], fov: 58 }), u, 1.6 * smooth(.2, .8, v)) : K.tiembla(toma((v - 2.3) / 2.1, { pos: [-120, 66, 205], target: [0, 62 + y * .8, 0], fov: 58 }, { pos: [-132, 84, 226], target: [0, 60 + y * .86, 0], fov: 60 }), u, 1.4);
      di(u, T.despega + .35, () => rot('grito rojo abajo tiembla', '¡DESPEGA!')); di(u, T.despega + 2.5, () => rot('stand', 'LICENCIA DE VUELO: PENDIENTE')); di(u, T.cae - .1, fuera);
    },
    // 23 · El balón vuelve a casa
    cae(u, v) { const p = [39, lerp(36, .5, Math.pow(clamp(v / 1.6), 1.6)), 0]; bola(p, v * 14); vuelta(u); cam = toma(v / 1.6, { pos: [33.5, 1.0, 4.2], target: [39.5, 26, 0], fov: 56 }, { pos: [33.5, 1.2, 4.2], target: [40, 3, 0], fov: 50 }); E.shadowFocus.c = [38, 1, 0]; E.shadowFocus.r = 8; di(u, T.cae + .3, () => rot('stand', 'MIENTRAS TANTO, EN EL PENALTI')); di(u, T.aterriza - .06, fuera); },
    // 24 · Y la basílica también
    aterriza(u, v) {
      const TL = 1.05, w = v - TL, y = w < 0 ? 96 * Math.pow(-w / TL, 1.5) : 0, la = w > 0 ? .05 * Math.exp(-Math.max(0, v - 1.58) * 2.2) * Math.sin(Math.max(0, v - .6) * 5) : 0; vuelta(u); ponCasa(y, la); Fu.hueco(1); Fu.crac(1); Fu.enciende(1 - smooth(-.1, .5, w)); K.ve(Pm, w > 0); Pm.set(w, [POSADA[0] - 34, 2, 0], 1); E.shadowFocus.c = [38, 1, 0]; E.shadowFocus.r = 14; bola([39, .11 + (v < .5 ? 1.4 * v : 0), 0], v);
      cam = K.tiembla(toma(v / 2.4, { pos: [6, 2.6, 9], target: [90, 52, 0], fov: 66 }, { pos: [9, 2.2, 7.5], target: [90, 50, 0], fov: 64 }), u, w > 0 ? 3 * Math.exp(-w * 2) : .4); di(u, T.aterriza + TL + .1, () => rot('grito abajo chico2', 'HA APARCADO', 'en doble fila')); di(u, T.chilena - .06, fuera);
    },
    // 25 · La chilena de Gaudí
    chilena(u, v) {
      const g = u - T.chilena - 1.18, gp = [43.36, 2.34, -.11]; vuelta(u); ponCasa(0); gaudi({ pos: [43, 0, 0], yaw: -DER, clip: 'chilena', t: Math.max(0, u - T.chilena - .26) }); bola(remate(g, gp), g * 24, [.1, .2, 1]); E.shadowFocus.c = [44, 1, 0]; E.shadowFocus.r = 6; cam = K.tiembla(toma(v / 1.6, { pos: [37.6, .75, 2.6], target: [43.6, 2.3, -.1], fov: 52 }, { pos: [38.8, .6, 2.1], target: [44, 2.4, -.1], fov: 54 }), u, 1.6 * Math.exp(-Math.abs(g) * 6)); post.flash[3] = .3 * Math.exp(-Math.abs(g) * 14);
    },
    gol(u, v) {
      const g = u - T.chilena - 1.18; vuelta(u, 1); ponCasa(0); bola(remate(g, [43.36, 2.34, -.11]), Math.min(g, .5) * 24); gaudi({ pos: [44.6, 0, 1.6], yaw: -.5, clip: 'rodillas', t: Math.max(0, v - .1) }); E.shadowFocus.c = [45, 1, 1]; E.shadowFocus.r = 7; di(u, T.gol + .03, () => { X.campo?.goals?.[1]?.hit([53.6, 1.5, -1.5], t0 + u, { power: 1, dir: [1, .05, -.1] }); rot('grito', '¡GOOOOL!', 'de Antoni Gaudí, 174 años'); }); S.hype = 1; cam = toma(v / 2, { pos: [38.4, .9, 3.4], target: [48, 4.6, 0], fov: 60 }, { pos: [36.6, .8, 3.8], target: [48, 7.4, 0], fov: 60 }); di(u, T.anulado - .04, fuera);
    },
    // 26 · Anulado
    anulado(u, v) {
      vuelta(u, 2); ponCasa(0); const k = v < 1.05; pavo({ pos: [42.4, 0, 3.2], yaw: -DER + .1, clip: k ? 'frena' : 'tarjeta', t: k ? v : v - 1.05 }); gaudi({ pos: [43.8, 0, 1.4], yaw: -DER + .5, clip: 'protesta', t: v }); bola([53.4, .11, -1.4]); E.shadowFocus.c = [43, .8, 2.6]; E.shadowFocus.r = 4; cam = k ? toma(v, { pos: [39.2, .7, 3.7], target: [42.6, 1.35, 2.9], fov: 52 }, { pos: [39.6, .7, 3.6], target: [42.6, 1.3, 2.9], fov: 52 }) : toma((v - 1.05) / 1.3, { pos: [40.0, .5, 3.5], target: [42.6, 1.5, 2.9], fov: 58 }, { pos: [40.3, .5, 3.4], target: [42.6, 1.45, 2.9], fov: 56 });
      di(u, T.anulado + .1, () => rot('revision', 'VAR · posible jugador sin casco')); di(u, T.anulado + 1.1, () => rot('grito rojo abajo', 'ANULADO', 'remató sin casco de obra')); di(u, T.cartel - .05, fuera);
    },
    // 27 · Y la obra, claro, sigue
    cartel(u, v) {
      ponCasa(0); const x = 43, z = 0, n = CINCEL.filter((m) => u >= m).length; jugadores((i) => ({ pos: [x + 4 + (i % 3), 0, (i - (K.n - 1) / 2) * 1.9 + (i >= K.n / 2 ? 2.6 : -2.6)], yaw: -DER, clip: ['crossed', 'idle'][i % 2], t: u + i })); Ca.visible = true; Ca.matrix = coloca(m4(), [x, 0, z], -DER); Ca.dirty = true; Ca.pinta(n); pavo({ pos: [x - .5, 0, z + 1.5], yaw: -DER - .35, clip: v < 2.55 ? 'mira' : 'hincha', t: v < 2.55 ? u : v - 2.55 + .98 - .06 }); gaudi({ pos: [x - .4, 0, z - 1.6], yaw: -DER + .3, clip: 'llora', t: v }); E.shadowFocus.c = [x, 1, z]; E.shadowFocus.r = 5; L.push({ pos: [x - 3.4, 3, z + 1.5], color: [22, 17, 12], radius: 10 });
      cam = K.tiembla(toma(v / 2.8, { pos: [x - 6.6, .7, z + .5], target: [x + 10, 9.5, z], fov: 62 }, { pos: [x - 3.9, .95, z + .2], target: [x + 4, 3.4, z], fov: 58 }), u, CINCEL.reduce((a, m) => a + (u >= m ? .35 * Math.exp(-(u - m) * 12) : 0), 0)); E.post.black = smooth(T.dur - .22, T.dur - .04, u);
    },
  };
  // el cartel del final, que se escribe a golpes de cincel
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640; const gx = cv.getContext('2d'), tx = E.tex(cv, { wrap: 'clamp' }), Ca = E.group(); let hechas = -1; Ca.visible = false;
  const Te = Ge.cartel('OBRA TERMINADA', { postes: false }); Te.root.visible = false; root.add(Te.root);
  { const { box, card, merge, transform } = await import('../engine/shapes.js'), { trs } = await import('../engine/math.js'), t = (g, p) => transform(g, trs(m4(), p, [0, 0, 0], 1)); Ca.add(E.obj({ geo: merge([t(box(2.1, 1.32, .06), [0, 1.42, 0]), t(box(.09, 2.1, .09), [-.8, 1.0, -.07]), t(box(.09, 2.1, .09), [.8, 1.0, -.07])]), mat: E.mat({ name: 'madera del cartel', surf: 'void surf(inout Surface s){ float k=noise(vec3(vOP.x*4.,vOP.y*42.,vOP.z*20.)); s.albedo=vec3(.30,.19,.10)*(.6+.7*k); s.rough=.8; s.ao=1.; }' }), static: false }), E.obj({ geo: t(card(2.0, 1.25), [0, 1.42, .034]), mat: E.mat({ name: 'cartel de obra', uniforms: { uT: tx }, surf: 'void surf(inout Surface s){ vec3 c=texture(uT,vUV).rgb; s.albedo=c*(.86+.2*noise(vOP*30.)); s.rough=.6; s.ao=1.; }' }), static: false })); root.add(Ca); }
  Ca.pinta = (n) => { if (n === hechas) return; hechas = n; gx.fillStyle = '#f1ead8'; gx.fillRect(0, 0, 1024, 640); gx.fillStyle = '#b3201a'; gx.fillRect(0, 0, 1024, 118); gx.textAlign = 'center'; gx.textBaseline = 'middle'; gx.fillStyle = '#fff'; gx.font = '400 78px Anton, Impact, sans-serif'; gx.fillText(n ? 'OBRA SIN TERMINAR' : 'OBRA TERMINADA', 512, 64, 940); gx.fillStyle = '#1b1512'; const W = ['FALTAN', '144', 'AÑOS', 'MÁS', '(APROX.)']; gx.font = '400 128px Anton, Impact, sans-serif'; if (n > 0) gx.fillText(W[0], 512, 212); gx.font = '400 214px Anton, Impact, sans-serif'; if (n > 1) gx.fillText(W[1], 512, 374); gx.font = '400 110px Anton, Impact, sans-serif'; gx.fillText([n > 2 ? W[2] : '', n > 3 ? W[3] : ''].join(' ').trim(), 512, 530); gx.font = '400 44px Anton, Impact, sans-serif'; if (n > 4) gx.fillText(W[4], 512, 608); tx.update ? tx.update(cv) : tx.set?.(cv); };

  // ---- piezas de plano ----
  // golpes de los coches: temblor, chispa y polvo
  function golpe(u) { return CHOQUES.reduce((a, m) => a + (u >= m ? 1.8 * Math.exp(-(u - m) * 6) : 0), 0); }
  function golpeA(u) { for (const m of CHOQUES) if (u >= m && u < m + .5) L.push({ pos: [Math.sin(m * 9) * 2.6, 1.2, 29 + Math.cos(m * 7) * 3], color: [60, 44, 16].map((c) => c * Math.exp(-(u - m) * 9)), radius: 12 }); }
  // la calma de dentro: la luz de las vidrieras camina despacio por la piedra
  function calma(u) { De.calma(clamp((u - T.silencio) / (T.puerta - T.silencio))); }
  // quien reza: sola, en su banco, y ya no está cuando se abre la puerta. Ninguna broma va con ella
  function reza(u) { K.ve(Re, true); Re.set({ pos: [-2.4, 0, 13], yaw: PI, t: u - T.silencio, visible: true }); Re.update(); return Re.manos; }
  // la fila de coches al entrar: de puntillas, uno detrás de otro, y todos clavados en cuanto suena el claxon; `s`: segundos desde que se abre la puerta
  function fila(i, s) { const q = clamp((s - 1.5) / (T.claxon - T.puerta - 1.5)), z = 50.5 + i * 2.25 - 13.2 * (q * .85 + .15 * q * q); return [.10 * Math.sin(z * .9 + i), 0, z]; }
  // seis coches: primero en fila (w < 0) y, cuando empieza la feria, vueltas y golpes por la nave; `lejos` los abre para dejar sitio en el centro
  function coches(u, w, lejos = 0) {
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1, d = Math.max(0, w), e = smooth(0, 1.3 + i * .12, d), a = d * (1.15 + .1 * i) * s + i * 1.05, R = 4.6 + lejos * 2.2 + (i % 3) * .9, f = fila(i, u - T.puerta), x = lerp(f[0], Math.sin(a) * R, e), z = lerp(f[2], 28 + Math.cos(a) * R * .9, e);
      const pita = i === 3 && u >= T.claxon ? Math.exp(-(u - T.claxon) * 7) * Math.abs(Math.sin((u - T.claxon) * 24)) : 0, freno = u >= T.claxon ? .05 * Math.exp(-(u - T.claxon) * 6) * Math.sin((u - T.claxon) * 22) : 0, ch = CHOQUES.reduce((q, m) => q + (u >= m && (i + Math.round(m * 10)) % 3 === 0 ? Math.exp(-(u - m) * 5) * Math.cos((u - m) * 20) : 0), 0);
      Ot.choque(i, [x, .07 * pita + .22 * Math.abs(ch), z], lerp(PI, a + (s > 0 ? DER : -DER), e) + .5 * ch, 1, .16 * ch + freno, .10 * ch);
    }
  }
  // todos tirando de la soga por un lado; Gaudí, por el otro
  function cuerda(u, e, si, tt) {
    Fu.hueco(0); K.ve(Co, true); Co.apaga(); Co.pon(Co.soga, coloca(m4(), [e * .25, 0, 0])); gaudi({ matrix: coloca(m4(), [-1.25 + e * .5, DY, Z - .5], DER, .12 + e), clip: 'tira', t: tt }); pavo({ pos: [-3.6, DY, 51.7], yaw: 1.2, clip: 'apunta', t: tt % DP.apunta });
    const lado = (i) => [1.5 + i * .74 + e * .6, DY, Z - .55 + (i % 2 ? .24 : -.24)]; nadie(); const B = A.P[AA]; B.clip('idle', tt); for (const l of ['L', 'R']) B.alcanza(l, [l === 'L' ? .10 : -.10, 1.12, l === 'L' ? .55 : .36], [l === 'L' ? 1 : -1, -.5, -.2]).puño(l); A.set(AA, { matrix: coloca(m4(), lado(0), -DER, si(0)) }); K.ve(A, true); A.flush();
    K.ve(Lu, true); Lu.set({ matrix: coloca(m4(), lado(1), -DER, si(1)), clip: 'idle', t: tt, posa: (P_) => { for (const l of ['L', 'R']) P_.alcanza(l, [l === 'L' ? .10 : -.10, 1.10, l === 'L' ? .5 : .32], [l === 'L' ? 1 : -1, -.5, -.2]); } }); K.ve(An, true); An.set({ matrix: coloca(m4(), lado(2), -DER, si(2)), clip: 'idle', t: tt, posa: (P_) => { for (const l of ['L', 'R']) P_.alcanza(l, [l === 'L' ? .10 : -.10, 1.10, l === 'L' ? .5 : .32], [l === 'L' ? 1 : -1, -.5, -.2]); } });
    const nj = Math.min(KN, 5); jugadores((i) => ({ matrix: coloca(m4(), lado(3 + i), -DER, si(3 + i)), clip: 'lift', t: .55 + .05 * Math.sin(tt * 5 + i) }), nj);
    K.ve(Al, true); Al.set(coloca(m4(), [-6.4, DY, Z + .15], .7), { clip: 'grita2', t: tt, agita: .12, yaw: .4 });
  }
  const dedos = () => { const h = A.hueso(MM, 'R Finger1'); return [h[12] + .02, h[13] + .10, h[14] + .03]; };
  // el tiempo se para y Mati lo saca con dos dedos
  function parado(u, v) {
    const TP = .3, ti = T.para + Math.min(v, TP), k = smooth(0, .3, v), vv = ti - T.tira, e = .10 * Math.sin(vv * 2.6) + .04 * Math.sin(vv * 9); cuerda(ti, e, (i) => .30 + .14 * Math.sin(vv * 5.2 + i * .5), ti); K.ve(Al, true);
    const plop = v - 3.31, lle = 2.1, anda = v > .5 && v < lle, xM = lerp(8.4, .42, clamp((v - .5) / (lle - .5))), zM = Z + .85 - 1.15 * smooth(lle - .5, lle, v), g = smooth(2.3, 2.95, v), s = smooth(3.31, 3.75, v), mir = smooth(3.7, 4.1, v), yaw = anda ? -DER : lerp(-DER, PI * .97, smooth(2.05, 2.5, v)) - lerp(0, PI * .85, mir), B = A.P[MM];
    if (anda) { B.clip('walk2', v * 1.3); B.alcanza('L', [.36, .95, .20 + .16 * Math.sin(v * 5.4)], [.6, -.1, -.8]).puño('L'); } else { plantado(A, u); B.alcanza('R', [lerp(-.28, lerp(.30, -.26, s), g), lerp(.95, lerp(1.2, 1.42, s), g), lerp(.15, lerp(.72, .34, s), g)], [-1, -.4, -.2]); }
    A.set(MM, { pos: [xM, DY, anda ? Z + .85 : lerp(zM, 51.02, g * (1 - s * .6))], yaw }); K.ve(Mu, true); A.flush(); muletaEnMano(K, A, Mu, anda ? [-.22 * Math.sin(v * 5.4), 1, .05] : [.03, 1, .05]); Fu.hueco(plop > 0 ? 1 : 0); if (plop > 0) bola(lerp3([H[0], H[1], H[2] + .12], dedos(), smooth(0, .3, plop)), .4);
    const inv = Math.exp(-Math.abs(v - .12) * 9); post.sat = lerp(post.sat ?? 1, .22, k); post.tint = [lerp(1, .93, k), lerp(1, .97, k), lerp(1.02, 1.2, k)]; post.ca = .0012 + .012 * inv; post.flash[3] = .6 * inv; sombra(.8, DY + 1, 51.7, 6);
    cam = v < .55 ? toma(v / .55, { pos: [-2.4, DY + 1.4, 55.4], target: [1.2, DY + 1.0, 51.4], fov: 46 }, { pos: [-1.4, DY + 1.4, 56], target: [2.2, DY + 1.0, 51.4], fov: 48 }) : v < 2.3 ? c_([xM + .4, DY + 1.35, 56.6], [xM - .5, DY + 1.05, 51.6], 46) : toma((v - 2.3) / 1.5, { pos: [1.75, DY + 1.45, 52.9], target: [.15, DY + 1.25, 50.6], fov: 42 }, { pos: [1.5, DY + 1.5, 53.6], target: [.25, DY + 1.32, 51.0], fov: 40 });
    di(u, T.para + .05, () => rot('grito', '¡ZA WARUDO!')); di(u, T.para + 1.3, fuera); di(u, T.para + 2.35, () => dice('Mati', 'A ver…')); di(u, T.para + 3.1, fuera); di(u, T.para + 3.34, () => rot('bocata', 'plop')); di(u, T.para + 4.17, () => dice('Mati', 'Listo')); di(u, T.listo - .05, fuera);
  }
  // al soltarse la soga, todos de culo
  function caidos(u, f, v) {
    const c = (i) => { const q = clamp((v - i * .04) / .42), a = q * q * 1.5 + (q >= 1 ? .08 * Math.exp(-(v - i * .04 - .42) * 7) * Math.sin(v * 30) : 0); return coloca(m4(), [1.7 + i * .8 + .3 * f, DY + .06 * f, Z + .1 + (i % 2 ? .5 : -.2)], -DER, a, 0, [0, 0, -.1]); }; jugadores((i) => ({ matrix: c(i + 1), clip: 'jump', t: .3 }), Math.min(KN, 6)); K.ve(Lu, true); Lu.set({ matrix: c(0), clip: 'idle', t: u });
  }
  // el equipo, de vuelta y sin aliento, a este lado del penalti
  function vuelta(u, modo = 0) { const cl = [['idle', 'clap'], ['cheer1', 'cheer3', 'cheer4', 'cheer2'], ['crossed', 'idle']][modo]; jugadores((i) => ({ pos: [35.5 - (i % 3) * 1.4 + (modo === 1 ? 1.5 : 0), 0, (i - (K.n - 1) / 2) * 1.7 + (i >= K.n / 2 ? 2.2 : -2.2)], yaw: DER + (az(i, 4) - .5) * .5, clip: cl[i % cl.length], t: u + i })); }
  function remate(g, p) { return g < 0 ? [p[0] + 3.4 * g * .6 * -1 * -1, p[1] - 5.2 * g - 4.9 * g * g, p[2] + 1.2 * g] : g < .47 ? [p[0] + 21.5 * g, p[1] - 1.7 * g, p[2] - 3 * g] : [53.5, Math.max(.11, 1.5 - 4.9 * (g - .47) ** 2), -1.5]; }

  const RELLENO = { obra: .8, alex: .7, mati: 1.3, alvaro: .8, ana: .9, lucas: .4, multa: .8, tira: .55, para: .6, listo: .6, boton: .8 };
  const EN = { chut: 'campo', vuelo: 'campo', saco: 'campo', cae: 'campo', aterriza: 'campo', chilena: 'campo', gol: 'campo', anulado: 'campo', cartel: 'campo', silencio: 'dentro', suelo: 'dentro', piedra: 'dentro', manos: 'dentro', reza: 'dentro', puerta: 'dentro', choques: 'dentro', cemento: 'dentro', flotador: 'dentro', basta: 'dentro', mudra: 'dentro', esfera: 'dentro', dominio: 'dentro', jacuzzi: 'dentro', fiesta: 'dentro', visita: 'dentro', drop: 'dentro', enchufe: 'dentro' };
  let CUAL = []; const cual = (u) => CUAL.findLast(([, a]) => u >= a) || CUAL[0];
  // ---- las piezas de fuera: cada una trae sus planos y manda en ellos. Contrato en docs/SAGRADA-PIEZAS.md ----
  const D = { E, M, S, X, K, T, SITIO, H, DY, Z, AGUA, NS, KN, q, low, url: o.url, MM, AA, az, Fu, De, Ge, G, P, DG, DP, A, Mu, Mo, Ti, Lu, An, Al, C, SR, Dp, Ot, Bo, Ba, Bg, Co, Pp, Pm, Hu, Tp,
    di, fuera, rot, dice, c_, toma, relleno, mati, sinJug, jugadores, bola, gaudi, pavo, portadores, amazona, nadie, sombra, mirones, flota, coches, golpeA, golpe, cuerda, parado, caidos, dedos,
    get L() { return L; }, get foco() { return foco; }, get post() { return post; }, get cam() { return cam; }, set cam(c) { cam = c; } };
  const piezas = []; for (const [n, f] of [['jojo', crearJojo], ['dominio', crearDominio], ['rave', crearRave]]) { await E.turno(); const p = await f(D); D[n] = p; piezas.push(p); Object.assign(PLANOS, p.planos); Object.assign(EN, p.en); for (const k in p.planos) delete RELLENO[k]; Object.assign(RELLENO, p.relleno); }
  CUAL = Object.entries(T).filter(([k]) => PLANOS[k]);
  function luces(W) { const K_ = W.look; E.lights = foco.length ? [...K_.lights, ...foco].slice(0, 8) : K_.lights; E.points = [...K_.points, ...L].slice(-8); E.halos = K_.halos || VACIO; E.ambient = K_.ambient; E.envSpec = K_.envSpec; E.envDiff = K_.envDiff; E.clear = K_.clear; E.shadowFocus = K_.shadowFocus; }

  // reflejos de los dos mundos nuevos y estreno sin parón: todo se dibuja una vez, en un píxel, con el partido aún en pantalla
  root.visible = false; E.scene.add(root);
  { const g = { env: E.env, lights: E.lights, points: E.points, halos: E.halos, ambient: E.ambient, envSpec: E.envSpec, envDiff: E.envDiff, clear: E.clear, shadowFocus: E.shadowFocus, fog: copia(E.fog) }, vis = E.scene.children.map((n) => [n, n.visible]), hijos = root.children.map((n) => [n, n.visible]); await E.compilaPoco({ children: [Fu, De, Ge, Ba, Pp].map((x) => x.root || x) }, 6);
    for (const [n] of vis) n.visible = n === root; for (const [k, W] of [['fuera', Fu], ['dentro', De]]) { for (const [n] of hijos) n.visible = n === W.root; W.update(0, 0); L = []; foco = []; luces(W); Object.assign(E.fog, copia(W.look.fog)); E.setEnv('studio'); E.captureEnv(W.look.capture || W.captura, 'sagrada ' + k); } for (const [n, v] of [...vis, ...hijos]) n.visible = v; Object.assign(E, g, { fog: E.fog }); Object.assign(E.fog, g.fog); E.setEnv(g.env); E.cut(); }
  // Se estrena por orden de aparición. Antes de cortar, solo lo de los primeros 20 s; el resto, con la escena ya en marcha y mucho antes de que salga (Álex llega en el 22 y la nave en el 40)
  const raiz = (x) => x.root || x, ya = [Fu, Ge, Ba, Pp].map(raiz), jo = piezas[0].piezas || [], luego = [Al, Hu, Ti, Mu, A, ...jo, Mo, An, C, SR, Lu, Co, Ot, De, Re, Dp, Pm, Tp, Bo, Bg, ...piezas.slice(1).flatMap((p) => p.piezas || [])].map(raiz), visto = new Map(), dice_ = (n, c) => c && console.debug(`[selecciones] sagrada: ${n}`, JSON.stringify(c));
  dice_('ensayo', await E.calienta(ya, { visto })); root.remove(); root.visible = true;
  const resto = [...luego, ...root.children.filter((n) => !ya.includes(n) && !luego.includes(n))];      // compilar lo que aún no sale tampoco hace esperar: va después del corte, poco a poco
  E.compilaPoco({ children: resto }, 1).then(() => E.calienta(resto, { visto, tope: 30000 })).then((c) => dice_('resto', c)).catch((e) => console.warn('[selecciones] sagrada: resto', e));

  return {
    root, dur: T.dur, sinFondo: true, corte: ['ruido', 'corte'], T, oye: son.oye, ve: son.ve,
    entra(t) {
      if (import.meta.env.DEV) window.__meme = 'sagrada';
      t0 = t; plano = zona = ''; ant = -1; cap = puntos = null; for (const p of piezas) p.entra?.(); hechas = -1; antes = { env: E.env, apagon: S.apagon, cut: S.cut, near: E.cam.near, far: E.cam.far, envSpec: E.envSpec, envDiff: E.envDiff, clear: E.clear, sf: E.shadowFocus, post: copia(E.post), fog: copia(E.fog), gags: X.gags?.root?.visible }; K.apaga(); K.tele(false); o.hud?.clear?.(); Fu.crac(0); Fu.luz(.8); De.abre(0); De.calma(0); De.feria(0); son.entra();
    },
    paso(u, dt) {
      const [p, a] = cual(u), v = u - a, z = EN[p] || 'fuera'; if (p !== plano) { const sig = plano; plano = p; fuera(); if (!(sig === 'chut' && p === 'gol')) E.cut(); mundo(z); }
      son.paso(u); L = []; foco = []; K.apaga(); Ca.visible = false; Ot.apaga(); G.set({ visible: false }); P.set({ visible: false }); nadie();
      Object.assign(E.post, copia(antes.post), NEUTRO, { flash: [1, 1, 1, 0] }); S.lights = 1; S.hype = 1;
      if (z === 'campo') { E.shadowFocus = antes.sf; M.fondo(t0 + u, dt); E.shadowFocus = { c: [...E.shadowFocus.c], r: E.shadowFocus.r }; post = E.post; Fu.luz(1.6); } else { const W = z === 'fuera' ? Fu : De; for (const n of tapados) n.visible = false; K.ve(W, true); post = copia({ sat: 1, tint: [1, 1, 1], ...W.look.post }); post.flash = [1, 1, 1, 0]; if (z === 'fuera') { Fu.luz(.8); Fu.enciende(0); Fu.crac(0); Fu.entera.pos = [0, 0, 0]; Fu.entera.dirty = true; } else { sinJug(); De.abre(0); calma(u); De.feria(0); } }
      E.post.shutter = dt > 0 ? clamp(.0085 / dt, .04, .6) : .5; if (X.gags) { X.gags.root.visible = true; X.gags.libre?.(() => {}); } if (/mati|posa|sepia|alvaro|ana|crac|pinball|boton|despega|ciudad|pam|obra|alex/.test(p)) sinJug();
      for (const x of piezas) x.antes?.(u, v, p); PLANOS[p](u, v); if (RELLENO[p]) relleno(RELLENO[p]); Fu.plano(post.filtro?.u.uK >= 1); Object.assign(E.cam, { roll: 0, focus: 0, aperture: 0 }, cam); if (Ge.root.visible) Ge.update(u, dt); if (z !== 'campo') { const W = z === 'fuera' ? Fu : De; W.update(u, dt); Object.assign(E.post, post); luces(W); } else { if (casa.visible) Fu.update(u, dt); if (L.length || casa.visible) E.points = [...(E.points || []), ...L, ...(casa.visible ? Fu.look.points : [])].slice(-8); if (foco.length) E.lights = [...E.lights, ...foco].slice(0, 8); }
      if (SR.root.visible) SR.manda(E.cam); Ot.mira(E.cam); ant = u;
    },
    sal() {
      if (import.meta.env.DEV) window.__meme = null;
      for (const p of piezas) p.sal?.(); son.sal(); mundo('campo'); suelta(); zona = plano = ''; K.limpia(); K.tele(true); K.apaga(); S.lights = 1; S.apagon = antes.apagon; S.cut = antes.cut; E.setEnv(antes.env); Object.assign(E, { envSpec: antes.envSpec, envDiff: antes.envDiff, clear: antes.clear, shadowFocus: antes.sf }); Object.assign(E.fog, antes.fog); for (const k of Object.keys(NEUTRO)) if (!(k in antes.post)) delete E.post[k]; Object.assign(E.post, copia(antes.post)); E.post.black = 0; E.post.flash[3] = 0; E.cam.near = antes.near; E.cam.far = antes.far;
      const Y = X.jug; if (Y) { for (let j = 0; j < M.elenco.length; j++) Y.set(j, { matrix: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), scale: 1, visible: true }); Y.bodies.state.forEach((k) => { k.matrix = null; }); } if (X.gags) X.gags.root.visible = antes.gags;
    },
    dispose() { son.dispose(); },
  };
}
