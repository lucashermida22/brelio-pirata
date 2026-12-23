// El guion de la escena 9 de «Convocados», el kebab de Mallorca: segundos, cámara y todo lo que se mueve menos Jordi. En función de s = t - INICIO, sin motor y sin azar.
//   camara(s) → { pos, mira, fov } (fov vertical en grados a 16:9) · nodos(s) → { nombre de assets/kebab.glb: { p, q, v } } · carta(s) → { p, q, dobla, tuerce }
export const INICIO = 69, DURA = 2.5;
export const MARCA = { tirones: [.62, .92, 1.2], empuja: 1.55, cae: 1.95, vuelve: 2.02 };
const { sin, cos, exp, min, max, hypot, PI } = Math, cl = (x) => min(1, max(0, x)), suave = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const eje = (x, y, z, a) => { const l = hypot(x, y, z) || 1, k = sin(a / 2) / l; return [x * k, y * k, z * k, cos(a / 2)]; }, mez = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
export const EJE = [.42, 0, -.60], GIRO = 1.15, FRENTE = .285, ALTO = 1.36, RADIO = .194;
const giro = (s) => GIRO * (s - MARCA.empuja);

// Zoom ridículo: tres tirones secos que se pasan un poco, y al final se vuelve de golpe
const golpe = (a) => (a < 0 ? 0 : 1 - exp(-a * 26) * cos(a * 34));
export function camara(s) {
  const k = max(0, MARCA.tirones.reduce((q, t) => q + golpe(s - t) / 3, 0) * (1 - golpe(s - MARCA.vuelve))), a = FRENTE + giro(min(s, MARCA.empuja)), c = [EJE[0] + RADIO * sin(a), ALTO, EJE[2] + RADIO * cos(a)];
  const m = .0022 * (1 + 2 * k); return { pos: [.95 + m * sin(s * 7), 1.5 + m * sin(s * 9 + 1), 1.45], mira: mez([.36, 1.33, -.60], c, suave(0, .34, k)), fov: 32.3 * (7.2 / 32.3) ** k };
}
const sobre = (a, y, r) => [EJE[0] + r * sin(a), y, EJE[2] + r * cos(a)];
export function carta(s) {
  const T = MARCA.empuja, u = (s - T) / (MARCA.cae - T);
  if (u < 0) { const a = FRENTE + giro(s); return { p: sobre(a, ALTO, RADIO), q: mul(eje(0, 1, 0, a), eje(0, 0, 1, .16)), dobla: .55, tuerce: .06 }; }
  const p0 = sobre(FRENTE, ALTO, RADIO), p1 = [.66, .9265, -.40], q0 = mul(eje(0, 1, 0, FRENTE), eje(0, 0, 1, .16));
  if (u < 1) { const h = MARCA.cae - T, x = u * h, vy = (p1[1] - p0[1] + 4.9 * h * h) / h; return { p: [p0[0] + (p1[0] - p0[0]) * u, p0[1] + vy * x - 4.9 * x * x, p0[2] + (p1[2] - p0[2]) * u + .24 * sin(u * PI) * (1 - .4 * u)], q: mul(eje(0, 1, 0, .5 * u), mul(eje(1, 0, 0, -PI / 2 * u - 2 * PI * u), mul(eje(0, 0, 1, .16 + .5 * u), eje(0, 1, 0, FRENTE * (1 - u))))), dobla: .55 * (1 - u), tuerce: .3 * sin(u * 9) }; }
  const a = s - MARCA.cae, b = exp(-a * 9), y = Math.abs(sin(a * 17)) * b; return { p: [p1[0] + .05 * (1 - b), p1[1] + .022 * y, p1[2] + .015 * (1 - b)], q: mul(eje(0, 1, 0, .5 + .5 * (1 - b)), mul(eje(1, 0, 0, -PI / 2 + .16 * y), eje(0, 0, 1, .66))), dobla: .1 * y, tuerce: .06 };
}
// Lonchas: salen de la hoja y caen en la bandeja. [segundo en que se suelta, altura]
const LON = [[.22, 1.42], [.38, 1.33], [.52, 1.24], [.92, 1.45], [1.08, 1.34], [1.22, 1.25], [2.16, 1.40], [2.32, 1.30]];
export function nodos(s) {
  const o = { Carne: { p: EJE, q: eje(0, 1, 0, giro(s)), v: 1 } };
  LON.forEach(([t, y], i) => { const a = s - t, f = a * 1.0, yy = y - 4.9 * f * f, fin = 1.035 + .004 * i, pone = Math.sqrt(max(0, (y - fin) / 4.9)); const k = min(a, pone), en = a > pone; o['Loncha' + (i + 1)] = { v: a > 0 ? 1 : 0, p: [.262 - .16 * k / pone + .012 * sin(i * 5), en ? fin : yy, -.475 + .055 * k / pone + .016 * sin(i * 3)], q: mul(eje(0, 1, 0, -1 + i + k * 2), en ? eje(1, .2, .1, 1.45) : eje(1, .3, .2, k * 1.45 / pone)) }; });
  return o;
}
