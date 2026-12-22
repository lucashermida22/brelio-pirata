// Pintor de equipaciones: una camiseta entera en un lienzo (atlas del CONTRACT: delante, detrás, mangas, pantalón, medias, botas).
// La tela de cada país se pinta una vez y se guarda; por jugador solo se estampan nombre, dorsal y brazalete.
import { star, flagCanvas } from './countries.js';

const TAU = Math.PI * 2;
export const FONT = 'SairaSel';
let fontP = null;
// La fuente (Saira variable, OFL) la comparten camisetas y rótulos. Espera a esto antes de pintar texto en un lienzo
export function loadFont() {
  return (fontP ||= Promise.all([
    [new URL('../hud/fonts/saira.woff2', import.meta.url).href, 'U+0000-00FF,U+0131,U+2000-206F,U+20AC,U+2122,U+2212'],
    [new URL('../hud/fonts/saira-ext.woff2', import.meta.url).href, 'U+0100-0130,U+0132-017F'],
  ].map(([u, r]) => { const f = new FontFace(FONT, `url(${u}) format("woff2")`, { weight: '100 900', stretch: '50% 125%', unicodeRange: r }); document.fonts.add(f); return f.load(); })).catch(() => null));
}
export const font = (px, weight = 700, stretch = 'condensed') => `${stretch} ${weight} ${px}px ${FONT}, "Plus Jakarta Sans", system-ui, sans-serif`;

// Dónde cae el cuello en la proyección del cuerpo (unidades del atlas de 1024). Se puede ajustar a la malla: Object.assign(FIT, {...})
export const FIT = { cx: 256, neckW: 78, neckFront: 62, neckBack: 20, shoulderY: 64, shoulderX: 222, frontNumY: 292, nameY: 118, numTop: 168, numH: 246, crestX: 90, crestY: 176 };

const mk = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const alpha = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const luma = (hex) => { const [r, g, b] = rgb(hex); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };
const rnd = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- dibujos de la tela ------------------------------------------------
// (g, kit, ancho, alto, zona) con zona = 'front' | 'back' | 'sleeve' | 'short'
const PAT = {
  plain(g, k, W, H) {   // jacquard en espiga, casi invisible
    g.strokeStyle = alpha(k.ink, 0.5); g.lineWidth = 1.4;
    for (let y = -20; y < H + 20; y += 9) { g.beginPath(); for (let x = 0, i = 0; x <= W; x += 16, i++) g.lineTo(x, y + (i % 2 ? 8 : 0)); g.stroke(); }
  },
  pin(g, k, W, H) {   // España: raya diplomática amarilla, una continua y una de puntos
    const n = Math.round(W / 25.6), d = W / n;
    for (let i = 0; i <= n; i++) {
      const x = i * d; g.strokeStyle = alpha(k.ink, 0.92);
      if (i % 2) { g.lineWidth = 1.9; g.setLineDash([1.9, 5]); } else { g.lineWidth = 1.5; g.setLineDash([]); }
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
    }
    g.setLineDash([]); g.fillStyle = 'rgba(70,0,12,.16)'; for (let i = 0; i < n; i += 2) g.fillRect(i * d + d, 0, d, H);
  },
  albi(g, k, W, H, z) {   // Argentina: tres bastones celestes que se aclaran hacia el centro
    const w = z === 'sleeve' ? 82 : 78, xs = z === 'sleeve' ? [W / 2] : [W / 2 - 154, W / 2, W / 2 + 154];
    for (const x of xs) {
      const q = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      [[0, k.ink2], [0.16, k.ink], [0.5, '#b4def7'], [0.84, k.ink], [1, k.ink2]].forEach(([a, c]) => q.addColorStop(a, c)); g.fillStyle = q; g.fillRect(x - w / 2, 0, w, H);
      g.fillStyle = 'rgba(255,255,255,.2)'; for (let y = 0; y < H; y += 6) g.fillRect(x - w / 2, y, w, 1.6);
    }
  },
  canary(g, k, W, H, z) {   // Brasil: la bandera deformada, tono sobre tono
    const cx = W / 2, cy = H * 0.55, S = z === 'sleeve' ? 0.5 : 1;
    for (let r = 14; r > 0; r--) {
      const q = r * 34 * S; g.beginPath();
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * TAU, d = 1 / (Math.abs(Math.cos(a)) * 0.82 + Math.abs(Math.sin(a)) * 1.02), rr = r < 4 ? q * 0.92 : q * d;
        const wx = Math.sin(a * 3 + r * 0.45) * 7 * S, wy = Math.cos(a * 2 - r * 0.35) * 10 * S; g.lineTo(cx + Math.cos(a) * rr + wx, cy + Math.sin(a) * rr + wy);
      }
      g.closePath(); g.fillStyle = r % 2 ? alpha(k.ink, 0.55) : k.base; g.fill();
    }
    if (z !== 'sleeve') { g.strokeStyle = alpha(k.base, 0.9); g.lineWidth = 15; g.beginPath(); g.arc(cx - 40, cy + 210, 232, -2.3, -0.75); g.stroke(); }
  },
  gallic(g, k, W, H, z) {   // Francia: hexágonos que crecen de arriba abajo
    const s = 19; g.fillStyle = k.ink;
    for (let j = -1, y = 0; y < H + s; j++, y = j * s * 1.5) for (let i = -1; i * s * 1.732 < W + s; i++) {
      const x = (i + (j & 1 ? 0.5 : 0)) * s * 1.732, t = Math.min(1, Math.max(0.05, (z === 'sleeve' ? 0.55 : 0.12) + (y / H) * 0.86 + Math.sin(x * 0.02) * 0.05)), r = s * t * 0.98;
      g.beginPath(); for (let a = 0; a < 6; a++) g.lineTo(x + Math.sin((a * TAU) / 6) * r, y + Math.cos((a * TAU) / 6) * r); g.closePath(); g.fill();
      if (t < 0.8) { g.fillStyle = alpha('#5f7fe0', 0.28); g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.86, y - r / 2); g.lineTo(x, y); g.lineTo(x - r * 0.86, y - r / 2); g.fill(); g.fillStyle = k.ink; }
    }
  },
  waves(g, k, W, H) {   // Portugal: el mar en rojo sobre rojo
    for (let j = 0, y = -30; y < H + 40; j++, y += 21) {
      g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, y + Math.sin(x * 0.021 + j * 0.62) * 15 + Math.sin(x * 0.047 - j * 0.3) * 5);
      for (let x = W; x >= 0; x -= 8) g.lineTo(x, y + 4 + 7 * (0.5 + 0.5 * Math.sin(x * 0.013 + j * 0.8)) + Math.sin(x * 0.021 + j * 0.62) * 15 + Math.sin(x * 0.047 - j * 0.3) * 5);
      g.closePath(); g.fillStyle = j % 3 ? alpha(k.ink, 0.62) : alpha('#d8323f', 0.4); g.fill();
    }
  },
  roses(g, k, W, H) {   // Inglaterra: estrellas, cruces y tazas de té, blanco sobre blanco
    for (let j = 0, y = 12; y < H; j++, y += 30) for (let i = 0, x = j % 2 ? 26 : 8; x < W; i++, x += 36) {
      g.fillStyle = k.ink; const q = (i + j * 2) % 3;
      if (q === 0) { star(g, x, y, 9); g.fill(); } else if (q === 1) { g.fillRect(x - 2.4, y - 9, 4.8, 18); g.fillRect(x - 9, y - 2.4, 18, 4.8); } else { g.beginPath(); g.arc(x - 1, y - 4, 7.5, 0, Math.PI); g.fill(); g.strokeStyle = k.ink; g.lineWidth = 2; g.beginPath(); g.arc(x + 7, y - 1, 3, -1.4, 1.4); g.stroke(); g.fillRect(x - 9, y + 6, 16, 2); }
    }
  },
  chevron(g, k, W, H, z) {   // Alemania: rombos en V con la bandera, de los hombros al pecho
    g.strokeStyle = 'rgba(20,20,30,.075)'; g.lineWidth = 3; for (let i = -W; i < W * 2; i += 26) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + H, H); g.moveTo(i, 0); g.lineTo(i - H, H); g.stroke(); }
    if (z === 'back' || z === 'short') return;
    const cols = ['#15151a', '#d6091a', '#ffc814'], c = W / 2, tip = z === 'sleeve' ? 150 : 258, u = 14, m = z === 'sleeve' ? 0.72 : 0.6;
    cols.forEach((col, b) => {
      g.fillStyle = col;
      for (let s = -1; s <= 1; s += 2) for (let n = 0; n * u < c + u; n++) {
        const x = c + s * n * u, y = tip + b * u * 2 - n * u * m, r = u * (1.04 - n * 0.012);
        g.beginPath(); g.moveTo(x, y - r * 1.05); g.lineTo(x + r, y); g.lineTo(x, y + r * 1.05); g.lineTo(x - r, y); g.fill();
      }
    });
    g.fillStyle = 'rgba(255,255,255,.16)'; for (let b = 0; b < 3; b++) for (let s = -1; s <= 1; s += 2) for (let n = 0; n * u < c + u; n++) { const x = c + s * n * u, y = tip + b * u * 2 - n * u * m; g.beginPath(); g.moveTo(x, y - u); g.lineTo(x + u, y); g.lineTo(x, y); g.fill(); }
  },
  laurel(g, k, W, H) {   // Italia: columnas de laurel
    const d = 46; for (let i = 0, x = W / 2 - d * 6; x < W + d; i++, x += d) {
      g.strokeStyle = alpha(k.ink, 0.9); g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
      for (let y = i % 2 ? -8 : 4; y < H + 20; y += 21) for (const s of [-1, 1]) {
        g.fillStyle = s < 0 ? alpha(k.ink, 0.92) : alpha(k.ink, 0.66); g.beginPath(); g.moveTo(x, y + 14); g.quadraticCurveTo(x + s * 4, y - 6, x + s * 19, y - 9); g.quadraticCurveTo(x + s * 17, y + 9, x, y + 14); g.fill();
      }
    }
  },
  checks(g, k, W, H, z) {   // Croacia: damero que baja por el centro y se deshace hacia los lados
    const s = z === 'sleeve' ? 42 : 57, c = W / 2;
    for (let j = 0; j * s < H; j++) for (let i = -5; i < 5; i++) {
      if ((i + j) & 1) continue; const d = Math.abs(i + 0.5), a = z === 'back' ? (j * s > 430 || d > 3 ? 0.95 : 0.075) : d < 2 ? 1 : d < 3 ? 0.98 : 0.9, q = z === 'front' && d > 3 ? s * 0.5 : z === 'front' && d > 2 ? s * 0.8 : s;
      g.fillStyle = alpha(k.ink, a); g.fillRect(c + i * s + (s - q) / 2, j * s + (s - q) / 2, q, q);
    }
  },
  aztec(g, k, W, H, z) {   // México: piedra del sol
    const cx = W / 2, cy = z === 'sleeve' ? H * 0.42 : H * 0.53, S = z === 'sleeve' ? 0.46 : 1.02, a0 = z === 'back' ? 0.6 : 1;
    g.save(); g.globalAlpha = a0; g.fillStyle = k.ink; g.strokeStyle = k.ink;
    const ring = (r, w) => { g.lineWidth = w * S; g.beginPath(); g.arc(cx, cy, r * S, 0, TAU); g.stroke(); };
    const around = (n, r, f, off = 0) => { for (let i = 0; i < n; i++) { g.save(); g.translate(cx, cy); g.rotate(((i + off) / n) * TAU); g.translate(0, -r * S); g.scale(S, S); f(i); g.restore(); } };
    ring(32, 6); g.beginPath(); g.arc(cx, cy, 20 * S, 0, TAU); g.fill();
    around(4, 52, () => { g.fillRect(-15, -13, 30, 26); g.fillStyle = k.base; g.fillRect(-8, -7, 16, 14); g.fillStyle = k.ink; g.fillRect(-3, -3, 6, 6); }, 0.5);
    ring(74, 5); around(20, 90, (i) => { g.strokeRect(-9, -9, 18, 18); if (i % 2) g.fillRect(-5, -5, 10, 10); else { g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.fill(); } }); ring(107, 6);
    around(40, 119, () => { g.beginPath(); g.arc(0, 0, 4.4, 0, TAU); g.fill(); }); ring(131, 4);
    around(8, 150, () => { g.beginPath(); g.moveTo(0, -34); g.lineTo(17, 16); g.lineTo(0, 6); g.lineTo(-17, 16); g.fill(); }); around(8, 148, () => { g.beginPath(); g.moveTo(0, -17); g.lineTo(11, 14); g.lineTo(-11, 14); g.fill(); }, 0.5);
    ring(178, 8); around(36, 197, (i) => { g.fillRect(-13, -10, 26, 6); g.fillRect(-13, -10, 6, 20); g.fillRect(-2, 0, 15, 6); if (i % 3 === 0) g.fillRect(-3, -3, 6, 3); }); ring(214, 5);
    around(24, 236, () => { g.beginPath(); g.moveTo(-26, 14); g.lineTo(-26, 2); g.lineTo(-14, 2); g.lineTo(-14, -9); g.lineTo(14, -9); g.lineTo(14, 2); g.lineTo(26, 2); g.lineTo(26, 14); g.fill(); }); ring(262, 4);
    around(44, 284, () => { g.beginPath(); g.moveTo(-16, 10); g.lineTo(0, -14); g.lineTo(16, 10); g.fill(); }); g.restore();
  },
  haze(g, k, W, H, z) {   // Japón: la calima donde se juntan mar y cielo
    for (let y = 0; y < H; y += 7) {
      const e = z === 'sleeve' ? 0.35 : Math.exp(-(((y - 285) / 150) ** 2)); if (e < 0.03) continue;
      for (let x = 0; x < W; x += 6) { const n = 0.5 + 0.5 * Math.sin(x * 0.017 + y * 0.03 + Math.sin(y * 0.05 + x * 0.008) * 2.2); g.fillStyle = alpha(k.ink, e * (0.1 + 0.75 * n * n)); g.fillRect(x, y + Math.sin(x * 0.022 + y * 0.02) * 6, 6.4, 1 + 2.6 * n * e); }
    }
  },
  zellige(g, k, W, H, z) {   // Marruecos: estrellas de azulejo; en las mangas, a todo color
    const s = z === 'sleeve' ? 32 : 40;
    for (let j = 0; j * s < H + s; j++) for (let i = 0; i * s < W + s; i++) {
      const x = i * s, y = j * s, hot = z === 'sleeve' && y > H * 0.52;
      g.strokeStyle = hot ? '#efe6cf' : 'rgba(60,0,10,.34)'; g.lineWidth = hot ? 1.8 : 1.7; if (hot) { g.fillStyle = (i + j) % 2 ? k.ink : '#7d0a1c'; g.fillRect(x - s / 2, y - s / 2, s, s); }
      g.strokeRect(x - s * 0.27, y - s * 0.27, s * 0.54, s * 0.54); g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.strokeRect(-s * 0.27, -s * 0.27, s * 0.54, s * 0.54); g.restore();
      g.beginPath(); g.moveTo(x + s * 0.38, y); g.lineTo(x + s * 0.62, y); g.moveTo(x, y + s * 0.38); g.lineTo(x, y + s * 0.62); g.stroke();
    }
  },
  butterfly(g, k, W, H) {   // Colombia: mariposas amarillas
    const r = rnd(1967); for (let j = 0, y = 18; y < H + 30; j++, y += 52) for (let x = j % 2 ? 14 : 48; x < W + 30; x += 70) {
      const q = 0.8 + r() * 0.5; g.save(); g.translate(x + r() * 10, y + r() * 10); g.rotate((r() - 0.5) * 1.5); g.scale(q, q);
      g.fillStyle = alpha(k.ink, 0.95);
      for (const s of [-1, 1]) {
        g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(s * 6, -14, s * 20, -30, s * 33, -27); g.bezierCurveTo(s * 38, -20, s * 30, -2, s * 21, 3); g.quadraticCurveTo(s * 9, 5, 0, 2); g.fill();
        g.beginPath(); g.moveTo(0, 3); g.quadraticCurveTo(s * 12, 5, s * 22, 6); g.bezierCurveTo(s * 27, 15, s * 18, 26, s * 12, 25); g.bezierCurveTo(s * 5, 22, s * 2, 12, 0, 3); g.fill();
        g.strokeStyle = alpha('#ffe88a', 0.8); g.lineWidth = 1.2; for (const [x, y] of [[30, -22], [29, -12], [22, -3], [19, 12], [12, 20]]) { g.beginPath(); g.moveTo(s * 2, 1); g.lineTo(s * x, y); g.stroke(); }
        g.fillStyle = alpha('#ffe88a', 0.7); g.beginPath(); g.arc(s * 25, -17, 2.6, 0, TAU); g.arc(s * 14, 17, 2.2, 0, TAU); g.fill(); g.strokeStyle = alpha('#d99a00', 0.9); g.beginPath(); g.moveTo(0, -6); g.quadraticCurveTo(s * 3, -13, s * 8, -16); g.stroke(); g.fillStyle = alpha(k.ink, 0.95);
      }
      g.fillStyle = alpha('#d99a00', 0.9); g.beginPath(); g.ellipse(0, 2, 1.9, 10, 0, 0, TAU); g.fill();
      g.restore();
    }
  },
  saltire(g, k, W, H) {   // Escocia: aspas y un tartán que casi no se ve
    g.strokeStyle = alpha(k.ink, 0.72); g.lineWidth = 11; const s = 74;
    for (let y = -s / 2; y < H + s; y += s) for (let x = -s / 2; x < W + s; x += s) { g.beginPath(); g.moveTo(x + 9, y + 9); g.lineTo(x + s - 9, y + s - 9); g.moveTo(x + s - 9, y + 9); g.lineTo(x + 9, y + s - 9); g.stroke(); }
    g.lineWidth = 1.4; g.strokeStyle = 'rgba(180,195,240,.16)'; for (let x = -s / 2; x < W; x += s) g.strokeRect(x, -4, s / 2, H + 8); for (let y = -s / 2; y < H; y += s) g.strokeRect(-4, y, W + 8, s / 2);
  },
  nordic(g, k, W, H, z) {   // Noruega: la cruz con nudo vikingo por dentro
    if (z === 'sleeve') { g.strokeStyle = 'rgba(90,0,16,.3)'; g.lineWidth = 2; for (let y = 6; y < H; y += 18) { g.beginPath(); for (let x = 0; x <= W; x += 4) g.lineTo(x, y + Math.sin(x * 0.17) * 5); g.stroke(); } return; }
    if (z !== 'front') return PAT.plain(g, { ink: '#a80d25' }, W, H);
    PAT.plain(g, { ink: '#a80d25' }, W, H); const F = FIT, vx = F.cx - F.crestX, hy = 372, w = 62, n = 44;
    g.fillStyle = '#fff'; g.fillRect(vx - w / 2 - 8, 0, w + 16, H); g.fillRect(0, hy - w / 2 - 8, W, w + 16); g.fillStyle = k.ink; g.fillRect(vx - w / 2, 0, w, H); g.fillRect(0, hy - w / 2, W, w);
    const knot = (len, put) => { for (const p of [0, Math.PI]) { for (const [lw, c] of [[7, '#0b1840'], [4.4, '#5e78c8']]) { g.lineWidth = lw; g.strokeStyle = c; g.beginPath(); for (let t = 0; t <= len; t += 3) { const [x, y] = put(t, Math.sin((t / n) * Math.PI + p) * w * 0.3); g.lineTo(x, y); } g.stroke(); } } };
    knot(H, (t, o) => [vx + o, t]); knot(W, (t, o) => [t, hy + o]);
  },
  ref(g, k, W, H) { g.fillStyle = 'rgba(255,255,255,.05)'; for (let y = 0; y < H; y += 12) g.fillRect(0, y, W, 5); },
};

// ---------- costuras, punto y acabados -----------------------------------------
const tiles = new Map();
function tile(kind, px) {
  const key = kind + px; if (tiles.has(key)) return tiles.get(key);
  let c;
  if (kind === 'knit') {   // punto de poliéster: bucles en V de 4×4 píxeles
    const n = Math.max(4, Math.round(px * 4)); c = mk(n * 2); const g = c.getContext('2d');
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const x = i * n, y = j * n + (i ? n / 2 : 0); for (const yy of [y, y - n * 2]) { g.fillStyle = 'rgba(0,0,0,.115)'; g.fillRect(x, yy + n * 0.62, n, n * 0.38); g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(x + n * 0.2, yy, n * 0.6, n * 0.42); g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(x, yy, Math.max(1, n * 0.18), n); } }
  } else if (kind === 'mesh') {   // malla de ventilación
    const n = Math.round(9 * px); c = mk(n); const g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.34)'; for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) { g.beginPath(); g.ellipse(n * x, n * y, n * 0.15, n * 0.2, 0, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.12)'; for (const [x, y] of [[0.25, 0.44], [0.75, 0.94]]) g.fillRect(n * (x - 0.12), n * y, n * 0.24, Math.max(1, n * 0.07));
  } else {   // manchas suaves: ninguna tela es de color plano
    c = mk(128); const g = c.getContext('2d'), r = rnd(7); for (let i = 0; i < 70; i++) { const x = r() * 128, y = r() * 128, q = 12 + r() * 30, k = r() < 0.5 ? '0,0,0' : '255,255,255'; for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) { const f = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); f.addColorStop(0, `rgba(${k},.022)`); f.addColorStop(1, `rgba(${k},0)`); g.fillStyle = f; g.fillRect(x + ox - q, y + oy - q, q * 2, q * 2); } }
  }
  tiles.set(key, c); return c;
}
function lay(g, kind, x, y, w, h, s, path) {   // extiende una trama en píxeles reales sobre una zona del atlas
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); if (path) { path(); g.clip(); }
  g.setTransform(kind === 'mottle' ? 3 * s : 1, 0, 0, kind === 'mottle' ? 3 * s : 1, 0, 0); g.fillStyle = g.createPattern(tile(kind, s), 'repeat'); g.fillRect(0, 0, 1024 * s, 1024 * s); g.restore();
}
function seam(g, path, col = '#fff', stitch = true) {
  g.save(); g.lineJoin = 'round'; g.setLineDash([]); g.strokeStyle = 'rgba(0,0,0,.34)'; g.lineWidth = 2.6; g.beginPath(); path(); g.stroke();
  g.translate(1.3, 1.6); g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 1.1; g.beginPath(); path(); g.stroke();
  if (stitch) for (const o of [-5, 3]) { g.save(); g.translate(o, o * 0.6); g.setLineDash([3.4, 2.4]); g.strokeStyle = alpha(col, 0.38); g.lineWidth = 0.9; g.beginPath(); path(); g.stroke(); g.restore(); }
  g.restore();
}
function rib(g, x, y, w, h, vertical = true, a = 0.13) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); for (let i = 0; i < (vertical ? w : h); i += 3.2) { g.fillStyle = `rgba(0,0,0,${a})`; vertical ? g.fillRect(x + i, y, 1.2, h) : g.fillRect(x, y + i, w, 1.2); g.fillStyle = `rgba(255,255,255,${a * 0.8})`; vertical ? g.fillRect(x + i + 1.6, y, 0.9, h) : g.fillRect(x, y + i + 1.6, w, 0.9); } g.restore(); }

// ---------- letras ---------------------------------------------------------------
function piPath() { const p = new Path2D(); p.moveTo(0.02, -0.52); p.lineTo(0.02, -0.7); p.lineTo(0.66, -0.7); p.lineTo(0.66, -0.52); p.lineTo(0.57, -0.52); p.lineTo(0.57, -0.17); p.lineTo(0.66, -0.17); p.lineTo(0.66, 0); p.lineTo(0.38, 0); p.lineTo(0.38, -0.52); p.lineTo(0.29, -0.52); p.lineTo(0.29, 0); p.lineTo(0.1, 0); p.lineTo(0.1, -0.52); p.closePath(); return p; }
let PI_P = null;
// Compone un texto letra a letra (con arco opcional) y llama a draw(tipo) para cada una con el lienzo ya colocado
function run(g, text, x, y, px, f, { arc = 0, track = 0, sx = 1 } = {}, draw) {
  g.font = f; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const adv = [...text].map((c, i, a) => (c === 'π' ? px * 0.7 : g.measureText(c + (a[i + 1] && a[i + 1] !== 'π' ? a[i + 1] : '')).width - (a[i + 1] && a[i + 1] !== 'π' ? g.measureText(a[i + 1]).width : 0)) + track);
  const W = (adv.reduce((a, b) => a + b, 0) - track) * sx; let cx = -W / 2;
  [...text].forEach((c, i) => {
    const w = adv[i] * sx, m = cx + w / 2; g.save();
    if (arc) { const R = arc, a = m / R; g.translate(x + Math.sin(a) * R, y + R - Math.cos(a) * R); g.rotate(a); } else g.translate(x + m, y);
    g.scale(sx, 1); g.translate(-adv[i] / 2, 0); draw(c); g.restore(); cx += w;
  });
  return W;
}
const glyph = (g, px, mode) => (c) => { if (c === 'π') { PI_P ||= piPath(); const lw = g.lineWidth; g.save(); g.scale(px, px); g.lineWidth = lw / px; g[mode](PI_P); g.restore(); } else g[mode + 'Text'](c, 0, 0); };
const widthOf = (g, text, px, f) => { g.font = f; return [...text].reduce((a, c) => a + (c === 'π' ? px * 0.7 : 0), 0) + g.measureText(text.replace(/π/g, '')).width; };
const WIDTHS = ['ultra-condensed', 'extra-condensed', 'condensed', 'semi-condensed', 'normal'];
const CAP = 0.716;   // altura de mayúscula de Saira

let layer = null;
// Vinilo termosellado: contorno, relleno con microperforado, línea interior, canto con relieve
function print(g, s, text, cx, base, capH, num, { maxW = 300, arc = 0, track = 0, box = [512, 0, 512, 576], perf = false } = {}) {
  const [fill, outline, stretch, weight, inner] = num; let px = capH / CAP, k = WIDTHS.indexOf(stretch), f, w, sx = 1;
  const fit = () => { f = font(px, weight, WIDTHS[k]); w = widthOf(g, text, px, f) + track * (text.length - 1); }; fit();
  while (w > maxW && k > 0) { k--; fit(); }   // primero letra más estrecha, luego apretar y, si no hay más remedio, más pequeña
  if (w > maxW) { sx = Math.max(0.84, maxW / w); if (w * sx > maxW) { const q = maxW / (w * sx); px *= q; base -= capH * (1 - q) * 0.62; capH *= q; fit(); } }
  const [bx, by, bw, bh] = box, W = Math.ceil(bw * s), H = Math.ceil(bh * s);
  layer ||= mk(W, H); if (layer.width < W || layer.height < H) { layer.width = Math.max(layer.width, W); layer.height = Math.max(layer.height, H); }
  const l = layer.getContext('2d'); l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.clearRect(0, 0, layer.width, layer.height); l.setTransform(s, 0, 0, s, -bx * s, -by * s); l.lineJoin = 'round';
  const opt = { arc, track, sx }, all = (mode) => run(l, text, cx, base, px, f, opt, glyph(l, px, mode));
  if (outline) { l.strokeStyle = outline; l.lineWidth = Math.max(4.5, capH * 0.085); all('stroke'); }
  l.fillStyle = fill; all('fill');
  l.globalCompositeOperation = 'source-atop';
  if (inner) { l.strokeStyle = inner; l.lineWidth = capH * 0.022; l.save(); l.globalAlpha = 0.9; run(l, text, cx, base, px, f, opt, (c) => { l.save(); const m = c === 'π' ? px * 0.7 : l.measureText(c).width; l.translate(m / 2, (-px * CAP) / 2); l.scale(0.86, 0.93); l.translate(-m / 2, (px * CAP) / 2); glyph(l, px, 'stroke')(c); l.restore(); }); l.restore(); }
  if (perf) {   // degradado de agujeritos en la mitad baja del número
    l.fillStyle = luma(fill) > 0.5 ? 'rgba(0,0,0,.2)' : 'rgba(255,255,255,.2)'; const y0 = base - capH * 0.45;
    for (let y = y0, j = 0; y < base; y += 5.2, j++) for (let x = cx - maxW / 2 + (j % 2 ? 3 : 0); x < cx + maxW / 2; x += 6) { l.beginPath(); l.arc(x, y, 0.5 + 1.35 * ((y - y0) / (capH * 0.45)), 0, TAU); l.fill(); }
  }
  l.globalCompositeOperation = 'source-over';
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const X = bx * s, Y = by * s, A = [0, 0, W, H];
  g.shadowColor = 'rgba(0,0,0,.42)'; g.shadowBlur = 2.6 * s; g.shadowOffsetY = 1.5 * s; g.drawImage(layer, ...A, X, Y, W, H); g.shadowColor = 'transparent';
  g.restore();
  // canto iluminado: la misma letra, subida un píxel, solo por el borde
  l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-in'; l.fillStyle = 'rgba(255,255,255,.5)'; l.fillRect(0, 0, W, H); l.globalCompositeOperation = 'destination-out'; l.setTransform(s, 0, 0, s, -bx * s, (-by + 1.3) * s); l.fillStyle = l.strokeStyle = '#000'; if (outline) { l.lineWidth = Math.max(4.5, capH * 0.085); all('stroke'); } all('fill');
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(layer, ...A, X, Y, W, H); g.restore(); l.globalCompositeOperation = 'source-over';
}
function arcText(g, text, cx, cy, r, px, { from = -Math.PI / 2, weight = 700, stretch = 'condensed', flip = false, track = 0 } = {}) {
  g.save(); g.font = font(px, weight, stretch); g.textAlign = 'center'; g.textBaseline = 'middle'; const cs = [...text], ws = cs.map((c) => g.measureText(c).width + track), T = ws.reduce((a, b) => a + b, 0); let a = from - ((flip ? -1 : 1) * T) / 2 / r;
  cs.forEach((c, i) => { const h = ((flip ? -1 : 1) * ws[i]) / 2 / r; a += h; g.save(); g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.rotate(a + (flip ? -Math.PI / 2 : Math.PI / 2)); g.fillText(c, 0, 0); g.restore(); a += h; }); g.restore();
}

// ---------- escudos de clínica ------------------------------------------------------
// Cada icono se dibuja en una caja de -1 a 1; a = color claro, b = color de acento, o = contorno oscuro
const I = {
  syringe(g, a, b, o) { g.rotate(Math.PI / 4); g.fillStyle = o; g.fillRect(-0.04, 0.62, 0.08, 0.5); box(g, a, o, -0.2, -0.45, 0.4, 1); g.fillStyle = b; g.fillRect(-0.15, 0, 0.3, 0.5); box(g, a, o, -0.32, -0.55, 0.64, 0.13); box(g, a, o, -0.06, -0.95, 0.12, 0.4); box(g, a, o, -0.24, -1.05, 0.48, 0.13); g.fillStyle = o; for (let i = 0; i < 4; i++) g.fillRect(0.02, -0.3 + i * 0.19, 0.16, 0.05); },
  bone(g, a, b, o) { for (const r of [0.78, -0.78]) { g.save(); g.rotate(r); g.beginPath(); g.arc(-0.13, -0.78, 0.2, 0.6, 4.9); g.arc(0.13, -0.78, 0.2, 4.4, 2.6); g.lineTo(0.12, 0.62); g.arc(0.13, 0.78, 0.2, 3.7, 1.75); g.arc(-0.13, 0.78, 0.2, 1.4, 5.8); g.closePath(); ink(g, r > 0 ? a : b, o); g.restore(); } },
  crutch(g, a, b, o) { for (const r of [0.55, -0.55]) { g.save(); g.rotate(r); box(g, r > 0 ? a : b, o, -0.08, -0.6, 0.16, 1.55); box(g, r > 0 ? b : a, o, -0.36, -0.98, 0.72, 0.24); box(g, r > 0 ? a : b, o, -0.08, -0.25, 0.42, 0.14); box(g, o, o, -0.11, 0.9, 0.22, 0.14); g.restore(); } },
  thermo(g, a, b, o) { g.rotate(0.5); g.beginPath(); g.arc(0, -0.8, 0.2, Math.PI, 0); g.lineTo(0.2, 0.45); g.arc(0, 0.7, 0.33, -0.9, Math.PI + 0.9); g.closePath(); ink(g, a, o); g.fillStyle = b; g.fillRect(-0.09, -0.35, 0.18, 1); g.beginPath(); g.arc(0, 0.7, 0.22, 0, TAU); g.fill(); g.fillStyle = o; for (let i = 0; i < 4; i++) g.fillRect(0.02, -0.65 + i * 0.22, 0.18, 0.06); },
  icebag(g, a, b, o) { g.beginPath(); g.moveTo(-0.28, -0.45); g.bezierCurveTo(-1.1, -0.1, -1, 0.95, 0, 0.95); g.bezierCurveTo(1, 0.95, 1.1, -0.1, 0.28, -0.45); g.closePath(); ink(g, a, o); box(g, b, o, -0.36, -0.85, 0.72, 0.42); g.strokeStyle = b; g.lineWidth = 0.11; for (let i = 0; i < 3; i++) { g.save(); g.translate(0, 0.28); g.rotate((i * Math.PI) / 3); g.beginPath(); g.moveTo(0, -0.42); g.lineTo(0, 0.42); g.stroke(); g.restore(); } },
  tea(g, a, b, o) { g.beginPath(); g.arc(0.5, 0.05, 0.3, -1.4, 1.5); g.lineWidth = 0.24; g.strokeStyle = o; g.stroke(); g.lineWidth = 0.12; g.strokeStyle = a; g.stroke(); g.beginPath(); g.moveTo(-0.72, -0.3); g.lineTo(0.62, -0.3); g.bezierCurveTo(0.6, 0.55, 0.3, 0.68, -0.05, 0.68); g.bezierCurveTo(-0.4, 0.68, -0.7, 0.55, -0.72, -0.3); ink(g, b, o); box(g, a, o, -0.9, 0.74, 1.7, 0.15); g.strokeStyle = b; g.lineWidth = 0.1; for (const x of [-0.35, 0, 0.35]) { g.beginPath(); g.moveTo(x, -0.45); g.quadraticCurveTo(x + 0.16, -0.62, x, -0.78); g.quadraticCurveTo(x - 0.14, -0.9, x, -1.04); g.stroke(); } },
  wrench(g, a, b, o) { g.rotate(0.7); box(g, a, o, -0.16, -0.5, 0.32, 1.2); g.beginPath(); g.arc(0, -0.72, 0.42, -1.1, Math.PI + 1.1); g.lineTo(-0.14, -0.72); g.lineTo(0.14, -0.72); g.closePath(); ink(g, a, o); g.beginPath(); g.arc(0, 0.78, 0.3, 0, TAU); ink(g, a, o); g.beginPath(); g.arc(0, 0.78, 0.12, 0, TAU); ink(g, b, o); },
  pizza(g, a, b, o) { g.beginPath(); g.moveTo(0, 1); g.lineTo(-0.78, -0.55); g.quadraticCurveTo(0, -0.98, 0.78, -0.55); g.closePath(); ink(g, '#ffd36b', o); g.beginPath(); g.moveTo(-0.84, -0.48); g.quadraticCurveTo(0, -0.95, 0.84, -0.48); g.lineWidth = 0.26; g.strokeStyle = '#c98842'; g.stroke(); for (const [x, y] of [[-0.24, -0.2], [0.28, -0.16], [0.02, 0.32]]) { g.beginPath(); g.arc(x, y, 0.16, 0, TAU); g.fillStyle = '#c4271e'; g.fill(); } },
  tulip(g, a, b, o) { g.fillStyle = '#2e8b57'; g.fillRect(-0.06, 0, 0.12, 0.95); g.beginPath(); g.moveTo(0, 0.9); g.quadraticCurveTo(-0.7, 0.6, -0.62, 0.05); g.quadraticCurveTo(-0.1, 0.35, 0, 0.9); g.moveTo(0, 0.9); g.quadraticCurveTo(0.7, 0.6, 0.62, 0.05); g.quadraticCurveTo(0.1, 0.35, 0, 0.9); ink(g, '#2e8b57', o); g.beginPath(); g.moveTo(-0.48, -0.95); g.lineTo(-0.2, -0.55); g.lineTo(0, -1); g.lineTo(0.2, -0.55); g.lineTo(0.48, -0.95); g.bezierCurveTo(0.66, -0.2, 0.36, 0.12, 0, 0.12); g.bezierCurveTo(-0.36, 0.12, -0.66, -0.2, -0.48, -0.95); ink(g, a, o); },
  chess(g, a, b, o) { g.beginPath(); g.moveTo(-0.5, 0.6); g.bezierCurveTo(-0.5, 0.1, -0.1, 0, -0.1, -0.25); g.lineTo(-0.55, -0.05); g.lineTo(-0.72, -0.3); g.lineTo(-0.2, -0.82); g.lineTo(-0.05, -1.02); g.lineTo(0.08, -0.82); g.bezierCurveTo(0.75, -0.6, 0.6, 0.1, 0.5, 0.6); g.closePath(); ink(g, a, o); box(g, a, o, -0.66, 0.62, 1.32, 0.3); g.beginPath(); g.arc(-0.12, -0.55, 0.07, 0, TAU); g.fillStyle = o; g.fill(); },
  mate(g, a, b, o) { g.save(); g.translate(0.25, -0.5); g.rotate(0.4); box(g, '#d9dce4', o, -0.06, -0.6, 0.12, 1); g.restore(); g.beginPath(); g.moveTo(-0.45, -0.42); g.bezierCurveTo(-0.95, 0.2, -0.65, 0.92, 0, 0.92); g.bezierCurveTo(0.65, 0.92, 0.95, 0.2, 0.45, -0.42); g.closePath(); ink(g, '#7a4524', o); box(g, '#d9dce4', o, -0.52, -0.56, 1.04, 0.2); g.fillStyle = '#5b8f34'; g.beginPath(); g.ellipse(0, -0.58, 0.42, 0.1, 0, 0, TAU); g.fill(); },
  cactus(g, a, b, o) { const c = '#58b368'; for (const [w, k] of [[0.52, o], [0.36, c]]) { g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = k; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0.7); g.lineTo(0, -0.7); g.moveTo(-0.6, -0.35); g.lineTo(-0.6, 0.1); g.lineTo(0, 0.1); g.moveTo(0.6, -0.55); g.lineTo(0.6, -0.12); g.lineTo(0, -0.12); g.stroke(); } g.lineCap = 'butt'; box(g, b, o, -0.55, 0.62, 1.1, 0.34); },
  sushi(g, a, b, o) { g.beginPath(); g.ellipse(0, 0.32, 0.85, 0.42, 0, 0, TAU); ink(g, '#fdfdfd', o); g.beginPath(); g.moveTo(-0.95, 0.12); g.bezierCurveTo(-0.7, -0.6, 0.7, -0.6, 0.95, 0.12); g.bezierCurveTo(0.6, 0.38, -0.6, 0.38, -0.95, 0.12); ink(g, '#ff7a4d', o); g.strokeStyle = '#ffd6c2'; g.lineWidth = 0.08; for (const x of [-0.5, -0.15, 0.2, 0.55]) { g.beginPath(); g.moveTo(x, -0.3); g.lineTo(x - 0.16, 0.2); g.stroke(); } box(g, '#173a2a', o, -0.18, -0.42, 0.36, 1.12); },
  tagine(g, a, b, o) { g.beginPath(); g.moveTo(-0.72, 0.4); g.quadraticCurveTo(-0.24, 0.1, -0.13, -0.62); g.lineTo(0.13, -0.62); g.quadraticCurveTo(0.24, 0.1, 0.72, 0.4); g.closePath(); ink(g, a, o); g.beginPath(); g.arc(0, -0.76, 0.18, 0, TAU); ink(g, b, o); g.beginPath(); g.moveTo(-0.95, 0.44); g.lineTo(0.95, 0.44); g.quadraticCurveTo(0.8, 0.9, 0.4, 0.9); g.lineTo(-0.4, 0.9); g.quadraticCurveTo(-0.8, 0.9, -0.95, 0.44); ink(g, b, o); },
  coffee(g, a, b, o) { for (const [x, r] of [[-0.38, 0.5], [0.38, -0.35]]) { g.save(); g.translate(x, x > 0 ? 0.2 : -0.15); g.rotate(r); g.beginPath(); g.ellipse(0, 0, 0.46, 0.72, 0, 0, TAU); ink(g, '#7b4322', o); g.strokeStyle = '#e8c39a'; g.lineWidth = 0.1; g.beginPath(); g.moveTo(0, -0.6); g.bezierCurveTo(0.26, -0.2, -0.26, 0.2, 0, 0.6); g.stroke(); g.restore(); } },
  bagpipe(g, a, b, o) { for (const [x, r] of [[-0.32, -0.3], [0, 0], [0.32, 0.3]]) { g.save(); g.translate(x, -0.15); g.rotate(r); box(g, a, o, -0.08, -0.85, 0.16, 0.9); box(g, b, o, -0.12, -0.95, 0.24, 0.16); g.restore(); } g.beginPath(); g.ellipse(-0.05, 0.3, 0.78, 0.5, -0.2, 0, TAU); ink(g, '#2f7a4c', o); g.save(); g.beginPath(); g.ellipse(-0.05, 0.3, 0.74, 0.46, -0.2, 0, TAU); g.clip(); g.strokeStyle = '#e2c14a'; g.lineWidth = 0.07; for (let i = -4; i < 5; i++) { g.beginPath(); g.moveTo(i * 0.26 - 0.5, -0.4); g.lineTo(i * 0.26 + 0.4, 1); g.moveTo(i * 0.26 + 0.5, -0.4); g.lineTo(i * 0.26 - 0.4, 1); g.stroke(); } g.restore(); },
  axe(g, a, b, o) { g.rotate(0.6); box(g, '#8a5a30', o, -0.08, -0.85, 0.16, 1.85); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.08, -0.72); g.quadraticCurveTo(s * 0.4, -0.72, s * 0.72, -1); g.quadraticCurveTo(s * 0.98, -0.5, s * 0.72, 0); g.quadraticCurveTo(s * 0.4, -0.28, s * 0.08, -0.28); g.closePath(); ink(g, a, o); } },
  pierogi(g, a, b, o) { for (const [x, y, r] of [[-0.18, -0.36, 0.2], [0.14, 0.3, -0.12]]) { g.save(); g.translate(x, y); g.rotate(r); g.beginPath(); g.arc(0, 0.2, 0.7, Math.PI, 0); g.closePath(); ink(g, '#f3dca6', o); g.fillStyle = '#c99a55'; for (let i = 0; i < 7; i++) { const t = Math.PI + ((i + 0.5) * Math.PI) / 7; g.beginPath(); g.arc(Math.cos(t) * 0.58, 0.2 + Math.sin(t) * 0.58, 0.06, 0, TAU); g.fill(); } g.restore(); } },
  whistle(g, a, b, o) { box(g, a, o, -0.3, -0.42, 1.15, 0.36); g.beginPath(); g.arc(-0.28, 0.12, 0.54, 0, TAU); ink(g, a, o); g.beginPath(); g.arc(-0.28, 0.12, 0.22, 0, TAU); ink(g, b, o); },
};
function ink(g, c, o) { g.fillStyle = c; g.lineJoin = 'round'; g.lineWidth = 0.1; g.strokeStyle = o; g.stroke(); g.fill(); }
function box(g, c, o, x, y, w, h) { g.beginPath(); g.rect(x, y, w, h); ink(g, c, o); }
function tirita(g, x, y, r, s) {   // la tirita: la llevan todos los escudos
  g.save(); g.translate(x, y); g.rotate(r); g.beginPath(); const w = s, h = s * 0.34; g.moveTo(-w / 2 + h / 2, -h / 2); g.arcTo(w / 2, -h / 2, w / 2, h / 2, h / 2); g.arcTo(w / 2, h / 2, -w / 2, h / 2, h / 2); g.arcTo(-w / 2, h / 2, -w / 2, -h / 2, h / 2); g.arcTo(-w / 2, -h / 2, w / 2, -h / 2, h / 2); g.closePath();
  g.fillStyle = '#e7b48a'; g.strokeStyle = 'rgba(60,30,10,.65)'; g.lineWidth = s * 0.045; g.stroke(); g.fill(); g.fillStyle = '#f7dcc0'; g.fillRect(-s * 0.15, -h * 0.4, s * 0.3, h * 0.8); g.fillStyle = '#b9835a'; for (const k of [-0.36, -0.26, 0.26, 0.36]) for (const q of [-0.09, 0.09]) { g.beginPath(); g.arc(k * s, q * s * 0.8, s * 0.018, 0, TAU); g.fill(); } g.restore();
}
function shield(g, s, k = 1) { const w = 0.8 * s * k, h = s * k; g.beginPath(); g.moveTo(-w / 2, -h * 0.4); g.quadraticCurveTo(-w * 0.25, -h * 0.42, 0, -h * 0.5); g.quadraticCurveTo(w * 0.25, -h * 0.42, w / 2, -h * 0.4); g.bezierCurveTo(w * 0.54, h * 0.1, w * 0.38, h * 0.34, 0, h * 0.5); g.bezierCurveTo(-w * 0.38, h * 0.34, -w * 0.54, h * 0.1, -w / 2, -h * 0.4); g.closePath(); }
// Escudo centrado en (x, y); s = alto del escudo sin contar las estrellas
export function paintCrest(g, country, x, y, s) {
  const [icon, main, accent, dark, text] = country.crest, lit = luma(main) > 0.62 ? dark : '#ffffff';
  g.save(); g.translate(x, y); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = s * 0.04; g.shadowOffsetY = s * 0.015;
  shield(g, s); g.fillStyle = dark; g.fill(); g.shadowColor = 'transparent';
  const m = g.createLinearGradient(-s * 0.4, -s * 0.5, s * 0.4, s * 0.5); [[0, '#fff3c4'], [0.3, '#d2a13a'], [0.5, '#fff0b8'], [0.72, '#a87721'], [1, '#f0cf77']].forEach(([a, c]) => m.addColorStop(a, c)); shield(g, s, 0.965); g.fillStyle = m; g.fill();
  shield(g, s, 0.9); g.fillStyle = main; g.fill(); g.save(); shield(g, s, 0.9); g.clip();
  g.fillStyle = accent; g.globalAlpha = 0.92; for (const q of [-0.33, 0.21]) g.fillRect(q * s, -s, s * 0.115, s * 2); g.globalAlpha = 1; g.fillStyle = dark; g.fillRect(-s, -s * 0.6, s * 2, s * 0.33);
  const gl = g.createLinearGradient(0, -s * 0.5, 0, s * 0.5); gl.addColorStop(0, 'rgba(255,255,255,.22)'); gl.addColorStop(0.45, 'rgba(255,255,255,.02)'); gl.addColorStop(1, 'rgba(0,0,0,.26)'); g.fillStyle = gl; g.fillRect(-s, -s, s * 2, s * 2); g.restore();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font(s * 0.13, 800, 'condensed'); g.fillText(text, 0, -s * 0.33, s * 0.6);
  g.save(); g.translate(0, s * 0.05); g.scale(s * 0.215, s * 0.215); I[icon](g, lit === '#ffffff' ? '#ffffff' : main === '#ffffff' ? accent : '#ffffff', accent, dark); g.restore();
  tirita(g, s * 0.13, s * 0.27, -0.6, s * 0.3);
  const n = country.stars || 0; for (let i = 0; i < n; i++) { const r = s * (n > 4 ? 0.072 : 0.082), d = r * 2.25, k = i - (n - 1) / 2; star(g, k * d, -s * 0.61 + Math.abs(k) * r * 0.42, r); g.fillStyle = '#e9bf4e'; g.strokeStyle = 'rgba(70,40,0,.55)'; g.lineWidth = r * 0.22; g.stroke(); g.fill(); }
  g.restore();
}
const crests = new Map();
export function crestCanvas(country, px = 256) { const k = country.id + px; if (crests.has(k)) return crests.get(k); const c = mk(px); paintCrest(c.getContext('2d'), country, px / 2, px * 0.575, px * 0.8); crests.set(k, c); return c; }

// Balón con cruz: nuestra marca. Sale en el pecho, en los rótulos y donde haga falta
export function paintMark(g, x, y, r, c = '#fff', bg = null) {
  g.save(); g.translate(x, y); if (bg) { g.fillStyle = bg; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); } g.strokeStyle = g.fillStyle = c; g.lineWidth = r * 0.13; g.beginPath(); g.arc(0, 0, r * 0.92, 0, TAU); g.stroke();
  g.fillRect(-r * 0.15, -r * 0.44, r * 0.3, r * 0.88); g.fillRect(-r * 0.44, -r * 0.15, r * 0.88, r * 0.3); g.lineWidth = r * 0.11; for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44); g.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9); g.stroke(); } g.restore();
}
export function paintBadge(g, x, y, r) {   // parche de la manga: MUNDIAL DE PACHANGAS 2026
  g.save(); g.translate(x, y); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = r * 0.08; g.shadowOffsetY = r * 0.03; g.fillStyle = '#e8c566'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.shadowColor = 'transparent';
  const q = g.createRadialGradient(-r * 0.3, -r * 0.4, 0, 0, 0, r); q.addColorStop(0, '#2a3f9e'); q.addColorStop(1, '#0a1136'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r * 0.95, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(232,197,102,.9)'; g.lineWidth = r * 0.025; g.beginPath(); g.arc(0, 0, r * 0.67, 0, TAU); g.stroke(); g.fillStyle = '#fff'; arcText(g, 'MUNDIAL DE PACHANGAS', 0, 0, r * 0.81, r * 0.205, { weight: 800, track: r * 0.012 }); g.fillStyle = '#e8c566'; arcText(g, '★ JUEGA LIMPIO, O LO INTENTA ★', 0, 0, r * 0.81, r * 0.115, { from: Math.PI / 2, flip: true, weight: 600 });
  paintMark(g, 0, -r * 0.17, r * 0.34, '#e8c566'); g.fillStyle = '#fff'; g.font = font(r * 0.34, 900, 'condensed'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('2026', 0, r * 0.39); g.restore();
}

// ---------- prendas ---------------------------------------------------------------
function neck(g, k, back) {   // cuello: todo lo que queda por encima de la curva es cuello
  const [shape, col, trim, inside] = k.collar, { cx, neckW: w, neckFront, neckBack } = FIT, d = back ? neckBack : shape === 'vee' ? neckFront * 1.2 : neckFront;
  const curve = (o) => () => { const a = w + o, b = d + o; g.moveTo(cx - a, -30); if (!back && shape === 'vee') { g.quadraticCurveTo(cx - a, b * 0.12, cx, b); g.quadraticCurveTo(cx + a, b * 0.12, cx + a, -30); } else g.bezierCurveTo(cx - a, b * 0.72, cx - a * 0.62, b, cx, b), g.bezierCurveTo(cx + a * 0.62, b, cx + a, b * 0.72, cx + a, -30); };
  const area = (o, c) => { g.beginPath(); curve(o)(); g.closePath(); g.fillStyle = c; g.fill(); }, bw = shape === 'polo' ? 22 : 17;
  g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 5; g.shadowOffsetY = 2; area(bw, trim); g.restore(); area(bw - 3.4, col); g.save(); g.beginPath(); curve(bw - 3.4)(); g.closePath(); g.clip(); for (let i = 0; i < 6; i++) { g.strokeStyle = i % 2 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.16)'; g.lineWidth = 1.2; g.beginPath(); curve(1.5 + i * 2.6)(); g.stroke(); } g.restore();
  area(0, inside); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(cx - w, 0, w * 2, Math.max(4, d * 0.22));
  if (!back && shape === 'polo') {   // solapas y tapeta
    const p = back ? 0 : 1; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * (w + bw), -6); g.quadraticCurveTo(cx + s * (w + 10), d * 0.75, cx + s * 58, d + 30); g.lineTo(cx + s * 5, d * 0.82); g.quadraticCurveTo(cx + s * w * 0.72, d * 0.5, cx + s * (w - 6), -6); g.closePath(); g.save(); g.shadowColor = 'rgba(0,0,0,.42)'; g.shadowBlur = 7; g.shadowOffsetY = 3; g.fillStyle = col; g.fill(); g.restore(); g.strokeStyle = trim; g.lineWidth = 2.6; g.stroke(); }
    g.fillStyle = mix(col, '#000000', 0.12); g.fillRect(cx - 9, d * 0.8, 18, 52 * p); seam(g, () => { g.moveTo(cx - 9, d * 0.8); g.lineTo(cx - 9, d * 0.8 + 52); g.lineTo(cx + 9, d * 0.8 + 52); g.lineTo(cx + 9, d * 0.8); }, trim, false); for (const y of [16, 38]) { g.fillStyle = trim; g.beginPath(); g.arc(cx, d * 0.8 + y, 3.1, 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(cx - 0.8, d * 0.8 + y - 1, 1.6, 2); }
  }
  if (!back && shape === 'notch') { g.fillStyle = trim; g.beginPath(); g.moveTo(cx - 16, d + bw - 3); g.lineTo(cx, d + bw + 17); g.lineTo(cx + 16, d + bw - 3); g.fill(); g.fillStyle = col; g.beginPath(); g.moveTo(cx - 12, d + bw - 5); g.lineTo(cx, d + bw + 11); g.lineTo(cx + 12, d + bw - 5); g.fill(); }
}
function torso(g, c, back, s) {
  const k = c.kit, W = 512, H = 576, X = back ? 512 : 0, F = FIT; g.save(); g.translate(X, 0); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.fillStyle = k.base; g.fillRect(0, 0, W, H); g.save(); PAT[k.pat](g, k, W, H, back ? 'back' : 'front'); g.restore();
  // costadillos de malla
  for (const m of [0, 1]) { g.save(); if (m) { g.translate(W, 0); g.scale(-1, 1); } const side = () => { g.beginPath(); g.moveTo(-2, 150); g.bezierCurveTo(30, 230, 26, 380, 44, H + 2); g.lineTo(-2, H + 2); g.closePath(); }; if (k.side !== k.base) { side(); g.fillStyle = k.side; g.fill(); } else { side(); g.fillStyle = 'rgba(0,0,0,.07)'; g.fill(); } seam(g, () => { g.moveTo(-2, 150); g.bezierCurveTo(30, 230, 26, 380, 44, H + 2); }, k.base); g.restore(); }
  // sisa (donde nace la manga) y cinta del hombro
  for (const m of [-1, 1]) {
    const x = (q) => F.cx + m * q; if (k.sleeve !== k.base) { g.fillStyle = k.sleeve; g.beginPath(); g.moveTo(x(262), 0); g.lineTo(x(F.shoulderX - 34), 0); g.quadraticCurveTo(x(F.shoulderX - 42), 110, x(262), 186); g.fill(); }
    seam(g, () => { g.moveTo(x(F.shoulderX - 34), 0); g.quadraticCurveTo(x(F.shoulderX - 42), 110, x(262), 186); }, k.tape[1]);
    const a = [x(F.neckW + 6), 2], b = [x(264), F.shoulderY + 4]; g.lineCap = 'butt'; for (const [w, col] of [[25, k.tape[0]], [8.5, k.tape[1]]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(x(170), 14, ...b); g.stroke(); } seam(g, () => { g.moveTo(a[0], a[1] + 14); g.quadraticCurveTo(x(170), 28, b[0], b[1] + 14); }, k.tape[1], false);
  }
  neck(g, k, back);
  seam(g, () => { g.moveTo(0, H - 15); g.lineTo(W, H - 15); }, k.num[0]); g.fillStyle = 'rgba(0,0,0,.09)'; g.fillRect(0, H - 13, W, 13);
  if (!back) {
    const cy = F.crestY - (k.pat === 'chevron' ? 28 : 0), mx = F.cx - F.crestX; paintCrest(g, c, F.cx + F.crestX, cy, 74);
    if (k.pat === 'checks') { g.fillStyle = k.base; g.beginPath(); g.roundRect(mx - 32, cy - 32, 64, 64, 10); g.fill(); }   // sobre el damero, la marca necesita fondo
    paintMark(g, mx, cy - 8, 17, k.num[0]); g.fillStyle = k.num[0]; g.font = font(11.5, 800, 'semi-expanded'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LERELIO', mx, cy + 20);
    // etiqueta del bajo
    g.save(); g.translate(108, H - 62); g.fillStyle = '#d9dde6'; g.fillRect(0, 0, 74, 30); g.fillStyle = '#10152c'; g.fillRect(1.5, 1.5, 71, 27); g.drawImage(flagCanvas(c, 96, 64), 5, 6, 27, 18); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = font(8.6, 700, 'condensed'); g.fillText('AUTÉNTICA', 36, 10.5, 35); g.fillStyle = '#e8c566'; g.fillText('TALLA 38,5°', 36, 20.5, 35); g.restore();
  } else {
    g.fillStyle = k.num[0]; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font(c.neck.length > 14 ? 13 : 17, 800, 'semi-condensed'); g.fillText(c.neck, F.cx, F.neckBack + 36, 210);
  }
  g.restore(); lay(g, 'mottle', X, 0, W, H, s); lay(g, 'knit', X, 0, W, H, s);
  for (const m of [0, 1]) lay(g, 'mesh', X, 0, W, H, s, () => { const q = (v) => (m ? X + W - v : X + v); g.beginPath(); g.moveTo(q(0), 170); g.bezierCurveTo(q(26), 240, q(22), 380, q(40), H - 18); g.lineTo(q(0), H - 18); g.closePath(); });
}
function sleeve(g, c, left, s) {
  const k = c.kit, X = left ? 256 : 0, Y = 576, W = 256, H = 256; g.save(); g.translate(X, Y); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.fillStyle = k.sleeve; g.fillRect(0, 0, W, H); if (k.sleeve === k.base) { g.save(); PAT[k.pat](g, k, W, H, 'sleeve'); g.restore(); }
  for (const [w, col] of [[30, k.tape[0]], [10, k.tape[1]]]) { g.fillStyle = col; g.fillRect(W / 2 - w / 2, 0, w, 66); } g.beginPath(); g.moveTo(W / 2 - 15, 65); g.lineTo(W / 2, 80); g.lineTo(W / 2 + 15, 65); g.fillStyle = k.tape[0]; g.fill();
  g.fillStyle = k.cuff[1]; g.fillRect(0, H - 34, W, 34); g.fillStyle = k.cuff[0]; g.fillRect(0, H - 29, W, 29); rib(g, 0, H - 29, W, 29); seam(g, () => { g.moveTo(0, H - 34); g.lineTo(W, H - 34); }, k.cuff[1]);
  g.restore(); lay(g, 'mottle', X, Y, W, H, s); lay(g, 'knit', X, Y, W, H, s); if (!left) paintBadge(g, X + 128, Y + 138, 45); else { g.save(); g.translate(X + 128, Y + 138); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 4; g.fillStyle = '#f3f5fa'; g.beginPath(); for (let a = 0; a < 6; a++) g.lineTo(Math.sin((a * TAU) / 6) * 40, -Math.cos((a * TAU) / 6) * 40); g.closePath(); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = '#1b2f86'; g.lineWidth = 2.4; g.stroke(); g.fillStyle = '#1b2f86'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font(14, 800, 'condensed'); g.fillText('NO AL', 0, -21); g.fillStyle = '#d3122e'; g.font = font(20, 900, 'condensed'); g.fillText('FLATO', 0, -3); g.fillStyle = '#1b2f86'; g.font = font(9.5, 700, 'condensed'); g.fillText('RESPETA AL FISIO', 0, 14, 58); g.restore(); }
}
function shorts(g, c, back, s) {
  const [col, trim, edge] = c.kit.shorts, X = back ? 768 : 512, Y = 576, W = 256, H = 256; g.save(); g.translate(X, Y); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.fillStyle = col; g.fillRect(0, 0, W, H);
  if (c.kit.shorts[0] === c.kit.base) { g.save(); g.globalAlpha = 0.6; if (!['checks', 'nordic', 'albi', 'pin'].includes(c.kit.pat)) PAT[c.kit.pat](g, c.kit, W, H, 'sleeve'); g.restore(); }
  for (const m of [0, 1]) { g.save(); if (m) { g.translate(W, 0); g.scale(-1, 1); } g.fillStyle = trim; g.beginPath(); g.moveTo(-1, 26); g.lineTo(11, 26); g.quadraticCurveTo(12, 150, 30, H); g.lineTo(-1, H); g.fill(); seam(g, () => { g.moveTo(11, 26); g.quadraticCurveTo(12, 150, 30, H); }, edge); g.restore(); }
  g.fillStyle = mix(col, '#000000', 0.1); g.fillRect(0, 0, W, 26); rib(g, 0, 0, W, 26); seam(g, () => { g.moveTo(0, 26); g.lineTo(W, 26); }, edge); seam(g, () => { g.moveTo(W / 2, 26); g.lineTo(W / 2, H); }, edge, false); g.fillStyle = edge; g.fillRect(0, H - 13, W, 3.4); seam(g, () => { g.moveTo(0, H - 17); g.lineTo(W, H - 17); }, edge);
  if (!back) { g.strokeStyle = luma(col) > 0.5 ? '#1a1d2b' : '#f0f2f7'; g.lineWidth = 2.6; g.lineCap = 'round'; for (const m of [-1, 1]) { g.beginPath(); g.moveTo(W / 2 + m * 4, 14); g.bezierCurveTo(W / 2 + m * 9, 40, W / 2 + m * 5, 52, W / 2 + m * 12, 76); g.stroke(); } paintCrest(g, c, 66, 166, 44); }
  else { g.fillStyle = luma(col) > 0.5 ? '#1a1d2b' : '#f0f2f7'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font(10.5, 700, 'semi-expanded'); g.fillText('SILLÓN-BALL', W / 2, 42); }
  g.restore(); lay(g, 'mottle', X, Y, W, H, s); lay(g, 'knit', X, Y, W, H, s);
}
function legs(g, c, s) {
  const [col, trim, edge] = c.kit.socks, Y = 832, H = 192; g.save(); g.translate(0, Y); g.fillStyle = col; g.fillRect(0, 0, 256, H); g.fillStyle = trim; g.fillRect(0, 0, 256, 17); g.fillStyle = edge; g.fillRect(0, 17, 256, 3); g.fillStyle = trim; g.fillRect(0, 27, 256, 6);
  g.fillStyle = edge === col ? trim : edge; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font(25, 800, 'condensed'); for (const x of [64, 192]) g.fillText(c.tv, x, 54); rib(g, 0, 0, 256, H, true, 0.16); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, H - 40, 256, 40); rib(g, 0, H - 46, 256, 5, false, 0.2); g.restore(); lay(g, 'mottle', 0, Y, 256, H, s); lay(g, 'knit', 0, Y, 256, H, s);
  // botas
  const b = c.kit.boots, dk = luma(b) > 0.5 ? '#14161f' : '#f3f4f8'; g.save(); g.translate(256, Y); g.beginPath(); g.rect(0, 0, 256, H); g.clip(); g.fillStyle = b; g.fillRect(0, 0, 256, H); g.fillStyle = alpha(dk, 0.9); g.beginPath(); g.moveTo(0, 118); g.bezierCurveTo(70, 60, 120, 150, 256, 84); g.lineTo(256, 112); g.bezierCurveTo(130, 176, 80, 90, 0, 144); g.fill(); g.strokeStyle = alpha(dk, 0.22); g.lineWidth = 1.2; for (let i = -10; i < 30; i++) { g.beginPath(); g.moveTo(i * 13, 0); g.lineTo(i * 13 + 60, 84); g.stroke(); } g.fillStyle = '#e8eaf0'; for (let i = 0; i < 6; i++) g.fillRect(100, 12 + i * 11, 56, 3.6); g.fillStyle = mix(b, '#000000', 0.55); g.fillRect(0, H - 22, 256, 22); const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = q; g.fillRect(0, 0, 256, H); g.restore();
  // guantes de portero
  g.save(); g.translate(512, Y); g.fillStyle = '#eef0f5'; g.fillRect(0, 0, 256, H); g.fillStyle = c.led[0] === '#ffffff' ? c.led[1] : c.led[0]; g.fillRect(0, 0, 256, 52); g.fillStyle = '#14161f'; g.fillRect(0, 52, 256, 8); g.fillStyle = 'rgba(0,0,0,.14)'; for (let y = 66; y < H; y += 9) for (let x = (y % 2) * 5; x < 256; x += 10) { g.beginPath(); g.arc(x, y, 2.6, 0, TAU); g.fill(); } g.restore();
  band(g, 768, Y, 256, H, c);
}
function band(g, x, y, w, h, c) {   // brazalete de capitán
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); const dk = luma(c.kit.sleeve) > 0.45 ? '#14182b' : '#f6d64a', lt = dk === '#f6d64a' ? '#14182b' : '#ffffff'; g.fillStyle = dk; g.fillRect(x, y, w, h); g.fillStyle = lt; g.fillRect(x, y + h * 0.07, w, h * 0.045); g.fillRect(x, y + h * 0.885, w, h * 0.045); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font(h * 0.82, 900, 'semi-condensed'); g.fillText('C', x + w / 2, y + h * 0.54); g.font = font(h * 0.2, 800, 'condensed'); for (const m of [-1, 1]) { g.fillText('CAPITÁN', x + w / 2 + m * w * 0.31, y + h * 0.4, w * 0.24); g.fillText('DE SOFÁ', x + w / 2 + m * w * 0.31, y + h * 0.62, w * 0.24); } rib(g, x, y, w, h, false, 0.09); g.restore();
}

// Tela completa sin nombre ni dorsal, cacheada por país y tamaño
const bases = new Map();
export function baseKit(country, size = 1024) {
  const key = country.id + (country.variant || '') + size; if (bases.has(key)) return bases.get(key);
  const cv = mk(size), g = cv.getContext('2d'), s = size / 1024; g.scale(s, s); g.lineJoin = 'round';
  torso(g, country, false, s); torso(g, country, true, s); sleeve(g, country, false, s); sleeve(g, country, true, s); shorts(g, country, false, s); shorts(g, country, true, s); legs(g, country, s);
  bases.set(key, cv); return cv;
}
export const clearKitCache = () => { bases.clear(); tiles.clear(); crests.clear(); layer = null; };

// El portero va de otro color y el árbitro, de negro
const KEEPER = [['#c8f031', '#14182b'], ['#ff5fa8', '#2a0f3a'], ['#7a4bff', '#efe9ff'], ['#19d3c5', '#062a35'], ['#ff8a1f', '#1a1320']];
const keepers = new Map();
export function keeperOf(c) {
  if (keepers.has(c.id)) return keepers.get(c.id);
  const far = (h) => { const a = rgb(h), b = rgb(c.kit.base); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }, [a, b] = [...KEEPER].sort((x, y) => far(y[0]) - far(x[0]))[c.id.charCodeAt(0) % 2];
  const k = { ...c, variant: 'gk', kit: { ...c.kit, base: a, sleeve: a, side: b, pat: 'plain', ink: mix(a, '#000000', 0.12), collar: ['round', b, a, b], cuff: [b, a], tape: [a, b], num: [b, null, c.kit.num[2], c.kit.num[3]], shorts: [b, a, a], socks: [a, b, b] } }; keepers.set(c.id, k); return k;
}
export const REFEREE = { id: 'ref', name: 'Árbitro', tv: 'REF', stars: 0, led: ['#ffe14a', '#ffffff', '#14161f'], crest: ['whistle', '#1a1c26', '#ffe14a', '#0b0c12', 'C.T.A.'], neck: 'YO NO HE SIDO', flag(g, x, y, w, h) { g.fillStyle = '#ffe14a'; g.fillRect(x, y, w, h); g.fillStyle = '#d3122e'; g.fillRect(x + w / 2, y, w / 2, h); },
  kit: { base: '#1b1d26', sleeve: '#1b1d26', side: '#0f1016', pat: 'ref', ink: '#ffffff', collar: ['polo', '#1b1d26', '#ffe14a', '#0f1016'], cuff: ['#0f1016', '#ffe14a'], tape: ['#0f1016', '#ffe14a'], num: ['#ffe14a', null, 'condensed', 700], shorts: ['#14161d', '#0f1016', '#ffe14a'], socks: ['#14161d', '#ffe14a', '#ffffff'], boots: '#14161d' } };

// Pinta la equipación de un jugador. `ctx` = contexto 2D de un lienzo de size×size
export function paintKit(ctx, country, { name = '', number = '', captain = false, keeper = false } = {}, size = 1024) {
  const c = keeper ? keeperOf(country) : country, s = size / 1024, k = c.kit, F = FIT, num = String(number);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(baseKit(c, size), 0, 0); ctx.setTransform(s, 0, 0, s, 0, 0);
  const X = 512 + F.cx, arc = ['ar', 'mx', 'uy', 'en', 'co', 'pl'].includes(c.id) ? 620 : 0;
  if (name) print(ctx, s, name, X, F.nameY + (arc ? 12 : 17), 36, [k.num[0], k.num[1], 'semi-condensed', 700], { maxW: 330, arc, track: 2.2, box: [512, 60, 512, 100] });
  if (num) {
    print(ctx, s, num, X, F.numTop + F.numH, F.numH, k.num, { maxW: 290, track: 4, box: [512, 150, 512, 340], perf: true });
    print(ctx, s, num, F.cx, F.frontNumY + (k.pat === 'chevron' ? 124 : 38), 76, k.num, { maxW: 118, track: 1, box: [128, 210, 256, 230] });
    print(ctx, s, num, 512 + 190, 576 + 188, 42, [luma(k.shorts[0]) > 0.5 ? (luma(k.num[0]) > 0.5 ? k.shorts[1] : k.num[0]) : (luma(k.num[0]) > 0.4 ? k.num[0] : '#ffffff'), null, k.num[2], k.num[3]], { maxW: 70, box: [630, 700, 138, 90] });
  }
  if (captain) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(256, 576 + 92, 256, 94); band(ctx, 256, 576 + 95, 256, 86, c); }
  ctx.restore();
}
