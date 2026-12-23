// La forma del túnel: solo números, sin gráfica. La curva se integra una vez, a pasos de un metro, y luego se lee de la tabla.
//   Contrato en animations/brinco/CONTRATO.md. Derecha de la pista = cruz(t, n). Metros.
import { v } from '../../../motor/webgpu/mates.js';
import { cosas, rampas, piso } from './cosas.js';

const LARGO = 640, ANTES = 60, DESPUES = 260;      // la tabla sigue recta por los dos lados: por detrás está el cencerro y por delante se ven los hilos sueltos
// [de, hasta, grados]: cuánto gira en total ese tramo, repartido con entrada y salida suaves
const DERECHA = [[42, 112, 78], [112, 178, -96], [182, 224, 62], [222, 262, -74], [266, 338, 48], [346, 420, 88], [420, 446, -20], [548, 640, -150]];
const SUBE = [[40, 74, -22], [80, 124, 40], [130, 176, -18], [184, 212, -34], [212, 256, 48], [262, 290, -14], [344, 364, 26], [362, 384, -44], [382, 402, 44], [402, 424, -26], [548, 640, -14]];
const VUELTA = { de: 446, a: 546, avanza: 0.24 };      // el rizo entero; avanza: cuánto se corre de lado (seno del ángulo), para no chocar consigo mismo
const TORNILLO = [264, 340];                           // la pista da una vuelta sobre sí misma
const PERALTE = 9;                                     // radianes de inclinación por cada radián por metro de curva

const suave = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const trozo = (d, [a, b, g]) => { const x = (d - a) / (b - a); return x <= 0 || x >= 1 ? 0 : ((g * Math.PI) / 180 / (b - a) / 0.75) * suave(x / 0.25) * suave((1 - x) / 0.25); };
const suma = (l, d) => l.reduce((s, x) => s + trozo(d, x), 0);
const gira = (x, e, a) => v.mas(v.mas(v.por(x, Math.cos(a)), v.cruz(e, x), Math.sin(a)), e, v.punto(e, x) * (1 - Math.cos(a)));

function integra() {
  const N = ANTES + LARGO + DESPUES + 1, T = new Float32Array(N * 9), sub = 8, h = 1 / sub;
  let p = [0, 0, -ANTES], t = [0, 0, 1], n = [0, 1, 0], eje = null;
  for (let i = 0; i < N; i++) {
    const d = i - ANTES, bal = suma(DERECHA, d) * PERALTE * (d > VUELTA.de && d < VUELTA.a ? 0 : 1) + 2 * Math.PI * suave((d - TORNILLO[0]) / (TORNILLO[1] - TORNILLO[0]));
    T.set([...p, ...t, ...gira(n, t, bal)], i * 9);
    for (let j = 0; j < sub; j++) {
      const x = d + (j + 0.5) * h; let a;
      if (x > VUELTA.de && x < VUELTA.a) { eje ??= v.norma(v.mas(v.por(v.cruz(t, n), Math.sqrt(1 - VUELTA.avanza ** 2)), t, VUELTA.avanza)); a = trozo(x, [VUELTA.de, VUELTA.a, 360]) * h; t = v.norma(gira(t, eje, a)); n = v.norma(gira(n, eje, a)); }
      else {
        t = v.norma(gira(t, n, -suma(DERECHA, x) * h)); const r = v.norma(v.cruz(t, n)); t = v.norma(gira(t, r, suma(SUBE, x) * h));
        n = v.norma(v.menos([0, 1, 0], v.por(t, t[1])));      // fuera del rizo, los cuernos miran al cielo
      }
      p = v.mas(p, t, h);
    }
  }
  return T;
}
export const TABLA = integra(), DESDE = -ANTES;      // nueve números por metro (sitio, delante, arriba) desde el metro DESDE: también la leen los sombreadores

export function curva(d) {
  const x = Math.min(TABLA.length / 9 - 1.001, Math.max(0, d + ANTES)), i = Math.floor(x) * 9, k = x - Math.floor(x), l = (o) => [0, 1, 2].map((e) => TABLA[i + o + e] + (TABLA[i + 9 + o + e] - TABLA[i + o + e]) * k);
  const t = v.norma(l(3)), n = l(6); return { p: l(0), t, n: v.norma(v.menos(n, v.por(t, v.punto(t, n)))) };
}
/** Un punto del mundo a tantos metros de camino, a la derecha y por encima de la pista. */
export function sitio(d, lado = 0, alto = 0) { const c = curva(d); return v.mas(v.mas(c.p, v.cruz(c.t, c.n), lado), c.n, alto); }

export const VISTA = 60;      // metros de carretera ya tejidos por delante
const ESTILOS = [{ d: 180, todo: 'manga' }, { d: 260, todo: 'neon' }, { d: 340, todo: 'grabado' }, { d: 420, todo: 'foto' }];

/** Cámara del túnel: detrás y por encima, ladeándose con la pista. En el rizo mira más cerca, para no perder a Brinco. { pos, target, fov, arriba, near, far } */
export function mira(ve, aspecto = 1.78) {
  const d = ve.d, alto = ve.alto || 0, lado = ve.lado || 0, pie = aspecto < 1, a = curva(d), cierra = Math.min(1, Math.max(0, Math.acos(Math.min(1, v.punto(curva(d - 7).t, curva(d + 11).t))) / 0.9 - 0.15)), va = 13 - 9 * cierra;
  const lejos = (5.4 + 1.6 * Math.min(1, Math.max(0, d / 26))) * (pie ? 1.35 : 1), de = curva(d - lejos), n = v.norma(v.mas(v.por(de.n, 0.4), a.n, 0.6));
  return { pos: v.mas(v.mas(de.p, v.cruz(de.t, de.n), lado * 0.62), n, 3.1 + alto * 0.45), target: sitio(d + va, lado * (0.35 + 0.4 * cierra), 1.3 + alto * (0.3 + 0.3 * cierra)), arriba: n, fov: (pie ? 74 : 60) + 6 * Math.min(1, (ve.rapidez || 0) / 22), near: 0.2, far: 3000 };
}

const RIZO = (() => { const l = Array.from({ length: 20 }, (_, i) => curva(VUELTA.de + 10 + (i * (VUELTA.a - VUELTA.de - 20)) / 19).p), ys = l.map((p) => p[1]), a = curva(VUELTA.de), r = v.cruz(a.t, a.n), centro = [0, 1, 2].map((i) => l.reduce((s, p) => s + p[i], 0) / l.length); centro[1] = (Math.min(...ys) + Math.max(...ys)) / 2; return { centro, pos: v.mas(v.mas(v.mas(centro, r, -28), [0, 1, 0], 10), a.t, -12) }; })();

// Madejas por el camino: [metro, cuántas, metros entre una y otra, a qué lado, a qué altura, color]. Las altas piden salto; ninguna pega con un cambio de dibujo.
const FILAS = [[34, 5, 3, () => 0, () => 0, 3], [62, 6, 3, (k) => 2.2 * Math.sin(k * 6.3), () => 0, 5], [96, 5, 3, () => -1.6, () => 0, 1], [122, 5, 3.4, () => 0, (k) => 2.6 * Math.sin(k * Math.PI), 0], [150, 5, 3, (k) => 2 - 4 * k, () => 0, 2],
  [200, 6, 3, (k) => -2.4 * Math.cos(k * 6.3), () => 0, 4], [234, 5, 3.4, () => 1, (k) => 2.8 * Math.sin(k * Math.PI), 3], [284, 6, 4, (k) => 2.6 * Math.sin(k * 9), () => 0, 5], [362, 6, 3.4, () => 0, (k) => 3.4 * Math.sin(k * Math.PI), 1], [396, 5, 3, (k) => 2.6 - 5.2 * k, () => 0, 0],
  [452, 8, 5, (k) => 2.2 * Math.sin(k * 6.3), () => 0, 2], [502, 8, 5, (k) => -2.2 * Math.sin(k * 6.3), () => 0, 4], [572, 6, 3.4, () => 0, (k) => 3.4 * Math.sin(k * Math.PI), 5], [610, 6, 3, (k) => 2.4 - 4.8 * k, () => 0, 1]];
const MADEJAS = FILAS.flatMap(([d, n, paso, lado, alto, color]) => Array.from({ length: n }, (_, i) => { const k = i / (n - 1), m = { d: d + i * paso, lado: lado(k), alto: alto(k), color }; return { ...m, pos: sitio(m.d, m.lado, m.alto + 1.05) }; }));

export const forma = {
  id: 'tunel', largo: LARGO, curva,
  ancho: (d, total = 0) => 3.4 + 2.4 * Math.min(1, total / 30),
  // cual: la foto de media/jugadores; cerca: a cuánto de lado hay que pasar para que cuente como roce
  lunas: [{ d: 438, lado: 13, alto: 7, cual: 'p1', cerca: 11 }, { d: 560, lado: -13, alto: 7, cual: 'p4', cerca: 11 }, { d: 604, lado: 13, alto: 6, cual: 'p2', cerca: 11 }],
  rizos: [{ de: VUELTA.de, a: VUELTA.a, ...RIZO }],      // para el paseo: desde dónde se ve entero
  estilos: ESTILOS, madejas: MADEJAS, mira, cosas, rampas, piso,
};

// Cómo entra cada dibujo: una mancha de tinta dentro de un bastidor. Se ve de lejos por el aro, y al cruzarlo se abre y lo cubre todo.
const RADIO = 60, radioDe = (k) => (k * k * RADIO) / Math.max(1 - k ** 6, 1e-3);      // la misma cuenta que la onda de motor/webgpu/estilo
const avanceDe = (r) => { if (r <= 0) return 0; let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (radioDe(m) < r) a = m; else b = m; } return b; };
export const ARO = 7.2;      // radio del bastidor
/** Qué dibujo toca a tantos metros: { i, todo, centro, radio, avance }, o null si aún no asoma ninguno. */
export function estiloEn(d) {
  let i = -1; ESTILOS.forEach((e, j) => { if (d > e.d - 58) i = j; }); if (i < 0) return null;
  const e = ESTILOS[i], x = d - e.d, r = x < -4 ? ARO * 0.93 * suave((x + 58) / 22) : ARO * 0.93 + 90 * ((x + 4) / 20) ** 2.2;
  return { i, todo: e.todo, centro: sitio(e.d, 0, 2.6), radio: RADIO, avance: x > 16 ? 1 : avanceDe(r) };
}
/** Se llama en cada fotograma, antes de m.cuadro: pone el estilo que toca por metros, con su frontera donde el bastidor. Vale para saltar a cualquier metro. */
forma.estilo = (() => {
  let motor = null, puesto = -1;
  return (m, d) => {
    if (m !== motor) { motor = m; puesto = -1; } const e = estiloEn(d);
    if (!e) { if (puesto >= 0) m.estilo(null); puesto = -1; return; }
    if (e.i === puesto) { m.frente(e.avance); return; } puesto = e.i;
    m.estilo({ de: { todo: e.i ? ESTILOS[e.i - 1].todo : 'foto' }, todo: e.todo, frente: 'onda', centro: e.centro, radio: e.radio, avance: e.avance, rayas: e.todo === 'manga' ? 0.45 : 0 });
  };
})();
