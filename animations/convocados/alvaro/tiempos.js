// Escena 4 de «Convocados»: todo lo que se mueve, como función de s, los segundos desde que empieza la escena (0 a 9). Sin dependencias ni azar: vale para cualquier motor.
//   s = segundo del tráiler − INICIO. Vale también algo antes de 0, para las transiciones
export const INICIO = 119.3, DURA = 9, CARTA = 2.5, ROMPE = 4, CAE = 5.353, CORTE = 8.533;
// ritmo del guion (storyboard/la-llamada-de-la-arenita.md, «alvaro»): [segundo del plano, s]. Entre dos pares, seguido. 17,2 s
export const RITMO = [[0, 0], [4.6, 2.3], [6.4, 3.4], [8.4, 4], [11.9, 5.4], [14.7, 6.033], [17.2, 8.533]], TOTAL = 17.2;
const entre = (x, a, b) => { let i = 1; while (i < RITMO.length - 1 && x > RITMO[i][a]) i++; const p = RITMO[i - 1], q = RITMO[i], v = (q[b] - p[b]) / (q[a] - p[a]); return [p[b] + (x - p[a]) * v, v]; };
export const segundo = (t) => entre(t, 0, 1)[0], tiempo = (s) => entre(s, 1, 0)[0], velocidad = (s) => 1 / entre(s, 1, 0)[1];      // s ↔ segundo del plano, y cuánto corre s
export const PULSO = 60 / 144, BOMBO = TOTAL - 21 * PULSO, golpe = (n) => segundo(BOMBO + n * PULSO);          // la música no se frena con la escena: los bombos van en segundos del plano. El 0 entra con el salto (8,45), en el 8 cae la moto y el 17, el 19 y el 21 son los tres del final
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, suave = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const azar = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const onda = (t, q) => Math.sin(t * 1.0 + q) * .5 + Math.sin(t * 2.37 + q * 2.1) * .3 + Math.sin(t * 5.3 + q * 3.7) * .2;

// velocidad y espacio de la moto: 14 m/s, vuela, cae, frena y sigue a paso de desfile
const v = (s) => (s < ROMPE ? 14 : s < CAE ? lerp(14, 11, (s - ROMPE) / (CAE - ROMPE)) : lerp(11, 2.6, suave(CAE, CAE + 1.5, s)));
const PASO = 1 / 240, Z = [0]; for (let i = 1; i <= DURA * 240 + 2; i++) Z.push(Z[i - 1] + v((i - .5) * PASO) * PASO);
const avance = (s) => { if (s < 0) return 14 * s; const x = clamp(s, 0, DURA) / PASO, i = Math.floor(x); return Z[i] + (Z[i + 1] - Z[i]) * (x - i); };
export const CENTRO = [0, 0, avance(CAE)];                                     // donde cae la moto: hacia ahí se cierra la rave
// → pos, rot [cabeceo, guiñada, inclinación] en ese orden de giro Y·X·Z, rueda (radianes), direccion, horquilla (m hundidos), aire (0–1)
export function moto(s) {
  const z = avance(s), w = 1 - suave(3.2, 4, s), x = .55 * Math.sin(s * 1.25 + .4) * w, ax = -.55 * 1.25 ** 2 * Math.sin(s * 1.25 + .4) * w, h = clamp((s - ROMPE) / (CAE - ROMPE)), y = s > ROMPE && s < CAE ? 4 * 1.25 * h * (1 - h) : 0;
  const d = s - CAE, golpea = d > 0 ? Math.exp(-d * 5) * Math.cos(d * 17) : 0, bache = .004 * onda(s * 21, 1) * (y > 0 ? 0 : clamp(v(s) / 14)), derrapa = d > 0 ? .30 * suave(0, .35, d) * (1 - suave(.8, 1.7, d)) : 0;
  return { pos: [x, y + bache - .035 * Math.max(0, golpea), z], rot: [-.34 * Math.sin(Math.PI * h) * (y > 0 ? 1 : 0) + .05 * golpea * (d > 0 ? 1 : 0), .04 * Math.cos(s * 1.25 + .4) * w - derrapa, -ax / 9.8 * 1.6 + .12 * Math.sin(Math.PI * h) * (y > 0 ? 1 : 0) + derrapa * .35], rueda: z / .32, direccion: -.03 * Math.sin(s * 1.25 + .4) * w + derrapa * 1.1, horquilla: y > 0 ? -.03 * Math.sin(Math.PI * h) : .05 * Math.max(0, golpea), aire: Math.sin(Math.PI * h) * (y > 0 ? 1 : 0), vel: v(s) };
}
// 28 mm sobre película de 35 (39,8° de alto en 16:9). Primera versión: la cierra el hilo del tráiler
export function camara(s) {
  const m = moto(s), a = suave(CAE - .1, CORTE, s), l = suave(1.9, 2.6, s) * (1 - suave(3.6, 4.1, s)), t = 1.6 * Math.exp(-Math.max(0, s - CAE) * 4) * (s > CAE ? 1 : 0) + .35 * m.vel / 14, j = (q) => .012 * t * onda(s * 9, q), sube = m.pos[1] * .35, alza = suave(1.3, 2.3, s) * (1 - suave(3.45, 4.15, s));      // alza: la cámara levanta la vista para que quepa el dragón
  const D = lerp(lerp(3.9, 3.0, l), 5.6, a);
  return { pos: [m.pos[0] * .5 + lerp(.75, -.5, suave(0, 5, s)) + j(1), lerp(1.0, 1.75, a) - .16 * alza - .25 * m.aire + j(4), m.pos[2] + D + 1.3 * m.aire + .35 * alza], mira: [m.pos[0] * .85 + j(7), lerp(1.12, 1.72, a) + sube + .60 * alza + .42 * suave(5.5, 6.6, s) + j(2), m.pos[2]], fov: 39.8, foco: D - .3, inclina: .02 * onda(s * .8, 5) };
}
// ---- la rave se cierra de fuera hacia dentro ----
const LEJOS = 225, CUANTO = CAE - ROMPE;
export const llega = (d) => ROMPE + CUANTO * (1 - Math.pow(clamp(d / LEJOS), 1 / 2.2));      // segundo en que la rave alcanza lo que está a d metros de CENTRO
export const radio = (s) => LEJOS * Math.pow(1 - clamp((s - ROMPE) / CUANTO), 2.2);          // radio de lo que todavía es calle
export const dist = (x, z) => Math.hypot(x - CENTRO[0], z - CENTRO[2]);
const salto = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 - Math.pow(1 - k, 3) * Math.cos(k * 4.4));   // llega, se pasa un poco y vuelve
// giro (radianes) de cada pieza de fachada: a 0 se ve la ventana y a π, el altavoz
export const giro = (f, s) => Math.PI * salto((s - llega(dist(f.x, f.z)) - .035 * f.piso - .09 * azar(f.id)) / .55);
export const asoma = (x, z, id, s) => salto((s - llega(dist(x, z)) - .12 - .22 * azar(id)) / .4);       // gente y torre: de 0 (bajo el suelo) a 1
export function pulso(s) { const b = (tiempo(s) - BOMBO) / PULSO, f = b - Math.floor(b), suena = b >= 0 && s < CORTE; return { b, k: suena ? Math.exp(-f * 4.2) : 0, energia: suena ? suave(ROMPE, CAE, s) : 0 }; }
// ---- Álvaro mira al dragón, que viene por detrás y por arriba. Le cae la arena, agacha la cabeza, se la sacude y dice que sí. Radianes, en el espacio de la moto: gira a su izquierda, sube (negativo = arriba), ladea ----
export function cabeza(s) {
  const k = suave(1.3, 1.65, s) * (1 - suave(1.95, 2.3, s)), cae = suave(ARENA + .42, ARENA + .56, s) * (1 - suave(ARENA + .60, ARENA + .74, s)), n = clamp((s - ARENA - .56) / .24), no = Math.sin(n * Math.PI * 4) * Math.sin(n * Math.PI);
  const q = clamp((s - 3.5) / .36), si = q > 0 && q < 1 ? (.5 - .5 * Math.cos(q * Math.PI * 4)) * (1 - .25 * q) : 0, alza = .16 * suave(MANOS, MANOS + .3, s) * (1 - suave(CAE - .2, CAE + .1, s));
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
export const posada = (s) => suave(ARENA + .5, ARENA_FIN + .35, s) * (1 - .45 * suave(ROMPE, ROMPE + .6, s) - .4 * suave(CAE, CAE + .5, s));
// ---- dice que sí soltando las dos manos del manillar, y ya no lo vuelve a coger ----
export const MANOS = 3.42;      // k: 0 en el manillar, 1 arriba (se pasa un poco); estira: cuánto brazo; abre: ángulo desde la vertical
export function manos(s) { const x = clamp((s - MANOS) / .28), p = pulso(s), k = x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3) * Math.cos(x * 3.6); return { k, dedos: suave(MANOS, MANOS + .14, s), estira: .95 - .17 * p.k * suave(CAE - .1, CAE + .3, s) * (1 - suave(5.9, 6.05, s)), abre: [.44 + .05 * onda(s * 2.2, 1), .40 + .05 * onda(s * 2.2, 4)], delante: .10 + .05 * onda(s * 1.7, 2) }; }
// ---- la carta, en el espacio de la moto: pasa junto a la cámara girando como un disco y acaba entre los dos dedos ----
// punto: el vacío «carta» de alvaro-moto.glb, { pos, x, y, z } (y hacia donde van los dedos, z sale de la palma): el del segundo CARTA mientras vuela y el de ahora después. null si aún no se ve
export const SALE = 1.35;
export function carta(s, punto) {
  if (s < SALE) return null; const k = clamp((s - SALE) / (CARTA - SALE)), g = 1 - k, a = Math.sin(Math.PI * k), v = 1 - Math.pow(g, 1.25), tem = s > CARTA ? Math.exp(-(s - CARTA) * 9) * Math.sin((s - CARTA) * 46) : 0, desde = [-.35, 1.22, 6.2];
  return { pos: desde.map((d, i) => lerp(d, punto.pos[i] + punto.y[i] * .055, v) + [-.30, .02, 0][i] * a), rot: [-1.05 * g + .10 * tem, .5 * Math.sin(k * 7) * g, 15 * g * g], dobla: .10 + .35 * tem + .25 * Math.sin(k * 9) * g, tuerce: .18 * Math.sin(k * 11) * g };      // rot: giro propio X, Y, Z sobre los ejes de punto
}
// segundos (s) en que el aviso «¿ARENITA?» sale con 4/8 y pasa a 5/8, con las dos manos arriba. Lo pinta por encima quien monta la película, igual en todas las escenas
export const AVISO = { sale: 3.46, sube: 3.7, fuera: 4.6, de: 4, a: 5, total: 8 };
export const guion = (t) => ({ s: segundo(Math.min(t, TOTAL)) });
