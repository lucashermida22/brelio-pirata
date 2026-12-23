// La escena de Alex en «La llamada de la Arenita»: un grano de oro baja por el pueblo, le cae en el café y él levanta la mano.
// Todo es la misma zona, para no cargar el pueblo dos veces: la escena de siempre ocupa sus segundos 0 a 5, y estas tomas, más allá.
//   segundoDelGrano(x)   el vuelo, de 0 a 4,5 s: la escena «pueblo» del guion
//   segundoDeAlex(x)     de 0 a 14,9 s: la escena «alex». Los 3,1 s del final son la escena de siempre, del 1,85 al 2,35, con el dragón detrás y casi parada: encima va la gota de vivo/cambios/gota.js
// Las dos dan el segundo de la zona. Entre toma y toma salta: al motor un salto de más de un cuarto de segundo ya le sirve de corte.
// La taza y la cara, en metros de Alex: el origen a ras de agua, él mirando hacia +Z.
import { v } from '../../../../motor/webgpu/mates.js';
import { TIPOS } from '../../../../motor/webgpu/particulas/index.js';
// desde: segundo de la zona.  dura: lo que se ve
export const TOMAS = {
  grano: { desde: 6, dura: 4.5 }, calma: { desde: 12, dura: 3.5 }, taza: { desde: 17, dura: 1.5 },
  cara: { desde: 20, dura: 6.8 },                      // la pausa (2), la mano (2) y la carta de aumento (2,8), sin cortes
};
const FIN = 27.4;
export const segundoDelGrano = (x) => TOMAS.grano.desde + Math.min(TOMAS.grano.dura, Math.max(0, x));
export function segundoDeAlex(x) {
  for (const k of [TOMAS.calma, TOMAS.taza, TOMAS.cara]) { if (x < k.dura) return k.desde + Math.max(0, x); x -= k.dura; }
  return 1.85 + 0.5 * Math.min(1, x);
}

const CAFE = [-0.05, 0.302, 0.358], PLOP = 0.6, { grano: G, calma: Q, taza: A, cara: C } = Object.fromEntries(Object.entries(TOMAS).map(([k, x]) => [k, x.desde]));
const cl = (x) => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, azar = (i) => { const x = Math.sin(i * 127.1 + 31.7) * 43758.5453; return x - Math.floor(x); };
const por = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const eje = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; }, mezclaQ = (a, b, k) => { const s = v4(a, b) < 0 ? -1 : 1, q = a.map((x, i) => x + (b[i] * s - x) * k), l = Math.hypot(...q); return q.map((x) => x / l); }, v4 = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

const en = (seg, k) => seg > TOMAS[k].desde - 0.5 && seg < TOMAS[k].desde + TOMAS[k].dura + 0.5;

// ---------- el vuelo del grano, en el mundo: por el eje de la escalera, cuatro metros por encima de los peldaños ----------
const RUTA = [[3, 102.5, -601], [1.5, 97, -593], [-1.5, 85.5, -574], [0.5, 75, -555.5], [2, 67.4, -538], [6, 65.6, -520], [13.6, 65.5, -506.5], [18.0, 65.1, -496.5], [17, 63.3, -484]];
const vuela = (t) => {
  const x = Math.min(RUTA.length - 2.001, Math.max(0, 1 + (t / TOMAS.grano.dura) * (RUTA.length - 3.2))), i = Math.floor(x), f = x - i, [a, b, c, d] = [-1, 0, 1, 2].map((j) => RUTA[Math.min(RUTA.length - 1, Math.max(0, i + j))]);
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3));
};
const flota = (t) => v.mas(vuela(t), [0.18 * Math.sin(t * 5.1), 0.14 * Math.sin(t * 6.7 + 1), 0]);
const caeEnLaTaza = (t) => [CAFE[0] + 0.006 * Math.sin(t * 9), CAFE[1] + 0.52 * (PLOP - t), CAFE[2]];

// ---------- cámaras ----------
const deLaTaza = () => ({ pos: [-0.12, 0.79, 1.10], target: [-0.03, 0.375, 0.34], fov: 23 });
const deLaCara = () => ({ pos: [0.30, 0.62, 1.86], target: [0.21, 0.545, 0.23], fov: 32 });
const delGrano = (t) => { const p = flota(t), a = v.mezcla(vuela(t - 0.24), vuela(t - 0.16), 0.5); return { pos: v.mas(a, [0, 0.75, 0]), target: p, fov: 46 }; };

// ---------- los huesos de arena.glb ----------
const pon = (n, p, s, q) => { n.translation = p; n.scale = typeof s === 'number' ? [s, s, s] : s; if (q) n.rotation = q; };
export const mueveArena = (aAlex) => (de, seg) => {
  const h = seg - A - PLOP, hay = en(seg, 'taza') && h > 0;
  pon(de('Grano'), en(seg, 'grano') ? aAlex(flota(seg - G)) : caeEnLaTaza(seg - A), en(seg, 'grano') ? 0.035 : en(seg, 'taza') && h < 0.01 ? 0.0032 : 0);
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4 + azar(i), x = h - 0.05 * azar(i + 50), arriba = 0.6 + 0.8 * azar(i + 9), fuera = 0.06 + 0.3 * azar(i + 23), p = [CAFE[0] + Math.cos(a) * (0.008 + fuera * x), CAFE[1] + arriba * x - 4.9 * x * x, CAFE[2] + Math.sin(a) * (0.008 + fuera * x)];
    const r = Math.hypot(p[0] - CAFE[0], p[2] - CAFE[2]), vive = hay && x > 0 && p[1] > (r < 0.037 ? CAFE[1] : 0.01), g = 0.0013 + 0.0026 * azar(i + 77) ** 2; pon(de(`Gota${i}`), p, vive ? [g, g * (1 + 0.45 * Math.abs(arriba - 9.8 * x)), g] : 0);
  }
  const o = cl(h / 0.4); pon(de('OndaCafe'), [CAFE[0], CAFE[1] + 0.0004, CAFE[2]], hay && o < 1 ? [0.004 + 0.031 * o, 0.045 * (1 - o), 0.004 + 0.031 * o] : 0);
};

/** El rastro de oro del grano, mientras baja y mientras cae en la taza. */
export function rastroDelGrano(deAlex) {
  const fuente = (t) => (t < A - 1 ? flota(t - G) : deAlex(caeEnLaTaza(t - A))), vuelo = [[G - 0.5, G + 4.6]], taza = [[A - 0.3, A + PLOP]], { oro, chispas } = TIPOS;
  return [
    { ...oro, tipo: 'oro', fuente, visible: vuelo, n: 9000, vida: [0.2, 0.9], medio: [0.03, 0.03, 0.03] }, { ...chispas, tipo: 'chispas', fuente, visible: vuelo, n: 260, medio: [0.03, 0.03, 0.03] },
    { ...oro, tipo: 'oro', fuente, visible: taza, n: 500, vida: [0.15, 0.5], medio: [0.002, 0.002, 0.002], talla: [0.0004, 0.0009], impulso: 0.03, revoloteo: [0.08, 3] },
  ];
}

// ---------- Alex: teclea; al plop mira la taza; mira el portátil, y levanta la mano sin dejar de mirarlo ----------
const TAZA = [0.0572, -0.1142, 0.0358, 0.9912], PORTATIL = [0.0003, 0.0757, -0.0167, 0.997];      // giros de la cabeza
export function horaDeAlex(t) {
  if (t < 5.5) return t; if (t < Q - 1) return 0; if (t < A - 1) return Math.max(0, 0.2 + (t - Q) * 0.6); if (t < C - 1) return 1.9 + Math.max(0, t - A);
  const y = Math.max(0, t - C); return y < 2 ? 3 + y * 0.97 : y < 2.8 ? 4.94 + (y - 2) * 0.72 : 5.516 + Math.min(4, y - 2.8) * 0.13;
}
export function mueveAlex(de, seg) { if (en(seg, 'cara')) de('Head').rotation = mezclaQ(TAZA, PORTATIL, ss(0.95, 1.3, seg - C)); }

const LEJOS = { pos: [0, 420, 300], quat: [0, 0, 0, 1] };      // en estas tomas el dragón no sale
/** El plano de la poza con las tomas detrás. */
export function alarga(plano, deAlex) {
  const { fps } = plano, n = Math.round(FIN * fps) + 1, c = plano.camara, d = plano.dragon, ultimo = (l, i) => l[Math.min(i, l.length - 1)], cam = { pos: [], target: [], fov: [] }, dra = { pos: [], quat: [] };
  const suya = (x) => ({ pos: deAlex(x.pos), target: deAlex(x.target), fov: x.fov }), siempre = { pos: c.pos[45], target: c.target[45], fov: c.fov[45] };
  for (let i = 0; i < n; i++) {
    const t = i / fps, x = t < 5.5 ? { pos: ultimo(c.pos, i), target: ultimo(c.target, i), fov: ultimo(c.fov, i) } : t < Q - 1 ? delGrano(Math.min(4.8, Math.max(0, t - G))) : t < A - 1 ? siempre : t < C - 1 ? suya(deLaTaza()) : suya(deLaCara());
    for (const k of ['pos', 'target', 'fov']) cam[k].push(x[k]);
    const y = t < 5.5 ? { pos: ultimo(d.pos, i), quat: ultimo(d.quat, i) } : LEJOS; dra.pos.push(y.pos); dra.quat.push(y.quat);
  }
  return { ...plano, dur: FIN, camara: { ...c, ...cam }, dragon: { ...d, ...dra } };
}
