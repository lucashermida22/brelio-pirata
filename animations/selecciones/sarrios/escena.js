// Huevo «sarrio»: una manada de sarrios del Pirineo toma el campo. Para Ana, de Jaca.
//   entra uno y silba → bajan todos → carrera → saltan por encima de la fila → de puntillas en el larguero y en una cabeza → gol de cabeza → se quedan quietos mirando → tres botes y el tercero no baja:
//   salen del estadio como palomitas → en formación sobre la ciudad con el helicóptero → viene la madre, que mide 300 m → la Luna, de pelota de circo → aquí no ha pasado nada
// El sonido va mezclado de una pieza en media/selecciones/sarrio.mp3 (tools/sarrio_sonido.py): los tiempos de T mandan en los dos.
import { clamp, lerp, lerp3, smooth, easeOut, rng, wobble, m4, norm, cross, hash } from '../engine/math.js';
import { buildBall } from '../world/ball.js';
import { buildSarrios } from './sarrio.js';
import { createManto, createPlaneta } from '../memes/apocalipsis.js';
import { crearPista } from '../audio/pista.js';

export const T = { silba: 2.5, manada: 3.3, carrera: 7, salto: 10, larguero: 13, cabeza: 14.9, bala: 15.6, gol: 16.6, topa: 17.55, red: 17.98, quietos: 19.4, silba2: 21.9, bote: 22.2, despega: 24.5, palomitas: 26.3, bandada: 29.5, madre: 33.2, cae: 34, hocico: 36.4, luna: 39.2, nada: 43.6, dur: 46.4 };
const PI = Math.PI, CUERO = .11, LARGUERO = 2.5, V = 6.25, G = 9.8, rumbo = (dx, dz) => Math.atan2(dx, dz), vuelta = (a) => a - 2 * PI * Math.round(a / (2 * PI));

export async function crear({ E, M: peli, S, X, hud, ctx }) {
  const low = E.quality === 'low', N = low ? 150 : 420, EX = 18, son = crearPista({ ctx, pista: 'sarrio' }), [M] = await Promise.all([buildSarrios(E, { cerca: low ? 4 : 7, total: N + EX }), Promise.race([son.listo, new Promise((r) => setTimeout(r, 2500))])]);
  const root = E.group(), bola = buildBall(E), planeta = await createPlaneta(E), manto = X.ciudad ? null : createManto(E), D = M.dur, x = M.X; root.add(M.root, bola.root, planeta.root); if (manto) root.add(manto.root);
  // estreno sin parón: si el motor sabe ensayar, se dibuja todo una vez con el partido aún en pantalla
  if (E.calienta) { root.visible = false; E.scene.add(root); const c = await E.calienta(root); root.remove(); root.visible = true; if (c) console.debug('[selecciones] sarrio: ensayo', JSON.stringify(c)); }
  let fila = null, H = [], testa = null, plano = '', hechos = {};
  const vez = (k, f) => { if (!hechos[k]) { hechos[k] = 1; f(); } };

  // ---- clips con su avance por el suelo ----
  const galope = (i, pos, yaw, t, v = V, o) => M.pon(i, { pos, yaw, clip: 'galopa', t: t * v / x.v2 % D.galopa, data: H[i]?.data || pinta(i), ...o });
  // bote: el apoyo es la primera parte del ciclo; el resto, caída libre
  const alto = (p, h) => { const a = clamp((p - x.apoyo) / (1 - x.apoyo)); return h * 4 * a * (1 - a); }, vBote = x.paso / (x.apoyo * D.bota);
  const bota = (i, pos, yaw, t, h = .78, o) => { const p = ((t / D.bota) % 1 + 1) % 1; return M.pon(i, { pos: [pos[0], pos[1] + alto(p, h), pos[2]], yaw, clip: 'bota', t: p * D.bota, data: H[i]?.data || pinta(i), ...o }); };
  // salto largo de «a» a «b» en d segundos, con la altura h sobre la recta
  const salta = (i, a, b, k, h, o) => { const f = clamp((k - .14) / .72), p = lerp3(a, b, k); p[1] = lerp(a[1], b[1], f) + 4 * h * f * (1 - f); return M.pon(i, { pos: p, yaw: rumbo(b[0] - a[0], b[2] - a[2]), clip: 'salto', t: clamp(k, 0, .999) * D.salto, data: pinta(i), ...o }); };
  const mira = (i, pos, yaw, a, o) => M.pon(i, { pos, yaw, clip: 'gira', t: (clamp(a, -1.95, 1.95) + 2) / 4 * D.gira, data: pinta(i), ...o });
  const quieto = (i, pos, yaw, clip, t, o) => M.pon(i, { pos, yaw, clip, t: t % D[clip], data: pinta(i), ...o });
  const pinta = (i) => { const h = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1; return [h * 2 - 1, (h * 7.3) % 1 * .8, h, 0]; };

  // ---- el sitio de cada uno: rejilla removida, sin pisar a los jugadores, y por dónde salta la valla ----
  function planea() {
    const n = X.jug?.count || 0, P = Array.from({ length: n }, (_, i) => X.jug.headPos(i)); if (!P.length) P.push([0, 1.8, 8]);
    const xs = P.map((p) => p[0]), zs = P.map((p) => p[2]), cx = (Math.min(...xs) + Math.max(...xs)) / 2; fila = { cx, z: Math.max(...zs), z0: Math.min(...zs), ancho: (Math.max(...xs) - Math.min(...xs)) / 2, alto: Math.max(...P.map((p) => p[1])), P }; testa = P.reduce((a, b) => (Math.abs(b[0] - cx) < Math.abs(a[0] - cx) ? b : a));
    const R = rng(1077), C = [cx - fila.ancho - 3, cx + fila.ancho + 3, fila.z0 - 3.2, fila.z + 3.4], dentro = (a, b) => a > C[0] && a < C[1] && b > C[2] && b < C[3], cruza = (a, b) => { for (let k = 0; k <= 1; k += .03) if (dentro(lerp(a[0], b[0], k), lerp(a[2], b[2], k))) return true; return false; };
    const col = Math.ceil(Math.sqrt(N * 1.25 * 104 / 66)), fil = Math.ceil(N * 1.25 / col), S = []; for (let j = 0; j < fil; j++) for (let i = 0; i < col; i++) S.push([(i + .5 + (R() - .5) * .7) / col * 104 - 52, 0, (j + .5 + (R() - .5) * .7) / fil * 66 - 33]);
    const L = S.filter((p) => !dentro(p[0], p[2])).map((p) => [R(), p]).sort((a, b) => a[0] - b[0]).slice(0, N).map((q) => q[1]);
    H = L.map((p, i) => { let a, k = 0; do { const l = R(), w = 2 * (lerp(-54, 54, l)); a = R() < .62 ? [clamp(p[0] + w * .35, -54, 54), 0, (R() < .5 ? -1 : 1) * 40.6] : [(R() < .5 ? -1 : 1) * 59.6, 0, clamp(p[2] + w * .25, -35, 35)]; } while (cruza(a, p) && ++k < 30);
      const dx = p[0] - a[0], dz = p[2] - a[2], d = Math.hypot(dx, dz), v = 5.6 + R() * 2.2, q = R(); return { a, p, d, v, yaw: rumbo(dx, dz), ux: dx / d, uz: dz / d, t0: T.manada - 1.9 + R() * R() * 4.4, tipo: q < .58 ? 'bota' : q < .82 ? 'pace' : 'mira', r: (1.5 + R() * .8) * (R() < .5 ? -1 : 1), f: R(), h: .62 + R() * .32, s: .86 + R() * .22, data: [R() * 2 - 1, R() * .85, R(), 0], dl: R() }; });
  }
  // dónde anda el sarrio i de la manada en el segundo u
  function anda(i, u) {
    const h = H[i], t = u - h.t0, o = { scale: h.s, data: h.data }; if (t < 0) return; const valla = .95, ds = h.v * t, tl = h.d / h.v;
    if (t < valla) { const e = h.v * valla; return salta(i, h.a, [h.a[0] + h.ux * e, 0, h.a[2] + h.uz * e], t / valla, 1.05, o); }
    if (h.tipo === 'bota') {
      if (t < tl) return galope(i, [h.a[0] + h.ux * ds, 0, h.a[2] + h.uz * ds], h.yaw, t + h.f, h.v, o);
      const q = t - tl, w = q * vBote / h.r, c = [h.p[0] + h.uz * h.r, 0, h.p[2] - h.ux * h.r], y = h.yaw + w; return bota(i, [c[0] - Math.cos(y) * h.r, 0, c[2] + Math.sin(y) * h.r], y, q, h.h, o);
    }
    const fr = 1.1, tf = tl - fr / 2, q = clamp((t - tf) / fr), s = h.v * (Math.min(t, tf) + fr * (q - q * q / 2)), pos = [h.a[0] + h.ux * s, 0, h.a[2] + h.uz * s]; if (q <= 0) return galope(i, pos, h.yaw, t + h.f, h.v, o);
    return quieto(i, pos, h.yaw, h.tipo, u + h.f * 3, { ...o, clip2: q < 1 ? 'galopa' : null, t2: (s / x.v2 + h.f) % D.galopa, blend: q < 1 ? 1 - smooth(.2, 1, q) : 0 });
  }
  const manada = (u, fuera) => { for (let i = 0; i < N; i++) { const s = H[i].t0 < u && anda(i, u); if (s && fuera?.(s.pos)) s.visible = false; } };
  const cerca = (c, r) => (p) => Math.hypot(p[0] - c[0], p[2] - c[2]) < r;
  const cam = (pos, target, fov, o) => { Object.assign(E.cam, { pos, target, fov, roll: 0, near: .1, far: 900, focus: 0, aperture: 0, ...o }); };
  const foco = (c, r) => { E.shadowFocus.c = c; E.shadowFocus.r = r; };
  const A = N;      // a partir de aquí, los figurantes de cada plano

  const PLANOS = {
    // uno solo, dando botes; se para delante de la fila, la mira, mira a cámara y silba
    uno(u) {
      const z = fila.z + 3.6, xf = fila.cx - .15, tp = 2, p = [xf - Math.max(0, tp - u) * vBote, 0, z], a = lerp(lerp(0, 1.35, smooth(tp, tp + .28, u)), -1.45, smooth(tp + .55, tp + .85, u));
      if (u < tp) bota(A, p, PI / 2, u, .8); else mira(A, p, PI / 2, a, u < tp + .16 ? { clip2: 'bota', t2: 0, blend: 1 - (u - tp) / .16 } : null);
      const k = smooth(1.7, 3.1, u); cam([xf + lerp(.9, .72, k), lerp(.95, 1.0, k), z + lerp(4.6, 2.0, k)], [xf + lerp(-.5, .42, k), lerp(1.05, .92, k), z - lerp(.8, 0, k)], lerp(42, 34, k), { focus: lerp(5, 2.05, k), aperture: .012 * k }); foco([xf, .8, z - 1.5], 6);
    },
    // la avalancha, desde lo alto de una esquina
    manada(u) {
      const k = (u - T.manada) / (T.carrera - T.manada); vez('rot', () => hud.breaking(`${N} sarrios han bajado de Jaca y han tomado el campo. El árbitro dice que sigan`)); manada(u);
      cam(lerp3([-47, 11.5, 43], [-31, 6.2, 37.5], easeOut(k)), lerp3([-14, 0, 8], [0, 0, 7], k), lerp(50, 42, k), { roll: wobble(u * .5, 2) * .01 }); foco([-6, 0, 6], 52);
    },
    // a su lado, a ras de césped
    carrera(u) {
      const t = u - T.carrera, X0 = -24 + t * V, z = 24; manada(u, (p) => p[2] > 15 || (Math.abs(p[0] - X0) < 5 && p[2] > 12));
      [[1.5, 0], [-.9, .9], [3.1, 1.9], [-2.9, -.3], [.4, 2.9], [5.2, .6], [-4.6, 1.8], [2.2, 4.3], [-1.6, 5.2], [6.6, 3.4], [-6.4, 4.4], [4.3, 5.6], [-3.4, 6.8]].forEach(([dx, dz], j) => { const w = X0 + dx + wobble(u * .7, j) * .5; if (j % 4 === 1) bota(A + j, [w, 0, z - dz], PI / 2, t * V / vBote + j * .31, .62); else galope(A + j, [w, 0, z - dz], PI / 2, t + j * .137); });
      const q = smooth(0, 3, t); cam([X0 + lerp(3.4, -.6, q), .62 + wobble(u * 2.2) * .03, z + 2.9], [X0 + lerp(.7, .4, q), .92, z - .8], 48, { roll: wobble(u * 1.5, 3) * .012 }); foco([X0, .5, z - 1.5], 9);
    },
    // por encima de las cabezas, hacia la cámara
    salto(u) {
      const c = fila.cx, a = Math.min(fila.ancho, 3), S = [[-.55, 10.05], [.45, 10.4], [-.05, 10.8], [.9, 11.15], [-.95, 11.35], [.2, 11.7], [-.4, 12], [.62, 10.6], [-.75, 10.7]], d = 2, z0 = fila.z0 - 5.2, L = d * V, h = fila.alto + .55; manada(u, (p) => p[2] > fila.z0 - 4 && Math.abs(p[0] - c) < 9);
      S.forEach(([f, t0], j) => { const w = c + f * a, t = u - t0; if (t < 0) galope(A + j, [w, 0, z0 + t * V], 0, t + 9); else if (t < d) salta(A + j, [w, 0, z0], [w, 0, z0 + L], t / d, h); else galope(A + j, [w + Math.sign(f || 1) * (t - d) * 1.2, 0, z0 + L + (t - d) * V], 0, t); });
      const k = (u - T.salto) / 3; cam([c + lerp(.9, .4, k), .55, fila.z + lerp(6.4, 5.8, k)], [c, lerp(1.9, 2.3, k), fila.z], 58, { roll: wobble(u, 5) * .012 }); foco([c, 1.4, fila.z + 1], 8);
    },
    // de puntillas en el larguero, como en un risco
    larguero(u) {
      riscos(u); const t = u - 13.35, d = 1.05; if (t < d) { if (t < 0) galope(A + 2, [52.5 - 5.6 + t * 5.3, 0, 2.2], PI / 2, t + 9, 5.3); else salta(A + 2, [46.9, 0, 2.2], [52.5, LARGUERO, 2.2], t / d, 1.15); } else quieto(A + 2, [52.5, LARGUERO, 2.2], PI / 2, 'cima', u, t < d + .2 ? { clip2: 'salto', t2: D.salto * .999, blend: 1 - (t - d) / .2 } : null);
      manada(u, (p) => p[0] > 42 && Math.abs(p[2]) < 9); const k = (u - T.larguero) / 1.9; cam([lerp(46.6, 47.2, k), 1.5, lerp(-3.6, -2.8, k)], [52.5, 2.55, lerp(.2, .5, k)], 42, { focus: 6.3, aperture: .016 }); foco([52, 1.8, 0], 6);
    },
    // y uno, encima de una cabeza, rumiando
    cabeza(u) {
      const h = testa; X.jug?.headPos ? X.jug.headPos(fila.P.indexOf(testa), testa) : 0; quieto(A, [h[0], h[1] + CUERO, h[2] - .01], .55, 'cima', u * 1.0); manada(u, (p) => p[2] > fila.z0 - 2 && Math.abs(p[0] - h[0]) < 6);
      bota(A + 1, [h[0] - 2.1 + (u - T.cabeza) * vBote * .55, 0, fila.z0 - 2.6], PI / 2, u, .9); quieto(A + 2, [h[0] + 1.0, 0, fila.z + 1.0], -2.3, 'pace', u);
      const k = smooth(0, 1.7, u - T.cabeza); cam([h[0] + lerp(1.2, .75, k), h[1] + .25, h[2] + lerp(3.3, 2.5, k)], [h[0], h[1] + lerp(.12, .42, k), h[2]], 42, { focus: lerp(3.5, 2.6, k), aperture: .012 }); foco([h[0], 1.4, h[2]], 4);
    },
    // remate de cabeza
    gol(u) {
      riscos(u); quieto(A + 2, [52.5, LARGUERO, 2.2], PI / 2, 'cima', u); manada(u, (p) => p[0] > 36 && Math.abs(p[2]) < 11);
      const s = [44.6, 0, -.6], ya = 1.33, i = A + 3, t0 = T.topa - D.cabezazo * .5; mira(i, s, ya, 0); if (u > t0 && u < t0 + D.cabezazo) quieto(i, s, ya, 'cabezazo', u - t0); else if (u >= t0 + D.cabezazo) bota(i, s, ya + (u - t0 - D.cabezazo) * 2, u - t0 - D.cabezazo, .8);
      const g = golpe(i, s, ya), R = [53.9, 1.75, 2.5]; let p; if (u < T.topa) { const t = T.topa - u; p = [g[0] - .35 * t, g[1] + 3.4 * t - G / 2 * t * t, g[2] - 1.6 * t]; if (p[1] < .11) p[1] = .11; } else if (u < T.red) { const k = (u - T.topa) / (T.red - T.topa); p = lerp3(g, R, k); p[1] += .5 * k * (1 - k); } else { const t = u - T.red; p = [R[0] + .25 * Math.sin(Math.min(t * 5, PI)) - Math.min(t, .8) * .3, Math.max(.11, R[1] - G / 2 * t * t), R[2]]; }
      bola.root.visible = true; bola.spin(p, [.2, .3, 1], -u * (u < T.topa ? 4 : 16)); if (u >= T.red) vez('red', () => { X.campo?.goals?.[1]?.hit(R, tAbs, { power: .9, dir: [1, .1, .3] }); X.est?.boards?.show?.('gol'); hud.goal(true, { shirt: 'SARRIO' }); });
      const k = smooth(T.topa - .2, T.red + .8, u); cam([lerp(41.3, 42.6, k), lerp(1.35, 1.6, k), lerp(-3.6, -2.6, k)], [lerp(45.6, 51, k), lerp(1.3, 1.6, k), lerp(-.3, 1, k)], lerp(46, 44, k)); foco([47.5, 1, .5], 8);
    },
    // de golpe, silencio: todos quietos y mirando a cámara. Silbido, y botan a la vez
    quietos(u) {
      const c = [fila.cx - 9, 1.25, 27], b = u - T.bote, t = u - T.quietos, F = [[.75, -2.3, .5], [-1.5, -3.2, 1.2], [2.6, -4.2, -1.9], [-3.6, -5.2, 2.1], [.2, -6.2, -.7], [4.4, -7, 1.5], [-5.8, -8, -1.2], [-2.1, -7.4, .4], [1.7, -9, -2.2], [6.2, -5.4, 2.4], [-4.9, -3.6, -.6], [-7.4, -6.3, 1.7], [3.1, -10.5, .2], [-.9, -11, 2.6], [7.8, -9.5, -1.4]], k = clamp(t / 2.6);
      const uno = (i, p, yaw, dl, o) => { const a = vuelta(rumbo(c[0] - p[0], c[2] - p[2]) - yaw), y = Math.abs(a) > 1.8 ? yaw + a - Math.sign(a) * 1.5 : yaw, g = Math.abs(a) > 1.8 ? Math.sign(a) * 1.5 : a; if (b > 0) return despega(i, p, y, b, o); return mira(i, p, y, g * smooth(.35 + dl * .35, .62 + dl * .35, t), o); };
      for (let i = 0; i < N; i++) { const h = H[i]; if (Math.hypot(h.p[0] - c[0], h.p[2] - c[2]) > 9) uno(i, h.p, h.yaw, h.dl, { scale: h.s, data: h.data }); } F.forEach(([dx, dz, y], j) => uno(A + j, [c[0] + dx, 0, c[2] + dz], y, j * .13));
      const v = Math.max(0, u - T.despega - .3); cam([c[0], c[1], c[2] + lerp(.5, 0, k)], [c[0] + 1.2, lerp(1.15, 1.0, k) + 15 * smooth(0, 1.2, v), c[2] - 9 + 3 * smooth(.3, 1.3, v)], lerp(52, 47, k) + 16 * smooth(0, .9, v)); foco([c[0], .5, c[2] - 6], 10);
    },
  };
  // tres botes: uno normal, otro más alto y otro que ya no baja
  function despega(i, p, y, b, o) {
    if (b < 1) return bota(i, p, y, b, .95, o); const b2 = T.despega - T.bote; if (b < b2) return bota(i, p, y, Math.min((b - 1) / (b2 - 1), .999), 2.5, o);
    const w = b - b2 - hash(i + .5) * .35, a = Math.max(0, w - .2), h = 12 * a + 13 * a * a; return M.pon(i, { pos: [p[0], h, p[2]], yaw: y + a * a * 2.4 * (i % 2 ? 1 : -1), clip: 'bota', t: clamp(w, 0, .55), data: pinta(i), ...o });
  }
  // suelto en el aire, con el morro hacia «dir»
  const vuela = (i, pos, dir, esc, clip, t, o) => { const Z = norm(dir), Q = norm(cross([0, 1, 0], Z)), Y = cross(Z, Q), m = m4(); for (let j = 0; j < 3; j++) { m[j] = Q[j] * esc; m[4 + j] = Y[j] * esc; m[8 + j] = Z[j] * esc; m[12 + j] = pos[j]; } return M.pon(i, { pos, matrix: m, clip, t: (t % D[clip] + D[clip]) % D[clip], data: pinta(i), ...o }); };
  const luz = (...L) => { E.points = [...(E.points || []), ...L.map(([pos, color, radius]) => ({ pos, color, radius }))]; };
  const fuera = { near: 1, far: 9000 }, LUNA = norm([.503, 0, -.811]), LADO = [-LUNA[2], 0, LUNA[0]], CL = [0, 330, 0], RL = 95, EL = 42, MADRE = 340;
  Object.assign(PLANOS, {
    // desde fuera: el estadio revienta como una olla de palomitas
    palomitas(u) {
      const v = u - T.palomitas, n = N + EX; for (let i = 0; i < n; i++) { const h = hash(i), q = hash(i + 300), a = h * 6.2832 * 7, t = v + 1.6 - hash(i + 700) * 4.4; if (t < 0) continue; const vy = 62 + 50 * q, vr = 7 + 30 * hash(i + 900), r = 28 * h + vr * t, y = 22 + vy * t - 17 * t * t; if (y < -4) continue; vuela(i, [Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(a) * vr, vy - 34 * t, Math.cos(a) * vr], lerp(3, 11, smooth(0, 1.6, t)), i % 3 ? 'salto' : 'bota', i % 3 ? .5 + .2 * t : .3 + t); }
      const k = v / 3.2; cam([lerp(-330, -285, k), lerp(96, 120, k), lerp(330, 300, k)], [0, lerp(70, 92, k), 0], 46, { ...fuera, roll: wobble(u, 4) * .012 }); foco([0, 60, 0], 150);
      luz([[-150, 190, 190], [9e4, 7.2e4, 5.2e4], 700], [[60, 60, 0], [5e4, 4.4e4, 3.6e4], 420]);
    },
    // en formación, como los gansos, con el helicóptero de guía y uno dando vueltas en el rotor
    bandada(u, t) {
      const v = u - T.bandada, P = [-330 * LADO[0] + LADO[0] * v * 38, 205 + 3 * Math.sin(v), -330 * LADO[2] + LADO[2] * v * 38], yaw = rumbo(LADO[0], LADO[2]), en = (a, b, h) => [P[0] + LADO[0] * a + LUNA[0] * b, P[1] + h, P[2] + LADO[2] * a + LUNA[2] * b];
      if (X.heli) { X.heli.root.visible = true; X.heli.set({ pos: P, rot: [.10, yaw, .05 * Math.sin(v * 1.3)], rotor: 1, search: { on: 0 } }); X.heli.update?.(t, 0, S); vuela(0, en(.2, 0, 2.55), [Math.sin(u * 9), 0, Math.cos(u * 9)], 3.2, 'cima', u); } else vuela(0, P, LADO, 6, 'galopa', u);
      const m = low ? 60 : 130; for (let i = 1; i < m; i++) { const f = Math.ceil(i / 2), s = i % 2 ? 1 : -1, w = hash(i) * .5, fila = f % 33, capa = Math.floor(f / 33); vuela(i, en(-9 - fila * 5.4 - capa * 9, s * fila * 3.1 + 2 * capa, -1 + 2.2 * Math.sin(u * 2.2 - fila * .45) + capa * 9 + w), [LADO[0], .28 * Math.cos(u * 2.2 - fila * .45), LADO[2]], 4.6 + w, 'galopa', u * 1.05 - fila * .06 + capa * .2); }
      const k = v / 3.7; cam(en(lerp(-8, -40, k), lerp(-34, -62, k), lerp(1, -4, k)), en(lerp(-7, -30, k), 0, lerp(3.5, 9, k)), lerp(38, 48, k), { ...fuera, near: .5, roll: wobble(u, 6) * .02 }); foco(P, 60);
      luz([en(10, -46, 34), [5200, 4300, 3300], 190], [en(-60, -60, 30), [8200, 6800, 5200], 230], [en(-30, 60, 40), [3800, 5200, 8800], 220]);
    },
    // alguien ha silbado tanto que ha venido la madre
    madre(u) {
      const c = T.cae, t = u - c, p = [30, 0, -250], g = t > 0 ? Math.exp(-t * 2.2) * Math.sin(t * 30) : 0, L = 1.3;
      if (t < 0) { const k = 1 + t / L; salta(0, [p[0], 0, p[2] - 620], p, .14 + .72 * k, 330, { scale: MADRE, cerca: true }); } else { const b = smooth(.5, 1.7, t); quieto(0, p, 0, 'pace', u * .55, { scale: MADRE, cerca: true, clip2: t < .2 ? 'salto' : 'mira', t2: t < .2 ? D.salto * .999 : 1, blend: t < .2 ? 1 : 1 - b }); }
      const k = (u - T.madre) / 3.2; cam([lerp(-420, -385, k), 70 + g * 5, lerp(455, 425, k)], [lerp(0, 8, k), lerp(150, 105, k) + g * 6, -60], 48, { ...fuera, roll: g * .02 }); foco([20, 100, -100], 260);
      luz([[-330, 330, 260], [3.1e5, 2.5e5, 1.9e5], 1200], [[240, 160, 120], [1.1e5, 7.5e4, 4.5e4], 700], [[260, 380, -420], [1.3e5, 1.8e5, 3.0e5], 1100]);
    },
    // y mete el hocico por el techo
    hocico(u) {
      const v = u - T.hocico, b = smooth(-.2, 1.3, v), s = 210; quieto(0, [fila.cx + 5, lerp(70, -14, b) + 1.2 * Math.sin(v * 3), fila.z0 - 22 - .62 * s], 0, 'pace', u * .8, { scale: s, cerca: true });
      const k = v / 2.8; cam([fila.cx - 5, .9, fila.z + 12.5 - k], [fila.cx + 2, lerp(17, 15, k), fila.z - 14], 72, { far: 1500, roll: wobble(u * 2, 3) * .012 }); foco([fila.cx, 5, fila.z - 4], 28);
      luz([[fila.cx - 24, 34, 14], [1500, 1250, 980], 90], [[fila.cx + 32, 40, 6], [1300, 1550, 2100], 100]);
    },
    // la Luna, de pelota de circo, y los demás de anillo
    luna(u) {
      const v = u - T.luna, w = x.v2 * EL / RL * .8, a = v * w, cs = Math.cos(a), sn = Math.sin(a), m = m4(); m[0] = RL; m[5] = RL * cs; m[6] = RL * sn; m[9] = -RL * sn; m[10] = RL * cs; m[12] = CL[0]; m[13] = CL[1] - RL; m[14] = CL[2]; planeta.luna.matrix = m;
      planeta.sol([-.72, .42, -.30]); planeta.golpe.uSol = norm([-.62, .55, .35]); planeta.golpe.uG = 0; planeta.u.uOnda = -1; planeta.u.uQuem = 0; planeta.u.uFl = 0;
      M.pon(0, { pos: CL, yaw: 0, clip: 'galopa', t: v * .8 % D.galopa, data: pinta(3), scale: EL, cerca: true });
      const n = low ? 60 : 170; for (let i = 1; i <= n; i++) { const c = i / n * 6.2832 + v * .55, r = RL * (1.55 + .42 * hash(i)), q = [Math.sin(c) * r, 0, Math.cos(c) * r], ti = .34; vuela(i, [CL[0] + q[0], CL[1] - RL + q[0] * ti + 4 * hash(i + 50), CL[2] + q[2]], [Math.cos(c), Math.cos(c) * ti, -Math.sin(c)], 9 + 4 * hash(i + 9), i % 4 ? 'galopa' : 'salto', v + hash(i) * 3); }
      const k = v / 4.4, z = smooth(.72, 1, k); cam(lerp3([-300, 330, 170], [-215, 372, 150], easeOut(k)), [0, lerp(283, 318, k), lerp(0, 8, k)], lerp(50, 40, k) - 6 * z, { near: 1, far: 20000, roll: -.12 + .1 * k });
      E.lights = []; E.halos = []; E.fog.density = 0; E.ambient = [.012, .015, .022]; E.envSpec = E.envDiff = .25; E.points = []; luz([[-340, 560, 210], [6.6e5, 6.0e5, 5.2e5], 1500], [[120, 330, -240], [5e4, 9e4, 2e5], 900]);
    },
    // como si nada
    nada(u) {
      const v = u - T.nada, z = fila.z + 3.4, c = fila.cx; quieto(A, [c + .3, 0, z], -1.15, 'pace', u, v > 1.5 ? { clip2: 'mira', t2: .5, blend: smooth(1.5, 1.95, v) } : null); cam([c + .1, 1.0, z + 4.4 - v * .12], [c + .1, 1.15, z - 2], 44); foco([c, .8, z - 1.5], 6);
    },
  });
  const riscos = (u) => { quieto(A, [52.5, LARGUERO, -2.1], -PI / 2 - .3, 'cima', u); quieto(A + 1, [52.5, LARGUERO, .1], -PI / 2 + .5, 'cima', u + 1.4); quieto(A + 4, [52.5, LARGUERO, -3.2], -PI / 2 + .8, 'cima', u + 2.2); quieto(A + 5, [52.5, LARGUERO, 1.15], -PI / 2 - .7, 'cima', u + .7); };
  // punto de la frente en el momento del golpe
  let frente = null; const golpe = (i, s, ya) => { if (frente) return frente; const q = { ...M.L[i] }; quieto(i, s, ya, 'cabezazo', D.cabezazo * .5); const m = M.hueso(i, 'cabeza', m4()); Object.assign(M.L[i], q); return (frente = [m[12] + Math.sin(ya) * .20, m[13] + .08, m[14] + Math.cos(ya) * .20]); };
  let tAbs = 0;
  const cual = (u) => (u < T.manada ? 'uno' : u < T.carrera ? 'manada' : u < T.salto ? 'carrera' : u < T.larguero ? 'salto' : u < T.cabeza ? 'larguero' : u < T.gol ? 'cabeza' : u < T.quietos ? 'gol' : u < T.palomitas ? 'quietos' : u < T.bandada ? 'palomitas' : u < T.madre ? 'bandada' : u < T.hocico ? 'madre' : u < T.luna ? 'hocico' : u < T.nada ? 'luna' : 'nada');
  // dónde pasa cada plano: el césped, la ciudad desde el aire o el espacio, con todo lo demás apagado
  const DONDE = { palomitas: 'aire', bandada: 'aire', madre: 'aire', luna: 'espacio' }; let mundo = 'campo', tapados = [], previo = null;
  const destapa = () => { for (const o of tapados) o.visible = true; tapados = []; };
  function ve(z) { if (z === mundo) return; destapa(); mundo = z; peli.congela(z === 'campo' ? 'campo' : 'aire'); S.cut = z === 'campo' ? 'fila' : 'cielo'; if (z === 'espacio') tapados = E.scene.children.filter((o) => o !== root && o.visible); }
  let gags = false, obt = .5;
  return {
    root, dur: T.dur, corte: ['corte', 'tele'], T, oye: son.oye, ve: son.ve,
    entra() { fila = null; frente = null; plano = ''; hechos = {}; bola.root.visible = false; obt = E.post.shutter; mundo = 'campo'; tapados = []; previo = { cut: S.cut, spec: E.envSpec, diff: E.envDiff, heli: X.heli?.root.visible }; planeta.root.visible = false; if (manto) manto.root.visible = false; gags = X.gags?.root?.visible; if (X.gags?.root) X.gags.root.visible = false; hud.clear(); X.est?.boards?.show?.(null); son.entra(); },
    paso(u, dt, t) {
      if (!fila) planea(); tAbs = t + u; if (X.gags?.root) X.gags.root.visible = false; son.paso(u); const p = cual(u), z = DONDE[p] || 'campo'; if (z !== mundo) { ve(z); peli.fondo(t + u, dt); } if (p !== plano) { plano = p; E.cut(); bola.root.visible = false; if (p === 'carrera') hud.breaking(null); if (p === 'quietos') { hud.goal(false); X.est?.boards?.show?.(null); } if (p === 'palomitas') hud.breaking('Los sarrios se marchan. Nadie les ha explicado cómo se baja'); if (p === 'madre') hud.breaking('Ha venido la madre. Pregunta que quién ha silbado'); if (p === 'luna') hud.breaking('La Luna está ocupada. Disculpen las molestias'); if (p === 'nada') hud.breaking('Aquí no ha pasado nada. Se reanuda el partido'); }
      E.post.shutter = dt > 0 ? clamp((p === 'carrera' ? .0028 : .0095) / dt, .02, .6) : obt;      // en la carrera la cámara va con ellos: con el barrido normal saldrían borrosos
      planeta.root.visible = z === 'espacio'; if (manto) manto.root.visible = z === 'aire'; for (const o of tapados) o.visible = false; if (z === 'aire') E.post.exposure = 1.25; if (z !== 'espacio') { E.envSpec = previo.spec; E.envDiff = previo.diff; }
      M.vacia(); PLANOS[p](u, tAbs); M.manda(E.cam);
    },
    sal() { son.sal(); destapa(); mundo = 'campo'; S.cut = previo.cut; E.envSpec = previo.spec; E.envDiff = previo.diff; if (X.heli) X.heli.root.visible = previo.heli; E.post.shutter = obt; if (X.gags?.root) X.gags.root.visible = gags; X.campo?.goals?.[1]?.reset?.(); },
    dispose() { son.dispose(); },
  };
}
