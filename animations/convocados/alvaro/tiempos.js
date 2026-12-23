// Escena 4 de «Convocados»: todo lo que se mueve, como función de s, los segundos desde que empieza la escena (0 a 9). Sin dependencias ni azar: vale para cualquier motor.
//   s = segundo del tráiler − INICIO. Vale también algo antes de 0, para las transiciones
export const INICIO = 54, DURA = 9, CARTA = 2.5, DEDOS = 3.5, ROMPE = 4, CAE = 5.2, CORTE = 8.6;
export const PULSO = 60 / 144, golpe = (n) => CAE + (n - 3) * PULSO;          // el cuarto bombo es la caída de la moto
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
  return { pos: [m.pos[0] * .5 + lerp(.75, -.5, suave(0, 5, s)) + j(1), lerp(1.0, 1.75, a) - .16 * alza - .25 * m.aire + j(4), m.pos[2] + D + 1.3 * m.aire + .35 * alza], mira: [m.pos[0] * .85 + j(7), lerp(1.12, 1.72, a) + sube + .52 * alza + .42 * suave(5.5, 6.6, s) + j(2), m.pos[2]], fov: 39.8, foco: D - .3, inclina: .02 * onda(s * .8, 5) };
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
export function pulso(s) { const b = (s - golpe(0)) / PULSO, f = b - Math.floor(b), suena = s >= ROMPE - .05 && s < CORTE; return { b, k: suena ? Math.exp(-f * 4.2) : 0, energia: suena ? suave(ROMPE, CAE, s) : 0 }; }
// ---- Álvaro mira al dragón, que viene por detrás y por arriba, y lo saluda con la cabeza. Radianes, en el espacio de la moto: gira a su izquierda, sube (negativo = arriba), ladea ----
export function saludo(s) { const k = suave(.55, .95, s) * (1 - suave(1.75, 2.1, s)), a = clamp((s - 1.1) / .5), gesto = Math.sin(Math.PI * a) ** 2; return { k, gira: .95 * k, sube: (-.42 + .62 * gesto) * k, ladea: -.16 * k }; }
// ---- la carta, en el espacio de la moto: pasa junto a la cámara girando como un disco y acaba entre los dos dedos ----
// punto: el vacío «carta» de alvaro-moto.glb, { pos, x, y, z } (y hacia donde van los dedos, z sale de la palma): el del segundo CARTA mientras vuela y el de ahora después. null si aún no se ve
export const SALE = 1.35;
export function carta(s, punto) {
  if (s < SALE) return null; const k = clamp((s - SALE) / (CARTA - SALE)), g = 1 - k, a = Math.sin(Math.PI * k), v = 1 - Math.pow(g, 1.25), tem = s > CARTA ? Math.exp(-(s - CARTA) * 9) * Math.sin((s - CARTA) * 46) : 0, desde = [-.35, 1.22, 6.2];
  return { pos: desde.map((d, i) => lerp(d, punto.pos[i] + punto.y[i] * .055, v) + [-.30, .02, 0][i] * a), rot: [-1.05 * g + .10 * tem, .5 * Math.sin(k * 7) * g, 15 * g * g], dobla: .10 + .35 * tem + .25 * Math.sin(k * 9) * g, tuerce: .18 * Math.sin(k * 11) * g };      // rot: giro propio X, Y, Z sobre los ejes de punto
}
// ---- primer plano de 1 s: la carta en la mano, que se lee entera, y su cara. Entre los dedos cruzados y el salto, a cámara lenta ----
// lente: radio del objetivo en metros; foco: a cuántos metros está nítido. Primero la carta y al final él
export const PRIMER = 3.42, PRIMER_DURA = 1;
export function primer(t) {
  const s = PRIMER + t * .25, m = moto(s), k = suave(-.4, 1.4, t), f = suave(.6, .9, t), j = (q) => .0014 * onda(t * 6, q), x = lerp(.335, .245, clamp(t)), z = lerp(1.18, 1.06, k);
  return { s, pos: [m.pos[0] + x - .04 + .05 * k + j(1), m.pos[1] + 1.60 + j(2), m.pos[2] + z], mira: [m.pos[0] + x + j(3), m.pos[1] + 1.635 + j(4), m.pos[2] + .25], fov: 27.5, inclina: -.035, lente: .010, foco: z - lerp(.29, .12, f) };
}
// el guion entero, 10 s: calle, primer plano y vuelta a la calle donde se dejó. escena.pinta(g.s, g.cam)
export const TOTAL = DURA + PRIMER_DURA;
export function guion(t) { if (t < PRIMER) return { s: t }; if (t >= PRIMER + PRIMER_DURA) return { s: Math.min(DURA, t - PRIMER_DURA) }; const u = t - PRIMER, cam = primer(u); cam.antes = primer(Math.max(0, u - 1 / 60)); return { s: cam.s, cam }; }
