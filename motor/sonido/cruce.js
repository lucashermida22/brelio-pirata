// Con dos altavoces, cada oído oye también el altavoz del otro lado, y ese cruce aplasta el espacio contra la mesa. Esto lo resta, para que un sonido hecho para auriculares (HRTF) salga de los altavoces y rodee.
// Solo se toca la diferencia entre canales: lo que está en el centro sale tal cual, así que no cambia de timbre.
//   lo que oye cada oído con un altavoz a cada lado: suma × (1 + q), diferencia × (1 − q), con q = lo que llega al oído de lejos entre lo que llega al de cerca
//   si la diferencia se multiplica antes por (1 + q) / (1 − q), las dos llegan igual y es como llevar auriculares
// Llevado al límite, el refuerzo exigiría la cabeza quieta al milímetro. Por eso tiene tope, y solo actúa entre 150 Hz y 7 kHz.
const C = 343, CABEZA = .0875;

// q para un altavoz a «g» grados del centro. Cabeza redonda: Woodworth para el tiempo, Brown y Duda (1998) para la sombra
export function sombra(g, f) {
  const a = g * Math.PI / 180, t = CABEZA / C * (a + Math.sin(a)), w = f * Math.PI * CABEZA / C, H = (th) => { const al = 1.05 + .95 * Math.cos(th * 1.2), d = 1 + w * w; return [(1 + al * w * w) / d, (al * w - w) / d]; };
  const c = H(Math.PI / 2 + a), i = H(Math.PI / 2 - a), m = i[0] ** 2 + i[1] ** 2, r = [(c[0] * i[0] + c[1] * i[1]) / m, (c[1] * i[0] - c[0] * i[1]) / m], p = -2 * Math.PI * f * t, x = Math.cos(p), y = Math.sin(p); return [r[0] * x - r[1] * y, r[0] * y + r[1] * x];
}
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Respuesta de 4 canales para un ConvolverNode: izq→izq, izq→der, der→izq, der→der
export function sinCruce(ac, { angulo = 30, tope = 8 } = {}) {
  const N = 1024, S = ac.sampleRate, re = new Float64Array(N / 2 + 1), im = new Float64Array(N / 2 + 1), D = 256, T = 10 ** (tope / 20), d = new Float64Array(N);
  for (let k = 0; k <= N / 2; k++) {
    const f = k * S / N, [a, b] = sombra(angulo, f), m = (1 - a) ** 2 + b * b + 1e-6; let x = (1 - a * a - b * b) / m, y = 2 * b / m; const g = Math.hypot(x, y) || 1, l = T * Math.tanh(g / T) / g, q = suave(90, 220, f) * (1 - suave(5000, 8000, f));      // (1+q)/(1−q), con el tope suave
    x = 1 + (x * l - 1) * q; y = y * l * q; re[k] = x; im[k] = y;
  }
  for (let n = 0; n < N; n++) { let s = re[0] + re[N / 2] * Math.cos(Math.PI * (n - D)); for (let k = 1; k < N / 2; k++) { const w = 2 * Math.PI * k * (n - D) / N; s += 2 * (re[k] * Math.cos(w) - im[k] * Math.sin(w)); } d[n] = s / N * (n < 64 ? n / 64 : n > N - 256 ? (N - n) / 256 : 1); }
  const h = ac.createBuffer(4, N, S); for (let c = 0; c < 4; c++) { const x = h.getChannelData(c), mismo = c === 0 || c === 3; for (let n = 0; n < N; n++) x[n] = .5 * ((n === D ? 1 : 0) + (mismo ? d[n] : -d[n])); } return h;
}
