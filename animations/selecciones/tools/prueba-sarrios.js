// Pruebas de los sarrios con shot.mjs. Uno suelto: --mod tools/prueba-sarrios.js --fn suelto --opts '{"clip":"bota","n":6}'; con el estadio: --film y --js, o app.mjs --keys sarrio --tras 2,5
import { buildSarrios } from '../sarrios/sarrio.js';
import { plane } from '../engine/shapes.js';
export async function suelto(E, { clip = 'mira', n = 1, ts = null, yaw = 1.3, dx = 1.1, radio = 99 }) {
  const T = await buildSarrios(E, { cerca: 12, total: 24 }); T.root.add(E.obj({ geo: E.geo(plane(60, 60)), mat: E.mat({ name: 'suelo', color: [.05, .12, .03], roughness: .9 }) }));
  return { root: T.root, update(t) { T.vacia(); const cs = clip.split(','); for (let i = 0; i < n; i++) { const c = cs[i % cs.length], d = T.dur[c]; T.pon(i, { pos: [(i - (n - 1) / 2) * dx, 0, 0], yaw, clip: c, t: ts ? ts[i] : cs.length > 1 ? .5 : i / n * d, data: [((i * .37) % 1) * 2 - 1, .3, 0, 0] }); } T.manda(E.cam, radio); } };
}
