// Banco de la partida dibujada: --fn mesa --t 0 (vista de partida), 1 (cerca)
import { cargaLaminas, casilla, CENTRO } from '../galletas/partida-laminas.js';
export async function mesa(E) {
  const K = await cargaLaminas(E, ['castillo', 'galleta']), root = E.group(); root.add(K.arena, K.corros.o, K.barras.o);
  const L = [['castillo', 3.7, 3, 2, 3, -1, .9, 1], ['castillo', 3.5, 1, 4, 1, 1, .7, .6], ['castillo', 3.5, 0, 1, 0, 1, 1, .3], ['castillo', 3.4, 2, 5, 2, -1, .5, .8], ['galleta', 2.3, 4, 1, 3, -1, .3, .2], ['galleta', 2.3, 5, 2, 0, 1, .8, .4], ['galleta', 2.3, 4, 3, 2, 1, .6, .1], ['galleta', 2.3, 5, 5, 2, 1, .9, .7], ['galleta', 2.3, 6, 1, 1, 1, 1, .3], ['galleta', 2.3, 6, 4, 1, -1, 1, .5], ['galleta', 2.3, 4, 6, 4, 1, 0, 0]].map(([n, h, f, c, p, v, vi, ma]) => { const o = K.ficha(n, h); root.add(o.o); return { o, h, f, c, p, v, vi, ma, n }; });
  E.lights = []; E.points = []; E.halos = []; E.fog.density = 0; E.clear = [.02, .035, .045]; Object.assign(E.post, { pelicula: 0, exposure: 1.12, contrast: .03, sat: 1.04, vignette: .22, grain: 0, ca: 0, bloom: .05, ao: 0 });
  const s = E.still; E.still = (t, n) => { Object.assign(E.cam, [{ pos: [0, 18, 10.5], target: [0, 0, CENTRO + .3], fov: 36 }, { pos: [-1, 8, 6.5], target: [-1, .8, -4.2], fov: 40 }][t | 0], { near: .3, far: 300, focus: 0, aperture: 0 }); K.mira(E.cam);
    L.forEach((e, i) => { const [x, z] = casilla(e.f, e.c); e.o.pon({ x, z, y: 0, pos: e.p, vuelta: e.v, brillo: i === 0 ? .35 : 0 }, 1.3); K.corros.pon(i, x, 0, z, 1); K.barras.pon(i, x, e.h * .93 + .35, z - e.h * .5, e.vi, e.vi + .12, e.ma, e.n === 'galleta' ? 1 : 0); K.uCas.set(i < 4 ? [.2, .75, .9, .35] : [.9, .25, .12, .22], (e.f * 7 + e.c) * 4); }); K.corros.cierra(L.length); K.barras.cierra(L.length); s(t, n); };
  return { root, update() {} };
}
