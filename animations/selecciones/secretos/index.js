// Escenas secretas: qué se teclea y qué fichero se carga (solo al teclearlo). Para añadir una, una línea aquí y su fichero.
// Cada fichero exporta  crear({ E, M, S, X, ctx, hud, au, people, equipos, win, url, foto, pantalla, tele }) → escena:
//   { dur, encima, entra(t), paso(u, dt, t), camara(u, t), sal() }
//   · normal: la película se para, el estadio sigue vivo de fondo y la escena manda en la cámara (E.cam dentro de paso, o devolverla en camara).
//     Con sinFondo: true no se mueve ni el estadio (la escena esconde y enseña lo que quiera de X y lo deja como estaba en sal()).
//   · encima: true → la película sigue y la escena ocurre dentro del plano; camara(u, t) puede robar la cámara un rato (null = la de la película).
//   u = segundos desde que empieza la escena; t = segundo de la película. Se crea una vez y se reutiliza: entra() la rebobina.
//   root: grupo de la escena; la dirección lo mete en E.scene y lo enseña y esconde. tele(): hoja de fotogramas del partido para una tele de dentro de la escena.
export const SECRETOS = [
];
