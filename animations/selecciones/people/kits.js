// Pintor de equipaciones: una camiseta entera en un lienzo (atlas del CONTRACT: delante, detrás, mangas, pantalón, medias, botas).
// La tela de cada país se pinta una vez y se guarda; por jugador solo se estampan nombre, dorsal y brazalete.
// Reparto: countries.js = la ficha de cada selección · tela.js = dibujos y tejidos · corte.js = patrones · letra.js = tipografías y vinilo
import { star, flagCanvas } from './countries.js';
import { TAU, FIT, PAT, mk, rgb, alpha, mix, luma, seam, rib, lay, tiles } from './tela.js';
import { FONT, font, cargaLetras, print, rotulo, arcText, tinta, sueltaLienzo } from './letra.js';
import { cuello, hombros, costados, bajo, manga, pantalon, medias, botas, marca, parche, etiqueta } from './corte.js';

export { FONT, font, FIT };
let cargando = null, escudos = null;
// Letras y escudos. Espera a esto antes de pintar camisetas, rótulos o pantallas
export function loadFont() {
  return (cargando ||= Promise.all([cargaLetras(), new Promise((ok) => { const m = new Image(); m.onload = () => { escudos = m; ok(); }; m.onerror = ok; m.src = new URL('../assets/escudos.webp', import.meta.url).href; })]).catch(() => null));
}

// ---------- escudos ---------------------------------------------------------------
const CASILLA = 384;   // assets/escudos.webp: 5 columnas, en el orden de COUNTRIES y al final el árbitro
// Escudo centrado en (x, y); s = alto del escudo sin contar las estrellas
export function paintCrest(g, country, x, y, s) {
  g.save(); g.translate(x, y); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = s * 0.04; g.shadowOffsetY = s * 0.015;
  if (escudos) { g.imageSmoothingQuality = 'high'; g.drawImage(escudos, (country.crest % 5) * CASILLA, Math.floor(country.crest / 5) * CASILLA, CASILLA, CASILLA, -s / 2, -s / 2, s, s); }
  else { g.beginPath(); g.arc(0, 0, s * 0.46, 0, TAU); g.save(); g.clip(); country.flag(g, -s * 0.7, -s * 0.46, s * 1.4, s * 0.92); g.restore(); g.strokeStyle = '#e8c566'; g.lineWidth = s * 0.04; g.stroke(); }
  const n = country.stars || 0; for (let i = 0; i < n; i++) { const r = s * (n > 4 ? 0.072 : 0.082), d = r * 2.25, k = i - (n - 1) / 2; star(g, k * d, -s * 0.61 + Math.abs(k) * r * 0.42, r); g.fillStyle = '#e9bf4e'; g.strokeStyle = 'rgba(70,40,0,.55)'; g.lineWidth = r * 0.22; g.stroke(); g.fill(); }
  g.restore();
}
const crests = new Map();
export function crestCanvas(country, px = 256) { const k = country.id + px; if (crests.has(k)) return crests.get(k); const c = mk(px); paintCrest(c.getContext('2d'), country, px / 2, px * 0.575, px * 0.8); if (escudos) crests.set(k, c); return c; }

// Balón con estrella: la marca de la casa. Sale en los rótulos, las pantallas y el parche del torneo
export function paintMark(g, x, y, r, c = '#fff', bg = null) {
  g.save(); g.translate(x, y); if (bg) { g.fillStyle = bg; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); } g.strokeStyle = g.fillStyle = c; g.lineWidth = r * 0.14; g.beginPath(); g.arc(0, 0, r * 0.9, 0, TAU); g.stroke();
  star(g, 0, 0, r * 0.5, 0.44); g.fill(); g.lineWidth = r * 0.12; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * TAU) / 5; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5); g.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86); g.stroke(); } g.restore();
}
export function paintBadge(g, x, y, r) {   // parche de la manga: MUNDIAL DE PACHANGAS 2026
  g.save(); g.translate(x, y); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = r * 0.08; g.shadowOffsetY = r * 0.03; g.fillStyle = '#e8c566'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.shadowColor = 'transparent';
  const q = g.createRadialGradient(-r * 0.3, -r * 0.4, 0, 0, 0, r); q.addColorStop(0, '#2a3f9e'); q.addColorStop(1, '#0a1136'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r * 0.95, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(232,197,102,.9)'; g.lineWidth = r * 0.025; g.beginPath(); g.arc(0, 0, r * 0.67, 0, TAU); g.stroke(); g.fillStyle = '#fff'; arcText(g, 'MUNDIAL DE PACHANGAS', 0, 0, r * 0.81, font(r * 0.205, 800), { track: r * 0.012 }); g.fillStyle = '#e8c566'; arcText(g, '★ JUEGA LIMPIO, O LO INTENTA ★', 0, 0, r * 0.81, font(r * 0.115, 600), { from: Math.PI / 2, flip: true });
  paintMark(g, 0, -r * 0.17, r * 0.34, '#e8c566'); g.fillStyle = '#fff'; g.font = font(r * 0.34, 900, 'condensed'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('2026', 0, r * 0.39); g.restore();
}

// ---------- prendas ---------------------------------------------------------------
const zona = (g, x, y, w, h, f) => { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(); g.restore(); };
const tejido = (g, c, x, y, w, h, s) => { lay(g, 'mancha', x, y, w, h, s); lay(g, c.kit.tela, x, y, w, h, s); };
function torso(g, c, back, s) {
  const k = c.kit, W = 512, H = 576, X = back ? 512 : 0, F = FIT, centro = k.escudo === 'centro';
  zona(g, X, 0, W, H, () => {
    g.fillStyle = k.base; g.fillRect(0, 0, W, H); g.save(); PAT[k.pat](g, k, W, H, back ? 'back' : 'front'); g.restore();
    costados(g, c, H); hombros(g, c, back); bajo(g, c, H); cuello(g, c, back);
    if (back) return rotulo(g, c, c.neck, F.cx, F.neckBack + (k.hombro[0] === 'canesu' ? 52 : 46), 13, 200, tinta(['canesu', 'lana'].includes(k.hombro[0]) ? k.hombro[1] : k.base, k.num.c));
    const cy = F.crestY - (k.pat === 'chevron' ? 26 : 0), col = tinta(k.base, k.num.c);
    if (centro) { paintCrest(g, c, F.cx, cy + 36, 92); marca(g, c, F.cx - F.crestX - 8, cy - 18, 15, col); }
    else {
      const mx = F.cx - F.crestX - (k.collar[0] === 'kimono' ? 36 : 0), my = cy - 6; paintCrest(g, c, F.cx + F.crestX, cy, 84);
      if (k.pat === 'checks') { g.fillStyle = k.base; g.beginPath(); g.roundRect(mx - 40, my - 25, 80, 62, 8); g.fill(); }   // sobre el damero, la marca necesita fondo
      marca(g, c, mx, my, 15, k.pat === 'nordic' ? '#ffffff' : col);
    }
    etiqueta(g, c, 100, H - (k.bajo?.[0] === 'franja' ? 92 : 72), flagCanvas(c, 96, 64));
  });
  tejido(g, c, X, 0, W, H, s);
  if (k.costado[0] === 'malla') for (const m of [0, 1]) lay(g, 'malla', X, 0, W, H, s, () => { const q = (v) => (m ? X + W - v : X + v); g.beginPath(); g.moveTo(q(0), 170); g.bezierCurveTo(q(26), 240, q(22), 380, q(40), H - 18); g.lineTo(q(0), H - 18); g.closePath(); });
}
function brazo(g, c, left, s) {
  const k = c.kit, X = left ? 256 : 0, Y = 576, W = 256, H = 256;
  zona(g, X, Y, W, H, () => { g.fillStyle = k.sleeve; g.fillRect(0, 0, W, H); if (k.sleeve === k.base) { g.save(); PAT[k.pat](g, k, W, H, 'sleeve'); g.restore(); } manga(g, c, W, H); });
  tejido(g, c, X, Y, W, H, s); if (left) parche(g, c, X + 128, Y + 138, 38); else paintBadge(g, X + 128, Y + 138, 43);
}
const EN_CORTO = ['plain', 'waves', 'gallic', 'laurel', 'canales', 'aztec', 'saltire'];   // dibujos que siguen en el pantalón cuando es del mismo color
function corto(g, c, back, s) {
  const k = c.kit, X = back ? 768 : 512, Y = 576, W = 256, H = 256;
  zona(g, X, Y, W, H, () => { g.fillStyle = k.shorts[0]; g.fillRect(0, 0, W, H); if (k.shorts[0] === k.base && EN_CORTO.includes(k.pat)) { g.save(); g.globalAlpha = 0.6; PAT[k.pat](g, k, W, H, 'sleeve'); g.restore(); } pantalon(g, c, back, W, H); if (!back) paintCrest(g, c, 66, 160, 50); });
  tejido(g, c, X, Y, W, H, s);
}
function piernas(g, c, s) {
  const Y = 832, H = 192; zona(g, 0, Y, 256, H, () => medias(g, c, 256, H)); lay(g, 'mancha', 0, Y, 256, H, s); lay(g, 'punto', 0, Y, 256, H, s); zona(g, 256, Y, 256, H, () => botas(g, c, 256, H));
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
  for (const b of [false, true]) { torso(g, country, b, s); brazo(g, country, b, s); corto(g, country, b, s); } piernas(g, country, s);
  bases.set(key, cv); return cv;
}
export const clearKitCache = () => { bases.clear(); tiles.clear(); crests.clear(); sueltaLienzo(); };

// El portero va de otro color (con el corte de su selección) y el árbitro, de negro
const KEEPER = [['#c8f031', '#14182b'], ['#ff5fa8', '#2a0f3a'], ['#7a4bff', '#efe9ff'], ['#19d3c5', '#062a35'], ['#ff8a1f', '#1a1320']];
const keepers = new Map(), DE_TINTA = ['plain', 'waves', 'roses', 'laurel', 'canales', 'rayos', 'plumas', 'butterfly', 'saltire', 'haze', 'gallic', 'aztec'];
export function keeperOf(c) {
  if (keepers.has(c.id)) return keepers.get(c.id);
  const far = (h) => { const a = rgb(h), b = rgb(c.kit.base); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }, [a, b] = [...KEEPER].sort((x, y) => far(y[0]) - far(x[0]))[c.id.charCodeAt(0) % 2], o = c.kit, w = '#ffffff';
  const tres = (q) => (q[0] === 'nada' ? q : [q[0], b, w, a]), k = { ...c, variant: 'gk', kit: { ...o, base: a, sleeve: a, vivo: b, vivoSisa: o.vivoSisa && b, pat: DE_TINTA.includes(o.pat) ? o.pat : 'plain', ink: mix(a, '#000000', 0.13), tartan: o.tartan && [b, a, w], collar: [o.collar[0], b, w, b], hombro: tres(o.hombro), costado: tres(o.costado), puno: tres(o.puno), bajo: o.bajo && tres(o.bajo),
    num: { c: b, borde: o.num.borde && w, fx: 'perf' }, shorts: [b, a, w, o.shorts[3]], socks: [a, b, w, o.socks[3]], boots: [b, [].concat(o.boots)[1], a] } }; keepers.set(c.id, k); return k;
}
export const REFEREE = { id: 'ref', name: 'Árbitro', tv: 'REF', stars: 0, led: ['#ffe14a', '#ffffff', '#14161f'], crest: 18, neck: 'YO NO HE SIDO', flag(g, x, y, w, h) { g.fillStyle = '#ffe14a'; g.fillRect(x, y, w, h); g.fillStyle = '#d3122e'; g.fillRect(x + w / 2, y, w / 2, h); },
  kit: { base: '#1b1d26', sleeve: '#1b1d26', vivo: '#ffe14a', pat: 'ref', ink: '#ffffff', tela: 'malla', collar: ['polo', '#1b1d26', '#ffe14a', '#0f1016'], manga: 'recta', hombro: ['cinta', '#0f1016', '#ffe14a'], costado: ['malla', '#0f1016', '#ffe14a'], puno: ['canale', '#0f1016', '#ffe14a'], num: { c: '#ffe14a' }, marca: ['Pitido', 'silbato'], parche: ['redondo', 'SIGA', 'SIGA', '#ffe14a', '#14161f', '#d3122e'], etiqueta: ['recta', 'TALLA', 'VAR'], shorts: ['#14161d', '#ffe14a', '#ffffff', 'vivo'], culo: 'NO HE VISTO NADA', socks: ['#14161d', '#ffe14a', '#ffffff', 'vuelta'], boots: ['#14161d', 'bandas', '#ffe14a'] } };

// Pinta la equipación de un jugador. `ctx` = contexto 2D de un lienzo de size×size
const ARCO = { ar: 620, mx: 520, uy: 760, en: 620, co: 560, no: 700, br: 640 };
export function paintKit(ctx, country, { name = '', number = '', captain = false, keeper = false } = {}, size = 1024) {
  const c = keeper ? keeperOf(country) : country, s = size / 1024, k = c.kit, F = FIT, num = String(number);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(baseKit(c, size), 0, 0); ctx.setTransform(s, 0, 0, s, 0, 0);
  const X = 512 + F.cx, arc = ARCO[c.id] || 0;
  if (name) print(ctx, s, c, name, X, F.nameY + (arc ? 7 : 15), 36, { c: k.num.c, borde: k.num.borde }, { maxW: 276, arc, track: 2, box: [512, 60, 512, 104], fx: false, min: 0.62 });
  if (num) {
    print(ctx, s, c, num, X, F.numTop + F.numH, F.numH, k.num, { maxW: 262, track: 4, box: [512, 150, 512, 340] });
    const cruz = k.pat === 'nordic';   // la cruz de Noruega ocupa un lado del pecho
    print(ctx, s, c, num, F.cx + (cruz ? 16 : 0), F.frontNumY + (k.pat === 'chevron' ? 124 : k.escudo === 'centro' ? 84 : 42), 78, k.num, { maxW: cruz ? 100 : 128, track: 1, box: [128, 210, 256, 240] });
    print(ctx, s, c, num, 512 + 180, 576 + 188, 42, { c: tinta(k.shorts[0], k.num.c, k.shorts[1], '#ffffff') }, { maxW: 64, box: [620, 700, 138, 90], fx: false });
  }
  if (captain) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(256, 576 + 92, 256, 94); band(ctx, 256, 576 + 95, 256, 86, c); }
  ctx.restore();
}
