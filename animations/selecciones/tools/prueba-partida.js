// Banco del combate dibujado, sin el prado de verdad: --fn combate --t 47,48.6,50.8 (segundos de tiempos.json)
import { loadFont } from '../people/kits.js';
import T from '../galletas/tiempos.json';
import { buildPartida } from '../galletas/partida.js';
import { PIEZAS } from '../galletas/tablero.js';
export async function combate(E) {
  await loadFont?.();  const J = await buildPartida(E, { G: T.golpes, P: T.partida, PIEZAS }), real = { pos: [0, 50, 0], target: [0, 50, -10] }; E.lights = []; E.points = []; E.halos = []; E.fog.density = 0; E.clear = [.02, .035, .045]; Object.assign(E.post, { pelicula: 0, exposure: .98, contrast: .10, sat: 1.10, vignette: .22, grain: 0, ca: 0, bloom: .05, ao: 0 });
  const s = E.still; E.still = (t, n) => { const c = J.combate(t); J.corta(); J.planta(real); Object.assign(E.cam, { ...real, fov: c.fov, near: .1, far: 1000, focus: 0, aperture: 0 }); s(t, n); }; return { root: J.root, update() {} };
}
