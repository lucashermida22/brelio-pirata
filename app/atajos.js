// Registro de atajos: TODAS las palabras que se teclean durante una animación, y solo aquí. De esta lista salen la chuleta de la portada
// (app/chuleta) y las teclas de Noche de Selecciones (secretos/index.js). Solo datos y sin imports: se puede leer desde cualquier sitio.
// `npm run atajos` la compara con el código, y el build falla si no cuadran: una palabra sin registrar no llega a producción.
//
//   anim     carpeta de animations/ donde funciona
//   palabra  lo que se teclea: minúsculas, sin acentos ni espacios
//   que      la frase de la chuleta (sin ella sale solo la palabra, junto a otras sueltas)
//   secreta  true → la chuleta solo la cuenta hasta que se le gana a Mati el asalto que la da
//   asalto   2 o 3: en cuál se gana (solo las secretas)
//   igual    otra palabra ya registrada que hace lo mismo: salen en la misma línea
//   prefijo  arranque de otra palabra, escuchado aparte para adelantarse a una más corta que lleva dentro. No sale ni se cuenta
//   jugador  true → no es una palabra fija, sino el nombre de quien juegue; `palabra` es lo que se lee en la chuleta
//   carta    a qué carta va (CARTAS); sin ella, a la de «En las demás», bajo el nombre de su animación
//   espera   segundos de animación antes de teclearla sola al tocarla (0,6 si no se dice)
//   escena   solo selecciones: id de su línea en secretos/index.js
const S = 'selecciones', F = 'furious', T = 'titanes';
export const CARTAS = [
  { id: 'grandes', titulo: 'Los grandes', donde: 'Noche de Selecciones', tono: 'normal' },
  { id: 'amigos', titulo: 'Los amigos', donde: 'Noche de Selecciones', tono: 'cian' },
  { id: 'partido', titulo: 'En pleno partido', donde: 'Noche de Selecciones', tono: 'magenta' },
  { id: 'demas', titulo: 'En las demás', donde: 'Cada una, en su animación', tono: 'naranja' },
];
export const ATAJOS = [
  { anim: S, palabra: 'supremo', escena: 'supremo', carta: 'grandes', que: 'Todo lo de esta chuleta, en una sola jugada' },
  { anim: S, palabra: 'ana', escena: 'galletas', carta: 'grandes', que: 'No vendemos galletas. Con partida de TFT' },
  { anim: S, palabra: 'nana', escena: 'galletas', igual: 'ana' },
  { anim: S, palabra: 'jaca', escena: 'galletas', carta: 'grandes', que: 'Lo mismo, pero solo el principio' },
  { anim: S, palabra: 'corona', escena: 'ana', carta: 'grandes', que: 'Ana y la Corona de Aragón' },
  { anim: S, palabra: 'sagrada', escena: 'sagrada', carta: 'grandes', que: 'La última piedra la ponemos nosotros' },
  { anim: S, palabra: 'gaudi', escena: 'sagrada', igual: 'sagrada' },
  { anim: S, palabra: 'nuclear', escena: 'memes', carta: 'grandes', que: 'Álvaro ha encontrado un botón' },
  { anim: S, palabra: 'sarrio', escena: 'sarrio', carta: 'grandes', que: 'Invasión de campo, con cuernos' },

  { anim: S, palabra: 'alex', escena: 'alex', carta: 'amigos', que: 'El partido, visto desde un jacuzzi' },
  { anim: S, palabra: 'lucas', escena: 'lucas', carta: 'amigos', que: 'Ingeniería aeroespacial aplicada al balón' },
  { anim: S, palabra: 'mati', escena: 'memes', carta: 'amigos', que: 'Cada vez que la escribes, una distinta' },
  { anim: S, palabra: 'alva', escena: 'memes', prefijo: 'alvaro' },      // «alvaro» lleva «var» dentro: sin esto saldría antes la revisión del VAR
  { anim: S, palabra: 'alvaro', escena: 'memes', carta: 'amigos', que: 'En moto y sin mirar' },
  { anim: S, palabra: 'su nombre', jugador: true, carta: 'amigos', que: 'El de quien juegue, y sale su primer plano' },

  { anim: S, palabra: 'dep', carta: 'partido', que: 'Entierro con baile' },
  { anim: S, palabra: 'var', carta: 'partido', que: 'Decide Knuckles', espera: 6 },
  { anim: S, palabra: 'ola', carta: 'partido', que: 'La grada, en pie', espera: 5 },

  { anim: S, palabra: 'furious', escena: 'memes', secreta: true, asalto: 2, que: 'Álvaro cambia la moto por el estadio' },
  { anim: S, palabra: 'jojo', escena: 'memes', secreta: true, asalto: 2, que: 'Mati para el tiempo. ¡Za warudo!' },
  { anim: S, palabra: 'perreo', escena: 'memes', secreta: true, asalto: 2, que: 'El círculo central es una discoteca' },
  { anim: S, palabra: 'titanes', escena: 'memes', secreta: true, asalto: 2, que: 'Un Mati de sesenta metros tras la grada' },
  { anim: S, palabra: 'smash', escena: 'memes', secreta: true, asalto: 3, que: 'Mati los manda al espacio, uno a uno' },
  { anim: S, palabra: 'tinder', escena: 'memes', secreta: true, asalto: 3, que: 'Mati y el tiburón se han gustado' },
  { anim: S, palabra: 'bruh', escena: 'memes', secreta: true, asalto: 3, que: 'Se desploman todos a la vez' },
  { anim: S, palabra: 'kawaii', escena: 'memes', secreta: true, asalto: 3, que: 'En miniatura y con corazones' },

  { anim: 'mati', palabra: 'mati', que: 'O tres toques en su foto', espera: 2 },

  { anim: F, palabra: 'mati', que: 'Se para el tiempo', espera: 3 },
  { anim: F, palabra: 'alvaro', que: '¿Qué podría salir mal?', espera: 3 },
  { anim: F, palabra: 'nuclear', que: 'Lo mismo, pero peor', espera: 3 },

  { anim: 'approved', palabra: 'alvaro', que: 'Gana Álvaro y punto', espera: 1 },

  { anim: T, palabra: 'balon', espera: 3 },
  { anim: T, palabra: 'patata', espera: 3 },
  { anim: T, palabra: 'limpio', espera: 3 },
  { anim: T, palabra: 'baile', espera: 3 },
  { anim: T, palabra: 'bengala', espera: 3 },
  { anim: T, palabra: 'campo', espera: 3 },
  { anim: T, palabra: 'su nombre', jugador: true, que: 'Y pasa a ser un titán' },
];
// sorpresas de fondo de los himnos y la final (world/gags.js): no se teclean, salen solas. Se cuentan, y ganar el tercer asalto las enseña
export const FONDO = [
  { id: 'rayas', que: 'El de rayas, que está en todas' }, { id: 'flotador', que: 'El del flotador' }, { id: 'sofa', que: 'La mudanza del sofá' }, { id: 'pato', que: 'El pato gigante' }, { id: 'abbey', que: 'El paso de cebra' },
  { id: 'oso', que: 'El oso del paso lunar' }, { id: 'cesped', que: 'El jardinero con tajo' }, { id: 'croqueta', que: 'La croqueta' }, { id: 'oca', que: 'La oca y la roja' },
  { id: 'parapente', que: 'El del parapente' }, { id: 'selfi', que: 'El del selfi' },
];

/** Palabras de una escena de Noche de Selecciones, en el orden de la lista */
export const teclasDe = (escena) => ATAJOS.filter((a) => a.escena === escena).map((a) => a.palabra);
