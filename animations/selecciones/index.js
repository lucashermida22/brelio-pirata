import './style.css';
// Noche de Selecciones: partido internacional en 3D fotorrealista con motor propio (WebGL2, sin librerías).
// Entrada: helicóptero → estadio → túnel → himno y fila de jugadores. Ganador: golazo, podio y copa.
export default {
  label: 'Noche de Selecciones',
  order: 98,
  needsWebGL: true, gl: true, three: false,      // pinta con su propio motor: no hace falta bajar three.js
 
  title: 'NOCHE DE SELECCIONES', winTitle: '¡CAMPEONES DEL MUNDO!', sub: '', btn: 'Salir del estadio',
  pops: [], hold: 6000,
  rename(teams) { teams.forEach((t, i) => { t.name = PAISES[i % PAISES.length] + (i >= PAISES.length ? ' B' : ''); }); },
  warm: () => import('./play.js').then((m) => m.warm()),
  winMessage: ({ team }) => `🏆 ${team.name}, campeona del mundo de pachangas`,
  async play(ctx) { const { play } = await import('./play.js'); return play(ctx); },
};
// mismo orden que people/countries.js (aquí solo los nombres, para no cargar nada pesado al abrir la app)
const PAISES = ['España', 'Argentina', 'Brasil', 'Francia', 'Portugal', 'Inglaterra', 'Alemania', 'Italia', 'Países Bajos', 'Croacia', 'Uruguay', 'México', 'Japón', 'Marruecos', 'Colombia', 'Escocia', 'Noruega', 'Polonia'];
