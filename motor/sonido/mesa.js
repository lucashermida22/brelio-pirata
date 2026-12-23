// La mesa de mezclas, en el hilo de sonido: aunque la imagen se atasque, aquí no se nota. Una entrada por grupo, una salida, con los canales que haga falta.
// grave: { canal: 3, grupos: ['efectos'], vol: -8 }: además de sonar en su sitio, los graves de esos grupos van al subwoofer.
// reglas: [{ manda: 'criatura', aparta: { musica: 5, ambiente: 7 }, desde: -34, hasta: -20, baja: .06, sube: .5 }]
//   cuando «manda» pasa de «desde» dB empieza a apartar a los demás, y llega a los dB indicados en «hasta». Si dos reglas apartan al mismo, vale la mayor: no se suman.
// Al final, un limitador que mira 5 ms por delante: nada pasa del techo y no cruje.
class Mesa extends AudioWorkletProcessor {
  constructor({ processorOptions: o }) {
    super(); const n = o.grupos.length, M = this.M = o.canales || 2; this.grave = o.grave && { canal: o.grave.canal, de: o.grave.grupos.map((k) => o.grupos.indexOf(k)).filter((i) => i >= 0), v: 10 ** (o.grave.vol / 20), k: 1 - Math.exp(-2 * Math.PI * 120 / sampleRate), z: new Float64Array(4) }; this.gru = o.grupos; this.e = new Float64Array(n); this.pasa = new Float64Array(n * M); this.red = new Float64Array(n); this.ap = new Float64Array(n); this.gan = 10 ** (o.ganancia / 20); this.techo = 10 ** (o.techo / 20);
    this.reglas = o.reglas.map((r) => ({ desde: -34, hasta: -20, baja: .06, sube: .5, ...r, i: o.grupos.indexOf(r.manda), a: Object.entries(r.aparta).map(([k, v]) => [o.grupos.indexOf(k), v]) }));
    this.N = Math.round(sampleRate * .005); this.cola = Array.from({ length: M }, () => new Float32Array(this.N)); this.pide = new Float32Array(this.N).fill(1); this.w = 0; this.g = 1; this.cab = 1; this.cuenta = 0; this.max = 0;
    this.kE = 1 - Math.exp(-128 / (sampleRate * .03)); this.kH = 1 - Math.exp(-2 * Math.PI * 120 / sampleRate); this.kS = 1 - Math.exp(-1 / (sampleRate * .12)); this.port.onmessage = () => { this.fuera = true; };
  }
  process(ent, [sal]) {
    const { M } = this, m = sal[0].length, n = this.gru.length, B = this.grave;
    for (let i = 0; i < n; i++) {                                       // cuánto suena cada grupo, sin contar los graves de debajo de 120 Hz, que engañan
      const x = ent[i]; let s = 0; for (let c = 0; c < x.length; c++) { let z = this.pasa[i * M + c]; const q = x[c]; for (let k = 0; k < m; k++) { z += (q[k] - z) * this.kH; const v = q[k] - z; s += v * v; } this.pasa[i * M + c] = z; }
      this.e[i] += (s / m - this.e[i]) * this.kE; this.ap[i] = 0;
    }
    for (const r of this.reglas) { const d = 10 * Math.log10(this.e[r.i] + 1e-12), q = Math.min(1, Math.max(0, (d - r.desde) / (r.hasta - r.desde))); for (const [j, v] of r.a) if (q * v > this.ap[j]) { this.ap[j] = q * v; this.kb = r.baja; this.ks = r.sube; } }
    for (let i = 0; i < n; i++) {
      const antes = 10 ** (-this.red[i] / 20), t = this.ap[i] > this.red[i] ? (this.kb || .06) : (this.ks || .5); this.red[i] += (this.ap[i] - this.red[i]) * (1 - Math.exp(-m / (sampleRate * t)));
      const x = ent[i]; if (!x.length) continue; const g = 10 ** (-this.red[i] / 20), paso = (g - antes) / m, bajo = B && B.de.includes(i); for (let c = 0; c < M; c++) { const a = x[c] || (c < 2 ? x[0] : null); if (!a) continue; const S = sal[c]; for (let k = 0; k < m; k++) S[k] += a[k] * (antes + paso * k) * this.gan; if (bajo && c !== B.canal) { this.bajos ??= new Float32Array(m); for (let k = 0; k < m; k++) this.bajos[k] += a[k] * g * this.gan; } }
    }
    if (B && this.bajos) { const { z, k: q } = B, S = sal[B.canal]; for (let k = 0; k < m; k++) { let v = this.bajos[k] * B.v; for (let j = 0; j < 4; j++) v = z[j] += (v - z[j]) * q; S[k] += v; } this.bajos.fill(0); }
    const { N, cola, pide } = this;
    for (let k = 0; k < m; k++) {
      let p = 0; for (let c = 0; c < M; c++) { const v = Math.abs(sal[c][k]); if (v > p) p = v; } const q = p > this.techo ? this.techo / p : 1; pide[this.w] = q; if (q <= this.cab) { this.cab = q; this.vive = N; } else if (--this.vive <= 0) { let v = 1; for (let i = 0; i < N; i++) if (pide[i] < v) v = pide[i]; this.cab = v; this.vive = 1; }
      this.g += this.cab < this.g ? Math.max(this.cab - this.g, -(1 - this.cab) / N * 1.5) : (this.cab - this.g) * this.kS;
      const j = (this.w + 1) % N, t = this.techo; for (let c = 0; c < M; c++) { const a = cola[c][j]; cola[c][this.w] = sal[c][k]; sal[c][k] = Math.min(t, Math.max(-t, a * this.g)); } this.w = j; if (p > this.max) this.max = p;
    }
    if (++this.cuenta >= 12) { this.cuenta = 0; const x = { limita: 20 * Math.log10(this.g), pico: 20 * Math.log10(this.max + 1e-9) }; this.gru.forEach((k, i) => { x[k] = [10 * Math.log10(this.e[i] + 1e-9), -this.red[i]]; }); this.port.postMessage(x); this.max = 0; }
    return !this.fuera;
  }
}
registerProcessor('mesa', Mesa);
