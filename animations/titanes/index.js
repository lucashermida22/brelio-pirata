import './style.css';
import { loadThree } from '@kit';
// Ataque a la pachanga: dos escuadrones cruzan la ciudad colgados de sus equipos de maniobras (cables y gas),
// trepan la muralla con los titanes en marcha al fondo y se lanzan unos contra otros. La canción calla un
// instante y, al volver (min 0:56 del tema), estalla el destello. La victoria entra justo antes de ese golpe.
const DROP = 22 * 1.6552;      // el golpe: 22 compases desde el principio del recorte
export default {
  label: 'Ataque a la pachanga · Maniobras 3D',
  order: 99,
  needsWebGL: true, gl: true, webAudio: true,
  song: 'titanes/rumbling-largo.mp3', soundAt: 0, winAt: DROP - 1.35,
  title: 'ATAQUE A LA PACHANGA', winTitle: 'VICTORIA', sub: '', btn: 'Replegar los cables',
  pops: [], hold: 6000,
  rename(teams) { if (teams.length === 2) { teams[0].name = 'Escuadrón rojo'; teams[1].name = 'Escuadrón azul'; } },
  warm: () => Promise.all([loadThree(), import('./scene.js')]).then(([T, s]) => s.warm(T)),
  winMessage: ({ team }) => `⚔️ ${team.name} defiende la muralla`,
  async play(ctx) { const { playTitans } = await import('./scene.js'); return playTitans(ctx); },
};
