import { v } from '../../../../motor/webgpu/mates.js';

export const topa = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mez = (a, b, k) => a + (b - a) * k;
/** De 0 a 1 entre a y b, con arranque y llegada suaves. */
export const suave = (a, b, x) => { const k = topa((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10); };
/** De 0 a 1 entre a y b: sale lanzado y llega frenando. */
export const frena = (a, b, x) => 1 - (1 - topa((x - a) / (b - a))) ** 4;
/** Un golpe en el segundo t que se apaga solo. */
export const golpe = (t, x, d = 7) => (x < t ? 0 : Math.exp(-(x - t) * d));

/** Gira la cámara alrededor de un punto que tiene delante, a `lejos` metros. Ángulo en radianes. */
export function orbita(c, lejos, angulo) {
  const f = v.norma(v.menos(c.target, c.pos)), p = v.mas(c.pos, f, lejos), s = Math.sin(angulo), k = Math.cos(angulo);
  const gira = (q) => { const [x, y, z] = v.menos(q, p); return [p[0] + x * k + z * s, p[1] + y, p[2] + z * k - x * s]; };
  return { ...c, pos: gira(c.pos), target: gira(c.target) };
}
/** Avanza (o retrocede, en negativo) hacia donde mira. */
export function empuja(c, metros) { const d = v.por(v.norma(v.menos(c.target, c.pos)), metros); return { ...c, pos: v.mas(c.pos, d), target: v.mas(c.target, d) }; }

/** Dónde cae en la pantalla un punto del mundo: [x, y, metros], con x e y de 0 a 1 y el cero abajo a la izquierda. null si queda detrás. */
export function proyecta(p, { pos, target, fov }, aspecto) {
  const f = v.norma(v.menos(target, pos)), r = v.norma(v.cruz(f, [0, 1, 0])), u = v.cruz(r, f), d = v.menos(p, pos), z = v.punto(d, f), t = Math.tan(fov * Math.PI / 360);
  return z < 0.2 ? null : [0.5 + v.punto(d, r) / z / t / aspecto / 2, 0.5 + v.punto(d, u) / z / t / 2, z];
}
/** Mueve la cabeza sin mover los pies: `lado` a la derecha y `sube` hacia arriba, en radianes. Subiendo o bajando se queda justo antes de la vertical. */
export function cabeza(c, lado, sube = 0) {
  const d = v.menos(c.target, c.pos), l = Math.hypot(...d), g = Math.atan2(d[0], -d[2]) + lado, a = topa(Math.asin(d[1] / l) + sube, -1.5, 1.5);
  return { ...c, target: v.mas(c.pos, [Math.sin(g) * Math.cos(a) * l, Math.sin(a) * l, -Math.cos(g) * Math.cos(a) * l]) };
}
/** Sube la cámara entera, en metros. */
export const sube = (c, m) => ({ ...c, pos: v.mas(c.pos, [0, m, 0]), target: v.mas(c.target, [0, m, 0]) });
/** Lo que cambia f por segundo en t. */
export const prisa = (f, t, d = 0.01) => (f(t + d) - f(t - d)) / (2 * d);
