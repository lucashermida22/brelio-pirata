// Lector del paquete «ATR1» que escribe tools/ana_atrezo.py: mallas en diferencias y planos de bytes, comprimidas con gzip.
export async function abrePaquete(E, url) {
  const r = await fetch(url); if (!r.ok) throw new Error('falta ' + url); let ab = await r.arrayBuffer(); const s = new Uint8Array(ab, 0, 2);
  if (s[0] === 0x1f && s[1] === 0x8b) ab = await new Response(new Blob([ab]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const nj = new DataView(ab).getUint32(4, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 8, nj))), B = new Uint8Array(ab, 8 + nj), O = { datos: {}, geo: {}, extras: J.x };
  const abre = (k) => {
    const n = k.n; let o = k.o; const lee = () => { const v = new Int32Array(n); for (let i = 0, a = 0; i < n; i++) { const z = B[o + i] | (B[o + n + i] << 8); a += z & 1 ? -((z + 1) >> 1) : z >> 1; v[i] = a; } o += n * 2; return v; };
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), d = { position: P, normal: N }, qp = 1 / (2 ** J.pb - 1), qn = 2 / (2 ** k.nb - 1), qu = 1 / (2 ** J.ub - 1);
    for (let j = 0; j < 3; j++) { const v = lee(); for (let i = 0; i < n; i++) P[i * 3 + j] = k.lo[j] + v[i] * qp * k.s[j]; }
    const a = lee(), b = lee(); for (let i = 0; i < n; i++) { let x = a[i] * qn - 1, z = b[i] * qn - 1; const y = 1 - Math.abs(x) - Math.abs(z); if (y < 0) { const t = x; x = (1 - Math.abs(z)) * (x >= 0 ? 1 : -1); z = (1 - Math.abs(t)) * (z >= 0 ? 1 : -1); } const l = Math.hypot(x, y, z) || 1; N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l; }
    if (k.u) { const U = d.uv = new Float32Array(n * 2); for (let j = 0; j < 2; j++) { const v = lee(); for (let i = 0; i < n; i++) U[i * 2 + j] = k.u[j] + v[i] * qu * k.u[2 + j]; } }
    if (k.c) { const C = d.color = new Uint8Array(n * 4); for (let j = 0; j < 4; j++) { const v = lee(); for (let i = 0; i < n; i++) C[i * 4 + j] = Math.min(255, v[i]); } }
    const m = k.i, I = d.index = n > 65535 ? new Uint32Array(m) : new Uint16Array(m); for (let i = 0, h = 0; i < m; i++) { const v = h - (B[o + i] | (B[o + m + i] << 8)); I[i] = v; if (v === h) h++; } return d;
  };
  for (const n in J.m) { let d = null, g = null; Object.defineProperty(O.datos, n, { enumerable: true, get: () => (d ||= abre(J.m[n])) }); Object.defineProperty(O.geo, n, { enumerable: true, get: () => (g ||= E.geo(O.datos[n])) }); }
  return O;
}
