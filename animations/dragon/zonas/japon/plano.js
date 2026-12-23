// Plano provisional del pueblo: cámara, dragón y balón, mientras no llegue el plano.json del tráiler. Siete segundos a 30 por segundo; mismo formato.
const FPS = 30, DUR = 7;
const tramo = (l, t) => {      // curva suave por puntos [segundo, x, y, z]
  let i = l.findIndex((p) => p[0] > t) - 1; if (i < -1) i = l.length - 2; i = Math.max(0, i); const a = l[Math.max(0, i - 1)], b = l[i], c = l[i + 1], d = l[Math.min(l.length - 1, i + 2)], h = c[0] - b[0], k = Math.min(1, Math.max(0, (t - b[0]) / h));
  return [1, 2, 3].map((q) => { const m = (c[q] - a[q]) / (c[0] - a[0]), n = (d[q] - b[q]) / (d[0] - b[0]), k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * b[q] + (k3 - 2 * k2 + k) * h * m + (3 * k2 - 2 * k3) * c[q] + (k3 - k2) * h * n; });
};
const sube = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
// baja la calle a unos 14 m/s, pasa sobre la cámara a los 5 s y entra de cabeza en la poza a los 6,4
const DRAGON = [[-1, 3, 138, -613], [0, 2, 127, -600], [1.5, -1.5, 111, -579], [3, 0, 93, -557.5], [4.2, 1.5, 78, -540], [5, 1.5, 71.5, -528], [5.7, .6, 69.5, -519], [6.1, 0, 65.5, -515.6], [6.4, 0, 60.5, -515], [7, 0, 47, -514.6]];
const BOTES = 13, balon = (t) => {      // un bote cada dos o tres peldaños y, al final, a la poza
  if (t > 4.1) { const k = Math.min(1, (t - 4.1) / 0.9); return [3.2 * (1 - k), 61.9 + 3.2 * 4 * k * (1 - k) - 1.9 * k, -527 + 12 * k]; }
  const u = t / 4.1, z = -604 + 77 * (0.35 * u + 0.65 * u * u), pie = 61.9 + Math.min(1, Math.max(0, (-540 - z) / 100)) * 58.6, b = (u * BOTES) % 1; return [-2 + 5 * u + Math.sin(u * 9) * (1 - u), pie + 4 * b * (1 - b) * (1.1 + 1.2 * u), z];
};
export function plano() {
  const n = FPS * DUR + 1, t = Array.from({ length: n }, (_, i) => i / FPS), pos = t.map((x) => tramo(DRAGON, x));
  const quat = t.map((x) => { const a = tramo(DRAGON, x - 0.05), b = tramo(DRAGON, x + 0.05), d = b.map((v, i) => v - a[i]), g = Math.atan2(d[0], d[2]) * 0.6, c = Math.atan2(-d[1], Math.hypot(d[0], d[2])), s = [Math.sin(c / 2), Math.cos(c / 2)], y = [Math.sin(g / 2), Math.cos(g / 2)]; return [s[0] * y[1], y[0] * s[1], -s[0] * y[0], y[1] * s[1]]; });
  const camara = { pos: t.map((x) => [3 - 0.25 * sube(0, 5, x), 62.9 + 0.12 * sube(0, 5, x), -528]), fov: t.map(() => 40), target: t.map((x) => { const g = Math.PI * sube(4.9, 5.8, x), e = 0.36 + 0.24 * sube(4.1, 5.1, x) - 0.62 * sube(5.1, 6.1, x), r = -0.035; return [3 + 50 * Math.cos(e) * Math.sin(r + g), 62.9 + 50 * Math.sin(e), -528 - 50 * Math.cos(e) * Math.cos(r + g)]; }) };
  return { plano: 'Pueblo japonés', fps: FPS, dur: DUR, clip: 'planea', camara, dragon: { pos, quat }, balon: { pos: t.map(balon), visible: [[0, 5]] } };
}
