// Escena 4 de «Convocados»: todo lo que se mueve, como función de s, los segundos desde que empieza la escena (0 a DURA). Sin dependencias ni azar: vale para cualquier motor.
//   s = segundo del tráiler − INICIO. Vale también algo antes de 0, para las transiciones
// Desde que suelta las manos manda la canción: su tempo y su trozo se cambian solo aquí, y con ellos se mueven cortes, pasos y luces.
export const LARGA = false;          // true: la versión de 26,9 s, con los 32 pulsos finales de la canción en vez de 16. Pide alargar la escena en guion.json
export const CANCION = LARGA ? { ppm: 98.915, desde: 46.671, pulsos: 32 } : { ppm: 98.915, desde: 56.377, pulsos: 16 };          // desde: segundo de la canción entera en que cae el bombo del pulso 0. El último pulso es su golpe final, y ahí se corta a Mati
export const PULSO = 60 / CANCION.ppm, ENTRA = 7.5, TOTAL = ENTRA + CANCION.pulsos * PULSO;
export const INICIO = 119.3, CARTA = 2.5, ROMPE = 3.75, CORTE = ROMPE + CANCION.pulsos * PULSO, DURA = CORTE + .5;
// ritmo del guion: [segundo del plano, s]. Entre dos pares, seguido. 17,2 s. Con la canción, los dos relojes van a la vez
export const RITMO = [[0, 0], [4.6, 2.3], [6.4, 3.4], [ENTRA, ROMPE], [TOTAL, CORTE]];
const entre = (x, a, b) => { let i = 1; while (i < RITMO.length - 1 && x > RITMO[i][a]) i++; const p = RITMO[i - 1], q = RITMO[i], v = (q[b] - p[b]) / (q[a] - p[a]); return [p[b] + (x - p[a]) * v, v]; };
export const segundo = (t) => entre(t, 0, 1)[0], tiempo = (s) => entre(s, 1, 0)[0], velocidad = (s) => 1 / entre(s, 1, 0)[1];      // s ↔ segundo del plano, y cuánto corre s
export const golpe = (n) => ROMPE + n * PULSO, compas = (s) => (s - ROMPE) / PULSO;          // pulso ↔ s
// ---- los planos de la canción, por el pulso en que entran. Los cortes van a compás, como en la intro del juego de baile de la que salen ----
export const PLANOS = !LARGA ? [[0, 'suelta'], [1, 'rueda'], [4, 'salta'], [6, 'carta'], [9, 'corro'], [11, 'baila', 2], [12, 'baila', 0], [13, 'baila', 3], [14, 'final']] : [[0, 'suelta'], [4, 'rueda'], [8, 'salta'], [10, 'llanta'], [12, 'carta'], ...[16, 17, 18, 19, 20, 21, 22, 23].map((b, i) => [b, 'baila', i]), [24, 'corro'], [28, 'final']];
export function plano(s) { const b = compas(s); if (b < -1e-6) return { id: 'calle', b, x: s, k: 0 }; let i = 0; while (i < PLANOS.length - 1 && b >= PLANOS[i + 1][0] - 1e-6) i++; const [de, id, n = 0] = PLANOS[i], a = PLANOS[i + 1]?.[0] ?? CANCION.pulsos; return { id, n, b, x: (b - de) * PULSO, k: (b - de) / (a - de), dura: (a - de) * PULSO }; }
export const entra = (id) => golpe(PLANOS.find((p) => p[1] === id)[0]);          // segundo en que entra un plano
export const enClub = (s) => s >= entra('salta') - 1e-6, dePie = (s) => compas(s) >= PLANOS[PLANOS.findIndex((p) => p[1] === 'carta') + 1][0] - 1e-6;      // de pie: ya se ha bajado de la moto
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, suave = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const azar = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const onda = (t, q) => Math.sin(t * 1.0 + q) * .5 + Math.sin(t * 2.37 + q * 2.1) * .3 + Math.sin(t * 5.3 + q * 3.7) * .2;

// → pos, rot [cabeceo, guiñada, inclinación] en ese orden de giro Y·X·Z, rueda (radianes), direccion, horquilla (m hundidos), aire (0–1)
const V0 = 14, quieta = { rot: [0, 0, 0], rueda: 0, direccion: 0, horquilla: 0, aire: 0, vel: 0 };
export const SALIDA = -118;      // de dónde arranca en el plano de la rueda: así tiene toda la calle por delante
export function moto(s) {
  const p = plano(s);
  if (p.id === 'rueda') { const x = p.x, z = .15 + 2.1 * x + 11 * x * x, sube = p.dura - .72, a = clamp((x - sube) / .8), y = a > 0 ? 9 * a * (1 - a * .55) : 0; return { ...quieta, pos: [.62 * suave(.2, 1.6, x), y, SALIDA + z], rot: [-.26 * suave(sube - .06, sube + .14, x) - .05 * suave(0, .3, x), .02 * Math.sin(x * 5), -.10 * Math.sin(suave(.1, 1.5, x) * Math.PI)], rueda: z / .32 + 26 * Math.min(x, .5), aire: a > 0 ? 1 : 0, vel: 30 * x }; }
  if (p.id === 'salta') { const k = p.k, c = 1 - (1 - k) ** 1.5; return { ...quieta, pos: [lerp(-.9, -.15, c), Math.max(0, 4.4 * (1 - k * k * 1.12) + .3 * Math.sin(k * 3)), lerp(-2.6, 2.6, c)], rot: [lerp(-.42, .10, k), .22 * (1 - k), .30 * (1 - k)], direccion: .2 * (1 - k), rueda: s * 40, aire: 1, vel: 12 }; }
  if (p.id === 'llanta') { const f = Math.exp(-p.x * 4); return { ...quieta, pos: [0, .03 * Math.max(0, -Math.sin(p.x * 20)) * f, -.7 * f], rot: [.05 * f * Math.cos(p.x * 16), 0, 0], rueda: -11 * Math.exp(-p.x * 2.4), vel: 0 }; }
  if (p.id === 'carta') return { ...quieta, pos: [0, 0, 0], direccion: .22 };
  if (dePie(s)) return { ...quieta, pos: [2.95, 0, -1.55], rot: [0, -.55, .13], direccion: .4 };      // aparcada, sobre la pata
  const z = V0 * s, w = 1 - suave(3.2, 4, s), x = .55 * Math.sin(s * 1.25 + .4) * w, ax = -.55 * 1.25 ** 2 * Math.sin(s * 1.25 + .4) * w;
  return { pos: [x, .004 * onda(s * 21, 1), z], rot: [0, .04 * Math.cos(s * 1.25 + .4) * w, -ax / 9.8 * 1.6], rueda: z / .32, direccion: -.03 * Math.sin(s * 1.25 + .4) * w, horquilla: 0, aire: 0, vel: V0 };
}
// 28 mm sobre película de 35 (39,8° de alto en 16:9). En el club, el suelo es y = 0 y Álvaro baila en el centro, mirando a +Z
const BAILA = [      // [pos, mira, fov, empuja (m/s)]: un corte por pulso
  [[.25, 1.30, 2.5], [.12, 1.28, 0], 40, .20], [[-1.5, .75, 2.5], [0, 1.15, 0], 40, .20], [[.9, 1.55, 2.2], [0, 1.32, 0], 38, .20], [[0, .42, 2.9], [0, 1.08, 0], 44, .25],
  [[-.55, 1.45, 1.75], [-.02, 1.45, 0], 40, .15], [[1.6, .95, 2.7], [0, 1.10, 0], 40, .20], [[0, 1.62, 2.1], [0, 1.30, 0], 42, .25], [[-.9, .35, 3.0], [0, 1.15, 0], 42, .35]];
export function camara(s) {
  const p = plano(s), m = moto(s), av = (pos, mira, d) => { const v = mira.map((q, i) => q - pos[i]), l = Math.hypot(...v); return pos.map((q, i) => q + v[i] / l * d); }, tiem = (t, q) => .010 * t * onda(s * 13, q), da = Math.exp(-(p.b - Math.floor(p.b)) * 6);
  if (p.id === 'rueda') { const k = suave(0, .55, p.x), t = Math.exp(-p.x * 2.5), z = (m.pos[2] - SALIDA - .15) * lerp(0, .78, suave(.1, .9, p.x)); return { pos: [-.62 - .5 * k + tiem(t, 1), .30 + .12 * k + tiem(t, 4), SALIDA - 1.62 - .25 * k + z], mira: [lerp(-.05, .75, k), lerp(.42, 1.5 + .5 * m.pos[1], k), SALIDA + 6 + z], fov: 48, foco: 3, inclina: -.09 }; }
  if (p.id === 'salta') { const t = 2.4 * Math.exp(-Math.max(0, p.k - .93) * 60) * (p.k > .9 ? 1 : 0); return { pos: [.55 + tiem(t, 1), .95 + tiem(t, 4), 7.4], mira: [.1, lerp(3.3, 1.35, suave(.42, 1, p.k)), 0], fov: 39, foco: 6, inclina: .05 }; }
  if (p.id === 'llanta') return { pos: [1.55 - .28 * p.k, .52, -.50 + .06 * p.k], mira: [0, .47 - .05 * p.k, -.42 - .18 * p.k], fov: 42, foco: 1.5, inclina: -.06 };
  if (p.id === 'carta') return { pos: [1.9 - .1 * p.k, 1.45, 2.6 - .15 * p.k], mira: [0, 1.22, 0], fov: 38, foco: 3, inclina: 0 };
  if (p.id === 'baila') { const [a, b, f, e] = BAILA[p.n]; return { pos: av(a, b, e * p.x + .05 * da), mira: b, fov: f, foco: 2.5, inclina: (p.n % 2 ? -1 : 1) * .045 }; }
  if (p.id === 'corro') { const g = lerp(-.16, .14, p.k), D = lerp(7.9, 7.1, p.k); return { pos: [Math.sin(g) * D, lerp(5.9, 5.3, p.k), Math.cos(g) * D], mira: [0, .35, -.35], fov: 36, foco: 8, inclina: 0 }; }
  if (p.id === 'final') return { pos: [0, 1.08, lerp(4.5, 4.05, p.k) - .05 * da], mira: [0, 1.33, 0], fov: 38, foco: 4, inclina: 0 };
  const a = suave(3.6, golpe(4), s), l = suave(1.9, 2.6, s) * (1 - suave(3.6, 4.1, s)), t = .35, j = (q) => .012 * t * onda(s * 9, q), alza = suave(1.3, 2.3, s) * (1 - suave(3.45, 4.15, s));      // alza: la cámara levanta la vista para que quepa el dragón
  const D = lerp(lerp(3.9, 3.0, l), 4.3, a);
  return { pos: [m.pos[0] * .5 + lerp(.75, -.5, suave(0, 5, s)) + j(1), lerp(1.0, .80, a) - .16 * alza + j(4), m.pos[2] + D + .35 * alza], mira: [m.pos[0] * .85 + j(7), lerp(1.12, 1.42, a) + .60 * alza + j(2), m.pos[2]], fov: 39.8, foco: D - .3, inclina: .02 * onda(s * .8, 5) };
}
export function pulso(s) { const b = compas(s), f = b - Math.floor(b), suena = b >= 0 && s < CORTE; return { b, k: suena ? Math.exp(-f * 4.2) : 0, energia: suena ? 1 : 0 }; }
// ---- Álvaro mira al dragón, que viene por detrás y por arriba. Le cae la arena, agacha la cabeza, se la sacude y dice que sí. Radianes, en el espacio de la moto: gira a su izquierda, sube (negativo = arriba), ladea ----
export function cabeza(s) {
  const k = suave(1.3, 1.65, s) * (1 - suave(1.95, 2.3, s)), cae = suave(ARENA + .42, ARENA + .56, s) * (1 - suave(ARENA + .60, ARENA + .74, s)), n = clamp((s - ARENA - .56) / .24), no = Math.sin(n * Math.PI * 4) * Math.sin(n * Math.PI);
  const q = clamp((s - 3.5) / .36), si = q > 0 && q < 1 ? (.5 - .5 * Math.cos(q * Math.PI * 4)) * (1 - .25 * q) : 0, alza = .16 * suave(MANOS, MANOS + .3, s) * (1 - suave(golpe(3), golpe(4), s));
  return { gira: .95 * k + .26 * no, sube: -.42 * k + .24 * cae + .27 * si - alza, ladea: -.16 * k + .06 * no };
}
// ---- la arena que le echa encima: cada grano sale del dragón, llega a donde estará la moto y ahí choca o pasa de largo ----
export const ARENA = 2.1, ARENA_FIN = 2.98, G = 9.8;
// el dragón baja y se le acerca mientras la echa: se suma a assets/dragon-vuelo.json
export const acerca = (s) => { const k = suave(1.45, 2.35, s) * (1 - suave(3.1, 3.7, s)); return [0, -3.2 * k, 7.5 * k]; };
// grano i → sale (segundo), de (punto), v (m/s), tarda (s hasta la moto), sigue (m/s después), choca. dragon(s) → punto de donde cae
export function grano(i, dragon) {
  const r = (q) => azar(i * 1.37 + q * 17.13), n = (q) => r(q) + r(q + 1) + r(q + 2) - 1.5, sale = lerp(ARENA, ARENA_FIN, Math.pow(r(1), .8)), tarda = .46 + .16 * r(2), d = dragon(sale), choca = r(12) < .72, ancho = choca ? .38 : 1.2, de = [d[0] + n(3) * ancho, d[1] - .9 + n(6) * .4, d[2] + 1.2 + n(9) * ancho], m = moto(sale + tarda).pos;
  const a = choca ? [m[0] + n(13) * .34, 1.25 + .55 * r(16), m[2] + n(17) * .14] : [m[0] + n(13) * (r(28) < .6 ? .55 : 1.5), .2 + 2.1 * r(16), m[2] + n(17) * 1.1], v = a.map((x, j) => (x - de[j]) / tarda + (j === 1 ? G * tarda / 2 : 0));
  return { sale, de, v, tarda, choca, sigue: choca ? [n(20) * 2.6, .4 + 1.6 * r(23), 14 * (.55 + .5 * r(24)) + n(25)] : [v[0] * .5, (v[1] - G * tarda) * .6, v[2] * .7] };
}
// cuánta arena lleva encima (0 a 1): se le posa al caer y el salto y el golpe se la van quitando
export const posada = (s) => suave(ARENA + .5, ARENA_FIN + .35, s) * (1 - .45 * suave(ROMPE, ROMPE + 2, s) - .3 * suave(entra('salta'), entra('salta') + .6, s));
// ---- dice que sí soltando las dos manos del manillar, y ya no lo vuelve a coger ----
export const MANOS = 3.42;      // k: 0 en el manillar, 1 arriba (se pasa un poco); estira: cuánto brazo; abre: ángulo desde la vertical
export function manos(s) { const x = clamp((s - MANOS) / .28), p = pulso(s), k = x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3) * Math.cos(x * 3.6); return { k, dedos: suave(MANOS, MANOS + .14, s), estira: .95 - .17 * p.k * (plano(s).id === 'suelta' || plano(s).id === 'carta' ? 1 : 0), abre: [.44 + .05 * onda(s * 2.2, 1), .40 + .05 * onda(s * 2.2, 4)], delante: .10 + .05 * onda(s * 1.7, 2) }; }
// ---- la carta, en el espacio de la moto: pasa junto a la cámara girando como un disco y acaba entre los dos dedos ----
// punto: el vacío «carta» de alvaro-moto.glb, { pos, x, y, z } (y hacia donde van los dedos, z sale de la palma): el del segundo CARTA mientras vuela y el de ahora después. null si aún no se ve
export const SALE = 1.35;
export function carta(s, punto) {
  if (s < SALE) return null; const k = clamp((s - SALE) / (CARTA - SALE)), g = 1 - k, a = Math.sin(Math.PI * k), v = 1 - Math.pow(g, 1.25), tem = s > CARTA ? Math.exp(-(s - CARTA) * 9) * Math.sin((s - CARTA) * 46) : 0, desde = [-.35, 1.22, 6.2];
  return { pos: desde.map((d, i) => lerp(d, punto.pos[i] + punto.y[i] * .055, v) + [-.30, .02, 0][i] * a), rot: [-1.05 * g + .10 * tem, .5 * Math.sin(k * 7) * g, 15 * g * g], dobla: .10 + .35 * tem + .25 * Math.sin(k * 9) * g, tuerce: .18 * Math.sin(k * 11) * g };      // rot: giro propio X, Y, Z sobre los ejes de punto
}
// segundos (s) en que el aviso «¿ARENITA?» sale con 4/8 y pasa a 5/8, con las dos manos arriba. Lo pinta por encima quien monta la película, igual en todas las escenas
export const AVISO = { sale: 3.46, sube: 3.7, fuera: 5.2, de: 4, a: 5, total: 8 };
export const guion = (t) => ({ s: segundo(Math.min(t, TOTAL)) });
