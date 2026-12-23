// La gente del campamento: Ana saluda en la portada, rebusca en la mochila, abre la lata («Hilos.») y acaba tocando la guitarra en una ronda con los amigos y con todos los que la perseguían.
//   const A = await buildAcampada(E, { K, L, Ca, Ji, N, poros, url, T })     K: buildCampamento · L: buildLocuras (modelos) · Ca, Ji: caballo y rey · N: buildAna
//   → { root, luces, limpia(), escenas: { campamento, mochila, hilos, ronda } }     cada escena(u, v, R) → cámara
// Metros del fuego: x a la derecha de quien lee la portada, z hacia él. La cámara de los hilos y de la ronda está siempre por +z.
import { clamp, lerp, lerp3, smooth, easeOut, m4, trs, wobble } from '../engine/math.js';
import { buildLata } from './scout.js';
import { FUEGO, MOCHILA } from './campamento.js';
import { G, ES, C as CANCION, rebota, muelle, entre } from './reloj.js';
import { castillo, cabezon, gnomo, sillas, amigos, guitarra } from './figuras.js';

const PI = Math.PI, GR = PI / 180, NS = 7, NC = 5;
export async function buildAcampada(E, { K, L, Ca, Ji, N, poros, url, T }) {
  const root = E.group(), Am = await amigos(E, { url, T }), Ct = castillo(E, L), cab = cabezon(E, L), gno = gnomo(E, L), Si = sillas(E, L, NS), gui = guitarra(E), lata = buildLata(E, T), M = poros.manada(NC, { macho: 1, panuelo: true }), g1 = poros.gloton();
  gui.matrix = m4(); root.add(Am.root, Ct.g, cab, gno, Si.o, gui, lata.root, M.root, g1.root); const YAW = K.sitios.fuego.yaw, luz = { pos: [0, 0, 0], color: [0, 0, 0], radius: 4, on: 1 }, ORO = [2.6, 1.55, .42];
  const W = (x, h, z, o) => K.mundo([FUEGO[0] + x, K.suelo(FUEGO[0] + x, FUEGO[1] + z) + h, FUEGO[1] + z], o), ang = (g, r) => [Math.cos(g * GR) * r, -Math.sin(g * GR) * r], cara = (x, z) => YAW + Math.atan2(-x, -z);      // ang: 90 es el fondo, 0 la derecha y 180 la izquierda
  const poC = { clip: 'quieto', t: 0, clip2: null, t2: 0, blend: 0 }, poJ = { ...poC }, v3 = [0, 0, 0], r3 = [0, 0, 0];
  function rey(pos, yaw, clip, t, { cabeceo = 0, ladeo = 0, talla = .92, bota = 0 } = {}) { Ca.root.visible = Ji.root.visible = true; v3[0] = pos[0]; v3[1] = pos[1] + bota; v3[2] = pos[2]; r3[0] = cabeceo; r3[1] = yaw; r3[2] = ladeo; trs(Ca.root.matrix, v3, r3, talla); poC.clip = poJ.clip = clip; poC.t = poJ.t = t; Ca.set(poC); Ji.set(poJ); Ca.monta(Ji, talla); Ca.root.dirty = Ji.root.dirty = true; }
  const pon = (g, pos, yaw, talla, { ladeo = 0, cabeceo = 0, bota = 0, aplasta = 0 } = {}) => { g.visible = true; g.pos = [pos[0], pos[1] + bota, pos[2]]; g.rot = [cabeceo, yaw, ladeo]; g.scale = [talla * (1 + aplasta * .4), talla * (1 - aplasta), talla * (1 + aplasta * .4)]; g.dirty = true; };
  const ciervo = (i, pos, yaw, t, o = {}) => M.set(i, { pos, yaw, scale: o.talla || .98, clip: o.clip || 'mira', t }, { tono: (i * .7) % 2 - 1, panuelo: 1, ...(o.dato || {}) });
  const c = { pos: [0, 0, 0], target: [0, 0, 0], fov: 40, roll: 0, focus: 0, aperture: 0, near: .05, far: 60000, up: [0, 1, 0] };
  // cámara en metros del fuego; foco: [x, h, z] y apertura
  function cam(p, q, fov, { foco = null, ap = .010, roll = 0, u = 0, mano = 1 } = {}) { W(p[0] + .012 * mano * wobble(u * .9, 4), p[1] + .010 * mano * wobble(u * .8, 9), p[2], c.pos); W(q[0], q[1], q[2], c.target); c.fov = fov; c.roll = roll; c.focus = c.aperture = 0; if (foco) { const f = W(...foco); c.focus = Math.hypot(f[0] - c.pos[0], f[1] - c.pos[1], f[2] - c.pos[2]); c.aperture = ap; } return c; }

  // ---- la portada y la mochila ---- las cámaras son del campamento
  function campamento(u, v) {
    const s = K.sitios.portada, w = u - G.siempreListos; N.pose('saludo', u, { k: clamp((w + .25) / .3), alto: .5 * rebota((w + .1) / .4) }); N.pon(s.ana.pos, s.ana.yaw);
    s.ciervos.forEach((q, i) => ciervo(i, q.pos, q.yaw, u + i * 1.7, { clip: 'pace' })); s.pequenos.forEach((q, i) => { const b = Math.max(0, Math.sin((w - i * .09) * 9)) * .22 * (w > i * .09 && w < 1.6 ? 1 : 0); ciervo(2 + i, [q.pos[0], q.pos[1] + b, q.pos[2]], q.yaw, u + i * 2.3, { talla: .46, dato: { cabezon: 1, hincha: .32 } }); }); M.root.visible = true; M.sube();
    rey(K.mundo([-5.6, K.suelo(-5.6, 3.9), 3.9]), s.rey.yaw + .3, 'quieto', u); return K.camara(u);
  }
  const REY_M = [[-1.9, -1.5], [3.1, -2.6]].map(([x, z]) => K.mundo([MOCHILA[0] + x, K.suelo(MOCHILA[0] + x, MOCHILA[1] + z), MOCHILA[1] + z]));      // en el último plano se aparta, que ahí cae el dolmen
  function mochila(u, v) {
    const s = K.sitios.mochila, q = G.saca, i = q.filter((t) => u >= t).length, d = i ? u - q[i - 1] : 9, a = s.ana, tira = clamp(1 - d / .55);
    // mete los brazos, tira, y se aparta de lo que sale
    if (u < q[0] - .1) N.pose('rebusca', u, { k: smooth(0, .3, v), hondo: .52 }); else if (tira > 0) N.pose('tira', u, { k: clamp(d / .55) }); else if (i < q.length) N.pose('rebusca', u, { k: smooth(.55, .8, d), hondo: .52 }); else N.pose('susto', u, { k: 1 - .7 * smooth(1.2, 2, d) });
    N.pon(a.pos, a.yaw, { mochila: false }); const salto = Math.max(0, Math.sin(clamp(d / .5) * PI)); rey(REY_M[u < q[5] - .06 ? 0 : 1], u < q[5] - .06 ? s.rey.yaw : a.yaw - .5, 'quieto', u, { cabeceo: -.10 * salto, bota: .12 * salto * (i > 0) }); return K.camara(u);
  }

  // ---- todos alrededor del fuego ---- en los hilos, los amigos se asoman por detrás de ella (k: cuánto se inclinan); en la ronda, a los lados y agarrados por los hombros
  const AMI = [[132, 2.75], [116, 2.72], [66, 2.72], [50, 2.70], [34, 2.80]].map(([g, r]) => ang(g, r)), DETRAS = [[-1.08, -3.12], [-.46, -3.30], [.24, -3.34], [.80, -3.16], [1.42, -2.92]], REY = ang(150, 4.0), GNO = ang(17, 3.0), CAB = [2.6, -7.2], CAS = [-3.2, -11.5], ANA = [0, -2.35];
  const compas = (u) => (u - CANCION.compas) / CANCION.dura;
  function corro(u, modo, k = 0) {
    const b = compas(u), baila = modo === 'ronda' ? 1 : 0, s = Math.sin(b * PI), bote = Math.abs(s), no = modo === 'no' ? u - G.nooo : -1;
    (baila ? AMI : DETRAS).forEach(([x, z], i) => {
      const p = W(x, 0, z), cae = no >= 0 ? muelle(no - 1.15 - i * .07, 9, 5) : 0, yaw = YAW + .55 * Math.atan2(ANA[0] - x, ANA[1] + .5 - z), brazos = i < 2 ? ['armsL', 'armsR'][i] : ['armsL', 'arms', 'armsR'][i - 2];
      if (baila) Am.set(i, { pos: p, yaw: i < 2 ? YAW + .42 : YAW - .50, clip: brazos, t: u, ladeo: -.10 * s, bota: .05 * bote }); else Am.set(i, { pos: p, yaw, clip: no >= 0 ? 'cheer4' : ['idle', 'idle3', 'idle', 'idle3', 'crossed'][i], t: u + i * 1.3, cabeceo: (.30 + .04 * (i % 3)) * k - 1.50 * clamp(cae, 0, 1.03) * (cae > 0), bota: cae > 0 ? .10 * clamp(cae) : 0 });
    });
    Am.flush(); Am.root.visible = true;
    { const [x, z] = REY, p = W(x, 0, z), y = YAW + (baila ? .55 : .85); if (no >= 0) rey(p, y, 'encabritado', Math.min(.6 + no * 1.1, 3.1)); else rey(p, y, 'quieto', u, { cabeceo: .05 * k, ladeo: .035 * s * baila, bota: .06 * bote * baila }); }
    { const [x, z] = GNO, y = baila ? YAW - .75 : cara(x, z - ANA[1] * .5); pon(gno, W(x, 0, z), y + (baila ? .35 * s : 0), 3.3, { ladeo: baila ? -.13 * s : no >= 0 ? .10 * Math.sin(no * 40) * Math.exp(-no * 3) : 0, cabeceo: .16 * k, bota: baila * .10 * bote, aplasta: baila * .06 * (1 - bote) }); }
    { const [x, z] = CAB; pon(cab, W(x, -.3, z), YAW - .22 + (baila ? .10 * s : 0), 9, { cabeceo: .20 * k, ladeo: baila * .09 * Math.sin(b * PI + .5), bota: baila * .12 * Math.abs(Math.sin(b * PI + .5)) }); }
    Ct.g.visible = true; Ct.pon({ pos: W(CAS[0], 0, CAS[1]), yaw: YAW + .25, talla: .13, fase: baila ? b : null, ladeo: baila * .05 * s });
    // las sillas: quietas y atentas; en la ronda, dando vueltas al corro al trote
    for (let i = 0; i < NS; i++) { if (i === NS - 1) continue; const a = baila ? i / (NS - 1) * 360 + b * 26 : 158 + i * 12 + (i > 2 ? -190 : 0), r = baila ? 5.0 : 4.7, [x, z] = ang(a, r), f = u * 15 + i; Si.set(i, { pos: W(x, baila * Math.abs(Math.sin(b * PI + i)) * .28, z), yaw: baila ? YAW + Math.atan2(x, z) + PI / 2 : cara(x, z), talla: 1.05, fase: f, vivo: baila * .8, cabeceo: .14 * k + baila * .14 * Math.cos(b * TAU2 + i) }); }
    (baila ? [[97, 4.7, .98], [81, 4.5, .92], [62, 5.2, .95], [176, 5.6, .96]] : [[112, 4.6, .98], [58, 4.5, .92], [75, 5.6, .95], [40, 5.4, .96]]).forEach(([g, r, t], i) => { const [x, z] = ang(g, r); ciervo(i, W(x, baila * .10 * Math.abs(Math.sin(b * PI + i)), z), cara(x, z), u + i * 1.9, { talla: t }); }); M.set(NC - 1, { visible: false }); M.sube(); M.root.visible = true;
  }
  const TAU2 = PI * 2;
  // Ana, sentada en una silla de las que la perseguían, con la lata en el regazo
  const SENTADA = .47;
  function conLata(u, abre, brazos = 'lata') {
    N.pose('sentada', u, { alto: SENTADA + .10, brazos }); const p = W(ANA[0], 0, ANA[1]); N.pon(p, YAW, { mochila: false }); Si.set(NS - 1, { pos: W(ANA[0], 0, ANA[1] - .04), yaw: YAW, talla: 1.05, fase: 0, vivo: 0 }); Si.sube();
    lata.root.visible = true; lata.root.pos = W(ANA[0], SENTADA + .19, ANA[1] + .30); lata.root.rot = [.06, YAW, 0]; lata.root.dirty = true; lata.abre(abre); W(ANA[0], SENTADA + .50, ANA[1] + .42, luz.pos);
  }
  function hilos(u, v) {
    const no = u - G.nooo, brilla = smooth(G.luz, G.luz + .5, u) * (1 - smooth(G.hilos - .05, G.hilos + .12, u)) * (1 + .12 * wobble(u * 5, 3)); for (let i = 0; i < 3; i++) luz.color[i] = ORO[i] * brilla;
    const k = no < 0 ? smooth(0, 1.4, v) : 1 - smooth(0, .15, no); corro(u, no < 0 ? 'lata' : 'no', k); conLata(u, .10 * smooth(G.luz, G.luz + .3, u) + .90 * smooth(G.abre, G.abre + .55, u)); K.apunta(FUEGO[0], FUEGO[1] - 1.8, 6);
    const [ax, az] = ANA;
    if (u < G.abre) { const q = v / (G.abre - ES.hilos[0]), e = q * q * (3 - 2 * q); return cam(lerp3([.95, .98, .15], [.42, 1.02, -.62], e), lerp3([.06, 1.36, az], [.06, 1.20, az], e), lerp(46, 50, e), { foco: [ax, 1.1, az + .2], ap: .004, u }); }      // todos se asoman
    if (no < 0) { const q = (u - G.abre) / (G.nooo - G.abre); return cam([.05, 1.60 - .10 * q, az + .96], [0, .74, az + .10], 36, { u, mano: .5 }); }      // dentro de la lata
    if (no < .48) { const [x, z] = REY; return cam([x + 2.1, 1.35, z + 2.6 - no], [x + .1, 2.45, z], 44, { roll: .10, u, mano: 3 }); }
    if (no < .86) { const [x, z] = CAB, q = no - .48; return cam([x - .3, 1.9, z + 4.6 - q * 4.2], [x, 2.75, z], 46, { roll: -.08, u, mano: 3 }); }
    if (no < 1.18) { const [x, z] = GNO, q = no - .86; return cam([x - 1.35 + q, .75, z + 1.5 - q], [x, 1.35, z], 44, { roll: .12, u, mano: 3 }); }
    return cam([-1.75, 1.35, .75 - .15 * (no - 1.18)], [.18, .90, az - .3], 48, { u, foco: [ax, 1.1, az], ap: .003 });      // los amigos se caen redondos
  }
  function ronda(u, v) {
    const b = compas(u), t0 = ES.ronda[0], en = (n) => CANCION.compas + n * CANCION.dura; for (let i = 0; i < 3; i++) luz.color[i] = 0; corro(u, 'ronda'); Si.sube(NS - 1); K.apunta(FUEGO[0], FUEGO[1] - 1.8, 9);
    N.pose('guitarra', b, {}); N.pon(W(ANA[0], .03 * Math.abs(Math.sin(b * PI)), ANA[1]), YAW + .06 * Math.sin(b * PI), { mochila: false }); gui.visible = true; N.cuelga(gui, [-.27, 1.015, .175], [0, .10, -1.246]);
    const az = ANA[1];
    if (u < en(2)) { const q = easeOut((u - t0) / (en(2) - t0)); return cam(lerp3([1.15, 1.15, -.55], [.85, 1.28, -.15], q), [.08, 1.22, az], 40, { foco: [0, 1.3, az + .1], ap: .012, u }); }      // Ana y la guitarra
    if (u < en(4)) { const q = (u - en(2)) / (2 * CANCION.dura); return cam(lerp3([.35, 1.42, .55], [1.35, 1.42, .75], q), lerp3([1.0, 1.36, -2.5], [2.0, 1.32, -2.0], q), 38, { foco: [1.5, 1.4, -2.2], ap: .006, u }); }      // tres amigos
    if (u < en(6)) { const q = (u - en(4)) / (2 * CANCION.dura); return cam(lerp3([-.2, 1.40, .75], [-1.25, 1.45, .95], q), lerp3([-1.2, 1.38, -2.5], [-2.6, 1.72, -2.1], q), 42, { foco: [-1.4, 1.4, -2.4], ap: .005, u }); }      // los otros dos, y el rey
    if (u < en(8)) { const q = (u - en(6)) / (2 * CANCION.dura); return cam(lerp3([4.6, .50, 1.4], [3.9, .45, 2.0], q), [-.2, 2.9, -5.0], 54, { u }); }      // por detrás baila hasta el castillo
    if (u < en(10)) { const q = (u - en(8)) / (2 * CANCION.dura), e = easeOut(q); return cam(lerp3([-3.4, 1.7, 4.4], [-.9, 2.9, 6.3], e), [0, 1.75, -2.4], 48, { u }); }      // el corro entero
    // el ciervo de siempre asoma por el hombro: aún queda una
    const w = u - en(10), s = smooth(0, .7, w); g1.root.visible = true; g1.pon({ pos: W(lerp(1.75, 1.30, s), 0, az + .55), yaw: YAW - PI / 2 - .22, escala: .95, hincha: .62, t: u, baja: .1, saca: s, panuelo: 1 }); return cam([-.80, 1.30, -.30 - .1 * w], [.38, 1.24, az], 46, { foco: [.1, 1.35, az + .1], ap: .006, u });
  }
  function limpia() { for (const o of [Am.root, Ct.g, cab, gno, Si.o, gui, lata.root, M.root, g1.root, Ca.root, Ji.root, N.root]) o.visible = false; for (let i = 0; i < 3; i++) luz.color[i] = 0; }
  limpia(); return { root, luces: [luz], limpia, escenas: { campamento, mochila, hilos, ronda } };
}
