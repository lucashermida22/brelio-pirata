// Lo que pasa en el foso de la Ciudadela en «No vendemos galletas»: el ciervo que pregunta, Ana, la galleta, el secuestro, la décima galleta con su ¡PUM! y la coronita.
//   const F = buildFoso(E, { Jc, N, C, T })      Jc: buildJaca · N: buildAna · C: buildPoros · T: cargaScout
//   F.escenas.pregunta(u, v, R) → cámara         u: segundo de la escena · v: desde que empieza el trozo · R: rótulos (R.aviso pega un icono a un punto del mundo)
// Todo va en metros de Ana: ella en el origen, de cara a +z, la izquierda de Ana en +x y el suelo en y = 0. El foso corre a lo largo de z. enSitio() lo lleva a Jaca.
import { clamp, lerp, smooth, wobble, curve, rng } from '../engine/math.js';
import { CIERVO, enSitio, jaca as subida, T as TA } from '../ana/camaras.js';
import { luzFoso } from '../ana/luz-foso.js';
import { buildGalleta, buildCoronita } from './poro.js';
import { buildTienda, TIENDA } from './tienda.js';
import { buildBase } from './base.js';
import { G, ES, rebota, muelle, golpe, entre, comidas } from './reloj.js';

const PI = Math.PI, A = ES.decima[0], Z = ES.coronita[0], DIEZ = G.comidas[8], TIENDA_POS = [2.35, 0, -1.7], MESETA = .72;      // altura de la lona sobre los lomos
export function buildFoso(E, { Jc, N, C, T }) {
  let destello = 0, expo = 1, duro = 1;      // expo: a favor del sol el foso se quema y hay que cerrar el diafragma
  const root = E.group(), { pos: S0, yaw: Y0 } = Jc.sitio, sY = Math.sin(Y0), cY = Math.cos(Y0), luz = luzFoso(E, Jc), g1 = C.gloton(), M = C.manada(22, { macho: 1 }), H = C.manada(10, { macho: 0 }), P = C.manada(9, { macho: 1, panuelo: true }), L = C.lluvia(320), L2 = C.lluvia(70, { semilla: 9 });
  const tienda = buildTienda(E), gal = buildGalleta(E), cor = buildCoronita(E), base = buildBase(E), mano = E.group(), dulce = E.group(); mano.add(dulce); dulce.add(gal.root, cor.root); root.add(luz.root, g1.root, M.root, H.root, P.root, L.root, L2.root, tienda.root, mano, base.root);
  // de metros de Ana al mundo
  const W = (x, y, z, o = [0, 0, 0]) => { o[0] = S0[0] + x * cY + z * sY; o[1] = S0[1] + y; o[2] = S0[2] - x * sY + z * cY; return o; }, suelo = (x, z) => { const q = W(x, 0, z, sq); return Jc.piso(q[0], q[2]) - S0[1]; }, sq = [0, 0, 0], q1 = [0, 0, 0], q2 = [0, 0, 0], q3 = [0, 0, 0];
  const c = { pos: [0, 0, 0], target: [0, 0, 0], fov: 35, roll: 0, focus: 0, aperture: 0, near: .1, far: 60000, up: [0, 1, 0] };
  const cam = (px, py, pz, tx, ty, tz, fov, { foco = null, ap = 0, roll = 0, near = .1, g = 0 } = {}) => { c.pos[0] = px; c.pos[1] = py; c.pos[2] = pz; c.target[0] = tx + g * .6; c.target[1] = ty + g; c.target[2] = tz; c.fov = fov; c.roll = roll + g * .4; c.near = near; c.far = 60000; c.aperture = ap; c.focus = ap ? Math.hypot(foco[0] - px, foco[1] - py, foco[2] - pz) : 0; return enSitio(c, Jc.sitio); };
  const ana = (x, y, z, yaw = 0, o) => N.pon(W(x, y, z, q1), Y0 + yaw, o), glotón = (x, y, z, yaw, o) => g1.pon({ pos: W(x, y, z, q2), yaw: Y0 + yaw, ...o });
  const enMano = (que, s, o = {}) => { gal.root.visible = que === 'galleta'; cor.root.visible = que === 'coronita'; mano.visible = !!que; if (!que) return; const m = N.mano(s); mano.pos = [m[0] + (o.x || 0), m[1] + (o.y || 0), m[2] + (o.z || 0)]; mano.rot = [0, Y0 + (o.ry || 0), 0]; dulce.rot = [o.rx ?? 1.15, 0, o.rz || 0]; dulce.dirty = true; mano.scale = o.talla || 1; mano.dirty = true; };
  const plantada = (visible = true) => { tienda.root.visible = visible; W(...TIENDA_POS, q3); tienda.root.pos = [...q3]; tienda.root.rot = [0, Y0 - .5, 0]; tienda.root.scale = 1; tienda.root.dirty = true; };
  function limpia() { destello = 0; expo = duro = 1; for (const o of [g1.root, M.root, H.root, P.root, L.root, L2.root, tienda.root, mano, base.root]) o.visible = false; N.root.visible = false; Jc.ciervo.set({ escala: null }); Jc.ciervos.huye(0); luz.root.visible = true; }

  // ---- la manada quieta: tres filas mirando a Ana, cada ciervo con su sitio y su manía ----
  const R = rng(12), FILA = Array.from({ length: 24 }, (_, i) => { const f = i < 6 ? 0 : i < 14 ? 1 : 2, n = [6, 8, 10][f], j = i - [0, 6, 14][f], x = (j - (n - 1) / 2) * [1.45, 1.35, 1.25][f] + (R() - .5) * .5; return { x: x + (f === 0 ? Math.sign(x) * .75 : 0), z: 6.2 + f * 2.7 + (R() - .5) * 1.0, m: i % 3 !== 1, e: .9 + R() * .2, f: R(), yaw: PI + (R() - .5) * .5, alza: R() * .55 }; });
  const pos = [0, 0, 0], sinData = { tono: 0 }; let nm = 0, nh = 0; const empieza = () => { nm = nh = 0; }, uno = (m, s, d) => { if (m && nm < M.n) M.set(nm++, s, d); else if (nh < H.n) H.set(nh++, s, d); }, acaba = () => { for (; nm < M.n; nm++) M.set(nm, { visible: false }); for (; nh < H.n; nh++) H.set(nh, { visible: false }); M.sube(); H.sube(); };
  void sinData;
  function mirones(u) {
    M.root.visible = H.root.visible = true; empieza(); FILA.forEach((q) => { const w = u - G.avisos + .75 - q.alza, k = smooth(0, .3, w); uno(q.m, { pos: W(q.x, suelo(q.x, q.z), q.z, pos), yaw: Y0 + lerp(q.yaw + .9 * (q.f - .5), PI + Math.atan2(q.x, q.z), k), scale: q.e, clip: 'pace', t: u * .8 + q.f * 9, clip2: 'mira', t2: u + q.f * 7, blend: k }, { tono: q.f * 2 - 1 }); }); acaba();
  }
  // ---- la manada en marcha hacia −z, con la tienda y Ana encima: z0 es dónde va el centro ----
  const CORRE = Array.from({ length: 20 }, (_, i) => { const f = Math.floor(i / 4), j = i % 4; return { x: (j - 1.5) * .98 + (R() - .5) * .22, z: (f - 2) * 1.75 + (j % 2) * .7 + (R() - .5) * .3, f: R(), m: i % 4 !== 2, e: .92 + R() * .14 }; });
  function estampida(u, z0, { talla = 1, carga = true, brazos = 'arriba', piso = 0 } = {}) {
    M.root.visible = H.root.visible = true; empieza(); CORRE.forEach((q) => { const x = q.x * talla, z = z0 + q.z * talla; uno(q.m, { pos: W(x, piso + .02, z, pos), yaw: Y0 + PI + .05 * Math.sin(u * 3 + q.f * 9), scale: q.e * talla, clip: 'galopa', t: u * 1.05 + q.f * .55 }, { tono: q.f * 2 - 1 }); }); acaba();
    if (!carga) return; const b = Math.abs(Math.sin(u * 7.3)) * .13, y = piso + (1.16 + b) * talla, r = [.06 * Math.sin(u * 7.3 + .6), Y0 + PI + .05 * Math.sin(u * 2.1), .07 * Math.sin(u * 5.1)]; W(0, y, z0, q3); tienda.root.visible = true; tienda.root.pos = [...q3]; tienda.root.rot = r; tienda.root.scale = talla; tienda.root.dirty = true; tienda.pon(u, { viento: 1, suelta: 1 });
    N.pose('sentada', u, { alto: .42, brazos }); ana(0, y + (TIENDA.alto - .30 + .05 * Math.sin(u * 7.3 + 1.2)) * talla, z0 + .1 * talla, PI + .10 * Math.sin(u * 4), { escala: talla });
  }
  const llano = (x, y) => [x, y, 0], cabezaAna = [0, 1.62, .1]; void llano;

  // ---- 1. ¿Eso son galletas? ----
  const ALZA = (u) => smooth(2.0, 2.36, u);
  function pregunta(u, v, R) {
    Jc.ciervos.huye(0); if (u < 3.05) {      // primerísimo plano de un ciervo, sin nadie más. Levanta la cabeza: ha visto algo
      const a = ALZA(u), m = .012 * wobble(u * .7, 3); Jc.ciervo.set({ cabeza: a, t: u }); luz.sigue(W(CIERVO[0], 0, CIERVO[2], q1), 5); R.aviso('pregunta', W(CIERVO[0] + .02, 1.98, CIERVO[2] + .1, q1), u - G.aviso, 'duda', { talla: 1.5 });
      return cam(-.05 - .07 * u / 3 + m, .45, 9 - .05 * u, CIERVO[0] - .08, lerp(.38, 1.56, smooth(2.04, 2.5, u)), CIERVO[2], lerp(17, 24, smooth(1.95, 2.5, u)), { foco: [CIERVO[0], lerp(.25, 1.55, a), CIERVO[2] + .1], ap: .035, roll: .004 * wobble(u * .5, 7) });
    }
    // contraplano: la mochila de alguien, con una lata azul, y un hocico que se acerca
    const w = u - 3.05, k = smooth(.1, 1.3, w), husmea = .5 + .5 * Math.sin(u * 9); Jc.ciervo.set({ escala: 0 }); N.pose('quieta', u); ana(0, 0, 0); plantada(); tienda.pon(u, { viento: .25, suelta: 0 });
    g1.root.visible = true; const b = glotón(-lerp(2.1, 1.37, k), 0, -.47, PI / 2 + .03, { t: u, baja: lerp(.02, .24, k) + .025 * husmea * k, mastica: .25 * husmea * k * smooth(2.0, 2.4, w), saca: smooth(2.1, 2.3, w) }); void b; luz.sigue(S0, 4);
    expo = .5; duro = .6; return cam(lerp(.30, .16, w / 3), lerp(1.22, 1.18, w / 3), lerp(-2.0, -1.75, w / 3), -.20, 1.14, -.3, 32, { foco: [-.08, 1.2, -.42], ap: .018 });
  }
  // ---- 2. Ana. No vende galletas ----
  function presenta(u, v, R) {
    Jc.ciervo.set({ escala: 0 }); plantada(); tienda.pon(u, { viento: .3, suelta: 0 }); luz.sigue(S0, 5); g1.root.visible = true;
    if (u < G.frase - .05) {      // cae del cielo, de pie, saludo scout. Plano bajo
      const t0 = ES.ana[0], y = Math.max(0, 1.9 * (1 - ((u - t0) / .36) ** 2)), w = u - t0 - .36, a = w > 0 ? Math.exp(-w * 9) : 0, k = smooth(G.grito - .28, G.grito + .02, u); if (k > 0) N.pose('saludo', u, { k }); else N.pose('susto', u, { k: 1 - smooth(t0 + .3, t0 + .62, u) }); ana(0, y - .05 * a, 0, 0, { escala: 1 + .0 * a });
      glotón(-1.9, 0, -2.4, PI / 2 - .5, { t: u, baja: .1 }); const z = 3.25 - .28 * smooth(6.3, 8.3, u); return cam(-.62, .30, z, .10, lerp(1.32, 1.08, smooth(6.0, 6.5, u)), 0, lerp(42, 38, smooth(6, 8.3, u)), { foco: cabezaAna, ap: .012, roll: -.05, g: golpe(w, .06) });
    }
    // de cerca, seria. Detrás, el ciervo ya tiene el morro en la mochila
    const w = u - G.frase, k = smooth(0, 4.5, w), no = Math.sin((u - G.frase) * 9) * .16 * smooth(0, .15, w) * (1 - smooth(1.2, 1.6, w)); N.pose('saludo', u, { k: 1 - smooth(8.4, 8.8, u) }); if (u > 8.8) N.pose('base', u, { k: smooth(8.8, 9.2, u) }); N.B.gira('Head', [0, 1, 0], no); ana(0, 0, 0, .05);
    const s = smooth(9.6, 10.3, u); glotón(-lerp(2.5, 1.58, s), 0, -.58, PI / 2 - .06, { t: u, baja: lerp(.05, .42, s), ladea: .25 * Math.sin(u * 2.2) * (1 - s), saca: smooth(11.4, 11.6, u) }); return cam(lerp(.50, .38, k), lerp(1.42, 1.50, k), lerp(3.4, 2.6, k), lerp(.02, .17, k), lerp(1.30, 1.38, k), 0, 27, { foco: cabezaAna, ap: .016 });
  }
  // ---- 3. No la vende: la regala ----
  const crece = (u) => { const [n, t] = comidas(u); return [n, t]; };
  function regala(u, v, R) {
    Jc.ciervo.set({ escala: 0 }); plantada(); tienda.pon(u, { viento: .3, suelta: 0 }); luz.sigue(W(0, 0, 1, q1), 5); g1.root.visible = true; const b = G.muerde1, w = u - b, k = smooth(ES.regala[0] + .5, ES.regala[0] + 1.4, u), I = muelle(u - G.crece1), e = 1 + .16 * I, h = .13 * I;
    if (u < 17.55) {
      const cerca = smooth(b - .55, b - .02, u), masca = w > 0 && w < 1.6 ? Math.abs(Math.sin(w * 11)) : 0; N.pose('da', u, { k: k * (1 - .85 * smooth(b + .25, b + .8, u)), mira: .12 }); ana(0, 0, 0, .22); enMano(w < .08 ? 'galleta' : null, 'R', { y: .012, z: .02, rx: 1.0 });
      if (w < .08) gal.muerde(w > -.04 ? .6 : 0); const m = glotón(.05, 0, lerp(2.12, 1.74, cerca) + .22 * I, PI + .08, { t: u, escala: e, hincha: h, baja: lerp(.02, .20, cerca) - .12 * smooth(.2, .6, w), mastica: masca, saca: smooth(-.5, -.2, w) * (1 - smooth(-.02, .1, w)) + smooth(1.3, 1.5, w) });
      for (let i = 0; i < 5; i++) R.aviso('c' + i, [m[0] + (i - 2) * .17, m[1] + .16 + .1 * (i % 2), m[2]], w - .35 - i * .13, 'corazon', { dura: 1.25, sube: .9, talla: .8 + .25 * (i % 3), gira: (i - 2) * 9 });
      R.aviso('mas', [m[0], m[1] + .65, m[2]], w - .02, 'mas', { dura: .8, sube: 1.4 }); expo = .85; duro = .35; return cam(lerp(2.95, 2.65, v / 4.5), 1.30, lerp(2.75, 2.55, v / 4.5), lerp(-.05, 0, v / 4), 1.46, .74, 42, { foco: [0, 1.4, .7], ap: .008, g: golpe(u - G.crece1, .02) });
    }
    if (u < 19.35) {      // y entonces lo ven los demás
      mirones(u); glotón(-.1, 0, 3.9, PI - .15, { t: u, escala: 1.16, hincha: .13, mastica: Math.abs(Math.sin(u * 10)) * (1 - smooth(18.4, 18.7, u)), ladea: .1 * Math.sin(u * 3) });
      FILA.forEach((q, i) => { if (i % 2 === 0 || i < 6) R.aviso('m' + i, W(q.x, 2.45 * q.e + suelo(q.x, q.z), q.z - .5, q1), u - G.avisos + .30 - q.alza, 'duda', { talla: .62 - .09 * (q.z > 8) - .06 * (q.z > 10) }); }); const w = (u - 17.55) / 1.8; expo = .5; duro = .6; return cam(-.42, lerp(1.42, 1.50, w), lerp(.75, 1.05, w), .05, 1.32, 9, lerp(43, 38, w), { foco: [0, 1.5, 6.6], ap: .008 });
    }
    N.pose('susto', u, { k: smooth(19.35, 19.6, u) }); ana(0, 0, 0, .06 * Math.sin(u * 31)); const w2 = (u - 19.35) / .65; return cam(-.12, 1.5, lerp(1.75, 1.5, w2), .02, 1.52, 0, 30, { foco: cabezaAna, ap: .014, g: .006 * Math.sin(u * 60) * w2 });
  }
  // ---- 4. Se la llevan, con la tienda y todo ----
  const VEL = 11.5, Zm = (u) => 21.5 - (u - 20) * VEL - 1.2 * smooth(21, 22, u);
  function secuestro(u, v, R) {
    Jc.ciervo.set({ escala: 0 }); Jc.ciervos.huye(0); const z = Zm(u), k21 = smooth(20.75, 21, u);
    if (u < G.vuela) { plantada(); tienda.pon(u, { viento: .5, suelta: 0 }); estampida(u, z, { carga: false }); { const k = smooth(20.75, 20.95, u); if (k > 0) N.pose('susto', u, { k }); else N.pose('saludo', u); } ana(0, .02 * k21 * Math.abs(Math.sin(u * 23)), 0, PI + .12); luz.sigue(W(0, 0, 3, q1), 9); const t = .03 * smooth(20.2, 21.4, u); expo = .5; duro = .6; return cam(.35, .50, -3.5, .30, 1.28, 4, 38, { foco: [0, 1.3, 0], ap: .006, g: t * Math.sin(u * 61) }); }
    if (u < 23.05) { estampida(u, z); luz.sigue(W(0, 0, z, q1), 6); const w = (u - G.vuela) / 1.45, d = lerp(6.2, 7.0, w); expo = .55; duro = .6; return cam(lerp(-2.5, -1.7, w), lerp(2.7, 2.9, w), z - d + .5, .1, 2.35, z, 33, { foco: [0, 2, z - 1], ap: .004, roll: -.05, g: .022 * Math.sin(u * 47) }); }
    const w = TA.jaca + (u - 23.05) * 1.02, s = 1 + 4.2 * smooth(23.6, 25.6, u), zz = Zm(23.05) - (u - 23.05) * lerp(VEL, 15, smooth(23.4, 25, u)); estampida(u, zz, { talla: s }); luz.sigue(W(0, 0, zz, q1), 7 * s); R.aviso('ella', W(0, 3.5 * s, zz, q1), u - 24.3, 'ojo', { talla: 1.15 + .12 * Math.sin(u * 9) });
    return subida(w, Jc.sitio);
  }
  // ---- 11. De la segunda a la décima ----
  const TALLA = [1, 1.16, 1.5, 2.1, 3, 4.4, 6.5, 10, 17, 30, 30], PUM = [-172, -236];      // dónde planta las patas el ciervo gigante, fuera de la muralla
  function talla(u) { const [n, t] = crece(u), a = TALLA[Math.max(0, n - 1)], b = TALLA[Math.min(10, n)]; return [lerp(a, b, muelle(t, 16, 6)), n, t]; }
  function decima(u, v, R) {
    Jc.ciervo.set({ escala: 0 }); g1.root.visible = u < G.pum; const [e, n] = talla(u), masca = Math.abs(Math.sin(u * 11)), h = .13 + .075 * Math.min(n, 9);
    if (u < A + 2.62) {      // en el foso, tirándole galletas: cada bocado, un salto de tamaño
      const i = G.comidas.findIndex((x) => x > u), t1 = G.comidas[Math.max(0, i)], a = clamp((u - (t1 - .42)) / .42), z = 1.9 + 1.18 * e; plantada(false); luz.sigue(W(0, 0, z, q1), 4 + 3 * e); N.pose('tira', u, { k: clamp((u - (t1 - .62)) / .75) }); ana(0, 0, 0, .35); const m = glotón(0, 0, z, PI, { t: u, escala: e, hincha: h, baja: .22, mastica: masca });
      volando(a, N.mano('R'), m, 1 + .35 * e); expo = .85; duro = .35; const x = e - 1.16; return cam(3.2 + 1.1 * x, .8, 3.0 + 2.5 * x, 0, 1.55 + 1.0 * x, .9 + .8 * x, 47 + 7 * x, { g: golpe(u - G.comidas[Math.max(0, i - 1)], .05), roll: .03 });
    }
    if (u < A + 3.95) {      // ya no cabe: Ana le llega a la rodilla
      expo = .5; duro = .6; const z = 2.4 + 1.1 * e, i = G.comidas.findIndex((x) => x > u), t1 = G.comidas[Math.max(0, i)], a = clamp((u - (t1 - .32)) / .32); luz.sigue(W(0, 0, z * .6, q1), 3 * e); N.pose('tira', u, { k: clamp((u - (t1 - .5)) / .62) }); ana(0, 0, 0, 0); const m = glotón(0, 0, z, PI, { t: u * .8, escala: e, hincha: h, baja: .3, mastica: masca });
      volando(a, N.mano('R'), m, e * .7); return cam(-1.5, .42, -7.2, .2, 1.18 * e, 2.4 + .4 * e, 62, { g: golpe(u - G.comidas[Math.max(0, i - 1)], .12), roll: .04 });
    }
    if (u < A + 5.05) return gigante(u, e, h, R);
    if (u < A + 6) {      // la décima, pequeñita
      const s = 8, k = smooth(A + 5.05, A + 5.5, u); N.pose('da', u, { k: 1, meta: [-.10, 1.52, .52] }); ana(0, 0, 0, .35); luz.sigue(S0, 6); enMano(u < DIEZ ? 'galleta' : null, 'R', { y: .012, rx: .9, talla: .8 }); gal.muerde(0); { const o = { yaw: Y0 + PI, escala: s, hincha: .6, t: u * .3, baja: .62, mastica: smooth(A + 5.25, A + 5.5, u) * (1 - smooth(DIEZ - .02, DIEZ + .06, u)), saca: smooth(A + 5.3, A + 5.5, u) * (1 - smooth(DIEZ, DIEZ + .05, u)) }; W(0, 0, 14, q2); const b = g1.pon({ pos: q2, ...o }), a = N.mano('R'), d = .55 - .35 * k; for (let i = 0; i < 3; i++) q2[i] += a[i] - b[i] + (i === 0 ? sY : i === 2 ? cY : 0) * d + (i === 1 ? .1 : 0); g1.pon({ pos: q2, ...o }); }
      expo = .85; duro = .35; return cam(2.75, 1.42, 2.05, -.05, 1.74, 1.22, 46, { foco: [0, 1.5, .4], ap: .004 });
    }
    if (u < A + 8.45) return gigante(u, e, h, R);
    // llueven ciervos: a ras de hierba, y Ana con las manos arriba
    N.pose('susto', u, { k: 1 - .5 * smooth(A + 9.6, A + 10.4, u) }); ana(0, 0, 0, .1); plantada(); tienda.pon(u, { viento: .4, suelta: 0 }); luz.sigue(W(0, 0, 1.5, q1), 9); L2.pon(u - G.llueven + 1.35, { boca: W(0, 16, 3, q3), suelo: (x, z) => Jc.piso(x, z), radio: 8.5, escala: .46, alto: 2.5, dura: 1.9, estorba }); return cam(-2.0, .42, 6.2 - .25 * v * 0, .2, lerp(2.5, 1.35, smooth(A + 8, A + 9.4, u)), 0, 47, { foco: [0, 1.2, 0], ap: .004, roll: -.03 });
  }
  // hueco entre la cámara y Ana: ahí no cae nadie
  const estorba = (x, z) => { const a = (x - S0[0]) * cY - (z - S0[2]) * sY, b = (x - S0[0]) * sY + (z - S0[2]) * cY; return b > -.8 && b < 7.4 && Math.abs(a + .32 * b) < .85 + .05 * b; };
  const vg = [0, 0, 0]; function volando(a, de, a2, s) { mano.visible = a > 0 && a < 1; gal.root.visible = true; cor.root.visible = false; gal.muerde(0); if (!mano.visible) return; for (let i = 0; i < 3; i++) vg[i] = lerp(de[i], a2[i], a); vg[1] += .9 * s * a * (1 - a); mano.pos = [...vg]; mano.rot = [0, a * 5, 0]; dulce.rot = [a * 13, 0, 1]; dulce.dirty = true; mano.scale = 1 + .6 * s * Math.sin(a * PI); mano.dirty = true; }
  // la Ciudadela desde el aire y, al lado, el ciervo
  function gigante(u, e, h, R) {
    const w = u - G.pum, tie = smooth(G.tiembla, G.pum, u), y = Jc.piso(PUM[0], PUM[1]), s = u < A + 5 ? e * 1.5 : 52, hin = u < A + 5 ? h : lerp(.82, 1.12, tie); N.root.visible = false;
    if (w < 0) { const j = tie * .55; g1.pon({ pos: [PUM[0] + j * Math.sin(u * A + 7), y, PUM[1] + j * Math.sin(u * 71 + 1)], yaw: -2.3, escala: [s * (1 + .02 * tie * Math.sin(u * 40)), s, s], hincha: hin, t: u * .35, baja: .12, ladea: .35, mastica: u < A + 5.5 ? Math.abs(Math.sin(u * 8)) : 0 }); }
    else L.pon(w, { boca: [PUM[0], y + 42, PUM[1]], suelo: Jc.alzada, radio: 150, escala: 9, alto: 46, dura: 1.7 });
    const p = Jc.look; void p; const k = smooth(A + 4, A + 8, u), g = golpe(w, 9, 5, 44) + tie * (w < 0 ? .5 * Math.sin(u * 67) : 0); c.pos[0] = lerp(-268, -285, k); c.pos[1] = 62 + 6 * k; c.pos[2] = lerp(-412, -428, k); c.target[0] = -128; c.target[1] = 46 + g; c.target[2] = -190; c.fov = 42; c.roll = .02 + g * .002; c.near = 1; c.far = 60000; c.focus = c.aperture = 0; luz.sigue([PUM[0], y + 40, PUM[1]], 70); return c;
  }
  // ---- 12. Tres ciervos pequeños, una coronita y a casa ----
  const TRES = [[-.75, 1.5], [.7, 1.75], [.05, .75]], quedan = Array.from({ length: 26 }, (_, i) => ({ x: (R() - .5) * 11, z: -1.5 - R() * 9, y: R() * 6.28, f: R() }));
  function coronita(u, v, R) {
    Jc.ciervo.set({ escala: 0 }); plantada(u < Z + 2.95 || u > G.base); tienda.pon(u, { viento: .25, suelta: 0 }); luz.sigue(W(0, 0, 1, q1), 6); M.root.visible = H.root.visible = P.root.visible = true; empieza();
    for (const q of quedan) uno(true, { pos: W(q.x, suelo(q.x, q.z), q.z, pos), yaw: Y0 + q.y, scale: .46, clip: q.f < .5 ? 'pace' : 'mira', t: u + q.f * 9 }, { tono: q.f * 2 - 1, hincha: .32, cabezon: 1 }); acaba();
    const j2 = G.junta2, j3 = G.junta3, cz = 1.35, cx = -.25, salto = (w) => Math.abs(Math.sin(clamp(w) * PI * 2)) * .14; let i = 0; const pq = (x, y, z, yaw, s, o) => P.set(i++, { pos: W(x, y, z, pos), yaw: Y0 + yaw, scale: s, clip: 'mira', t: u + i * 3, visible: s > 0 }, { hincha: .32, cabezon: 1, tono: 0, ...o });
    if (u < j2) { const k = smooth(j2 - .45, j2, u); for (const [x, z] of TRES) pq(lerp(x, cx, k), salto((u - j2 + .45) / .45) * (k > 0), lerp(z, cz, k), lerp(.2 - x * .5, 0, k), .46); }
    else if (u < j3) { const k = smooth(j3 - .5, j3, u), b = muelle(u - j2); pq(cx, 0, cz, 0, .46 + .12 * b); for (const s of [-1, 1]) pq(lerp(cx + s * 2.4, cx, k), salto(k) * (k < 1), lerp(cz + .1, cz, k), -s * PI / 2 * (1 - k), .58); R.aviso('e2', W(cx, 1.62, cz, q1), u - j2, 'plata', { talla: 1.05 }); }
    else if (u < G.base + .3) { const b = muelle(u - j3); { const s = u > Z + 2.95; pq(s ? -.92 : cx, .10 * Math.abs(Math.sin((u - j3) * 6)) * (1 - smooth(Z + 2.4, Z + 2.7, u)), s ? -1.35 : cz, s ? .35 : 0, .58 + .16 * b, { oro: 1 }); } if (u < Z + 3) R.aviso('e3', W(cx, 2.25, cz, q1), u - j3, 'oro', { talla: 1.15 }); }
    for (; i < P.n; i++) P.set(i, { visible: false }); P.sube(); const f = Math.max(0, 1 - Math.abs(u - j2) * 5) * .6 + Math.max(0, 1 - Math.abs(u - j3) * 3.5); destello = f;
    const cr = G.crac, B = u - G.base, sube = B > 0 ? .10 * smooth(0, .5, B) + 16 * Math.max(0, B - 1.25) ** 2 : 0; if (u < Z + 2.95) { if (u < j3 - .1) N.pose('quieta', u); else N.pose('susto', u, { k: smooth(j3 - .1, j3 + .15, u) }); enMano(null); ana(.95, 0, -.35, -.15); return cam(-1.0, .62, 5.4, lerp(.05, .1, v / 3), lerp(.92, 1.0, smooth(Z + 1.6, Z + 2.1, u)), .6, lerp(33, 31, v / 3), { foco: [cx, .6, cz], ap: .006, g: golpe(u - j3, .02) }); }
    if (B < 0) { const k = smooth(cr - .55, cr - .05, u) * (1 - smooth(cr + .28, cr + .7, u)), h = smooth(cr + .3, cr + .7, u); if (h > 0 && k < .5) N.pose('da', u, { k: h, meta: [-.17, 1.30, .46] }); else N.pose('muerde', u, { k, tira: smooth(cr, cr + .2, u) }); ana(0, 0, 0, .04); enMano('coronita', 'R', { y: .03, z: .02, rx: lerp(.4, 1.2, h), talla: 1.3 }); cor.muerde(u > cr ? 1 : 0); if (u > G.coronita - .12 && u < G.marcador - .05) { const p = N.local(mano.pos), w = u - G.coronita; enMano('coronita', 'R', { y: .035, z: .03, rx: 1.25, ry: -.15 + .25 * w, talla: 1.3 }); return cam(p[0] - .10, p[1] + .10, p[2] + .46 - .04 * w, p[0] + .035, p[1] + .045, p[2], 30, { foco: [p[0], p[1] + .03, p[2] + .03], ap: .010, near: .03 }); } return cam(-.42, lerp(1.50, 1.42, v / 6), lerp(2.35, 2.0, (u - Z + 2.95) / 3.2), .05, 1.40, 0, 27, { foco: h > .5 ? [-.15, 1.3, .45] : cabezaAna, ap: .014, g: golpe(u - cr, .02) }); }
    // vuelve a la base: círculo de luz en la hierba, columna y a casa
    enMano(null); base.root.visible = true; W(0, .10, 0, q3); base.root.pos = [...q3]; base.root.dirty = true; base.pon(B); N.pose('base', u, { k: smooth(0, .35, B) }); ana(0, sube, 0, .04, { visible: sube < 14 }); expo = lerp(1, .6, smooth(0, .4, B)); return cam(-1.5, .95, lerp(5.4, 5.9, B / 1.8), 0, lerp(1.35, 1.75, B / 1.8), 0, 42, { foco: cabezaAna, ap: .004 });
  }
  
  return { root, luz, limpia, W, escenas: { pregunta, ana: presenta, regala, seLaLlevan: secuestro, decima, coronita }, get destello() { return destello; }, get expo() { return expo; }, get duro() { return duro; } };
}
