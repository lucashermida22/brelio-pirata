// Furgones de policía con sirenas y taxis en la parada
import { Malla, Copias, azar } from './malla.js';
import { coche } from './coches.js';
import { polar } from './feria.js';

const VAN = [[268, 78, .4], [266, 104, -.5], [150, 72, 1.9], [214, 121, .2]], TAXI = [[272, 82.5], [272, 84.2], [272, 85.9], [272, 95.5], [272, 97.2], [272, 98.9], [272, 100.6]];
// los taxis se suman a las cajas del tráfico; los furgones llevan carrocería propia porque salen en el plano de calle
export function taxis(C) { const R = azar(9); for (const [r, a] of TAXI) { const [x, z] = polar(r, a); C.add(x, 0, z, a / 57.2958 > 1.6 ? -a / 57.2958 : -a / 57.2958 + Math.PI, 1, R(), 0, 0, 2); } }
export function patrulla(E, mCoche, mLuces) {
  const g = E.group(), R = azar(8), A = new Copias(), sirenas = [];
  for (const [r, a, y] of VAN) { const [x, z] = polar(r, a); A.add(x, 0, z, Math.atan2(-x, -z) + y, 1, R(), 0, 0, 1); sirenas.push([x, 2.7, z]); }
  // puentes de luces azules y resplandor alrededor (tipos 20-23 del material de luces)
  const m = new Malla(), z = k => { m.col = [20 + k, 0, 0, 255]; };
  for (const s of [-1, 1]) { z(s < 0 ? 0 : 1); m.caja(s * .42, 2.4, .9, .62, .17, .28); } z(2); m.cartel(0, 2.5, .9); z(3); m.quad([-9, .06, 9], [9, .06, 9], [9, .06, -9], [-9, .06, -9], [-1, -1, 1, 1]);
  const K = { instances: A.inst, inst: A.data, count: A.n, static: true, bounds: A.esfera(12) };
  g.add(E.obj({ geo: E.geo(coche('furgon', 0)), mat: mCoche, ...K }), E.obj({ geo: E.geo(m.datos()), mat: mLuces, ...K, order: 6 }));
  return { g, sirenas };
}
