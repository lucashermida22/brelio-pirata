// Quién llega, cuándo y cómo. Un solo reloj para los cuatro apartados del guion (storyboard/la-llamada-de-la-arenita.md):
//   arena 0 a 23 · con todo 23 a 37,3 · puesto 37,3 a 50,1 · anillo 50,1 a 65,1. Jordi y su puesto, en el centro; el portal, al fondo (-Z); la cámara, en +Z.
//   ruta: [segundo, x, y, z, giro, 'salto' | 'cae' | 'frena', altura del salto];  hora: [segundo, segundo de su clip];  lo demás, en cuerpo.js
import { PUESTOS, KEBAB, altura } from '../sitios.js';

export const DUR = 65.1, FPS = 30;
export const ACTOS = { arena: 0, contodo: 23, puesto: 37.3, anillo: 50.1 };
const TAU = Math.PI * 2;
const recto = (g) => { while (g > Math.PI) g -= TAU; while (g < -Math.PI) g += TAU; return g; }, tope = (g, m) => Math.max(-m, Math.min(m, g));
export const CIRCULOS = PUESTOS.map(({ pos: [x, , z] }) => [x, altura(x, z), z]);
// cada equipo en su cuña: Alex y Pol, Joan y Ana, Álvaro y Mati, Lucas y el hueco de Jordi
const CENTRO = PUESTOS.map((p) => recto(p.giro));      // hacia dónde está el puesto, visto desde cada sitio
export const GIROS = CENTRO.map((g) => g * .55);      // el cuerpo, a medio camino entre el puesto y la cámara: así se les ve la cara, y se nota cuando miran los siete al centro
const PORTAL = 4.8, CAE = 5.7, ABRE = 6.7, GIRAN = 18.3, PRENDE = 37.7, RECULAN = 40.3, TOPAN = 42.3, BARRA = 42.8, SI = 45.4, RODEA = 50.1, VUELTA = 50.7, BAJA = 53.1, FUEGO = 60.1, HUMO = 62.6, DING = 63.6;
export const CORTES = [18, 23, 37.3, RECULAN, BARRA, RODEA, HUMO];      // cambios de plano: aquí nadie se desliza de un sitio a otro

// vistos desde arriba: más grandes, con la cabeza gorda y la cara levantada hacia la cámara
const CUBOS = 1.5, GENTE = 1.85, alza = [[0, 1], [BARRA - .04, 1], [BARRA, .75], [RODEA - .04, .75], [RODEA, 1], [BAJA, 1], [BAJA + 3.5, 0]];
// Sale rodando por el portal del fondo, echando humo, y se para contra el puesto por detrás. Se sienta, se sacude, abre la garra con las cartas y ya no se mueve de ahí: baja el cuello por encima de Jordi hasta el mostrador.
//   alto: [segundo, metros sin agrandar del origen del clip al suelo]: 3,45 sentado.  vuelta: [segundo, cabeceo, alabeo].  cuello: [segundo, cuánto se agacha, cuánto vuelve a levantar la cara, a los lados]
//   en tramos, ritmo: [segundos desde que empieza, segundo del clip]
const DETRAS = [0, 0, -11.4], LADO = [6.6, 0, -7, -.45], ASOMA = [6.7, -.3, -3, -.75];      // asoma la cabeza por un lado del puesto: por detrás la tapa el cartel. LADO, desde la barra: las cámaras bajas tampoco la verían detrás
export const DRAGON = {
  talla: 1,
  ruta: [[0, 0, -30, -44, 0], [PORTAL - .1, 0, -30, -44, 0], [PORTAL, 0, 0, -20.5, 0], [CAE, 0, .3, DETRAS[2] + 1, 0], [CAE + .3, ...DETRAS, 0, 'frena'], [22.96, ...DETRAS, 0], [23, ...ASOMA], [37.26, ...ASOMA], [37.3, ...DETRAS, 0], [BARRA - .04, ...DETRAS, 0], [BARRA, ...LADO]],
  alto: [[0, 3.3], [CAE, 3.3], [CAE + .3, 3.45]],
  vuelta: [[0, -TAU * 2, 0], [PORTAL, -TAU * 2, 0], [CAE, .12, 0], [CAE + .12, -.3, 0], [6.1, .05, 0], [6.2, 0, 0], [6.28, 0, .1], [6.36, 0, -.12], [6.44, 0, .1], [6.52, 0, -.05], [6.6, 0, 0]],
  cuello: [[0, 1.2, 0], [CAE, 1, 0], [6, .3, 0], [6.2, .1, .1, 0], [6.28, .1, .1, .5], [6.36, .1, .1, -.5], [6.44, .1, .1, .45], [6.55, .15, .1, -.2], [6.8, .4, .3, 0], [12, .4, .3, 0], [13, .25, .3, 0], [22.9, .25, .3, 0], [23, .5, .4, 0], [25.2, 1.35, .75, 0], [28.5, 1.4, .75, 0], [30.3, 1.3, .6, 0], [30.7, 1.2, .45, 0], [34.8, 1.2, .45, 0], [35.6, 1.1, .2, .1], [37.2, 1.1, .2, .1], [37.3, .7, .5, 0], [RODEA, .5, .4, 0], [BAJA + 1, .3, .1, 0], [59, .3, .1, 0], [61, .8, .5, 0]],
  tramos: [{ clip: 'sentado', desde: 0 }, { clip: 'garra', desde: 6.4, ritmo: [[0, 0], [.9, 1.3], [5.6, 1.75], [6.8, 3]] }, { clip: 'sentado', desde: 13.2 }, { clip: 'sentado', desde: 18.7 }, { clip: 'garra', desde: 25.6, ritmo: [[0, 0], [1.2, 1.3], [2, 1.5], [3.2, 3]] }, { clip: 'sentado', desde: 28.8 }, { clip: 'confuso', desde: 34.6 }, { clip: 'sentado', desde: 37.3 }, { clip: 'sentado', desde: 42.8 }, { clip: 'sentado', desde: 48.3 }, { clip: 'ruge', desde: 53.8 }, { clip: 'sentado', desde: 58.8 }],
};
const COGE = .2, caidas = [7.9, 7.9, 9.2, 9.2, 10.5, 10.5, 11.9];      // cuándo pisa cada uno
export const GOLPES = caidas.map((t, i) => ({ t, x: CIRCULOS[i][0], z: CIRCULOS[i][2], fuerza: [.8, .7, .8, .6, .9, 1.2, 1.8][i] })).concat({ t: CAE, x: DETRAS[0], z: DETRAS[2] + 2, fuerza: 4 });
// las cartas: salen de la garra y cada uno coge la suya en el aire, al salir de su círculo. Se la queda en la mano hasta el corte al mostrador. El color, el de su carta en el guion
export const CARTAS = [['ALEX', 'plata'], ['POL', 'oro'], ['JOAN', 'plata'], ['ANA', 'oro'], ['ÁLVARO', 'oro'], ['MATI', 'prisma'], ['LUCAS', 'oro']].map(([nombre, color], i) => ({ nombre, color, abre: ABRE + i * .04, sale: caidas[i] - 1.15 - (i % 2) * .08, llega: caidas[i] - COGE, fuera: ACTOS.contodo - .02 }));
// el brazo que la coge: arriba a por ella, y luego la enseña junto al hombro. Con la derecha, si no dice otra cosa su `mano`: Alex lleva el café, y Pol taparía la de Alex
const coge = (i, mano) => { const t = caidas[i], sube = [[t - .5, 0], [t - .36, 1]], fin = [[ACTOS.contodo - .02, 1], [ACTOS.contodo, 0]], K = (alto, bajo) => [...sube.map((k) => [...k, ...alto]), [t + .45, 1, ...alto], [t + 1, 1, ...bajo], ...fin.map((k) => [...k, ...bajo])]; return { mano, brazo: K([.45, .8, .4], [.75, -.45, .5]), antebrazo: K([.2, .95, .2], [.35, .85, .4]) }; };
// lo que luce cada círculo: flojo al principio, fuerte cuando sale alguien; el de Jordi late
export const luces = (t) => CIRCULOS.map((_, i) => (i === 7 ? (t < 13 ? .3 : .75 + .45 * Math.sin(t * 3.1)) : t < caidas[i] - .5 ? .3 : .55 + 1.6 * Math.exp(-Math.max(0, t - caidas[i]) * 2.5)));

// cabeza de cada uno a lo largo de la escena: propias, sus miradas de antes de que gire todo el grupo
const miradas = (i, propias) => {
  const c = tope(recto(CENTRO[i] - GIROS[i]), 1.1), d = i * .012, si = [0, 1, 2].flatMap((k) => [[SI + d * 6 + k * .36, 0, .05], [SI + d * 6 + k * .36 + .18, 0, .42]]);      // casi a la vez: unas centésimas de diferencia, o parecerían máquinas
  return [...propias, [17.95, ...propias.at(-1).slice(1)], [18, 0, 0], [GIRAN + d, 0, 0], [GIRAN + .24 + d, c, .1], [37.2, c, .1], [RECULAN, 0, 0], [BARRA, 0, .05], ...si, [SI + 1.3 + d * 6, 0, .05], [RODEA, 0, 0], ...(i === 6 ? [[VUELTA + .5, 0, 0], [VUELTA + .8, -1, .1], [BAJA + .2, -1, .1], [BAJA + .8, 0, 0]] : []), [54.4, 0, 0], [55.5, .35, 0], [58, -.3, 0], [FUEGO, 0, 0], [FUEGO + .9, 0, .6], [DING, 0, .6], [DING + .35, 0, -.15]];
};
const en = (a, r) => { const x = Math.sin(a) * r, z = Math.cos(a) * r; return [x, altura(x, z), z]; };
// el fuego los empuja de espaldas hasta el mostrador; luego se vuelven hacia él, repartidos a los dos lados para no tapar a Jordi. [x, z]
const barra = [[-5.1, -.9], [-7.2, -.5], [-4.7, 2.7], [-6.6, 2.4], [6, 2.5], [5.2, -.9], [8.4, .3]];
// en el anillo cubren el puesto, en guardia, vistos desde donde acaba la cámara. [metros a la derecha, metros hacia ella]: los pequeños delante, los demás abiertos, y nadie tapa a nadie ni a Jordi
const FINAL = .35, guardia = [[-7.2, .8], [-5.5, 2.8], [-3.6, 4.8], [2.8, 5], [4.8, 3.5], [6.5, 1.8], [8.2, .2]];
const ruta = (i, propia) => {
  const s = CIRCULOS[i], g0 = GIROS[i], t = caidas[i], u = propia.at(-1), casa = Math.atan2(s[0], s[2]), [bx, bz] = barra[i], b = [bx, altura(bx, bz), bz], ab = Math.atan2(bx, bz + .2), [gx, gz] = guardia[i], g = FINAL + Math.atan2(gx, gz), r = Math.hypot(gx, gz), mira = FINAL + gx * .015;
  return [[0, s[0], -14, s[2], g0], [t - .5, s[0], -14, s[2], g0], [t - .48, s[0], s[1] - 4.4, s[2], g0], [t - .24, s[0], s[1] + 1.4, s[2], g0, 'sube'], [t, ...s, g0, 'cae'], ...propia, [RECULAN - .034, ...(u ? u.slice(1, 5) : [...s, g0])],
    [RECULAN, ...en(casa, 10), casa], [TOPAN, ...b, ab], [BARRA - .034, ...b, ab], [BARRA, ...b, recto(ab + Math.PI) * .6], [RODEA - .034, ...b, recto(ab + Math.PI) * .6],
    [RODEA, ...en(g, r), mira + Math.PI], [VUELTA, ...en(g, r), mira + Math.PI], [VUELTA + .35, ...en(g, r), mira]];
};
const cubre = (de, a) => [[FUEGO + .5, ...de], [FUEGO + 1.3, ...a], [DING, ...a], [DING + .3, 0, 0, 0]];
const agacha = (t, k, dura, mas = []) => [[t - .03, 0], [t + .07, k], [t + dura, 0], ...mas, [TOPAN - .05, 0], [TOPAN + .08, .35], [BARRA - .04, .2], [BARRA, 0], [RODEA - .04, 0], [RODEA, .1], [VUELTA + .35, .3], [54, .42], [57, .36], [59.5, .44], [FUEGO + .4, .4], [FUEGO + 1.2, .95], [DING, .95], [DING + .35, 0]];

const persona = (i, d) => { const cubo = /cubos/.test(d.glb); return { ...d, esta: caidas[i], coge: coge(i, d.mano || 'R'), talla: (d.talla || 1) * (cubo ? CUBOS : GENTE), cabezon: d.cabezon || (cubo ? 1 : 1.8), alza: alza.map(([t, k]) => [t, k * (cubo ? .72 : .5)]), ruta: ruta(i, d.ruta || []), agacha: agacha(caidas[i], d.cae || .5, d.levanta || .5, d.agacha), mira: miradas(i, d.mira || [[0, 0, 0]]) }; };
const brazos = (l, r, antes = {}) => ({ brazo_L: [...(antes.L || [[0, 0, 0, 0]]), [VUELTA, 0, 0, 0], [VUELTA + .35, ...l], [57, l[0] + .12, l[1], l[2]], ...cubre(l, [-2.5, 0, -.35])], brazo_R: [...(antes.R || [[0, 0, 0, 0]]), [VUELTA, 0, 0, 0], [VUELTA + .35, ...r], [57, r[0] - .1, r[1], r[2]], ...cubre(r, [-2.5, 0, .35])] });

const corta = (de, a) => Array.from({ length: Math.ceil((a - de) / 2.5) }, (_, i) => ({ clip: 'escena', desde: de + i * 2.5 }));      // su clip de cortar, en bucle. Empieza en el segundo .8, donde lo deja el kebab realista
export const AMIGOS = [
  persona(0, { quien: 'alex', mano: 'L', glb: 'alex-pie.glb', clip: 'escena', cae: .32, levanta: .7,      // cae de pie con la taza llena y le da un sorbo
    hora: [[0, .3], [9.2, 2.4], [11.6, 4.9], [18, 5.6], [40.3, 5.9], [42.53, 2.6], [46.98, 5.2], [RODEA, 5.4], [DUR, 6.6]], huesos: { brazo_L: [[VUELTA, 0, 0, 0], [VUELTA + .35, -1.1, 0, .3], [FUEGO, -1.1, 0, .3], [FUEGO + 1, -2.3, 0, -.3], [DING, -2.3, 0, -.3], [DING + .3, 0, 0, 0]] } }),
  persona(1, { quien: 'pol', mano: 'L', glb: 'pol-cubos.glb', clip: 'fila', talla: .97, cae: .5, levanta: .3,      // rebota como en Minecraft y saluda
    ruta: [[7.98, ...CIRCULOS[1], GIROS[1]], [8.42, ...CIRCULOS[1], GIROS[1], 'salto', .7]], hora: [[0, 0], [8.4, .9], [12.9, 5.4], [18, 6.8], [40.3, 0], [44.75, 4], [DUR, 6.5]], huesos: brazos([-1.35, 0, -.2], [-1.6, 0, .2]) }),
  persona(2, { quien: 'joan', glb: 'joan-cubos.glb', clip: 'fila', talla: 1.02, cae: .9, levanta: .9,      // con el pico al hombro; se queda dormido de pie hasta que Ana insiste
    hora: [[0, 3.2], [9.2, 3.2], [10.1, 3.5], [12.6, 6.3], [13, 6.4], [17.9, 3.15], [20.5, 3.3], [40.3, 3.15], [44.75, 3.4], [RODEA, 3.15], [DUR, 3.4]], mira: [[0, 0, 0], [11.2, 0, 0], [11.5, .8, 0], [12.4, .8, 0], [13, 0, 0]], huesos: brazos([-1.2, 0, .1], [-2.2, 0, -.2]) }),
  persona(3, { quien: 'ana', glb: 'ana-cubos.glb', clip: 'señala', talla: .94, cae: .5, levanta: .35,      // le señala el suelo a Joan: ahí
    ruta: [[9.6, ...CIRCULOS[3], GIROS[3]], [10, ...CIRCULOS[3], GIROS[3] - .8], [12, ...CIRCULOS[3], GIROS[3] - .8], [12.6, ...CIRCULOS[3], GIROS[3]]], hora: [[0, 0], [9.8, 0], [12.6, 2.7], [18, 2.95], [40.3, 2.9], [44.75, 2.95], [RODEA, .4], [52.7, 3], [52.74, 0], [55.7, 3], [DUR, 3]], huesos: brazos([-1.2, 0, .1], [-.7, 0, 0]) }),
  persona(4, { quien: 'alvaro', glb: 'alvaro-pie.glb', clip: 'escena', talla: 1.02, cae: .75, levanta: 1.1,      // cae como si siguiera en la moto: los brazos al manillar que ya no está
    hora: [[0, .2], [11.6, 1.3], [13, 3.4], [18, 5.5], [40.3, 5.6], [DUR, 6.8]], huesos: brazos([-1.25, 0, -.15], [-1.45, 0, .15], { L: [[0, -1.15, 0, .1], [11.3, -1.15, 0, .1], [11.8, 0, 0, 0]], R: [[0, -1.15, 0, -.1], [11.3, -1.15, 0, -.1], [11.8, 0, 0, 0]] }) }),
  persona(5, { quien: 'mati', glb: 'mati.glb', clip: 'escena5', lleva: (n) => /^Mati (cuerpo|ropa|lentes)$/.test(n.name), talla: 1.05, cae: .5, levanta: .6,      // aterriza ya posando
    hora: [[0, 5.7], [10.5, 5.75], [DUR, 7.5]] }),
  persona(6, { quien: 'lucas', glb: 'lucas-orbita.glb', clip: 'escena', flota: true, cabezon: 2, cae: 1.0, levanta: 1.0,      // el último y el más fuerte. Se levanta y ve que a su lado no hay nadie
    hora: [[0, .3], [11.9, 1.4], [15, 3], [DUR, 3]], mira: [[0, 0, 0], [12, 0, .4], [12.7, 0, .1], [13.5, 0, 0], [13.8, 1.15, .12], [16.4, 1.15, .12], [16.9, 0, 0]],
    huesos: brazos([-1.3, 0, .35], [-1.3, 0, -.35]) }),
  // Jordi no viene de ninguna carta: está en su puesto desde el principio, cortando. Solo para para decir que no puede y, al final, «¿Con todo?». Desde arriba, más cabezón y con la cara levantada; de cerca, como es
  { quien: 'jordi', glb: '../jordi/jordi.glb', talla: KEBAB.talla, esta: SI + .5, funde: .2, ruta: [0, DUR].map((t) => [t, ...KEBAB.pos, KEBAB.giro]), mira: [[0, 0, 0, 0]],
    tramos: [...corta(-.8, 28.5), { clip: 'no-puc', desde: 28.5 }, ...corta(37.3, BARRA), { clip: 'con-todo', desde: BARRA }, ...corta(RODEA, DUR)],
    cabezon: [[.4, 1], [1.7, 1.7], [21, 1.7], [22.6, 1], [40.26, 1], [RECULAN, 1.7], [42.76, 1.7], [BARRA, 1.3], [50.06, 1.3], [RODEA, 1.7], [BAJA, 1.7], [BAJA + 4, 1.3]],
    alza: [[.4, 0], [1.7, .75], [21, .75], [22.6, 0], [40.26, 0], [RECULAN, .75], [42.76, .75], [BARRA, .25], [50.06, .25], [RODEA, .75], [BAJA, .75], [BAJA + 4, .1]] },
];

// lo que arde: el anillo prende pegado al muro, se come las cuñas, espera al borde del centro y se les echa encima. Para zonaArena({ anillo, cunas })
export const anillo = (t) => {
  const u = (a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); }, cierra = u(RECULAN - .6, TOPAN + .1), e = u(FUEGO, HUMO - .5);
  return t < PRENDE || t > HUMO - .4 ? null : { x: 0, z: 0, radio: 20 - 10.2 * cierra - .8 * e, alto: 3.4 - 1.5 * u(RODEA, RODEA + .5) + 2.9 * e, arde: Math.min(1, (HUMO - .4 - t) / .12), prende: Math.max(.001, u(PRENDE, PRENDE + 1.2)), grueso: .9 };
};
export const cunas = (t) => { const l = luces(t); return [0, 2, 4, 6].map((i) => Math.min(1, l[i] + l[i + 1]) * Math.min(1, Math.max(0, (TOPAN - .4 - t) / .6))).concat(0, 0, 0, 0); };

// la cámara, como en una partida: desde arriba, en diagonal y siempre hacia el mismo lado. [segundo, a dónde mira (x, y, z), a cuántos metros, picado en grados, campo de visión, rumbo en radianes]
export const PLANOS = [
  { toma: 'partida', de: 0, claves: [[0, -.556, 2.848, -.75, 5.14, 4.57, 43, .008], [2, 0, 0, -2.9, 63, 50, 30]] },
  { toma: 'giran', de: 18, claves: [[18, 0, .5, -4.4, 52, 44, 30], [20.6, 0, .5, -4.4, 52, 44, 30], [23, .3, 2.6, -.7, 10, 12, 34]] },
  { toma: 'contodo', de: 23, claves: [[23, .3, 2.8, -.7, 7.6, 5, 43], [26, .3, 2.75, -.7, 7, 5, 43]] },
  { toma: 'prende', de: 37.3, claves: [[37.3, -.3, 2.9, -.7, 9, 6, 43]] },
  { toma: 'reculan', de: RECULAN, claves: [[RECULAN, 0, 0, -2.2, 50, 52, 30]] },
  { toma: 'barra', de: BARRA, claves: [[BARRA, 0, 2.2, 0, 18.5, 22, 32]] },
  { toma: 'anillo', de: RODEA, claves: [[RODEA, 0, .9, -1, 32, 50, 30, -.6], [BAJA, 0, .9, -1, 32, 50, 30, -.6], [FUEGO, 0, 2.9, 0, 15.2, 6, 42, FINAL]] },
  { toma: 'humo', de: HUMO, claves: [[HUMO, 0, 2.7, 0, 13.5, 5, 42, FINAL]] },
];
