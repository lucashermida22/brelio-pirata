// Escenas secretas: qué se teclea y qué fichero se carga (solo al teclearlo). Para añadir una, una línea aquí y su fichero.
// Cada fichero exporta  crear({ E, M, S, X, ctx, hud, au, people, equipos, win, url, foto, pantalla, tele }) → escena:
//   { dur, encima, entra(t), paso(u, dt, t), camara(u, t), sal() }
//   · normal: la película se para, el estadio sigue vivo de fondo y la escena manda en la cámara (E.cam dentro de paso, o devolverla en camara).
//     Con sinFondo: true no se mueve ni el estadio (la escena esconde y enseña lo que quiera de X y lo deja como estaba en sal()).
//   · encima: true → la película sigue y la escena ocurre dentro del plano; camara(u, t) puede robar la cámara un rato (null = la de la película).
//   · aparte: true (con sinFondo) → mundo propio: se esconde todo lo demás de E.scene y se devuelve al acabar. Las luces, niebla y revelado que cambies, repónlos en sal().
//   · corte: [entrada, salida] → qué cortina tapa el cambio (hud/cortina.js): 'tele' (lo normal), 'ruido', 'negro' o 'corte' si la escena ya empalma sola con el partido.
//   · vario: true en la línea de la lista → crear() se llama en cada tecleo con { k: tecla, t } y puede devolver cada vez una escena distinta (o null para nada).
//   · pesada: true en la línea de la lista → la primera vez el aviso de espera sale al instante, no a los 0,7 s.
//   u = segundos desde que empieza la escena; t = segundo de la película. Se crea una vez y se reutiliza: entra() la rebobina.
//   root: grupo de la escena; la dirección lo mete en E.scene y lo enseña y esconde. tele(): hoja de fotogramas del partido para una tele de dentro de la escena.
import { TECLAS } from '../memes/teclas.js';
export const SECRETOS = [
  { id: 'alex', teclas: ['alex'], cargar: () => import('../alex/alex.js') },
  { id: 'memes', teclas: TECLAS, vario: true, cargar: () => import('../memes/index.js') },
  { id: 'lucas', teclas: ['lucas'], cargar: () => import('./lucas.js') },            // el ingeniero aeroespacial del grupo monta un acelerador de balones
  { id: 'sarrio', teclas: ['sarrio'], cargar: () => import('../sarrios/escena.js') },            // una manada de sarrios toma el campo
  { id: 'galletas', pesada: true, teclas: ['ana', 'nana', 'jaca'], cargar: () => import('../galletas/galletas.js') },          // «No vendemos galletas», 131 s, para Ana, scout de Jaca. Con «jaca», solo hasta que se la llevan
  { id: 'ana', pesada: true, teclas: ['corona'], cargar: () => import('../ana/ana.js') },          // documental de 95 s: Ana en Jaca, Jaime I y la Corona de Aragón, para ella
  { id: 'supremo', teclas: ['supremo'], cargar: () => import('../supremo/supremo.js') },      // el de todos: cada easter egg y cada animación de la app en una sola jugada
  { id: 'sagrada', pesada: true, teclas: ['sagrada', 'gaudi'], cargar: () => import('../sagrada/sagrada.js') },      // la última piedra de la Sagrada Familia es nuestro balón
];
