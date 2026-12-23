import './style.css';
import { ls, rand } from '../../app/util.js';
// Noche de Selecciones: partido internacional en 3D fotorrealista con motor propio (WebGL2, sin librerías).
// Entrada: helicóptero → estadio → túnel → himno y fila de jugadores. Ganador: golazo, podio y copa.
export default {
  label: 'Noche de Selecciones',
  order: 98,
  needsWebGL: true, gl: true, three: false,      // pinta con su propio motor: no hace falta bajar three.js
 
  title: 'NOCHE DE SELECCIONES', winTitle: '¡CAMPEONES DEL MUNDO!', sub: '', btn: 'Salir del estadio',
  // sale debajo del selector de animación, en la portada; play.js lo lee de localStorage
  modos: { clave: 'selecciones-larga', titulo: 'Duración', lista: [{ v: '', t: 'Corta', nota: 'Estadio, helicóptero y presentación. Menos de un minuto.' }, { v: '1', t: 'Larga', nota: 'Con los himnos de cada selección. Más de un minuto, y no todo el mundo se comporta.' }] },
  pops: [], hold: 6000,
  rename(teams) { const p = sortea(teams.length); teams.forEach((t, i) => { t.name = p[i % p.length] + (i >= p.length ? ' B' : ''); }); },
  warm: () => import('./play.js').then((m) => m.warm()),
  winMessage: ({ team }) => `🏆 ${team.name}, campeona del mundo de pachangas`,
  // con la portada en pantalla: película y escenas montadas por adelantado (app/versus/previa.js)
  prepara: (ctx, o) => import('./previa.js').then((m) => m.prepara(ctx, o)),
  async play(ctx) { if (ctx.opts.previa) return ctx.opts.previa.play(ctx); const { play } = await import('./play.js'); return play(ctx); },
};
// los mismos nombres que people/countries.js (aquí solo los nombres, para no cargar nada pesado al abrir la app)
const RIVALES = ['Argentina', 'Brasil', 'Francia', 'Portugal', 'Inglaterra', 'Alemania', 'Italia', 'Países Bajos', 'Croacia', 'Uruguay', 'México', 'Japón', 'Marruecos', 'Colombia', 'Escocia', 'Noruega', 'Polonia'];

// España juega siempre y los rivales cambian en cada reparto. Hay una cola guardada en el navegador: juegan los primeros y vuelven
// a entrar por el final (en un hueco al azar), así que con dos equipos pasan más de diez partidos antes de repetir rival.
// El ganador no pasa por aquí: conserva los nombres del reparto y, con ellos, sus países.
function sortea(n) {
  const guardada = ls.json('selecciones-rivales', []), cola = [...new Set(Array.isArray(guardada) ? guardada : [])].filter((x) => RIVALES.includes(x));
  for (const x of RIVALES.filter((y) => !cola.includes(y))) cola.splice(rand(cola.length + 1), 0, x);
  const juegan = cola.splice(0, Math.max(0, n - 1));
  for (const x of juegan) cola.splice(cola.length - rand(Math.min(5, cola.length + 1)), 0, x);
  ls.setJson('selecciones-rivales', cola);
  return ['España', ...juegan];
}
