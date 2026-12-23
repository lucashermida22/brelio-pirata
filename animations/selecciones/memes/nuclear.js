// «nuclear»: Álvaro toca el botón que no tenía que tocar. Del césped sale un misil con él montado, sube al espacio, vuelve en picado y no queda ni la Luna.
import { m4, lerp, clamp, smooth, seg, norm } from '../engine/math.js';
import { cylinder, sphere, box, merge, transform } from '../engine/shapes.js';
import { buildBall } from '../world/ball.js';
import { coloca } from './cosas.js';
import { montado, rotuloAlvaro } from './alvaro.js';
import * as Z from './apocalipsis.js';
const AA = 1, az = (i, k) => { const s = Math.sin(i * 12.9 + k * 78.2) * 43758.5; return s - Math.floor(s); };

// ── NUCLEAR ─────────────────────────
export function boton(E) {
  const T = (g, p, r) => transform(g, coloca(m4(), p, 0, r || 0)), base = merge([T(box(.62, .86, .5), [0, .43, 0]), T(cylinder(.20, .22, .06, 40), [0, .89, 0])]), tapa = sphere(1, 32, 20), g = E.group(), t = document.createElement('canvas'); t.width = 512; t.height = 256; const c = t.getContext('2d'); c.fillStyle = '#f2c20a'; c.fillRect(0, 0, 512, 256); c.fillStyle = '#111'; for (let i = -4; i < 20; i++) { c.save(); c.transform(1, 0, -.8, 1, 0, 0); c.fillRect(i * 56, 0, 28, 38); c.fillRect(i * 56 + 180, 218, 28, 38); c.restore(); } c.textAlign = 'center'; c.font = '400 104px Anton, Impact, sans-serif'; c.fillText('NO TOCAR', 256, 148, 440); c.font = '400 38px Anton, Impact, sans-serif'; c.fillText('(Álvaro, va por ti)', 256, 200);
  const mb = E.mat({ name: 'botón', uniforms: { uT: E.tex(t, { srgb: true }) }, surf: 'void surf(inout Surface s){ s.albedo=vec3(.045,.047,.05); s.rough=.45; if(vOP.z>.249&&abs(vOP.x)<.29&&vOP.y>.42&&vOP.y<.71){ s.albedo=texture(uT,vec2(vOP.x/.58+.5,(.71-vOP.y)/.29)).rgb; s.rough=.5; } if(vOP.y>.861){ s.albedo=vec3(.6); s.metal=1.; s.rough=.3; } }' });
  g.add(E.obj({ geo: E.geo(base), mat: mb })); const b = E.obj({ geo: E.geo(tapa), mat: E.mat({ name: 'botón rojo', color: [.62, .008, .006], roughness: .2, surf: 'void surf(inout Surface s){ s.clear=1.; s.emissive=vec3(.5,.01,.005)*(.7+.3*sin(uTime*8.)); }' }) }); b.scale = [.16, .10, .16]; g.add(b); return { root: g, set(k) { b.pos = [0, .93 - .055 * k, 0]; b.dirty = true; } };
}

// marcas de tiempo: alarma, encendido, vista aérea, espacio, picado, último segundo, impacto, órbita, resaca
const AL = 2.7, EN = 6.3, CI = 9.0, ES = 11.6, PI = 15.6, UL = 17.5, IM = 18.9, OR = 24.6, RE = 30.2, FIN = 37.2, H = 760, VACIO = [];
export const nuclear = [{
  id: 'hongo', dur: FIN, ambos: true, sinFondo: true, corte: ['ruido', 'tele'],
  async monta(K) {
    const { E, M, S, X, au } = K, fuente = () => Promise.race([document.fonts?.load('400 104px Anton'), new Promise((r) => setTimeout(r, 1200))]).catch(() => {});
    const [A, Bo, Mo, Mi, Si, Es, Pa, Fg, Ho, Mu, Cu, Cu2, Ra, Ce, Ru, Pl, Hp, Lx, Ba] = await Promise.all([K.amigos(), K.pieza('boton', async () => { await fuente(); return boton(E); }), K.moto(), K.pieza('misil', async () => { await fuente(); return Z.createMisil(E); }), K.pieza('silo', () => Z.createSilo(E)), K.pieza('estela', () => Z.createEstela(E, { n: 150 })), K.polvo('despegue', { n: 70, r: 19, alto: 5, seed: 33, tint: [.80, .78, .76], amb: [.05, .05, .06] }), K.explosion('ciudad', { r: 210, n: 80, seed: 21 }), K.pieza('hongo ciudad', () => K.F.createHongo(E, { H, q: 1.25 })), K.polvo('ciudad', { n: 90, r: 980, alto: 60, seed: 8, tint: [.70, .56, .44] }), K.pieza('cúpula', () => Z.createCupula(E)), K.pieza('cúpula 2', () => Z.createCupula(E)), K.pieza('rayos', () => Z.createRayos(E, { H })), K.pieza('ceniza', () => Z.createCeniza(E)), K.pieza('ruinas', () => Z.createRuinas(E)), K.pieza('planeta', () => Z.createPlaneta(E)), K.pieza('hongo planeta', () => K.F.createHongo(E, { H: 430, q: 1, seed: 17 })), K.explosion('luna', { r: 95, n: 60, seed: 12 }), K.pieza('balón gigante', () => buildBall(E, { r: 62 }))]);
    const Ma = X.ciudad ? null : await K.pieza('manto', () => Z.createManto(E)), ZB = K.win ? 6.4 : 11.6, ZS = K.win ? -15 : -1.5, Z0 = K.win ? 0 : 8, LUNA = [980, 620, -420]; let cap, ant = -1, zona = '', antes = null, tapados = [], apagon, musica;
    // cada plano tiene su mundo: el césped, la ciudad desde el aire o el espacio, donde no queda nada más encendido
    const mundo = (z) => {
      if (z === zona) return; for (const o of tapados) o.visible = true; tapados = []; zona = z; if (z === 'espacio') { M.congela('aire'); tapados = E.scene.children.filter((o) => o !== K.root && o.visible); for (const o of tapados) o.visible = false; } else M.congela(z); if (z === 'aire') S.cut = 'cielo'; else S.cut = 'fila'; };
    const altura = (v) => (v <= 0 ? 0 : 3.4 * v * v + .9 * v * v * v);
    const sube = (v) => { const y = 60 + 150 * v + 85 * v * v, k = v * v * 14; return [k, y, ZS - k * 1.5]; };
    const cae = (v) => { const k = clamp(v / (UL - PI)); return [lerp(700, 0, k), lerp(2500, 330, k ** 1.15), lerp(1300, 0, k)]; }, ABAJO = norm([-700, -2170, -1300]);
    const jinete = (m, o) => montado(K, A, Mo, K.por(m, Z.MONTURA), 0, o), quieto = () => { A.set(AA, { visible: false }); K.ve(Mo, false); };
    return {
      entra() { cap = null; ant = -1; zona = ''; apagon = S.apagon; antes = { ven: ['est', 'publico', 'gags', 'copa', 'heli'].filter((k) => X[k]).map((k) => { const n = X[k].root || X[k]; return [n, n.visible]; }), cut: S.cut, near: E.cam.near, far: E.cam.far, envSpec: E.envSpec, envDiff: E.envDiff }; musica = K.banda('banda', { gain: .9 }); au.play('latido', { gain: 1.3 }); },
      paso(u, dt, t) {
        mundo(u < CI ? 'campo' : u < ES ? 'aire' : u < PI ? 'espacio' : u < UL ? 'aire' : u < IM ? 'campo' : u < OR ? 'aire' : u < RE ? 'espacio' : 'campo');
        for (const m of [PI, CI, UL, IM, OR, RE, AL, AL + 1.8, ES]) if (u >= m && ant < m) E.cut();
        S.apagon = u > IM + 1.5 && u < OR ? true : apagon; S.lights = zona !== 'campo' ? 1 : u < AL ? 1 : u < EN ? Math.max(.10, 1 - 3 * (u - AL)) : u < CI ? .22 : u < IM ? .22 : .04; M.fondo(t + u, dt); if (zona === 'espacio') for (const o of tapados) o.visible = false; if (zona === 'aire') { if (X.heli) K.ve(X.heli, false); E.post.exposure = 1.25; }
        K.apaga(); A.set(0, { visible: false }); K.ve(A, true); const P = A.P[AA], F = E.post; F.sat = 1; F.contrast = zona === 'campo' ? .16 : .2; F.tint = [1.01, 1, 1]; F.flash[0] = F.flash[1] = F.flash[2] = 1; let fl = 0;
        // ── A · el botón, y al final otra vez ──
        const ap = smooth(1.3, 1.9, u), baja = smooth(2.1, 2.3, u), resaca = u > RE, otra = smooth(RE + 5.0, RE + 6.3, u);
        if (u < AL + 1.8 || resaca) {
          P.clip('idle', u); if (!resaca) { P.gira('Spine1', [1, 0, 0], .10 * ap).gira('Head', [1, 0, 0], .22 * ap * (1 - smooth(2.6, 2.7, u))); P.alcanza('R', [lerp(-.28, -.30, ap), lerp(.95, 1.16 - .11 * baja, ap), lerp(.15, .50, ap)], [-1, -.3, -.4]); }
          else { P.alcanza('L', [.10, 1.72, .14], [1, .1, .3]); P.gira('Head', [0, 1, 0], .25 * Math.sin(u * 2.2) * (1 - otra)).gira('Head', [1, 0, 0], .24 * otra); P.alcanza('R', [lerp(-.28, -.30, otra), lerp(.95, 1.06, otra), lerp(.15, .50, otra)], [-1, -.3, -.4]); }
          A.set(AA, { pos: [.35, 0, ZB - .55], yaw: 0, visible: true }); K.ve(Bo, true); Bo.root.pos = [0, 0, ZB]; Bo.root.dirty = true; Bo.set(resaca ? smooth(RE + 6.2, RE + 6.4, u) : baja);
        }
        const L = [], foco = [];
        if (zona === 'campo' && u >= AL && u < CI) {
          // ── B y C · se abre el césped y sale el misil ──
          const v = u - EN, abre = smooth(AL + .5, AL + 1.9, u), y = v < 0 ? lerp(-15.5, .15, smooth(AL + 1.2, EN - .5, u)) : .15 + altura(v), f = v < -.35 ? 0 : v < 0 ? .25 * (1 + Math.sin(u * 60)) : 1.0, tr = v > -.4 ? .05 : .012;
          const m = Z.apunta([Math.sin(u * 71) * tr, y, ZS + Math.cos(u * 63) * tr], [0, 1, 0]); K.ve(Si, true); Si.set([0, 0, ZS], abre, Math.max(0, f)); K.ve(Mi, y > -13.5); Mi.set(m, { fuego: f, largo: lerp(4, 26, smooth(-.2, .9, v)) }); if (u > AL + 1.8) { if (y > -8) jinete(m, { brazo: smooth(EN - 1.6, EN - 1.2, u) * (1 - smooth(EN - .4, EN - .1, u)) + smooth(EN + .5, EN + .8, u), t: u }); else quieto(); }
          K.ve(Pa, v > -.5); Pa.luz([0, Math.max(1, y), ZS], 6, [800, 330, 100].map((c) => c * clamp(v * 2 + .4))); Pa.set(v + .25, [0, 0, ZS]); K.ve(Es, v > .2); Es.luz([0, y - 3, ZS], 4, [2600, 1100, 330]); Es.set((q) => [0, .15 + altura(q) - 1.5, ZS], v, { dura: 3.4, r: 1.3, crece: 3.4, abre: 1.8 });
          const g = u * 5.2, rojo = smooth(AL, AL + .3, u); foco.push(...[0, 1, 2].map((i) => ({ pos: [[-34, 24, 6], [34, 24, 6], [0, 30, -40]][i], target: [Math.sin(g + i * 2.1) * 16, 0, ZS + 5 + Math.cos(g + i * 2.1) * 13], color: [3.6 * rojo, .10 * rojo, .05 * rojo], angle: 17, soft: .7, size: 1 }))); const pu = .55 + .45 * Math.sin(u * 7); L.push({ pos: [0, 1.0, ZS], color: [70 * abre * pu, 5 * abre * pu, 2 * abre * pu], radius: 24 }); if (f > 0) L.push({ pos: [0, Math.max(1.2, y - 2), ZS + .1], color: [1500, 640, 200].map((c) => c * f), radius: 170 }); if (v > 0) fl = .55 * Math.exp(-v * 5);
          F.tint = [1.01 + .16 * rojo, 1 - .03 * rojo, 1 - .06 * rojo]; E.shadowFocus.c = [0, 2, lerp(ZS, Z0, .5)]; E.shadowFocus.r = 15;
          // la plantilla se gira a mirar y, con el encendido, cada uno sale por patas
          for (let i = 0; i < K.n; i++) { const s = K.sitio(i), a = EN - .55 + az(i, 1) * .5, q = Math.max(0, u - a), gi = smooth(AL + .3 + az(i, 2) * .5, AL + .9 + az(i, 2) * .5, u) * (1 - smooth(a - .25, a + .05, u)); K.jug(i, { pos: [s[0] * (1 + .10 * q), Math.max(0, s[1] - q * 1.6), s[2] + (q > 0 ? 6.4 * q - 1.4 * (1 - Math.exp(-q * 3)) : 0)], yaw: Math.PI * gi * (i % 2 ? 1 : -1) + (q > 0 ? (az(i, 3) - .5) * .5 : 0), clip: q > 0 ? 'run' : 'idle', t: u * (q > 0 ? 1.35 : 1) + i * .37, clip2: null, blend: 0 }); } K.flush();
        } else if (u >= CI && u < ES) {
          // ── D · la estela sobre la ciudad ──
          const v = u - CI, p = sube(v), q = sube(v + .03), m = Z.apunta(p, norm(p.map((c, i) => q[i] - c)), [0, 0, 1], 7); K.ve(Mi, true); Mi.set(m, { fuego: 1.5, largo: 30 }); jinete(m, { brazo: 1, t: u }); K.ve(Es, true); Es.luz([p[0], p[1] - 40, p[2]], 26, [1.5e5, 6.4e4, 2.0e4]); Es.set((w) => { const c = sube(w - .55); return w < .55 ? [0, 60 * w / .55, ZS] : [c[0], c[1] - 22, c[2]]; }, v + .55, { dura: 3.4, r: 5, crece: 26, abre: 13 });
          L.push({ pos: [p[0], p[1] - 30, p[2]], color: [2.4e5, 1.0e5, 3.4e4], radius: 900 }); if (Ma) K.ve(Ma, true);
        } else if (u >= ES && u < PI) {
          // ── E · silencio ──
          const v = u - ES, gira = smooth(1.1, 3.5, v), p = [lerp(-3, 2, v / 4), 250 + 4 * v - 1.2 * v * v, 0], d = norm([Math.sin(gira * 2.75), Math.cos(gira * 2.75), -.12]), m = Z.apunta(p, d, [0, 0, 1]); K.ve(Pl, true); K.ve(Mi, true); Mi.set(m, { fuego: v < .5 ? 1 - v * 2 : v > 3.55 ? 1.4 : 0, largo: 22 }); jinete(m, { brazo: smooth(.8, 1.2, v) * (1 - smooth(2.3, 2.7, v)), mira: .6 * smooth(1.6, 2.1, v), t: u * .5 }); Pl.sol([.42, -.56, -.80]); Pl.u.uOnda = -1; Pl.u.uQuem = 0; Pl.u.uFl = 0; Pl.root.visible = true; Pl.luna.matrix = coloca(m4(), [-1500, 900, -2600], 0, 0, 0, [0, 0, 0], 190); Pl.golpe.uG = 0;
          foco.push({ pos: [p[0] + 60, p[1] + 34, -48], target: p, color: [17, 15.5, 13], angle: 30, soft: .3, size: 1 }, { pos: [p[0] - 34, p[1] + 20, 70], target: p, color: [1.5, 1.7, 2.2], angle: 30, soft: .3, size: 1 }); L.push({ pos: [p[0], p[1] - 30, 12], color: [120, 230, 460], radius: 90 }); F.exposure = 1.05;
        } else if (u >= PI && u < UL) {
          // ── F · en picado ──
          const v = u - PI, p = cae(v), m = Z.apunta(p, ABAJO, [.3, .9, .2]); K.ve(Mi, true); Mi.set(m, { fuego: 1.4, largo: 34, calor: .5 + .9 * smooth(0, 1.6, v) }); jinete(m, { brazo: smooth(.2, .45, v), t: u * 1.5 }); if (Ma) K.ve(Ma, true); L.push({ pos: [p[0] + 3, p[1] - 8, p[2] + 5], color: [420, 190, 80], radius: 60 }, { pos: [p[0] + 5, p[1] + 12, p[2] + 5], color: [160, 170, 210], radius: 60 }); K.ve(Cu, true); Cu.set([p[0] + ABAJO[0] * 11, p[1] + ABAJO[1] * 11, p[2] + ABAJO[2] * 11], 4.6, .8 * smooth(.2, 1.3, v), [2.4, 1.0, .35]);
        } else if (u >= UL && u < IM) {
          // ── G · el último segundo, a cámara lenta y abrazados ──
          const v = u - UL, k = v / (IM - UL), y = lerp(46, 14.5, k), m = Z.apunta([0, y, ZS - 9 + 6 * k], norm([0, -1, .22]), [0, .2, -1]); K.ve(Mi, true); Mi.set(m, { fuego: 1.2, largo: 26, calor: 1 }); jinete(m, { brazo: 1, t: u * .4 }); const g = .5 + k * 1.8; L.push({ pos: [0, y - 9, ZS - 3], color: [2300, 1050, 380].map((c) => c * g), radius: 170 }); E.shadowFocus.c = [0, 1, Z0]; E.shadowFocus.r = 9; F.sat = 1 - .75 * smooth(.5, 1, k); F.contrast = .16 + .4 * smooth(.5, 1, k);
          for (let i = 0; i < K.n; i++) { const s = K.sitio(i); K.jug(i, { pos: [s[0] * .74, s[1], s[2]], yaw: Math.PI, clip: i === 0 ? 'armsL' : i === K.n - 1 ? 'armsR' : 'arms', t: u * .4 + i, clip2: null, blend: 0 }); } K.flush(); fl = smooth(IM - .07, IM, u);
        } else if (u >= IM && u < OR) {
          // ── H · la ciudad entera ──
          const v = u - IM, g = Math.exp(-v * .36); quieto(); if (Ma) { K.ve(Ma, true); Ma.mat.u.uB = 1 - .93 * smooth(1.2, 1.9, v); } Fg.set(v * .55, [0, 20, 0]); Ho.set(v * 1.45 + .15, [0, 0, 0]); K.ve(Mu, v > .1); Mu.luz([0, 260, 0], 200, [2.2e6 * g, 9.4e5 * g, 3.0e5 * g]); Mu.set(v * .62, [0, 0, 0], .55);
          Cu.set([0, 0, 0], 60 + 950 * v, 1.6 * Math.exp(-v * .95), [2.0, 1.5, 1.1]); K.ve(Cu2, v > .5); Cu2.set([0, 480, 0], 30 + 620 * Math.max(0, v - .5), .9 * Math.exp(-Math.max(0, v - .5) * 1.1), [1.2, 1.1, 1.2]); K.ve(Ra, true); const r = Ra.set(v); L.push({ pos: [0, 330, 0], color: [3.4e6, 1.4e6, 4.4e5].map((c) => c * g), radius: 4200 }); if (r) L.push({ pos: [0, 620, 300], color: [2.4e5, 2.8e5, 5e5], radius: 1500 }); fl = clamp(1.6 * Math.exp(-v * 3.4)) + r * .05; F.flash[1] = lerp(1, .82, smooth(.1, .5, v)); F.flash[2] = lerp(1, .55, smooth(.1, .5, v)); F.exposure = 1.1 + .3 * g; F.tint = [1.03 + .10 * g, 1, 1 - .10 * g];
          if (v < .34) { F.sat = 0; F.contrast = .6; }
        } else if (u >= OR && u < RE) {
          // ── I · desde la órbita: la onda da la vuelta al mundo y el balón va a parar a la Luna ──
          const v = u - OR, G = 2.75, w = Math.max(0, v - G); quieto(); K.ve(Pl, true); K.ve(Hp, true); Hp.set(v * .75 + 1.0, [0, -14, 0]); Pl.sol([-.62, .06, -1]); Pl.u.uOnda = .10 + v * .36; Pl.u.uQuem = .16 + .12 * smooth(0, 3, v); Pl.u.uFl = 1.1 * Math.exp(-v * .9); const e = v < G ? 0 : 1 - Math.exp(-w * .9), lp = [LUNA[0] + 210 * e, LUNA[1] + 60 * e, LUNA[2] - 130 * e]; Pl.luna.matrix = coloca(m4(), lp, 2.2 * e, 0, .9 * e, [0, 0, 0], 150); const n = norm([-LUNA[0], 420 - LUNA[1], -LUNA[2]]); Pl.golpe.uP = n; Pl.golpe.uG = w > 0 ? .25 + .5 * smooth(0, 1.2, w) : 0;
          const k = clamp((v - .7) / (G - .7)), en = [LUNA[0] + n[0] * 205, LUNA[1] + n[1] * 205, LUNA[2] + n[2] * 205], q = w > 0 ? [en[0] - 330 * w, en[1] + 130 * w - 40 * w * w, en[2] + 420 * w] : [lerp(0, en[0], k), lerp(300, en[1], k) + 190 * Math.sin(k * Math.PI), lerp(0, en[2], k)]; K.ve(Ba, v > .7); Ba.spin(q, [.4, .3, 1], v * 6); K.ve(Lx, w > 0); Lx.set(w * .8, [LUNA[0] + n[0] * 150, LUNA[1] + n[1] * 150, LUNA[2] + n[2] * 150]);
          L.push({ pos: [q[0] + 90, q[1] + 170, q[2] + 330], color: [2.6e5, 2.4e5, 2.1e5], radius: 1600 }, { pos: [0, 300, 60], color: [6e5, 2.6e5, 8e4].map((c) => c * Math.exp(-v * .4)), radius: 2000 }); fl = .8 * Math.exp(-v * 5) + (w > 0 ? .5 * Math.exp(-w * 7) : 0); F.exposure = 1.05;
        } else if (resaca) {
          // ── J · la resaca ──
          for (const [n] of antes.ven) K.ve(n, false); K.ve(Ru, true); Ho.set(8 + (u - RE) * .5, [330, -60, -2600]); K.ve(Ho, true); E.fog.density = .0002; Si.set([0, 0, ZS], 1, 0); K.ve(Si, true); K.ve(Ce, true); Ce.en([0, 0, ZB + .5]); const f = .8 + .2 * Math.sin(u * 11) * Math.sin(u * 7.3); L.push({ pos: [-1.2, 2.4, ZB + 2.6], color: [11, 7.4, 4.2], radius: 9 }, { pos: [3.5, .6, ZB - 4], color: [60 * f, 17 * f, 3 * f], radius: 14 }, { pos: [-5, .6, ZB - 6], color: [70 * f, 20 * f, 3 * f], radius: 16 }, { pos: [-30, 60, -70], color: [2300, 860, 260], radius: 260 }); F.tint = [1.11, 1, .90]; E.shadowFocus.c = [0, .8, ZB - 1]; E.shadowFocus.r = 5; fl = .9 * Math.exp(-(u - RE) * 4) + smooth(RE + 6.35, RE + 6.6, u);
          for (let i = 0; i < K.n; i++) K.jug(i, { matrix: coloca(m4(), [(az(i, 5) - .5) * 7 + (i % 2 ? 2 : -2), .16, ZB - 2 - az(i, 6) * 4.5], az(i, 7) * 6.28, i % 3 ? 1.5 : -1.5, 0, [0, 0, 0], 1), clip: i % 4 ? 'idle' : 'cheer1', t: i, clip2: null, blend: 0 }); K.flush();
        }
        A.flush(); F.flash[3] = clamp(fl); if (zona === 'espacio') { E.lights = foco; E.points = L; E.halos = VACIO; E.fog.density = 0; E.ambient = [.010, .013, .020]; E.envSpec = .25; E.envDiff = .25; } else { E.envSpec = antes.envSpec; E.envDiff = antes.envDiff; K.luces(L, foco); }
        // rótulos y sonido
        K.sigue(musica, u); const di = (m, f) => { if (u >= m && ant < m) f(); }, otro = (...a) => { K.quita(cap); cap = K.rotulo(...a); }, fuera = () => { K.quita(cap); cap = null; };
        di(.5, () => { cap = rotuloAlvaro(K, ' arriba'); }); di(2.2, () => au.play('ataud', { gain: 1.2 })); di(AL, () => { otro('alerta', 'ES-ÁLVARO', 'Aviso de emergencia: Álvaro ha tocado el botón. No hay nada que hacer.'); K.suena('sirena', { gain: .6 }); au.play('focos_off'); });
        [3, 2, 1].forEach((n, i) => di(EN - 2.55 + i * .85, () => { otro('cuenta', String(n)); au.play('latido', { gain: 1.2 }); })); di(EN, () => { fuera(); K.suena('despegue', { gain: .7 }); }); di(EN + .7, () => { cap = K.rotulo('grito rojo abajo tiembla', '¡CORRED!'); }); di(CI, fuera);
        di(ES + 1.3, () => { cap = K.rotulo('quepodria', 'Álvaro', 'igual me he pasado'); }); di(ES + 3.6, fuera); di(PI, () => { cap = K.rotulo('quepodria', 'Álvaro', '¡QUE NO TIENE FRENOS!'); K.suena('despegue', { gain: .45, desde: 1.5 }); }); di(UL, () => { fuera(); au.play('latido', { gain: 1.5 }); }); di(UL + .7, () => au.play('latido', { gain: 1.5 }));
        di(IM, () => { K.suena('nuclear', { gain: 1 }); K.suena('explosion', { gain: 1 }); }); di(IM + 1.7, () => { cap = K.rotulo('grito rojo abajo tiembla', '¡NUCLEAR!', 'no queda ni el estadio'); }); di(OR - .2, fuera); di(OR + 2.75, () => { cap = K.rotulo('grito abajo', '¡GOLAZO!', 'en propia Luna'); K.suena('explosion', { gain: .7 }); au.play('publico_gol'); }); di(RE - .15, fuera);
        di(RE + .9, () => { cap = K.rotulo('grito abajo', K.win ? 'SE REPITE' : 'EMPATE TÉCNICO', 'no queda nadie para tirar los penaltis'); au.play('silbato_final'); au.play('viento', { gain: 1 }); }); di(RE + 4.5, () => { otro('quepodria arriba', 'Álvaro', 'venga, la última'); }); di(RE + 6.2, () => K.suena('explosion', { gain: 1 })); ant = u;
      },
      camara(u) {
        const c = (pos, target, fov, x = {}) => ({ pos, target, fov, roll: 0, focus: 0, aperture: 0, near: .1, far: 14000, ...x }), T = (k, a, b, x = {}) => ({ ...K.toma(k, a, b), far: 14000, ...x });
        if (u < AL) return T(seg(u, 0, AL), { pos: [-1.5, 1.35, ZB + 3.6], target: [.12, 1.12, ZB - .4], fov: 38 }, { pos: [-1.0, 1.25, ZB + 2.6], target: [.1, 1.1, ZB - .4], fov: 36 });
        if (u < AL + 1.8) return K.tiembla(T(seg(u, AL, 1.8), { pos: [5.5, 7.5, ZS + 10], target: [0, 0, ZS], fov: 46 }, { pos: [3.8, 6.4, ZS + 8], target: [0, 0, ZS], fov: 46 }), u, .5);
        if (u < EN) return K.tiembla(T(seg(u, AL + 1.8, 1.8), { pos: [-3.4, 1.0, Z0 + 5.4], target: [0, 3.2, ZS], fov: 56 }, { pos: [-2.6, .8, Z0 + 4.6], target: [0, 7.2, ZS], fov: 60 }), u, .9);
        if (u < CI) { const v = u - EN, y = altura(v); return K.tiembla(T(clamp(v / 2.7), { pos: [-2.4, .7, Z0 + 11], target: [0, 5.5, ZS], fov: 62 }, { pos: [-2.0, .9, Z0 + 14], target: [0, 5.5 + Math.min(20, y * .62), ZS], fov: 70 }), u, 2.6 * Math.exp(-v * .5)); }
        if (u < ES) { const v = u - CI, p = sube(v); return K.tiembla(c([-250 - 24 * v, 92 + 30 * v, 420 + 20 * v], [p[0] * .7, lerp(60, p[1], .74), 0], 56, { near: 1 }), u, .5); }
        if (u < PI) { const v = u - ES; return T(clamp(v / 4), { pos: [-10, 265, 25], target: [0, 254, 0], fov: 50 }, { pos: [11, 262, 22], target: [1, 249, 0], fov: 54 }, { near: .5, far: 20000, roll: lerp(-.10, .10, v / 4) }); }
        if (u < UL) { const v = u - PI, p = cae(v), a = ABAJO; return K.tiembla(c([p[0] - a[0] * 1.2 + 6.4, p[1] - a[1] * 1.2 - .4, p[2] - a[2] * 1.2 + 3.4], [p[0] + a[0] * 15 + 1.6, p[1] + a[1] * 15, p[2] + a[2] * 15 + .4], 66, { near: .5, roll: .25 * Math.sin(v * 2.2) }), u, .8 + v); }
        if (u < IM) { const k = (u - UL) / (IM - UL), w = Math.max(6.5, K.n * .33 + 3.2); return K.tiembla(T(k, { pos: [.6, .75 + (K.win ? .5 : 0), Z0 + w + .6], target: [0, 5.4, Z0 - 4], fov: 58 }, { pos: [.3, .65 + (K.win ? .5 : 0), Z0 + w], target: [0, 5.2, Z0 - 4], fov: 56 }), u, .12); }
        if (u < OR) { const v = u - IM; return K.tiembla(T(clamp(v / 5.7), { pos: [-700, 170, 1560], target: [0, 290, 0], fov: 50 }, { pos: [-640, 150, 1500], target: [0, 420, 0], fov: 52 }, { near: 2 }), u, (v < 1.2 ? 4 : 14 * Math.exp(-(v - 1.2) * 1.0)) * 1.0); }
        if (u < RE) { const v = u - OR; return T(clamp(v / 5.6), { pos: [-560, 760, 1650], target: [210, 40, -200], fov: 48 }, { pos: [-250, 960, 1950], target: [330, 70, -200], fov: 50 }, { near: 5, far: 20000 }); }
        return T(seg(u, RE, 6.4), { pos: [-1.7, 1.0, ZB + 4.2], target: [.1, .72, ZB - 1], fov: 44 }, { pos: [-1.0, 1.15, ZB + 3.0], target: [.1, .92, ZB - .7], fov: 41 });
      },
      sal() { for (const o of tapados) o.visible = true; tapados = []; zona = ''; S.lights = 1; S.apagon = apagon; S.cut = antes.cut; E.envSpec = antes.envSpec; E.envDiff = antes.envDiff; E.cam.near = antes.near; E.cam.far = antes.far; for (const [n, v] of antes.ven) K.ve(n, v); E.post.contrast = .16; E.post.flash[0] = E.post.flash[1] = E.post.flash[2] = 1; E.post.flash[3] = 0; },
    };
  },
}];
