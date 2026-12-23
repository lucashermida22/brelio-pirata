// Escena de Mati en «La llamada de la Arenita». La acción va en sus propios segundos, s (0 a DURA: los del esqueleto); lo que dura en pantalla, t (0 a LARGO), lo pone RITMO.
// Sin dependencias y sin motor: lo usan la página de prueba, el horno del GLB (tools/hornea.mjs) y el montaje del tráiler.
//   Metros, Y arriba. Mati está en el origen y su frente es +Z. El Stand sale detrás, en ESTANTE.
export const DURA = 8.6;
// los tres trozos de la acción: entre uno y otro cambian la pose y el fondo
export const PLANO = { llega: 0, careta: 3.4, stand: 5.3 };
// lo que se oye o se ve en un instante exacto. cuando(MARCA.x) da su segundo en pantalla
export const MARCA = { anime: .35, caza: 2, mira: 2.55, coge: 3.62, arranca: 4, stand: 5.5, entero: 6.5, empuja: 8 };
export const ESTANTE = { pos: [0, -.35, -3.6], talla: 3.4 };
// El dragón, que asoma por detrás de la azotea con el Stand: dónde acaba, desde cuánto más abajo sube, mirada (radianes), talla y trozo del movimiento
export const DRAGON = { pos: [2.9, 4.5, -27], sube: 33, mira: .2, talla: 3.15, sale: 5.62, llega: 6.75, clip: [.15, 2.75], desfase: -5.0 };
// un segundo de cada cosa: pintarlos una vez antes de empezar evita el parón de la primera vez que sale
export const CALIENTA = [.2, 1.5, 2.02, 3.1, 4.02, 4.6, 5.36, 6.9, 8.1, 8.5];

export const pinza = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const suave = (a, b, x) => { const k = pinza((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const golpe = (s, t, d = 9) => (s < t ? 0 : Math.exp(-(s - t) * d));

export function plano(s) { return s < PLANO.careta ? 'llega' : s < PLANO.stand ? 'careta' : 'stand'; }

// ---------- el ritmo ----------
// Un renglón por toma, con corte entre ellas: en qué segundo de la acción empieza y sus trozos, [hasta qué segundo de la acción, cuánto dura en pantalla].
// Mucho rato para poca acción es una pausa: la pose se queda, y siguen el viento, la arena y la cámara. Cambiar un número no obliga a tocar nada más.
export const RITMO = [
  [0, [.33, 2.6], [1.86, 1.6]],                        // 4,2  una página de manga, quieta; entra la arena, trae el color y la oye venir
  [1.86, [2.15, .5], [2.5, 1]],                        // 1,5  la caza sin mirar
  [2.52, [3.02, .8], [3.2, 1], [3.38, 2.8]],           // 4,6  vuelve la cara y se queda; encima entra la carta grande
  [3.66, [4, .4], [4.5, .5], [5.1, .7], [5.28, .4]],   // 2    fuera la careta
  [5.3, [5.5, .35], [6.5, 1.25], [7.3, 1.4], [7.6, 1], [8, .3], [DURA, 1.4]],   // 5,7  el Stand, pausa, y para arriba
];
// curva suave que pasa por todos los puntos sin pasarse de ninguno (cúbica monótona)
function curva(xs, ys) {
  const n = xs.length - 1, d = ys.slice(1).map((y, i) => (y - ys[i]) / (xs[i + 1] - xs[i])), m = ys.map((_, i) => (i === 0 ? d[0] : i === n ? d[n - 1] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])));
  return (x) => { if (x <= xs[0]) return ys[0]; if (x >= xs[n]) return ys[n]; let i = 0; while (x > xs[i + 1]) i++; const h = xs[i + 1] - xs[i], u = (x - xs[i]) / h, v = 1 - u; return (1 + 2 * u) * v * v * ys[i] + u * v * v * h * m[i] + u * u * (3 - 2 * u) * ys[i + 1] - u * u * v * h * m[i + 1]; };
}
let suma = 0;
const TROZOS = RITMO.map(([de, ...p]) => { const t = [suma], x = [de]; for (const [a, dura] of p) { x.push(a); t.push(suma += dura); } return { t, x, va: curva(t, x) }; });
// lo que dura la escena en pantalla; de segundo de pantalla a segundo de la acción, y al revés
export const LARGO = suma;
export const toma = (t) => Math.max(0, TROZOS.findLastIndex((k) => t >= k.t[0] - 1e-4));
export const segundo = (t) => TROZOS[toma(t)].va(t);
export function cuando(s) { const { t, va } = TROZOS[Math.max(0, TROZOS.findLastIndex((k) => s >= k.x[0]))]; let a = t[0], b = t.at(-1); for (let i = 0; i < 40; i++) { const c = (a + b) / 2; if (va(c) < s) a = c; else b = c; } return b; }

// La arena vuela hacia la mano: cuánto lleva recorrido (0…1)
export const vuelo = (s) => { const u = pinza(s / (MARCA.caza - .02)); return .30 * u + .70 * u ** 3; };
// La cámara de cada toma. Cada paso: [segundo desde que empieza la toma, x, y, z, hacia dónde mira x, y, z, fov (vertical, grados), giro (alabeo, radianes)]
const CAMARAS = [
  // la azotea desde el suelo, con Mati de espaldas: se acerca despacio
  [[0, 1.75, .34, 6.4, .10, 1.55, 0, 31, .02], [4.2, 1.48, .44, 5.2, .10, 1.52, 0, 31, .0]],
  // la mano, quieta; la arena pasa al lado de la cámara
  [[0, 1.10, 1.36, 2.35, .34, 1.60, 0, 27, -.02], [1.5, 1.08, 1.37, 2.30, .34, 1.61, 0, 27, -.02]],
  // los ojos, con sitio a la derecha
  [[0, 1.28, 1.74, 1.70, .23, 1.70, .02, 20, -.03], [4.6, 1.24, 1.74, 1.60, .23, 1.70, .02, 20, -.03]],
  // el tirón echa la cámara un poco atrás, y se queda en la cara
  [[0, -.32, 1.52, 1.62, .06, 1.70, 0, 27, .06], [.4, -.30, 1.53, 1.58, .06, 1.70, 0, 27, .06], [.95, -.40, 1.50, 2.05, .08, 1.68, 0, 27, .03], [2, -.36, 1.52, 1.90, .07, 1.70, 0, 26, .02]],
  // el Stand desde abajo; al final empuja la cámara hacia el cielo, mirando a Mati, que se hace pequeño
  [[0, .95, .16, 2.7, .0, 1.45, 0, 56, -.08], [1.6, .70, .11, 3.05, .04, 2.50, -3, 63, -.04], [4, .62, .10, 3.18, .05, 2.75, -3.6, 64, -.03], [4.3, .62, .10, 3.2, .05, 2.8, -3.6, 64, -.03], [4.55, .78, 3.4, 6.6, .05, 1.9, -2.8, 62, -.03], [4.8, .85, 14, 17, .05, 1, -2.2, 56, -.04], [5.15, .6, 46, 41, .0, -.5, -2, 47, -.05], [5.7, .3, 91, 76, .0, -2, -2.5, 37, -.05]],
].map((p) => p[0].slice(1).map((_, i) => curva(p.map((x) => x[0]), p.map((x) => x[i + 1]))));
// t, segundos de pantalla
export function camara(t) {
  const n = toma(t), [a, b, d, x, y, z, fov, giro] = CAMARAS[n].map((f) => f(t - TROZOS[n].t[0])), c = { pos: [a, b, d], target: [x, y, z], fov, giro }, s = segundo(t), k = Math.max(1, b / 6);
  const T = .015 * golpe(s, MARCA.caza) + .04 * golpe(s, MARCA.arranca, 7) + .03 * suave(5.4, 5.8, s) * (1 - suave(6.2, 6.5, s)) + .07 * golpe(s, MARCA.entero, 6) + .10 * k * golpe(s, MARCA.empuja, 7), g = (f, q) => Math.sin(t * f + q) * .6 + Math.sin(t * f * 1.7 + q * 2.3) * .4;
  c.target = c.target.map((v, i) => v + T * g(71 + i * 13, i)); c.fov *= 1 - .03 * golpe(s, MARCA.caza, 6) - .04 * golpe(s, MARCA.arranca, 6) - .05 * golpe(s, MARCA.entero, 5) + .22 * golpe(s, MARCA.empuja, 5); return c;
}
// para que en pantallas altas o muy anchas quepa lo mismo: el encuadre está pensado para 16:9 o más ancho
export const abre = (fov, aspecto) => (aspecto >= 16 / 9 ? fov : 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.min(2.1, 16 / 9 / aspecto)) * 180 / Math.PI);

// Empieza como una página de manga, a tinta: es lo que deja la transición desde Álvaro. La arena trae el color, que se derrama desde ella. Altos de imagen que lleva pintados; 9, toda
export const color = (s) => (s < MARCA.anime ? -1 : s > MARCA.anime + 1.2 ? 9 : 2.4 * pinza((s - MARCA.anime) / 1.2) ** 1.5);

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
  llega: { pinta: 'ciudad', gira: [-.08, .03], sigue: .85, ancho: .66, mueve: [1, .5, .3, .030, .10], sol: [.62, .60, -.42], contra: [.12, .46, -.80, .86], filo: '#bfe0ff', aire: ['#1d2f6b', .16], luz: [.80, .92, 1.22], sombra: [.50, .60, 1.15], humo: '#8fb0ee', brasa: ['#ffd27a', 0] },
  noche: { pinta: 'ciudad', gira: [.06, .02], sigue: .8, ancho: .60, mueve: [1, .5, .3, .030, .10], sol: [-.62, .52, .42], contra: [.55, .30, -.78, .60], filo: '#bfe0ff', aire: ['#1d2f6b', .16], luz: [.80, .92, 1.22], sombra: [.50, .60, 1.15], humo: '#8fb0ee', brasa: ['#ffd27a', 0] },
  careta: { pinta: 'fuego', gira: [.02, .02], sigue: .8, ancho: .60, mueve: [2, .49, .42, .075, .55], sol: [-.60, .50, .52], contra: [.10, .35, -.93, .50], filo: '#ffbe6e', aire: ['#8a3440', .10], luz: [1.14, 1.0, .84], sombra: [.92, .66, .88], humo: '#ffbf7a', brasa: ['#ff9a30', 120] },
  stand: { pinta: 'vortice', gira: [.0, .10], sigue: .92, ancho: 1.18, mueve: [3, .535, .30, .10, .28], sol: [-.46, .74, .50], contra: [.15, .72, -.68, .66], filo: '#ffb057', aire: ['#7a2a44', .30], luz: [1.14, .94, .86], sombra: [.86, .56, .84], humo: '#ff9468', brasa: ['#ff7a28', 180] },
};
export const ambiente = (s) => { const p = plano(s); return AMBIENTE[p === 'careta' && s < MARCA.arranca + .04 ? 'noche' : p]; };
// Desde dónde está pintada la ciudad de abajo (assets/ciudad-alto.webp): sitio, hacia dónde mira, su arriba, medio lado (tangente) y en cuántos cuadros se parte. La cámara acaba casi ahí; si acaba lejos, la pintura se estira
const cae = 50 * Math.PI / 180;
export const PROYECTOR = { pos: [0, 127 * Math.sin(cae), 127 * Math.cos(cae) - 1], f: [0, -Math.sin(cae), -Math.cos(cae)], u: [0, Math.cos(cae), -Math.sin(cae)], abre: .65, lado: 420 };
export const FONDOS = ['ciudad', 'fuego', 'vortice'];
// Líneas de velocidad y su centro (mundo)
export const cielo = (s) => { const p = plano(s); return { giro: s * .10, centro: p === 'stand' ? [0, 3.2, -3.6] : [0, 1.7, 0], lineas: Math.max(golpe(s, MARCA.caza, 6) * .6, golpe(s, MARCA.arranca, 4) * .9, p === 'stand' ? .45 * (1 - suave(5.9, 6.5, s)) : 0, golpe(s, MARCA.empuja, 2.2) * .9) }; };
// Golpes dibujados: [segundo, qué (1 blanco, 2 rojo, 3 negro)…], a 30 dibujos por segundo. Son instantes: fuera de ellos, 0
const GOLPES = [[MARCA.caza, 3], [MARCA.arranca + 1 / 30, 1, 2, 3], [MARCA.entero, 3, 1]];
export function golpeDibujado(s) { for (const [t, ...q] of GOLPES) { const i = Math.floor((s - t) * 30 + 1e-3); if (i >= 0 && i < q.length) return q[i]; } return 0; }
// El viento: [x, y, z] en metros que se va la punta del pelo. Quieto hasta que Mati se quita la careta, porque hasta la lluvia está parada
export function viento(s) { const p = plano(s), f = s < PLANO.careta ? .012 + .05 * golpe(s, MARCA.caza, 5) : s < MARCA.arranca ? .02 : p === 'careta' ? .06 + .09 * golpe(s, MARCA.arranca, 2.2) : .055 + .09 * golpe(s, MARCA.stand, 2) + .06 * golpe(s, MARCA.entero, 3); return p === 'stand' ? [.35 * f, .9 * f, -.45 * f] : [.90 * f, .45 * f, -.35 * f]; }
// Humo: { pos, edad, talla }, o nada
export function humo(s) { const p = plano(s); if (p === 'careta' && s >= MARCA.arranca) return { pos: [0, .35, -1.9], edad: s - MARCA.arranca, talla: .85 }; if (p === 'stand') return s > MARCA.empuja ? { pos: [0, .3, -1.6], edad: s - MARCA.empuja + .1, talla: 1.5 } : s > MARCA.entero ? { pos: [0, .0, -3.9], edad: s - MARCA.entero + .1, talla: 1.3 } : { pos: [0, .0, -.9], edad: s - MARCA.stand + .12, talla: .8 }; return null; }
export const brilloArena = (s) => (s < PLANO.careta ? .9 + 1.6 * golpe(s, MARCA.caza, 3) : .5);
// Mati: ojos encendidos y aura. Stand: cuánto ha nacido
export const poder = (s) => (s < PLANO.careta ? 0 : s < PLANO.stand ? suave(4.12, 4.7, s) : 1);
export const ojos = (s) => suave(4.1, 4.4, s);
export const nace = (s) => (s < PLANO.stand ? 0 : suave(MARCA.stand - .1, MARCA.entero, s));
// El dragón en un segundo: { pos, mira, clip, velo }, o nada si no se ve. velo: cuánto se tiñe del color del cielo
export function dragon(s) {
  if (s < DRAGON.sale) return null;
  const k = pinza((s - DRAGON.sale) / (DRAGON.llega - DRAGON.sale)), [x, y, z] = DRAGON.pos; return { pos: [x, y - DRAGON.sube * (1 - k) ** 3 + .25 * Math.sin((s - DRAGON.sale) * 2.2) * k, z], mira: DRAGON.mira, clip: pinza(s + DRAGON.desfase, ...DRAGON.clip), velo: 0 };
}
export const destello = (s) => Math.max(.1 * golpe(s, MARCA.caza + 1 / 30, 26), .75 * golpe(s, MARCA.arranca + 4 / 30, 15), .28 * golpe(s, MARCA.entero + 2 / 30, 14), .3 * golpe(s, MARCA.empuja, 14));

// La lluvia está parada en el aire desde que empieza. Al salir el Stand, las gotas huyen de él: metros que se apartan
export const empuje = (s) => (s < PLANO.stand ? 0 : 5.5 * (1 - Math.exp(-Math.max(0, s - MARCA.stand) * 2.2)));
// Al subir, la azotea se queda en lo que es, un tejado, y debajo aparece la ciudad entera de noche: 0…1
export const ciudad = (s) => suave(MARCA.empuja, MARCA.empuja + .10, s);
export const azar = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// La carta que trae la arena
export const CARTA = { ancho: .15, alto: .225, grueso: .003 };
