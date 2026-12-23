// Lo que pasa en el foso de la Ciudadela en «No vendemos galletas»: el ciervo que pregunta, Ana, la galleta y el secuestro.
//   const F = buildFoso(E, { Jc, N, C, T })      Jc: buildJaca · N: buildAna · C: buildPoros · T: cargaScout
//   F.escenas.pregunta(u, v, R) → cámara         u: segundo de la escena · v: desde que empieza el trozo · R: rótulos (R.aviso pega un icono a un punto del mundo)
// Todo va en metros de Ana: ella en el origen, de cara a +z, la izquierda de Ana en +x y el suelo en y = 0. El foso corre a lo largo de z. enSitio() lo lleva a Jaca.
import { clamp, lerp, smooth, wobble, curve, rng } from '../engine/math.js';
import { CIERVO, enSitio, jaca as subida, T as TA } from '../ana/camaras.js';
import { luzFoso } from '../ana/luz-foso.js';
import { buildGalleta } from './poro.js';
import { buildTienda } from './tienda.js';
import { buildHuida } from './huida.js';
import { G, ES, rebota, muelle, golpe } from './reloj.js';

const PI = Math.PI, TIENDA_POS = [2.35, 0, -1.7];
export function buildFoso(E, { Jc, N, C, T }) {
  let expo = 1, duro = 1;      // expo: a favor del sol el foso se quema y hay que cerrar el diafragma
  const root = E.group(), { pos: S0, yaw: Y0 } = Jc.sitio, sY = Math.sin(Y0), cY = Math.cos(Y0), luz = luzFoso(E, Jc), g1 = C.gloton(), M = C.manada(22, { macho: 1, largo: 3 }), H = C.manada(10, { macho: 0, largo: 3 });
  const tienda = buildTienda(E), gal = buildGalleta(E), mano = E.group(), dulce = E.group(); mano.add(dulce); dulce.add(gal.root); root.add(luz.root, g1.root, M.root, H.root, tienda.root, mano);
  // de metros de Ana al mundo
  const W = (x, y, z, o = [0, 0, 0]) => { o[0] = S0[0] + x * cY + z * sY; o[1] = S0[1] + y; o[2] = S0[2] - x * sY + z * cY; return o; }, suelo = (x, z) => { const q = W(x, 0, z, sq); return Jc.piso(q[0], q[2]) - S0[1]; }, sq = [0, 0, 0], q1 = [0, 0, 0], q2 = [0, 0, 0], q3 = [0, 0, 0];
  const c = { pos: [0, 0, 0], target: [0, 0, 0], fov: 35, roll: 0, focus: 0, aperture: 0, near: .1, far: 60000, up: [0, 1, 0] };
  const cam = (px, py, pz, tx, ty, tz, fov, { foco = null, ap = 0, roll = 0, near = .1, g = 0 } = {}) => { c.pos[0] = px; c.pos[1] = py; c.pos[2] = pz; c.target[0] = tx + g * .6; c.target[1] = ty + g; c.target[2] = tz; c.fov = fov; c.roll = roll + g * .4; c.near = near; c.far = 60000; c.aperture = ap; c.focus = ap ? Math.hypot(foco[0] - px, foco[1] - py, foco[2] - pz) : 0; return enSitio(c, Jc.sitio); };
  const ana = (x, y, z, yaw = 0, o) => N.pon(W(x, y, z, q1), Y0 + yaw, o), glotón = (x, y, z, yaw, o) => g1.pon({ pos: W(x, y, z, q2), yaw: Y0 + yaw, ...o });
  const enMano = (que, s, o = {}) => { gal.root.visible = que === 'galleta'; mano.visible = !!que; if (!que) return; const m = N.mano(s); mano.pos = [m[0] + (o.x || 0), m[1] + (o.y || 0), m[2] + (o.z || 0)]; mano.rot = [0, Y0 + (o.ry || 0), 0]; dulce.rot = [o.rx ?? 1.15, 0, o.rz || 0]; dulce.dirty = true; mano.scale = o.talla || 1; mano.dirty = true; };
  const plantada = (visible = true) => { tienda.root.visible = visible; W(...TIENDA_POS, q3); tienda.root.pos = [...q3]; tienda.root.rot = [0, Y0 - .5, 0]; tienda.root.scale = 1; tienda.root.dirty = true; };
  function limpia() { expo = duro = 1; for (const o of [g1.root, M.root, H.root, tienda.root, mano]) o.visible = false; N.root.visible = false; Jc.ciervo.set({ escala: null }); Jc.ciervos.huye(0); luz.root.visible = true; }

  // ---- la manada quieta: tres filas mirando a Ana, cada ciervo con su sitio y su manía ----
  const R = rng(12), FILA = Array.from({ length: 24 }, (_, i) => { const f = i < 6 ? 0 : i < 14 ? 1 : 2, n = [6, 8, 10][f], j = i - [0, 6, 14][f], x = (j - (n - 1) / 2) * [1.45, 1.35, 1.25][f] + (R() - .5) * .5; return { x: x + (f === 0 ? Math.sign(x) * .75 : 0), z: 6.2 + f * 2.7 + (R() - .5) * 1.0, m: i % 3 !== 1, e: .9 + R() * .2, f: R(), yaw: PI + (R() - .5) * .5, alza: R() * .55 }; });
  const pos = [0, 0, 0]; let nm = 0, nh = 0; const empieza = () => { nm = nh = 0; }, uno = (m, s, d) => { if (m && nm < M.n) M.set(nm++, s, d); else if (nh < H.n) H.set(nh++, s, d); }, acaba = () => { for (; nm < M.n; nm++) M.set(nm, { visible: false }); for (; nh < H.n; nh++) H.set(nh, { visible: false }); M.sube(); H.sube(); };
  function mirones(u) {
    M.root.visible = H.root.visible = true; empieza(); FILA.forEach((q) => { const w = u - G.avisos + .75 - q.alza, k = smooth(0, .3, w); uno(q.m, { pos: W(q.x, suelo(q.x, q.z), q.z, pos), yaw: Y0 + lerp(q.yaw + .9 * (q.f - .5), PI + Math.atan2(q.x, q.z), k), scale: q.e, clip: 'pace', t: u * .8 + q.f * 9, clip2: 'mira', t2: u + q.f * 7, blend: k }, { tono: q.f * 2 - 1 }); }); acaba();
  }
  // ---- la manada en marcha hacia −z, con la tienda y Ana encima: z0 es dónde va el centro ----
  const estampida = buildHuida(E, { N, M, H, tienda, W, yaw: Y0, R });
  const cabezaAna = [0, 1.62, .1];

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
  function regala(u, v, R) {
    Jc.ciervo.set({ escala: 0 }); plantada(); tienda.pon(u, { viento: .3, suelta: 0 }); luz.sigue(W(0, 0, 1, q1), 5); g1.root.visible = true; const b = G.muerde1, w = u - b, k = smooth(ES.regala[0] + .5, ES.regala[0] + 1.4, u), I = muelle(u - G.crece1), e = 1 + .16 * I, h = .13 * I;
    if (u < 17.55) {
      const cerca = smooth(b - .55, b - .02, u), masca = w > 0 && w < 1.6 ? Math.abs(Math.sin(w * 11)) : 0; N.pose('da', u, { k: k * (1 - .85 * smooth(b + .25, b + .8, u)), mira: .12 }); ana(0, 0, 0, .22); enMano(w < .08 ? 'galleta' : null, 'R', { y: .012, z: .02, rx: 1.0 });
      if (w < .08) gal.muerde(w > -.04 ? .6 : 0); const m = glotón(.05, 0, lerp(2.12, 1.74, cerca) + .22 * I, PI + .08, { t: u, escala: e, hincha: h, baja: lerp(.02, .20, cerca) - .12 * smooth(.2, .6, w), mastica: masca, saca: smooth(-.5, -.2, w) * (1 - smooth(-.02, .1, w)) + smooth(1.3, 1.5, w) });
      for (let i = 0; i < 5; i++) R.aviso('c' + i, [m[0] + (i - 2) * .17, m[1] + .16 + .1 * (i % 2), m[2]], w - .35 - i * .13, 'corazon', { dura: 1.25, sube: .9, talla: .8 + .25 * (i % 3), gira: (i - 2) * 9 });
      R.aviso('mas', [m[0], m[1] + .65, m[2]], w - .02, 'mas', { dura: .8, sube: 1.4 }); expo = .85; duro = .35; return cam(lerp(2.95, 2.65, v / 4.5), 1.30, lerp(2.75, 2.55, v / 4.5), lerp(-.05, 0, v / 4), 1.46, .74, 42, { foco: [0, 1.4, .7], ap: .008, g: golpe(u - G.crece1, .02) });
    }
    if (u < 19.35) {      // y entonces lo ven los demás
      mirones(u); glotón(-.1, 0, 3.9, PI - .15, { t: u, fino: false, escala: 1.16, hincha: .13, mastica: Math.abs(Math.sin(u * 10)) * (1 - smooth(18.4, 18.7, u)), ladea: .1 * Math.sin(u * 3) });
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
  return { root, luz, limpia, W, escenas: { pregunta, ana: presenta, regala, seLaLlevan: secuestro }, get expo() { return expo; }, get duro() { return duro; } };
}
