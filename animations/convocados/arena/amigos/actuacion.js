// Quién llega, cuándo y cómo. Un solo reloj para los tres apartados del guion (storyboard/la-llamada-de-la-arenita.md):
//   arena 0 a 23 · puesto 23 a 35,8 · anillo 35,8 a 50,8. Metros de la arena: los círculos miran a +Z.
//   ruta: [segundo, x, y, z, giro, 'salto' | 'cae' | 'frena', altura del salto];  hora: [segundo, segundo de su clip];  lo demás, en cuerpo.js
export const DUR = 50.8, FPS = 30;
const xs = [-7.2, -5.4, -3, -1.2, 1.2, 3, 5.4, 7.2];      // de dos en dos, como en el modo Arena; el último es el de Jordi
export const CIRCULOS = xs.map((x) => [x, 0, 7 + 2 * (x / 9.8) ** 2]);
export const ACTOS = { arena: 0, puesto: 23, anillo: 35.8 }, JORDI = CIRCULOS[7], GIROS = CIRCULOS.map(() => 0);      // hacia dónde mira cada uno en su sitio: 0, a la cámara (+Z)
const GIRAN = 18.8, PUESTO = 27.5, RODEA = 35.8, BAJA = 38.8, FUEGO = 45.8, DING = 49.3, CAE = 5.1, ABRE = 6.5;      // las siete cabezas a la vez; cae el puesto; alrededor de él; la cámara baja; el fuego se echa encima; el kebab está y vuelve la vida
export const CORTES = [18, 20.5, 27, 31, RODEA, 48.3];      // cambios de plano: aquí nadie se desliza de un sitio a otro

// vistos desde arriba: más grandes, con la cabeza gorda y la cara levantada hacia la cámara
const CUBOS = 1.5, GENTE = 1.85, alza = [[0, 1], [BAJA, 1], [BAJA + 3.5, 0]];
// sentado a la izquierda, a la altura de la fila. Baja el cuello para mirarlos de cerca. cuello: [segundo, cuánto se agacha, cuánto vuelve a levantar la cara]
// Cae del cielo dando vueltas y se estampa de panza; se sienta, se sacude y abre la garra con las cartas. Luego baja el cuello para mirarlos de cerca.
//   alto: [segundo, metros sin agrandar del origen del clip al suelo]: 3,45 sentado, 1,3 de panza.  vuelta: [segundo, cabeceo, alabeo].  cuello: [segundo, cuánto se agacha, cuánto vuelve a levantar la cara, a los lados]
//   en tramos, ritmo: [segundos desde que empieza, segundo del clip]
export const DRAGON = {
  talla: 1,
  sitios: [[0, [-7.4, 0, -2.6], .55], [RODEA, [19, 0, -3], -.9]],
  cielo: [CAE - .95, CAE, 46],      // sale, toca, metros
  alto: [[0, 1.3], [CAE, 1.3], [CAE + .14, 1.75], [CAE + .3, 1.3], [5.6, 1.3], [6.15, 3.45]],
  vuelta: [[0, .5, -12.566], [CAE - .95, .5, -12.566], [CAE, 0, 0], [6.0, 0, 0], [6.1, 0, .1], [6.2, 0, -.12], [6.3, 0, .1], [6.4, 0, -.05], [6.5, 0, 0]],
  cuello: [[0, 0, 0], [CAE, .1, 0], [5.6, .1, 0], [6.0, .1, .1, 0], [6.1, .1, .1, .5], [6.2, .1, .1, -.5], [6.3, .1, .1, .45], [6.45, .15, .1, -.2], [6.6, .5, .3, 0], [12, .6, .35, 0], [13, 1.2, .7, 0], [19.2, 1.2, .7, 0], [19.4, 1.07, .3, 0], [20, 1.25, .8, 0], [23, 1.2, .7, 0], [27, .9, .5, 0], [RODEA - .04, .9, .5, 0], [RODEA, .5, .4, 0], [39.4, .3, .1, 0], [44.4, .3, .1, 0], [46, .8, .5, 0]],
  tramos: [{ clip: 'planea', desde: 0 }, { clip: 'sentado', desde: 5.6 }, { clip: 'garra', desde: 6.2, ritmo: [[0, 0], [.9, 1.3], [5.6, 1.75], [6.8, 3]] }, { clip: 'sentado', desde: 13 }, { clip: 'sentado', desde: 18.5 }, { clip: 'sentado', desde: 24 }, { clip: 'hombros', desde: 28.6 }, { clip: 'sentado', desde: 31.6 }, { clip: 'ruge', desde: 39.4 }, { clip: 'sentado', desde: 44.4 }],
};
const caidas = [7.9, 7.9, 9.2, 9.2, 10.5, 10.5, 11.9];      // cuándo pisa cada uno
export const GOLPES = caidas.map((t, i) => ({ t, x: CIRCULOS[i][0], z: CIRCULOS[i][2], fuerza: [.8, .7, .8, .6, .9, 1.2, 1.8][i] })).concat({ t: CAE, x: DRAGON.sitios[0][1][0] + 1, z: DRAGON.sitios[0][1][2] + 1.6, fuerza: 4 });
// las cartas: salen de la garra, vuelan a su círculo y de cada una sale su amigo. El color, el de su carta en el guion
export const CARTAS = [['ALEX', 'plata'], ['POL', 'oro'], ['JOAN', 'plata'], ['ANA', 'oro'], ['ÁLVARO', 'oro'], ['MATI', 'prisma'], ['LUCAS', 'oro']].map(([nombre, color], i) => ({ nombre, color, abre: ABRE + i * .04, sale: caidas[i] - 1.15 - (i % 2) * .08, llega: caidas[i] - .5, a: CIRCULOS[i] }));
// lo que luce cada círculo: flojo al principio, fuerte cuando sale alguien; el de Jordi late
export const luces = (t) => CIRCULOS.map((_, i) => (i === 7 ? (t < 13 ? .3 : .75 + .45 * Math.sin(t * 3.1)) : t < caidas[i] - .5 ? .3 : .55 + 1.6 * Math.exp(-Math.max(0, t - caidas[i]) * 2.5)));

const hacia = ([x, , z], [a, , b], giro = 0) => { let g = Math.atan2(a - x, b - z) - giro; while (g > Math.PI) g -= 2 * Math.PI; while (g < -Math.PI) g += 2 * Math.PI; return g; };
const tope = (g, m) => Math.max(-m, Math.min(m, g));
// cabeza y tronco de cada uno a lo largo de la escena: propias, sus miradas de antes de que gire todo el grupo
const miradas = (i, propias) => {
  const yo = CIRCULOS[i], g0 = GIROS[i], dr = tope(hacia(yo, [-8, 0, 7], g0), 1.02), jo = hacia(yo, JORDI, g0), c = tope(dr, .84), r = tope(dr - c, .3), d = i * .012;      // casi a la vez: unas centésimas de diferencia, o parecerían máquinas
  return {
    mira: [...propias, [17.95, ...propias.at(-1).slice(1)], [18, jo * .8, .06], [GIRAN + d, jo * .8, .06], [GIRAN + .24 + d, c, -.16], [20.4, c, -.16], [23, c, -.1], [27, c * .4, 0], [PUESTO + .05, c * .4, 0], [PUESTO + .3, jo * .6, .3], [PUESTO + .9, jo * .8, .1], [28.6 + d * 3, jo * .85, 0], [RODEA - .04, jo * .85, 0], [RODEA, 0, 0], [40, .35, 0], [43, -.3, 0], [FUEGO, 0, 0], [FUEGO + .9, 0, .6], [DING, 0, .6], [DING + .35, 0, -.15]],
    tronco: [[0, 0, 0, 0], [GIRAN + d, 0, 0, 0], [GIRAN + .3 + d, 0, r, 0], [23, 0, r, 0], [27, 0, 0, 0]],
  };
};
// en el anillo cubren el puesto, en guardia. [ángulo desde donde acaba la cámara, metros a Jordi]: los pequeños delante, los demás abiertos, y nadie tapa a nadie ni a Jordi
const FINAL = -.9, guardia = [[-.5, 3.8], [1.05, 5], [-1.05, 5], [-1.5, 6.6], [.5, 3.8], [1.5, 6.6], [1.7, 8.6]];
const anillo = (i) => { const [a, r] = guardia[i], g = FINAL + a; return [JORDI[0] + Math.sin(g) * r, 0, JORDI[2] + Math.cos(g) * r, FINAL + a * .5]; };
const ruta = (i, propia) => { const s = CIRCULOS[i], g0 = GIROS[i], t = caidas[i], [x, y, z, g] = anillo(i), u = propia.at(-1); return [[0, s[0], -14, s[2], g0], [t - .5, s[0], -14, s[2], g0], [t - .48, s[0], -4.4, s[2], g0], [t - .24, s[0], 1.4, s[2], g0, 'sube'], [t, ...s, g0, 'cae'], ...propia, [RODEA - .034, ...(u ? u.slice(1, 5) : [...s, g0])], [RODEA, x, y, z, g]]; };
const cubre = (de, a) => [[FUEGO + .5, ...de], [FUEGO + 1.3, ...a], [DING, ...a], [DING + .3, 0, 0, 0]];
const agacha = (t, k, dura, mas = []) => [[t - .03, 0], [t + .07, k], [t + dura, 0], ...mas, [RODEA - .04, 0], [RODEA, .3], [38, .42], [41, .36], [44, .44], [FUEGO + .4, .4], [FUEGO + 1.2, .95], [DING, .95], [DING + .35, 0]];

const persona = (i, d) => { const m = miradas(i, d.mira || [[0, 0, 0]]); const cubo = /cubos/.test(d.glb); return { ...d, talla: (d.talla || 1) * (cubo ? CUBOS : GENTE), cabezon: d.cabezon || (cubo ? 1 : 1.8), alza: alza.map(([t, k]) => [t, k * (cubo ? .72 : .5)]), ruta: ruta(i, d.ruta || []), agacha: agacha(caidas[i], d.cae || .5, d.levanta || .5, d.agacha), mira: m.mira, huesos: { tronco: m.tronco, ...d.huesos } }; };
const brazos = (l, r, antes = {}) => ({ brazo_L: [...(antes.L || [[0, 0, 0, 0]]), [RODEA - .04, 0, 0, 0], [RODEA, ...l], [42, l[0] + .12, l[1], l[2]], ...cubre(l, [-2.5, 0, -.35])], brazo_R: [...(antes.R || [[0, 0, 0, 0]]), [RODEA - .04, 0, 0, 0], [RODEA, ...r], [42, r[0] - .1, r[1], r[2]], ...cubre(r, [-2.5, 0, .35])] });

export const AMIGOS = [
  persona(0, { quien: 'alex', glb: 'alex-pie.glb', clip: 'escena', cae: .32, levanta: .7,      // cae de pie con la taza llena y le da un sorbo
    hora: [[0, .3], [9.2, 2.4], [11.6, 4.9], [18, 5.6], [27, 5.9], [29, 2.6], [33, 5.2], [RODEA, 5.4], [DUR, 6.6]], huesos: { brazo_L: [[RODEA - .04, 0, 0, 0], [RODEA, -1.1, 0, .3], [FUEGO, -1.1, 0, .3], [FUEGO + 1, -2.3, 0, -.3], [DING, -2.3, 0, -.3], [DING + .3, 0, 0, 0]] } }),
  persona(1, { quien: 'pol', glb: 'pol-cubos.glb', clip: 'fila', talla: .97, cae: .5, levanta: .3,      // rebota como en Minecraft y saluda
    ruta: [[7.98, ...CIRCULOS[1], GIROS[1]], [8.42, ...CIRCULOS[1], GIROS[1], 'salto', .7]], hora: [[0, 0], [8.4, .9], [12.9, 5.4], [18, 6.8], [27, 0], [31, 4], [DUR, 6.5]], huesos: brazos([-1.35, 0, -.2], [-1.6, 0, .2]) }),
  persona(2, { quien: 'joan', glb: 'joan-cubos.glb', clip: 'fila', talla: 1.02, cae: .9, levanta: .9,      // con el pico al hombro; se queda dormido de pie hasta que Ana insiste
    hora: [[0, 3.2], [9.2, 3.2], [10.1, 3.5], [12.6, 6.3], [13, 6.4], [17.9, 3.15], [20.5, 3.3], [27, 3.15], [31, 3.4], [RODEA, 3.15], [DUR, 3.4]], mira: [[0, 0, 0], [11.2, 0, 0], [11.5, .8, 0], [12.4, .8, 0], [13, 0, 0]], huesos: brazos([-1.2, 0, .1], [-2.2, 0, -.2]) }),
  persona(3, { quien: 'ana', glb: 'ana-cubos.glb', clip: 'señala', talla: .94, cae: .5, levanta: .35,      // le señala el suelo a Joan: ahí
    ruta: [[9.6, ...CIRCULOS[3], GIROS[3]], [10, ...CIRCULOS[3], GIROS[3] - .95], [12, ...CIRCULOS[3], GIROS[3] - .95], [12.6, ...CIRCULOS[3], GIROS[3]]], hora: [[0, 0], [9.8, 0], [12.6, 2.7], [18, 2.95], [27, 2.9], [31, 2.95], [RODEA, .4], [38.4, 3], [38.44, 0], [41.4, 3], [DUR, 3]], huesos: brazos([-1.2, 0, .1], [-.7, 0, 0]) }),
  persona(4, { quien: 'alvaro', glb: 'alvaro-pie.glb', clip: 'escena', talla: 1.02, cae: .75, levanta: 1.1,      // cae como si siguiera en la moto: los brazos al manillar que ya no está
    hora: [[0, .2], [11.6, 1.3], [13, 3.4], [18, 5.5], [27, 5.6], [DUR, 6.8]], huesos: brazos([-1.25, 0, -.15], [-1.45, 0, .15], { L: [[0, -1.15, 0, .1], [11.3, -1.15, 0, .1], [11.8, 0, 0, 0]], R: [[0, -1.15, 0, -.1], [11.3, -1.15, 0, -.1], [11.8, 0, 0, 0]] }) }),
  persona(5, { quien: 'mati', glb: 'mati.glb', clip: 'escena5', lleva: (n) => /^Mati (cuerpo|ropa|lentes)$/.test(n.name), talla: 1.05, cae: .5, levanta: .6,      // aterriza ya posando
    hora: [[0, 5.7], [10.5, 5.75], [DUR, 7.5]] }),
  persona(6, { quien: 'lucas', glb: 'lucas-orbita.glb', clip: 'escena', flota: true, cabezon: 2, cae: 1.0, levanta: 1.0,      // el último y el más fuerte. Se levanta y ve que a su lado no hay nadie
    hora: [[0, .3], [11.9, 1.4], [15, 3], [DUR, 3]], mira: [[0, 0, 0], [12, 0, .4], [12.7, 0, .1], [13.5, 0, 0], [13.8, 1.15, .12], [16.4, 1.15, .12], [16.9, 0, 0]],
    ruta: [[PUESTO - .05, ...CIRCULOS[6], GIROS[6]], [PUESTO + .3, 4.75, 0, CIRCULOS[6][2] + .2, .35, 'salto', .35]], huesos: brazos([-1.3, 0, .35], [-1.3, 0, -.35]) }),
];

// la cámara, como en una partida: desde arriba, en diagonal y siempre hacia el mismo lado. [segundo, a dónde mira (x, y, z), a cuántos metros, picado en grados, campo de visión, rumbo en radianes]
export const PLANOS = [
  { toma: 'partida', de: 0, claves: [[0, .9, 0, 2.3, 30, 50, 30]] },
  { toma: 'giran', de: 18, claves: [[18, -1, 1, 4, 26, 42, 30]] },
  { toma: 'miran', de: 27, claves: [[27, .9, .6, 5.6, 25, 48, 30]] },
  { toma: 'anillo', de: RODEA, claves: [[RODEA, JORDI[0], .9, JORDI[2] - .2, 28, 48, 30, .5], [BAJA, JORDI[0], .9, JORDI[2] - .2, 28, 48, 30, .5], [FUEGO, JORDI[0], 2.9, JORDI[2], 16.5, 6, 36, FINAL]] },
];
