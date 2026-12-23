// Un sonido suelto a un equipo de varios altavoces, en el hilo de sonido. x, y, z: hacia dónde queda (derecha, arriba, −Z delante), como en un PannerNode.
// En cada anillo de altavoces suena entre los dos más cercanos, con potencia constante. Si hay altavoces en el techo, la altura reparte entre los dos anillos; si no los hay, lo que está justo encima se abre a todos.
class Reparto extends AudioWorkletProcessor {
  static get parameterDescriptors() { return ['x', 'y', 'z'].map((name) => ({ name, defaultValue: name === 'z' ? -1 : 0, automationRate: 'k-rate' })); }
  constructor({ processorOptions: { altavoces } }) {
    super(); this.n = altavoces.length; this.g = null; const anillo = (alto) => altavoces.map((a, i) => a && !!a[1] === alto && { i, a: a[0] }).filter(Boolean).sort((p, q) => p.a - q.a); this.bajo = anillo(false); this.alto = anillo(true); this.q = new Float32Array(this.n);
    this.vivo = true; this.port.onmessage = () => { this.vivo = false; };
  }
  pon(L, az, fuerza, abre) {                                             // fuerza y abre son potencias
    const n = L.length; for (let k = 0; k < n; k++) { const a = L[k], b = L[(k + 1) % n], ancho = (b.a - a.a + 360) % 360, d = (az - a.a + 360) % 360; if (d < ancho) { const u = d / ancho * Math.PI / 2; this.q[a.i] += fuerza * Math.cos(u) ** 2; this.q[b.i] += fuerza * Math.sin(u) ** 2; break; } }
    if (abre > 0) { let m = 0; for (const s of L) if (s.a) m++; for (const s of L) if (s.a) this.q[s.i] += abre / m; }                                 // el centro no: juntaría delante lo que rodea
  }
  process([ent], [sal], P) {
    const x = P.x[0], y = P.y[0], z = P.z[0], l = Math.hypot(x, y, z) || 1, az = Math.atan2(x, -z) * 180 / Math.PI, h = Math.max(0, y / l), llano = (x * x + z * z) / (l * l), q = this.q.fill(0);
    if (this.alto.length) { const s = h * h; this.pon(this.bajo, az, (1 - s) * Math.max(llano, .5), (1 - s) * (1 - Math.max(llano, .5))); this.pon(this.alto, az, s * (1 - s), s * s); } else this.pon(this.bajo, az, llano, 1 - llano);
    for (let i = 0; i < this.n; i++) q[i] = Math.sqrt(q[i]); this.g ??= q.slice(); const e = ent[0]; if (e) for (let i = 0; i < this.n; i++) { const a = this.g[i], p = (q[i] - a) / e.length, s = sal[i]; if (a || p) for (let k = 0; k < e.length; k++) s[k] = e[k] * (a + p * k); } this.g.set(q); return this.vivo;
  }
}
registerProcessor('reparto', Reparto);
