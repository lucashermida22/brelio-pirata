// La apertura de Ana con sus cámaras de verdad (ana/camaras.js), sin el partido ni el resto del especial: foso de Jaca (0 a 14,1), PAM y Pirineo (14,1 a 24,3) y la historia en el monte (Loarre, la cresta, el niño, la flecha y el galope) y la vuelta al foso (90,2 a 95). Los tiempos son los del reloj único, ana/tiempos.json
// en tiempo real: npm run dev y abrir /animations/selecciones/tools/ver-ana.html
// una foto: node animations/selecciones/tools/shot.mjs --mod tools/prueba-ana-apertura.js --fn apertura --t 3.1 --size 960x540 --n 4 --out /tmp/r.jpg   (--opts '{"solo":"monte"}' carga solo un mundo: monte, foso o pilar)
// en vídeo: node animations/selecciones/tools/rodar.mjs --mod tools/prueba-ana-apertura.js --fn apertura --de 0 --a 24.3 --out /tmp/r
// Ana es un maniquí: su figura y su foto las pone ana.js
import { m4, trs, mulM, clamp, smooth } from '../engine/math.js';
import { cylinder, sphere } from '../engine/shapes.js';
import { buildPaisaje } from '../ana/paisaje.js';
import { buildJaca } from '../ana/jaca.js';
import { buildPilar } from '../ana/pilar.js';
import { buildOro } from '../ana/oro.js';
import { buildJinete } from '../ana/jinete.js';
import { buildCaballo } from '../ana/caballo.js';
import { T, DE, alza, ciervo, jaca, foco, salto, reyFoso, foso, entrada, reyHierba, castillo, cresta, reyCresta, nino, flecha, letras, corona, final, enSitio } from '../ana/camaras.js';

export const ESCENAS = [['La apertura entera', 0, T.castillo], ['El ciervo, Ana y Jaca', 0, T.foco], ['El rey salta por encima de Ana', T.foco, T.hierba], ['¡PAM! La hierba y el Pirineo', T.hierba, T.castillo], ['Loarre', T.castillo, T.nobles], ['«Y entonces llega él»', T.cresta, T.mapa], ['La flecha', T.flecha, T.imperio], ['El último galope', T.galope, T.pilar], ['El Pilar y ANA en oro', T.pilar, T.foso], ['El final: vuelta al foso', T.foso, 95]];
export async function apertura(E, { solo } = {}) {
  const si = (n) => !solo || solo === n, [P, M, Pi, O, J, C] = await Promise.all([si('monte') && buildPaisaje(E, { q: 1 }), si('foso') && buildJaca(E, { q: 1 }), si('pilar') && buildPilar(E), si('pilar') && buildOro(E, { q: 1 }), buildJinete(E), buildCaballo(E)]), root = E.group(), rey = E.group(); rey.add(C.root, J.root); root.add(rey); E.scene.add(root);
  const mR = m4(), mP = m4(), CERO = [0, 0, 0], o = { pos: [0, 0, 0], yaw: 0, pitch: 0, t: 0 }, post = { ...E.post }, fog = { ...E.fog }; let mundo = '', previo = 0;
  if (P) root.add(P.root);
  const gO = E.group(), sO = Pi && Pi.spots.oro; if (Pi) { gO.pos = sO.pos; gO.rot = [0, sO.yaw, 0]; gO.add(O.root); root.add(Pi.root, gO); O.relleno([.62, .50, .36], sO.yaw); O.contraluz(Pi.look.lights[0].pos.map((v, i) => v - sO.pos[i]), [1.5, 1.0, .56]); }
  if (M) { const ana = E.group({ pos: M.sitio.pos, rot: [0, M.sitio.yaw, 0] }), mat = E.mat({ name: 'maniqui', color: [.42, .05, .08], roughness: .7 }); ana.add(E.obj({ geo: E.geo(cylinder(.12, .24, 1.36, 24)), mat, pos: [0, .68, 0] }), E.obj({ geo: E.geo(sphere(.13, 24, 16)), mat, pos: [0, 1.55, 0] })); root.add(M.root, ana); M.ana = ana; }
  const luces = (L) => { for (const k of ['lights', 'points', 'halos', 'ambient', 'envSpec', 'envDiff', 'clear', 'shadowFocus']) E[k] = L[k]; Object.assign(E.fog, fog, L.fog); Object.assign(E.post, post, L.post); };
  const entra = (n) => {
    if (mundo === n) return; mundo = n; const W = { monte: P, foso: M, pilar: Pi }; for (const k in W) if (W[k]) W[k].root.visible = k === n; if (M) M.ana.visible = n === 'foso'; gO.visible = false; luces(W[n].look);
    // el entorno se captura en el sitio donde está el rey: sin eso, a contraluz queda en silueta
    const k = 'ana-' + n; if (!E.envs.has(k)) { rey.visible = false; E.setEnv('studio'); let q = [0, 0, 0]; if (n === 'monte') { P.cams.cresta(0, 0); q = P.look.capture; } else if (n === 'foso') { M.update(0); q = [M.sitio.pos[0], M.sitio.pos[1] + 2, M.sitio.pos[2]]; } else { Pi.apunta(...sO.pos, 17); sO.mundo([0, 2.2, 5.5], q); } E.captureEnv(q, k); } E.setEnv(k);
  };
  // o: dónde va el caballo. Con o.encabrita (segundo en que empieza) se levanta de manos, como en ana.js
  const pose = {}, cabalga = (u, esc = 1, jinete, quieto = 0) => {
    trs(mR, o.pos, [0, o.yaw, 0], .94); mulM(C.root.matrix, mR, trs(mP, CERO, [-o.pitch, 0, 0], 1)); pose.clip = o.clip || 'galope'; pose.t = o.t; pose.clip2 = quieto ? 'quieto' : null; pose.t2 = u; pose.blend = quieto;
    const w = u - o.encabrita; if (o.encabrita && w > 0 && w < 3.2) { pose.clip = 'encabritado'; pose.t = w; pose.clip2 = 'quieto'; pose.t2 = u; pose.blend = Math.max(1 - smooth(0, .18, w), smooth(2.85, 3.2, w)); }
    C.set(pose); J.set(jinete || { ...pose, t: pose.clip === 'galope' ? pose.t + C.fase * .5 : pose.t }); C.monta(J, esc); C.root.dirty = J.root.dirty = true;
  };
  const H = new Float32Array(16), cabeza = () => { J.jointW('Head', H); return [H[12], H[13], H[14]]; }, pri = P ? [...P.spots.primer.pos] : null;
  const suelta = () => { o.clip = 'galope'; o.encabrita = 0; o.pitch = 0; if (P) for (let i = 0; i < 3; i++) P.spots.primer.pos[i] = pri[i]; };
  const historia = (u) => {      // los planos del monte después de la entrada
    const p = P.spots.primer; J.nino(u >= T.nino && u < T.mapa); rey.visible = u >= T.nobles;
    if (u < T.nobles) return castillo(u, P);
    if (u < T.nino) { reyCresta(u, P, o); cabalga(u); const c = cabeza(); return cresta(u, P, { rey: o.pos, cabeza: c, ojos: [c[0], c[1] + .1, c[2]] }); }
    if (u < T.mapa) { for (let i = 0; i < 3; i++) o.pos[i] = p.pos[i]; o.yaw = p.yaw; o.clip = 'quieto'; o.t = u; cabalga(u, .46); return nino(u, P, { cabeza: cabeza() }); }
    if (u < T.imperio) { const s = (u - 61.45) * 6.5, y = p.yaw; rey.visible = u >= 61.45; p.pos[0] -= Math.sin(y) * (20 - s); p.pos[2] -= Math.cos(y) * (20 - s); p.pos[1] = P.height(p.pos[0], p.pos[2]); o.pos[0] = p.pos[0]; o.pos[1] = p.pos[1] - .12; o.pos[2] = p.pos[2]; o.yaw = y; o.t = u; cabalga(u, 1, { clip: 'flecha', t: u - 60.3 }); return flecha(u, P, { rey: o.pos, cabeza: cabeza(), yaw: y }); }
    const v = clamp(u - T.galope, 0, 4), g = P.spots.galope(v, { pos: [0, 0, 0], yaw: 0, pitch: 0 }); for (let i = 0; i < 3; i++) o.pos[i] = g.pos[i]; o.yaw = g.yaw; o.pitch = g.pitch; o.t = u; cabalga(u); return P.cams.galope(v, v / 7);
  };
  const g = { pos: [0, 0, 0] }, medio = [0, 0, 0];
  const climax = (u) => {      // El Pilar: el rey llega y se para; letras, corona y final van en metros del oro
    const v = u - T.pilar; Pi.spots.galope(v, g); for (let i = 0; i < 3; i++) o.pos[i] = g.pos[i]; o.yaw = g.yaw; o.t = g.s / 12; o.encabrita = u > T.corona ? DE.final.fuerte - 1.06 : 0; rey.visible = true; cabalga(u, 1, null, g.frena); gO.visible = u >= T.ana; if (u < T.ana) return Pi.cams.llegada(u, v / (T.ana - T.pilar));
    O.update(u); O.letras((u - T.ana - .8) / .9); O.corona((u - T.corona) / (DE.corona.fuerte - T.corona)); O.banderas((u - T.final) / 1.2); O.confeti(u - T.final, u > T.final ? 1 : 0); Pi.apunta(sO.pos[0], sO.pos[1] + 3, sO.pos[2], 17);
    const c = u < T.corona ? letras(u) : u < T.final ? corona(u) : final(u), l = u < T.final ? 22 : 45; sO.mundo([0, 0, u < T.final ? 7.5 : 11], medio); Pi.siembra(medio[0], medio[2], l, l); return enSitio(c, { pos: [sO.pos[0], sO.pos[1] + .12, sO.pos[2]], yaw: sO.yaw });
  };
  const pon = (u) => {
    const m = u >= T.hierba && u < T.foso, dt = Math.min(.1, Math.max(0, u - previo)); previo = u; const z = u >= T.pilar && u < T.foso; entra(z ? 'pilar' : m ? 'monte' : 'foso'); suelta();
    if (z) { J.nino(false); Object.assign(E.cam, climax(u)); Pi.update(u); return; }
    if (m && u >= T.castillo) { Object.assign(E.cam, historia(u)); P.update(u, dt); return; }
    if (m) { J.nino(false); reyHierba(u, P, o); rey.visible = true; cabalga(u); P.cams.aerea(0, 0); Object.assign(E.cam, entrada(u, P)); if (u < T.hierba + 3) P.apunta(o.pos[0], o.pos[1] + 1, o.pos[2], 9); P.update(u, dt); return; }
    const fin = u >= T.foso, s = M.sitio; M.ciervo.set({ cabeza: fin ? .3 * smooth(92, 92.4, u) * (1 - smooth(93.4, 94, u)) : alza(u), t: u }); M.ciervos.huye(fin ? 0 : Math.max(0, u - T.foco - .1)); reyFoso(u, o, s); rey.visible = o.ve && !fin; cabalga(u); M.update(u);
    Object.assign(E.cam, fin ? foso(u, s) : u < T.jaca ? ciervo(u, s) : u < T.foco ? jaca(u, s) : u < T.salto ? foco(u, s, { rey: o }) : salto(u, s, { rey: o })); M.revela(E.cam);
  };
  const still = E.still, frame = E.frame; E.still = (t, n) => { pon(t); still(t, n); }; E.frame = (t) => { pon(t); frame(t); }; return { root };
}
