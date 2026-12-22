// Letra: la de la tele (Saira) y la de cada selección, y el vinilo con el que se estampan nombres y dorsales
import { TAU, mk, alpha, luma, rnd } from './tela.js';

export const FONT = 'SairaSel';
export const font = (px, weight = 700, stretch = 'condensed') => `${stretch} ${weight} ${px}px ${FONT}, "Plus Jakarta Sans", system-ui, sans-serif`;
const PROPIA = ['es', 'ar', 'br', 'fr', 'pt', 'en', 'de', 'it', 'nl', 'hr', 'uy', 'mx', 'jp', 'ma', 'co', 'sc', 'no', 'pl'];   // hud/fonts/pais/<id>.woff2, ver tools/letras.py
const LATIN = 'U+0000-00FF,U+0131,U+2000-206F,U+20AC,U+2122,U+2212', LATIN_EXT = 'U+0100-0130,U+0132-017F';
const trae = (name, url, unicodeRange, more = {}) => { const f = new FontFace(name, `url(${url}) format("woff2")`, { unicodeRange, ...more }); document.fonts.add(f); return f.load().catch(() => null); };   // si una falta, se escribe con Saira
export const cargaLetras = () => Promise.all([
  trae(FONT, new URL('../hud/fonts/saira.woff2', import.meta.url).href, LATIN, { weight: '100 900', stretch: '50% 125%' }),
  trae(FONT, new URL('../hud/fonts/saira-ext.woff2', import.meta.url).href, LATIN_EXT, { weight: '100 900', stretch: '50% 125%' }),
  ...PROPIA.map((id) => trae('Dorsal' + id, new URL(`../hud/fonts/pais/${id}.woff2`, import.meta.url).href, LATIN)),
  trae('Dorsalhr', new URL('../hud/fonts/pais/hr-ext.woff2', import.meta.url).href, LATIN_EXT), trae('Dorsalpl', new URL('../hud/fonts/pais/pl-ext.woff2', import.meta.url).href, LATIN_EXT),
]);
export const letra = (c, px) => (PROPIA.includes(c.id) ? `${px}px Dorsal${c.id}, ${FONT}, sans-serif` : font(px, 700, 'condensed'));
const caps = new Map();
export function altoMayus(c) {   // altura real de un dorsal en esta letra, en em
  if (caps.has(c.id)) return caps.get(c.id); const g = mk(4).getContext('2d'); g.font = letra(c, 200); const v = g.measureText('17').actualBoundingBoxAscent / 200 || 0.7; caps.set(c.id, v); return v;
}

// √ ∞ π no vienen en casi ninguna letra: van dibujados, en em
const raro = {
  π: [0.7, () => { const p = new Path2D(); [[0.02, -0.52], [0.02, -0.7], [0.66, -0.7], [0.66, -0.52], [0.57, -0.52], [0.57, -0.17], [0.66, -0.17], [0.66, 0], [0.38, 0], [0.38, -0.52], [0.29, -0.52], [0.29, 0], [0.1, 0], [0.1, -0.52]].forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; }],
  '√': [0.62, () => { const p = new Path2D(); [[0, -0.36], [0.16, -0.42], [0.25, -0.2], [0.4, -0.7], [0.66, -0.7], [0.66, -0.58], [0.5, -0.58], [0.31, 0], [0.2, 0], [0.1, -0.27], [0.03, -0.25]].forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; }],
  '∞': [0.98, () => { const p = new Path2D(), y = -0.35; for (const [a, b] of [[0.235, 0.115]]) { p.moveTo(0.49, y); p.bezierCurveTo(0.4, y - a * 1.35, 0.04, y - a * 1.35, 0.04, y); p.bezierCurveTo(0.04, y + a * 1.35, 0.4, y + a * 1.35, 0.49, y); p.bezierCurveTo(0.58, y - a * 1.35, 0.94, y - a * 1.35, 0.94, y); p.bezierCurveTo(0.94, y + a * 1.35, 0.58, y + a * 1.35, 0.49, y); p.closePath(); for (const s of [-1, 1]) { const x = 0.49 + s * 0.235; p.moveTo(x - b, y); p.arc(x, y, b * 0.9, Math.PI, Math.PI + TAU * (s < 0 ? 1 : -1), s > 0); p.closePath(); } } return p; }],
};
const trazo = {}, cap = (px, k) => px * k / 0.7;
const ancho = (g, c, px, k) => (raro[c] ? raro[c][0] * cap(px, k) : 0);
// Compone un texto letra a letra (con arco opcional) y llama a draw(letra) con el lienzo ya colocado
function run(g, text, x, y, px, k, f, { arc = 0, track = 0, sx = 1 } = {}, draw) {
  g.font = f; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const cs = [...text];
  const adv = cs.map((c, i) => { const n = cs[i + 1]; return (raro[c] ? ancho(g, c, px, k) : g.measureText(c + (n && !raro[n] ? n : '')).width - (n && !raro[n] ? g.measureText(n).width : 0)) + track; });
  const W = (adv.reduce((a, b) => a + b, 0) - track) * sx; let cx = -W / 2;
  cs.forEach((c, i) => {
    const w = adv[i] * sx, m = cx + w / 2; g.save();
    if (arc) { const a = m / arc; g.translate(x + Math.sin(a) * arc, y + arc - Math.cos(a) * arc); g.rotate(a); } else g.translate(x + m, y);
    g.scale(sx, 1); g.translate(-adv[i] / 2, 0); draw(c); g.restore(); cx += w;
  });
}
const glyph = (g, px, k, mode) => (c) => { if (raro[c]) { const z = cap(px, k), lw = g.lineWidth; g.save(); g.scale(z, z); g.lineWidth = lw / z; g[mode](trazo[c] ||= raro[c][1](), ...(mode === 'fill' ? ['nonzero'] : [])); g.restore(); } else g[mode + 'Text'](c, 0, 0); };
const mide = (g, text, px, k, f) => { g.font = f; let w = 0, t = ''; for (const c of text) if (raro[c]) w += ancho(g, c, px, k); else t += c; return w + g.measureText(t).width; };

// Acabado del dorsal: (g, x0, y0, ancho, alto, color base, segundo color, tercero). Se pinta solo dentro de la cifra
const FX = {
  perf(g, x, y, w, h, a) { g.fillStyle = luma(a) > 0.5 ? 'rgba(0,0,0,.22)' : 'rgba(255,255,255,.22)'; for (let q = y + h * 0.52, j = 0; q < y + h; q += 5.2, j++) for (let p = x + (j % 2 ? 3 : 0); p < x + w; p += 6) { g.beginPath(); g.arc(p, q, 0.5 + 1.35 * ((q - y - h * 0.52) / (h * 0.48)), 0, TAU); g.fill(); } },
  rayas(g, x, y, w, h, a, b) { g.fillStyle = b; for (let q = y + h * 0.58, t = h * 0.012; q < y + h; q += h * 0.082, t += h * 0.007) g.fillRect(x, q, w, t); },   // empieza bajo la mitad: el 4-4-2 tiene que seguir leyéndose
  degradado(g, x, y, w, h, a, b) { const q = g.createLinearGradient(0, y + h * 0.15, 0, y + h); q.addColorStop(0, alpha(b, 0)); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x, y, w, h); },
  mitad(g, x, y, w, h, a, b) { g.fillStyle = b; g.beginPath(); g.moveTo(x, y + h * 0.62); g.lineTo(x + w, y + h * 0.4); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill(); },
  marmol(g, x, y, w, h, a, b) { const r = rnd(476); for (let i = 0; i < 16; i++) { g.strokeStyle = alpha(i % 4 ? '#8d97ad' : b, 0.2 + r() * 0.45); g.lineWidth = 0.6 + r() * 2.4; let p = x + r() * w, q = y - 8; g.beginPath(); g.moveTo(p, q); while (q < y + h) { p += (r() - 0.35) * 26; q += 8 + r() * 18; g.lineTo(p, q); } g.stroke(); } },
  damero(g, x, y, w, h, a, b) { const s = h / 11; g.fillStyle = b; for (let j = 0; j < 5; j++) for (let i = 0; i * s < w; i++) if ((i + j) % 2) { const k = 0.35 + j * 0.2; g.fillRect(x + i * s + (s - s * Math.min(1, k)) / 2, y + h - (5 - j) * s + (s - s * Math.min(1, k)) / 2, s * Math.min(1, k), s * Math.min(1, k)); } },
  azulejo(g, x, y, w, h, a, b, c) { const s = h / 6; for (let j = 3; j < 7; j++) for (let i = 0; i * s < w; i++) { const p = x + (i + 0.5) * s, q = y + (j + 0.1) * s, t = s * 0.3; g.fillStyle = (i + j) % 2 ? b : c; for (const r of [0, Math.PI / 4]) { g.save(); g.translate(p, q); g.rotate(r); g.fillRect(-t, -t, t * 2, t * 2); g.restore(); } g.fillStyle = a; g.beginPath(); g.arc(p, q, s * 0.12, 0, TAU); g.fill(); } },
  tartan(g, x, y, w, h, a, b, c) { const s = h / 4.4; for (const [o, t, k] of [[0, 0.42, alpha(b, 0.55)], [0.62, 0.16, alpha(c, 0.7)]]) { g.fillStyle = k; for (let p = x + o * s; p < x + w; p += s) g.fillRect(p, y, t * s, h); for (let q = y + o * s; q < y + h; q += s) g.fillRect(x, q, w, t * s); } },
  greca(g, x, y, w, h, a, b) { const u = h / 30; g.fillStyle = b; for (const top of [y + h * 0.62, y + h * 0.82]) for (let p = x; p < x + w; p += u * 8) { g.fillRect(p, top, u * 7, u); g.fillRect(p + u * 6, top, u, u * 4); g.fillRect(p + u * 2, top + u * 3, u * 5, u); g.fillRect(p + u * 2, top + u * 1.7, u, u * 2); g.fillRect(p, top + u * 4.6, u * 8, u * 0.7); } },
  trama(g, x, y, w, h, a, b) { g.fillStyle = b; const s = h / 26; for (let j = 0; j < 15; j++) for (let i = 0; i * s < w; i++) { g.beginPath(); g.arc(x + (i + (j % 2) / 2) * s, y + h - j * s, s * 0.62 * (1 - j / 15), 0, TAU); g.fill(); } },
  llama(g, x, y, w, h, a, b, c) { for (const [k, col, u] of [[0.5, b, 44], [0.27, c, 30]]) { g.fillStyle = col; g.beginPath(); g.moveTo(x, y + h); for (let p = x, i = 0; p < x + w; p += u, i++) { const t = y + h * (1 - k * (0.7 + 0.3 * ((i * 7) % 3))); g.quadraticCurveTo(p + u * 0.05, t + h * 0.12, p + u * 0.5, t); g.quadraticCurveTo(p + u * 0.55, t + h * 0.14, p + u, y + h * (1 - k * 0.35)); } g.lineTo(x + w, y + h); g.fill(); } },
  liso() {},
};

let layer = null;
export const sueltaLienzo = () => { layer = null; };
// Una letra que la tipografía del país no tiene (un Łukasz con Brasil) se queda sin su adorno
const SUYAS = { hr: /[ĆČŠŽĐ]/, pl: /[ĄĆĘŁŃŚŹŻ]/ };
const limpia = (t, c) => t.replace(/[\u0100-\u017f]/g, (q) => (SUYAS[c.id]?.test(q) ? q : { Ł: 'L', Đ: 'D', Œ: 'OE', ı: 'I' }[q] || q.normalize('NFD')[0]));
// Vinilo termosellado. num = { c: relleno, borde, linea, pespunte, sombra, fx, a, b }. Quepa lo que quepa: primero se estrecha la letra y luego se encoge
export function print(g, s, c, text, cx, base, capH, num, { maxW = 300, arc = 0, track = 0, box = [512, 0, 512, 576], fx = true, min = 0.7 } = {}) {
  text = limpia(text, c); const k = altoMayus(c); let px = capH / k, f = letra(c, px), sx = 1; const g0 = g; let w = mide(g0, text, px, k, f) + track * ([...text].length - 1);
  if (num.borde) maxW -= Math.max(4, capH * 0.08);
  if (w > maxW) { sx = Math.max(min, maxW / w); if (w * sx > maxW + 0.5) { const q = maxW / (w * sx); px *= q; base -= capH * (1 - q) * 0.5; capH *= q; f = letra(c, px); w = mide(g0, text, px, k, f) + track * ([...text].length - 1); } }
  const [bx, by, bw, bh] = box, W = Math.ceil(bw * s), H = Math.ceil(bh * s);
  layer ||= mk(W, H); if (layer.width < W || layer.height < H) { layer.width = Math.max(layer.width, W); layer.height = Math.max(layer.height, H); }
  const l = layer.getContext('2d'), T = () => l.setTransform(s, 0, 0, s, -bx * s, -by * s); l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1; l.setLineDash([]); l.clearRect(0, 0, layer.width, layer.height); T(); l.lineJoin = 'round'; l.miterLimit = 2;
  const all = (mode, dx = 0, dy = 0) => run(l, text, cx + dx, base + dy, px, k, f, { arc, track, sx }, glyph(l, px, k, mode)), x0 = cx - (w * sx) / 2 - 6, bw2 = w * sx + 12, borde = Math.max(3.6, capH * 0.075);
  l.fillStyle = num.c; all('fill'); l.globalCompositeOperation = 'source-atop';
  if (fx) { l.save(); (FX[num.fx] || FX.liso)(l, x0, base - capH, bw2, capH, num.c, num.a, num.b); l.restore(); }
  if (fx && num.linea) { const d = capH * 0.035; l.strokeStyle = num.linea; l.lineWidth = d * 3.3; all('stroke'); l.strokeStyle = num.c; l.lineWidth = d * 2; all('stroke'); }
  if (fx && num.pespunte) { const d = capH * 0.022; l.strokeStyle = num.pespunte; l.lineWidth = d * 4; l.setLineDash([capH * 0.036, capH * 0.026]); all('stroke'); l.setLineDash([]); l.strokeStyle = num.c; l.lineWidth = d * 2.6; all('stroke'); }
  l.globalCompositeOperation = 'destination-over'; const o = capH * 0.045;
  if (num.borde) { l.strokeStyle = num.borde; l.lineWidth = borde; all('stroke'); }
  if (num.sombra) { l.fillStyle = l.strokeStyle = num.sombra; l.lineWidth = num.borde ? borde : 0.01; for (let i = 1; i <= 4; i++) { all('fill', (o * i) / 4, (o * i) / 4); if (num.borde) all('stroke', (o * i) / 4, (o * i) / 4); } }
  l.globalCompositeOperation = 'source-over';
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const X = bx * s, Y = by * s, A = [0, 0, W, H]; g.shadowColor = 'rgba(0,0,0,.42)'; g.shadowBlur = 2.6 * s; g.shadowOffsetY = 1.5 * s; g.drawImage(layer, ...A, X, Y, W, H); g.restore();
  // canto iluminado: la misma letra, subida un píxel, solo por el borde
  l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-in'; l.fillStyle = 'rgba(255,255,255,.45)'; l.fillRect(0, 0, W, H); l.globalCompositeOperation = 'destination-out'; T(); l.fillStyle = l.strokeStyle = '#000'; if (num.borde) { l.lineWidth = borde; all('stroke', 0, 1.3); } if (num.sombra) all('fill', o, o + 1.3); all('fill', 0, 1.3);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(layer, ...A, X, Y, W, H); g.restore(); l.globalCompositeOperation = 'source-over';
}
// Texto pequeño en la letra de la selección, encogido hasta caber
export function rotulo(g, c, text, x, y, capH, max, col) { const px = capH / altoMayus(c); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = letra(c, px); const w = g.measureText(text).width; if (w > max) { g.save(); g.translate(x, y - capH / 2); const q = Math.max(0.72, max / w), z = Math.min(1, max / (w * q)); g.scale(q * z, z); g.fillText(text, 0, capH / 2); g.restore(); } else g.fillText(text, x, y); }
export function arcText(g, text, cx, cy, r, f, { from = -Math.PI / 2, flip = false, track = 0 } = {}) {
  g.save(); g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle'; const cs = [...text], ws = cs.map((c) => g.measureText(c).width + track), T = ws.reduce((a, b) => a + b, 0); let a = from - ((flip ? -1 : 1) * T) / 2 / r;
  cs.forEach((c, i) => { const h = ((flip ? -1 : 1) * ws[i]) / 2 / r; a += h; g.save(); g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.rotate(a + (flip ? -Math.PI / 2 : Math.PI / 2)); g.fillText(c, 0, 0); g.restore(); a += h; }); g.restore();
}
export const tinta = (tela, a, b = '#14161f', c = '#ffffff') => { const d = (x) => Math.abs(luma(x) - luma(tela)); return d(a) > 0.3 ? a : d(b) > d(c) ? b : c; };

