import './style.css';
import { loadThree } from '@kit';
// Golpe final: arranca una animación normal al azar, de repente entra el «golpe final» con la cara de un
// jugador al azar y salta a un opening de anime en 3D: cada vez que entra el tema de ella, un jugador al
// equipo A; con el de él, al equipo B.
export default {
  label: 'Golpe final · Opening',
  order: 97,
  title: '¡EQUIPOS GENERADOS!', winTitle: '¡LINK START COMPLETADO!', sub: '', btn: 'Cerrar sesión',
  pops: [], hold: 6000,
  rename(teams) { if (teams.length >= 2) { teams[0].name = 'Gremio de la espada blanca'; teams[1].name = 'Gremio de la espada negra'; } },
  warm: () => Promise.all([loadThree(), import('./scene.js')]),
  async play(ctx) { const { playSmash } = await import('./scene.js'); return playSmash(ctx); },
};
