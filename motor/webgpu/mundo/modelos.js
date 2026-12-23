// Árboles, matas y piedras hechos aquí mismo, sin ficheros: hojas pintadas en un lienzo y mallas por fórmula. Los abetos no: son árboles escaneados.
// Vértice de 24 bytes: posición (3 f32, en alturas del modelo), normal (snorm8x4), uv (unorm16x2), extra (unorm8x4: foto, cuánto se mece, tono, luz que le llega).
import JABETO from '../arboles/assets/abeto.json';
import JJOVEN from '../arboles/assets/abeto-joven.json';
import JANCHA from '../arboles/assets/hoja-ancha.json';
import JSECO from '../arboles/assets/seco.json';
import { abreFotos } from '../arboles/fotos.js';
const azar = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const FOTOS = ['rama', 'hojas', 'seca', 'corteza'];

/** Fotos de hojas, 512 x 512 con transparencia. */
export function hojas() {
  const hace = (pinta) => { const c = new OffscreenCanvas(512, 512), x = c.getContext('2d'); x.lineCap = 'round'; pinta(x); return c.transferToImageBitmap(); };
  const tinta = (r, a, b) => { const k = r(); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join()})`; };
  return [
    hace((x) => {      // rama de abeto vista desde arriba: nace abajo y apunta hacia arriba
      const r = azar(11), aguja = (px, py, an, l, w) => { x.strokeStyle = tinta(r, [44, 62, 34], [104, 128, 72]); x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(an) * l, py + Math.sin(an) * l); x.stroke(); };
      const ramita = (px, py, an, l) => { x.strokeStyle = '#4a3a28'; x.lineWidth = 3; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(an) * l, py + Math.sin(an) * l); x.stroke(); for (let i = 0; i < l; i += 2.1) { const k = i / l, q = 15 * (1 - k * 0.45); for (const s of [-1, 1]) aguja(px + Math.cos(an) * i, py + Math.sin(an) * i, an + s * (0.95 + r() * 0.3 - k * 0.4), q * (0.75 + r() * 0.4), 2.6); } };
      x.strokeStyle = '#3f3021'; x.lineWidth = 7; x.beginPath(); x.moveTo(256, 512); x.lineTo(256, 30); x.stroke();
      for (let y = 490; y > 40; y -= 21) { const k = (512 - y) / 512, l = 235 * Math.pow(Math.sin(Math.min(1, k * 1.15 + 0.12) * Math.PI * 0.92), 0.8) + 16; for (const s of [-1, 1]) ramita(256, y + r() * 12, -Math.PI / 2 + s * (0.95 + r() * 0.18), l * (0.85 + r() * 0.25)); } ramita(256, 80, -Math.PI / 2, 74);
    }),
    hace((x) => {      // mata de hojas anchas
      const r = azar(23); for (let i = 0; i < 26; i++) { const a = r() * 6.28, l = 60 + r() * 150; x.strokeStyle = '#4b3b29'; x.lineWidth = 3; x.beginPath(); x.moveTo(256, 256); x.lineTo(256 + Math.cos(a) * l, 256 + Math.sin(a) * l); x.stroke(); }
      for (let i = 0; i < 620; i++) { const a = r() * 6.28, d = Math.pow(r(), 0.6) * 226 * (0.82 + 0.18 * Math.sin(a * 5 + 1)), l = 13 + r() * 13; x.save(); x.translate(256 + Math.cos(a) * d, 256 + Math.sin(a) * d); x.rotate(r() * 6.28); x.fillStyle = tinta(r, [58, 80, 30], [138, 160, 70]); x.beginPath(); x.ellipse(0, 0, l, l * 0.52, 0, 0, 6.3); x.fill(); x.strokeStyle = 'rgba(30,45,15,.35)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(-l, 0); x.lineTo(l, 0); x.stroke(); x.restore(); }
    }),
    hace((x) => {      // ramas sin hojas
      const r = azar(5), va = (px, py, a, l, w) => { if (w < 1.3) return; const qx = px + Math.cos(a) * l, qy = py + Math.sin(a) * l; x.strokeStyle = tinta(r, [92, 78, 62], [142, 126, 104]); x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke(); const n = 2 + (r() > 0.55 ? 1 : 0); for (let i = 0; i < n; i++) va(qx, qy, a + (r() - 0.5) * 1.5, l * (0.68 + r() * 0.22), w * 0.68); }; va(256, 512, -Math.PI / 2, 105, 16); va(256, 470, -1.1, 80, 9); va(256, 470, -2.1, 80, 9);
    }),
    hace((x) => { const r = azar(9); x.fillStyle = '#6a5a49'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 1500; i++) { x.fillStyle = tinta(r, [58, 47, 38], [140, 124, 104]); x.globalAlpha = 0.5; x.fillRect(r() * 512, r() * 540 - 28, 3 + r() * 9, 14 + r() * 60); } x.globalAlpha = 1; }),
  ];
}

class Malla {
  constructor() { this.v = []; this.i = []; }
  get n() { return this.v.length; }
  punto(p, n, u, w, foto, mece = 0, tono = 0.5, luz = 1) { const l = Math.hypot(...n) || 1; this.v.push([p, n.map((x) => x / l), u, w, foto, mece, tono, luz]); return this.v.length - 1; }
  cara(a, b, c) { this.i.push(a, b, c); }
  tronco(alto, radio, lados, y0 = 0, foto = 3) {
    for (let k = 0; k <= lados; k++) { const a = (k / lados) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); this.punto([x * radio * 1.5, y0 - 0.02, z * radio * 1.5], [x, 0.1, z], k / lados, 0, foto, 0, 0.5, 0.45); this.punto([x * radio * 0.12, alto, z * radio * 0.12], [x, 0.1, z], k / lados, 1, foto, 0.6, 0.5, 0.8); }
    const o = this.n - (lados + 1) * 2; for (let k = 0; k < lados; k++) { const q = o + k * 2; this.cara(q, q + 1, q + 2); this.cara(q + 1, q + 3, q + 2); }
  }
  lamina(c, nx, ny, w, h, foto, nor, tono, luz, mece) { const o = this.n; for (const [i, j] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) this.punto([0, 1, 2].map((k) => c[k] + nx[k] * w * i * 0.5 + ny[k] * h * j * 0.5), nor([0, 1, 2].map((k) => c[k] + nx[k] * w * i * 0.5 + ny[k] * h * j * 0.5)), i * 0.5 + 0.5, 0.5 - j * 0.5, foto, mece, tono, luz); this.cara(o, o + 2, o + 1); this.cara(o + 1, o + 2, o + 3); }
  sale() {
    const n = this.v.length, b = new ArrayBuffer(n * 24), f = new Float32Array(b), s = new Int8Array(b), u = new Uint16Array(b), y = new Uint8Array(b); let r = 0, mx = 0;
    this.v.forEach(([p, q, U, W, foto, mece, tono, luz], i) => { f.set(p, i * 6); s.set(q.map((x) => Math.round(x * 127)), i * 24 + 12); u[i * 12 + 8] = Math.min(1, Math.max(0, U)) * 65535; u[i * 12 + 9] = Math.min(1, Math.max(0, W)) * 65535; y.set([foto, mece * 255, tono * 255, luz * 255], i * 24 + 20); r = Math.max(r, Math.hypot(p[0], p[2])); mx = Math.max(mx, p[1]); });
    return { vb: new Uint8Array(b), ib: new Uint16Array(this.i.length % 2 ? [...this.i, this.i[this.i.length - 1]] : this.i), n: this.i.length, r, alto: mx };
  }
}

function piedra(cortes, sem) {      // esfera de puntos con golpes planos, como un canto roto
  const m = new Malla(), r = azar(sem), t = (1 + Math.sqrt(5)) / 2, nor = (p) => { const l = Math.hypot(...p); return p.map((x) => x / l); };
  let P = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(nor), F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const planos = Array.from({ length: 11 }, () => [nor([r() - 0.5, r() * 0.9 - 0.3, r() - 0.5]), 0.62 + r() * 0.3]);
  for (let c = 0; c < cortes; c++) { const ya = {}, medio = (a, b) => (ya[a < b ? `${a},${b}` : `${b},${a}`] ??= P.push(nor([0, 1, 2].map((k) => P[a][k] + P[b][k]))) - 1); F = F.flatMap(([a, b, d]) => { const x = medio(a, b), y = medio(b, d), z = medio(d, a); return [[a, x, z], [b, y, x], [d, z, y], [x, y, z]]; }); }
  const Q = P.map((p) => { let l = 1; for (const [n, d] of planos) { const c = p[0] * n[0] + p[1] * n[1] + p[2] * n[2]; if (c > 0.05) l = Math.min(l, d / c); } return [p[0] * l * 0.62, p[1] * l * 0.5 + 0.28, p[2] * l * 0.55]; });
  const N = Q.map(() => [0, 0, 0]); for (const [a, b, c] of F) { const u = [0, 1, 2].map((k) => Q[b][k] - Q[a][k]), w = [0, 1, 2].map((k) => Q[c][k] - Q[a][k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const q of [a, b, c]) for (let k = 0; k < 3; k++) N[q][k] += n[k]; }
  Q.forEach((p, i) => m.punto(p, N[i], 0, 0, 4, 0, 0.5, 0.45 + 0.55 * Math.min(1, Math.max(0, p[1] * 2)))); F.forEach((f) => m.cara(...f)); return m.sale();
}

// Árboles escaneados: los prepara motor/webgpu/arboles, con el mismo vértice
const REALES = {
  abeto: { ...JABETO, color: new URL('../arboles/assets/abeto-color.webp', import.meta.url).href, relieve: new URL('../arboles/assets/abeto-relieve.webp', import.meta.url).href, bin: { 'abeto-1': new URL('../arboles/assets/abeto-1.bin', import.meta.url).href, 'abeto-2': new URL('../arboles/assets/abeto-2.bin', import.meta.url).href } },
  'hoja-ancha': { ...JANCHA, color: new URL('../arboles/assets/hoja-ancha-color.webp', import.meta.url).href, relieve: new URL('../arboles/assets/hoja-ancha-relieve.webp', import.meta.url).href, bin: { 'hoja-ancha-1': new URL('../arboles/assets/hoja-ancha-1.bin', import.meta.url).href, 'hoja-ancha-3': new URL('../arboles/assets/hoja-ancha-3.bin', import.meta.url).href } },
  seco: { ...JSECO, color: new URL('../arboles/assets/seco-color.webp', import.meta.url).href, relieve: new URL('../arboles/assets/seco-relieve.webp', import.meta.url).href, bin: { 'seco-1': new URL('../arboles/assets/seco-1.bin', import.meta.url).href } },
  'abeto-joven': { ...JJOVEN, color: new URL('../arboles/assets/abeto-joven-color.webp', import.meta.url).href, relieve: new URL('../arboles/assets/abeto-joven-relieve.webp', import.meta.url).href, bin: { 'abeto-joven-1': new URL('../arboles/assets/abeto-joven-1.bin', import.meta.url).href, 'abeto-joven-2': new URL('../arboles/assets/abeto-joven-2.bin', import.meta.url).href } },
};
/** Baja las fotos de hoja de cada especie y las mallas de cada ejemplar: { nombre del ejemplar: [cerca, media] } */
export async function arbolesReales(k, comun) {
  const sale = {};
  await Promise.all(Object.entries(REALES).map(async ([esp, J]) => {
    const [fo, ...bin] = await Promise.all([abreFotos({ ...k, ...comun, url: (f) => (f.includes('-color') ? J.color : J.relieve) }, '', esp, J), ...Object.values(J.bin).map((u) => k.baja(u))]);
    Object.keys(J.bin).forEach((nom, i) => { const a = J.arboles.find((x) => x.nombre === nom), b = new Uint8Array(bin[i]); sale[nom] = a.mallas.map((m) => ({ vb: b.slice(m.v[0], m.v[0] + m.v[1] * 24), ib: new Uint32Array(b.slice(m.i[0], m.i[0] + m.i[1] * 4).buffer), n: m.i[1], real: { ...fo, corteza: J.corteza } })); });
  }));
  return sale;
}

// La misma copa con una hoja de cada `parte`, más grandes, y solo los troncos gordos: para sombras y para verla pequeña
function ralea(m, parte, crece) {
  const vb = m.vb.slice(), P = new Float32Array(vb.buffer), I = m.ib, p = Uint32Array.from({ length: vb.length / 24 }, (_, i) => i), f = (x) => { while (p[x] !== x) x = p[x] = p[p[x]]; return x; }, trozos = new Map(), sale = [];
  for (let i = 0; i < I.length; i += 3) { p[f(I[i])] = f(I[i + 1]); p[f(I[i + 1])] = f(I[i + 2]); }
  for (let i = 0; i < I.length; i += 3) { const r = f(I[i]); if (!trozos.has(r)) trozos.set(r, []); trozos.get(r).push(I[i], I[i + 1], I[i + 2]); }
  let n = 0; for (const t of trozos.values()) {
    if (vb[t[0] * 24 + 20] === m.real.corteza) { if (t.length > 90) sale.push(...t); continue; } if (n++ % parte) continue;
    const q = [...new Set(t)], c = [0, 1, 2].map((k) => q.reduce((a, i) => a + P[i * 6 + k], 0) / q.length); for (const i of q) for (let k = 0; k < 3; k++) P[i * 6 + k] = c[k] + (P[i * 6 + k] - c[k]) * crece; sale.push(...t);
  }
  return { ...m, vb, ib: new Uint32Array(sale), n: sale.length };
}
const conSombra = (l, parte = 4, crece = 1.8) => [...l, ralea(l[1], parte, crece)];

/** Modelos con su versión de cerca y su versión ligera; la tercera, si la hay, es para la sombra. La lejana es una foto por ángulo que se saca al arrancar. */
export const modelos = (reales) => ({
  abeto: reales['abeto-1'],
  esbelto: reales['abeto-2'],
  frondoso: conSombra(reales['hoja-ancha-1']),
  mata: conSombra([reales['hoja-ancha-3'][1], ralea(reales['hoja-ancha-3'][1], 3, 1.6)], 5, 2.1),
  piedra: [piedra(3, 41), piedra(1, 41)],
  seco: conSombra(reales['seco-1'], 3, 1.5),
  joven: reales['abeto-joven-1'],
  joven2: reales['abeto-joven-2'],
});
