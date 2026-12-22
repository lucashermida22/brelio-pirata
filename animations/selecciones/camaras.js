// Planos de «Noche de Selecciones»: cámara y helicóptero en función del tiempo, sin nada del motor (los lee también el render de Blender).
// Compás del himno: 72 por minuto → un compás cada 3,333 s; el coro entra en 16,667 s.
import { curve, lerp3, lerp, smooth, seg, easeInOut, easeOut, easeIn, add, sub, mul, norm, cross, len, wobble, clamp } from './engine/math.js';

export const BAR = 10 / 3, BEAT = BAR / 4, CORO = 5 * BAR, T_FILA = 21;
export const PLANOS = [['cielo', 0], ['persecucion', BAR], ['calle', 2.5 * BAR], ['tunel', 3.75 * BAR], ['salida', CORO], ['fila', T_FILA]];
const WALK = 1.35;      // m/s al salir por el túnel

// ---- helicóptero ----
const H1 = curve(0, [-452, 131, 612], 1.7, [-393, 124, 541], 3.4, [-330, 116, 465]);
const H2 = curve(3.33, [-332, 116, 468], 5, [-262, 102, 372], 6.6, [-168, 88, 292], 8.4, [-20, 92, 262]);
const H3 = curve(8.33, [98, 54, 292], 9.4, [56, 44, 226], 10.4, [20, 42, 178], 11.4, [-16, 46, 136], 12.6, [-64, 62, 76]);
const heliPath = (t) => (t < BAR ? H1 : t < 2.5 * BAR ? H2 : H3)(t);
export function heliAt(t) {
  if (t >= 3.75 * BAR + .2) return heliOrbit(t);
  const p = heliPath(t), a = heliPath(t - .12), b = heliPath(t + .12), v = mul(sub(b, a), 1 / .24), ac = mul(add(sub(heliPath(t + .4), p), sub(heliPath(t - .4), p)), 1 / .16), yaw = Math.atan2(v[0], v[2]);
  const sp = Math.hypot(v[0], v[2]), side = ac[0] * Math.cos(yaw) - ac[2] * Math.sin(yaw), hv = wobble(t * .9, 3) * .02;
  // morro abajo al avanzar, alabeo en los giros
  return { pos: add(p, [0, wobble(t * .8, 1) * .25, 0]), rot: [clamp(sp * .0028, 0, .2) + hv, yaw, clamp(-side * .022, -.42, .42) + wobble(t, 7) * .02], vel: v, rotor: 1, search: t < BAR ? { on: 0 } : t < 2.5 * BAR ? { on: smooth(3.6, 4.6, t), target: [-30 + Math.sin(t * .9) * 26, 40, 40] } : { on: 1, target: curve(8.33, [60, 2, 176], 10, [22, 14, 128], 11.6, [-30, 30, 116], 12.6, [-60, 20, 110])(t) } };
}
// durante el partido da vueltas sobre el estadio
function heliOrbit(t) { const a = t * .16 + 2.2, r = 74, p = [Math.cos(a) * r, 68 + wobble(t * .4) * 2, Math.sin(a) * r * .8 - 10]; return { pos: p, rot: [.05, Math.atan2(-Math.sin(a), Math.cos(a) * .8), -.22], vel: [0, 0, 0], rotor: 1, search: { on: 1, target: [Math.cos(t * .5) * 20, 0, Math.sin(t * .7) * 12] } }; }

const K = (...a) => curve(...a), shake = (c, t, k) => { c.target = add(c.target, [wobble(t * 1.3, 1) * k, wobble(t * 1.5, 2) * k, wobble(t * 1.2, 3) * k]); c.roll = (c.roll || 0) + wobble(t * .9, 5) * k * .012; return c; };
// punto relativo al helicóptero: adelante, derecha, arriba
const rel = (h, f, r, u) => { const y = h.rot[1], F = [Math.sin(y), 0, Math.cos(y)], D = [-Math.cos(y), 0, Math.sin(y)]; return [h.pos[0] + F[0] * f + D[0] * r, h.pos[1] + u, h.pos[2] + F[2] * f + D[2] * r]; };

const c1 = { f: K(0, 21, 1.1, 9.5, 1.9, 1.5, 3.4, -15.5), r: K(0, 4.2, 1.1, 6.6, 1.9, 7.4, 3.4, 5.6), u: K(0, -1.4, 1.1, -.4, 1.9, .3, 3.4, 3.1), k: K(0, 0, 1.45, 0, 2.3, .4, 3.4, .74), fov: K(0, 34, 1.7, 46, 3.4, 40) };
// el helicóptero viene de cara, pasa pegado a la cámara y esta se gira tras él hacia el estadio
const p2 = K(3.33, [-290, 111, 440], 4.2, [-280, 113, 428], 5, [-268, 122, 408], 6.8, [-222, 134, 350], 8.4, [-196, 142, 326]), f2 = K(3.33, 42, 6, 40, 8.4, 36);
// mezcla de direcciones: mira entre el helicóptero (k=0) y otro punto (k=1) sin perder ninguno de golpe
const entre = (p, a, b, k) => { const d = norm(lerp3(norm(sub(a, p)), norm(sub(b, p)), k)); return add(p, mul(d, len(sub(b, p)))); };
const p3 = K(8.33, [50, 1.7, 209], 12.6, [36, 1.9, 203]), g3 = K(8.33, [-48, 12, 132], 9.6, [-34, 20, 146], 10.8, [-20, 28, 152], 12.6, [-30, 22, 118]), f3 = K(8.33, 40, 10.4, 50, 12.6, 44);
const p5 = K(16.667, [0, 1.75, 42.5], 17.5, [0, 3.1, 36], 18.6, [6, 13, 26], 19.8, [-15, 21, 27], 21.1, [-33, 12, 31]), g5 = K(16.667, [0, 7.5, -30], 17.6, [0, 13, -50], 18.8, [-6, 14, -60], 20, [6, 3, -14], 21.1, [2, 1.5, 4]), f5 = K(16.667, 66, 18.4, 60, 21.1, 46);

// ---- fila de jugadores ----
// teams: [{members:[…]}]. Devuelve sitios {x, z, team, i, j} y el reparto de tiempos de la presentación.
// larga: antes de las fichas cada selección canta su himno (himnos). huecos: ratos en los que puede pasar algo raro por detrás.
export function formacion(teams, { larga = false } = {}) {
  const counts = teams.map((t) => t.members.length), P = counts.reduce((a, b) => a + b, 0), gap = P > 26 ? .7 : .8, tg = teams.length > 1 ? (P > 26 ? 1.1 : 1.7) : 0, W = (P - teams.length) * gap + (teams.length - 1) * tg; let x = -W / 2, i = 0; const L = [];
  teams.forEach((t, k) => { t.members.forEach((m, j) => { L.push({ x: x + j * gap, z: 8, team: k, i: i++, j, n: t.members.length }); }); x += (t.members.length - 1) * gap + tg; });
  const D = P <= 13 ? 2 * BEAT : P <= 20 ? 1.5 * BEAT : P <= 34 ? BEAT : Math.max(.5, 26 / P), T0 = 1.5 * BEAT;      // T0: plano de equipo antes de cada selección
  let t = T_FILA; const cards = [], intros = [], himnos = [], bloques = [], huecos = [], H = teams.length <= 4 ? 3 * BAR : teams.length <= 6 ? 2 * BAR : 1.5 * BAR;
  if (larga) teams.forEach((tm, k) => { himnos.push({ team: k, a: t, b: t + H }); huecos.push({ kind: 'himno', team: k, a: t, b: t + H }); t += H; });
  teams.forEach((tm, k) => { const a = t; intros.push({ team: k, a: t, b: t + T0 }); t += T0; for (const s of L.filter((q) => q.team === k)) { cards.push({ ...s, a: t, b: t + D }); t += D; } bloques.push({ team: k, a, b: t }); });
  if (!larga) huecos.push({ kind: 'ficha', team: teams.length - 1, a: bloques[teams.length - 1].a, b: t }); huecos.push({ kind: 'final', team: -1, a: t, b: t + 6 });
  return { slots: L, gap, W, D, H, larga, cards, intros, himnos, bloques, huecos, tFinal: t, tDone: t + 6 };
}
// entrada por el túnel: dos columnas (o más) con el capitán delante; camina hacia -Z
export function enTunel(slot, F, t) {
  const cols = Math.max(2, Math.min(4, new Set(F.slots.map((s) => s.team)).size)), cw = cols === 2 ? 1.9 : cols === 3 ? 1.35 : 1.15, one = F.cards.length && F.slots.every((s) => s.team === 0), c = one ? slot.j % 2 : slot.team % cols, row = one ? Math.floor(slot.j / 2) : slot.j + Math.floor(slot.team / cols) * Math.max(...F.slots.map((s) => s.n));
  return [(c - (cols - 1) / 2) * cw + Math.sin(slot.i * 7.3) * .07, 0, 50.6 + row * 1.12 + (c % 2) * .3 + Math.cos(slot.i * 4.1) * .08 - (t - 12.5) * WALK];
}

export const ABRAZO = .66;      // separación con los brazos por los hombros
export function camAt(t, F) {
  let c;
  if (t < BAR) { const h = heliAt(t), p = rel(h, c1.f(t), c1.r(t), c1.u(t)); c = shake({ pos: p, target: entre(p, add(h.pos, [0, -.2, 0]), [0, 30, 0], c1.k(t)), fov: c1.fov(t), near: .5, far: 9000, plano: 'cielo' }, t * 1.6, .3); }
  else if (t < 2.5 * BAR) { const h = heliAt(t), p = p2(t); c = shake({ pos: p, target: entre(p, h.pos, [0, 8, 0], smooth(4.3, 6.2, t)), fov: f2(t), roll: Math.sin((t - 3.3) * .7) * -.05, near: 1, far: 9000, plano: 'persecucion' }, t, .4); }
  else if (t < 3.75 * BAR) c = shake({ pos: p3(t), target: g3(t), fov: f3(t), near: .15, far: 5000, plano: 'calle' }, t * 1.4, .5);
  else if (t < CORO) {
    const u = t - 12.5, k = easeIn(seg(t, 15.1, 1.567)), z = 57.4 - u * WALK * .8 - k * 9; const p = [lerp(.95, 0, smooth(12.6, 15.6, t)), lerp(1.52, 2.42, smooth(14.4, 15.9, t)), z];
    c = shake({ pos: p, target: [lerp(-.5, 0, smooth(12.5, 15, t)), lerp(1.42, 1.9, smooth(14.6, 16, t)), z - 6], fov: lerp(38, 62, k), focus: lerp(2.6, 14, smooth(14, 15.6, t)), aperture: lerp(.02, .004, smooth(14, 15.6, t)), near: .1, far: 400, plano: 'tunel' }, t * 1.8, .045);
  } else if (t < T_FILA) c = shake({ pos: p5(t), target: g5(t), fov: f5(t), roll: Math.sin((t - 16.6) * 1.1) * .06, near: .15, far: 1500, plano: 'salida' }, t, .12);
  else if (F.himnos.length && t < F.himnos[F.himnos.length - 1].b) {
    // himno: general bajo con el fondo a la vista · la pasada de lado por las caras · y al final la realización pincha lo que pase por detrás (o la fila entera)
    const h = F.himnos.find((q) => t < q.b), L = F.slots.filter((s) => s.team === h.team), m = (L[0].x + L[L.length - 1].x) / 2, w = (L.length - 1) * ABRAZO, u = (t - h.a) / F.H, s = h.team % 2 ? -1 : 1;
    if (u < .36) { const k = easeInOut(u / .36), d = Math.min(12, 2.6 + w * .78); c = { pos: [m + s * lerp(-1.1, .5, k), lerp(.72, 1.25, k), 8 + d * lerp(1.1, .95, k)], target: [m, lerp(1.5, 1.42, k), 8], fov: 42, focus: d, aperture: .005, plano: 'himno' }; }
    else if (u < .76) { const k = (u - .36) / .4, x = m + s * lerp(-w / 2 - .5, w / 2 + .25, k); c = { pos: [x - s * .78, 1.56, 8 + 1.12], target: [x + s * .32, 1.5, 8.02], fov: 37, focus: 1.42, aperture: .03, plano: 'himno-caras' }; }
    else { const k = (u - .76) / .24; c = { pos: [m + s * lerp(w * .5 + 3.6, w * .5 + 2.6, easeOut(k)), lerp(2.1, 2.6, k), 8 + 5.4 + w * .3], target: [m - s * .6, 1.5, 6], fov: 36, focus: 6 + w * .4, aperture: .004, plano: 'himno-lado' }; }
    c.near = .1; c.far = 900; c.team = h.team; shake(c, t * 1.2, .025);
  } else if (t < F.tFinal) {
    const it = F.intros.find((q) => t >= q.a && t < q.b);
    if (it) {       // plano de equipo: travelling bajo y rápido por delante de su mitad de la fila
      const S = F.slots.filter((s) => s.team === it.team), x0 = S[0].x, x1 = S[S.length - 1].x, m = (x0 + x1) / 2, w = Math.max(2.4, x1 - x0 + 1.4), k = easeOut((t - it.a) / (it.b - it.a)), d = Math.min(13, 1.6 + w * .82), s = it.team % 2 ? -1 : 1;
      c = shake({ pos: [m + s * lerp(w * .45, w * .12, k), lerp(.45, .85, k), 8 + d * lerp(.92, 1, k)], target: [m, lerp(1.35, 1.2, k), 8], fov: 40, focus: d, aperture: .004, near: .1, far: 900, plano: 'equipo' }, t * 1.3, .03); c.team = it.team;
    } else {
      const i = Math.max(0, F.cards.findIndex((q) => t < q.b)), q = F.cards[i], k = seg(t, q.a, F.D), kind = i % 4 === 3 ? 2 : i % 4 === 1 ? 1 : 0, s = i % 2 ? -1 : 1;
      if (kind === 0) c = { pos: [q.x + s * lerp(.62, .3, easeOut(k)), lerp(1.5, 1.6, k), 8 + lerp(2.15, 1.85, easeOut(k))], target: [q.x + s * -.12, 1.47, 8], fov: 34, focus: lerp(2.05, 1.8, easeOut(k)), aperture: .034 };      // retrato
      else if (kind === 1) c = { pos: [q.x + s * lerp(1.5, 1.15, easeOut(k)), 1.12, 8 + lerp(1.5, 1.42, k)], target: [q.x, lerp(1.28, 1.42, k), 8.02], fov: 40, focus: lerp(1.95, 1.75, easeOut(k)), aperture: .036, roll: s * .03 };      // tres cuartos, picado al alza
      else c = { pos: [q.x + s * lerp(-.55, .35, easeInOut(k)), 1.62, 8 - lerp(1.95, 1.75, k)], target: [q.x, 1.33, 8.1], fov: 36, focus: 1.8, aperture: .026 };      // espalda: nombre y dorsal con el público detrás
      c.plano = ['retrato', 'escorzo', 'espalda'][kind]; c.near = .08; c.far = 900; c.card = i; shake(c, t * 1.4, .02);
    }
  } else {      // despedida: contrapicado con todas las selecciones en la fila; la cámara retrocede a ras de césped y levanta la vista hacia los fuegos
    const u = t - F.tFinal, k = easeOut(u / 7), w = Math.max(7, F.W + 3), a = .22 - u * .05, d = lerp(w * .55, w * .66 + 3.2, k), up = lerp(.02, .30, smooth(1.3, 4.4, u)), P = [Math.sin(a) * d, lerp(1.5, .95, k), 8 + Math.cos(a) * d];
    c = shake({ pos: P, target: [P[0] * .1, P[1] + Math.tan(up) * (d + 6), 2], fov: lerp(44, 62, smooth(.6, 4.4, u)), near: .1, far: 1500, plano: 'final' }, t, .06);
  }
  c.roll = c.roll || 0; c.focus = c.focus || 0; c.aperture = c.aperture || 0; return c;
}

// ---- repetición del ganador ----
export const GOL = 1.9, PODIO = 2.6, ALZA = 5.9, W_DONE = 10;
export function winCam(t, n = 5) {
  if (t < PODIO) { const k = t / PODIO; return shake({ pos: [lerp(57.6, 56.9, k), lerp(.95, 1.15, k), lerp(-3.4, -2.7, k)], target: [lerp(44, 50, smooth(.9, 2, t)), lerp(1.15, 1.5, k), lerp(.7, -1.2, smooth(.9, 2, t))], fov: lerp(27, 44, smooth(.5, 1.9, t)), focus: lerp(13.6, 3.4, smooth(1.1, 1.85, t)), aperture: .02, near: .08, far: 900, plano: 'gol' }, t, .04); }
  if (t < ALZA - .15) { const k = seg(t, PODIO, ALZA - .15 - PODIO), e = easeInOut(k); return shake({ pos: [lerp(-3.2, 1.1, e), lerp(.7, 1.45, e), lerp(9.5, 6.1, e)], target: [0, lerp(2.2, 2, e), 0], fov: lerp(46, 33, e), focus: lerp(9.4, 6, e), aperture: .012, near: .1, far: 1200, plano: 'podio' }, t, .04); }
  const u = t - ALZA + .15, a = .18 + u * .11, r = lerp(5.4, 13 + n * .35, smooth(.6, 5, u)), y = lerp(1.05, 4.6, smooth(1.2, 6, u));
  return shake({ pos: [Math.sin(a) * r, y, Math.cos(a) * r], target: [0, lerp(2.55, 3.4, smooth(1, 5, u)), 0], fov: lerp(44, 50, smooth(0, 5, u)), focus: r, aperture: lerp(.014, .003, smooth(1, 4, u)), near: .1, far: 1500, plano: 'campeones' }, t, .06);
}
