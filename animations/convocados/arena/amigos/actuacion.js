// Quién llega, cuándo y cómo. Un solo reloj para los tres apartados del guion (storyboard/la-llamada-de-la-arenita.md):
//   arena 0 a 20 · puesto 20 a 32,8 · anillo 32,8 a 47,8. Metros de la arena: los círculos miran a +Z.
//   ruta: [segundo, x, y, z, giro, 'salto' | 'cae' | 'frena', altura del salto];  hora: [segundo, segundo de su clip];  lo demás, en cuerpo.js
export const DUR = 47.8, FPS = 30;
const xs = [-7.2, -5.4, -3, -1.2, 1.2, 3, 5.4, 7.2];      // de dos en dos, como en el modo Arena; el último es el de Jordi
export const CIRCULOS = xs.map((x) => [x, 0, 7 + 2 * (x / 9.8) ** 2]);
export const ACTOS = { arena: 0, puesto: 20, anillo: 32.8 }, JORDI = CIRCULOS[7];
const GIRAN = 15.8, PUESTO = 24.5, RODEA = 32.8, BAJA = 35.8, FUEGO = 42.8, DING = 46.3;      // las siete cabezas a la vez; cae el puesto; alrededor de él; la cámara baja; el fuego se echa encima; el kebab está y vuelve la vida
export const CORTES = [15, 17.5, 24, 28, RODEA, 45.3];      // cambios de plano: aquí nadie se desliza de un sitio a otro

// vistos desde arriba: más grandes, con la cabeza gorda y la cara levantada hacia la cámara
const GRANDE = 1.3, alza = [[0, 1], [BAJA, 1], [BAJA + 3.5, 0]];
// sentado a la izquierda, a la altura de la fila. Baja el cuello para mirarlos de cerca. cuello: [segundo, cuánto se agacha, cuánto vuelve a levantar la cara]
export const DRAGON = {
  talla: 1.5, alto: 3.45,      // alto: del origen del clip «sentado», que está en el cuerpo, a la planta de las patas
  sitios: [[0, [-18, 0, 9], 1.6], [RODEA, [-5, 0, -6], .75]],
  cuello: [[0, .25, .1], [9, .3, .15], [10, 1.25, .7], [16.2, 1.25, .7], [16.4, 1.12, .3], [17, 1.3, .8], [20, 1.25, .7], [24, .9, .5], [RODEA - .04, .9, .5], [RODEA, .5, .4], [36.4, .3, .1], [41.4, .3, .1], [43, .8, .5]],
  tramos: [{ clip: 'sentado', desde: 0 }, { clip: 'sentado', desde: 6 }, { clip: 'sentado', desde: 12 }, { clip: 'sentado', desde: 18 }, { clip: 'hombros', desde: 25.6 }, { clip: 'sentado', desde: 28.6 }, { clip: 'ruge', desde: 36.4 }, { clip: 'sentado', desde: 41.4 }],
};
const caidas = [4.9, 4.9, 6.2, 6.2, 7.5, 7.5, 8.9];
export const GOLPES = caidas.map((t, i) => ({ t, x: CIRCULOS[i][0], z: CIRCULOS[i][2], fuerza: [.8, .7, .8, .6, .9, 1.2, 1.8][i] }));

const hacia = ([x, , z], [a, , b], giro = 0) => { let g = Math.atan2(a - x, b - z) - giro; while (g > Math.PI) g -= 2 * Math.PI; while (g < -Math.PI) g += 2 * Math.PI; return g; };
const tope = (g, m) => Math.max(-m, Math.min(m, g));
// cabeza y tronco de cada uno a lo largo de la escena: propias, sus miradas de antes de que gire todo el grupo
const miradas = (i, propias) => {
  const yo = CIRCULOS[i], dr = tope(hacia(yo, [-10, 0, 11]), 1.02), jo = hacia(yo, JORDI), c = tope(dr, .84), r = tope(dr - c, .3), d = i * .012;      // casi a la vez: unas centésimas de diferencia, o parecerían máquinas
  return {
    mira: [...propias, [14.95, ...propias.at(-1).slice(1)], [15, jo * .8, .06], [GIRAN + d, jo * .8, .06], [GIRAN + .24 + d, c, -.16], [17.4, c, -.16], [20, c, -.1], [24, c * .4, 0], [PUESTO + .05, c * .4, 0], [PUESTO + .3, jo * .6, .3], [PUESTO + .9, jo * .8, .1], [25.6 + d * 3, jo * .85, 0], [RODEA - .04, jo * .85, 0], [RODEA, 0, 0], [37, .35, 0], [40, -.3, 0], [FUEGO, 0, 0], [FUEGO + .9, 0, .6], [DING, 0, .6], [DING + .35, 0, -.15]],
    tronco: [[0, 0, 0, 0], [GIRAN + d, 0, 0, 0], [GIRAN + .3 + d, 0, r, 0], [20, 0, r, 0], [24, 0, 0, 0]],
  };
};
// en el anillo cubren el puesto, en guardia. [ángulo desde donde acaba la cámara, metros a Jordi]: los pequeños delante, los demás abiertos, y nadie tapa a nadie ni a Jordi
const FINAL = .75, guardia = [[-.5, 3.2], [1.05, 4.2], [-1.05, 4.2], [-1.5, 5.4], [.5, 3.2], [1.5, 5.4], [1.72, 7]];
const anillo = (i) => { const [a, r] = guardia[i], g = FINAL + a; return [JORDI[0] + Math.sin(g) * r, 0, JORDI[2] + Math.cos(g) * r, FINAL + a * .5]; };
const ruta = (i, propia, alto = 34) => { const s = CIRCULOS[i], t = caidas[i], [x, y, z, g] = anillo(i), u = propia.at(-1); return [[0, s[0], 400, s[2], 0], [t - 1.02, s[0], 400, s[2], 0], [t - .98, s[0], alto, s[2], 0], [t, ...s, 0, 'cae'], ...propia, [RODEA - .034, ...(u ? u.slice(1, 5) : [...s, 0])], [RODEA, x, y, z, g]]; };
const cubre = (de, a) => [[FUEGO + .5, ...de], [FUEGO + 1.3, ...a], [DING, ...a], [DING + .3, 0, 0, 0]];
const agacha = (t, k, dura, mas = []) => [[t - .03, 0], [t + .07, k], [t + dura, 0], ...mas, [RODEA - .04, 0], [RODEA, .3], [35, .42], [38, .36], [41, .44], [FUEGO + .4, .4], [FUEGO + 1.2, .95], [DING, .95], [DING + .35, 0]];

const persona = (i, d) => { const m = miradas(i, d.mira || [[0, 0, 0]]); return { ...d, talla: (d.talla || 1) * GRANDE, cabezon: d.clip === 'fila' || d.clip === 'señala' ? 1 : 1.32, alza: alza.map(([t, k]) => [t, k * (d.clip === 'fila' || d.clip === 'señala' ? .5 : .28)]), ruta: ruta(i, d.ruta || []), agacha: agacha(caidas[i], d.cae || .5, d.levanta || .5, d.agacha), mira: m.mira, huesos: { tronco: m.tronco, ...d.huesos } }; };
const brazos = (l, r, antes = {}) => ({ brazo_L: [...(antes.L || [[0, 0, 0, 0]]), [RODEA - .04, 0, 0, 0], [RODEA, ...l], [39, l[0] + .12, l[1], l[2]], ...cubre(l, [-2.5, 0, -.35])], brazo_R: [...(antes.R || [[0, 0, 0, 0]]), [RODEA - .04, 0, 0, 0], [RODEA, ...r], [39, r[0] - .1, r[1], r[2]], ...cubre(r, [-2.5, 0, .35])] });

export const AMIGOS = [
  persona(0, { quien: 'alex', glb: 'alex-pie.glb', clip: 'escena', cae: .32, levanta: .7,      // cae de pie con la taza llena y le da un sorbo
    hora: [[0, .3], [6.2, 2.4], [8.6, 4.9], [15, 5.6], [24, 5.9], [26, 2.6], [30, 5.2], [RODEA, 5.4], [DUR, 6.6]], huesos: { brazo_L: [[RODEA - .04, 0, 0, 0], [RODEA, -1.1, 0, .3], [FUEGO, -1.1, 0, .3], [FUEGO + 1, -2.3, 0, -.3], [DING, -2.3, 0, -.3], [DING + .3, 0, 0, 0]] } }),
  persona(1, { quien: 'pol', glb: 'pol-cubos.glb', clip: 'fila', talla: .97, cae: .5, levanta: .3,      // rebota como en Minecraft y saluda
    ruta: [[4.98, ...CIRCULOS[1], 0], [5.42, ...CIRCULOS[1], 0, 'salto', .7]], hora: [[0, 0], [5.4, .9], [9.9, 5.4], [15, 6.8], [24, 0], [28, 4], [DUR, 6.5]], huesos: brazos([-1.35, 0, -.2], [-1.6, 0, .2]) }),
  persona(2, { quien: 'joan', glb: 'joan-cubos.glb', clip: 'fila', talla: 1.02, cae: .9, levanta: .9,      // con el pico al hombro; se queda dormido de pie hasta que Ana insiste
    hora: [[0, 3.2], [6.2, 3.2], [7.1, 3.5], [9.6, 6.3], [10, 6.4], [14.9, 3.15], [17.5, 3.3], [24, 3.15], [28, 3.4], [RODEA, 3.15], [DUR, 3.4]], mira: [[0, 0, 0], [8.2, 0, 0], [8.5, .8, 0], [9.4, .8, 0], [10, 0, 0]], huesos: brazos([-1.2, 0, .1], [-2.2, 0, -.2]) }),
  persona(3, { quien: 'ana', glb: 'ana-cubos.glb', clip: 'señala', talla: .94, cae: .5, levanta: .35,      // le señala el suelo a Joan: ahí
    ruta: [[6.6, ...CIRCULOS[3], 0], [7, ...CIRCULOS[3], -.95], [9, ...CIRCULOS[3], -.95], [9.6, ...CIRCULOS[3], 0]], hora: [[0, 0], [6.8, 0], [9.6, 2.7], [15, 2.95], [24, 2.9], [28, 2.95], [RODEA, .4], [35.4, 3], [35.44, 0], [38.4, 3], [DUR, 3]], huesos: brazos([-1.2, 0, .1], [-.7, 0, 0]) }),
  persona(4, { quien: 'alvaro', glb: 'alvaro-pie.glb', clip: 'escena', talla: 1.02, cae: .75, levanta: 1.1,      // cae como si siguiera en la moto: los brazos al manillar que ya no está
    hora: [[0, .2], [8.6, 1.3], [10, 3.4], [15, 5.5], [24, 5.6], [DUR, 6.8]], huesos: brazos([-1.25, 0, -.15], [-1.45, 0, .15], { L: [[0, -1.15, 0, .1], [8.3, -1.15, 0, .1], [8.8, 0, 0, 0]], R: [[0, -1.15, 0, -.1], [8.3, -1.15, 0, -.1], [8.8, 0, 0, 0]] }) }),
  persona(5, { quien: 'mati', glb: 'mati.glb', clip: 'escena5', lleva: (n) => /^Mati (cuerpo|ropa|lentes)$/.test(n.name), talla: 1.05, cae: .5, levanta: .6,      // aterriza ya posando
    hora: [[0, 5.7], [7.5, 5.75], [DUR, 7.5]] }),
  persona(6, { quien: 'lucas', glb: 'lucas-orbita.glb', clip: 'escena', flota: true, cae: 1.0, levanta: 1.0,      // desde la órbita: el último y el más fuerte. Se levanta y ve que a su lado no hay nadie
    hora: [[0, .3], [8.9, 1.4], [12, 3], [DUR, 3]], mira: [[0, 0, 0], [9, 0, .4], [9.7, 0, .1], [10.5, 0, 0], [10.8, 1.15, .12], [13.4, 1.15, .12], [13.9, 0, 0]],
    ruta: [[PUESTO - .05, ...CIRCULOS[6], 0], [PUESTO + .3, 4.75, 0, CIRCULOS[6][2] + .2, .35, 'salto', .35]], huesos: brazos([-1.3, 0, .35], [-1.3, 0, -.35]) }),
];

// la cámara, como en una partida: desde arriba, en diagonal y siempre hacia el mismo lado. [segundo, a dónde mira (x, y, z), a cuántos metros, picado en grados, campo de visión, rumbo en radianes]
export const PLANOS = [
  { toma: 'partida', de: 0, claves: [[0, 0, .6, 7.4, 21.5, 44, 30]] },
  { toma: 'giran', de: 15, claves: [[15, -3.4, 1.4, 7, 26, 38, 30]] },
  { toma: 'miran', de: 24, claves: [[24, .4, .8, 7.4, 22, 44, 30]] },
  { toma: 'anillo', de: RODEA, claves: [[RODEA, JORDI[0], .9, JORDI[2] - .2, 22, 46, 30, -.55], [BAJA, JORDI[0], .9, JORDI[2] - .2, 22, 46, 30, -.55], [FUEGO, JORDI[0], 2.5, JORDI[2], 13, 5, 36, FINAL]] },
];
