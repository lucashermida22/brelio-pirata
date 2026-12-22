// Patronaje: cuellos, hombros, costados, puños, pantalones y medias. Cada selección combina los suyos (campo `corte` de countries.js) y ninguna repite
import { star } from './countries.js';
import { TAU, FIT, alpha, luma, mix, seam, rib } from './tela.js';
import { rotulo, tinta } from './letra.js';

const R = (g, c, ...q) => { g.fillStyle = c; g.fillRect(...q); };
const poli = (g, c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const sombra = (g, f, a = 0.4, b = 6, y = 3) => { g.save(); g.shadowColor = `rgba(0,0,0,${a})`; g.shadowBlur = b; g.shadowOffsetY = y; f(); g.restore(); };
const boton = (g, x, y, c, r = 3.4) => { sombra(g, () => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }, 0.5, 2, 1); g.fillStyle = 'rgba(0,0,0,.45)'; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.fillRect(x + a * r * 0.3 - 0.5, y + b * r * 0.3 - 0.5, 1, 1); };
export function tartan(g, x, y, w, h, [a, b, c], u = 26) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); R(g, a, x, y, w, h); for (const [o, t, k] of [[0, 0.4, alpha(b, 0.55)], [0.14, 0.1, alpha(a, 0.6)], [0.66, 0.09, alpha(c, 0.85)], [0.8, 0.04, 'rgba(255,255,255,.5)']]) { g.fillStyle = k; for (let p = x - u; p < x + w; p += u) g.fillRect(p + o * u, y, t * u, h); for (let q = y - u; q < y + h; q += u) g.fillRect(x, q + o * u, w, t * u); } g.restore(); }
const damas = (g, x, y, w, h, s, a, b) => { R(g, a, x, y, w, h); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = b; for (let j = 0; j * s < h; j++) for (let i = j % 2; i * s < w; i += 2) g.fillRect(x + i * s, y + j * s, s, s); g.restore(); };
const zigzag = (g, x, y, w, h, n, c) => { g.strokeStyle = c; g.lineWidth = h * 0.3; g.lineJoin = 'miter'; g.beginPath(); for (let i = 0; i <= n * 2; i++) g.lineTo(x + (i * w) / (n * 2), y + (i % 2 ? h * 0.85 : h * 0.15)); g.stroke(); g.lineJoin = 'round'; };
function copo(g, x, y, u, c) { g.fillStyle = c; const m = ['0001000', '0101010', '0011100', '1111111', '0011100', '0101010', '0001000']; m.forEach((f, j) => [...f].forEach((v, i) => { if (v === '1') g.fillRect(x + (i - 3.5) * u, y + (j - 3.5) * u, u, u); })); }
function punto2(g, x, y, w, u, a, b) { R(g, a, x, y, w, u * 13); g.save(); g.beginPath(); g.rect(x, y, w, u * 13); g.clip(); for (let i = 0; i * u < w; i += 2) { R(g, b, x + i * u, y + u, u, u); R(g, b, x + i * u, y + u * 11, u, u); } for (let i = 0; i * u < w + 14 * u; i += 12) { copo(g, x + (i + 6) * u, y + u * 6.5, u, b); R(g, b, x + (i + 11.6) * u, y + u * 5, u, u * 3); R(g, b, x + (i + 10.6) * u, y + u * 6, u * 3, u); } g.restore(); }   // greca noruega

// ---------- cuellos ----------------------------------------------------------------
// col = [forma, color, filo, interior]. Todo lo que queda por encima de la curva es cuello
export function cuello(g, c, back) {
  const k = c.kit, [forma, col, filo, dentro] = k.collar, { cx, neckW: w, neckFront, neckBack } = FIT, pico = ['pico', 'triple', 'cruzado'].includes(forma) && !back, d = back ? neckBack : pico ? neckFront * 1.35 : neckFront;
  const curva = (o) => () => { const a = w + o, b = d + o * (pico ? 1.25 : 1); g.moveTo(cx - a, -30); if (pico) { g.quadraticCurveTo(cx - a * 0.94, b * 0.18, cx, b); g.quadraticCurveTo(cx + a * 0.94, b * 0.18, cx + a, -30); } else { g.bezierCurveTo(cx - a, b * 0.72, cx - a * 0.62, b, cx, b); g.bezierCurveTo(cx + a * 0.62, b, cx + a, b * 0.72, cx + a, -30); } };
  const area = (o, f) => { g.beginPath(); curva(o)(); g.closePath(); g.fillStyle = f; g.fill(); }, borde = (o, f, lw) => { g.beginPath(); curva(o)(); g.strokeStyle = f; g.lineWidth = lw; g.stroke(); };
  const bw = { doble: 23, chilaba: 12, gota: 11, cordon: 15, panadera: 13, mao: 21, kimono: 15, inserto: 14, triple: 24 }[forma] || 17;
  const canale = (a, b, f = 0.15) => { for (let o = a; o < b; o += 2.6) borde(o, Math.round((o - a) / 2.6) % 2 ? `rgba(255,255,255,${f * 0.8})` : `rgba(0,0,0,${f})`, 1.2); };

  // lo que va debajo de la tira
  if (!back && forma === 'inserto') { const y = d + 74; sombra(g, () => poli(g, filo, [[cx - w - 14, -6], [cx + w + 14, -6], [cx, y + 9]]), 0.25, 3, 1); poli(g, dentro, [[cx - w - 6, -6], [cx + w + 6, -6], [cx, y - 5]]); seam(g, () => { g.moveTo(cx - w - 14, -6); g.lineTo(cx, y + 9); g.lineTo(cx + w + 14, -6); }, filo); }
  if (!back && forma === 'kimono') { const t = 25, p = [[cx + w + 2, -8], [cx + w + t, -8], [cx - 58, 196], [cx - 82, 180]]; sombra(g, () => poli(g, filo, [[p[0][0] - 3, -8], [p[1][0] + 3, -8], [p[2][0] + 2, p[2][1] + 4], [p[3][0] - 4, p[3][1] - 2]]), 0.45, 8, 4); poli(g, col, p); seam(g, () => { g.moveTo(cx + w + t - 5, -8); g.lineTo(cx - 60, 188); }, filo); poli(g, mix(col, '#000000', 0.25), [[cx - 88, 176], [cx - 52, 200], [cx - 57, 208], [cx - 93, 184]]); }

  sombra(g, () => area(bw, forma === 'bicolor' ? col : filo), 0.35, 5, 2);
  if (forma === 'bicolor') { g.save(); g.beginPath(); g.rect(cx, -40, 300, 400); g.clip(); area(bw, filo); g.restore(); canale(1, bw); }
  else if (forma === 'triple') { area(bw - 1, dentro); area(bw * 0.66, filo); area(bw * 0.33, col); canale(1, bw, 0.08); }
  else if (forma === 'doble') { area(bw - 2, col); area(11, filo); area(8.5, col); canale(1.5, bw - 2, 0.12); }
  else { area(bw - (forma === 'redondo' ? 3.4 : 2.4), col); if (forma !== 'kimono' && forma !== 'chilaba') canale(1.5, bw - 3); }
  if (forma === 'cruzado' && !back) { g.save(); g.lineCap = 'butt'; for (const [lw, f] of [[bw + 3, filo], [bw - 2, col]]) { g.strokeStyle = f; g.lineWidth = lw; g.beginPath(); g.moveTo(cx - 40, d - 34); g.lineTo(cx + 15, d + 25); g.stroke(); } g.restore(); seam(g, () => { g.moveTo(cx + 5, d + 32); g.lineTo(cx + 24, d + 15); }, filo, false); }
  area(0, forma === 'inserto' ? c.kit.shorts[0] : dentro); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(cx - w, 0, w * 2, Math.max(4, d * 0.22));
  if (forma === 'panadera') tartanDentro(g, curva, k);
  if (back) { if (['polo', 'retro'].includes(forma)) { g.fillStyle = col; g.beginPath(); g.moveTo(cx - w - bw - 6, -10); g.quadraticCurveTo(cx, neckBack + 48, cx + w + bw + 6, -10); g.fill(); g.strokeStyle = filo; g.lineWidth = 2.6; g.stroke(); } return; }

  if (forma === 'polo' || forma === 'retro') {   // solapas y tapeta; el retro las lleva largas y en pico
    const L = forma === 'retro' ? 62 : 26; tapeta(g, cx, d * 0.8, 9, 52, mix(col, '#000000', 0.12), filo, [16, 38], filo);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * (w + bw), -6); g.quadraticCurveTo(cx + s * (w + 14), d * 0.75, cx + s * (forma === 'retro' ? 47 : 58), d + L); g.lineTo(cx + s * 5, d * (forma === 'retro' ? 1.02 : 0.82)); g.quadraticCurveTo(cx + s * w * 0.6, d * 0.5, cx + s * (w - 6), -6); g.closePath(); sombra(g, () => { g.fillStyle = col; g.fill(); }, 0.45, 8, 4); g.strokeStyle = filo; g.lineWidth = forma === 'retro' ? 3.6 : 2.6; g.stroke(); }
  }
  if (forma === 'muesca') { poli(g, filo, [[cx - 17, d + bw - 4], [cx + 17, d + bw - 4], [cx, d + bw + 19]]); poli(g, col, [[cx - 12, d + bw - 6], [cx + 12, d + bw - 6], [cx, d + bw + 11]]); }
  if (forma === 'mao') { const y = d + bw; R(g, dentro, cx - 2.5, d - 3, 5, bw + 34); seam(g, () => { g.moveTo(cx - 9, d); g.lineTo(cx - 9, y + 34); g.lineTo(cx + 9, y + 34); g.lineTo(cx + 9, d); }, filo); for (const q of [11, y - d + 14]) { R(g, filo, cx - 9, d + q - 1.4, 18, 2.8); boton(g, cx, d + q, filo, 3.6); } }
  if (forma === 'panadera') tapeta(g, cx, d + 4, 11, 82, col, filo, [16, 40, 64], filo);
  if (forma === 'tapeta') { const y = d + 4; tapeta(g, cx, y, 13, 66, col, filo, [16, 46], filo); }
  if (forma === 'gota') { g.fillStyle = col; sombra(g, () => { gota(g, cx, d + bw - 4, 15, 58); g.fill(); }, 0.3, 4, 1); g.fillStyle = dentro; gota(g, cx, d + bw + 2, 9, 44); g.fill(); g.strokeStyle = filo; g.lineWidth = 1.4; gota(g, cx, d + bw - 1, 12.4, 52); g.stroke(); boton(g, cx, d + bw * 0.5, filo, 4); }
  if (forma === 'cordon') {   // abotonadura de cordón, como en 1930
    const y = d + 3, L = 70; poli(g, col, [[cx - 20, y - 6], [cx + 20, y - 6], [cx + 9, y + L + 10], [cx - 9, y + L + 10]]); poli(g, dentro, [[cx - 11, y - 8], [cx + 11, y - 8], [cx, y + L]]);
    g.lineCap = 'round'; for (const [lw, f, o] of [[5, 'rgba(0,0,0,.4)', 1.5], [3.6, filo, 0]]) { g.strokeStyle = f; g.lineWidth = lw; for (let i = 0; i < 4; i++) { const a = 15 - i * 2.4, b = 15 - (i + 1) * 2.4, p = y + 4 + i * 16 + o; g.beginPath(); g.moveTo(cx - a, p); g.lineTo(cx + b, p + 16); g.moveTo(cx + a, p); g.lineTo(cx - b, p + 16); g.stroke(); } g.beginPath(); g.moveTo(cx - 14, y + 4 + o); g.bezierCurveTo(cx - 44, y + 26, cx - 34, y + 60 + o, cx - 27, y + 92 + o); g.moveTo(cx + 14, y + 4 + o); g.bezierCurveTo(cx + 40, y + 30, cx + 26, y + 56 + o, cx + 31, y + 82 + o); g.stroke(); }
    R(g, '#c9a24a', cx - 29.5, y + 88, 5, 11); R(g, '#c9a24a', cx + 28.5, y + 78, 5, 11);
  }
  if (forma === 'chilaba') {   // sfifa: trencilla y botones de seda hasta medio pecho
    const y = d + bw - 3, L = 128; sombra(g, () => { R(g, filo, cx - 10, y - 4, 20, L); poli(g, filo, [[cx - 10, y + L - 5], [cx + 10, y + L - 5], [cx, y + L + 11]]); }, 0.35, 4, 1); R(g, col, cx - 7, y - 6, 14, L); R(g, filo, cx - 1, y - 4, 2, L); for (let i = 0; i < 12; i++) { const q = y + 6 + i * 10.2; g.strokeStyle = filo; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - 7, q); g.lineTo(cx, q + 3); g.lineTo(cx + 7, q); g.stroke(); if (i % 2 === 0) boton(g, cx, q + 2, filo, 3.1); }
    for (const s of [-1, 1]) { g.strokeStyle = filo; g.lineWidth = 2; g.beginPath(); g.arc(cx + s * 16, y + L - 2, 6, 0, TAU); g.arc(cx + s * 27, y + L - 2, 3.6, 0, TAU); g.stroke(); }
  }
}
function gota(g, x, y, r, h) { g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + r * 0.5, y + h * 0.35, x + r * 1.25, y + h * 0.5, x + r, y + h * 0.78); g.arc(x, y + h - r, r, 0, Math.PI); g.bezierCurveTo(x - r * 1.25, y + h * 0.5, x - r * 0.5, y + h * 0.35, x, y); g.closePath(); }
function tapeta(g, cx, y, a, h, col, filo, bs, bc) { sombra(g, () => R(g, col, cx - a, y, a * 2, h), 0.25, 3, 1); seam(g, () => { g.moveTo(cx - a, y); g.lineTo(cx - a, y + h); g.lineTo(cx + a, y + h); g.lineTo(cx + a, y); g.moveTo(cx - a, y + h - 8); g.lineTo(cx + a, y + h - 8); }, filo, false); for (const b of bs) { R(g, 'rgba(0,0,0,.4)', cx - 0.7, y + b - 6, 1.4, 12); boton(g, cx, y + b, bc); } }
function tartanDentro(g, curva, k) { g.save(); g.beginPath(); curva(0)(); g.closePath(); g.clip(); tartan(g, FIT.cx - 90, -10, 180, 110, k.tartan, 18); R(g, 'rgba(0,0,0,.25)', FIT.cx - 90, 0, 180, 9); g.restore(); }

// ---------- hombros y mangas ---------------------------------------------------------
export const SISA = { recta: (g, F, x) => { g.moveTo(x(F.shoulderX - 34), 0); g.quadraticCurveTo(x(F.shoulderX - 42), 110, x(262), 186); }, caida: (g, F, x) => { g.moveTo(x(F.shoulderX + 14), 0); g.quadraticCurveTo(x(F.shoulderX - 4), 104, x(262), 178); }, raglan: (g, F, x) => { g.moveTo(x(F.neckW + 6), -4); g.bezierCurveTo(x(F.neckW + 40), 70, x(F.shoulderX - 40), 140, x(262), 192); } };
export function hombros(g, c, back) {
  const k = c.kit, F = FIT, [tipo, a, b, e] = k.hombro, corte = SISA[k.manga];
  if (tipo === 'lana') {   // canesú de jersey noruego
    const u = 4.4, Y = back ? 56 : 96, V = back ? 20 : 40; g.save(); g.beginPath(); g.moveTo(-5, -5); g.lineTo(517, -5); g.lineTo(517, Y); g.quadraticCurveTo(F.cx, Y + V, -5, Y); g.fill(); g.clip(); R(g, a, 0, 0, 512, 180); for (const [y, x0] of [[22, 0], [58, 26], [94, 0], [130, 26]]) for (let x = x0; x < 530; x += 52) { copo(g, x, y, u, b); for (const [p, q] of [[-26, 0], [-26, -9], [-26, 9]]) R(g, e, x + p - 2.2, y + q - 2.2, u, u); } g.restore(); g.save(); g.lineWidth = 7; g.strokeStyle = b; g.beginPath(); g.moveTo(-5, Y); g.quadraticCurveTo(F.cx, Y + V, 517, Y); g.stroke(); g.setLineDash([5, 5]); g.lineWidth = 4; g.strokeStyle = e; g.stroke(); g.restore(); if (back) R(g, a, F.cx - 112, F.neckBack + 27, 224, 23);
  }
  if (tipo === 'canesu') { const Y = back ? 56 : 74, V = back ? 14 : 24; g.beginPath(); g.moveTo(-5, -5); g.lineTo(517, -5); g.lineTo(517, Y); g.lineTo(F.cx + 120, Y + V); g.lineTo(F.cx - 120, Y + V); g.lineTo(-5, Y); g.closePath(); g.fillStyle = a; g.fill(); seam(g, () => { g.moveTo(-5, Y); g.lineTo(F.cx - 120, Y + V); g.lineTo(F.cx + 120, Y + V); g.lineTo(517, Y); }, b); }
  for (const m of [-1, 1]) {
    const x = (q) => F.cx + m * q;
    if (k.sleeve !== k.base) { g.fillStyle = k.sleeve; g.beginPath(); corte(g, F, x); g.lineTo(x(262), -6); g.closePath(); g.fill(); }
    seam(g, () => corte(g, F, x), k.vivo);
    if (k.vivoSisa) { g.save(); g.strokeStyle = k.vivoSisa; g.lineWidth = 4.4; g.beginPath(); corte(g, F, x); g.stroke(); g.restore(); seam(g, () => corte(g, F, x), k.vivo, false); }
    const A = [x(F.neckW + 6), 2], Z = [x(264), F.shoulderY + 4], linea = (dy = 0) => { g.beginPath(); g.moveTo(A[0], A[1] + dy); g.quadraticCurveTo(x(170), 14 + dy, Z[0], Z[1] + dy); };
    g.save(); g.lineCap = 'butt'; const raya = (w, f, dy = 0) => { g.strokeStyle = f; g.lineWidth = w; linea(dy); g.stroke(); };
    if (tipo === 'cinta') { raya(27, a); raya(9, b); }
    else if (tipo === 'vivo') raya(7, a);
    else if (tipo === 'doble') { raya(26, a); raya(16, k.base === a ? b : k.base); raya(3, b); }
    else if (tipo === 'trio') { raya(36, a); raya(24, b); raya(12, e); }
    else if (tipo === 'puntos') { g.setLineDash([0.1, 11]); g.lineCap = 'round'; raya(7, a, 6); raya(5, a, 17); raya(3, a, 27); }
    else if (tipo === 'zigzag') { g.fillStyle = a; for (let i = 0; i < 17; i++) { const t = i / 17, q = (u) => { const o = 1 - u; return [o * o * A[0] + 2 * o * u * x(170) + u * u * Z[0], o * o * A[1] + 2 * o * u * 14 + u * u * Z[1]]; }, [p1, q1] = q(t), [p2, q2] = q(t + 1 / 17); poli(g, i % 2 ? a : b, [[p1, q1 - 4], [p2, q2 - 4], [(p1 + p2) / 2, (q1 + q2) / 2 + 23]]); } }
    else if (tipo === 'damero') { g.save(); linea(17); g.lineTo(x(264), -20); g.lineTo(A[0], -20); g.clip(); damas(g, Math.min(A[0], Z[0]) - 4, -4, 240, 100, 13, a, b); g.restore(); raya(2.4, e, 17); }
    else if (tipo === 'tartan') { g.save(); linea(19); g.lineTo(x(264), -20); g.lineTo(A[0], -20); g.clip(); tartan(g, 0, -10, 512, 110, k.tartan, 26); g.restore(); raya(2.6, b, 19); }
    else if (tipo === 'galon') { const p = (q) => [x(q), 6 + ((q - 60) / 190) * 26]; const [x1, y1] = p(92), [x2, y2] = p(F.shoulderX - 30); g.lineCap = 'butt'; for (const [w, f] of [[30, a], [23, b], [8, e]]) { g.strokeStyle = f; g.lineWidth = w; g.beginPath(); g.moveTo(x1 + (w === 30 ? -m * 3 : 0), y1); g.lineTo(x2, y2); g.stroke(); } boton(g, x1 + m * 10, y1 + 1, '#e3b341', 5); }
    else if (tipo === 'greca') { g.save(); linea(20); g.lineTo(x(264), -20); g.lineTo(A[0], -20); g.clip(); R(g, a, 0, -10, 512, 120); g.fillStyle = b; for (let q = 54; q < 270; q += 24) { const y = 2 + ((q - 56) / 208) * F.shoulderY * 0.9, X0 = x(q); for (const [p, o, w, h] of [[0, 14, 22, 4], [18, 0, 4, 16], [6, 0, 14, 4], [6, 0, 4, 9], [6, 6, 8, 4]]) g.fillRect(m > 0 ? X0 + p : X0 - p - w, y + o, w, h); } g.restore(); raya(2.4, b, 20); }
    g.restore();
    if (['cinta', 'doble', 'trio'].includes(tipo)) seam(g, () => { g.moveTo(A[0], A[1] + 15); g.quadraticCurveTo(x(170), 29, Z[0], Z[1] + 15); }, b, false);
  }
}
export function costados(g, c, H) {
  const k = c.kit, [tipo, a, b, e] = k.costado, W = 512;
  for (const m of [0, 1]) {
    g.save(); if (m) { g.translate(W, 0); g.scale(-1, 1); }
    const borde = () => { g.moveTo(-2, 150); g.bezierCurveTo(30, 230, 26, 380, 44, H + 2); }, zona = () => { g.beginPath(); borde(); g.lineTo(-2, H + 2); g.closePath(); };
    if (tipo === 'malla') { zona(); g.fillStyle = a; g.fill(); seam(g, borde, b); }
    else if (tipo === 'vivo') { g.lineWidth = 6; g.strokeStyle = a; g.beginPath(); borde(); g.stroke(); if (b) { g.lineWidth = 1.8; g.strokeStyle = b; g.stroke(); } seam(g, borde, k.vivo, false); }
    else if (tipo === 'aros') { zona(); g.save(); g.clip(); for (let y = 150, i = 0; y < H; y += 13, i++) R(g, [a, b, e][i % 3], -2, y, 60, 13.5); g.restore(); seam(g, borde, b); }
    else if (tipo === 'triangulos') { for (let i = 0; i < 9; i++) { const y = H - 30 - i * 38; poli(g, [a, b, e][i % 3], [[-2, y + 26], [-2, y - 20], [40 - i * 3, y + 3]]); } }
    else if (tipo === 'tartan') { zona(); g.save(); g.clip(); tartan(g, -2, 140, 60, H, k.tartan, 30); g.restore(); seam(g, borde, b); }
    else if (tipo === 'bajo') { const f = () => { g.moveTo(-2, 300); g.quadraticCurveTo(20, H - 80, 190, H + 2); }; g.beginPath(); f(); g.lineTo(-2, H + 2); g.closePath(); g.fillStyle = a; g.fill(); g.strokeStyle = b; g.lineWidth = 5; g.beginPath(); f(); g.stroke(); seam(g, f, b); }
    g.restore();
  }
}
export function bajo(g, c, H) {   // remate de abajo
  const k = c.kit, [tipo, a, b] = k.bajo || ['recto'], W = 512;
  if (tipo === 'franja') { R(g, a, 0, H - 26, W, 26); R(g, b, 0, H - 30, W, 4); rib(g, 0, H - 26, W, 26); return; }
  if (tipo === 'curvo') { const f = () => { g.moveTo(0, H - 54); g.bezierCurveTo(90, H - 22, 160, H - 13, 256, H - 13); g.bezierCurveTo(352, H - 13, 422, H - 22, 512, H - 54); }; seam(g, f, k.vivo); return; }
  if (tipo === 'abertura') for (const m of [0, 1]) { const x = m ? W - 46 : 46; poli(g, a, [[x - 7, H], [x, H - 52], [x + 7, H]]); seam(g, () => { g.moveTo(x - 9, H); g.lineTo(x, H - 58); g.lineTo(x + 9, H); }, b, false); }
  seam(g, () => { g.moveTo(0, H - 15); g.lineTo(W, H - 15); }, k.vivo); R(g, 'rgba(0,0,0,.09)', 0, H - 13, W, 13);
}
export function manga(g, c, W, H) {   // por el centro de la manga pasa el hombro; el puño va abajo
  const k = c.kit, [ht, ha, hb, he] = k.hombro, [tipo, a, b, e] = k.puno;
  if (ht === 'cinta') { R(g, ha, W / 2 - 15, 0, 30, H); R(g, hb, W / 2 - 5, 0, 10, H); }
  else if (ht === 'vivo') R(g, ha, W / 2 - 3.5, 0, 7, H);
  else if (ht === 'doble') { R(g, ha, W / 2 - 14, 0, 28, H); R(g, k.sleeve === ha ? hb : k.sleeve, W / 2 - 9, 0, 18, H); R(g, hb, W / 2 - 1.5, 0, 3, H); }
  else if (ht === 'trio') { for (const [w, f] of [[36, ha], [24, hb], [12, he]]) R(g, f, W / 2 - w / 2, 0, w, H); }
  else if (ht === 'puntos') { g.fillStyle = ha; for (let y = 6; y < H - 40; y += 11) for (const [x, r] of [[0, 3.5], [11, 2.5], [-11, 2.5], [21, 1.5], [-21, 1.5]]) { g.beginPath(); g.arc(W / 2 + x, y, r * (1 - y / H / 1.4), 0, TAU); g.fill(); } }
  else if (ht === 'zigzag') { for (let i = 0; i < 8; i++) { poli(g, i % 2 ? ha : hb, [[W / 2 - 22, i * 14], [W / 2 + 22, i * 14], [W / 2, i * 14 + 24]]); } }
  else if (ht === 'damero') { damas(g, W / 2 - 26, 0, 52, 78, 13, ha, hb); g.strokeStyle = he; g.lineWidth = 2.4; g.strokeRect(W / 2 - 26, -4, 52, 82); }
  else if (ht === 'tartan') { tartan(g, W / 2 - 24, 0, 48, H, k.tartan, 26); R(g, hb, W / 2 - 26, 0, 2.4, H); R(g, hb, W / 2 + 24, 0, 2.4, H); }
  else if (ht === 'lana') { R(g, ha, 0, 0, W, 60); for (let x = 0; x < W + 30; x += 52) { copo(g, x, 26, 4.4, hb); R(g, he, x + 24, 24, 4.4, 4.4); } R(g, hb, 0, 57, W, 6); }
  else if (ht === 'canesu') { R(g, ha, 0, 0, W, 34); seam(g, () => { g.moveTo(0, 34); g.lineTo(W, 34); }, hb); }
  else if (ht === 'greca') { R(g, ha, W / 2 - 22, 0, 44, H); g.fillStyle = hb; for (let y = 2; y < H - 30; y += 24) for (const [p, o, w, h] of [[14, 0, 4, 22], [0, 18, 16, 4], [0, 6, 4, 14], [0, 6, 9, 4], [6, 6, 4, 8]]) for (const s of [1, -1]) g.fillRect(s > 0 ? W / 2 + p : W / 2 - p - w, y + o, w, h); }
  const y = H - 32;
  if (tipo === 'canale') { R(g, b, 0, y - 4, W, 36); R(g, a, 0, y, W, 32); rib(g, 0, y, W, 32); }
  else if (tipo === 'fino') { R(g, a, 0, H - 17, W, 17); if (b) R(g, b, 0, H - 21, W, 4); }
  else if (tipo === 'doble') { R(g, a, 0, y - 14, W, 46); R(g, b, 0, y + 6, W, 14); rib(g, 0, y - 14, W, 46, true, 0.08); }
  else if (tipo === 'vuelta') { sombra(g, () => R(g, a, 0, y - 12, W, 44), 0.4, 6, -2); R(g, b, 0, y - 6, W, 3.4); R(g, 'rgba(0,0,0,.12)', 0, H - 5, W, 5); seam(g, () => { g.moveTo(0, y + 22); g.lineTo(W, y + 22); }, b); }
  else if (tipo === 'zigzag') { R(g, a, 0, y - 4, W, 36); zigzag(g, 0, y - 1, W, 28, 11, b); }
  else if (tipo === 'damero') { damas(g, 0, y - 3, W, 35, 11.7, a, b); R(g, e, 0, y - 6, W, 4); }
  else if (tipo === 'tartan') { tartan(g, 0, y - 6, W, 38, k.tartan, 24); R(g, b, 0, y - 9, W, 3.4); }
  else if (tipo === 'lana') punto2(g, 0, y - 18, W, 3.9, a, b);
  else if (tipo === 'trio') { R(g, a, 0, y - 6, W, 13); R(g, b, 0, y + 7, W, 13); R(g, e, 0, y + 20, W, 13); }
  else if (tipo === 'azulejo') { R(g, a, 0, y - 10, W, 42); g.strokeStyle = b; g.lineWidth = 2.2; for (let x = 13; x < W; x += 26) for (const r of [0, Math.PI / 4]) { g.save(); g.translate(x, y + 11); g.rotate(r); g.strokeRect(-9, -9, 18, 18); g.restore(); } }
  seam(g, () => { g.moveTo(0, tipo === 'fino' ? H - 21 : y - (['doble', 'vuelta', 'lana'].includes(tipo) ? 14 : 5)); g.lineTo(W, tipo === 'fino' ? H - 21 : y - (['doble', 'vuelta', 'lana'].includes(tipo) ? 14 : 5)); }, k.vivo);
}

// ---------- marcas de mentira: una por país ---------------------------------------------
// Dibujos en una caja de 24. `t` = trazo en vez de relleno
const MARCA = {
  luna: { d: 'M16 2A10 10 0 1 0 22 16A8.5 8.5 0 0 1 16 2ZM4 1h7v2L7 7h4v2H4V7l4-4H4Z' }, remolino: { t: 1, d: 'M12 12c0-2 3-2 3 .6 0 3.600-6.600 3.400-6.600-1C8.400 6 18 5.400 18.600 12.400 19 20 6.500 21 4.500 13 3 6 8 2.500 13 2.400' }, chancla: { d: 'M12 1c4.500 0 6 3.500 5.500 8-.4 3.500-1.200 4.500-1 7.500.2 4-1.500 6.500-4.500 6.500s-4.700-2.500-4.500-6.500c.2-3-.6-4-1-7.500C6 4.500 7.500 1 12 1Zm0 4.500L7.600 11l1.600 1L12 8.600l2.800 3.400 1.600-1Z' },
  megafono: { d: 'M2 9v6h4l10 6V3L6 9ZM18 8.500v7a4 4 0 0 0 0-7ZM6 16h3l1.500 6H7.500Z' }, vela: { d: 'M11 1v15H3ZM13 5c4 3 7 7 7.500 11H13ZM1 18h22l-3.500 5h-15Z' }, cola: { d: 'M4 4a2.200 2.200 0 1 1 .01 0ZM1.500 8h5v7H6v8H2v-8h-.5ZM12 4a2.200 2.200 0 1 1 .01 0ZM9.500 8h5v7H14v8h-4v-8h-.5ZM20 4a2.200 2.200 0 1 1 .01 0ZM17.500 8h5v7H22v8h-4v-8h-.5Z' },
  reloj: { t: 1, d: 'M12 2a10 10 0 1 0 .01 0ZM12 6v6l4.500 2.500' }, corazon: { d: 'M12 22C2 14 1 9.500 2.500 6 4.500 2 10 2 12 6.500 14 2 19.500 2 21.500 6 23 9.500 22 14 12 22Z' }, bici: { t: 1, d: 'M5.500 12a4.500 4.500 0 1 0 .01 0ZM18.500 12a4.500 4.500 0 1 0 .01 0ZM5.500 16.500L9.500 8h7l2 8.500M9.500 8l3 8.500h-7M12.500 16.500L16.500 8M7.500 8H11M16.500 8V5.500H19' },
  corbata: { d: 'M8 1h8l-2 5 4 12-6 5-6-5 4-12Z' }, garra: { d: 'M5 2c3 6 3 13-1 20C2 15 2 8 5 2ZM12 1c3 7 3 15-1 22-2-8-2-15 1-22ZM19 2c3 6 3 13-1 20-2-7-2-14 1-20Z' }, chile: { d: 'M15 1c1 2 1 3-.5 4.500C20 6 21 11 18 16c-3 4.500-9 7-16 6 7-1.500 9-5 9.500-9C12 9 12 7 13 5.500 14 4 14.500 3 13.500 1.500Z' }, reverencia: { d: 'M5 9a3 3 0 1 1 .01 0ZM9 7.500C15 6 20 9 20 14v9h-4v-8c-3 0-6-1-8-4l-3 4-2-1.500Z' }, flechas: { d: 'M1 3h5l7 9-7 9H1l7-9ZM11 3h5l7 9-7 9h-5l7-9Z' },
  cafe: { d: 'M3 9h14v7c0 4-3 6-7 6s-7-2-7-6ZM18 10c5-1 6 7 0 7v-2c3 0 3-3.500 0-3ZM6 7c-2-2 2-3 0-6 4 2 1 4 2 6ZM11 7c-2-2 2-3 0-6 4 2 1 4 2 6Z' }, cardo: { d: 'M12 10c5 0 6 3 6 6s-3 6-6 6-6-3-6-6 1-6 6-6ZM5 1l4 5 1-5 2 5 2-5 1 5 4-5-2 9c-3-2-7-2-10 0Z' }, candela: { d: 'M12 1c4 4 3.500 7 0 8-3.500-1-4-4 0-8ZM8 11h8v12H8ZM3 21h4v2H3ZM17 21h4v2h-4Z' }, rayo: { d: 'M14 1L4 14h6l-2 9L20 9h-7Z' }, silbato: { d: 'M2 6h20v5h-6a7 7 0 1 1-13-2ZM9 11a3 3 0 1 0 .01 0Z' },
};
const paths = {};
export function marca(g, c, x, y, r, col, conNombre = true) {
  const [nombre, icono] = c.kit.marca, m = MARCA[icono]; g.save(); g.translate(x, y); g.save(); g.scale(r / 12, r / 12); g.translate(-12, -12); g.fillStyle = g.strokeStyle = col; const p = (paths[icono] ||= new Path2D(m.d)); if (m.t) { g.lineWidth = 2.3; g.lineCap = g.lineJoin = 'round'; g.stroke(p); } else g.fill(p, 'evenodd'); g.restore(); if (conNombre) rotulo(g, c, nombre.toUpperCase(), 0, r + 15, 10, 70, col); g.restore();
}

// ---------- parches de la manga izquierda ------------------------------------------------
export function parche(g, c, x, y, r) {
  const [forma, l1, l2, fondo, tint, borde] = c.kit.parche, b = borde || tint; g.save(); g.translate(x, y); g.lineJoin = 'round'; g.beginPath();
  if (forma === 'redondo') g.arc(0, 0, r, 0, TAU); else if (forma === 'hex') for (let i = 0; i < 6; i++) g.lineTo(Math.sin((i * TAU) / 6) * r * 1.06, -Math.cos((i * TAU) / 6) * r * 1.06);
  else if (forma === 'escudo') { g.moveTo(-r, -r * 0.85); g.quadraticCurveTo(0, -r * 1.15, r, -r * 0.85); g.bezierCurveTo(r * 1.05, r * 0.4, r * 0.6, r * 0.8, 0, r * 1.1); g.bezierCurveTo(-r * 0.6, r * 0.8, -r * 1.05, r * 0.4, -r, -r * 0.85); } else if (forma === 'rombo') { g.moveTo(0, -r * 1.2); g.lineTo(r * 1.25, 0); g.lineTo(0, r * 1.2); g.lineTo(-r * 1.25, 0); } else if (forma === 'pildora') g.roundRect(-r * 1.2, -r * 0.62, r * 2.4, r * 1.24, r * 0.62);
  else if (forma === 'estrella') { star(g, 0, 0, r * 1.22, 0.8, -Math.PI / 2, 8); } else if (forma === 'sello') star(g, 0, 0, r * 1.14, 0.9, 0, 18); else if (forma === 'claqueta') g.rect(-r * 1.05, -r * 0.55, r * 2.1, r * 1.35); else g.roundRect(-r, -r, r * 2, r * 2, r * 0.16);
  g.closePath(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 4; g.shadowOffsetY = 2; g.fillStyle = fondo; g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = b; g.lineWidth = 3; g.stroke(); g.save(); g.scale(0.9, 0.9); g.setLineDash([3, 2]); g.lineWidth = 1; g.strokeStyle = alpha(b, 0.7); g.stroke(); g.restore();
  if (forma === 'claqueta') { g.save(); g.rotate(-0.12); R(g, tint, -r * 1.05, -r * 0.92, r * 2.1, r * 0.3); for (let i = 0; i < 5; i++) poli(g, fondo, [[-r * 0.95 + i * r * 0.44, -r * 0.92], [-r * 0.75 + i * r * 0.44, -r * 0.92], [-r * 0.9 + i * r * 0.44, -r * 0.62], [-r * 1.1 + i * r * 0.44, -r * 0.62]]); g.restore(); }
  const dy = forma === 'claqueta' ? r * 0.16 : forma === 'escudo' ? -r * 0.08 : 0, w = r * (forma === 'rombo' ? 1.3 : forma === 'pildora' ? 1.95 : 1.62), grande = Math.min(r * 0.52, r * 2.6 / Math.max(l1.length, 4));
  if (l2) { rotulo(g, c, l1, 0, dy - r * 0.03, grande, w, tint); rotulo(g, c, l2, 0, dy + r * 0.38, Math.min(r * 0.3, r * 2.1 / l2.length), w * 0.96, tint); } else rotulo(g, c, l1, 0, dy + grande / 2, grande, w, tint); g.restore();
}

// ---------- pantalón y medias ------------------------------------------------------------
export function pantalon(g, c, back, W, H) {
  const k = c.kit, [col, trim, edge, tipo] = k.shorts, ojo = luma(col) > 0.5 ? '#1a1d2b' : '#f0f2f7';
  for (const m of [0, 1]) {
    g.save(); if (m) { g.translate(W, 0); g.scale(-1, 1); }
    const v = () => { g.moveTo(11, 26); g.quadraticCurveTo(12, 150, 30, H); };
    if (tipo === 'panel') { g.fillStyle = trim; g.beginPath(); v(); g.lineTo(-1, H); g.lineTo(-1, 26); g.fill(); seam(g, v, edge); }
    else if (tipo === 'vivo') { g.strokeStyle = trim; g.lineWidth = 5; g.beginPath(); v(); g.stroke(); seam(g, v, edge, false); }
    else if (tipo === 'doble') for (const [o, f] of [[0, trim], [12, edge]]) { g.save(); g.translate(o, 0); g.strokeStyle = f; g.lineWidth = 5; g.beginPath(); v(); g.stroke(); g.restore(); }
    else if (tipo === 'bajo') { R(g, trim, 0, H - 38, W / 2, 38); R(g, edge, 0, H - 43, W / 2, 5); }
    else if (tipo === 'diagonal') { poli(g, trim, [[-1, H - 118], [74, H + 1], [-1, H + 1]]); poli(g, edge, [[-1, H - 130], [-1, H - 121], [76, H + 1], [82, H + 1]]); }
    else if (tipo === 'damero') { damas(g, 0, 26, 28, H, 14, col, trim); seam(g, () => { g.moveTo(28, 26); g.lineTo(28, H); }, edge, false); }
    else if (tipo === 'zigzag') { for (let y = 30, i = 0; y < H; y += 22, i++) poli(g, i % 2 ? trim : edge, [[-1, y], [-1, y + 22], [22, y + 11]]); }
    else if (tipo === 'tartan') { g.save(); g.beginPath(); v(); g.lineTo(-1, H); g.lineTo(-1, 26); g.clip(); tartan(g, -1, 20, 40, H, k.tartan, 24); g.restore(); seam(g, v, edge); }
    else if (tipo === 'trio') for (const [i, f] of [[0, trim], [1, edge], [2, k.socks[0]]]) R(g, f, 0, H - 58 + i * 11, W / 2, 11);
    else if (tipo === 'abertura') { poli(g, trim, [[-1, H - 76], [22, H + 1], [-1, H + 1]]); g.strokeStyle = edge; g.lineWidth = 3; g.beginPath(); g.moveTo(-1, H - 80); g.lineTo(24, H + 1); g.stroke(); }
    else if (tipo === 'lana') punto2(g, 0, H - 60, W / 2 + 1, 3.6, trim, edge);
    g.restore();
  }
  R(g, mix(col, '#000000', 0.1), 0, 0, W, 26); rib(g, 0, 0, W, 26); seam(g, () => { g.moveTo(0, 26); g.lineTo(W, 26); }, edge); seam(g, () => { g.moveTo(W / 2, 26); g.lineTo(W / 2, H); }, edge, false); if (!['bajo', 'lana'].includes(tipo)) seam(g, () => { g.moveTo(0, H - 12); g.lineTo(W, H - 12); }, edge);
  if (!back) { g.strokeStyle = k.cordon || ojo; g.lineWidth = 2.8; g.lineCap = 'round'; for (const m of [-1, 1]) { g.beginPath(); g.moveTo(W / 2 + m * 4, 14); g.bezierCurveTo(W / 2 + m * 9, 40, W / 2 + m * 5, 52, W / 2 + m * 12, 76); g.stroke(); } }
  else rotulo(g, c, k.culo, W / 2, 48, 10.5, 170, tinta(col, k.num.c, '#14161f', '#f5f6fa'));
}
export function medias(g, c, W, H) {
  const k = c.kit, [col, trim, edge, tipo] = k.socks; R(g, col, 0, 0, W, H);
  if (tipo === 'vuelta') { R(g, trim, 0, 0, W, 40); R(g, edge, 0, 30, W, 4); R(g, 'rgba(0,0,0,.2)', 0, 40, W, 2.6); }
  else if (tipo === 'aros') for (let y = 6; y < 150; y += 30) R(g, y % 60 === 6 ? trim : edge, 0, y, W, 13);
  else if (tipo === 'raya') { R(g, trim, 0, 0, W, 12); for (const x of [32, 96, 160, 224]) R(g, trim, x - 6, 12, 12, H); R(g, edge, 0, 12, W, 3); }
  else if (tipo === 'rombos') { for (let y = 30; y < H + 20; y += 38) for (let x = 0; x <= W; x += 32) { poli(g, (x / 32) % 2 ? trim : alpha(edge, 0.85), [[x, y - 19], [x + 16, y], [x, y + 19], [x - 16, y]]); } g.strokeStyle = alpha('#ffffff', 0.7); g.lineWidth = 1.1; g.setLineDash([3, 3]); for (let x = -W; x < W * 2; x += 32) { g.beginPath(); g.moveTo(x, 11); g.lineTo(x + 152, 192); g.moveTo(x, 11); g.lineTo(x - 152, 192); g.stroke(); } g.setLineDash([]); R(g, trim, 0, 0, W, 14); }
  else if (tipo === 'damero') { damas(g, 0, 0, W, 32, 16, trim, '#ffffff'); R(g, edge, 0, 32, W, 4); }
  else if (tipo === 'degradado') { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, trim); q.addColorStop(0.25, trim); q.addColorStop(0.8, col); g.fillStyle = q; g.fillRect(0, 0, W, H); R(g, edge, 0, 0, W, 7); }
  else if (tipo === 'lana') { punto2(g, 0, 0, W, 4, trim, edge); punto2(g, 0, 100, W, 3, col, edge); }
  else if (tipo === 'tartan') { tartan(g, 0, 0, W, 34, k.tartan, 32); R(g, edge, 0, 34, W, 3); }
  else if (tipo === 'zigzag') { R(g, trim, 0, 0, W, 38); zigzag(g, 0, 5, W, 28, 8, edge); }
  else if (tipo === 'trio') { R(g, trim, 0, 0, W, 14); R(g, edge, 0, 14, W, 14); }
  else if (tipo === 'fina') { R(g, trim, 0, 0, W, 6); R(g, trim, 0, 14, W, 2); R(g, edge, 0, 20, W, 2); }
  else if (tipo === 'azulejo') { R(g, trim, 0, 0, W, 36); g.strokeStyle = edge; g.lineWidth = 2; for (let x = 16; x < W; x += 32) for (const r of [0, Math.PI / 4]) { g.save(); g.translate(x, 18); g.rotate(r); g.strokeRect(-10, -10, 20, 20); g.restore(); } }
  for (const x of [64, 192]) {   // sobre dibujos movidos, el código va en su propia chapa para que se lea
    const y = ['lana', 'aros', 'rombos'].includes(tipo) ? 96 : 78, chapa = ['aros', 'rombos'].includes(tipo); if (chapa) { g.fillStyle = col; g.strokeStyle = edge === col ? trim : edge; g.lineWidth = 2.4; g.beginPath(); g.roundRect(x - 35, y - 27, 70, 34, 9); g.fill(); g.stroke(); }
    rotulo(g, c, k.media || c.tv, x, y, 20, tipo === 'raya' ? 44 : 60, tinta(col, edge === col ? trim : edge));
  }
  rib(g, 0, 0, W, H, true, 0.16); R(g, 'rgba(0,0,0,.12)', 0, H - 40, W, 40); rib(g, 0, H - 46, W, 5, false, 0.2);
}
const BOTA = {
  ola(g, a) { g.fillStyle = a; g.beginPath(); g.moveTo(0, 118); g.bezierCurveTo(70, 60, 120, 150, 256, 84); g.lineTo(256, 112); g.bezierCurveTo(130, 176, 80, 90, 0, 144); g.fill(); }, rayo(g, a) { for (const x of [-20, 108, 236]) poli(g, a, [[x + 50, 30], [x + 10, 110], [x + 40, 104], [x + 18, 168], [x + 82, 84], [x + 52, 90], [x + 80, 30]]); },
  bandas(g, a) { for (let x = -30; x < 260; x += 64) poli(g, a, [[x, 168], [x + 40, 44], [x + 62, 44], [x + 22, 168]]); }, puntos(g, a) { g.fillStyle = a; for (let y = 40, j = 0; y < 172; y += 15, j++) for (let x = (j % 2) * 9; x < 260; x += 18) { g.beginPath(); g.arc(x, y, 1.5 + (y - 30) * 0.032, 0, TAU); g.fill(); } },
  llama(g, a, b) { for (const [h, f, u] of [[118, a, 42], [70, b, 32]]) { g.fillStyle = f; g.beginPath(); g.moveTo(0, 172); for (let x = 0, i = 0; x < 256; x += u, i++) { const t = 172 - h * (0.6 + 0.4 * ((i * 5) % 3) * 0.5); g.quadraticCurveTo(x + 4, t + 24, x + u / 2, t); g.quadraticCurveTo(x + u * 0.6, t + 30, x + u, 150); } g.lineTo(256, 172); g.fill(); } }, bicolor(g, a) { R(g, a, 0, 96, 256, 80); }, damero(g, a) { g.fillStyle = a; for (let j = 0; j < 5; j++) for (let i = j % 2; i < 16; i += 2) g.fillRect(i * 16, 90 + j * 16, 16, 16); },
};
export function botas(g, c, W, H) {
  const [b, tipo, otro] = [].concat(c.kit.boots), dk = luma(b) > 0.5 ? '#14161f' : '#f3f4f8'; R(g, b, 0, 0, W, H); (BOTA[tipo] || BOTA.ola)(g, otro || dk, '#ffd23c'); g.strokeStyle = alpha(dk, 0.18); g.lineWidth = 1.2; for (let i = -10; i < 30; i++) { g.beginPath(); g.moveTo(i * 13, 0); g.lineTo(i * 13 + 60, 84); g.stroke(); }
  for (let i = 0; i < 6; i++) R(g, '#e8eaf0', 100, 12 + i * 11, 56, 3.6); R(g, mix(b, '#000000', 0.55), 0, H - 22, W, 22); const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
}
// Etiqueta del bajo: cada una con su forma y su talla
export function etiqueta(g, c, x, y, bandera) {
  const [forma, l1, l2] = c.kit.etiqueta, k = c.kit, osc = luma(k.base) > 0.5 ? '#10152c' : '#f3f1ea', cl = osc === '#10152c' ? '#ffffff' : '#10152c'; g.save(); g.translate(x, y); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 3; g.shadowOffsetY = 1;
  const w = forma === 'larga' ? 92 : forma === 'alta' ? 42 : 76, h = forma === 'larga' ? 21 : forma === 'alta' ? 50 : 31; g.fillStyle = osc; g.beginPath(); if (forma === 'redonda') g.roundRect(0, 0, w, h, h / 2); else if (forma === 'pico') { g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w - 9, h / 2); g.lineTo(w, h); g.lineTo(0, h); } else g.rect(0, 0, w, h); g.fill(); g.shadowColor = 'transparent';
  if (forma === 'alta') { g.drawImage(bandera, 6, 5, 30, 20); rotulo(g, c, l1, 21, 36, 7, 36, cl); rotulo(g, c, l2, 21, 46, 6, 36, '#d9a93c'); } else if (forma === 'larga') { g.drawImage(bandera, 4, 4, 19.5, 13); rotulo(g, c, l1 + ' ' + l2, 57, 14, 7, 62, cl); } else { const o = forma === 'redonda' ? 5 : 0; g.drawImage(bandera, 5 + o, 6.5, 24, 16); rotulo(g, c, l1, 50, 14.5, 7, 36, cl); rotulo(g, c, l2, 50, 25, 6.4, 36, '#d9a93c'); } g.restore();
}
