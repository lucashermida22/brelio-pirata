// La gente de la rave de Álvaro: jacuzzi, fiesta, visita y drop. El decorado lo pone D.dominio.sala(u) y el estilo de Mati, D.jojo.viste(u). Contrato: docs/SAGRADA-PIEZAS.md
//   rave-baile.js: el público y sus bailes · rave-cosas.js: banderas, espuma, jacuzzi volador, volante de láseres y mesa · rave-tiempos.js: pulsos y sitios, compartidos con dominio.js
// Además devuelve: publico(u, { morado }) para los planos de dominio.js en los que se ve la pista, y mando(u), −1…1, hacia dónde gira Lucas los láseres.
import { m4, mulM, clamp, lerp, lerp3, smooth, invert, trs } from '../engine/math.js';
import { posador } from '../memes/cuerpos.js';
import { coloca } from '../memes/cosas.js';
import * as C from '../secretos/lucas-cosas.js';
import { COSAS } from './elenco.js';
import { createPublico, reparte } from './rave-baile.js';
import * as V from './rave-cosas.js';
import { PULSO, RAVE } from './rave-tiempos.js';
import './rave.css';

const PACK = new URL('../assets/gente.pack', import.meta.url).href, COLOR = new URL('../assets/gente_c.webp', import.meta.url).href, NORMAL = new URL('../assets/gente_n.webp', import.meta.url).href;
const PI = Math.PI, TAU = PI * 2, DER = PI / 2, bmp = async (u) => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
// pulsos desde el primer bombo (T.dominio). Cada plano empieza en compás: jacuzzi 8, fiesta 16, visita 28, drop 32
const POSA = 12, CORTES = [16, 19, 22, 25, 28], ESTRIBILLO = 36;

export async function crearRave(D) {
  const { T, E, K, c_, toma, low } = D; if (!T.basta) return { planos: {}, en: {}, relleno: {}, piezas: [] };
  const [PK, ic, nn] = await Promise.all([E.pack(PACK), bmp(COLOR), bmp(NORMAL)]), claro = RAVE.pista.claro, cuba0 = [claro[0], 0, claro[2]], MESA = RAVE.mesa, LUCAS = [8.4, 0, 16.4];
  const sitios = reparte(RAVE.pista, low ? 64 : 150, RAVE.puerta);
  const Pu = await K.pieza('público de la rave', () => createPublico(E, PK, { mapa: E.tex(ic, { srgb: true, wrap: 'clamp', aniso: 4 }), normal: E.tex(nn, { srgb: false, wrap: 'clamp' }) }, { n: sitios.length, sitios }));
  const Bn = await K.pieza('banderas del público', () => V.createBanderas(E, 5)), To = await K.pieza('bandera de Alex', () => V.createToalla(E, PK.skel.bind.subarray(PK.skel.index.Spine2 * 16, PK.skel.index.Spine2 * 16 + 16)));
  const Na = await K.pieza('platillo de Alex', () => V.createNave(E, D.Al.RC)), Es = await K.pieza('espuma', () => V.createEspuma(E, { n: low ? 220 : 520, pos: cuba0 })), Pm = await K.pieza('pompas', () => V.createPompas(E, { n: low ? 40 : 110, pos: cuba0 }));
  const Vo = await K.pieza('volante de láseres', () => V.createVolante(E)), Me = await K.pieza('mesa de Gaudí', () => V.createMesa(E)), Ra = await K.pieza('rayos del estribillo', () => V.createRayos(E)), Br = await K.pieza('barras de luz', () => V.createBarras(E)), Pt = await K.pieza('puerta de Mati', () => V.createPuerta(E));
  const LM = await K.letras('rave', [[9.8, 3.0, 25.1, .95, .15], [9.6, 2.0, 24.7, .75, -.1], [9.9, 3.1, 29.0, .9, -.18], [9.5, 2.15, 29.4, .7, .1]].map(([x, y, z, h, giro], i) => ({ pos: [x, y, z], h, giro, t: .1 + i * .09 })));
  // Gaudí con el cuerpo libre para pinchar: la misma malla y los mismos gestos, posado hueso a hueso, y sus cascos
  const Gd = await K.pieza('Gaudí DJ', () => { const G = D.G, g = E.crew(G.P, { count: 1, live: true, meshes: [...G.crew.objs.map((o) => ({ geo: o.geo, mat: o.mat, cast: o.cast })), { geo: C.alHueso(V.cascos(), G.P, 'Head'), mat: E.mat({ name: 'cascos de Gaudí', surf: `void surf(inout Surface s){ ${COSAS} }` }) }] }); return { root: g, crew: g, B: posador(G.P, g.pose(0)) }; });

  // quién lleva bandera: cuatro repartidos por la pista, lejos unos de otros
  const con = []; for (const q of [[-5.2, 20.5], [5.0, 20.8], [-4.6, 28.4], [4.4, 29.2]]) { let m = null, d0 = 9; for (const g of Pu.gente) { const d = Math.hypot(g.pos[0] - q[0], g.pos[2] - q[1]); if (d < d0 && !g.bandera) { d0 = d; m = g; } } if (m) { m.bandera = true; con.push(m); } }
  const pulso = (u) => (u - T.dominio) / PULSO, golpe = (b) => (b < 0 ? 0 : Math.exp(-(b - Math.floor(b)) * 4.2)), M_ = m4();
  const mando = (u) => { const b = pulso(u); return .95 * Math.sin(b * PI / 4) * smooth(8, 10, b); };

  // el del flotador: una pasada en volandas, de la derecha del fondo hacia la tarima
  const surfea = (b) => { const k = clamp((b - 23.6) / 5.2); return [lerp(5.6, -4.9, k), 0, lerp(27.6, 19.6, k)]; };

  // ---- la pista ----
  function publico(u, { morado = 0, baila = 1, pasillo = null } = {}) {
    const b = pulso(u), s = surfea(b), hay = b > 21 && b < 28.5; if (b < -.1) return;
    for (const g of Pu.gente) g.lleva = hay ? smooth(2.1, .9, Math.hypot(g.pos[0] - s[0], g.pos[2] - s[2])) : 0;
    K.ve(Pu, true); Pu.paso(b, { agacha: smooth(33, 34.4, b) * (1 - smooth(35.86, 36.1, b)) * baila, salto: b - ESTRIBILLO, para: morado, golpe: morado ? 0 : golpe(b), pasillo });
    K.ve(Bn, true); Bn.estado(golpe(b), morado); for (let i = 0; i < Bn.L.length; i++) { const g = con[i]; if (!g || !g.sale) { Bn.L[i].visible = false; continue; } const h = Pu.mano(g, M_), w = Math.sin(b * PI / 2 + i); Bn.pon(i, [h[12], h[13] - .55, h[14]], .10 + .06 * w, .16 * w, i % 2 ? .35 : -.35); }
    if (b > POSA) { const t = (b - POSA) * PULSO; K.ve(Es, true); Es.set(t, 1 - .45 * smooth(9, 15, t)); Es.mat.u.uMorado = morado; if (!morado) { K.ve(Pm, true); Pm.set(t); } }
  }
  // Alex en su jacuzzi: baja en espiral desde la bóveda, aterriza en el pulso 12 y ya no sale del agua
  const alturaAlex = (b) => { const k = clamp((POSA - b) / 5.2); return 27 * k * k * (1.55 - .55 * k); };
  function alex(b, u, morado = 0) {
    const y = alturaAlex(b), v = (b - POSA) * PULSO, w = Math.max(0, POSA - b), bot = v > 0 ? .16 * Math.abs(Math.sin(v * 11)) * Math.exp(-v * 5) : 0, bal = clamp(y / 3), m = coloca(m4(), [cuba0[0] + 1.1 * Math.sin(w * .9) * clamp(y / 8), y + bot + .06, cuba0[2]], .55 * w * clamp(y / 2) + .15, .10 * Math.sin(w * 2.3) * bal, .12 * Math.sin(w * 1.7 + 1) * bal);
    K.ve(D.Al, true); D.Al.set(m, { clip: v > 0 ? 'grita2' : 'grita', t: u, vuela: 0, agita: v > 0 ? .25 + .75 * Math.exp(-v * 2) : .15, yaw: 0 }); K.ve(To, true); To.sigue(D.Al.hueso('Spine2')); To.mat.u.uMorado = morado; To.mat.u.uGolpe = golpe(b);
    K.ve(Na, true); Na.pon(m, y, morado ? 0 : smooth(-.02, .5, y) * .95 + .05); return m;
  }
  const lucas = (b, u, k = 1) => {
    const g = golpe(b), giro = mando(u), m = coloca(m4(), LUCAS, PI * 0 - .42); K.ve(Vo, true); Vo.set(m, giro, k, g); K.ve(D.Lu, true);
    D.Lu.set({ matrix: mulM(m4(), m, trs(m4(), [0, Vo.H, 0], [0, 0, 0], 1)), clip: 'idle', t: u, posa(B) { B.mueve([giro * .10, -.045 * g, 0]).gira('Spine1', [0, 0, 1], -giro * .16).gira('Head', [1, 0, 0], .14 * g - .05); for (const [S, s] of [['L', 1], ['R', -1]]) { B.alcanza(S, [s * .12, .10, s * .03], [s * .2, 0, 1], true); const a = giro - s * 1.15; B.alcanza(S, [-Math.sin(a) * Vo.r, Vo.centro[1] - Vo.H + Math.cos(a) * Vo.r * .94, Vo.centro[2] - .05 - Math.cos(a) * Vo.r * .34], [s, -.7, -.2]).puño(S, .9); } } });
  };
  // Ana entra al galope por la nave lateral y se encabrita con las barras de luz en alto
  const ana = (b, u) => { const v = (b - 18.2) * PULSO, para = .98, z = v < para ? 21.6 + 11.2 * (para - v) : 21.6 - .25 * (1 - Math.exp(-(v - para) * 4)), m = coloca(m4(), [-11.7, 0, z], PI - .10 * smooth(para - .25, para + .15, v)); D.amazona(m, v < para ? 'galope' : 'encabritado', v < para ? v + 5 : (v - para) * 1.15 + .12, smooth(.35, .8, v));
    K.ve(Br, true); for (const [i, S] of [[0, 'R'], [1, 'L']]) { const h = D.An.hueso(S + ' Finger1'); Br.pon(i, [h[12], h[13], h[14]], -.5 + .5 * Math.sin(b * PI + i), (i ? 1 : -1) * (.5 + .6 * Math.sin(b * PI))); } };
  const sarrios = (b, u) => {
    K.ve(D.SR, true); D.SR.vacia();      // la altura de `pos` solo decide quién lleva pelo: los de atrás y el plano general, sin él
    const n = low ? 6 : 8; for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, j = i >> 1, p = b + (j % 2) * .5, f = ((p % 1) + 1) % 1, y = 4 * f * (1 - f) * (1.0 + .35 * D.az(i, 3)), x = s * (2.5 + j * 1.05), z = 15.9 - (j % 2) * 1.3 + D.az(i, 2) * .3; D.SR.pon(i, { pos: [x, b < CORTES[3] && j === 0 ? 1.2 + y : 60, z], matrix: coloca(m4(), [x, RAVE.tarima.y + y, z], -s * .5 + .25 * Math.sin(b + i), .30 * Math.cos(f * PI), 0, [0, .5, 0], 1.12), clip: 'bota', t: f, data: [D.az(i, 1) * 2 - 1, 0, 0, 0] }); }
  };
  const ataud = (b) => { D.portadores([0, RAVE.tarima.y, 14.6], 0, (b - 4) * (60 / 126)); const c = D.Dp.root.children[3]; if (D.Co) K.ve(D.Co, false); c.visible = true; };
  const flotador = (b, u) => { const p = surfea(b), k = golpe(b); D.X.gags?.libre?.((g) => D.flota(g, coloca(m4(), [p[0], 2.10 + .22 * k + .05 * Math.sin(u * 9), p[2]], -2.2 + .35 * Math.sin(b * .8), -1.42 + .10 * Math.sin(b * 2.1), .12 * Math.sin(b * 1.3), [0, 0, 0]), 'viva', u)); };
  // Gaudí pincha: la mano derecha rasca el plato y la izquierda aprieta el casco; antes del estribillo las dos arriba, y a botar
  const gaudi = (b, u) => {
    const giro = PI * (1 - smooth(32, 33.7, b)), sube = smooth(31.6, 32.6, b), g = golpe(b), antes = smooth(33.8, 34.8, b), suelta = smooth(35.82, 36, b), ya = Math.max(0, b - ESTRIBILLO), bota = b > ESTRIBILLO ? Math.abs(Math.sin((b - ESTRIBILLO) * PI)) * .20 : 0, m = coloca(m4(), [MESA[0], MESA[1] - 1.25 * (1 - sube), MESA[2] - .30], giro);
    K.ve(Me, true); Me.set(m, [b * PULSO * 3.5, b * PULSO * 3.5 * (1 - antes) + (antes ? 0 : .5 * Math.sin(b * TAU * 2))], g); K.ve(D.Ge, true);
    D.G.viento[0] = 5 * Math.sin(u * 5) * .4; D.G.viento[1] = 1.2 + 1.5 * suelta; D.G.viento[2] = -(4.5 + 4 * suelta) - Math.sin(u * 13); const mg = mulM(m4(), m, trs(m4(), [0, .12 + bota, .02], [0, 0, 0], 1));
    D.gaudi({ matrix: mg, clip: 'espera', t: u, gesto: suelta ? [0, 1, .2, 0, 0] : [0, .55 * (1 - antes), .75 * antes, 0, 0], lagrimas: 0 }); D.G.crew.visible = false;
    const B = Gd.B; B.clip('espera', 0); const p = B.pos('Pelvis'); B.mueve([.05 * Math.sin(b * PI), -.05 * g, 0]).gira('Spine', [1, 0, 0], .16 - .22 * Math.max(antes * .5, suelta)).gira('Spine2', [0, 1, 0], .16 * Math.sin(b * PI) * (1 - antes)).gira('Head', [1, 0, 0], .20 * g * (1 - antes) - .16 * suelta);
    for (const [S, s] of [['L', 1], ['R', -1]]) B.alcanza(S, [s * .15, .10 + (bota ? .06 : 0), s * .02], [s * .2, 0, 1], true);
    const h = B.pos('Head'), plato = [-.72 + .05 * Math.sin(b * TAU * 2), Me.H + .10, Me.Z - .02 + .05 * Math.cos(b * TAU * 2)], alto = [-.34 - .05 * g, 2.02, .16], abajo = [-.10, Me.H + .10, Me.Z], r1 = lerp3(plato, alto, antes), fin = ya > 0 ? lerp3(abajo, [-.42, 2.05 - .10 * g, .14], smooth(.35, 1, ya)) : lerp3(r1, abajo, smooth(35.55, 35.98, b));
    B.alcanza('R', fin, [-1, -.5, -.1]); B.alcanza('L', lerp3([h[0] + .17, h[1] + .07, h[2] + .06], [.42, 2.03 - .10 * g, .14], ya > 0 ? smooth(.35, 1, ya) : 0), [1, -.2, .3]);
    if (antes && ya < .3) B.puño('R', .8 * antes); K.ve(Gd, true); Gd.crew.set(0, { matrix: mg, visible: true }); Gd.crew.flush();
  };
  // luces de la gente: pocas y siempre de colores; las del decorado las pone dominio.js
  const luz = (pos, color, radius, k = 1) => D.L.push({ pos, color: color.map((c) => c * k), radius });
  const ROSA = [15, 2.2, 8], CIAN = [2, 9, 15], VERDE = [4.5, 14, 2], CALIDA = [16, 11, 7];
  const sacude = (c, b, k = 1) => { const g = golpe(b) * .035 * k; c.pos = [c.pos[0], c.pos[1] - g, c.pos[2]]; c.target = [c.target[0], c.target[1] + g * 1.6, c.target[2]]; return c; };

  const sala = (u, k = 1) => D.dominio.sala(u, k, { mando: mando(u) });      // el decorado gasta 5 de las 8 luces de punto: aquí, tres por plano como mucho

  const planos = {
    // Alex se une: baja de la bóveda como un platillo, aterriza en el golpe y lo llena todo de espuma
    jacuzzi(u, v) {
      const b = pulso(u), g = golpe(b), y = alturaAlex(b); sala(u); publico(u, { pasillo: b < 10.4 ? [2.6, 31.8, .3, 25, 1.5, 1] : b < 13.4 ? [-2.4, 31.6, 0, 25, 1.5, 1.6] : [1.4, 28.6, 0, 25, 1.4, 1] }); alex(b, u); lucas(b, u, .5);
      luz([.6, y + 3.4, 29.2], CALIDA, 11, .55); luz([0, Math.max(.6, y - .8), 25], [7, 11, 17], 10, 1.6 * smooth(0, 1, y) * lerp(.22, 1, smooth(.5, 7, y))); luz([-4, 5.2, 18.5], ROSA, 13, .4 + .5 * g);
      if (b < 10.4) D.cam = toma((b - 8) / 2.4, { pos: [2.6, 1.55, 31.6], target: [.2, 11.5, 24.6], fov: 62 }, { pos: [2.2, 1.6, 31.2], target: [.1, 6.2, 24.8], fov: 60 });
      else if (b < 13.4) D.cam = K.tiembla(toma((b - 10.4) / 3, { pos: [-2.4, 2.35, 31.4], target: [0, lerp(1.5, y + 1.2, .75), 25], fov: 52 }, { pos: [-1.7, 2.1, 30.4], target: [0, 1.35, 25], fov: 50 }), u, b > POSA ? 1.6 * Math.exp(-(b - POSA) * 1.6) : .2);
      else D.cam = sacude(toma((b - 13.4) / 2.6, { pos: [1.35, 1.95, 28.3], target: [0, 1.62, 25], fov: 42 }, { pos: [.7, 1.9, 27.8], target: [0, 1.66, 25], fov: 40 }), b);
      D.di(u, T.jacuzzi + PULSO * 5.4, () => D.rot('bocata', '¿ESTO ES BERLÍN?', 'ALEX')); D.di(u, T.fiesta - .06, D.fuera);
    },
    // Y el resto: cuatro cortes de tres pulsos
    fiesta(u, v) {
      const b = pulso(u), g = golpe(b); sala(u); publico(u, { pasillo: b < CORTES[1] ? [9.7, 20.4, 8.2, 17, 1.4, 1.4] : b < CORTES[2] ? [-7.3, 17.6, -11.6, 23, 2.6, 1.6] : b < CORTES[3] ? [1.1, 22.4, 0, 17, 1.6, 1.8] : [2.6, 30.4, 1.6, 27, 1.2, .1] }); alex(b, u); lucas(b, u, 1); luz([b < CORTES[2] ? 0 : -4, 5.2, 18.5], ROSA, 14, .5 + .5 * g);
      if (b < CORTES[1]) { const k = (b - CORTES[0]) / 3; luz([9.9, 3.5, 19.4], CALIDA, 7, .8); D.cam = sacude(toma(k, { pos: [9.7, 2.3, 20.2], target: [8.2, 2.35, 16.5], fov: 44 }, { pos: [9.3, 2.15, 19.6], target: [8.2, 2.42, 16.5], fov: 42 }), b, .6); D.di(u, T.fiesta + .1, () => D.rot('bocata', 'ES INGENIERÍA AEROESPACIAL', 'LUCAS')); }
      else if (b < CORTES[2]) { const k = (b - CORTES[1]) / 3; ana(b, u); luz([-9.6, 3.4, 18.2], CALIDA, 10, 1.4); luz([-13.6, 3.4, 24], VERDE, 10, 1.2); D.cam = K.tiembla(toma(k, { pos: [-7.3, 1.35, 17.6], target: [-11.4, 2.0, 23.0], fov: 52 }, { pos: [-7.7, 1.25, 18.1], target: [-11.6, 2.35, 21.4], fov: 50 }), u, .35); }
      else if (b < CORTES[3]) { const k = (b - CORTES[2]) / 3; ataud(b); sarrios(b, u); flotador(b, u); luz([0, 4.6, 18.6], CALIDA, 11, 1.5); luz([-4.4, 2.6, 13.8], ROSA, 8, 1); D.cam = sacude(toma(k, { pos: [1.5, 2.15, 22.4], target: [0, 2.35, 14.8], fov: 50 }, { pos: [.5, 2.05, 21.7], target: [0, 2.35, 14.8], fov: 48 }), b); }
      else { const k = (b - CORTES[3]) / 3, s = surfea(b); ataud(b); sarrios(b, u); flotador(b, u); luz([s[0] + .8, 4.2, s[2] + 2.2], CALIDA, 8, 1.2); D.cam = sacude(toma(k, { pos: [3.6, 3.5, 30.6], target: [s[0], 2.1, s[2]], fov: 46 }, { pos: [.6, 3.3, 28.0], target: [s[0], 2.1, s[2]], fov: 46 }), b); }
      for (const c of [CORTES[1], CORTES[2], CORTES[3]]) D.di(u, T.dominio + c * PULSO, () => { D.fuera(); E.cut(); });
    },
    // Mati pasa por ahí: se abre una puerta en mitad de la pista, todo se queda morado y quieto, posa y se va
    visita(u, v) {
      const b = pulso(u), k = smooth(.04, .16, v) * (1 - smooth(1.50, 1.62, v)), abre = smooth(0, .20, v) * (1 - smooth(1.36, 1.56, v)), posa = smooth(.18, .42, v), va = smooth(1.12, 1.42, v), p = RAVE.puerta; sala(u, 1 - .45 * k);
      publico(T.visita + .02, { morado: k, pasillo: [3.0, 28.5, 10.4, 27, .7, 1.5] }); alex(pulso(T.visita + .02), T.visita, k); K.ve(Pt, true); Pt.set(coloca(m4(), p, -DER), abre, .35 + .65 * k);
      // el mismo muñeco y las mismas poses que en sus planos (jojo.js): si allí cambia, aquí también
      const F = D.jojo.fig, x = p[0] + lerp(lerp(.35, -1.25, smooth(.08, .30, v)), .45, va), posando = v > .30 && v < 1.12, sale = v > .06 && v < 1.44;
      if (sale) { F.pose(posando ? 'heroe' : 'planta', v).pon({ pos: [x, .06 + .10 * Math.sin(PI * clamp((v - .22) / .16)), p[2]], yaw: v > 1.12 ? lerp(-DER, DER, smooth(1.12, 1.26, v)) : -DER - .12 }).muleta(posando ? [-.15, .95, .3] : [0, -1, 0]).careta(true); }
      D.jojo.viste(u, k, 2, sale ? { caras: v > .20 ? [F.cara()] : [], ...(v > .24 && { caja: F.caja(.35) }), centro: [.52, .5], lineas: .8 * smooth(.26, .34, v) * (1 - va) } : {});
      K.ve(LM, v > .22 && v < 1.4); LM.set(v - .22, 1.1); luz([p[0] - 3.0, 2.6, p[2] + 1.2], [16, 12, 8], 8, .55 * k); luz([p[0] - .2, 3.3, p[2] - 1.4], [18, 12, 1], 9, .30 * abre);
      D.cam = K.tiembla(v < .42 ? toma(v / .42, { pos: [2.8, 1.95, 28.6], target: [11, 1.7, 27], fov: 46 }, { pos: [4.4, 1.6, 28.1], target: [10.6, 1.65, 27], fov: 44 }) : toma((v - .42) / 1.25, { pos: [6.7, .95, 27.7], target: [9.8, 1.22, 27.05], fov: 42, roll: -.06 }, { pos: [6.5, 1.0, 27.7], target: [9.8, 1.26, 27.05], fov: 40, roll: -.10 }), u, .8 * Math.exp(-Math.abs(v - .18) * 9));
      if (sale) F.fin(D.cam);
    },
    // DJ Gaudí: la mesa gira, todos al suelo, y el estribillo que lleva 144 años esperando
    drop(u, v) {
      const b = pulso(u), g = golpe(b), ya = b - ESTRIBILLO; sala(u, ya < 0 ? 1 - .72 * smooth(-.50, -.42, ya) : 1);      // las dos décimas de silencio: se va también la luz
       publico(u, { pasillo: b < 37.6 ? [1, 20.4, 0, 17, 1.6, 1.6] : null }); alex(b, u); lucas(b, u, ya > 0 ? 1 : .4); gaudi(b, u); 
      luz([-1.6, 3.7, 18.4], CALIDA, 8, .85); luz([1.9, 3.0, 14.2], ROSA, 6, .8 + g); K.ve(Ra, ya > 0); Ra.set([MESA[0], MESA[1] + 1.5, MESA[2] - 1.5], 15, ya > 0 ? .9 * Math.exp(-ya * .12) * (.55 + .6 * g) : 0, u);
      if (ya > 0) { D.post.flash[3] = .55 * Math.exp(-ya * 5); luz([0, 4, 22], [18, 12, 5], 16, .5 + g); }
      if (b < 34.6) D.cam = sacude(toma((b - 32) / 2.6, { pos: [1.9, 2.75, 19.6], target: [0, 2.62, 15.3], fov: 40 }, { pos: [.8, 2.85, 18.8], target: [0, 2.70, 15.3], fov: 38 }), b);
      else if (b < 37.6) D.cam = K.tiembla(toma((b - 34.6) / 3, { pos: [-.55, 2.75, 18.5], target: [0, 2.88, 15.3], fov: 46 }, { pos: [-.35, 2.7, 18.1], target: [0, 2.95, 15.3], fov: 48 }), u, ya > 0 ? 1.8 * Math.exp(-ya * 1.2) : .5 * smooth(34.6, 36, b));
      else D.cam = K.tiembla(toma((b - 37.6) / 3.2, { pos: [0, 3.6, 33.4], target: [0, 4.0, 14], fov: 56 }, { pos: [0, 5.4, 35.0], target: [0, 3.8, 14], fov: 58 }), u, .5 * g);
      D.di(u, T.drop + PULSO * .8, () => D.rot('grito chico2 rave', '144 AÑOS PARA ESTE DROP')); D.di(u, T.dominio + 37.6 * PULSO, () => { D.fuera(); E.cut(); }); D.di(u, T.dominio + 34.6 * PULSO, () => E.cut());
    },
  };
  // Gaudí DJ esconde al Gaudí de siempre: vuelve, y sin viento, antes de cada fotograma: en los planos siguientes sale
  const antes = () => { D.G.crew.visible = true; D.G.viento.fill(0); };
  return { planos, en: {}, relleno: { jacuzzi: 0, fiesta: 0, visita: 0, drop: 0 }, piezas: [Pu, Bn, To, Na, Es, Pm, Vo, Me, Ra, Gd, Br, Pt, LM], publico, mando, antes };
}
