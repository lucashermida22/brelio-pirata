// Montaje de prueba del público y el césped: tifo abierto, red hinchada, selecciones de verdad.
import { buildPitch } from '../world/pitch.js';
import { buildCrowd } from '../world/crowd.js';
import { countryByName } from '../people/countries.js';
export default async function (E, { open = 0, hit = 1, hitAt = 1.9, paises = ['España', 'Argentina'] } = {}) {
  const teams = paises.map((n) => ({ name: n, country: countryByName(n), members: [] }));
  const p = await buildPitch(E, {}), c = await buildCrowd(E, { teams });
  c.tifo.open = open; if (hit) p.goals[1].hit([54.4, 1.5, 1.6], hitAt, { power: .85, dir: [1, .1, .15] });
  return [p, c];
}
