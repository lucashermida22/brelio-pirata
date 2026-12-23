// Ana de scout: cuerpo con uniforme, sombrero y mochila (con la lata en el bolsillo), y sus poses.
//   const N = await buildAna(E, { url, T })         T: cargaScout(E)
//   N.pose('da', t, { k, meta })                    pone el cuerpo (en su espacio: metros, mira a +Z, izquierda en +X)
//   N.pon(pos, yaw, { escala, mochila, visible })   lo coloca en el mundo y cuelga la mochila
//   N.mano('R')                                     dónde tiene cogido algo, en el mundo · N.cabeza() centro de la foto
import { m4, mulM, fromQT, trs, clamp, lerp, smooth, norm, sub, cross } from '../engine/math.js';
import { montaAna } from '../ana/prologo.js';
import { buildMochila } from './scout.js';
import { viajero } from './viajero.js';

const TAU = Math.PI * 2;
export async function buildAna(E, { url = null, T }) {
  const { C, B, P, conFoto } = await montaAna(E, { url, scout: T }), root = E.group(), V = viajero(C.objs), M = buildMochila(E, T), bulto = E.group(); bulto.add(M.root); root.add(C, bulto);
  const st = { pos: [0, 0, 0], yaw: 0, scale: 1, visible: true }, m = m4(), m1 = m4(), m2 = m4(), m3 = m4(), cab = [0, 0, 0], ma = { L: [0, 0, 0], R: [0, 0, 0] }, X = C.pose(0), iS = P.skel.index.Spine2 * 8;
  const espalda = trs(m4(), [0, 1.03, -.150], [.05, Math.PI, 0], .95), lado = (s) => (s === 'L' ? 1 : -1), mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  // lleva una mano desde donde esté hasta `q`
  const lleva = (s, q, polo, k = 1, arco = [0, 0, 0]) => { const h = B.pos(s + ' Hand'), g = Math.sin(clamp(k) * Math.PI); return B.alcanza(s, mix3(h, q, k).map((v, i) => v + arco[i] * g), polo); };
  const jarras = (k = 1) => { lleva('L', [.205, 1.045, .045], [1, .1, -.7], k); B.puño('L', .5); };
  const dedos = (s, F, a) => { const w = B.pos(s + ' Hand'), f = B.pos(s + ' Finger2'), th = B.pos(s + ' Finger0'), d = norm(sub(f, w)), l = norm(cross(d, sub(th, w))), ax = norm(cross(l, d)); for (const i of F) { B.gira(`${s} Finger${i}`, ax, lado(s) * 1.25 * a); B.gira(`${s} Finger${i}1`, ax, lado(s) * 1.1 * a); } };
  const pies = () => ['L', 'R'].map((s) => B.pos(s + ' Foot')), planta = (F, abre = 0, dz = [0, 0]) => ['L', 'R'].forEach((s, i) => B.alcanza(s, [F[i][0] + lado(s) * abre, F[i][1], F[i][2] + dz[i]], [lado(s) * .35, .1, 1], true));
  const agacha = (v, abre = .06, atras = 0) => { const F = pies(); B.mueve([0, -v, -atras]); planta(F, abre, [.08, -.10]); };
  const POSES = {
    quieta(t) { B.clip('idle', t); B.puño('R', .4).puño('L', .4); },
    // saludo scout: mano a la altura del hombro, tres dedos arriba y el pulgar sobre el meñique
    saludo(t, { k = 1, alto = 0 } = {}) { B.clip('idle', t); B.gira('Spine1', [1, 0, 0], -.05 * k).gira('Head', [1, 0, 0], -.04 * k); jarras(k); lleva('R', [-.335 + .05 * alto, 1.50 + .34 * alto, .085], [-.6, -1, -.2], k, [-.1, 0, .2]); if (k > .4) { const w = B.pos('R Hand'), f = B.pos('R Finger2'); B.q('R Hand', entre(sub(f, w), [.05, 1, .10])); B.gira('R Hand', [0, 1, 0], -1.2 * k); dedos('R', [4], k); dedos('R', [0], .35 * k); } },
    // da algo con la derecha; meta: dónde va la mano
    da(t, { k = 1, meta = [-.12, 1.22, .60], mira = 0 } = {}) { B.clip('idle', t); B.gira('Spine', [1, 0, 0], .10 * k).gira('Spine1', [0, 1, 0], .18 * k).gira('Head', [0, 1, 0], mira); jarras(k); lleva('R', meta, [-.8, -.6, -.2], k, [0, .05, .1]); if (k > .3) { const w = B.pos('R Hand'), f = B.pos('R Finger2'); B.q('R Hand', entre(sub(f, w), mix3(norm(sub(f, w)), [.15, .10, 1], k))); dedos('R', [1, 2, 3, 4], .42 * k); } },
    // susto: manos arriba y el cuerpo hacia atrás
    susto(t, { k = 1 } = {}) { B.clip('idle', t); const v = Math.sin(t * 27) * .02 * k; B.gira('Spine1', [1, 0, 0], -.16 * k).gira('Head', [1, 0, 0], -.10 * k); for (const s of ['L', 'R']) lleva(s, [lado(s) * .42, 1.78 + v * lado(s), .16], [lado(s), -.6, -.2], k); },
    // sentada: caderas a `alto` del suelo y las piernas por delante; brazos: 'arriba' | 'mapa' | 'palmas' | 'lata' (sujeta algo en las rodillas) | 'regazo'
    sentada(t, { alto = .42, brazos = 'regazo', bota = 0, cruza = 0 } = {}) { B.clip('idle', t); const y = B.pos('Pelvis')[1]; B.mueve([0, alto - y + bota, 0]); for (const s of ['L', 'R']) B.alcanza(s, cruza ? [-lado(s) * .10, alto - .28, .34] : [lado(s) * .20, Math.max(.09, alto - .36), .46], cruza ? [lado(s) * 1.4, .3, .6] : [lado(s) * .3, 1, .5], true); const h = B.pos('Spine2'), w = Math.sin(t * 9) * .03;
      if (brazos === 'arriba') for (const s of ['L', 'R']) lleva(s, [lado(s) * (.40 + w), h[1] + .52 + w * lado(s), .08], [lado(s), -.5, -.3]); else if (brazos === 'mapa') { B.gira('Head', [1, 0, 0], .22); for (const s of ['L', 'R']) lleva(s, [lado(s) * .20, h[1] - .10, .36], [lado(s), -1, -.2]); } else if (brazos === 'palmas') { const c = .035 + .11 * Math.abs(Math.sin(t * Math.PI * 2)); for (const s of ['L', 'R']) lleva(s, [lado(s) * c, h[1] + .02, .34], [lado(s), -.8, -.2]); } else if (brazos === 'lata') { B.gira('Spine1', [1, 0, 0], .12).gira('Head', [1, 0, 0], .20); for (const s of ['L', 'R']) lleva(s, [lado(s) * .125, alto + .15, .27], [lado(s), -.3, -.6]); } else for (const s of ['L', 'R']) lleva(s, [lado(s) * .13, h[1] - .26, .30], [lado(s), -.4, -.5]);
      for (const s of ['L', 'R']) B.puño(s, brazos === 'mapa' ? .8 : brazos === 'lata' ? .3 : .15); },
    // con algo entre las manos, a la altura del pecho; abre: levanta la tapa con la derecha
    enseña(t, { k = 1, alto = 1.20, cerca = .34, abre = 0, ancho = .105 } = {}) { B.clip('idle', t); B.gira('Head', [1, 0, 0], .20 * k); lleva('L', [ancho, alto, cerca], [1, -.8, -.3], k); lleva('R', [lerp(-ancho, -.40, abre), alto + .16 * Math.sin(abre * Math.PI) - .02 * abre, cerca], [-1, -.8, -.3], k); B.puño('L', .3).puño('R', .3); },
    // rebusca doblada sobre la mochila; a: vaivén de los brazos
    rebusca(t, { k = 1, hondo = .75 } = {}) { B.clip('idle', t); agacha(.22 * k, .10, .10 * k); B.gira('Spine', [1, 0, 0], .55 * k).gira('Spine1', [1, 0, 0], .30 * k).gira('Head', [1, 0, 0], .10 * k); const v = Math.sin(t * 11); lleva('L', [.10, hondo - .06 * v, .55], [1, .2, -.3], k); lleva('R', [-.10, hondo + .06 * v, .55], [-1, .2, -.3], k); },
    // muerde: la mano derecha a la boca de la foto
    muerde(t, { k = 1, tira = 0 } = {}) { B.clip('idle', t); B.gira('Head', [1, 0, 0], -.05 + .10 * tira); jarras(k); lleva('R', [-.10 - .06 * tira, 1.455 - .10 * tira, .30 + .05 * tira], [-1, -.7, 0], k, [0, 0, .12]); dedos('R', [1, 2, 3, 4], .5 * k); },
    // volver a la base: brazos cruzados, quieta, flotando un poco
    base(t, { k = 1, sube = 0 } = {}) { B.clip('idle', t); lleva('L', [-.10, 1.205, .23], [1, -.7, .2], k); lleva('R', [.10, 1.165, .26], [-1, -.7, .2], k); B.gira('Head', [1, 0, 0], -.08 * k); B.puño('L', .3).puño('R', .3); if (sube) B.mueve([0, sube, 0]); },
    // juega: la derecha arrastra una pieza por el tablero
    juega(t, { x = 0, k = 1 } = {}) { B.clip('idle', t); B.gira('Spine', [1, 0, 0], .16 * k).gira('Head', [1, 0, 0], .16 * k); jarras(k); lleva('R', [-.15 + .30 * x, 1.15, .52], [-1, -.5, -.2], k); dedos('R', [2, 3, 4], .9 * k); },
    // toca la guitarra de buildGuitarra(): la izquierda en el mástil, la derecha rasguea. t en compases
    guitarra(t, { k = 1 } = {}) { B.clip('idle', t); const r = Math.sin(t * TAU * 2), m = Math.sin(t * Math.PI); B.gira('Spine', [0, 0, 1], .05 * m).gira('Head', [0, 0, 1], .10 * m).gira('Head', [0, 1, 0], .10); lleva('L', [.345 + .03 * Math.floor(((t % 4) + 4) % 4 / 2), 1.235, .235], [.7, -1, -.4], k); lleva('R', [-.075, 1.055 + .055 * r, .275], [-1, -.5, -.5], k); B.puño('L', .75).puño('R', .45); },
    // tira algo a lo lejos: k 0–1
    tira(t, { k = 0 } = {}) { B.clip('idle', t); const a = smooth(0, .45, k), b = smooth(.45, .62, k); B.gira('Spine1', [0, 1, 0], -.45 * a + .75 * b).gira('Spine', [1, 0, 0], -.10 * a + .22 * b); lleva('R', mix3([-.42, 1.62, -.34], [-.10, 1.52, .55], b), [-1, .1, -.3], a); lleva('L', mix3([.30, 1.38, .42], [.38, 1.05, -.10], b), [1, -.5, -.2], a); },
  };
  const mundo = (p, o) => { const c = Math.cos(st.yaw) * st.scale, s = Math.sin(st.yaw) * st.scale; o[0] = st.pos[0] + p[0] * c + p[2] * s; o[1] = st.pos[1] + p[1] * st.scale; o[2] = st.pos[2] - p[0] * s + p[2] * c; return o; };
  const api = {
    root, B, M, lata: M.L, conFoto, foto: V.foto, /** dónde está ahora: { pos, yaw, scale, visible } */ sitio: st,
    pose(n, t, o) { POSES[n](t, o); return api; },
    pon(pos, yaw, { escala = 1, mochila = true, visible = true } = {}) {
      for (let i = 0; i < 3; i++) st.pos[i] = pos[i]; st.yaw = yaw; st.scale = escala; st.visible = visible; C.set(0, st); C.flush(); V.en(pos); root.visible = visible; bulto.visible = mochila; if (mochila) { fromQT(m, X[iS], X[iS + 1], X[iS + 2], X[iS + 3], X[iS + 4], X[iS + 5], X[iS + 6]); mulM(m2, trs(m3, pos, [0, yaw, 0], escala), mulM(m1, m, espalda)); bulto.matrix = m2; } return api;
    },
    mano(s) { const a = B.pos(s + ' Finger11'), b = B.pos(s + ' Finger01'), c = B.pos(s + ' Finger21'); return mundo([0, 1, 2].map((i) => (a[i] + b[i] + c[i]) / 3), ma[s]); },
    // cuelga un objeto del sitio donde esté ella (metros de su cuerpo)
    cuelga(o, p, r = [0, 0, 0], s = 1) { o.matrix = mulM(o.matrix || m4(), trs(m3, st.pos, [0, st.yaw, 0], st.scale), trs(m1, p, r, s)); o.dirty = true; },
    cabeza() { const h = B.pos('Head'); return mundo([h[0], h[1] + .09, h[2] + .12], cab); },
    local(q) { const x = q[0] - st.pos[0], z = q[2] - st.pos[2], c = Math.cos(st.yaw) / st.scale, s = Math.sin(st.yaw) / st.scale; return [x * c - z * s, (q[1] - st.pos[1]) / st.scale, x * s + z * c]; },
  };
  api.pose('quieta', 0).pon([0, 0, 0], 0); return api;
}
const entre = (a, b) => { const u = norm(a), v = norm(b), c = cross(u, v), d = clamp(u[0] * v[0] + u[1] * v[1] + u[2] * v[2], -1, 1), l = Math.hypot(...c); if (l < 1e-6) return [0, 0, 0, 1]; const k = Math.acos(d) / 2, s = Math.sin(k) / l; return [c[0] * s, c[1] * s, c[2] * s, Math.cos(k)]; };
