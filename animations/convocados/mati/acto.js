// Escena 5 de «Convocados»: Mati. Todo sale de s, los segundos de la escena (0 a 10).
// Sin dependencias y sin motor: lo usan la página de prueba, el horno del GLB (tools/hornea.mjs) y el montaje del tráiler.
//   Metros, Y arriba. Mati está en el origen y su frente es +Z. El Stand sale detrás, en ESTANTE.
export const DURA = 10;
// los cuatro planos, con sus tres cortes secos
export const PLANO = { carta: 0, careta: 3.4, stand: 5.3, frase: 7.6 };
// lo que se oye o se ve en un instante exacto
export const MARCA = { anime: .35, caza: 2, mira: 2.55, coge: 3.62, arranca: 4, stand: 5.5, entero: 6.5, frase: 8, ofrece: 8.95, rompe: 9.6 };
export const ESTANTE = { pos: [0, -.35, -3.6], talla: 3.4 };
// El dragón, que asoma por detrás de la azotea con el Stand: dónde acaba, desde cuánto más abajo sube, mirada (radianes), talla y trozo del movimiento
export const DRAGON = { pos: [2.9, 4.5, -27], sube: 33, mira: .2, talla: 3.15, sale: 5.62, llega: 6.75, clip: [.15, 2.75], desfase: -5.0 };
// un segundo de cada plano y uno de la rotura: pintarlos una vez antes de empezar evita el parón de la primera vez que sale cada cosa
export const CALIENTA = [.2, 2.02, 2.8, 4.02, 4.6, 5.36, 6.9, 8.5, 9.8];
export const FRASE = '«Llegáis tarde.»';

export const pinza = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const suave = (a, b, x) => { const k = pinza((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const mez = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => mez(v, b[i], k)) : a + (b - a) * k);
const golpe = (s, t, d = 9) => (s < t ? 0 : Math.exp(-(s - t) * d));

export function plano(s) { return s < PLANO.careta ? 'carta' : s < PLANO.stand ? 'careta' : s < PLANO.frase ? 'stand' : 'frase'; }

// Tomas: cada una empieza en `t` con corte seco y va de `de` a `a`; `k` es por dónde va, 0…1. Cámara: { pos, target, fov (vertical, grados), giro (alabeo, radianes) }
// La carta vuela hacia la mano: cuánto lleva recorrido (0…1). La toma 2 viaja con ella
export const vuelo = (s) => { const u = pinza(s / (MARCA.caza - .02)); return .30 * u + .70 * u ** 3; };
const frena = (a, b, s) => 1 - (1 - pinza((s - a) / (b - a))) ** 3, va = (x, y, z, tx, ty, tz, fov, giro) => ({ pos: [x, y, z], target: [tx, ty, tz], fov, giro });
const TOMAS = [
  // la azotea, desde el suelo: la luna, y Mati de espaldas
  { t: 0, de: va(1.75, .34, 6.4, .10, 1.55, 0, 31, .02), a: va(1.25, .42, 5.3, .06, 1.50, 0, 31, -.01), k: (s) => suave(-.3, 1.7, s) },
  // pegados a la carta, que gira entre las gotas paradas
  { t: 1.3, de: va(1.80, 1.74, 4.15, 1.36, 1.72, 2.6, 36, .16), a: va(1.27, 1.97, 2.42, .60, 1.80, .6, 40, -.06), k: (s) => (vuelo(s) - .394) / .326 },
  // la caza al vuelo, y mira por encima del hombro
  { t: 1.72, de: va(.10, 1.02, 3.8, .10, 1.46, 0, 33, .07), a: va(1.28, 1.60, 1.72, .17, 1.71, .03, 28, -.06), k: (s) => .18 * frena(1.72, 2.05, s) + .82 * suave(2.15, 3.3, s) },
  // la mano en la careta
  { t: PLANO.careta, de: va(-.38, 1.50, 1.75, .07, 1.70, 0, 27, .12), a: va(-.30, 1.52, 1.45, .07, 1.72, 0, 27, .09), k: (s) => suave(3.3, 4, s) },
  // el tirón echa la cámara atrás
  { t: MARCA.arranca + 4 / 30, de: va(-.46, 1.38, 1.95, .10, 1.62, 0, 30, .16), a: va(-.70, 1.28, 2.95, .12, 1.56, 0, 30, .07), k: (s) => frena(4.13, 4.72, s) },
  // los ojos encendidos
  { t: 4.72, de: va(.10, 1.70, 1.25, .02, 1.745, 0, 19, -.10), a: va(.04, 1.70, 1.02, .02, 1.745, 0, 19, -.05), k: (s) => suave(4.6, 5.4, s) },
  { t: PLANO.stand, de: va(.95, .16, 2.7, .0, 1.45, 0, 56, -.12), a: va(.62, .10, 3.15, .05, 2.75, -3.6, 64, -.04), k: (s) => .85 * suave(PLANO.stand, 6.35, s) + .15 * frena(6.45, 7.6, s) },
  { t: PLANO.frase, de: va(.62, 1.50, 2.05, -.02, 1.64, 0, 27, -.09), a: va(.42, 1.60, 1.66, -.05, 1.67, 0, 27, -.03), k: (s) => frena(PLANO.frase, 8.95, s) },
  // y a la carta, hasta que llena la pantalla
  { t: 8.95, de: va(.42, 1.60, 1.66, -.05, 1.67, 0, 27, -.03), a: va(.12, 1.66, 1.36, -.09, 1.70, .4, 25, .05), k: (s) => suave(8.95, 9.55, s) },
];
export const toma = (s) => Math.max(0, TOMAS.findLastIndex((x) => s >= x.t - 1e-4));
export function camara(s) {
  const { de, a, k } = TOMAS[toma(s)], q = k(s), c = Object.fromEntries(Object.keys(de).map((n) => [n, mez(de[n], a[n], q)]));
  const T = .03 * golpe(s, MARCA.caza) + .06 * golpe(s, MARCA.arranca, 7) + .05 * suave(5.4, 5.8, s) * (1 - suave(6.2, 6.5, s)) + .10 * golpe(s, MARCA.entero, 6) + .05 * golpe(s, MARCA.rompe, 5), g = (f, d) => Math.sin(s * f + d) * .6 + Math.sin(s * f * 1.7 + d * 2.3) * .4;
  c.target = c.target.map((v, i) => v + T * g(71 + i * 13, i)); c.fov *= 1 - .10 * golpe(s, MARCA.caza, 6) - .05 * golpe(s, MARCA.arranca, 6) - .07 * golpe(s, MARCA.entero, 5); return c;
}
// para que en pantallas altas o muy anchas quepa lo mismo: el encuadre está pensado para 16:9 o más ancho
export const abre = (fov, aspecto) => (aspecto >= 16 / 9 ? fov : 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.min(2.1, 16 / 9 / aspecto)) * 180 / Math.PI);

// Empieza como una página de manga, a tinta: es lo que deja la transición desde Álvaro. La carta trae el color, que se derrama desde ella. Altos de imagen que lleva pintados; 9, toda
export const color = (s) => (s < MARCA.anime ? -1 : s > MARCA.anime + .85 ? 9 : 2.3 * pinza((s - MARCA.anime) / .85) ** 1.5);

// Colores de Mati: [de, a, mezcla], nombres de PALETAS (paletas.js)
export function paleta(s) {
  if (s < MARCA.arranca + .04) return ['normal', 'noche', .45];
  return ['normal', 'normal', 0];
}
// El fondo pintado de cada momento y su luz. Todo lo que cambia el ambiente de un plano está aquí.
//   pinta: el fichero (assets/fondo-*.webp); gira: hacia dónde mira la pintura respecto a -Z [a la derecha, arriba], radianes; sigue: cuánto acompaña a la cámara (1, pegada a ella)
//   ancho: tangente de medio ancho; mueve: [cómo corren las nubes (1 de lado, 2 hacia fuera, 3 remolino), centro x, y, cuánto, relevos por segundo]
//   sol: hacia la luz; contra: hacia el contraluz, y lo ancho que es (0…1); filo: su color; aire: el color de lo lejano, y cuánto; luz y sombra: con qué se tiñen los colores de Mati; humo: color a la luz
const AMBIENTE = {
  carta: { pinta: 'ciudad', gira: [-.08, .03], sigue: .85, ancho: .66, mueve: [1, .5, .3, .030, .10], sol: [.62, .60, -.42], contra: [.12, .46, -.80, .86], filo: '#bfe0ff', aire: ['#1d2f6b', .16], luz: [.80, .92, 1.22], sombra: [.50, .60, 1.15], humo: '#8fb0ee', brasa: ['#ffd27a', 0] },
  noche: { pinta: 'ciudad', gira: [.06, .02], sigue: .8, ancho: .60, mueve: [1, .5, .3, .030, .10], sol: [-.62, .52, .42], contra: [.55, .30, -.78, .60], filo: '#bfe0ff', aire: ['#1d2f6b', .16], luz: [.80, .92, 1.22], sombra: [.50, .60, 1.15], humo: '#8fb0ee', brasa: ['#ffd27a', 0] },
  careta: { pinta: 'fuego', gira: [.02, .02], sigue: .8, ancho: .60, mueve: [2, .49, .42, .075, .55], sol: [-.60, .50, .52], contra: [.10, .35, -.93, .50], filo: '#ffbe6e', aire: ['#8a3440', .10], luz: [1.14, 1.0, .84], sombra: [.92, .66, .88], humo: '#ffbf7a', brasa: ['#ff9a30', 120] },
  stand: { pinta: 'vortice', gira: [.0, .10], sigue: .92, ancho: 1.18, mueve: [3, .535, .30, .10, .28], sol: [-.46, .74, .50], contra: [.15, .72, -.68, .66], filo: '#ffb057', aire: ['#7a2a44', .30], luz: [1.14, .94, .86], sombra: [.86, .56, .84], humo: '#ff9468', brasa: ['#ff7a28', 180] },
  frase: { pinta: 'alba', gira: [-.02, .07], sigue: .75, ancho: .64, mueve: [1, .5, .3, .035, .12], sol: [.86, .42, .28], contra: [.78, .18, -.60, .46], filo: '#ffd9a0', aire: ['#b46a8c', .08], luz: [1.0, .90, .82], sombra: [.62, .52, .92], humo: '#ffc9a8', brasa: ['#ffc070', 60] },
};
export const ambiente = (s) => { const p = plano(s); return AMBIENTE[p === 'careta' && s < MARCA.arranca + .04 ? 'noche' : p]; };
export const FONDOS = ['ciudad', 'fuego', 'vortice', 'alba'];
// Líneas de velocidad y su centro (mundo)
export const cielo = (s) => { const p = plano(s); return { giro: s * .10, centro: p === 'stand' ? [0, 3.2, -3.6] : [0, 1.7, 0], lineas: Math.max(golpe(s, MARCA.caza, 6) * .6, golpe(s, MARCA.arranca, 4) * .9, p === 'stand' ? .45 * (1 - suave(5.9, 6.5, s)) : 0, golpe(s, MARCA.rompe, 3)) }; };
// Golpes dibujados: [segundo, qué (1 blanco, 2 rojo, 3 negro)…], a 30 dibujos por segundo. Son instantes: fuera de ellos, 0
const GOLPES = [[MARCA.caza, 3], [MARCA.arranca + 1 / 30, 1, 2, 3], [MARCA.entero, 3, 1], [MARCA.rompe, 1, 2]];
export function golpeDibujado(s) { for (const [t, ...q] of GOLPES) { const i = Math.floor((s - t) * 30 + 1e-3); if (i >= 0 && i < q.length) return q[i]; } return 0; }
// El viento: [x, y, z] en metros que se va la punta del pelo. Quieto hasta que Mati se quita la careta, porque hasta la lluvia está parada
export function viento(s) { const p = plano(s), f = s < PLANO.careta ? .012 + .05 * golpe(s, MARCA.caza, 5) : s < MARCA.arranca ? .02 : p === 'careta' ? .06 + .09 * golpe(s, MARCA.arranca, 2.2) : p === 'stand' ? .055 + .09 * golpe(s, MARCA.stand, 2) + .06 * golpe(s, MARCA.entero, 3) : .035; return p === 'stand' ? [.35 * f, .9 * f, -.45 * f] : p === 'frase' ? [-.95 * f, .20 * f, .1 * f] : [.90 * f, .45 * f, -.35 * f]; }
// Humo: { pos, edad, talla }, o nada
export function humo(s) { const p = plano(s); if (p === 'careta' && s >= MARCA.arranca) return { pos: [0, .35, -1.9], edad: s - MARCA.arranca, talla: .85 }; if (p === 'stand') return s > MARCA.entero ? { pos: [0, .0, -3.9], edad: s - MARCA.entero + .1, talla: 1.3 } : { pos: [0, .0, -.9], edad: s - MARCA.stand + .12, talla: .8 }; return null; }
export const brilloCarta = (s) => (s < PLANO.careta ? .9 + 1.6 * golpe(s, MARCA.caza, 3) : s < PLANO.frase ? .5 : .35 + 1.4 * suave(MARCA.ofrece, MARCA.rompe, s));
// Mati: ojos encendidos, aura y brillo de las gafas. Stand: cuánto ha nacido
export const poder = (s) => (s < PLANO.careta ? 0 : s < PLANO.stand ? suave(4.12, 4.7, s) : s < PLANO.frase ? 1 : .0);
export const ojos = (s) => (s < 4.1 || s >= PLANO.frase ? 0 : suave(4.1, 4.4, s));
export const gafas = (s) => (s < PLANO.frase ? .0 : pinza(1 - Math.abs(s - 7.98) / .16) + golpe(s, MARCA.rompe, 4) * .0);
export const nace = (s) => (s < PLANO.stand || s >= PLANO.frase ? 0 : suave(MARCA.stand - .1, MARCA.entero, s));
// El dragón en un segundo: { pos, mira, clip, velo }, o nada si no se ve. velo: cuánto se tiñe del color del cielo, para que en la frase no le quite sitio a Mati
export function dragon(s) {
  if (s < DRAGON.sale) return null;
  if (s >= PLANO.frase) { const k = suave(PLANO.frase, 9.4, s); return { pos: [.6 - .4 * k, -13.65 + .1 * k, -21.7 + .5 * k], mira: -.35, clip: .3 + .12 * k, velo: .35 }; }
  const k = pinza((s - DRAGON.sale) / (DRAGON.llega - DRAGON.sale)), [x, y, z] = DRAGON.pos; return { pos: [x, y - DRAGON.sube * (1 - k) ** 3 + .25 * Math.sin((s - DRAGON.sale) * 2.2) * k, z], mira: DRAGON.mira, clip: pinza(s + DRAGON.desfase, ...DRAGON.clip), velo: 0 };
}
export const destello = (s) => Math.max(.2 * golpe(s, MARCA.caza + 1 / 30, 26), .75 * golpe(s, MARCA.arranca + 4 / 30, 15), .5 * golpe(s, MARCA.entero + 2 / 30, 12), .6 * golpe(s, MARCA.rompe + 2 / 30, 9));

// La lluvia está parada en el aire desde que empieza. Al salir el Stand, las gotas huyen de él: metros que se apartan
export const empuje = (s) => (s < PLANO.stand ? 0 : 5.5 * (1 - Math.exp(-Math.max(0, s - MARCA.stand) * 2.2)));
// La imagen se rompe con la carta: 0…1 para matiRotura (mati.wgsl.js). Lo que queda al descubierto es la escena siguiente
export const rotura = (s) => pinza((s - MARCA.rompe) / (DURA - MARCA.rompe));
export const azar = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// Los trozos de la carta, en el espacio de la carta (se cuelgan de donde estaba en MARCA.rompe). s → { pos, giro } de cada uno
export const CARTA = { ancho: .15, alto: .225, grueso: .003 };
export function trozo(i, centro, s) {
  const d = Math.max(0, s - MARCA.rompe), v = 1.2 + 2.6 * azar(i), a = [centro[0] * 9 + (azar(i + 40) - .5) * 1.6, centro[1] * 7 + (azar(i + 80) - .5) * 1.4, 1.5 + 2.2 * azar(i + 120)], k = 1 - Math.exp(-d * 3.2);
  return { pos: [centro[0] + a[0] * v * k * .16, centro[1] + a[1] * v * k * .16 - .5 * d * d, a[2] * v * k * .16], giro: [d * 14 * (azar(i + 7) - .5), d * 14 * (azar(i + 17) - .5), d * 9 * (azar(i + 27) - .5)] };
}
