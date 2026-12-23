// La mesa de mezclas, en el hilo de sonido: aunque la imagen se atasque, aquí no se nota. Una entrada por grupo, una salida.
// reglas: [{ manda: 'criatura', aparta: { musica: 5, ambiente: 7 }, desde: -34, hasta: -20, baja: .06, sube: .5 }]
//   cuando «manda» pasa de «desde» dB empieza a apartar a los demás, y llega a los dB indicados en «hasta». Si dos reglas apartan al mismo, vale la mayor: no se suman.
// Al final, un limitador que mira 5 ms por delante: nada pasa del techo y no cruje.
class Mesa extends AudioWorkletProcessor {
  constructor({ processorOptions: o }) {
    super(); const n = o.grupos.length; this.gru = o.grupos; this.e = new Float64Array(n); this.pasa = new Float64Array(n * 2); this.red = new Float64Array(n); this.ap = new Float64Array(n); this.gan = 10 ** (o.ganancia / 20); this.techo = 10 ** (o.techo / 20);
    this.reglas = o.reglas.map((r) => ({ desde: -34, hasta: -20, baja: .06, sube: .5, ...r, i: o.grupos.indexOf(r.manda), a: Object.entries(r.aparta).map(([k, v]) => [o.grupos.indexOf(k), v]) }));
    this.N = Math.round(sampleRate * .005); this.cola = [new Float32Array(this.N), new Float32Array(this.N)]; this.pide = new Float32Array(this.N).fill(1); this.w = 0; this.g = 1; this.cab = 1; this.cuenta = 0; this.max = 0;
    this.kE = 1 - Math.exp(-128 / (sampleRate * .03)); this.kH = 1 - Math.exp(-2 * Math.PI * 120 / sampleRate); this.kS = 1 - Math.exp(-1 / (sampleRate * .12));
  }
  process(ent, [sal]) {
    const [L, R] = sal, m = L.length, n = this.gru.length;
    for (let i = 0; i < n; i++) {                                       // cuánto suena cada grupo, sin contar los graves de debajo de 120 Hz, que engañan
      const x = ent[i]; let s = 0; for (let c = 0; c < x.length; c++) { let z = this.pasa[i * 2 + c]; const q = x[c]; for (let k = 0; k < m; k++) { z += (q[k] - z) * this.kH; const v = q[k] - z; s += v * v; } this.pasa[i * 2 + c] = z; }
      this.e[i] += (s / m - this.e[i]) * this.kE; this.ap[i] = 0;
    }
    for (const r of this.reglas) { const d = 10 * Math.log10(this.e[r.i] + 1e-12), q = Math.min(1, Math.max(0, (d - r.desde) / (r.hasta - r.desde))); for (const [j, v] of r.a) if (q * v > this.ap[j]) { this.ap[j] = q * v; this.kb = r.baja; this.ks = r.sube; } }
    for (let i = 0; i < n; i++) {
      const antes = 10 ** (-this.red[i] / 20), t = this.ap[i] > this.red[i] ? (this.kb || .06) : (this.ks || .5); this.red[i] += (this.ap[i] - this.red[i]) * (1 - Math.exp(-m / (sampleRate * t)));
      const x = ent[i]; if (!x.length) continue; const g = 10 ** (-this.red[i] / 20), paso = (g - antes) / m, a = x[0], b = x[1] || x[0]; for (let k = 0; k < m; k++) { const v = (antes + paso * k) * this.gan; L[k] += a[k] * v; R[k] += b[k] * v; }
    }
    const { N, cola, pide } = this;
    for (let k = 0; k < m; k++) {
      const p = Math.max(Math.abs(L[k]), Math.abs(R[k])), q = p > this.techo ? this.techo / p : 1; pide[this.w] = q; if (q <= this.cab) { this.cab = q; this.vive = N; } else if (--this.vive <= 0) { let v = 1; for (let i = 0; i < N; i++) if (pide[i] < v) v = pide[i]; this.cab = v; this.vive = 1; }
      this.g += this.cab < this.g ? Math.max(this.cab - this.g, -(1 - this.cab) / N * 1.5) : (this.cab - this.g) * this.kS;
      const j = (this.w + 1) % N, a = cola[0][j], b = cola[1][j]; cola[0][this.w] = L[k]; cola[1][this.w] = R[k]; this.w = j;
      const t = this.techo; L[k] = Math.min(t, Math.max(-t, a * this.g)); R[k] = Math.min(t, Math.max(-t, b * this.g)); if (p > this.max) this.max = p;
    }
    if (++this.cuenta >= 12) { this.cuenta = 0; const x = { limita: 20 * Math.log10(this.g), pico: 20 * Math.log10(this.max + 1e-9) }; this.gru.forEach((k, i) => { x[k] = [10 * Math.log10(this.e[i] + 1e-9), -this.red[i]]; }); this.port.postMessage(x); this.max = 0; }
    return true;
  }
}
registerProcessor('mesa', Mesa);
