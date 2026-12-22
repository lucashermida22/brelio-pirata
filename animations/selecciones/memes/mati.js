// Los memes de Mati: el tiburón de montaña, la caída del cielo, ¡ZA WARUDO! y, en la repetición del ganador, el tiburón que se come la copa.
import { m4, lerp, clamp, smooth, seg, easeOut, easeIn, rng } from '../engine/math.js';
import { cruza } from './kit.js';
import { RELLANO, REPISA, coloca } from './cosas.js';
const MM = 0;        // Mati en createAmigos

// Mati de pie con la muleta en la izquierda, como en su dibujo. chulo 0…1 levanta la barbilla y abre el pecho
function plantado(A, t, chulo = 1) {
  const P = A.P[MM]; P.clip('idle', t); P.gira('Spine1', [1, 0, 0], -.07 * chulo).gira('Head', [1, 0, 0], -.10 * chulo); P.gira('R UpperArm', [0, 0, 1], .05); P.alcanza('L', [.345, .955, .12], [.6, -.1, -.8]).puño('L'); P.puño('R', .75); return P;
}
function muletaEnMano(K, A, Mu, inclina = [.03, 1, .05]) { const h = A.hueso(MM, 'L Finger2'), y = [h[12], h[13], h[14]]; Mu.matrix = K.apoyo([y[0], y[1] + .015, y[2]], inclina); }

const poder = (K, el, u) => { const n = u > 1.45 ? '∞' : Math.floor(9000 * Math.pow(10, u * 4.2)).toLocaleString('es-ES'); el.children[1].textContent = n; };

// ── 1 · El tiburón de montaña ─────────────────────────
const ZM = -4, CEN = [0, 0, ZM - 2];
const ruta = (t) => { const k = clamp(t / 2.5), e = k * k * (3 - 2 * k) * .35 + k * .65; return [lerp(-24, -.5, e), 0, lerp(-17, CEN[2] + .5, e) + Math.sin(e * 7) * 1.6]; };
export const mati = [{
  id: 'montana', dur: 13.6,
  async monta(K) {
    const { E, au } = K, [A, Mu, T, Al, Mo, Tz, Tc, Po, Pc, On, Le] = await Promise.all([K.amigos(), K.muleta(), K.tiburon(), K.aleta(), K.montana(), K.trozos('tierra', { n: 230, origen: [0, .2, CEN[2]], radio: 7.5, vel: [6, 17], abre: 6, tam: [.07, .5], dura: .7 }), K.trozos('cumbre', { n: 170, origen: [0, 5, CEN[2]], radio: 2, vel: [3, 15], abre: 9, tam: [.12, .85], color: [.16, .14, .125], cesped: 0, dura: .15, suelo: .1, seed: 12 }), K.polvo('montana', { r: 8.5, alto: 3 }), K.polvo('cumbre', { n: 34, r: 3.4, alto: 3, tint: [.55, .52, .5], seed: 8 }), K.onda('tierra'),
      K.letras('montana', [[-5.4, 5.6, 1, 2.5, .12], [-7.4, 3.4, 1.4, 2, .05], [-4.3, 7.6, .4, 1.6, .2], [5.2, 6.9, .8, 2.2, -.08], [7.2, 5, 1.2, 2.5, .06], [6.0, 2.9, 1.6, 1.7, -.03], [8.4, 7.4, 0, 1.5, .1]].map(([x, y, z, h, g], i) => ({ pos: [x, y, z + ZM], h, giro: g, t: i * .13 })))]);
    const es = K.F.createNube(E, 34), R = rng(8), ee = Array.from({ length: 34 }, () => [R(), R(), R()]); K.pieza('estela', () => es); let poderEl, gritoEl, musica;
    const sube = (t) => { const k = clamp((t - 3.3) / 1.25); return lerp(-6.8, 0, 1 - Math.pow(1 - k, 2.6)) + (k >= 1 ? .1 * Math.exp(-(t - 4.55) * 5) * Math.sin((t - 4.55) * 22) : 0); };
    return {
      entra() { musica = K.banda('tema_montana'); au.play('latido', { gain: 1.2 }); au.play('publico_uh', { delay: .6 }); poderEl = gritoEl = null; },
      paso(u, dt) {
        const f = ruta(u), g = ruta(u + .05), hunde = smooth(2.25, 2.75, u), my = sube(u), tb = clamp((u - 7.55) / .75), ty = lerp(-6.5, RELLANO - .42, 1 - Math.pow(1 - tb, 3)) + .25 * Math.sin(clamp((u - 8.2) * 2.2) * Math.PI);
        // la aleta y su estela de césped
        K.ve(Al, u < 3); Al.matrix = coloca(m4(), [f[0], -2.6 * hunde - .25 + Math.sin(u * 9) * .05, f[2]], Math.atan2(g[0] - f[0], g[2] - f[2]) + Math.sin(u * 6) * .07, 0, Math.sin(u * 7) * .06, [0, 0, 0], .92);
        K.ve(es, u < 4.2); if (u < 4.2) { for (let i = 0; i < 34; i++) { const t0 = i * .078, v = u - t0, p = ruta(t0), q = ee[i]; if (v < 0 || t0 > 2.6) es.pon(i, p, 0, 0, 0); else es.pon(i, [p[0] + (q[0] - .5) * .7, .15 + v * .35 * q[1], p[2] + (q[2] - .5) * .9], .34 + v * .8, 8 + v * 26, .85 * Math.exp(-v * 1.3), 0, q[1], [.40, .31, .20]); } es.sube(); }
        // la montaña
        K.ve(Mo, u > 3.25); Mo.root.pos = [0, my, ZM]; Mo.root.dirty = true; K.ve(Mo.cumbre, u < 7.62); Tz.set(u - 3.32); Po.set(u - 3.32, [0, 0, CEN[2]]); On.set(u - 3.34, { pos: [0, 0, CEN[2]], r: 34, v: 30 }); Tc.set(u - 7.58); Pc.set(u - 7.58, [0, 4, CEN[2]]);
        // Mati en su repisa
        const y = my + Mo.alto(REPISA[0], REPISA[2]) + .02; plantado(A, u, smooth(5.2, 6.2, u)); A.set(MM, { pos: [0, y, ZM + REPISA[2]], yaw: .06, visible: u > 3.25 }); A.set(1, { visible: false }); A.flush(); K.ve(A, true); K.ve(Mu, u > 3.25); muletaEnMano(K, A, Mu);
        // el tiburón
        K.ve(T, u > 7.5); const rug = smooth(8.15, 8.45, u) * (1 - smooth(9.75, 10.1, u)); T.root.pos = [.1, ty + my, CEN[2] - .1]; T.root.rot = [.10 + .20 * smooth(8, 8.4, u), 0, 0]; T.root.dirty = true;
        T.set({ boca: .12 + .62 * rug + .05 * Math.sin(u * 40) * rug + .20 * smooth(10.2, 10.8, u) * (.7 + .3 * Math.sin(u * 2.4)), giro: .34 * Math.sin((u - 8.2) * 1.5) * rug + .26 * smooth(10.2, 11, u), onda: .05 + .05 * rug, brasa: .25 + .9 * rug });
        Le.set(u - 9.9);
        // los jugadores se giran, saltan y no se lo creen
        for (let i = 0; i < K.n; i++) { const s = K.sitio(i), a = 3.42 + (i * 7 % 5) * .07, k = smooth(a, a + .4, u), sal = smooth(a, a + .08, u) * Math.max(0, 1 - (u - a) * 1.4); K.jug(i, { pos: [s[0] * (1 + .12 * k), Math.abs(Math.sin((u - a) * 9)) * .32 * sal, s[2] + k * .9], yaw: Math.PI * (i % 2 ? 1 : -1) * k, clip: u > 8.2 ? ['cheer1', 'clap', 'cheer3', 'cheer4'][i % 4] : 'idle', t: u + i }); } K.flush();
        // luz: brasa del suelo y aura dorada
        const au_ = smooth(5.3, 6.6, u) * (1 - .4 * smooth(11, 12, u)), gol = Math.exp(-Math.max(0, u - 7.6) * 1.6) * (u > 7.6 ? 1 : 0);
        K.luces([{ pos: [-2.6, y + 1.2, ZM + 1.6], color: [13 * au_, 8 * au_, 1.6 * au_], radius: 8 }, { pos: [2.9, y + 2.6, ZM - .6], color: [9 * au_ + 130 * gol, 4 * au_ + 55 * gol, 1 * au_ + 10 * gol], radius: 14 }, { pos: [0, y + 3, ZM + 3.4], color: [7, 5.6, 4].map((v) => v * smooth(7.6, 9, u)), radius: 12 }]);
        E.shadowFocus.c = u < 3.2 ? [f[0], .5, f[2]] : [0, 3, ZM - 1]; E.shadowFocus.r = u < 3.2 ? 5 : u < 5.3 ? 13 : 7;
        E.post.flash[3] = .55 * Math.exp(-Math.abs(u - 7.6) * 14); E.post.exposure = 1.02;
        // sonido y rótulos
        K.sigue(musica, u); if (cruza(u, dt, .8) || cruza(u, dt, 1.5) || cruza(u, dt, 2.05)) au.play('latido', { gain: 1.4 }); if (cruza(u, dt, 3.15)) { K.suena('montana'); au.play('publico_uh', { gain: 1.2 }); }
        if (cruza(u, dt, 5.55)) { poderEl = K.rotulo('poder', 'NIVEL DE PODER', '9.000'); au.play('brillo'); } if (poderEl && u < 7.5) poder(K, poderEl, u - 5.55); if (cruza(u, dt, 7.5)) { K.quita(poderEl); K.suena('explosion', { gain: .9 }); au.play('petardo3'); }
        if (cruza(u, dt, 8.1)) K.suena('rugido', { gain: 1 }); if (cruza(u, dt, 8.3)) { gritoEl = K.rotulo('grito rojo abajo tiembla', '¡ROAAAAR!'); au.play('publico_gol', { gain: .8 }); } if (cruza(u, dt, 9.75)) K.quita(gritoEl); if (cruza(u, dt, 10.35)) { K.rotulo('stand', '「 Stand: EL TIBURÓN 」'); au.play('grafico3'); }
        if (cruza(u, dt, 12.15)) { document.querySelector('.mm .stand')?.remove(); K.rotulo('sepia'); K.rotulo('continuara', 'CONTINUARÁ'); au.play('bocina', { gain: .5 }); }
      },
      camara(u) {
        const f = ruta(u); let c;
        if (u < 2.3) c = { pos: [f[0] + 6.2 - u * .7, .42, f[2] + 5.2], target: [f[0] + .6, .75, f[2]], fov: 34, focus: 7.5, aperture: .012, near: .05, far: 900 };
        else if (u < 5.25) { const k = smooth(3.2, 5, u); c = K.toma(k, { pos: [.6, 1.35, 15.6], target: [0, 1.5, 0], fov: 32 }, { pos: [1.4, .95, 19], target: [0, 3.5, -4], fov: 36 }); K.tiembla(c, u, 2.6 * Math.exp(-Math.max(0, u - 3.3) * 1.1) * smooth(3.05, 3.3, u)); }
        else if (u < 7.5) c = K.toma(seg(u, 5.25, 2.3), { pos: [2.0, 2.4, 3.2], target: [-.55, 3.7, ZM + 2.5], fov: 34 }, { pos: [.7, 2.75, 1.5], target: [-.62, 3.95, ZM + 2.5], fov: 32 });
        else if (u < 10.1) { c = K.toma(seg(u, 7.5, 2.6), { pos: [-3.2, 1.7, 6.2], target: [.1, 5.0, ZM - 1], fov: 47 }, { pos: [-1.9, 2.1, 5.0], target: [.2, 5.5, ZM - 1], fov: 44 }); K.tiembla(c, u, 1.8 * Math.exp(-Math.max(0, u - 7.6) * 1.8) + 1.1 * smooth(8.15, 8.4, u) * (1 - smooth(9.5, 10, u))); }
        else c = K.toma(clamp((Math.min(u, 12.2) - 10.1) / 2.1), { pos: [1.2, 1.1, 8.6], target: [.5, 4.5, ZM], fov: 47 }, { pos: [.9, 1.2, 7.4], target: [.4, 4.5, ZM], fov: 47 });
        return c;
      },
    };
  },
},
// ── 2 · Cae del helicóptero y aterriza como un superhéroe ─────────────────────────
{
  id: 'cielo', dur: 7.4, encima: true,
  async monta(K) {
    const { E, au } = K, [A, Mu, Tz, Po, On] = await Promise.all([K.amigos(), K.muleta(), K.trozos('golpe', { n: 110, radio: 1.1, vel: [3, 9], abre: 5, tam: [.03, .16], dura: .08, seed: 21 }), K.polvo('golpe', { n: 40, r: 3.2, alto: 1.1 }), K.onda('golpe')]), Z = 11.7, G = 2.35; let cartel;
    const alt = (u) => (u >= G ? 0 : 4.9 * 2.1 * (G * G - u * u) * .72);
    return {
      entra() { K.banda('tema_cielo', { seg: 7.2 }); K.suena('caida', { gain: .8, desde: 0 }); au.play('heli_pasada', { gain: .7 }); cartel = null; },
      paso(u, dt) {
        const cae = u < G, y = alt(u), P = A.P[MM], lev = smooth(4.1, 4.9, u);
        if (cae) { P.clip('jump', .5); for (const [S, s] of [['L', 1], ['R', -1]]) { P.gira(S + ' UpperArm', [0, 0, 1], s * (1.7 + .5 * Math.sin(u * 17 + s))); P.gira(S + ' Forearm', [1, 0, 0], .5 * Math.sin(u * 21 + s * 2)); P.gira(S + ' Thigh', [1, 0, 0], .7 * Math.sin(u * 15 + (s > 0 ? 0 : 3.1))); P.gira(S + ' Calf', [1, 0, 0], .8); } const m = coloca(m4(), [0, y, Z], u * 1.1, u * 2.4, Math.sin(u * 3) * .4, [0, .95, 0], 1.12); A.set(MM, { matrix: m }); }
        else {      // rodilla, puño al suelo y muleta atrás; luego se levanta despacio
          plantado(A, u); const k = 1 - lev; if (k > 0) { P.mueve([0, -.50 * k, 0]).gira('Pelvis', [1, 0, 0], .35 * k).gira('Spine1', [1, 0, 0], .38 * k).gira('Head', [1, 0, 0], -.15 * k + .5 * k * (1 - smooth(3.1, 3.5, u))); const mz = (a, b) => a.map((v, i) => lerp(v, b[i], k)); P.alcanza('L', mz([.11, .10, .02], [.17, .11, .26]), [.25, .2, 1], true).alcanza('R', mz([-.11, .10, .02], [-.15, .12, -.42]), [-.1, -.3, 1], true); P.alcanza('R', mz([-.38, .82, .1], [-.20, .10, .42]), [-1, .3, -.2]); P.alcanza('L', mz([.345, .955, .12], [.72, .74, -.28]), [.4, .2, -1]); }
          A.set(MM, { pos: [0, 0, Z], yaw: 0 }); }
        A.set(1, { visible: false }); A.flush(); K.ve(A, true); K.ve(Mu, true); muletaEnMano(K, A, Mu, cae ? [Math.sin(u * 4), Math.cos(u * 4), .3] : [lerp(.03, -.75, 1 - lev), lerp(1, .55, 1 - lev), lerp(.05, .5, 1 - lev)]);
        const w = u - G; Tz.set(w); Tz.root.pos = [0, 0, Z]; Tz.root.dirty = true; Po.set(w, [0, 0, Z]); On.set(w, { pos: [0, 0, Z], r: 22, v: 26 });
        // la onda tumba a los jugadores como bolos y se levantan sacudiéndose
        for (let i = 0; i < K.n; i++) { const s = K.sitio(i), a = G + .10 + Math.abs(s[0]) * .045, v = u - a; if (v > 0) { const c = v < 2.9 ? Math.min(1, v * 2.6) ** 2 * 1.5 + (v > .385 ? .07 * Math.exp(-(v - .385) * 6) * Math.cos(v * 26) : 0) : 1.5 * (1 - smooth(2.9, 3.7, v)); K.jug(i, { matrix: coloca(m4(), [s[0], .02 + .10 * Math.min(1, c), s[2] - .5 * Math.min(1, c)], Math.sin(i * 7) * .25, c, 0, [0, 0, 0], .985), clip: v < 2.9 ? 'jump' : 'idle', t: v < 2.9 ? .3 : u }); } else K.jug(i, { matrix: null }); } K.flush();
        E.post.flash[3] = .5 * Math.exp(-Math.abs(w) * 16); K.luces(w > 0 ? [{ pos: [.8, .9, Z + 2.2], color: [26, 17, 7].map((c) => c * Math.exp(-w * 3.4)), radius: 14 }] : []); E.shadowFocus.c = [0, .8, Z - 1]; E.shadowFocus.r = 6;
        if (cruza(u, dt, G)) { au.play('petardo2', { gain: 1.2 }); K.suena('explosion'); au.play('publico_uh', { delay: .2 }); } if (cruza(u, dt, 4.55)) { cartel = K.rotulo('grito abajo', '¡MATI!', 'ha caído del cielo'); au.play('publico_gol', { gain: .8 }); }
      },
      camara(u) {
        if (u < .25 || u > 7.1) return null; let c; const y = alt(u);
        if (u < 1.35) c = { pos: [2.2, y - 5.5, Z + 4.6], target: [0, y + .4, Z], fov: 50, near: .1, far: 1500 };
        else if (u < G - .04) c = { pos: [.9, y + 4.6, Z + 1.5], target: [0, y - 3, Z - .8], fov: 60, near: .1, far: 900 };
        else if (u < 4.35) c = K.tiembla(K.toma(seg(u, G, 2), { pos: [1.5, .42, 16.0], target: [0, .85, 9], fov: 38 }, { pos: [1.1, .38, 14.9], target: [0, .85, 9], fov: 37 }), u, 2.4 * Math.exp(-(u - G) * 2.4));
        else c = K.toma(seg(u, 4.35, 2.6), { pos: [-1.6, .5, 15.3], target: [0, .95, 10], fov: 40 }, { pos: [-1.1, .55, 14.9], target: [0, 1.0, 10], fov: 39 });
        return c;
      },
    };
  },
},
// ── 3 · ¡ZA WARUDO! ─────────────────────────
{
  id: 'warudo', dur: 12.4, sinFondo: true,
  async monta(K) {
    const { E, M, S, au } = K, [A, Mu] = await Promise.all([K.amigos(), K.muleta()]), ZP = 10.0; let seg_ = null, R, musica; K.ctx.audio?.('jojo/vento.mp3');
    // lo que Mati le hace a cada uno al pasar (con el tiempo parado)
    const BROMA = [(s) => ({ pos: s, yaw: Math.PI, clip: 'dance', t: 1.4 }), (s) => ({ matrix: coloca(m4(), [s[0], 1.95, s[2]], 0, Math.PI, 0, [0, 0, 0], 1), clip: 'cheer1', t: .8 }), (s) => ({ pos: s, scale: .52 }), (s) => ({ matrix: coloca(m4(), [s[0], .12, s[2] + .5], Math.PI / 2, -1.5, 0, [0, 0, 0], 1), clip: 'idle', t: 0 }), (s) => ({ pos: s, scale: [1.0, 1.42, 1.0] }), (s) => ({ pos: [s[0], 1.0, s[2]], clip: 'keeper', t: .7 }), (s) => ({ pos: s, scale: [1.75, .72, 1.75] }), (s) => ({ pos: [s[0], 0, s[2] + .55], yaw: .5, clip: 'dance2', t: 2.2 })];
    const T1 = 1.7, T2 = 9.3, xM = (u) => lerp(-(K.n / 2) * .66 - 2.6, (K.n / 2) * .66 + 1.6, clamp((u - 1.0) / 7.4));
    return {
      entra() { M.congela('campo'); au.play('palmas'); au.play('publico_gol', { gain: .5 }); seg_ = null; },
      paso(u, dt) {
        const par = u > T1 && u < T2, tt = u < T1 ? u : u < T2 ? T1 : T1 + (u - T2); M.fondo(K.t0 + tt, par ? 0 : dt);
        const hc = (a) => a * 1.05, x = xM(u), anda = u > 1 && u < 8.4;
        // Mati pasea por delante de la fila
        const P = A.P[MM]; if (anda) { P.clip('walk2', u * 1.02); P.alcanza('L', [.36, .95 + .03 * Math.sin(u * 5), .20 + .16 * Math.sin(u * 4.95)], [.6, -.1, -.8]).puño('L'); } else plantado(A, u); const gy = anda ? Math.PI / 2 : Math.PI / 2 * (1 - smooth(8.4, 8.9, u)); A.set(MM, { pos: [x, 0, ZP], yaw: gy }); A.set(1, { visible: false }); A.flush(); K.ve(A, true); K.ve(Mu, true); muletaEnMano(K, A, Mu, anda ? [-.22 * Math.sin(u * 4.95), 1, .05] : [.03, 1, .05]);
        for (let i = 0; i < K.n; i++) { const s = K.sitio(i), ya = x > s[0] + .25 && u > T1, base = { matrix: null, pos: s, yaw: 0, scale: undefined, clip: ['cheer1', 'cheer2', 'clap', 'cheer4', 'cheer3'][i % 5], t: tt * 1.2 + i }; if (!ya) K.jug(i, base); else { const b = { ...base, scale: 1, ...BROMA[i % BROMA.length](s) }; if (u > T2) { const v = u - T2; if (b.matrix && i % BROMA.length === 1) { const c = Math.max(0, 1.95 - 4.9 * v * v); b.matrix = coloca(m4(), [s[0], Math.max(.25, c), s[2]], 0, Math.PI - smooth(.5, .9, v) * 1.5, 0, [0, 0, 0], 1); } else if (!b.matrix) { b.t = (b.t || 0) + v; b.pos = [b.pos[0], Math.max(0, (b.pos[1] || 0) - 4.9 * v * v), b.pos[2]]; } } K.jug(i, b); } } K.flush();
        const k = smooth(T1, T1 + .35, u) * (1 - smooth(T2 - .05, T2 + .25, u)), inv = Math.exp(-Math.abs(u - T1 - .06) * 11); E.post.sat = 1 - .86 * k; E.post.tint = [1.01 - .10 * k, 1 - .06 * k, 1 + .24 * k]; E.post.exposure = 1 - .16 * k; E.post.ca = .0012 + .012 * inv + .002 * k; E.post.flash[3] = .75 * inv + .4 * Math.exp(-Math.abs(u - T2) * 14); E.shadowFocus.c = [x, .8, 8.6]; E.shadowFocus.r = 5;
        if (cruza(u, dt, 1.35)) { au.stopAll?.(.2); K.cancion('jojo/vento.mp3', { gain: .55, desde: 19.28 }).then((a) => { musica = a; }); K.suena('tiempo', { gain: 1 }); } if (cruza(u, dt, T1)) { seg_ = K.rotulo('grito', '¡ZA WARUDO!', 'toki yo tomare'); }
        if (cruza(u, dt, 3.2)) { K.quita(seg_); seg_ = null; } for (const [m, tx] of [[3.6, '1 segundo…'], [5.0, '2 segundos…'], [6.4, '3 segundos…'], [7.8, '4 segundos…']]) if (cruza(u, dt, m)) { seg_?.remove(); seg_ = K.rotulo('segundos', tx); au.play('latido', { gain: 1.1 }); }
        if (cruza(u, dt, T2 - .5)) { seg_?.remove(); seg_ = K.rotulo('grito abajo', 'Y el tiempo vuelve a moverse'); seg_.classList.add('chico'); } if (cruza(u, dt, T2)) { K.para(musica, .25); au.play('publico_ooh'); au.play('publico_risa', { delay: .7 }); au.play('tropezon', { delay: .3 }); } if (cruza(u, dt, T2 + 1.3)) K.quita(seg_);
      },
      camara(u) {
        const x = xM(u); if (u < T1 + 1.0) return K.toma(seg(u, .4, 2.3), { pos: [.6, 1.5, 15.6], target: [0, 1.35, 8], fov: 36 }, { pos: [-1.6, 1.25, 14.4], target: [-1.6, 1.3, 8], fov: 38 });
        if (u < 8.3) return { pos: [x + 1.1, 1.38, 14.0], target: [x - .15, 1.18, 8.6], fov: 40, focus: 4.6, aperture: .004, near: .1, far: 900 };
        return K.toma(seg(u, 8.3, 3.6), { pos: [1.8, 1.6, 15.4], target: [.3, 1.2, 8], fov: 38 }, { pos: [.6, 1.7, 16.4], target: [.2, 1.2, 8], fov: 38 });
      },
      sal() { S.lights = 1; },
    };
  },
},
// ── 4 · Repetición del ganador: solo puede quedar uno… ¿o no? ─────────────────────────
{
  id: 'copa', dur: 10.4, win: true,
  async monta(K) {
    const { E, X, au } = K, [A, Mu, T, Tz, Po] = await Promise.all([K.amigos(), K.muleta(), K.tiburon(), K.trozos('copa', { n: 170, origen: [0, .1, -3.9], radio: 2.4, vel: [5, 14], abre: 4, tam: [.05, .4], dura: .3, seed: 31 }), K.polvo('copa', { n: 40, r: 4.2, alto: 2 })]), h = X.podio?.h ?? .6; let car, musica;
    return {
      entra() { car = null; musica = K.banda('tema_copa'); if (X.copa) X.copa.cup.visible = true; au.play('latido', { gain: 1.3 }); },
      paso(u, dt) {
        const s = clamp((u - 1.6) / .8), y = lerp(-6.6, h - .55, 1 - Math.pow(1 - s, 3)), muerde = smooth(3.15, 3.6, u), cierra = smooth(3.55, 3.68, u), sube = smooth(3.9, 4.8, u), rug = smooth(1.9, 2.2, u) * (1 - smooth(2.7, 3.0, u)), er = smooth(7.7, 7.85, u) * (1 - smooth(8.3, 8.6, u));
        K.ve(T, u > 1.55); T.root.pos = [0, y + .25 * sube, -3.7 + .85 * muerde * (1 - sube)]; T.root.rot = [.06 + (.36 * muerde) * (1 - sube) + .1 * er, 0, 0]; T.root.dirty = true; T.set({ boca: .10 + .62 * rug + .66 * smooth(2.9, 3.2, u) * (1 - cierra) + .08 * (.5 + .5 * Math.sin(u * 13)) * smooth(4.6, 4.9, u) * (1 - smooth(6.4, 6.8, u)) + .5 * er, giro: .22 * Math.sin(u * 1.4) * sube, onda: .05, brasa: .2 + .7 * rug });
        Tz.set(u - 1.62); Po.set(u - 1.62, [0, 0, -3.9]); if (X.copa) X.copa.cup.visible = u < 3.62;
        for (let i = 0; i < K.n; i++) { const a = 3.7 + (i % 4) * .09; if (u > a) { const st = X.jug.bodies.state[i]; K.jug(i, { clip: i ? 'idle2' : 'idle', t: u, clip2: null, blend: 0, pos: [st.pos[0] * (1 + .25 * smooth(a, a + .5, u)), st.pos[1], st.pos[2]], yaw: (i % 2 ? 1 : -1) * 2.7 * smooth(a, a + .45, u) * (1 - smooth(6.2, 6.7, u)) }); } } K.flush();
        // Mati, delante, ni se inmuta
        plantado(A, u); A.set(MM, { pos: [2.55, 0, 3.4], yaw: -.35, visible: u > 4.55 }); A.set(1, { visible: false }); A.flush(); K.ve(A, true); K.ve(Mu, u > 4.55); muletaEnMano(K, A, Mu);
        K.luces([{ pos: [0, 4.6, 2.4], color: [15, 11, 6].map((v) => v * smooth(1.6, 2.4, u)), radius: 11 }]); E.shadowFocus.c = [0, 2.2, -1]; E.shadowFocus.r = 7; E.post.flash[3] = .35 * Math.exp(-Math.abs(u - 1.62) * 12);
        K.sigue(musica, u); if (cruza(u, dt, .35)) { car = K.rotulo('cartela', '…¿o no?'); au.play('bajon', { gain: .7 }); } if (cruza(u, dt, 1.45)) { K.quita(car); K.suena('montana', { gain: .9 }); } if (cruza(u, dt, 1.9)) K.suena('rugido'); if (cruza(u, dt, 3.6)) { au.play('tropezon'); au.play('publico_ooh'); } if (cruza(u, dt, 5.1)) { car = K.rotulo('grito', 'EL TIBURÓN'); const p = document.createElement('b'); p.textContent = 'El verdadero ganador es…'; car.prepend(p); car.classList.add('ganador'); au.play('publico_gol'); au.play('bocina', { gain: .7 }); } if (cruza(u, dt, 7.7)) { K.suena('rugido', { gain: .8 }); au.play('publico_risa', { delay: .8 }); K.rotulo('stand', '¡BUUURP!'); }
      },
      camara(u) { if (u < 1.55) return K.toma(seg(u, 0, 1.6), { pos: [0, 1.5 + h, 9.2], target: [0, 1.7 + h, 0], fov: 32 }, { pos: [0, 1.4 + h, 8.4], target: [0, 1.75 + h, 0], fov: 32 }); if (u < 4.5) return K.tiembla(K.toma(seg(u, 1.55, 2.9), { pos: [2.6, 1.0, 10.6], target: [0, 3.0, -1], fov: 40 }, { pos: [2.0, 1.1, 8.8], target: [0, 3.0, 0], fov: 38 }), u, 2 * Math.exp(-(u - 1.6) * 1.8) + 1.4 * Math.exp(-Math.abs(u - 3.65) * 6)); return K.toma(seg(u, 4.5, 5.6), { pos: [-1.4, .7, 10.2], target: [.4, 2.65, 0], fov: 42 }, { pos: [-.6, .75, 9.4], target: [.4, 2.7, 0], fov: 41 }); },
      sal() { if (X.copa) X.copa.cup.visible = true; },
    };
  },
}];
export { plantado, muletaEnMano, poder, MM };
