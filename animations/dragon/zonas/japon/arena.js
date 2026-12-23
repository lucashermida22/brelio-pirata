// Alex en «La llamada de la Arenita»: el dragón baja por la escalinata, se tira a la poza, y del agua sale Alex con el portátil y el café.
// Todo en la misma zona, para no cargar el pueblo dos veces: la escena de siempre ocupa sus segundos 0 a 5, y esto va detrás.
//   segundoDeLlegada(x)   de 0 a 8,5 s: la escena «pueblo» del guion
//   segundoDeAlex(x)      de 0 a 32,4 s: la escena «alex»
// Las dos dan el segundo de la zona. Entre plano y plano salta un segundo: al motor, un salto de más de un cuarto ya le sirve de corte.
// El dragón, en el agua, no lleva clip: aquí se dice dónde está la cabeza y hacia dónde mira (posa), y el cuerpo cuelga debajo.
import { v } from '../../../../motor/webgpu/mates.js';
import { TIPOS } from '../../../../motor/webgpu/particulas/index.js';

const AGUA = 61.68, LLEGA = 6;                                   // altura del agua de la poza grande; segundo de la zona en que empieza la llegada
export const SITIO = { pos: [1.05, AGUA, -509.5], giro: -0.12 };     // donde sale Alex
// [segundo del guion en que empieza el plano, segundo de la zona]
const PLANOS = [[0, 20], [12, 33], [14.5, 36.5], [16.5, 39.5], [20.5, 44.5], [25.8, 50.8], [28, 54], [29.3, 56.3]], FIN = 58.4, SALTA = 56.3;
export const segundoDeLlegada = (x) => LLEGA + (x < 5.5 ? 1 + (x * 4) / 5.5 : 5 + Math.min(3, x - 5.5) * 0.85);
export const segundoDeAlex = (x) => { const [a, z] = PLANOS.findLast((p) => x >= p[0]) || PLANOS[0]; return z === SALTA ? SALTA + Math.min(0.5, (x - a) - (x - a) ** 2 / 2 * (x - a < 1)) : z + Math.max(0, x - a); };
const guion = (t) => { const [a, z] = PLANOS.findLast((p) => t >= p[1] - 0.5) || PLANOS[0]; return a + t - z; };      // al revés: de la zona al guion
const cual = (t) => Math.max(0, PLANOS.findLastIndex((p) => t >= p[1] - 0.5));

// ---------- cuentas ----------
const cl = (x) => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, entre = (a, b, c, d, x) => ss(a, b, x) * (1 - ss(c, d, x)), azar = (i) => { const x = Math.sin(i * 127.1 + 31.7) * 43758.5453; return x - Math.floor(x); };
const por = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const inv = (q) => [-q[0], -q[1], -q[2], q[3]], eje = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; }, X = (a) => eje(1, 0, 0, a), Y = (a) => eje(0, 1, 0, a), Z = (a) => eje(0, 0, 1, a), NADA = [0, 0, 0, 1];
const gira = (q, p) => { const u = v.por(v.cruz(q, p), 2); return v.mas(v.mas(p, u, q[3]), v.cruz(q, u)); };
const mezclaQ = (a, b, k) => { const s = a.reduce((n, x, i) => n + x * b[i], 0) < 0 ? -1 : 1, q = a.map((x, i) => x + (b[i] * s - x) * k), l = Math.hypot(...q); return q.map((x) => x / l); };
const arco = (a, b) => { a = v.norma(a); b = v.norma(b); const c = v.cruz(a, b), q = [...c, 1 + v.punto(a, b)], l = Math.hypot(...q) || 1; return q.map((x) => x / l); };
// por tramos: [[segundo, valor], …], suave entre uno y otro
const curva = (l) => (x) => { let i = l.length - 1; while (i > 0 && l[i][0] > x) i--; const a = l[i], b = l[i + 1]; if (!b || x <= a[0]) return a[1]; const k = ss(a[0], b[0], x); return Array.isArray(a[1]) ? v.mezcla(a[1], b[1], k) : a[1] + (b[1] - a[1]) * k; };
/** De metros de Alex al mundo, con el origen a ras de agua. */
export const enSitio = ({ pos, giro }) => ([x, y, z]) => [pos[0] + x * Math.cos(giro) + z * Math.sin(giro), pos[1] + y, pos[2] + z * Math.cos(giro) - x * Math.sin(giro)];
const deAlex = enSitio(SITIO);

// ---------- el dragón a remojo ----------
const CUELLO = [['cuello1', [0, 0.17, 1.35]], ['cuello2', [0, 0.33, 0.95]], ['cuello3', [0, 0.43, 0.95]], ['cuello4', [0, 0.34, 0.9]], ['cabeza', [0, 0.13, 0.85]]], TIESO = 1.26;
const respira = (x) => 0.012 * Math.sin(x * 1.5);
const cabeza = curva([[0, [-1.35, -0.03, -512.3]], [5.2, [-1.35, -0.03, -512.3]], [8.5, [-1.6, 0.20, -512.4]], [11.9, [-1.6, 0.22, -512.4]], [12, [-1.75, 0.2, -512.5]], [18.3, [-1.75, 0.2, -512.5]], [19.6, [-1.7, -0.07, -512.4]], [25.7, [-1.7, -0.07, -512.4]], [25.8, [-3.1, 0.18, -510.45]], [27.6, [-2.65, 0.24, -510.35]]]);
const rumbo = curva([[0, 0.40], [5, 0.40], [8, 0.62], [16, 0.62], [19.8, 0.5], [25.7, 0.5], [25.8, 1.2], [27.6, 1.26]]), alza = curva([[0, 0], [5, 0], [7.5, -0.10], [10, -0.03], [12, 0], [18, -0.02], [18.35, -0.12], [18.8, 0.05], [19.8, 0], [25.8, 0], [27.6, 0.06]]), ladea = curva([[9.4, 0], [10.2, 0.20], [11.6, 0.16], [12, 0], [28, 0], [28.5, -0.14]]);
const boca = curva([[1.2, 0], [1.4, 0.06], [2, 0], [18.2, 0], [18.35, 0.12], [18.9, 0], [28, 0], [28.6, 0.16]]);
const dondeCabeza = (x) => { const p = cabeza(x); return [p[0], AGUA + p[1] + respira(x), p[2]]; }, giroCabeza = (x) => por(por(Y(rumbo(x)), X(alza(x))), Z(ladea(x)));
const deCabeza = (x) => (p) => v.mas(dondeCabeza(x), gira(giroCabeza(x), p));
// de la cabeza hacia abajo: cada vértebra dobla lo mismo, y el cuerpo queda casi de pie bajo el agua
const cuelga = (x) => { const quat = por(Y(rumbo(x)), X(-TIESO)); let q = quat, p = gira(q, [0, 0.05, 0.7]); for (const [, d] of CUELLO) { p = v.mas(p, gira(q, d)); q = por(q, X(TIESO / 5)); } return { pos: v.menos(dondeCabeza(x), p), quat }; };
export function mueveDragon(de, t) {
  if (t < 14 || t > SALTA - 0.6) return; const x = guion(t); if (cual(t) === 1) return;
  for (const [n, d] of [['raiz', [0, 0, 0]], ['cintura', [0, 0, -0.8]], ['pecho', [0, 0.05, 1.5]], ...CUELLO]) { const h = de(n), i = CUELLO.findIndex((c) => c[0] === n); h.translation = d; h.rotation = i < 0 ? NADA : i < 4 ? X(TIESO / 5) : por(X(TIESO / 5), por(X(alza(x)), Z(ladea(x)))); }
  de('mandibula').rotation = por(de('mandibula').rotation, X(boca(x)));
}
// la garra que echa la arena: la mano, justo encima de la taza
const MANO = [-0.84, -1.27, 2.05], garra = (x) => { const quat = Y(0.5), p = deAlex([0.14, 1.09 - 0.07 * ss(12, 12.6, x), 0.14]); return { pos: v.menos(p, gira(quat, MANO)), quat }; };
// la mano del clip «garra» solo está en alto de 1,05 a 1,7: ahí se queda, casi parada
const horaDeGarra = (t) => (t > 32.5 && t < 36 ? 31.8 + 1.1 + (t - 32.5) * 0.14 : t);
const salta = (t) => ({ pos: [-1.2, AGUA - 8.6 + 6.7 * ss(SALTA - 0.7, SALTA + 0.6, t), -515.6], quat: Y(0.20) });
// párpados: 1 cerrado
const PARPADO = { I: curva([[1.7, 0.12], [2.4, 1], [4.3, 1], [4.55, 0], [10.6, 0], [10.7, 1], [10.85, 0], [18.7, 0.05], [20, 0.55], [23, 1], [25.8, 1], [25.9, 0.42], [27.9, 0.42], [28.2, 0]]), D: curva([[1.7, 0.12], [2.4, 1], [5.3, 1], [5.7, 0], [10.6, 0], [10.7, 1], [10.85, 0], [18.7, 0.05], [20, 0.55], [23, 1], [25.8, 1], [25.9, 0.42], [27.9, 0.42], [28.2, 0]]) };

// ---------- Alex ----------
const hondo = curva([[6.1, -1.5], [8.7, 0.03], [9.3, 0]]), bandeja = curva([[4.9, -1.5], [6.7, 0.02], [7.3, 0]]);
export const sitioDeAlex = (t) => { const x = guion(t); return t < 5.5 ? null : { pos: v.mas(SITIO.pos, [0, hondo(x), 0]), giro: SITIO.giro, base: SITIO.pos }; };
export const mojado = (t) => (t < 5.5 ? 0 : 1 - 0.6 * ss(10, 25, guion(t)));
const teclea = (x) => 0.2 + 1.6 * Math.abs(((x * 0.3) % 2) - 1);
/** Segundo de su clip: teclea, y a los 5 s del clip levanta la mano. */
export function horaDeAlex(t) {
  if (t < 5.5) return t; const x = guion(t);
  if (x < 14.5) return teclea(x); if (x < 16.5) return 3 + (x - 14.5) * 0.2;
  const sube = entre(16.75, 17.35, 18.9, 19.6, x) + entre(20.95, 21.6, 25.8, 25.81, x); return sube > 0 ? 4.94 + 0.62 * sube + 0.1 * Math.sin(x) * (sube > 0.99) : x > 20 && x < 25.8 ? 4.94 : teclea(x);
}
const MUNECA = [0.33, 0.50, 0.28], PALMA = [0.01, 0.07, 0.02], cede = (x) => { const e = Math.max(0, x - 21.7); return -0.045 * Math.exp(-e * 6) * Math.sin(e * 15); };      // dónde tiene la mano al coger la carta, en metros de Alex
const HASTA = ['Pelvis', 'Spine', 'Spine1', 'Spine2'];
const fk = (de, l) => { let p = [0, 0, 0], q = NADA; for (const n of l) { const h = de(n); p = v.mas(p, gira(q, h.translation)); q = por(q, h.rotation); } return { p, q }; };
/** Lleva la mano de un lado a un sitio (en metros de Alex) con el giro que se le pida. */
function alcanza(de, lado, sitio, giro) {
  const n = ['Clavicle_', 'UpperArm_', 'Forearm_', 'Hand_'].map((x) => x + lado), S = fk(de, [...HASTA, ...n.slice(0, 2)]), E = fk(de, [...HASTA, ...n.slice(0, 3)]), M = fk(de, [...HASTA, ...n]), a = Math.hypot(...v.menos(E.p, S.p)), b = Math.hypot(...v.menos(M.p, E.p)), d = Math.min(a + b - 0.005, Math.hypot(...v.menos(sitio, S.p)));
  const u = v.norma(v.menos(S.p, E.p)), w = v.norma(v.menos(M.p, E.p)), hay = Math.acos(v.punto(u, w)), ha = Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b)))), qE = eje(...v.norma(v.cruz(u, w)), ha - hay), m1 = v.mas(E.p, gira(qE, v.menos(M.p, E.p))), qS = arco(v.menos(m1, S.p), v.menos(sitio, S.p));
  const padre = fk(de, [...HASTA, n[0]]).q, q1 = por(qS, S.q), q2 = por(qS, por(qE, E.q)); de(n[1]).rotation = por(inv(padre), q1); de(n[2]).rotation = por(inv(q1), q2); de(n[3]).rotation = por(inv(q2), giro);
}
const gesto = { mira: curva([[9.2, 0], [9.8, 1], [11.0, 1], [11.6, 0], [17.6, 0], [18.3, 0.7], [19, 0.7], [19.6, 0.1], [25.8, 0.1], [26.3, 0.9]]), asiente: curva([[10.2, 0], [10.45, 1], [10.7, 0.1], [10.9, 0.7], [11.2, 0]]), taza: curva([[14.5, 0], [14.9, 1], [15.4, 1], [15.8, 0]]), sorbo: curva([[15.2, 0], [15.8, 1], [16.3, 1], [17, 0]]), suspira: curva([[20.6, 0], [21.1, 1], [21.5, -0.5], [22.2, 0]]), alto: curva([[5.6, 1], [6.9, 1], [8.7, 0]]), vuelve: curva([[25.9, 0], [26.6, 1]]) };
export function mueveAlex(de, t) {
  if (t < 5.5) return; const x = guion(t), g = Object.fromEntries(Object.entries(gesto).map(([k, f]) => [k, f(x)])), y = hondo(x), b = de('Bandeja'), c = de('Head');
  b.translation = [b.translation[0], b.translation[1] - y + bandeja(x) + 0.006 * Math.sin(x * 1.7), b.translation[2]]; b.rotation = por(b.rotation, Y(1.25 * g.vuelve));
  if (cual(t) >= 5) { b.translation = [0.2542, 0.013 - y, 0.4854]; b.rotation = por([0, 0.98481, 0, -0.17365], Y(1.25 * g.vuelve)); }      // quieta del todo: encima va lo que se ve en la pantalla
  de('Spine1').rotation = por(de('Spine1').rotation, X(-0.05 * g.suspira - 0.05 * g.sorbo)); de('Neck').rotation = por(de('Neck').rotation, por(Y(-0.32 * g.mira), X(0.10 * g.suspira)));
  c.rotation = por(c.rotation, por(Y(-0.40 * g.mira), X(0.26 * g.asiente + 0.24 * g.taza - 0.20 * g.sorbo + 0.20 * ss(20.5, 21.2, x) * (1 - ss(21.4, 21.9, x)))));
  // el café: sale del agua antes que él, con el brazo en alto, y luego lo baja; y el sorbo
  const M = fk(de, [...HASTA, 'Clavicle_R', 'UpperArm_R', 'Forearm_R', 'Hand_R']); if (g.alto > 0) alcanza(de, 'R', v.mezcla(M.p, [-0.17, 0.80, 0.24], g.alto), M.q);
  if (g.sorbo > 0) { const q = X(-0.62 * g.sorbo), TZ = [-0.05, 0.27, 0.36], boca = v.mezcla(TZ, [0.045, 0.475, 0.335], g.sorbo); alcanza(de, 'R', v.mas(boca, gira(q, v.menos(M.p, TZ))), por(q, M.q)); }
  // la carta le cae en la mano: cede un poco y vuelve
  if (x > 21 && x < 25.8) { const L = fk(de, [...HASTA, 'Clavicle_L', 'UpperArm_L', 'Forearm_L', 'Hand_L']); alcanza(de, 'L', v.mezcla(L.p, v.mas(MUNECA, [0, cede(x), 0]), ss(21, 21.6, x)), L.q); }
  if (g.vuelve > 0) { const L = fk(de, [...HASTA, 'Clavicle_L', 'UpperArm_L', 'Forearm_L', 'Hand_L']); alcanza(de, 'L', v.mezcla(L.p, [0.23, 0.085, 0.27], g.vuelve), L.q); }
}
const TECLAS = [0.031, 0.027, 0.085];      // el portátil respecto de la bandeja
/** Lo que alumbra la pantalla, en el mundo. */
export const pantallaDe = (t) => { const x = guion(t), a = SITIO.giro + 1.25 * gesto.vuelve(x); return { p: deAlex([0.285, 0.15 + bandeja(x), 0.60]), n: [-Math.sin(a), 0.25, -Math.cos(a)], color: v.por([0.10, 0.13, 0.17], ss(5.4, 6.4, x) * (1 + gesto.vuelve(x))) }; };

// ---------- los huesos de arena.glb, ya en el mundo ----------
const CAFE = [-0.05, 0.302, 0.358], PLOP = 13.4, OJO = { I: [0.296, 0.150, 0.898], D: [-0.296, 0.150, 0.898] }, SUBEN = [3.3, 5.6], hocico = [0, 0.02, 1.98];
const pon = (n, p, s, q) => { n.translation = p; n.scale = typeof s === 'number' ? [s, s, s] : s; if (q) n.rotation = q; };
const caeGrano = (t) => { const x = t - LLEGA - 1, f = v.norma([6.8, 1.9, -9.7]); return [2.55 + f[0] * 2.4 - 0.1 + 0.10 * Math.sin(x * 4), 62.9 + 1.55 - 0.95 * x, -529 + f[2] * 2.4]; };
export function mueveArena(de, t) {
  const x = guion(t), k = cual(t), aqui = t > 14;
  pon(de('Grano'), caeGrano(t), t > LLEGA + 0.5 && t < LLEGA + 4 ? 0.02 : 0);
  const h = x - PLOP, hay = k === 1 && h > 0;
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4 + azar(i), y = h - 0.5 * azar(i + 50), arriba = 0.6 + 0.8 * azar(i + 9), fuera = 0.06 + 0.3 * azar(i + 23), p = [CAFE[0] + Math.cos(a) * (0.008 + fuera * y), CAFE[1] + arriba * y - 4.9 * y * y, CAFE[2] + Math.sin(a) * (0.008 + fuera * y)];
    const r = Math.hypot(p[0] - CAFE[0], p[2] - CAFE[2]), vive = hay && y > 0 && p[1] > (r < 0.037 ? CAFE[1] : 0.01), g = 0.0013 + 0.0026 * azar(i + 77) ** 2; pon(de(`Gota${i}`), deAlex(p), vive ? [g, g * (1 + 0.45 * Math.abs(arriba - 9.8 * y)), g] : 0);
  }
  const o = cl((h % 0.42) / 0.42); pon(de('OndaCafe'), deAlex([CAFE[0], CAFE[1] + 0.0004, CAFE[2]]), hay && h < 1 ? [0.004 + 0.031 * o, 0.045 * (1 - o), 0.004 + 0.031 * o] : 0);
  // el hilo de arena: dos trozos de columna que se relevan al caer, y el centro macizo
  const cae = k === 1 ? entre(12.75, 13.0, 14.2, 14.4, x) : 0, alto = 0.42; for (const j of [0, 1]) pon(de(`Arena${j}`), deAlex([CAFE[0] + 0.004 * Math.sin(x * 5), CAFE[1] + alto * (1 - ((x * 4.3 + j / 2) % 1)), CAFE[2]]), cae > 0 ? [cae, alto / 2, cae] : 0);
  { const a = CAFE[1] + 0.62 - Math.min(0.62, Math.max(0, x - 12.8) * 1.4), b = CAFE[1] + 0.62 - Math.min(0.62, Math.max(0, x - 14.0) * 1.8); pon(de('Hilo'), deAlex([CAFE[0], a, CAFE[2]]), b - a > 0.002 ? [0.005, b - a, 0.005] : 0); }
  // burbujas: suben donde va a salir él, asoman media bola y revientan
  for (let i = 0; i < 30; i++) {
    const nace = SUBEN[0] + (SUBEN[1] - SUBEN[0]) * (i / 30) ** 0.7, y = x - nace, dura = 0.35 + 0.5 * azar(i), r = (0.03 + 0.075 * azar(i + 3) ** 2) * (1 + 0.15 * (y / dura)), a = i * 2.4, l = 0.05 + 0.30 * azar(i + 40) ** 0.5; pon(de(`Burbuja${i}`), deAlex([0.05 + l * Math.cos(a), r * (0.35 - 0.9 * (1 - ss(0, 0.12, y))), 0.25 + l * Math.sin(a)]), k === 0 && y > 0 && y < dura ? r : 0);
  }
  for (const [l, s] of [['I', 1], ['D', -1]]) { const c = PARPADO[l](x), ve = aqui && t < SALTA - 0.5 && k !== 1; pon(de(`Parpado${l}`), deCabeza(x)(OJO[l]), ve ? 0.137 : 0, por(giroCabeza(x), por(Y(s * 1.22), X(-1.75 + 1.75 * c)))); }
  const w = SITIO.giro + 1.25 * gesto.vuelve(x), q = Y(w), base = enSitio(SITIO)([0.2542, 0.013, 0.4854]); pon(de('Pantalla'), v.mas(base, gira(q, TECLAS)), k >= 5 && t < SALTA - 0.5 ? 1 : 0, q);
}

// ---------- el agua, el vapor y la arena ----------
/** Ondas de la poza grande: [x, z, segundo, tamaño]. */
export const ONDAS = [...[3.4, 3.8, 4.2, 4.6, 5.0].map((x, i) => [1.1 + 0.2 * (i % 2), -509.3, 20 + x, 0.06]), [1.05, -509.3, 25.7, 0.10], [1.05, -509.4, 26.8, 0.22], [-1.0, -510.8, 21.4, 0.10], [-1.0, -510.8, 41.3, 0.12], [-1.3, -512, 42, 0.2], [-1.2, -514, SALTA - 0.35, 1]];
export const SALPICA = SALTA - 0.45;
const agua = { tipo: 'chispas', cae: 9.8, frena: [0.07, 0.07, 0.1], color: [0.62, 0.74, 0.9], color2: [0.95, 0.9, 0.85], brillo: 0, luz: 1.3, parpadeo: 0, alfa: 0.9, revoloteo: [0.1, 3] };
const seca = { tipo: 'chispas', color: [0.62, 0.40, 0.19], color2: [0.85, 0.60, 0.32], brillo: 0, luz: 1.1, parpadeo: 0, alfa: 1 };
export function sueltas(plano) {
  const z = (x) => 20 + x, dra = (t) => { const x = Math.min(plano.dragon.pos.length - 1.001, Math.max(0, t * plano.fps)), i = Math.floor(x); return v.mezcla(plano.dragon.pos[i], plano.dragon.pos[i + 1], x - i); }, { oro, chispas } = TIPOS;
  // dos chorros de vapor por la nariz: la fuente corre hacia delante y las motas se quedan por el camino
  const chorro = (s, t0, dura) => ({ tipo: 'chispas', visible: [[t0, t0 + dura]], n: 5000, vida: [0.5, 1.5], medio: [0.03, 0.03, 0.03], cae: -0.5, frena: [2.2, 2.2, 1.6], talla: [0.006, 0.016], color: [0.8, 0.85, 0.9], color2: [0.9, 0.88, 0.85], brillo: 0, luz: 0.8, parpadeo: 0, alfa: 0.10, impulso: 0.5, hereda: 0.25, revoloteo: [0.7, 3], donde: 'fuente', fuente: (t) => { const x = guion(t), k = ((t * 6) % 1); return deCabeza(x)([s * (0.13 + 0.25 * k), 0.10 + 0.10 * k, 1.95 + 0.9 * k]); } });
  return [
    { ...seca, donde: 'fuente', fuente: dra, visible: [[LLEGA, LLEGA + 6]], n: 26000, vida: [1.2, 3.2], medio: [2.4, 0.6, 3], cae: 9.8, frena: [2.6, 2.6, 0.5], talla: [0.006, 0.02], impulso: 0.6, hereda: 0.25, revoloteo: [0.8, 3] },
    { ...oro, tipo: 'oro', donde: 'fuente', fuente: caeGrano, visible: [[LLEGA + 0.6, LLEGA + 4]], n: 2600, vida: [0.15, 0.6], medio: [0.012, 0.012, 0.012], talla: [0.0012, 0.003] }, { ...chispas, tipo: 'chispas', fuente: caeGrano, visible: [[LLEGA + 0.6, LLEGA + 4]], n: 90, medio: [0.01, 0.01, 0.01], talla: [0.002, 0.005], impulso: 0.6 },
    chorro(1, z(1.35), 0.6), chorro(-1, z(1.35), 0.6), chorro(1, 39.5 + 18.3 - 16.5, 0.5), chorro(-1, 39.5 + 18.3 - 16.5, 0.5),
    // lo que chorrea al salir: primero la bandeja, luego él
    { ...agua, donde: 'bola', centro: (t) => deAlex([0.25, bandeja(guion(t)), 0.48]), visible: [[z(5.5), z(7.4)]], n: 1500, vida: [0.1, 0.25], medio: [0.28, 0.02, 0.2], talla: [0.002, 0.005], impulso: 0.3 },
    { ...agua, donde: 'bola', centro: (t) => deAlex([0, 0.36 + hondo(guion(t)), 0.12]), visible: [[z(7), z(10.5)]], n: 3800, vida: [0.12, 0.32], medio: [0.36, 0.26, 0.22], talla: [0.002, 0.006], impulso: 0.35 },
  ];
}

// ---------- cámaras, en el mundo ----------
const quieta = (pos, target, fov) => (x) => ({ pos: v.mas(pos, [0.012 * Math.sin(x * 0.5), 0.008 * Math.sin(x * 0.37 + 1), 0]), target, fov }), suya = (pos, target, fov) => quieta(deAlex(pos), deAlex(target), fov);
const CAMARAS = [
  quieta([0.30, 62.26, -507.05], [0.12, 62.04, -510], 42),
  suya([-0.16, 0.76, 1.28], [-0.035, 0.42, 0.34], 27),
  suya([0.10, 0.60, 1.62], [0.03, 0.50, 0.2], 29),
  (x) => { const k = ss(17.6, 20.5, x); return { pos: v.mezcla([0.55, 62.38, -507.2], [0.0, 62.34, -506.5], k), target: v.mezcla([0.80, 62.12, -509.6], [-0.05, 62.02, -510.2], k), fov: 38 }; },
  suya([0.30, 0.64, 1.86], [0.21, 0.555, 0.23], 32),
  quieta([-0.12, 62.20, -508.78], [1.12, 62.03, -509.16], 37),
  quieta([0.35, 62.10, -508.75], [-1.65, 61.98, -510.15], 34),
  quieta([0.55, 62.15, -506.7], [-0.15, 63.2, -511], 62),
];
/** Alex coge la carta (de 21 a 25,8 s de su escena): { mano, dragon, camara }, en el mundo. mano: el centro de la palma; dragon: de donde le llega */
export const cogeAlex = (x) => ({ mano: deAlex(v.mas(MUNECA, v.mas(PALMA, [0, cede(x), 0]))), dragon: dondeCabeza(x), camara: CAMARAS[4](x) });
/** El plano de la poza con la historia detrás. baja: el plano del dragón que se tira a la poza (plano.json). */
export function alarga(plano, baja) {
  const { fps } = plano, n = Math.round(FIN * fps) + 1, c = plano.camara, d = plano.dragon, en = (l, i) => l[Math.min(i, l.length - 1)], cam = { pos: [], target: [], fov: [] }, dra = { pos: [], quat: [] }, FONDO = { pos: [0, 40, -515], quat: NADA };
  for (let i = 0; i < n; i++) {
    const t = i / fps, k = cual(t), g = guion(t), b = Math.max(0, i - LLEGA * fps), x = t < 5.5 ? { pos: en(c.pos, i), target: en(c.target, i), fov: en(c.fov, i) } : t < 16 ? { pos: en(baja.camara.pos, b), target: en(baja.camara.target, b), fov: en(baja.camara.fov, b) } : CAMARAS[k](g);
    for (const q of ['pos', 'target', 'fov']) cam[q].push(x[q]);
    const y = t < 5.5 ? { pos: en(d.pos, i), quat: en(d.quat, i) } : t < LLEGA + 7 ? { pos: en(baja.dragon.pos, b), quat: en(baja.dragon.quat, b) } : t < 16 ? FONDO : k === 1 ? garra(g) : k === 7 ? salta(t) : cuelga(g); dra.pos.push(y.pos); dra.quat.push(y.quat);
  }
  const tramos = [...plano.tramos, { clip: 'baja', desde: LLEGA, hasta: LLEGA + 7 }, { clip: 'sentado', desde: 14, hasta: 32 }, { clip: 'garra', desde: 32.5 - 0.7, hasta: 36 }, { clip: 'sentado', desde: 36, hasta: SALTA - 0.6 }, { clip: 'asoma', desde: SALTA - 0.6, hasta: FIN }];
  return { ...plano, dur: FIN, camara: { ...c, ...cam }, dragon: { ...d, ...dra }, tramos, mueve: mueveDragon, hora: horaDeGarra };
}
