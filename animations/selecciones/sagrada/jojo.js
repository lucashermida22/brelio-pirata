// Mati en modo JoJo dentro de «sagrada»: primera vez (mati, posa, sepia), segunda (para, poses, stand, zawarudo, punos, listo) y el estilo, que también usa la visita a la rave.
// Contrato: docs/SAGRADA-PIEZAS.md. Todo sale de u y v; lo único que recuerda es qué viñetas de `poses` están ya pintadas.
//   mati3d.js: el muñeco · estilo-jojo.js: tinta, tramas y colores · jojo-cosas.js: poses, letras ゴ, puños y palomas
import './jojo.css';
import { m4, lerp, lerp3, mulM, clamp, smooth, norm, sub, rng } from '../engine/math.js';
import { coloca } from '../memes/cosas.js';
import { apoyo } from '../memes/cuerpos.js';
import { creaMati } from './mati3d.js';
import { crearEstilo } from './estilo-jojo.js';
import { crearFigura, crearCareta, crearLetras, crearPunos, crearPalomas } from './jojo-cosas.js';

// marcas dentro de cada plano, en segundos: las comparte la mezcla de sonido
export const J1 = { posa: { ficha: .72 }, sepia: { bicho: .25, quieto: .85 } };
export const J2 = { para: { muleta: [.5, 1.3, 2.1], letra: [.9, 1.7, 2.5] }, poses: { golpe: [0, .89, 1.78] }, stand: { arriba: 1.33, mano: 1.35, arranca: 1.92, ficha: 2.3, linea: .25 }, zawarudo: { calle: 1.2, quieto: 1.45 }, punos: { frenan: 1.9, plop: 3.4 }, listo: { dice: .5, llegan: 1.1, silencio: 2.8, vuelve: 3.2 } };

export async function crearJojo(D) {
  const { E, K, T, X, A, AA, Ti, Pp, Pm, Fu, Lu, An, Al, SR, H, DY, Z, AGUA, NS, KN, az, low } = D, PI = Math.PI, DER = PI / 2, R = rng(11);
  const estilo = crearEstilo(E), pack = X.jug.pack, [Mt, St, Le] = await Promise.all([K.pieza('mati3d', () => creaMati(E, { pack })), K.pieza('stand3d', () => creaMati(E, { pack, stand: true })), K.pieza('letras go', () => crearLetras(E, 14))]);
  const Ma = await K.pieza('careta', () => crearCareta(E, A, pack)), Mg = await K.pieza('careta gigante', () => crearCareta(E, A, pack)), fig = crearFigura(Mt, K, Ma), gig = crearFigura(St, K, Mg), As = await K.trozos('astillas', { n: 46, origen: [0, .05, 0], radio: .35, vel: [1.5, 5], abre: 2.4, tam: [.02, .11], color: [.42, .27, .13], cesped: 0, dura: .02, suelo: 0, seed: 15 });
  for (const o of St.crew.objs) o.cull = false;
  Mg.sitio = mulM(m4(), Mg.sitio, coloca(m4(), [0, -.075, .10]));      // la careta del gigante va por delante de la corona
  // dianas de los puños: la fachada entera y, a este lado, las narices de los que tiran de la soga. Queda libre el sitio de Mati y su cámara
  const dianas = []; for (let i = 0, n = low ? 90 : 260; dianas.length < n && i < 6000; i++) { const pegado = i % 5 === 0, x = pegado ? -2.6 + 5.4 * R() : -9.5 + 20 * R(), y = pegado ? DY + .9 + 3 * R() : DY - 3 + 13 * R(), cerca = y < DY + 2.1 && x > 1.5; if (y < DY + .3 && !cerca || (x > -.55 && x < .95 && y < DY + 2.35) || (x < -1.9 && y < DY + 4.2) || (x < .3 && y < DY + 1.9)) continue; const junto = Math.abs(x) < 2.8 && y < DY + 4; const p = [x, y, cerca && !junto ? 52.55 + .3 * R() : 50.95], s = junto ? 1.3 + .8 * R() : cerca ? 2.6 + 1.6 * R() : 3.5 + 5 * R(); dianas.push({ p, d: [-.25 * x / 9 + (R() - .5) * .2, -.16 - .25 * R(), -1], s, f: R(), g: .012 + .05 * R(), g_: (R() - .5) * 1.2 }); }
  const Pu = await K.pieza('puños', () => crearPunos(E, St, dianas)), Pa = await K.pieza('palomas', () => crearPalomas(E, Array.from({ length: 16 }, () => ({ pos: [-3.5 + 9 * R(), 1.6 + 3.6 * R(), 60 + 8 * R()], yaw: PI + (R() - .5) * 2.4, s: 1.5 }))));
  await estilo.lista;

  const LILA = [.36, .10, .62], ROJA = [.72, .03, .06], [X0, Y0, Z0] = AGUA, ALTO = Y0 + 3.3;      // ALTO: dónde se queda parado en el aire
  const go = (lista, ojo, u, c, k = 1) => { K.ve(Le, true); Le.vacia(); lista.forEach(([p, h, g], i) => Le.flota(i, p, h * k, ojo, u, c, g)); Le.sube(); };
  const cab = (h) => [h[12], h[13] + .10, h[14], .20], aire = (c, a) => [c[0].map((v) => v - a), c[1].map((v) => v + a)];
  // fotos de los que tiran de la soga: el estilo no las toca
  const caras = (nj = 5) => [cab(A.hueso(AA, 'Head')), cab(Lu.hueso('Head')), cab(An.hueso('Head')), ...Array.from({ length: Math.min(KN, nj) }, (_, i) => cab(X.jug.bodies.joint(i, 'Head', m4())))];
  const tiran = (ti) => { const w = ti - T.tira; D.cuerda(ti, .10 * Math.sin(w * 2.6) + .04 * Math.sin(w * 9), (i) => .30 + .14 * Math.sin(w * 5.2 + i * .5), ti); };
  // el gigante, detrás de la basílica; y: a qué altura tiene los pies
  const TAM = 128, ZG = -78, gigante = (y, k, cam, q = 1, w = 9) => {      // q: la mano va a la careta (0…1); w: segundos desde que se la arranca
    gig.pose('stand', k).pon({ pos: [0, y, ZG], yaw: 0, s: TAM }).muleta([0, -1, 0]); const c0 = gig.cara(), tira = smooth(0, .3, w), f = [c0[0] + lerp(-.10, -.62, tira) * TAM, c0[1] + lerp(-.12, .10, tira) * TAM, c0[2] + lerp(.33, .42, tira) * TAM]; if (w < 1.1) gig.toca('R', f, q * (1 - smooth(.7, 1.1, w)));
    if (w < 3) { const t = Math.max(0, w), m = mulM(m4(), gig.M.hueso('Head'), Mg.sitio); gig.careta(w <= 0 ? true : mulM(m4(), coloca(m4(), [(-.5 * t - .1 * t * t) * TAM, (.35 * t - .55 * t * t) * TAM, (.25 * Math.min(1, t * 4) + .5 * t) * TAM]), mulM(m4(), coloca(m4(), c0, -2.2 * t, 1.4 * t, 2.6 * t), mulM(m4(), coloca(m4(), c0.map((x) => -x)), m)))); }
    gig.fin(cam); const o = Mg.matrix, b = Mg.centro; return [...['L Hand', 'R Hand'].map((n) => [...gig.hueso(n), .16 * TAM]), ...(w < 3 ? [[0, 1, 2].map((i) => o[i] * b[0] + o[4 + i] * b[1] + o[8 + i] * b[2] + o[12 + i]).concat(.55 * TAM)] : [])]; };
  const PECHO = (y) => [0, y + 1.5 * TAM, ZG];
  let hechas = new Set(), vAnt = -1;

  const planos = {
    // 1 · Cae del cielo. En cuanto asoma, todo pasa a tinta y colores imposibles
    mati(u, v) {
      const w = T.posa - u, y = ALTO + 24 * w + 3 * w * w, giro = v * 3.4 - 1.4, k = smooth(0, 1, v / 1.78), pos = [X0 + lerp(6.2, 4.6, k), y - lerp(3.2, .2, k), Z0 + lerp(3.4, 2.2, k)]; D.sinJug(); Fu.hueco(0); D.sombra(X0, y, Z0, 6);
      D.cam = K.tiembla(D.c_(pos, [X0 - .3, y + lerp(1.7, .95, k), Z0 - .5], lerp(50, 44, k), { roll: lerp(-.22, .16, k) }), u, .35);
      fig.pose('caida', u).pon({ pos: [X0, y, Z0], yaw: 1.2 + .8 * Math.sin(v * 2), cab: -1.15 + .45 * Math.sin(u * 3), ala: giro * .35 }).muleta([.5 * Math.sin(u * 5), 1, .4]).careta(true).fin(D.cam);
      go([[[X0 - 2.6, y + 2.9, Z0 + 2.3], 1.15, .15], [[X0 - 2.2, y + 1.9, Z0 - 2.9], 1.4, -.1], [[X0 - 3.4, y + .1, Z0 - 3.6], 1.0, .2], [[X0 - 3.2, y - .7, Z0 + 3.3], .85, -.2]], pos, u, LILA, smooth(.25, .5, v));
      estilo.pon(D.post, { k: clamp((v - .10) / .42), paleta: 0, dibujado: fig.caja(.45), caja: [[X0 - 5, y - 3, Z0 - 5], [X0 + 4, y + 5, Z0 + 5]], centro: [.5, .52], giro: v * 1.1, lineas: .9 });
      D.di(u, T.mati + .3, () => D.rot('grito abajo chico2', '¡MATI!')); D.di(u, T.posa - .04, D.fuera);
    },
    // 2 · A tres metros del agua se queda quieto. Pose, muleta al sol y su ficha
    posa(u, v) {
      const y = ALTO + .06 * Math.sin(v * 1.6), golpe = Math.exp(-v * 7), k = smooth(0, 1, v / 2.72), pos = [X0 + lerp(4.0, 3.4, k), Y0 + lerp(2.0, 2.4, k), Z0 + lerp(.8, .1, k)]; D.sinJug(); Fu.hueco(0); D.sombra(X0, y + .5, Z0, 6);
      D.cam = K.tiembla(D.c_(pos, [X0, y + 1.12, Z0 - lerp(.95, .8, k)], lerp(46, 43, k) + 16 * golpe, { roll: .07 }), u, 1.2 * golpe);
      fig.pose('absurda', v).pon({ pos: [X0, y - .2, Z0], yaw: 1.62, ala: -.26, cab: -.10 }).muleta([-.10, .80, -.52]).careta(true).fin(D.cam);
      go([[[X0 - 1.2, y + 2.05, Z0 + 1.45], .52, .15], [[X0 - .5, y + .72, Z0 + 1.15], .36, -.12], [[X0 - .7, y + .1, Z0 - 2.1], .46, .1]], pos, u, ROJA, smooth(0, .15, v));
      D.post.flash[3] = .5 * Math.exp(-v * 12);
      estilo.pon(D.post, { paleta: 1, dibujado: fig.caja(.35), caja: [[X0 - 2.2, Y0 + .25, Z0 - 3.4], [X0 + 1.6, y + 4, Z0 + 3]], centro: [.52, .74], giro: v * .35, lineas: .7 * golpe });
      D.di(u, T.posa + J1.posa.ficha, () => D.rot('ficha', 'MATI', 'sin avión y sin prisa')); D.di(u, T.sepia - .04, D.fuera);
    },
    // 3 · Vuelve a caer, sale el bicho… y la imagen se queda en papel viejo. No se sabe si se lo ha comido
    sepia(u, v) {
      const Q = J1.sepia, t = Math.min(v, Q.quieto), w = t - Q.bicho, y = ALTO - .2 - 2.2 * t * t, s = smooth(Q.quieto - .02, Q.quieto + .10, v), sale = smooth(0, .55, w); D.sinJug(); Fu.hueco(0); D.sombra(X0, 2, Z0, 9);
      const c = D.c_([X0 + 4.6, 1.5, Z0 + 6.6], [X0 - .5, lerp(4.2, 2.5, smooth(0, .7, t)), Z0 - .5], lerp(46, 42, clamp((v - Q.quieto) / 2))); D.cam = s > 0 ? c : K.tiembla(c, u, 1.5 * smooth(0, .15, w));
      fig.pose('caida', t * .8).pon({ pos: [X0 + 1.22, y + 1.12, Z0 + .80], yaw: .62, cab: -lerp(.2, 3.0, smooth(0, .6, t)), ala: .12 }).muleta([.8, .5, .1]).careta(true).fin(D.cam);
      K.ve(Ti, w > 0); Ti.root.matrix = coloca(m4(), [X0, Y0 - 6.0 + 4.3 * sale, Z0 - 1.3], .62, .30 * sale); Ti.set({ boca: .1 + .95 * smooth(.12, .5, w), giro: 0, onda: .03, brasa: .9 }); Pp.set(w, [X0, Y0, Z0], 1); K.ve(Pp, w > 0);
      D.post.flash[3] = v > Q.quieto ? .30 * Math.exp(-(v - Q.quieto) * 14) : 0;
      estilo.pon(D.post, { paleta: 1, dibujado: s > 0 ? undefined : fig.caja(.3), caja: [[X0 - 4, Y0 + .1, Z0 - 5], [X0 + 4, 9, Z0 + 4]], centro: [.52, .55], sepia: s, giro: .3, lineas: .8 * (1 - s) });
      D.di(u, T.sepia + Q.quieto + .15, () => D.rot('flecha', 'CONTINUARÁ')); D.di(u, T.sepia + 2.95, D.fuera);
    },

    // 4 · Clac… clac… Se corta la música. Entra Mati por la derecha y las letras caen de verdad y abollan el andamio
    para(u, v) {
      const Q = J2.para, SI = [[-2.9, 53.55, 1.15, .22], [-1.15, 53.75, .95, -.16], [.55, 53.65, 1.2, .10]], tr = Q.letra.reduce((a, m) => a + (v >= m ? Math.exp(-(v - m) * 7) : 0), 0); tiran(T.para + v); D.sombra(.8, DY + 1, 52.4, 6); Fu.hueco(0);
      D.cam = K.tiembla(D.toma(v / 3, { pos: [-.2, DY + 1.45, 58.4], target: [.75, DY + 1.15, 52], fov: 48 }, { pos: [.1, DY + 1.3, 57.6], target: [.85, DY + 1.2, 52], fov: 46 }), u, 1.3 * tr);
      const q = ((v - Q.muleta[0]) / .8 + 9) % 1, x = lerp(6.2, 2.75, smooth(0, 1, v / 2.3)), para = smooth(2.0, 2.35, v); fig.pose(para > .5 ? 'planta' : 'anda', v * 1.25).pon({ pos: [x, DY, 54.0], yaw: lerp(-DER, -.55, para) }); fig.muleta(para > .5 ? [.1, -1, .05] : [-(.32 - .64 * q), -1, .04]).careta(true).fin(D.cam);
      K.ve(Le, true); Le.vacia(); Q.letra.forEach((m, i) => { const w = v - m; if (w < -.45) return; const [a, z, h, g] = SI[i], alto = w < 0 ? 26 * -w + 30 * w * w : 0; Le.pon(i, coloca(m4(), [a, DY + h * .40 + alto + (w > 0 ? .05 * Math.exp(-w * 9) * Math.cos(w * 40) : 0), z], .12 - .1 * i, w < 0 ? .3 : -.10, g, [0, 0, 0], h), LILA, .9); }); Le.sube();
      const i = v < Q.letra[1] ? 0 : v < Q.letra[2] ? 1 : 2, w = v - Q.letra[i]; K.ve(As, w > 0); As.set(w); As.root.pos = [SI[i][0], DY, SI[i][1]]; As.root.dirty = true; Pp.set(w, [SI[i][0], DY - .1, SI[i][1]], .45); K.ve(Pp, w > 0);
      estilo.pon(D.post, { k: clamp((v - Q.letra[0]) / .4), paleta: 5, dibujado: fig.caja(.35), caja: [[-4.2, DY - .1, 53.05], [9, DY + 9, 54.8]], caras: caras(), centro: [.24, .30], lineas: .55 * tr });
      Q.muleta.forEach((m, j) => D.di(u, T.para + m, () => D.rot('clac c' + j, 'clac…'))); D.di(u, T.poses - .04, D.fuera);
    },
    // 5 · La pose, tres veces: tres viñetas a golpe de batería. Vuelve seco y con el bicho de mascota
    poses(u, v) {
      const G = J2.poses.golpe, n = v >= G[2] ? 2 : v >= G[1] ? 1 : 0; if (v < vAnt || !hechas.size) { hechas = new Set(); estilo.filtro.borra = [.03, .02, .05]; } vAnt = v;
      // si se entra a mitad, primero se pintan las viñetas que faltan: una por fotograma
      let i = n; for (let j = 0; j < n; j++) if (!hechas.has(j)) { i = j; break; } if (!hechas.has(i)) E.cut(); hechas.add(i); const w = i < n ? .8 : v - G[i], g = Math.exp(-w * 9), p = [0, DY + 30, 78];      // en el aire, lejos de todo: las viñetas no llevan fondo
      D.sinJug(); D.nadie(); Fu.hueco(0); D.sombra(p[0], p[1] + 1, p[2], 4);
      const V = [{ d: [-1.5, .35, 3.3], t: [.05, 1.18, 0], fov: 44, pal: 2, yaw: -.25, pose: 'heroe', roll: .10 }, { d: [.35, 1.35, 1.75], t: [.02, 1.66, 0], fov: 40, pal: 3, yaw: .15, pose: 'planta', roll: -.10 }, { d: [2.0, .30, 3.1], t: [0, 1.15, 0], fov: 45, pal: 4, yaw: .75, pose: 'absurda', roll: -.08 }][i];
      D.cam = { ...K.tiembla(D.c_(p.map((q, k) => q + V.d[k]), p.map((q, k) => q + V.t[k]), V.fov * (1 + .5 * g), { roll: V.roll }), u, .9 * g), shift: [-(i - 1) * .667, 0] };
      fig.pose(V.pose, 0).pon({ pos: p, yaw: V.yaw }).muleta(i === 0 ? [.35, 1, .12] : i === 1 ? [.05, -1, .05] : [.62, .8, -.1]).careta(true).fin(D.cam);
      const mas = i !== 1; K.ve(Ti, mas); if (mas) { Ti.root.matrix = coloca(m4(), [i ? .78 : -.72, p[1] + .06, p[2] + .35], i ? .5 : -.35, 0, 0, [0, 0, 0], .17); Ti.set({ boca: .35 + .3 * g, giro: 0, onda: .05, brasa: 1 }); }
      estilo.pon(D.post, { paleta: V.pal, dibujado: fig.caja(.3), caja: [[-4, p[1] - 3, p[2] - 3], [4, p[1] + 5, p[2] + 3]], centro: [.5 + (i - 1) / 3, .6], giro: .4 * w + i, lejos: 1, lineas: .5 * g, panel: [i ? i / 3 : -.2, i < 2 ? (i + 1) / 3 : 1.2, .07] });
      if (i === n) { D.post.flash[3] = .5 * g; } D.di(u, T.stand - .03, () => { hechas = new Set(); });
    },
    // 6 · Su Stand: detrás de la basílica se levanta un Mati de luz, con las torres por corona y una grúa por muleta
    stand(u, v) {
      const Q = J2.stand, s = 1 - Math.pow(1 - clamp(v / Q.arriba), 3), y = lerp(-215, 58, s), k = clamp((v - Q.arriba) / 3.1), tr = 1.5 * (1 - smooth(Q.arriba - .3, Q.arriba + .4, v)) + 1.2 * Math.exp(-Math.abs(v - Q.arriba) * 6) + 2.6 * (v > Q.arranca ? Math.exp(-(v - Q.arranca) * 3) : 0); D.sinJug(); D.nadie(); Fu.hueco(0); D.sombra(0, 80, 0, 140);
      D.cam = K.tiembla(D.c_([lerp(58, 44, k), lerp(50, 56, s), lerp(232, 218, k)], [lerp(24, 27, k), lerp(96, 146, s), 0], lerp(58, 55, k), { roll: lerp(-.05, .03, k) }), u, tr); if (v > Q.mano && v < Q.ficha - .05) { const z = smooth(Q.arranca, Q.ficha, v); D.cam = K.tiembla(D.c_([lerp(26, 20, z), lerp(150, 158, z), 190], [lerp(-6, -4, z), y + 1.80 * TAM, ZG + 10], v < Q.arranca ? 17 : lerp(20, 17, z), { roll: v < Q.arranca ? -.08 : .10 }), u, tr * .5); } const w = v - Q.arranca, poder = Math.exp(-Math.max(0, w) * 3) * (w > 0 ? 1 : 0), cs = gigante(y, .55 * smooth(0, .8, w), D.cam, smooth(Q.mano, Q.arranca - .12, v), w);
      St.poder(smooth(.05, .25, w)); K.ve(Pm, v > .05); Pm.set(v, [0, 4, -40], 1); D.post.flash[3] = .25 * Math.exp(-Math.abs(v - Q.arriba) * 12) + .75 * poder * Math.exp(-w * 6);
      estilo.pon(D.post, { paleta: 5, dibujado: [[-900, 34, ZG - 160], [900, 900, -47]], caras: cs, centro: [.40, .62], giro: v * .3, rayos: 16, lineas: Math.max(.8 * (1 - smooth(Q.arriba, Q.arriba + .5, v)), w > 0 ? Math.exp(-w * .9) : 0) });
      D.di(u, T.stand + Q.ficha, () => D.rot('poderes', '«MULETAZO»', ...[['Fuerza', 'A'], ['Velocidad', 'E'], ['Precisión', '2 dedos'], ['Alcance', 'Gràcia'], ['Permiso', 'no']].map(([a, b], i) => { const p = document.createElement('p'); p.style.animationDelay = (i + 1) * Q.linea + 's'; for (const x of [a, b]) { const c = document.createElement('span'); c.textContent = x; p.append(c); } return p; }))); D.di(u, T.zawarudo - .04, D.fuera);
    },
    // 7 · ¡ZA WARUDO!: la onda sale del gigante y cruza Barcelona. Palomas, sarrios y la multa del pavo se quedan donde estaban
    zawarudo(u, v) {
      const Q = J2.zawarudo; D.sinJug(); D.nadie(); Fu.hueco(0);
      if (v < Q.calle) {
        const a = v / Q.calle, r = 12 + 1500 * Math.pow(a, 2.3); D.sombra(0, 80, 0, 160); D.cam = K.tiembla(D.toma(a, { pos: [120, 205, 330], target: [0, 150, -40], fov: 58 }, { pos: [150, 235, 390], target: [0, 135, -40], fov: 62 }), u, 1.6 * Math.exp(-v * 3) + .3); const cs = gigante(58, smooth(0, .22, v), D.cam); St.poder(1); D.post.flash[3] = .6 * Math.exp(-v * 10);
        estilo.pon(D.post, { paleta: 5, dibujado: [[-900, 34, ZG - 160], [900, 900, -47]], caras: cs, centro: [.45, .6], giro: v * .3, rayos: 16, onda: [PECHO(58), r], frio: 1 });
      } else {
        const w = v - Q.calle, t = Math.min(v, Q.quieto), tt = t * .9; D.sombra(1.5, 1.5, 64.5, 6); D.cam = K.tiembla(D.toma(w / 1.2, { pos: [-1.9, 1.05, 70.6], target: [1.1, 2.5, 60], fov: 56 }, { pos: [-1.3, 1.15, 70.0], target: [1.1, 2.6, 60], fov: 54 }), u, 1.2 * Math.exp(-Math.abs(v - Q.quieto) * 6));
        D.pavo({ pos: [2.35, 0, 66.6], yaw: -.55, clip: 'multas', t: tt - .22 }); K.ve(Pa, true); Pa.set(t); K.ve(SR, true); SR.vacia(); const L = [[-.9, 1.15, 64.6, .9, -.42], [.9, 2.0, 62.6, 1.15, -.1], [3.6, 1.5, 61.6, 1.0, .35], [-3.2, 1.9, 60.6, .8, -.2], [5.6, 2.3, 59.6, 1.2, .1], [1.4, .5, 58.8, .7, -.35]]; for (let i = 0; i < Math.min(NS, L.length); i++) { const [x, y, z, yaw, c] = L[i], d = (t - Q.quieto) * 6; SR.pon(i, { pos: [x, y, z], matrix: coloca(m4(), [x + Math.sin(yaw) * d, y + d * .12, z + Math.cos(yaw) * d], yaw, -c), clip: 'galopa', t: (t + i * .17) % SR.dur.galopa, data: [az(i, 1) * 2 - 1, az(i, 2) * .7, az(i, 3), 0] }); }
        const c0 = [0, 40, -78], dist = Math.hypot(...sub([1, 2, 64], c0)); estilo.pon(D.post, { paleta: 5, caja: [[-5, .15, 57], [8, 7, 68]], centro: [.5, .55], giro: .4, onda: [c0, dist + 90 * (v - Q.quieto + .04)], frio: 1 });
      }
      D.di(u, T.zawarudo + .02, () => D.rot('grito abajo warudo', '¡ZA WARUDO!')); D.di(u, T.zawarudo + Q.calle + .05, D.fuera);
    },
    // 8 · ¡MATI MATI MATI!: mil puños contra la fachada. Frenan todos a un milímetro. Silencio, y lo saca con dos dedos
    punos(u, v) {
      const Q = J2.punos, a = v < Q.frenan, q = v - Q.plop; tiran(T.para + 3); D.sombra(1.2, DY + 1, 52, 6); Fu.hueco(q > 0 ? 1 : 0);
      if (a) D.cam = K.tiembla(D.toma(v / 1.9, { pos: [-4.9, DY + 1.75, 55.6], target: [1.6, DY + 1.75, 52.0], fov: 58 }, { pos: [-4.0, DY + 1.55, 55.2], target: [1.6, DY + 1.6, 52.0], fov: 54 }), u, 1.3 + .5 * Math.sin(v * 40)); else D.cam = D.toma((v - Q.frenan) / 2.4, { pos: [1.55, DY + 1.55, 53.3], target: [.05, DY + 1.42, 50.6], fov: 48 }, { pos: [1.25, DY + 1.6, 52.9], target: [.08, DY + 1.42, 50.6], fov: 44 });
      K.ve(Pu, true); Pu.set(v, Q.frenan, 99); mano(v - Q.frenan - .45, q, D.cam);
      if (a) { const l = .6 + .4 * Math.sin(v * 70); D.L.push({ pos: [3, DY + 4, 55], color: [60 * l, 38 * l, 9 * l], radius: 16 }); D.post.flash[3] = .10 * l; } else D.post.flash[3] = .55 * Math.exp(-(v - Q.frenan) * 10);
      estilo.pon(D.post, { paleta: 6, dibujado: fig.caja(.22), caja: [[-10, DY - 4, 50.7], [12, DY + 14, 66]], caras: caras(), centro: a ? [.42, .5] : [.4, .55], giro: a ? v * 3 : .3, lineas: a ? .9 : 0, frio: a ? 0 : .0 + .85 * smooth(Q.frenan, Q.frenan + .12, v), lejos: 60 });
      D.di(u, T.punos + .05, () => D.rot('grito rojo muda seco', '¡MATI MATI MATI!', '¡MATI MATI!')); D.di(u, T.punos + Q.frenan - .02, D.fuera); D.di(u, T.punos + Q.plop + .02, () => D.rot('bocata plop', 'plop')); D.di(u, T.punos + Q.plop + .9, D.fuera);
    },
    // 9 · Se gira, dice «Listo» y llegan los mil golpes a la vez
    listo(u, v) {
      const Q = J2.listo, w = v - Q.llegan; Fu.hueco(1); Fu.crac(0); K.ve(Pu, w < .5); Pu.set(9 + v, 1.9, 9 + Q.llegan);
      if (w < 0) { tiran(T.para + 3); D.cam = D.toma(v / 1.1, { pos: [.95, DY + 1.55, 53.9], target: [.35, DY + 1.45, 51], fov: 44 }, { pos: [.85, DY + 1.6, 53.5], target: [.35, DY + 1.5, 51], fov: 42 }); D.sombra(.5, DY + 1, 51.6, 4); }
      else {
        vuelan(w); D.sombra(.5, DY + 1.5, 52, 9); const k = smooth(0, 2.6, w); D.cam = K.tiembla(D.c_([lerp(-4.6, -3.4, k), DY + lerp(2.2, 1.9, k), lerp(63.5, 60.5, k)], [lerp(1.6, .7, k), DY + lerp(2.6, 1.5, k), 51.5], lerp(56, 46, k)), u, 3.2 * Math.exp(-w * 2.6)); Pp.set(w, [2.5, DY + .6, 51.6], 1.6); K.ve(Pp, true); Pm.set(w, [1, DY - 2, 51.5], .22); K.ve(Pm, true); D.L.push({ pos: [1, DY + 3, 54], color: [900, 620, 200].map((c) => c * Math.exp(-w * 7)), radius: 30 }); D.post.flash[3] = .95 * Math.exp(-w * 9);
      }
      const g = smooth(0, .45, v); listoMati(u, g, D.cam);
      const fin = smooth(Q.vuelve, Q.vuelve + .45, v), k = 1 - fin; estilo.pon(D.post, { k, paleta: 6, dibujado: fig.caja(.35), caja: w < 0 ? [[-10, DY - 4, 50.7], [12, DY + 14, 66]] : [[-30, DY - .05, 50.9], [30, DY + 40, 75]], caras: w < 2.4 ? caras() : [], centro: w < 0 ? [.5, .55] : [.47, .42], giro: w < 0 ? .3 : .3 + 2 * w * Math.exp(-w), frio: w < 0 ? .85 : 0, lineas: w > 0 ? Math.exp(-w * 1.6) : 0, lejos: w < 0 ? 60 : 1e9 });
      D.di(u, T.listo + Q.dice, () => D.rot('bocata seco', 'Listo', 'Mati')); D.di(u, T.listo + Q.llegan - .02, D.fuera); D.di(u, T.listo + Q.llegan + .02, () => D.rot('grito rojo tiembla', '¡¡PAM!!')); D.di(u, T.listo + Q.silencio - .25, D.fuera);
    },
  };

  // Mati ante el hueco: g, segundos desde que estira el brazo; q, desde el plop
  const yema = () => { const a = fig.hueso('R Finger21'), b = fig.hueso('R Finger01'); return [0, 1, 2].map((i) => (a[i] + b[i]) / 2 + (i === 1 ? .15 : 0)); };
  function mano(g, q, cam) {
    const k = smooth(0, .7, g), s = smooth(0, .5, q), en = [H[0], H[1], H[2] + .10], b = lerp3(en, [-.42, DY + 1.62, 51.35], s); fig.pose('frente', 0).pon({ pos: [.42, DY, 51.12], yaw: PI * .97 - .75 * s });
    fig.toca('R', q > 0 ? [b[0] + .03, b[1] - .16 * s, b[2] + lerp(.20, 0, s)] : [b[0] + .05, b[1] + .02, b[2] + lerp(.45, .20, smooth(.3, .7, g))], k); dosDedos(); fig.muleta([.06, -1, .05]).fin(cam); if (q > 0) D.bola(lerp3(en, yema(), s), .4 + 2 * s, [0, 1, .2]);
  }
  const dosDedos = () => { const { P } = fig; P.puño('R', 1, [0, .05, 1, 1], .3); };
  function listoMati(u, g, cam) {
    const yaw = lerp(PI * .97 - .75, .12, g); fig.pose('frente', u).pon({ pos: [.42, DY, lerp(51.12, 51.35, g)], yaw }); const f = [Math.sin(yaw), 0, Math.cos(yaw)], l = [Math.cos(yaw), 0, -Math.sin(yaw)], b = [0, 1, 2].map((i) => [.42, DY + 1.68, lerp(51.12, 51.35, g)][i] + f[i] * .42 - l[i] * .42); fig.toca('R', [b[0] - f[0] * .06, b[1] - .20, b[2] - f[2] * .06], 1); dosDedos(); fig.muleta([.10, -1, .06]).fin(cam); D.bola(yema(), u * 7, [0, 1, 0]);
  }
  // aspas con los brazos y pataleo
  const vuela = (w, i) => (B) => { for (const [S, s] of [['L', 1], ['R', -1]]) { B.alcanza(S + ' Hand', [s * .55, 1.75 + .25 * Math.sin(w * 17 + i + s), .2 * Math.cos(w * 17 + i + s)], [s, 0, -1]); B.alcanza(S + ' Foot', [s * .32, .28 + .12 * Math.sin(w * 13 + i * 2 + s * 1.5), .35 * Math.sin(w * 13 + i + s * 1.5)], [0, 0, 1]); } };
  // el equipo entero sale por los aires
  function vuelan(w) {
    const m = (i, x, z = 51.75) => { const a = az(i, 21), b = az(i, 22), c = az(i, 23); return coloca(m4(), [x + (a * 9 - 2.5) * w, DY + .1 + (7 + 5 * b) * w - 4.9 * w * w, z + (6 + 8 * c) * w], -DER + (a - .5) * 4 * w, (3 + 5 * b) * w * (c > .5 ? 1 : -1), (a - .5) * 6 * w, [0, .95, 0]); }, si = w < 2.6, x = (i) => 1.5 + i * .74;
    A.P[AA].clip('jump', .4); A.set(AA, { matrix: m(0, x(0)), visible: si }); A.set(D.MM, { visible: false }); K.ve(A, si); A.flush(); K.ve(Lu, si); Lu.set({ matrix: m(1, x(1)), clip: 'idle', t: 0, posa: vuela(w, 1) }); K.ve(An, si); An.set({ matrix: m(2, x(2)), clip: 'idle', t: 0, posa: vuela(w, 2) }); D.jugadores((i) => ({ matrix: m(3 + i, x(3 + i)), clip: 'jump', t: .3 + .1 * (i % 3) }), si ? Math.min(KN, 5) : 0);
    if (si) { D.gaudi({ matrix: m(11, -1.25), clip: 'salta', t: w }); D.pavo({ matrix: m(12, -3.6), clip: 'mira', t: w }); K.ve(Al, true); Al.set(m(13, -6.4, 52.4), { clip: 'grita2', t: w, agita: .3, yaw: .4 }); }
  }
  return { planos, en: {}, relleno: { mati: .9, posa: 1.1, sepia: 1.1, para: .6, poses: .6, zawarudo: 0, punos: .5, listo: .5 }, piezas: [Le, Mt, Ma, Mg, Ti, St, As, Pu, Pa], fig, estilo,
    // viste(u, k, paleta, opciones): pone el estilo JoJo encima del plano que sea. k 0…1 lo hace entrar; opciones, las de estilo-jojo.js
    viste(u, k = 1, paleta = 0, x = {}) { estilo.pon(D.post, { k, paleta, giro: u * .6, ...x }); },
    entra() { hechas = new Set(); vAnt = -1; }, antes() { E.cam.shift = null; }, sal() { E.cam.shift = null; },
  };
}
