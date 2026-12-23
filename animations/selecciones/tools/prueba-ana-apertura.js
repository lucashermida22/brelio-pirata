// La apertura de Ana con sus cámaras de verdad (ana/camaras.js), sin el partido ni el resto del especial: foso de Jaca (0 a 14,1), PAM y Pirineo (14,1 a 24,3) y la vuelta al foso (90,2 a 95). Los tiempos son los del reloj único, ana/tiempos.json
// en tiempo real: npm run dev y abrir /animations/selecciones/tools/ver-ana.html
// una foto: node animations/selecciones/tools/shot.mjs --mod tools/prueba-ana-apertura.js --fn apertura --t 3.1 --size 960x540 --n 4 --out /tmp/r.jpg   (--opts '{"solo":"monte"}' carga solo un mundo: monte o foso)
// en vídeo: node animations/selecciones/tools/rodar.mjs --mod tools/prueba-ana-apertura.js --fn apertura --de 0 --a 24.3 --out /tmp/r
// Ana es un maniquí: su figura y su foto las pone ana.js
import { m4, trs, mulM, smooth } from '../engine/math.js';
import { cylinder, sphere } from '../engine/shapes.js';
import { buildPaisaje } from '../ana/paisaje.js';
import { buildJaca } from '../ana/jaca.js';
import { buildJinete } from '../ana/jinete.js';
import { buildCaballo } from '../ana/caballo.js';
import { T, alza, ciervo, jaca, foco, salto, reyFoso, foso, entrada, reyHierba } from '../ana/camaras.js';

export const ESCENAS = [['Todo seguido', 0, T.castillo], ['El ciervo, Ana y Jaca', 0, T.foco], ['El rey salta por encima de Ana', T.foco, T.hierba], ['¡PAM! La hierba y el Pirineo', T.hierba, T.castillo], ['El final: vuelta al foso', T.foso, 95]];
export async function apertura(E, { solo } = {}) {
  const [P, M, J, C] = await Promise.all([solo === 'foso' ? null : buildPaisaje(E, { q: 1 }), solo === 'monte' ? null : buildJaca(E, { q: 1 }), buildJinete(E), buildCaballo(E)]), root = E.group(), rey = E.group(); rey.add(C.root, J.root); root.add(rey); E.scene.add(root);
  const mR = m4(), mP = m4(), CERO = [0, 0, 0], o = { pos: [0, 0, 0], yaw: 0, pitch: 0, t: 0 }, post = { ...E.post }, fog = { ...E.fog }; let mundo = '', previo = 0;
  if (P) root.add(P.root);
  if (M) { const ana = E.group({ pos: M.sitio.pos, rot: [0, M.sitio.yaw, 0] }), mat = E.mat({ name: 'maniqui', color: [.42, .05, .08], roughness: .7 }); ana.add(E.obj({ geo: E.geo(cylinder(.12, .24, 1.36, 24)), mat, pos: [0, .68, 0] }), E.obj({ geo: E.geo(sphere(.13, 24, 16)), mat, pos: [0, 1.55, 0] })); root.add(M.root, ana); M.ana = ana; }
  const luces = (L) => { for (const k of ['lights', 'points', 'halos', 'ambient', 'envSpec', 'envDiff', 'clear', 'shadowFocus']) E[k] = L[k]; Object.assign(E.fog, fog, L.fog); Object.assign(E.post, post, L.post); };
  const entra = (n) => {
    if (mundo === n) return; mundo = n; const m = n === 'monte'; if (P) P.root.visible = m; if (M) M.root.visible = M.ana.visible = !m; luces((m ? P : M).look);
    const k = 'ana-' + n; if (!E.envs.has(k)) { rey.visible = false; E.setEnv('studio'); if (m) { P.cams.cresta(0, 0); E.captureEnv(P.look.capture, k); } else { M.update(0); E.captureEnv([M.sitio.pos[0], M.sitio.pos[1] + 2, M.sitio.pos[2]], k); } } E.setEnv(k);
  };
  const cabalga = () => { trs(mR, o.pos, [0, o.yaw, 0], .94); mulM(C.root.matrix, mR, trs(mP, CERO, [-o.pitch, 0, 0], 1)); C.set({ clip: 'galope', t: o.t }); J.set({ clip: 'galope', t: o.t + C.fase * .5 }); C.monta(J, 1); C.root.dirty = J.root.dirty = true; };
  const pon = (u) => {
    const m = u >= T.hierba && u < T.foso, dt = Math.min(.1, Math.max(0, u - previo)); previo = u; entra(m ? 'monte' : 'foso');
    if (m) { reyHierba(u, P, o); rey.visible = true; cabalga(); P.cams.aerea(0, 0); Object.assign(E.cam, entrada(u, P)); if (u < T.hierba + 3) P.apunta(o.pos[0], o.pos[1] + 1, o.pos[2], 9); P.update(u, dt); return; }
    const fin = u >= T.foso, s = M.sitio; M.ciervo.set({ cabeza: fin ? .3 * smooth(92, 92.4, u) * (1 - smooth(93.4, 94, u)) : alza(u), t: u }); M.ciervos.huye(fin ? 0 : Math.max(0, u - T.foco - .1)); reyFoso(u, o, s); rey.visible = o.ve && !fin; cabalga(); M.update(u);
    Object.assign(E.cam, fin ? foso(u, s) : u < T.jaca ? ciervo(u, s) : u < T.foco ? jaca(u, s) : u < T.salto ? foco(u, s, { rey: o }) : salto(u, s, { rey: o }));
  };
  const still = E.still, frame = E.frame; E.still = (t, n) => { pon(t); still(t, n); }; E.frame = (t) => { pon(t); frame(t); }; return { root };
}
