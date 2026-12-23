// El guion de la película: qué se ve en cada segundo. Las zonas se nombran aquí y se montan en zonas.js.
//   de, a   segundos de la película
//   zona    quién lo pinta en vivo. Sin zona, o mientras no esté lista, se ve el vídeo de base
//   s(x)    segundo de la zona cuando han pasado x segundos del tramo (si no se dice, x)
//   cam(x, c)  retoca la cámara de la zona, c
//   alto    para qué forma se encuadró la escena: 'cine' (2,39 a 1) o 'tele' (16:9). El campo de visión se ajusta solo
//   paso    cómo se entra desde el anterior: [transición de pasos.glsl.js, segundos antes del corte, segundos después]
//   velo(x) fundido a un color: [r, g, b, cuánto]

export const DUR = 98.5, CINE = 36, ABRE = 0.5;      // hasta el segundo 36, bandas de cine; se abren en medio segundo
const entre = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// El valle del principio es el de la cascada, casi quieto y con el agua a cámara lenta. Solo se abre el objetivo: la roca está recortada para esa cámara, y desde otro sitio se ven los huecos
const valle = (x, c) => ({ ...c, fov: 32 + 10 * entre(-1, 6, x) });

export const CUBOS = [[0, 1.5], [1.5, 3], [3, 3.8], [3.8, 5], [5, 6.4], [6.4, 8.6], [8.6, 9], [9, 12], [12, 18]];
export const TRAMOS = [
  { de: 0, a: 5, zona: 'cascada', alto: 'cine', cam: valle, s: (x) => x * 0.35 },
  { de: 5, a: 9, paso: ['sombra', 0.7, 0.3] },                                                                     // el ojo
  { de: 9, a: 21, zona: 'cascada', alto: 'cine', paso: ['pupila', 0.5, 0.35], velo: (x) => [1, 0.88, 0.6, entre(11.55, 11.95, x)] },
  { de: 21, a: 24, paso: ['oro', 0.5, 0.45] },                                                                   // las nubes
  { de: 24, a: 26, zona: 'desierto', alto: 'tele', paso: ['aletazo', 0.45, 0.4], s: (x) => x + 10 },
  { de: 26, a: 28, zona: 'sierra', alto: 'tele', paso: ['arena', 0.4, 0.35], s: (x) => x + 4 },
  { de: 28, a: 34, zona: 'pueblo', alto: 'cine', paso: ['latigazo', 0.35, 0.4], s: (x) => x + 1 },
  { de: 34, a: 36, zona: 'poza', alto: 'tele', paso: ['agua', 0.5, 0.6], s: (x) => x + 1.5 },
  ...CUBOS.map(([a, b], i) => ({ de: 36 + a, a: 36 + b, zona: `cubos${i}`, alto: 'tele', encima: 'cubos', desde: a, paso: i ? undefined : ['cubos', 0.55, 0.5] })),
  { de: 54, a: 63, zona: 'alvaro', alto: 'tele', paso: ['carta', 0.9, 0.5] },
  { de: 63, a: 73, zona: 'mati', alto: 'tele', paso: ['tinta', 0.5, 0.55], encima: 'mati' },
  { de: 73, a: 80, paso: ['rota', 0.45, 0.6] },                                                                   // se juntan
  { de: 80, a: 87, zona: 'todos', alto: 'tele', paso: ['polvo', 0.7, 0.6] },
  { de: 87, a: 91, paso: ['rebobina', 0.6, 0.9] }, { de: 91, a: 96, paso: ['ventana', 0.6, 0.5] }, { de: 96, a: DUR, paso: ['caida', 0.9, 0.3] },      // el botón, Lucas y Jordi
];
// Letras de las escenas en vivo; las demás ya van en el vídeo de base. [texto, tamaño y altura en tanto por ciento del alto de la tele, de, a]
export const LETRAS = [
  ['Hace mil años que nadie lo ve', 5.3, 76.6, 1.9, 4.7],
  ['¿Y esto para qué era?', 4.2, 88.9, 81.2, 84], ['Lerelio', 16.7, 8.3, 84.6, 87], ['Estáis todos convocados', 5, 26.4, 85.1, 87],
];

export const cual = (t) => { let i = TRAMOS.length - 1; while (i && t < TRAMOS[i].de) i--; return i; };
