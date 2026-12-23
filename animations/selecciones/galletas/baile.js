// El baile del campamento: cada uno con su paso, a tiempo con la canción, y cada dos compases se suma alguien más grande. En medio, el ciervo, que con cada uno que llega se come otra galleta. Lo dirige acampada.js.
//   const Ba = buildBaile(E, kit)   kit: las piezas de acampada.js ya hechas → Ba.pon(u, b) coloca a todos · Ba.camara(u, b, cam) la cámara · Ba.limpia()
//   b: compases desde que entra la canción. Dos pulsos por compás: p = 2b
// Metros de la pista: el ciervo en el origen, de cara a la cámara (+z). ENTRAN dice en qué compás llega cada uno.
import { clamp, lerp, smooth, easeOut } from '../engine/math.js';
import { buildGalletas } from './poro.js';
import { G, C as CANCION, rebota, muelle, comidas } from './reloj.js';

const PI = Math.PI, TAU = PI * 2, PULSO = CANCION.dura / 2, PISTA = [-4.2, 3.6];      // dónde está la pista, en metros del fuego
export const ENTRAN = { amigos: 0, rey: 2, gnomo: 4, sillas: 6, cabezon: 8, castillo: 10, todos: 12, remate: 14 }, TALLA = [1, 1.12, 1.24, 1.38, 1.54, 1.72, 1.9, 2.1, 2.3, 2.3];      // lo que mide el ciervo con cada galleta
export const PUESTO = { ana: [-1.35, 1.9], amigos: [[-2.6, .9], [-3.9, -.5], [1.7, 1.5], [2.9, .7], [4.1, -.5]], rey: [-5.4, -2.4], gnomo: [4.6, 2.6], cabezon: [7.4, -8.4], castillo: [-3.2, -8.8], sillas: 3.2, ciervos: [[-2.5, -3.0], [2.5, -3.0], [-6.8, 1.0], [6.6, .4]] };

export function buildBaile(E, { root, K, N, gui, luz, Am, Ct, cab, gno, Si, NS, ciervo, M, NC, g1, rey, pon, W: F, YAW }) {
  const W = (x, h, z, o) => F(x + PISTA[0], h, z + PISTA[1], o), Ga = buildGalletas(E, 8), GAL = G.comidas.slice(0, 8), boca = [0, 0, 0], q0 = [0, 0, 0]; root.add(Ga.o);
  // un clip del cuerpo, estirado para que dé vueltas justas cada tantos pulsos
  const vueltas = (c) => { const k = Am.J.clips[c], d = k.frames / k.fps; return d / Math.max(1, Math.round(d / PULSO)); }, V = {}, enPulso = (c, p) => p * (V[c] ||= vueltas(c));
  const PASO = [['dance', .35, .06], ['jump', -.3, .0], ['cheer4', 0, .24], ['dance2', .5, .05], ['cheer1', -.45, .22]], TODOS = 'dance2';
  // cae del cielo en el compás b0 y rebota como un flan: [altura, aplastado]
  const cae = (b, b0, alto, d = .5) => { const w = b - b0; return w < 0 ? [alto * clamp(-w / d) ** 1.6 * (w < -d ? 1e3 : 1), -.12 * clamp(-w / d)] : [0, .34 * Math.exp(-w * 6) * Math.cos(w * 17)]; };
  const patada = (f) => Math.max(0, Math.sin(f * PI));
  // el salto de todos cada vez que aterriza el castillo
  const brinco = (b) => { if (b < ENTRAN.castillo) return 0; const w = b % 1; return (b < ENTRAN.todos ? .75 : .5) * Math.sin(clamp(w / .55) * PI) * (b < ENTRAN.todos || Math.floor(b) % 2 === 0 ? 1 : 0); };

  function pon_(u, b) {
    const p = b * 2, bote = Math.abs(Math.sin(p * PI)), lado = Math.sin(p * PI), va = (k) => b >= ENTRAN[k], J = brinco(b), junto = va('todos'), anda = junto ? .55 * Math.sin(p * PI / 2) : 0, [n, v] = comidas(u);
    const e = lerp(TALLA[Math.max(0, n - 2)] || 1, TALLA[n - 1], muelle(v, 15, 6)), panza = .10 + .055 * n;
    // ---- el ciervo, en medio: baila con la barriga y da una vuelta entera cada cuatro compases ----
    const giro = b < 0 ? 0 : (Math.floor(b / 4) + smooth(.62, .98, (b / 4) % 1)) * TAU, flan = .07 * Math.cos(p * TAU), yc = J * .7 + .10 * bote * e; g1.root.visible = true;
    { const m = g1.pon({ pos: W(anda * .6, yc, 0), yaw: YAW + .25 * lado + giro, escala: [e * (1 + flan + .05 * lado), e * (1 - flan), e * (1 + flan)], hincha: panza + .05 * Math.max(0, flan) * 6, t: u, baja: .10 + .12 * Math.cos(p * TAU), ladea: .30 * lado, mastica: v < .7 ? Math.abs(Math.sin(v * 24)) : 0, saca: v > .7 ? .6 : 0, panuelo: 1 }); boca[0] = m[0]; boca[1] = m[1]; boca[2] = m[2]; }
    // ---- Ana, a la guitarra; cuando están todos, encima del ciervo ----
    { const [x, z] = PUESTO.ana, arriba = junto, h = arriba ? 1.17 * e + yc + .06 : .05 * bote + J; N.pose('guitarra', b, {}); if (arriba) N.B.gira('Spine', [1, 0, 0], -.16 - .10 * bote); N.pon(W(arriba ? anda * .6 : x, h, arriba ? -.15 : z), YAW + (arriba ? .30 * lado : .12 * lado + (b % 4 > 3 && b > 1 ? smooth(3, 3.8, b % 4) * TAU : 0)), { mochila: false }); gui.visible = true; N.cuelga(gui, [-.27, 1.015, .175], [0, .10, -1.246]); }
    // ---- los amigos ----
    PUESTO.amigos.forEach(([x, z], i) => { const b0 = [0, .5, .25, .75, 1][i], [y, a] = cae(b, b0, 2.6, .35), [c, g, h] = PASO[i], clip = junto ? TODOS : c, peon = !junto && i === 2 ? (Math.floor(p / 4) + smooth(.1, .8, (p / 4) % 1)) * TAU : 0; Am.set(i, { pos: W(x + anda, y, z), yaw: YAW + (junto ? .35 * lado : g * lado + peon - x * .05), clip, t: junto ? enPulso(clip, p) : enPulso(clip, p) + i * 1.7, bota: h * bote + J * (junto ? 1 : .8 + .15 * (i % 3)), ladeo: (junto ? .14 : .13 * (i % 2 ? 1 : -1)) * lado, estira: .09 * Math.cos(p * TAU + i * (junto ? 0 : 1.3)) + .2 * a, visible: b > b0 - .35 }); });
    Am.flush(); Am.root.visible = b > -.4;
    // ---- el rey: el caballo baila de pie, con las manos en alto, y gira ----
    if (b > ENTRAN.rey - .5) { const [x, z] = PUESTO.rey, [y] = cae(b, ENTRAN.rey, 5), g = smooth(.80, .98, (b / 4) % 1) * TAU; rey(W(x + anda + .5 * Math.sin(p * PI / 4), y, z), YAW + .55 + g, 'encabritado', .92 + .13 * lado, { ladeo: .15 * Math.sin(p * PI / 2), bota: .20 * bote + J * .7 }); }
    // ---- el gnomo: sale de la tierra como una broca y se queda girando sobre el gorro ----
    if (b > ENTRAN.gnomo - .6) { const [x, z] = PUESTO.gnomo, w = b - ENTRAN.gnomo, s = rebota(clamp((w + .6) / .75)), quieto = .12 * Math.sin(p * PI / 2), q = W(x + anda, 0, z, q0); pon(gno, [q[0], q[1] + 1.50 - 2.3 * (1 - s) + .06 * bote + J * .8, q[2]], YAW + p * 2.9 + 18 * (1 - s), 3.3, { ladeo: PI + quieto, aplasta: .05 * lado }); }
    // ---- las sillas: cancán, una patada por pulso ----
    let k = 0; if (b > ENTRAN.sillas - .5) for (let i = 0; i < NS - 1; i++) { const [y, a] = cae(b, ENTRAN.sillas + i * .125, 4.5, .4), t = i % 2 ? p : p + 1, f = junto ? patada(p) : patada(t), g = smooth(.70, .98, (b / 2) % 1) * TAU * (junto ? 1 : 0); Si.set(k++, { pos: W((i - (NS - 2) / 2) * 1.12 + anda, y + .34 * f + J * .9, PUESTO.sillas), yaw: YAW + g, talla: 1.08 * (1 - a * .3), fase: p * PI + i * PI, vivo: .35, cabeceo: -.62 * f, ladeo: .13 * lado }); } Si.sube(k);
    // ---- la cabeza: heavy metal ----
    if (b > ENTRAN.cabezon - .7) { const [x, z] = PUESTO.cabezon, w = b - ENTRAN.cabezon, s = rebota(clamp((w + .7) / .8)); pon(cab, W(x, -.3 - 4.6 * (1 - s) + J * .5, z), YAW - .42 + (junto ? .35 * Math.sin(p * PI / 2) : .12 * lado), 9, { cabeceo: w > 0 ? .10 + .50 * (1 - bote) - .22 * bote : 0, ladeo: .16 * Math.sin(p * PI / 2), aplasta: .05 * lado }); }
    // ---- el castillo: jota con patadas a la altura de las almenas; cada compás, un salto ----
    if (b > ENTRAN.castillo - .6) { const [x, z] = PUESTO.castillo, [y, a] = cae(b, ENTRAN.castillo, 14, .6), w = b % 1; Ct.g.visible = true; Ct.pon({ pos: W(x + anda * 1.4, y + 1.15 * Math.max(0, Math.sin(clamp((w - .30) / .70) * PI)) * (b > ENTRAN.castillo), z), yaw: YAW + .10 + .22 * lado, talla: .145, fase: p, patada: 1, agacha: clamp(a * 2), ladeo: .11 * lado }); }
    // ---- el cuerpo de baile: cuatro ciervos de pie ----
    PUESTO.ciervos.forEach(([x, z], i) => { const si = b > ENTRAN.sillas + 1, [y] = cae(b, ENTRAN.sillas + 1.5 + i * .125, 3.5, .4), s = i % 2 ? -1 : 1; if (si) ciervo(i, W(x * (1 + .12 * (e - 1)) + anda, .10 + y + .14 * bote + J, z - .5 * (e - 1)), YAW + (junto ? .5 * lado : -s * .45 + .5 * Math.sin(p * PI / 2 + i)), u + i * 1.9, { talla: .95, pie: -1.02 - .14 * lado * s }); else M.set(i, { visible: false }); }); M.set(NC - 1, { visible: false }); M.sube(); M.root.visible = b > ENTRAN.sillas + 1;
    // ---- cada uno que llega le lanza una galleta ----
    let j = 0; const DE = [[-3.2, 1.7, .5], [-5.6, 3.2, -3.4], [3.5, 1.2, 3], [-2.4, 1.2, -2.6], [6.6, 3.4, -8], [-.6, 6, -12], [2.1, 1.8, 1.4], [-3.2, 1.8, .5]]; GAL.forEach((t, i) => { const w = (u - t + .55) / .55; if (w <= 0 || w >= 1) return; const a = W(...DE[i], q0), h = 1.1 + e * .6; Ga.set(j++, [lerp(a[0], boca[0], w), lerp(a[1], boca[1], w) + h * 4 * w * (1 - w), lerp(a[2], boca[2], w)], [w * 11, 0, w * 5 + i], 2.6 + e); }); Ga.sube(j);
    for (let i = 0; i < 3; i++) luz.color[i] = 0; K.apunta(4.6 + PISTA[0], 8.2 + PISTA[1] - (b > ENTRAN.cabezon ? 3 : 0), b > ENTRAN.cabezon ? 14 : 8);
  }

  // ---- la cámara: un plano por invitado, y al final uno por pulso ----
  const plano = (cam, u, p, q, f, o = {}) => cam([p[0] + PISTA[0], p[1], p[2] + PISTA[1]], [q[0] + PISTA[0], q[1], q[2] + PISTA[1]], f, { u, ...o, foco: o.foco && [o.foco[0] + PISTA[0], o.foco[1], o.foco[2] + PISTA[1]] });
  function camara(u, b, cam) {
    const p = b * 2, late = .05 * Math.exp(-((p % 1) + 1) % 1 * 5), tr = (a, z) => clamp((b - a) / (z - a)), S = (x, y, z, a, h, c, f, o) => plano(cam, u, [x, y, z], [a, h, c], f - late * 30, o), [ax, az] = PUESTO.ana, E_ = ENTRAN;
    if (b < 0) { const q = easeOut(tr(-1.2, 0)); return S(lerp(ax + 1.0, ax + .55, q), 1.22, az + lerp(1.35, 1.85, q), ax + .05, 1.22, az, 40, { foco: [ax, 1.3, az + .1], ap: .010 }); }      // Ana, la guitarra, y a la de tres
    if (b < E_.rey) { const q = tr(0, 2); return S(lerp(-.7, .8, q), .55, lerp(6.6, 5.7, q), 0, 1.42, 0, 50, { roll: .03 * Math.sin(p * PI / 2) }); }      // van cayendo los amigos
    if (b < E_.gnomo) { const [x, z] = PUESTO.rey, q = tr(2, 4); return S(x + lerp(-1.6, .9, q), .40, z + lerp(5.2, 4.5, q), x + .15, 1.95, z, 52, { roll: -.07 + .05 * Math.sin(p * PI / 2) }); }
    if (b < E_.sillas) { const [x, z] = PUESTO.gnomo, q = tr(4, 6), g = lerp(-.45, .5, q); return S(x + Math.sin(g) * 2.7, .22, z + Math.cos(g) * 2.7, x - .45, 1.05, z - .4, 52, { roll: lerp(-.12, .12, q) }); }      // a ras de hierba, dándole la vuelta
    if (b < E_.cabezon) { const q = tr(6, 8); return S(lerp(-3.6, 1.8, q), .32, PUESTO.sillas + 2.5, lerp(-1.6, .6, q), 1.05, 1, 56, { roll: .03 * Math.sin(p * PI / 2) }); }      // travelling por las patas de las sillas, con el ciervo detrás
    if (b < E_.castillo) { const [x, z] = PUESTO.cabezon, q = tr(8, 10); return S(x - lerp(2.0, 1.0, q), .7, z + lerp(5.4, 4.5, q), x - .1, 2.25, z, 50, { roll: .06 * Math.sin(p * PI) }); }
    if (b < E_.todos) { const q = tr(10, 12), g = Math.exp(-(b - 10) * 5) * .25; return S(lerp(2.6, 1.7, q), .42, lerp(6.9, 7.5, q), -.8, 3.3 + g * Math.sin(b * 60), -4, 60, { roll: .03 * Math.sin(p * PI / 2) }); }      // ¡PUM!, y saltan todos
    if (b < E_.remate) { const q = easeOut(tr(12, 14)); return S(lerp(-1.4, .5, q), lerp(.9, 3.0, q), lerp(6.6, 10.6, q), 0, lerp(2.8, 2.7, q), -2.5, 54); }      // todos a una, y la cámara sube
    // un plano por pulso
    const i = Math.floor(p - E_.remate * 2), q = p % 1, [gx, gz] = PUESTO.gnomo, [rx, rz] = PUESTO.rey, [cx, cz] = PUESTO.cabezon, d = lerp(1, .86, q);
    return [() => S(1.5 * d, 3.1, 4.4 * d, 0, 4.3, -.1, 44, { roll: .10 }), () => S(gx - 1.3, .3, gz + 1.8 * d, gx, 1.0, gz, 56, { roll: -.2 }), () => S(rx - .6, 1.1, rz + 3.6 * d, rx + .1, 2.5, rz, 46, { roll: .14 }), () => S(-3.4, .30, PUESTO.sillas + 1.5 * d, 0, .95, PUESTO.sillas - .5, 58, { roll: -.10 }), () => S(cx - 1.0, 1.1, cz + 4.2 * d, cx, 2.4, cz, 50, { roll: .16 }), () => S(2.6, 1.1, 4.3 * d, 2.5, 1.5, .7, 50, { roll: -.12 }), () => S(0, .7, 5.6 * d, 0, 2.4, 0, 60, { roll: .08 }), () => S(.3, 2.0, 11.5 * d, 0, 3.2, -4, 54)][clamp(i, 0, 7)]();
  }
  return { pon: pon_, camara, W, PISTA, limpia() { Ga.sube(0); } };
}
