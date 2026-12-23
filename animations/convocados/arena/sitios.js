// Medidas de la arena, en metros. El centro del ruedo es el origen; la cámara de apertura mira de +z a -z, con el sol detrás del dragón.
export const RUEDO = [39, 31];                     // medios ejes del suelo de arena
export const SOL = [0.55, 0.285, -0.82];           // hacia el sol
export const SOL_PARTIDA = [-0.52, 0.80, 0.30];     // en la partida: de arriba a la izquierda, como en los dibujos
export const RADIO = 0.8;
// Ocho marcas, de dos en dos, de izquierda a derecha. giro: hacia dónde mira quien esté dentro (0 mira a +z; así miran al dragón)
export const QUIEN = ['alex', 'pol', 'joan', 'ana', 'alvaro', 'mati', 'lucas', 'jordi'];
export const CIRCULOS = [-7.2, -5.4, -3, -1.2, 1.2, 3, 5.4, 7.2].map((x, i) => ({ quien: QUIEN[i], pos: [x, 0, 7 + 2 * (x / 9.8) ** 2], giro: Math.PI }));
export const VACIO = 7;
export const DRAGON = { pos: [2, 0, -13], giro: 0, talla: 1.6 };
export const FOCO = { pos: [1, 2.5, -2], radio: 21, fondo: 50 };      // lo que abarca el mapa de sombra de lo que se mueve

// ---------- La partida: recinto redondo en nueve sectores de 40°. Uno, al fondo (-z), es el portal; los otros ocho, las cuñas, alrededor de un centro hundido
// Cuñas: 0 Alex y Pol, 1 Joan y Ana, 2 Álvaro y Mati, 3 Lucas y su hueco, las cuatro de arriba, para verles la cara; 4 a 7, las de abajo, vacías. ANGULO, desde +z hacia +x
const G = Math.PI / 180;
// El centro, con dos escaleras en abanico que bajan desde la pasarela del portal hasta el rellano de delante; dentro, el foso. escalera: de qué ángulo a qué ángulo bajan, contados desde el portal
export const PLANTA = { centro: 4, borde: 6, muro: 22, hondo: 0.72, foso: 2.6, peldanos: 11, escalera: [32 * G, 112 * G], portal: { z: -20.4, ancho: 6.4, alto: 8.6 } };
export const ANGULO = [-100, -140, 140, 100, -60, -20, 20, 60].map((a) => a * G);
const pareja = (c, lado, r = 16.2, sep = 1.55) => { const a = ANGULO[c]; return [Math.sin(a) * r + Math.cos(a) * sep * lado, 0, Math.cos(a) * r - Math.sin(a) * sep * lado]; };
/** Dónde va cada uno, en el orden de QUIEN. giro: mirando al centro. El último es el hueco de Jordi, junto a Lucas */
export const PUESTOS = QUIEN.map((quien, i) => { const c = i >> 1, pos = pareja(c, (i & 1 ? 1 : -1) * (c < 2 ? -1 : 1) * (c === 3 ? -1 : 1)); return { quien, pos, giro: Math.atan2(-pos[0], -pos[2]) }; });
/** El puesto de kebab, sobre su tarima, con Jordi dentro mirando a +z: los dos GLB comparten origen, que es pos. talla: lo que crecen.
 *  mostrador, en metros de la arena: de izq a der, de detras a delante, y a qué altura queda la tabla */
export const KEBAB = { pos: [-0.72, 0.37 - PLANTA.hondo, -0.75], giro: 0, talla: 2.05, mostrador: { izq: -3.69, der: 3.69, detras: -2.02, delante: 2.02, alto: 1.54 } };
/** Un punto medido junto al puesto de verdad, llevado a la arena: con él una cámara encuadra igual los dos y el corte casa */
export const desdeKebab = ([x, y, z]) => [x, y, z].map((v, i) => v * KEBAB.talla + KEBAB.pos[i]);
/** Altura del suelo: en el centro, baja por las escaleras de abanico, una a cada lado */
export const peldano = (g) => Math.min(PLANTA.peldanos, Math.max(0, Math.ceil(((g - PLANTA.escalera[0]) / (PLANTA.escalera[1] - PLANTA.escalera[0])) * PLANTA.peldanos)));
export const altura = (x, z) => { const { centro, borde, hondo, peldanos } = PLANTA, r = Math.hypot(x, z); return r >= borde ? 0 : r <= centro ? -hondo : (-hondo * peldano(Math.atan2(Math.abs(x), -z))) / peldanos + 0; };
export const CRISTALES = [0, 40, 80, 120, -40, -80, -120].map((a) => a * G);
// el humo rojo que sale del portal y se arrastra por la pasarela: x, z, tamaño
export const HUMOS = [[-3.6, -18.6, 2.6], [3.6, -18.6, 2.6], [0, -18.9, 3.2], [-2, -17.2, 2.5], [2.1, -17, 2.5], [0, -15.6, 2.2], [-4.6, -16.6, 1.9], [4.6, -16.8, 1.9]];
