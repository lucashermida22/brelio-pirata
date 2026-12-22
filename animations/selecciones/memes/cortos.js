// Memes cortos con el nombre de las otras animaciones: lo que pasaría si cada una se colara en el estadio.
import { m4, lerp, clamp, smooth, seg } from '../engine/math.js';
import { cruza } from './kit.js';
import { coloca } from './cosas.js';
import { plantado, muletaEnMano, MM } from './mati.js';
const AA = 1, az = (i, k) => { const s = Math.sin(i * 12.9 + k * 78.2) * 43758.5; return s - Math.floor(s); };
const emojis = (K, lista, n = 16) => { const e = document.createElement('div'); e.className = 'mm-lluvia'; for (let i = 0; i < n; i++) { const s = document.createElement('span'); s.textContent = lista[i % lista.length]; s.style.cssText = `left:${(az(i, 1) * 100).toFixed(1)}%;font-size:calc(var(--u)*${(2.5 + az(i, 2) * 4).toFixed(1)});animation-delay:${(az(i, 3) * 2.4).toFixed(2)}s;animation-duration:${(2.6 + az(i, 4) * 2).toFixed(2)}s`; e.append(s); } return K.rotulo('lluvia', e); };

export const cortos = {
  // ── perreo: discoteca en el círculo central, con Mati (y la muleta) y Álvaro delante ─────────────────────────
  perreo: [{ id: 'perreo', dur: 14, ambos: true, async monta(K) {
    const { E, S, au } = K, [A, Mu] = await Promise.all([K.amigos(), K.muleta()]), COL = [[1, .05, .5], [.1, .3, 1], [.1, 1, .35], [1, .45, .02], [.6, .1, 1]], BPM = 95 / 60, ZA = K.win ? 4.6 : 10.4;
    return {
      entra() { K.cancion('perreo/garg.mp3', { gain: .9 }); au.play('focos_off', { gain: .6 }); this.r = K.rotulo('grito abajo chico2', 'PERREO REGLAMENTARIO'); },
      paso(u, dt) {
        const b = u * BPM, golpe = Math.exp(-(b % 1) * 4), oscuro = smooth(0, .6, u) * (1 - smooth(13.3, 13.9, u)); S.lights = lerp(1, .16, oscuro);
        for (let i = 0; i < K.n; i++) { const s = K.sitio(i), sep = (K.win ? 1 : 1.18); K.jug(i, { pos: [s[0] * sep, s[1], s[2] - (i % 2) * .9], yaw: .35 * Math.sin(b * Math.PI + i), clip: ['dance', 'dance2', 'cheer4', 'dance2'][i % 4], t: u * 1.12 + i * 1.7, clip2: null, blend: 0 }); } K.flush();
        const P = A.P[MM]; P.clip('dance2', u * 1.1); P.alcanza('L', [.36, .95 + .06 * golpe, .16], [.6, -.1, -.8]).puño('L'); A.set(MM, { pos: [-.85, 0, ZA], yaw: .25 + .2 * Math.sin(b * Math.PI) }); A.P[AA].clip('dance', u * 1.15 + 3); A.set(AA, { pos: [.85, 0, ZA], yaw: -.25 }); A.flush(); K.ve(A, true); K.ve(Mu, true); muletaEnMano(K, A, Mu, [.12 * Math.sin(b * Math.PI), 1, .05]);
        K.luces([0, 1, 2, 3].map((j) => { const a = u * .9 + j * 1.57, c = COL[(j + Math.floor(b / 4)) % 5]; return { pos: [Math.sin(a) * 5, 3.2, ZA - 1 + Math.cos(a) * 3.2], color: c.map((v) => v * (18 + 40 * golpe) * oscuro), radius: 11 }; }).concat([{ pos: [0, 1.6, ZA + 3.5], color: COL[Math.floor(b) % 5].map((v) => (3 + v * 9) * oscuro), radius: 7 }]));
        E.shadowFocus.c = [0, .8, ZA - 1]; E.shadowFocus.r = 5; E.post.exposure = lerp(1, 1.18, oscuro); if (cruza(u, dt, 3.4)) K.quita(this.r); if (cruza(u, dt, 4) || cruza(u, dt, 9)) au.play('publico_gol', { gain: .6 });
      },
      camara(u) { const a = Math.sin(u * .55) * .42; return { pos: [Math.sin(a) * 5.6, .75 + .5 * Math.sin(u * .4) ** 2, ZA - .6 + Math.cos(a) * 5.4], target: [0, 1.05, ZA - .8], fov: 44, roll: .05 * Math.sin(u * BPM * Math.PI * .5), near: .1, far: 900 }; },
      sal() { S.lights = 1; },
    }; } }],

  // ── titanes: un Mati de sesenta metros asomado por encima de la grada ─────────────────────────
  titanes: [{ id: 'titan', dur: 12.5, ambos: true, async monta(K) {
    const { E, au } = K, [A, Mu, Po] = await Promise.all([K.amigos(), K.muleta(), K.polvo('titan', { n: 60, r: 46, alto: 22, seed: 51, tint: [.6, .58, .56], amb: [.05, .052, .06] })]), H = 64, X0 = -14, Z = -108; let cap;
    return {
      entra() { cap = null; K.cancion('titanes/rumbling.mp3', { gain: .8 }); K.suena('montana', { gain: .8 }); au.play('publico_uh', { delay: .4 }); },
      paso(u, dt) {
        const sube = smooth(.6, 4.4, u), y = lerp(-118, -4, sube), paso_ = Math.exp(-((u * .9) % 1) * 5) * (u > .6 && u < 4.5 ? 1 : 0), P = plantado(A, u * .35, 1); P.gira('Head', [1, 0, 0], .72 * smooth(4.0, 5.0, u)).gira('Head', [0, 1, 0], .35 * Math.sin((u - 5) * .9) * smooth(5, 6, u)); if (u > 7.2) { const k = smooth(7.2, 8, u) * (1 - smooth(11.6, 12.2, u)); P.alcanza('R', [-.42 * k - .3 * (1 - k), lerp(.95, 1.86, k), lerp(.1, .15, k)], [-1, -.2, -.2]); P.gira('R Hand', [0, 0, 1], .35 * Math.sin(u * 5) * k); }
        const m = coloca(m4(), [X0, y + paso_ * .8, Z], .07, 0, 0, [0, 0, 0], [H, H * .97, H]); A.set(MM, { matrix: m }); A.set(1, { visible: false }); A.flush(); K.ve(A, true); K.ve(Mu, false); Po.set(u - .6, [X0, 40, -84]);
        for (let i = 0; i < K.n; i++) { const s = K.sitio(i), gi = smooth(1.6, 2.1, u), hu = clamp(u - 5.6 - az(i, 1) * .5, 0, 9), v = hu * hu * .8 + hu * 1.6; K.jug(i, { pos: [s[0] * (1 + hu * .12), hu > 0 ? 0 : s[1], s[2] + Math.min(v, 14)], yaw: hu > 0 ? Math.PI * (1 - smooth(0, .25, hu)) * (i % 2 ? 1 : -1) : Math.PI * gi * (i % 2 ? 1 : -1), clip: hu > .1 ? (i % 2 ? 'sprint' : 'run') : 'idle', t: u + i * .3, clip2: null, blend: 0 }); } K.flush();
        K.luces([{ pos: [X0 + 26, 92, Z + 62], color: [1500, 1120, 760].map((c) => c * 7 * sube), radius: 150 }, { pos: [X0 - 44, 118, Z + 40], color: [420, 560, 1000].map((c) => c * 6 * sube), radius: 140 }]); E.shadowFocus.c = [0, .8, 9]; E.shadowFocus.r = 6;
        for (const q of [1.1, 2.2, 3.3, 4.4]) if (cruza(u, dt, q)) au.play('petardo3', { gain: .9 }); if (cruza(u, dt, 5.0)) { cap = K.rotulo('grito rojo abajo chico2', 'ATAQUE A LA PACHANGA', 'Mati quería ver el partido'); au.play('publico_uh'); } if (cruza(u, dt, 8)) au.play('publico_risa');
      },
      camara(u) { const g = (u * .9) % 1, k = u > .6 && u < 4.6 ? .9 * Math.exp(-g * 5) : .05; return K.tiembla(K.toma(seg(u, 0, 12), { pos: [2.6, .9, 19], target: [-3, 17, -30], fov: 62 }, { pos: [1.4, .9, 21], target: [-4.5, 24, -30], fov: 64 }), u, k); },
    }; } }],

  // ── smash: Mati los manda al espacio con la muleta, de uno en uno ─────────────────────────
  smash: [{ id: 'smash', dur: 8.2, async monta(K) {
    const { E, au } = K, [A, Mu, On] = await Promise.all([K.amigos(), K.muleta(), K.onda('smash')]), n = K.n, T0 = 1.5, PAS = Math.min(.5, 3.6 / n), X0 = K.sitio(0)[0], DX = n > 1 ? K.sitio(1)[0] - X0 : .66; let cap;
    return {
      entra() { cap = null; K.banda('tema_smash', { gain: .75 }); au.play('subida', { gain: .8 }); },
      paso(u, dt) {
        const j = clamp((u - T0) / PAS, -1.6, n + .4), ji = Math.floor(j), f = j - ji, x = X0 + (j - .9) * DX, anda = u > .2 && j < n, P = A.P[MM]; if (anda) P.clip('run', u); else plantado(A, u); const g = u > T0 - .3 && j < n ? Math.sin(f * Math.PI * 2) : 0; if (j < n + .2 && u > .9) { P.gira('Spine1', [0, 1, 0], -.7 * g); P.alcanza('L', [.34 - .3 * g, 1.22, .42], [.5, -.6, -.4]).alcanza('R', [.10 - .3 * g, 1.16, .44], [-.5, -.6, -.4]).puño('L').puño('R'); }
        A.set(MM, { pos: [x, 0, 9.15], yaw: anda ? Math.PI / 2 + .5 : 0 }); A.set(1, { visible: false }); A.flush(); K.ve(A, true); K.ve(Mu, true); if (j < n + .2 && u > .9) { const h = A.hueso(MM, 'L Finger2'); Mu.matrix = K.apoyo([h[12], h[13], h[14]], [-1.1 * g + .2, .32, -.9]); } else muletaEnMano(K, A, Mu);
        for (let i = 0; i < n; i++) { const s = K.sitio(i), v = u - T0 - (i + .35) * PAS; if (v < 0) { K.jug(i, { pos: s, yaw: -.9 * smooth(T0 + (i - 2.4) * PAS, T0 + (i - 1.2) * PAS, u), clip: 'idle', t: u + i, visible: true }); continue; } const w = Math.min(v, 1.35), d = [(az(i, 1) - .5) * 26, 34 + az(i, 2) * 12, -62 - az(i, 3) * 20]; K.jug(i, { matrix: coloca(m4(), [s[0] + d[0] * w, .1 + d[1] * w - 3 * w * w, s[2] + d[2] * w], az(i, 4) * 6, w * 13, w * 5, [0, .9, 0], 1), clip: 'jump', t: .5, visible: v < 1.35 }); } K.flush();
        const H = []; for (let i = 0; i < n; i++) { const v = u - T0 - (i + .35) * PAS - 1.35; if (v > 0 && v < .6) { const s = K.sitio(i), w = 1.35; H.push({ pos: [s[0] + (az(i, 1) - .5) * 26 * w, (34 + az(i, 2) * 12) * w - 5.4, s[2] + (-62 - az(i, 3) * 20) * w], color: [1, .93, .7], size: 5 * Math.sin(v / .6 * Math.PI), power: 9 * Math.sin(v / .6 * Math.PI) }); } } if (H.length) E.halos = [...H.slice(0, 3), ...(E.halos || [])].slice(0, 6);
        On.set((u - T0 - .35 * PAS) % 9, { pos: [X0, 0, 8], r: 6, v: 16 }); E.shadowFocus.c = [0, .8, 8.6]; E.shadowFocus.r = 5;
        for (let i = 0; i < n; i++) { if (cruza(u, dt, T0 + (i + .35) * PAS)) { au.play('balon', { gain: 1.4 }); au.play(`petardo${1 + i % 4}`, { gain: .55 }); } if (cruza(u, dt, T0 + (i + .35) * PAS + 1.35)) au.play('brillo', { gain: .5 }); } const fin = T0 + n * PAS + .7; if (cruza(u, dt, fin)) { cap = K.rotulo('grito', '¡PARTIDA!', 'Mati gana sin tocar el balón'); au.play('voz_gol'); au.play('publico_gol'); }
      },
      camara(u) { return u < T0 + n * PAS + .5 ? K.toma(seg(u, 0, T0 + n * PAS), { pos: [-3.6, 1.0, 13.6], target: [-.8, 1.8, 7], fov: 50 }, { pos: [-1.8, .9, 14.4], target: [.9, 2.3, 7], fov: 52 }) : K.toma(seg(u, T0 + n * PAS + .5, 2.5), { pos: [0, .8, 14], target: [(n / 2) * .66, 1.35, 8.6], fov: 40 }, { pos: [.6, .85, 13.6], target: [(n / 2) * .66, 1.3, 8.6], fov: 38 }); },
      sal() { for (let i = 0; i < n; i++) K.jug(i, { visible: true }); },
    }; } }],

  // ── tinder: Mati y el tiburón se han gustado ─────────────────────────
  tinder: [{ id: 'match', dur: 6.2, encima: true, tapa: true, ambos: true, desde: 0, async monta(K) {
    return { entra() { K.baja(6); K.cancion('tinder/drown.mp3', { gain: .7 }); K.au.play('grafico2'); const e = document.createElement('div'); e.className = 'mm-match'; e.innerHTML = '<i class="a"></i><i class="b"></i><h3>¡ES UN MATCH!</h3><p>A Mati y a El Tiburón les gusta la montaña</p><span>Enviar mensaje</span><span>Seguir jugando</span>'; e.children[0].style.backgroundImage = `url("${K.url('mati/hero.jpg')}")`; e.children[1].style.backgroundImage = `url("${K.url('mati/bg.jpg')}")`; K.rotulo('match', e); emojis(K, ['💘', '🦈', '⛰️', '🔥'], 18); }, paso(u, dt) { if (cruza(u, dt, .5)) K.au.play('brillo'); if (cruza(u, dt, 5.6)) document.querySelectorAll('.mm .match,.mm .lluvia').forEach(K.quita); } };
  } }],

  // ── bruh: se desploman todos a la vez ─────────────────────────
  bruh: [{ id: 'bruh', dur: 4.6, encima: true, async monta(K) {
    return { entra() { K.banda('tema_bruh', { seg: 4.4 }); K.cancion('bruh/bruh.mp3', { gain: 1 }); K.rotulo('grito chico2', 'bruh.'); }, paso(u, dt) { for (let i = 0; i < K.n; i++) { const s = K.sitio(i), v = u - .15 - az(i, 1) * .12, c = v < 0 ? 0 : u < 3.4 ? Math.min(1, v * 2.4) ** 2 * 1.5 + (v > .42 ? .06 * Math.exp(-(v - .42) * 6) * Math.cos(v * 26) : 0) : 1.5 * (1 - smooth(3.4, 4.3, u)); K.jug(i, { matrix: coloca(m4(), [s[0], .02 + .12 * Math.min(1, c), s[2] + .4 * Math.min(1, c)], 0, -c, 0, [0, 0, 0], 1), clip: 'idle', t: i }); } K.flush(); if (cruza(u, dt, .6)) { K.au.play('tropezon'); K.au.play('publico_ooh', { delay: .3 }); } }, camara: (u) => (u > .02 && u < 4.4 ? K.frente(u, { y: .8 }) : null) };
  } }],

  // ── kawaii: se quedan en miniatura, con corazones ─────────────────────────
  kawaii: [{ id: 'kawaii', dur: 9, encima: true, async monta(K) {
    const { E } = K; let q = null;
    return { entra() { K.banda('tema_kawaii', { gain: .6, seg: 8.8 }); K.cancion('kawaii/team.mp3', { gain: 1 }); K.au.play('brillo'); q = emojis(K, ['💖', '✨', '💕', '⭐', '🌸'], 34); K.rotulo('grito rosa', '¡KAWAII!'); }, paso(u, dt) {
      const k = smooth(.1, .5, u) * (1 - smooth(8.2, 8.7, u)), r = k * (1 + .18 * Math.exp(-Math.max(0, u - .45) * 6) * Math.sin(u * 28)); for (let i = 0; i < K.n; i++) { const s = K.sitio(i), b = Math.abs(Math.sin(u * 5.2 + i * .8)); K.jug(i, { pos: [s[0], b * .16 * k, s[2] + 1.0 * k], yaw: .25 * Math.sin(u * 5.2 + i), scale: [lerp(1, .86, r), lerp(1, .46 + .05 * b, r), lerp(1, .86, r)], clip: ['cheer1', 'dance2', 'clap'][i % 3], t: u + i }); } K.flush(); E.post.tint = [1 + .10 * k, 1 - .05 * k, 1 + .06 * k]; E.post.exposure *= 1 + .12 * k; if (cruza(u, dt, 8)) K.quita(q); }, camara: (u) => (u > .02 && u < 8.75 ? K.frente(u, { y: .85, sube: .25, aire: 2.2 }) : null) };
  } }],
};
