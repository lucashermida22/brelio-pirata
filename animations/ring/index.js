import './style.css';
import { loadThree } from '@kit';
// El último asalto: los equipos esperan sentados en su esquina del ring, suena la campana, saltan unos contra
// otros con el puño atrás y, justo antes del choque, un destello lo congela todo. Al marcar el ganador se
// retoma ese mismo instante y su equipo conecta el puñetazo.
//
// MÚSICA: aún no lleva. Cuando llegue, basta con poner aquí
//   song: 'ring/tema.mp3', soundAt: <segundo en el que entra>
// y en scene.js ajustar SYNC.flash al segundo (desde soundAt) del momento cumbre. La victoria sigue la canción
// donde se quedó (runtime.js guarda la posición), así que el puñetazo cae ya en lo más alto.
export default {
  label: 'El último asalto · Ring',
  order: 98,
  needsWebGL: true, gl: true,
  title: 'EL ÚLTIMO ASALTO', winTitle: '¡K.O.!', sub: '', btn: 'Salir del ring',
  pops: [], hold: 6000,
  rename(teams) { if (teams.length === 2) { teams[0].name = 'Esquina roja'; teams[1].name = 'Esquina azul'; } },
  warm: () => Promise.all([loadThree(), import('./scene.js')]).then(([T, s]) => s.warm(T)),
  winMessage: ({ team }) => `🥊 ${team.name} gana por K.O.`,
  async play(ctx) { const { playRing } = await import('./scene.js'); return playRing(ctx); },
};
