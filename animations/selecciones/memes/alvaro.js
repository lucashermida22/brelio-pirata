// Los memes de Álvaro: siempre en moto, siempre acaba explotando. El misil está en nuclear.js.
import { m4, lerp, clamp, smooth, seg } from '../engine/math.js';
import { cruza } from './kit.js';
import { coloca } from './cosas.js';
const AA = 1, EJE = [0, .31, -.70];

// Álvaro subido a la moto. m = matriz de la moto; brazo 0…1 levanta la derecha; pie 0…1 lo apoya en el suelo
function montado(K, A, Mo, m, giro, { brazo = 0, mira = 0, pie = 0, t = 0 } = {}) {
  const P = A.P[AA]; P.clip('idle', 0); const c = P.pos('Pelvis'); P.mueve([-c[0], 1.03 - c[1], -.30 - c[2]]).gira('Pelvis', [1, 0, 0], .34 * (1 - brazo * .7)).gira('Spine1', [1, 0, 0], .30 * (1 - brazo)).gira('Head', [1, 0, 0], -.42 * (1 - brazo)).gira('Head', [0, 1, 0], mira);
  for (const [S, s] of [['L', 1], ['R', -1]]) P.alcanza(S, [s * .215, .47, -.20], [s * .5, .25, 1], true); if (pie) P.alcanza('L', [lerp(.215, .42, pie), lerp(.47, .10, pie), lerp(-.2, .02, pie)], [.6, .2, 1], true);
  P.alcanza('L', [.31, 1.0, .33], [1, -.2, -.7]).puño('L', .8); if (brazo < 1) P.alcanza('R', [-.31, 1.0, .33], [-1, -.2, -.7]).puño('R', .8); if (brazo > 0) { const h = P.pos('R Hand'), a = [-.34 + .05 * Math.sin(t * 7), 1.98, -.16]; P.alcanza('R', h.map((v, i) => lerp(v, a[i], brazo)), [-1, .1, -.4]).puño('R', .8); }
  A.set(AA, { matrix: m, scale: 1 }); Mo.set(m, giro); K.ve(Mo, true); K.ve(A, true);
}
const rotuloAlvaro = (K, cls = '') => K.rotulo('quepodria' + cls, 'Álvaro', '¿qué podría salir mal?');
// la rueda que siempre vuelve sola: rueda, se tambalea y cae
function ruedaSola(K, Ru, v, a, b, dur) {
  K.ve(Ru, v >= 0); if (v < 0) return; const k = clamp(v / dur), e = 1 - (1 - k) ** 1.7, dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), cae = smooth(dur * .86, dur * 1.12, v), y = .31 + Math.abs(Math.sin(v * 5)) * .5 * Math.exp(-v * 1.4);
  const pie = coloca(m4(), [a[0] + dx * e, lerp(y, .09, cae), a[2] + dz * e], Math.atan2(dx, dz) + .5 * smooth(dur * .6, dur, v), 0, .10 * Math.sin(v * 6) * k + 1.45 * cae); Ru.matrix = K.por(pie, coloca(m4(), [0, 0, 0], 0, -L * e / .31));
}

export const alvaro = [{
  // ── el salto sobre las dos selecciones ─────────────────────────
  id: 'salto', dur: 13.4,
  async monta(K) {
    const { E, au } = K, [A, Mo, Ru, Ra, Ex, Tz, Po, Pq] = await Promise.all([K.amigos(), K.moto(), K.rueda(), K.rampa(), K.explosion('valla', { r: 4.6, n: 90 }), K.trozos('valla', { n: 120, origen: [0, .5, 0], radio: 1.6, vel: [6, 18], abre: 7, tam: [.05, .35], color: [.05, .05, .055], cesped: .2, dura: .05, seed: 41 }), K.polvo('salto', { n: 30, r: 1.6, alto: .7, seed: 14 }), K.polvo('quemada', { n: 30, r: 1.3, alto: 1.5, seed: 24, tint: [.8, .8, .82] })]); let cap, musica;
    const Z0 = 33, ZR = 14.8, ZT = 11.4, ZL = -6, ZB = -33, T1 = 2.4, T2 = 4.0, T3 = 4.28, T4 = 6.6, T5 = 8.0;
    const est = (u) => { // dónde va la moto: [z, y, cabeceo, avance de rueda]
      if (u < T1) return [Z0, 0, 0]; if (u < T2) { const k = (u - T1) / (T2 - T1); return [lerp(Z0, ZR, k * k * .55 + k * .45), 0, .55 * Math.exp(-Math.abs(k - .35) * 6)]; } if (u < T3) { const k = (u - T2) / (T3 - T2); return [lerp(ZR, ZT, k), 1.45 * k, .40]; }
      if (u < T4) { const s = (u - T3) / (T4 - T3); return [lerp(ZT, ZL, s), 1.45 * (1 - s) + 9.5 * s * (1 - s), lerp(.55, -.18, s)]; } const k = clamp((u - T4) / (T5 - T4)); return [lerp(ZL, ZB, k), Math.abs(Math.sin(k * 9)) * .5 * Math.exp(-k * 4), .12 * Math.sin(k * 14) * (1 - k)]; };
    return {
      entra() { cap = null; musica = K.banda('tema_salto'); K.suena('moto', { gain: .8 }); au.play('publico_uh', { delay: .5 }); },
      paso(u, dt) {
        const [z, y, c] = est(u), m = coloca(m4(), [u > T4 ? .35 * Math.sin((u - T4) * 7) : 0, y + (u < T1 ? .008 * Math.sin(u * 90) : 0), z], Math.PI, c, u > T4 ? .22 * Math.sin((u - T4) * 9) : 0, c > 0 && y < .1 ? EJE : [0, .5, 0]), vivo = u < T5;
        montado(K, A, Mo, m, (u < T1 ? u * 34 : 0) + (Z0 - z) / .31, { brazo: smooth(4.7, 5.0, u) * (1 - smooth(5.7, 6.1, u)), mira: u < T1 ? .5 * smooth(.9, 1.2, u) * (1 - smooth(1.8, 2.1, u)) : 0, pie: 1 - smooth(T1, T1 + .2, u), t: u }); K.ve(Mo, vivo); Mo.mat.u.uQuem = 0;
        K.ve(Ra, u > 1 && u < T4 + .1); Ra.root.pos = [0, 0, (ZR + ZT) / 2]; Ra.root.dirty = true; Pq.set(u < T1 + .5 ? u - .15 : 99, [0, .1, Z0 + 1]); Po.set(u - T4, [0, 0, ZL]); Ex.set(u - T5, [0, .6, ZB - 1]); Tz.root.pos = [0, 0, ZB]; Tz.root.dirty = true; Tz.set(u - T5);
        // tras la explosión: la rueda vuelve sola y Álvaro cae del cielo como si nada
        ruedaSola(K, Ru, u - T5 - .5, [2, .3, ZB + 2], [-1.35, .3, 11.4], 3.0); const f = u - 10.3, ya = Math.max(0, 9 - 4.9 * 2.2 * f * f), P = A.P[AA]; if (!vivo) { if (ya > 0) { P.clip('jump', .5).gira('L UpperArm', [0, 0, 1], 1.6 + .5 * Math.sin(u * 18)).gira('R UpperArm', [0, 0, 1], -1.6 + .5 * Math.sin(u * 16)); } else { P.clip('cheer1', (f - .9) * .9 + .3); } A.set(AA, { pos: [1.0, ya, 11.2], yaw: ya > 0 ? u * 5 : -.25, visible: f > 0 }); }
        A.set(0, { visible: false }); A.flush();
        for (let i = 0; i < K.n; i++) { const s = K.sitio(i), ag = smooth(3.7, 4.2, u) * (1 - smooth(6.3, 6.8, u)), gi = smooth(5.2, 5.7, u) * (1 - smooth(9.9, 10.4, u)), sal = u > T5 ? Math.abs(Math.sin((u - T5) * 9)) * .3 * Math.max(0, 1 - (u - T5) * 1.6) : 0; K.jug(i, { pos: [s[0], sal, s[2]], scale: [1 + .10 * ag, 1 - .34 * ag, 1 + .10 * ag], yaw: Math.PI * (i % 2 ? 1 : -1) * gi, clip: u > T5 + .3 && u < 10 ? ['cheer3', 'clap'][i % 2] : 'idle', t: u + i }); } K.flush();
        const L = u < 4.4 ? [{ pos: [0, 1.0, z - 1.5], color: [16, 14, 11], radius: 7 }] : []; if (u >= T5) L.push(Ex.luz()); K.luces(L); E.shadowFocus.c = u < T5 ? [0, .8, z] : [0, .8, 9]; E.shadowFocus.r = 6; E.post.flash[3] = u > T5 ? .6 * Math.exp(-(u - T5) * 7) : 0;
        K.sigue(musica, u); if (cruza(u, dt, .7)) cap = rotuloAlvaro(K); if (cruza(u, dt, 3.2)) K.quita(cap); if (cruza(u, dt, T2)) au.play('publico_ooh'); if (cruza(u, dt, T4)) au.play('tropezon'); if (cruza(u, dt, T5)) { K.suena('explosion'); au.play('petardo4', { delay: .1 }); } if (cruza(u, dt, T5 + .75)) { cap = K.rotulo('grito rojo', 'JODER, ÁLVARO'); au.play('publico_risa', { delay: .3 }); } if (cruza(u, dt, 10.4)) K.quita(cap); if (cruza(u, dt, 11.25)) au.play('publico_gol');
      },
      camara(u) {
        if (u < T1) return K.toma(seg(u, 0, T1), { pos: [-2.2, .55, 29.4], target: [.25, .95, 33], fov: 36 }, { pos: [-1.5, .5, 30.2], target: [.1, 1.05, 33], fov: 34 }); const [z, y] = est(u);
        if (u < T2 - .1) return K.tiembla({ pos: [4.6, .75, z + 1.6], target: [0, .95, z - 1.4], fov: 44, roll: 0, focus: 0, aperture: 0, near: .1, far: 900 }, u, .22);
        if (u < T4 + .1) return { pos: [3.3, .55, 3.0], target: [.35, lerp(1.35, Math.max(1.2, y * .8 + .5), .85), Math.max(3.4, lerp(8.5, z, .8))], fov: 60, roll: -.05, focus: 0, aperture: 0, near: .1, far: 1500 };
        if (u < 10.2) return K.tiembla(K.toma(seg(u, T4 + .1, 3.4), { pos: [1.6, 2.3, 14.2], target: [0, 1.2, -14], fov: 40 }, { pos: [1.2, 1.7, 14.2], target: [0, 1.6, -14], fov: 38 }), u, u > T5 ? 2.2 * Math.exp(-(u - T5) * 2) : .1);
        return K.toma(seg(u, 10.2, 3), { pos: [.2, .7, 15.6], target: [.1, 1.15, 10], fov: 40 }, { pos: [.1, .75, 15.0], target: [.2, 1.1, 10], fov: 39 });
      },
    };
  },
}, {
  // ── pasa por detrás haciendo el caballito… y vuelve solo la rueda ─────────────────────────
  id: 'pasada', dur: 8.2, encima: true,
  async monta(K) {
    const { E, au } = K, [A, Mo, Ru, Ex, Po] = await Promise.all([K.amigos(), K.moto(), K.rueda(), K.explosion('lejos', { r: 2.6, n: 60, seed: 3 }), K.polvo('pasada', { n: 30, r: 1.4, alto: 1.1, seed: 19, tint: [.8, .8, .82] })]), Z = 6.2, B = 2.75;
    return {
      entra() { K.banda('tema_pasada', { seg: 8 }); K.suena('moto', { gain: .75, desde: 2.0 }); },
      paso(u, dt) {
        const x = -13 + u * 9.2, vivo = u < B, m = coloca(m4(), [x, 0, Z], Math.PI / 2, .62 + .12 * Math.sin(u * 5), .05 * Math.sin(u * 7), EJE); if (vivo) montado(K, A, Mo, m, x / .31, { brazo: smooth(.7, .95, u) * (1 - smooth(1.9, 2.2, u)), mira: -.9 * smooth(.7, 1, u), t: u }); else { A.set(AA, { visible: false }); K.ve(Mo, false); } A.set(0, { visible: false }); A.flush();
        Ex.set(u - B, [12.2, .5, Z - 1]); Po.set(u - .1, [x - 1.2, 0, Z]); ruedaSola(K, Ru, u - B - .7, [10.5, .3, Z - .4], [-1.6, .3, Z + .35], 3.1); if (u > B) K.luces([Ex.luz()]); E.post.flash[3] = u > B ? .28 * Math.exp(-(u - B) * 8) : 0;
        if (u > B && u < B + 1.6) for (let i = 0; i < K.n; i++) { const s = K.sitio(i); K.jug(i, { pos: [s[0], Math.abs(Math.sin((u - B) * 10 + i)) * .22 * Math.max(0, 1 - (u - B) * 1.5), s[2]], yaw: 1.2 * smooth(B + .1, B + .4, u) * (1 - smooth(B + 1.1, B + 1.55, u)) }); } else for (let i = 0; i < K.n; i++) { const q = K.X.jug?.bodies.state[i]; if (q?.matrix) K.jug(i, { pos: q.pos, yaw: 0 }); } K.flush();
        if (cruza(u, dt, B)) { K.suena('explosion', { gain: .8 }); au.play('publico_uh'); } if (cruza(u, dt, B + .8)) { this.r = K.rotulo('grito rojo abajo chico2', 'JODER, ÁLVARO'); au.play('publico_risa', { delay: .3 }); } if (cruza(u, dt, B + 3.4)) K.quita(this.r);
      },
      camara: (u) => (u > .15 && u < 7.9 ? K.tiembla(K.frente(u, { y: 2.75, sube: -1.75 }), u, u > B ? 1.3 * Math.exp(-(u - B) * 2.4) : .06) : null),
    };
  },
}, {
  // ── repetición del ganador: pasa, se lleva la copa y gana él ─────────────────────────
  id: 'robo', dur: 11, win: true,
  async monta(K) {
    const { E, X, au } = K, [A, Mo, Po] = await Promise.all([K.amigos(), K.moto(), K.polvo('robo', { n: 34, r: 1.8, alto: 1.1, seed: 29, tint: [.8, .8, .82] })]), h = X.copa?.podium || .62, G = 1.75; let cap;
    return {
      entra() { K.suena('moto', { gain: .9, desde: 1.2 }); K.cancion('furious/last_ride.mp3', { gain: .7 }); cap = null; if (X.copa) X.copa.cup.visible = true; },
      paso(u, dt) {
        let m, giro, brazo; if (u < 3.1) { const x = -24 + u * 13.7; m = coloca(m4(), [x, 0, 2.95], Math.PI / 2, .16, 0, EJE); giro = x / .31; brazo = smooth(1.25, 1.6, u); } else { const v = clamp((u - 3.1) / 1.5), e = 1 - (1 - v) ** 2.2; m = coloca(m4(), [lerp(17, .55, e), 0, lerp(7.2, 6.4, e)], -Math.PI / 2 + 1.05 * smooth(.55, 1, v), .35 * Math.exp(-Math.abs(v - .3) * 9), -.42 * Math.sin(Math.PI * smooth(.5, 1, v)), EJE); giro = -lerp(17, .55, e) / .31; brazo = 1; }
        montado(K, A, Mo, m, giro, { brazo, pie: smooth(4.3, 4.6, u), mira: u > 4.6 ? .3 * Math.sin(u * .9) : 0, t: u > 4.6 ? u : 0 }); A.set(0, { visible: false }); A.flush(); Po.set(u - 3.75, [.9, 0, 6.3]);
        for (let i = 0; i < K.n; i++) { const s = K.base[i], a = G + .15 + (i % 3) * .1; if (u > a) K.jug(i, { clip: u > 6.5 ? ['idle2', 'crossed'][i % 2] : 'idle', t: u + i, clip2: null, blend: 0, pos: s.pos, yaw: u < 3.2 ? 1.2 * smooth(a, a + .3, u) : 1.2 * (1 - smooth(3.4, 4.4, u)) }); } K.flush();
        if (X.copa && u > G) { const q = A.hueso(AA, 'R Hand'), f = A.hueso(AA, 'R Finger2'); X.copa.cup.matrix = coloca(m4(), [f[12], f[13] + .30, f[14]], Math.atan2(m[8], m[10]) + u * .0, 0, .12 * Math.sin(u * 7) * (u > 4.6 ? .6 : 1), [0, 0, 0], 1); void q; }
        K.luces([{ pos: [m[12] + m[8] * 1.6, .9, m[14] + m[10] * 1.6], color: [15, 13, 10], radius: 7 }, { pos: [-1.6, 2.6, 9], color: [7, 5.4, 3.6].map((v) => v * smooth(4.2, 5, u)), radius: 8 }]); E.shadowFocus.c = u < 3.1 ? [0, 1.2, 1.5] : [.5, 1, 5]; E.shadowFocus.r = 6;
        if (cruza(u, dt, .3)) cap = rotuloAlvaro(K); if (cruza(u, dt, G)) { au.play('copa'); au.play('publico_ooh'); } if (cruza(u, dt, 2.7)) K.quita(cap); if (cruza(u, dt, 5.0)) { K.rotulo('grito abajo', 'GANA ÁLVARO', 'no jugaba'); au.play('publico_gol'); au.play('bocina', { gain: .6, delay: .5 }); }
      },
      camara(u) { if (u < 3.1) return K.toma(seg(u, 0, 3.1), { pos: [-3.4, 1.3 + h, 11.5], target: [-.4, 1.4 + h, 0], fov: 36 }, { pos: [3.0, 1.2 + h, 10.5], target: [.8, 1.2 + h, 0], fov: 38 }); return K.toma(seg(u, 3.1, 6), { pos: [-2.4, .7, 11.8], target: [.4, .85, 5], fov: 42 }, { pos: [-1.2, .75, 11.2], target: [.4, .85, 5], fov: 40 }); },
      sal() { if (X.copa) { X.copa.cup.matrix = null; X.copa.cup.visible = true; } },
    };
  },
}];

export { montado, rotuloAlvaro };
