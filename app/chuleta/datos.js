// Lo que pone en la chuleta. Una carta por grupo; cada línea: palabras que se teclean, qué pasa y en qué animación se lanza al tocarla.
//   espera: segundos de animación antes de teclearla (si hace falta que haya algo en pantalla)
//   sin `anim` la línea solo informa: no se puede lanzar sola
// Al añadir un atajo a una animación, añade aquí su línea. Los que son sorpresa no se escriben: solo se cuentan, en SORPRESAS.
const S = 'selecciones', T = 'titanes';
export const CARTAS = [
  { num: 'I', titulo: 'Los grandes', donde: 'Noche de Selecciones', tono: 'normal', lista: [
    { k: ['supremo'], que: 'Todo lo de esta chuleta, en una sola jugada', anim: S },
    { k: ['ana', 'nana'], que: 'No vendemos galletas. Con partida de TFT', anim: S },
    { k: ['jaca'], que: 'Lo mismo, pero solo el principio', anim: S },
    { k: ['corona'], que: 'Ana y la Corona de Aragón', anim: S },
    { k: ['sagrada', 'gaudi'], que: 'La última piedra la ponemos nosotros', anim: S },
    { k: ['nuclear'], que: 'Álvaro ha encontrado un botón', anim: S },
    { k: ['sarrio'], que: 'Invasión de campo, con cuernos', anim: S },
  ] },
  { num: 'II', titulo: 'Los amigos', donde: 'Noche de Selecciones', tono: 'cian', lista: [
    { k: ['alex'], que: 'El partido, visto desde un jacuzzi', anim: S },
    { k: ['lucas'], que: 'Ingeniería aeroespacial aplicada al balón', anim: S },
    { k: ['mati'], que: 'Cada vez que la escribes, una distinta', anim: S },
    { k: ['alvaro'], que: 'En moto y sin mirar', anim: S },
    { k: ['su nombre'], libre: true, que: 'El de quien juegue, y sale su primer plano' },
  ] },
  { num: 'III', titulo: 'En pleno partido', donde: 'Noche de Selecciones', tono: 'magenta', lista: [
    { k: ['dep'], que: 'Entierro con baile', anim: S },
    { k: ['var'], que: 'Decide Knuckles', anim: S, espera: 6 },
    { k: ['ola'], que: 'La grada, en pie', anim: S, espera: 5 },
  ] },
  { num: 'IV', titulo: 'En las demás', donde: 'Cada una, en su animación', tono: 'naranja', lista: [
    { sub: 'Mati JoJo' },
    { k: ['mati'], que: 'O tres toques en su foto', anim: 'mati', espera: 2 },
    { sub: 'Fast & Furious' },
    { k: ['mati'], que: 'Se para el tiempo', anim: 'furious', espera: 3 },
    { k: ['alvaro'], que: '¿Qué podría salir mal?', anim: 'furious', espera: 3 },
    { k: ['nuclear'], que: 'Lo mismo, pero peor', anim: 'furious', espera: 3 },
    { sub: 'Approved' },
    { k: ['alvaro'], que: 'Gana Álvaro y punto', anim: 'approved', espera: 1 },
    { sub: 'Ataque a la pachanga' },
    { varias: ['balon', 'patata', 'limpio', 'baile', 'bengala', 'campo'], anim: T, espera: 3 },
    { k: ['su nombre'], libre: true, que: 'Y pasa a ser un titán' },
  ] },
];
export const SORPRESAS = { palabras: 8, fondo: 11 };
