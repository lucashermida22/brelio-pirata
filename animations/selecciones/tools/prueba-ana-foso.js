// El principio y el final de Ana en el foso de Jaca (ana/camaras.js), sin el resto del especial. --t es el segundo del reloj; valen de 0 a 14,1 y de 90,2 a 95
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-ana-foso.js --fn foso --t 3.9 --size 960x540 --n 4 --out /tmp/f.jpg
// Ana, y el ciervo mientras jaca.js no traiga el suyo, son siluetas: sirven para encuadrar, no para enseñar
import { m4, trs, mulM, smooth } from '../engine/math.js';
import { box } from '../engine/shapes.js';
import { buildJaca } from '../ana/jaca.js';
import { buildJinete } from '../ana/jinete.js';
import { buildCaballo } from '../ana/caballo.js';
import { T, CIERVO, alza, ciervo, jaca, foco, salto, reyFoso, foso as vuelta } from '../ana/camaras.js';

const SITIO = { pos: [-147, -2.3, -203.2], yaw: -1.767 };
export async function foso(E) {
  const [M, J, C] = await Promise.all([buildJaca(E, { q: 1 }), buildJinete(E), buildCaballo(E)]), root = E.group(), rey = E.group(), sitio = M.sitio || SITIO, L = M.look; rey.add(C.root, J.root); root.add(M.root, rey); E.scene.add(root);
  for (const k of ['lights', 'points', 'halos', 'ambient', 'envSpec', 'envDiff', 'clear', 'shadowFocus']) E[k] = L[k]; Object.assign(E.fog, L.fog); Object.assign(E.post, L.post); const sombra = [...E.ambient], relleno = [...sombra];
  const local = E.group({ pos: sitio.pos, rot: [0, sitio.yaw, 0] }), pieza = (w, h, d, x, y, z, color) => { const o = E.obj({ geo: E.geo(box(w, h, d)), mat: E.mat({ color, roughness: .8 }), pos: [x, y, z] }); local.add(o); return o; }; root.add(local);
  pieza(.42, 1.35, .24, 0, .68, 0, [.5, .06, .08]); pieza(.2, .27, .2, 0, 1.52, 0, [.6, .4, .3]);
  const cuerpo = M.ciervo ? null : [pieza(1.1, .5, .35, CIERVO[0] - .6, .95, CIERVO[2], [.35, .2, .1]), pieza(.3, .2, .2, 0, 0, 0, [.38, .22, .11])];
  const mR = m4(), mP = m4(), CERO = [0, 0, 0], o = { pos: [0, 0, 0], yaw: 0, pitch: 0, t: 0 };
  const pon = (u) => {
    const arriba = u > 90 ? .3 * smooth(92, 92.4, u) * (1 - smooth(93.4, 94, u)) : alza(u); if (cuerpo) { cuerpo[1].pos[0] = CIERVO[0] + .05; cuerpo[1].pos[1] = .35 + .95 * arriba; cuerpo[1].pos[2] = CIERVO[2] + .1; cuerpo[1].dirty = true; } else M.ciervo.set({ cabeza: arriba, t: u });
    if (u > T.foco && u < 90) M.ciervos?.huye?.(Math.max(0, u - T.foco - .1)); reyFoso(u, o, sitio); rey.visible = o.ve && u < 90; trs(mR, o.pos, [0, o.yaw, 0], .94); mulM(C.root.matrix, mR, trs(mP, CERO, [-o.pitch, 0, 0], 1)); C.set({ clip: 'galope', t: o.t }); J.set({ clip: 'galope', t: o.t + C.fase * .5 }); C.monta(J, 1); C.root.dirty = J.root.dirty = true;
    M.update(u); const c = u < T.jaca ? ciervo(u, sitio) : u < T.foco ? jaca(u, sitio) : u < T.salto ? foco(u, sitio, { rey: o }) : u < 90 ? salto(u, sitio, { rey: o }) : vuelta(u, sitio); Object.assign(E.cam, c); const k = E.cam.pos[1] < 3 ? 3 : 1; E.ambient = relleno.map((_, i) => sombra[i] * k);
  };
  const still = E.still, frame = E.frame; E.still = (t, n) => { pon(t); still(t, n); }; E.frame = (t) => { pon(t); frame(t); }; return { root, T };
}
