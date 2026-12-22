// Tela: colores, dibujos de cada selección, tejidos y costuras. Lo usan corte.js, letra.js y kits.js
import { star } from './countries.js';

export const TAU = Math.PI * 2;
// Dónde cae el cuello en la proyección del cuerpo (unidades del atlas de 1024). players.js lo ajusta a la malla: Object.assign(FIT, {...})
export const FIT = { cx: 256, neckW: 78, neckFront: 62, neckBack: 20, shoulderY: 64, shoulderX: 222, frontNumY: 292, nameY: 118, numTop: 168, numH: 246, crestX: 90, crestY: 176 };

export const mk = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const alpha = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
export const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
export const luma = (hex) => { const [r, g, b] = rgb(hex); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };
export const rnd = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- dibujos de la tela ------------------------------------------------
// (g, kit, ancho, alto, zona) con zona = 'front' | 'back' | 'sleeve' | 'short'
export const PAT = {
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
    PAT.plain(g, { ink: '#a80d25' }, W, H); const F = FIT, vx = F.cx - F.crestX, hy = 392, w = 62, n = 44;
    g.fillStyle = '#fff'; g.fillRect(vx - w / 2 - 8, 0, w + 16, H); g.fillRect(0, hy - w / 2 - 8, W, w + 16); g.fillStyle = k.ink; g.fillRect(vx - w / 2, 0, w, H); g.fillRect(0, hy - w / 2, W, w);
    const knot = (len, put) => { for (const p of [0, Math.PI]) { for (const [lw, c] of [[7, '#0b1840'], [4.4, '#5e78c8']]) { g.lineWidth = lw; g.strokeStyle = c; g.beginPath(); for (let t = 0; t <= len; t += 3) { const [x, y] = put(t, Math.sin((t / n) * Math.PI + p) * w * 0.3); g.lineTo(x, y); } g.stroke(); } } };
    knot(H, (t, o) => [vx + o, t]); knot(W, (t, o) => [t, hy + o]);
  },
  canales(g, k, W, H) {   // Países Bajos: fachadas de Ámsterdam en fila, naranja sobre naranja
    const w = 34; for (let j = 0, y = 64; y < H + 70; j++, y += 74) for (let i = -1, x = j % 2 ? -17 : 0; x < W; i++, x += w) {
      const q = (i * 5 + j * 3 + 20) % 4, h = 46 + q * 5; g.fillStyle = alpha(k.ink, q % 2 ? 0.95 : 0.6); g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + 2, y - h);
      if (q === 0) { g.lineTo(x + 9, y - h); g.lineTo(x + 9, y - h - 8); g.lineTo(x + 25, y - h - 8); g.lineTo(x + 25, y - h); g.lineTo(x + 32, y - h); } else if (q === 1) { g.lineTo(x + 17, y - h - 15); g.lineTo(x + 32, y - h); } else if (q === 2) g.bezierCurveTo(x + 8, y - h, x + 8, y - h - 14, x + 17, y - h - 14), g.bezierCurveTo(x + 26, y - h - 14, x + 26, y - h, x + 32, y - h); else { g.lineTo(x + 7, y - h - 6); g.lineTo(x + 27, y - h - 6); g.lineTo(x + 32, y - h); }
      g.lineTo(x + 32, y); g.fill(); g.fillStyle = k.base; for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) g.fillRect(x + 8 + b * 11, y - h + 7 + a * 14, 7, 9);
    }
  },
  rayos(g, k, W, H, z) {   // Uruguay: el sol sale del escudo
    const x = W / 2, y = z === 'front' ? FIT.crestY - 14 : H * 0.3, n = 32; for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, w = 0.052; g.fillStyle = alpha(k.ink, i % 2 ? 0.55 : 1); g.beginPath(); g.moveTo(x + Math.cos(a) * 62, y + Math.sin(a) * 62);
      if (i % 2) { for (let r = 62; r < 760; r += 12) { const b = a - w + Math.sin(r * 0.045) * (5 / r); g.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); } for (let r = 760; r > 62; r -= 12) { const b = a + w + Math.sin(r * 0.045) * (5 / r); g.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); } } else { g.lineTo(x + Math.cos(a - w) * 760, y + Math.sin(a - w) * 760); g.lineTo(x + Math.cos(a + w) * 760, y + Math.sin(a + w) * 760); }
      g.fill();
    }
  },
  plumas(g, k, W, H) {   // Polonia: el plumaje del águila, blanco sobre blanco
    for (let j = Math.ceil((H + 40) / 25), y = j * 25 - 34; j >= 0; j--, y -= 25) for (let x = j % 2 ? 0 : 19; x < W + 38; x += 38) {
      g.beginPath(); g.moveTo(x - 19, y); g.bezierCurveTo(x - 19, y + 28, x - 8, y + 40, x, y + 46); g.bezierCurveTo(x + 8, y + 40, x + 19, y + 28, x + 19, y); g.closePath(); const q = g.createLinearGradient(0, y, 0, y + 46); q.addColorStop(0, k.base); q.addColorStop(0.5, k.base); q.addColorStop(1, k.ink); g.fillStyle = q; g.fill(); g.strokeStyle = alpha(mix(k.ink, '#8a94ad', 0.35), 0.8); g.lineWidth = 1.2; g.stroke(); g.beginPath(); g.moveTo(x, y + 16); g.lineTo(x, y + 42); g.stroke();
    }
  },
  ref(g, k, W, H) { g.fillStyle = 'rgba(255,255,255,.05)'; for (let y = 0; y < H; y += 12) g.fillRect(0, y, W, 5); },
};

// ---------- costuras, punto y acabados -----------------------------------------
export const tiles = new Map();
function tile(kind, px) {
  const key = kind + px; if (tiles.has(key)) return tiles.get(key); const T = TEJIDO[kind], c = mk(Math.max(2, Math.round(T[0] * px)), Math.max(2, Math.round((T[1] || T[0]) * px))), g = c.getContext('2d');
  g.scale(c.width / T[0], c.height / (T[1] || T[0])); T[2](g); tiles.set(key, c); return c;
}
const D = (a) => `rgba(0,0,0,${a})`, B = (a) => `rgba(255,255,255,${a})`, R = (g, c, ...q) => { g.fillStyle = c; g.fillRect(...q); };
// Cada selección lleva su tejido: [ancho, alto, dibujo] en unidades del atlas
const TEJIDO = {
  punto: [8, 8, (g) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) for (const y of [j * 4 + i * 2, j * 4 + i * 2 - 8]) { R(g, D(0.115), i * 4, y + 2.5, 4, 1.5); R(g, B(0.13), i * 4 + 0.8, y, 2.4, 1.7); R(g, D(0.07), i * 4, y, 0.7, 4); } }],
  pique: [7, 7, (g) => { for (const [x, y] of [[1.75, 1.75], [5.25, 5.25]]) { g.fillStyle = D(0.24); g.beginPath(); g.ellipse(x, y, 1.25, 1.25, 0, 0, TAU); g.fill(); g.fillStyle = B(0.2); g.beginPath(); g.ellipse(x + 3.5 > 7 ? x - 3.5 : x + 3.5, y, 1.1, 1.1, 0, 0, TAU); g.fill(); } }],
  canale: [6, 4, (g) => { R(g, D(0.17), 0, 0, 1.6, 4); R(g, D(0.07), 1.6, 0, 1, 4); R(g, B(0.16), 3.2, 0, 1.5, 4); R(g, D(0.06), 0, 3, 6, 1); }],
  gofre: [12, 12, (g) => { R(g, D(0.16), 0, 0, 12, 2.4); R(g, D(0.16), 0, 0, 2.4, 12); R(g, B(0.15), 2.4, 2.4, 9.6, 1.3); R(g, B(0.12), 2.4, 2.4, 1.3, 9.6); R(g, D(0.06), 5, 5, 5, 5); }],
  raso: [64, 5, (g) => { for (let x = 0; x < 64; x++) R(g, B(0.05 + 0.05 * Math.sin((x / 64) * TAU)), x, 0, 1, 5); R(g, B(0.09), 0, 0, 40, 0.9); R(g, D(0.06), 20, 2.5, 44, 0.9); }],
  melange: [96, 96, (g) => { const r = rnd(31); for (let i = 0; i < 1700; i++) R(g, r() < 0.62 ? D(0.02 + r() * 0.05) : B(0.16), r() * 96, r() * 96, 2 + r() * 7, 0.9); }],
  slub: [96, 48, (g) => { const r = rnd(12); for (let i = 0; i < 230; i++) { const c = r() < 0.5 ? D(0.05 + r() * 0.06) : B(0.06 + r() * 0.07), x = r() * 96, y = Math.floor(r() * 48), w = 14 + r() * 40; R(g, c, x, y, w, 1); R(g, c, x - 96, y, w, 1); } }],
  lana: [9, 9, (g) => { g.lineCap = 'round'; for (const y of [-9, 0, 9]) for (const [c, o, w] of [[D(0.3), 1, 2.3], [B(0.17), 0, 1.7]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0.9, y + o); g.lineTo(4.5, y + 6 + o); g.lineTo(8.1, y + o); g.stroke(); } }],
  sashiko: [22, 22, (g) => { g.strokeStyle = B(0.34); g.lineWidth = 1; g.setLineDash([3.4, 2.1]); for (const [x, y] of [[0, 0], [22, 0], [0, 22], [22, 22], [11, 11]]) { g.beginPath(); g.arc(x, y, 11, 0, TAU); g.stroke(); } }],
  malla: [9, 9, (g) => { for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) { g.fillStyle = D(0.2); g.beginPath(); g.ellipse(9 * x, 9 * y, 1.35, 1.8, 0, 0, TAU); g.fill(); } for (const [x, y] of [[0.25, 0.44], [0.75, 0.94]]) R(g, B(0.12), 9 * (x - 0.12), 9 * y, 2.2, 0.65); }],
  diagonal: [6, 6, (g) => { g.lineWidth = 1.5; for (const o of [-6, 0, 6]) { g.strokeStyle = D(0.15); g.beginPath(); g.moveTo(o, 6); g.lineTo(o + 6, 0); g.stroke(); g.strokeStyle = B(0.12); g.beginPath(); g.moveTo(o + 2.4, 6); g.lineTo(o + 8.4, 0); g.stroke(); } }],
  mancha: [384, 384, (g) => { const r = rnd(7); for (let i = 0; i < 70; i++) { const x = r() * 384, y = r() * 384, q = 36 + r() * 90, k = r() < 0.5 ? '0,0,0' : '255,255,255'; for (const ox of [-384, 0, 384]) for (const oy of [-384, 0, 384]) { const f = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); f.addColorStop(0, `rgba(${k},.022)`); f.addColorStop(1, `rgba(${k},0)`); g.fillStyle = f; g.fillRect(x + ox - q, y + oy - q, q * 2, q * 2); } } }],
};
export function lay(g, kind, x, y, w, h, s, path) {   // extiende un tejido en píxeles reales sobre una zona del atlas
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); if (path) { path(); g.clip(); }
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = g.createPattern(tile(kind, s), 'repeat'); g.fillRect(0, 0, 1024 * s, 1024 * s); g.restore();
}
export function seam(g, path, col = '#fff', stitch = true) {
  g.save(); g.lineJoin = 'round'; g.setLineDash([]); g.strokeStyle = 'rgba(0,0,0,.34)'; g.lineWidth = 2.6; g.beginPath(); path(); g.stroke();
  g.translate(1.3, 1.6); g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 1.1; g.beginPath(); path(); g.stroke();
  if (stitch) for (const o of [-5, 3]) { g.save(); g.translate(o, o * 0.6); g.setLineDash([3.4, 2.4]); g.strokeStyle = alpha(col, 0.38); g.lineWidth = 0.9; g.beginPath(); path(); g.stroke(); g.restore(); }
  g.restore();
}
export function rib(g, x, y, w, h, vertical = true, a = 0.13) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); for (let i = 0; i < (vertical ? w : h); i += 3.2) { g.fillStyle = `rgba(0,0,0,${a})`; vertical ? g.fillRect(x + i, y, 1.2, h) : g.fillRect(x, y + i, w, 1.2); g.fillStyle = `rgba(255,255,255,${a * 0.8})`; vertical ? g.fillRect(x + i + 1.6, y, 0.9, h) : g.fillRect(x, y + i + 1.6, w, 0.9); } g.restore(); }
