// Escena 5 de «Convocados»: Mati. Todo sale de s, los segundos de la escena (0 a 10); en el tráiler, s = t - INICIO.
// Sin dependencias y sin motor: lo usan la página de prueba, el horno del GLB (tools/hornea.mjs) y el montaje del tráiler.
//   Metros, Y arriba. Mati está en el origen y su frente es +Z. El Stand sale detrás, en ESTANTE.
export const INICIO = 40, DURA = 10;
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

// Cámara: { pos, target, fov (vertical, grados), giro (alabeo, radianes) }
const CAMARAS = {
  carta: [{ pos: [2.3, .62, 6.6], target: [.15, 1.22, 0], fov: 30, giro: 0 }, { pos: [-1.05, 1.66, 3.05], target: [-.19, 1.60, 0], fov: 27, giro: -.05 }],
  careta: [{ pos: [-.62, 1.42, 2.75], target: [.10, 1.60, 0], fov: 29, giro: .10 }, { pos: [-.40, 1.46, 2.25], target: [.06, 1.63, 0], fov: 28, giro: .05 }],
  stand: [{ pos: [.95, .16, 2.7], target: [.0, 1.45, 0], fov: 56, giro: -.12 }, { pos: [.80, .10, 3.7], target: [.05, 3.05, -3.6], fov: 60, giro: -.04 }],
  frase: [{ pos: [.55, 1.60, 1.95], target: [-.02, 1.66, 0], fov: 27, giro: -.06 }, { pos: [.42, 1.62, 1.62], target: [-.05, 1.67, 0], fov: 27, giro: -.03 }],
};
const AVANCE = { carta: (s) => suave(.2, 2.05, s) * .93 + suave(2, 3.4, s) * .07, careta: (s) => suave(PLANO.careta, 4.3, s) * .5 + suave(4, 5.3, s) * .5, stand: (s) => suave(PLANO.stand, 7, s), frase: (s) => suave(PLANO.frase, 9.6, s) };
export function camara(s) {
  const p = plano(s), [a, b] = CAMARAS[p], k = AVANCE[p](s), c = Object.fromEntries(Object.keys(a).map((n) => [n, mez(a[n], b[n], k)]));
  const T = .012 * golpe(s, MARCA.caza) + .05 * golpe(s, MARCA.arranca, 7) + (p === 'stand' ? .035 * suave(5.4, 5.8, s) * (1 - suave(6.4, 7.2, s)) : 0) + .05 * golpe(s, MARCA.rompe, 5), g = (f, d) => Math.sin(s * f + d) * .6 + Math.sin(s * f * 1.7 + d * 2.3) * .4;
  c.target = c.target.map((v, i) => v + T * g(71 + i * 13, i)); c.fov *= 1 - .06 * golpe(s, MARCA.caza, 6) - .05 * golpe(s, MARCA.arranca, 6); return c;
}
// para que en pantallas altas o muy anchas quepa lo mismo: el encuadre está pensado para 16:9 o más ancho
export const abre = (fov, aspecto) => (aspecto >= 16 / 9 ? fov : 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.min(2.1, 16 / 9 / aspecto)) * 180 / Math.PI);

// De foto a anime: una esfera que crece desde la carta. Dentro, anime. { centro, radio } en metros
export function onda(s) { const k = pinza((s - MARCA.anime) / .75); return { centro: [1.1, 1.35, 3.2], radio: s < MARCA.anime ? 0 : 70 * k ** 2.6 + 1e3 * suave(1.05, 1.3, s) }; }

// Colores de Mati: [de, a, mezcla], nombres de PALETAS (paletas.js)
export function paleta(s) {
  if (s < PLANO.careta) return ['normal', 'noche', .0];
  if (s < PLANO.stand) return ['noche', 'normal', suave(MARCA.arranca, MARCA.arranca + .10, s)];
  return s < PLANO.frase ? ['normal', 'magenta', suave(MARCA.entero - .06, MARCA.entero + .06, s)] : ['normal', 'normal', 0];
}
// Cielo dibujado: dos colores de rayos, trama, cuántos rayos, hacia dónde apuntan (mundo) y cuánto tapa el decorado (0…1)
const CIELO = { carta: ['#6a3fc4', '#d58ccb', 0], noche: ['#1d1290', '#0b0647', 1], careta: ['#ffd23a', '#ff8f6b', 1], stand: ['#b0177f', '#4d0b86', .55], entero: ['#ff5a2a', '#c0136e', .55], frase: ['#8d3fbd', '#d98fd0', 1] };
export function cielo(s) {
  const p = plano(s), n = p === 'careta' && s < MARCA.arranca ? 'noche' : p === 'stand' && s > MARCA.entero ? 'entero' : p, [a, b, tapa] = CIELO[n];
  return { a, b, tapa, rayos: p === 'frase' ? 0 : p === 'carta' ? 0 : 22, giro: s * .10, centro: p === 'stand' ? [0, 3.2, -3.6] : [0, 1.7, 0], lineas: Math.max(golpe(s, MARCA.caza, 5) * .7, golpe(s, MARCA.arranca, 3), p === 'stand' ? .55 * (1 - suave(6.2, 7, s)) : 0, golpe(s, MARCA.rompe, 3)) };
}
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
export const destello = (s) => Math.max(.55 * golpe(s, MARCA.caza, 16), .85 * golpe(s, MARCA.arranca, 13), .8 * golpe(s, MARCA.rompe, 9));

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
