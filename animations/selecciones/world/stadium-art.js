// Dibujos en lienzo del estadio: anuncios LED, rótulos y máscara de texto de la fachada.
const FONT = '"Plus Jakarta Sans","Arial Black","Helvetica Neue",Arial,sans-serif';
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function fit(g, txt, x, y, max, size, { weight = 800, align = 'center', font = FONT, italic = '' } = {}) {
  let s = size; do { g.font = `${italic} ${weight} ${s}px ${font}`; s -= 1; } while (g.measureText(txt).width > max && s > 8);
  g.textAlign = align; g.textBaseline = 'middle'; g.fillText(txt, x, y);
  return g.measureText(txt).width;
}
const cross = (g, x, y, r, c) => { g.fillStyle = c; g.fillRect(x - r * 0.33, y - r, r * 0.66, r * 2); g.fillRect(x - r, y - r * 0.33, r * 2, r * 0.66); };

export const ROWS = 24, ROW_H = 96, LED_W = 1024;
/** Filas del atlas LED. 0–12 anuncios, 13 gol, 14 campeones, 15 (cenefa, la pinta el shader), 16–19 cinta exterior, 20 dep, 21 var. */
export const LED_ROW = { gol: 13, campeones: 14, dep: 20, var: 21 };
const ADS = [
  g => { bg(g, '#0a0a0a', '#7d0b12'); g.fillStyle = '#ff2d2d'; round(g, 34, 14, 214, 68, 34); g.fillStyle = '#fff'; fit(g, 'APPROVED', 141, 49, 180, 34); fit(g, 'BY KNUCKLES', 470, 50, 400, 62, { weight: 900 }); g.fillStyle = '#39e36a'; tick(g, 740, 48, 30); g.fillStyle = '#ffb3b3'; fit(g, 'sello de calidad', 890, 50, 210, 28, { weight: 600 }); },
  g => { bg(g, '#ff2d6f', '#ff7a3c'); g.fillStyle = '#fff'; flame(g, 60, 50, 30); fit(g, 'tinder', 190, 48, 190, 62); fit(g, 'MATCH EN EL MINUTO 90', 660, 50, 660, 54, { weight: 800 }); },
  g => { bg(g, '#0d0f14', '#1c2330'); stripes(g, '#ff8a00', 0); g.fillStyle = '#fff'; fit(g, 'TORETTO TUNING', 330, 50, 470, 58, { italic: 'italic', weight: 900 }); g.fillStyle = '#ffa733'; fit(g, 'la familia es lo primero', 790, 52, 400, 38, { weight: 700, italic: 'italic' }); },
  g => { bg(g, '#3a0ca3', '#f72585'); bulbs(g); g.fillStyle = '#ffe34d'; fit(g, 'COCHES DE CHOQUE LA FERIA', 512, 50, 900, 58, { weight: 900 }); },
  g => { bg(g, '#f5efe2', '#e7dcc4'); g.fillStyle = '#7a5a1e'; fit(g, 'Banquetes «Yo me opongo»', 400, 48, 700, 58, { font: 'Georgia,"Times New Roman",serif', italic: 'italic', weight: 700 }); g.fillStyle = '#a32020'; fit(g, 'devolvemos la señal', 880, 50, 250, 28, { weight: 700 }); },
  g => { bg(g, '#00e5a0', '#00a2ff'); g.fillStyle = '#04121c'; fit(g, 'GG EZ', 170, 50, 260, 76, { weight: 900 }); fit(g, 'SEGUROS', 470, 50, 300, 58, { weight: 800 }); fit(g, 'si pierdes, haber estudiado', 820, 50, 360, 30, { weight: 700 }); },
  g => { bg(g, '#b30012', '#e4001f'); wave(g); g.fillStyle = '#fff'; fit(g, 'Bruh Cola', 260, 46, 420, 74, { font: 'Georgia,serif', italic: 'italic', weight: 700 }); fit(g, 'destapa el silencio incómodo', 750, 50, 500, 40, { weight: 700 }); },
  g => { bg(g, '#ffffff', '#dcebff'); cross(g, 70, 48, 30, '#e3152b'); g.fillStyle = '#0a3aa8'; fit(g, 'CLÍNICA LERELIO', 370, 50, 500, 60, { weight: 900 }); g.fillStyle = '#e3152b'; fit(g, 'diga 33', 800, 50, 300, 56, { weight: 800, italic: 'italic' }); },
  g => { bg(g, '#0b4ea2', '#0b7ad1'); g.fillStyle = '#fff'; round(g, 30, 22, 120, 52, 26); g.fillStyle = '#e3152b'; round(g, 90, 22, 60, 52, 26); g.fillStyle = '#fff'; fit(g, 'IBUPROFENO 600', 400, 50, 460, 56, { weight: 900 }); g.fillStyle = '#ffe34d'; fit(g, 'patrocinador oficial de las rodillas', 830, 50, 370, 30, { weight: 700 }); },
  g => { bg(g, '#02392e', '#067a5b'); cross(g, 66, 48, 26, '#7dffc8'); g.fillStyle = '#eafff6'; fit(g, 'FISIO SAN MENISCO', 390, 50, 560, 58, { weight: 900 }); g.fillStyle = '#7dffc8'; fit(g, 'cruje, pero funciona', 850, 50, 320, 34, { weight: 700 }); },
  g => { bg(g, '#1a0033', '#7b00c8'); bars(g); g.fillStyle = '#fff'; fit(g, 'LERELIO RECORDS', 380, 50, 520, 58, { weight: 900 }); g.fillStyle = '#ff5cf4'; fit(g, 'perreo con rodillera', 820, 50, 340, 36, { weight: 800 }); },
  g => { bg(g, '#2b1a10', '#6b3a1c'); bricks(g); g.fillStyle = '#ffd9a8'; fit(g, 'REFORMAS EL TITÁN', 350, 50, 560, 58, { weight: 900 }); g.fillStyle = '#fff'; fit(g, 'tiramos tabiques', 830, 50, 330, 40, { weight: 700 }); },
  g => { bg(g, '#fff200', '#ffd000'); g.fillStyle = '#111'; fit(g, 'MUEBLES EL BANQUILLO', 380, 50, 660, 56, { weight: 900 }); g.fillStyle = '#c40014'; fit(g, 'cómodo todo el partido', 870, 50, 280, 30, { weight: 800 }); },
  g => { bg(g, '#000', '#000'); g.fillStyle = '#fff'; fit(g, '¡GOOOOOOOOOOL!', 512, 50, 960, 84, { weight: 900 }); },
  g => { bg(g, '#120d00', '#3a2a00'); g.fillStyle = '#ffd24a'; fit(g, '★  CAMPEONES  ★  CAMPEONES  ★', 512, 50, 990, 66, { weight: 900 }); },
  g => { bg(g, '#000', '#000'); },
  g => { bg(g, '#02030a', '#02030a'); g.fillStyle = '#fff'; fit(g, 'HOY · NOCHE DE SELECCIONES', 500, 50, 900, 62, { weight: 900 }); cross(g, 990, 48, 18, '#ff2036'); },
  g => { bg(g, '#02030a', '#02030a'); g.fillStyle = '#ffd24a'; fit(g, 'BIENVENIDOS AL LERELIO ARENA', 500, 50, 930, 58, { weight: 900 }); },
  g => { bg(g, '#02030a', '#02030a'); g.fillStyle = '#7fd4ff'; fit(g, 'PROHIBIDO LESIONARSE CALENTANDO', 500, 50, 950, 54, { weight: 900 }); },
  g => { bg(g, '#02030a', '#02030a'); g.fillStyle = '#fff'; fit(g, 'URGENCIAS  ➜  PUERTA 33', 500, 50, 900, 60, { weight: 900 }); cross(g, 990, 48, 18, '#ff2036'); },
  g => { bg(g, '#000', '#000'); g.fillStyle = '#e9e9e9'; fit(g, 'D. E. P.', 260, 50, 420, 66, { font: 'Georgia,serif', weight: 700 }); fit(g, 'se nos fue calentando la banda', 720, 50, 560, 38, { font: 'Georgia,serif', weight: 400, italic: 'italic' }); },
  g => { bg(g, '#001a4d', '#0033a0'); g.fillStyle = '#fff'; fit(g, 'VAR · REVISANDO JUGADA', 512, 50, 920, 66, { weight: 900 }); },
];
function bg(g, a, b) { const l = g.createLinearGradient(0, 0, LED_W, ROW_H); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(0, 0, LED_W, ROW_H); }
function round(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
function tick(g, x, y, r) { g.lineWidth = 13; g.strokeStyle = g.fillStyle; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x - r * 0.3, y + r * 0.7); g.lineTo(x + r, y - r * 0.8); g.stroke(); }
function flame(g, x, y, r) { g.beginPath(); g.moveTo(x, y - r * 1.2); g.bezierCurveTo(x + r * 1.5, y - r * 0.2, x + r, y + r * 1.1, x, y + r); g.bezierCurveTo(x - r * 1.2, y + r * 0.9, x - r * 1.1, y - r * 0.2, x - r * 0.4, y - r * 0.2); g.bezierCurveTo(x - r * 0.2, y - r * 0.6, x, y - r * 0.7, x, y - r * 1.2); g.fill(); }
function stripes(g, c) { g.fillStyle = c; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * 22, 96); g.lineTo(i * 22 + 40, 0); g.lineTo(i * 22 + 50, 0); g.lineTo(i * 22 + 10, 96); g.fill(); } }
function bulbs(g) { for (let i = 0; i < 52; i++) for (const y of [7, 89]) { g.fillStyle = i % 2 ? '#fff6c0' : '#ffb000'; g.beginPath(); g.arc(10 + i * 20, y, 4, 0, 7); g.fill(); } }
function wave(g) { g.strokeStyle = '#ffffff55'; g.lineWidth = 9; g.beginPath(); for (let x = 0; x <= LED_W; x += 8) g.lineTo(x, 80 + Math.sin(x * 0.012) * 9); g.stroke(); }
function bars(g) { for (let i = 0; i < 128; i++) { g.fillStyle = `hsla(${280 + i},100%,65%,.35)`; const h = 12 + 34 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.37)); g.fillRect(i * 8, 96 - h, 5, h); } }
function bricks(g) { g.strokeStyle = '#00000055'; g.lineWidth = 2; for (let y = 0; y < 4; y++) for (let x = -1; x < 17; x++) g.strokeRect(x * 64 + (y % 2) * 32, y * 24, 64, 24); }

export function ledAtlas() {
  const c = canvas(LED_W, ROWS * ROW_H), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  ADS.forEach((f, i) => { g.save(); g.translate(0, i * ROW_H); g.beginPath(); g.rect(0, 0, LED_W, ROW_H); g.clip(); f(g); g.restore(); });
  return c;
}
/** Máscara del texto gigante: dos filas (nombre del estadio / evento). */
export function facadeText() {
  const c = canvas(2048, 512), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 512); g.fillStyle = '#fff';
  fit(g, 'LERELIO ARENA', 1024, 132, 1960, 236, { weight: 900 }); fit(g, 'NOCHE DE SELECCIONES', 1024, 388, 1960, 236, { weight: 900 });
  return c;
}

/** Atlas de rótulos (1024 px): nombre → [x, y, ancho, alto]. */
const SLOTS = { tunnel: [0, 0, 1024, 96], silencio: [0, 96, 512, 190], vestuarios: [512, 96, 512, 86], fisio: [0, 286, 252, 190], norma: [256, 286, 252, 190], calienta: [512, 286, 252, 190], foto: [768, 286, 252, 190] };
const GATES = [1, 7, 9, 10, 11, 23, 33, 90]; GATES.forEach((_, i) => { SLOTS['gate' + i] = [i * 128, 476, 124, 62]; });
export const signRect = name => { const [x, y, w, h] = SLOTS[name], S = 1024; return [(x + 1) / S, (y + 1) / S, (x + w - 1) / S, (y + h - 1) / S]; };
export function signAtlas() {
  const c = canvas(1024, 1024), g = c.getContext('2d');
  const slot = (name, f) => { const [x, y, w, h] = SLOTS[name]; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(w, h); g.restore(); };
  const fill = (w, h, col) => { g.fillStyle = col; g.fillRect(0, 0, w, h); };
  slot('tunnel', (w, h) => { fill(w, h, '#030818'); g.fillStyle = '#fff'; fit(g, 'LERELIO ARENA', w / 2, h / 2 + 3, 620, 74, { weight: 900 }); for (const x of [90, w - 90]) cross(g, x, h / 2, 30, '#ff2a3c'); });
  slot('silencio', (w, h) => { fill(w, h, '#f4f8ff'); g.strokeStyle = '#0a3aa8'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16); cross(g, 72, 95, 40, '#e3152b'); g.fillStyle = '#0a3aa8'; fit(g, 'SILENCIO', 306, 70, 350, 74, { weight: 900 }); g.fillStyle = '#e3152b'; fit(g, 'HOSPITAL (y partido)', 306, 134, 350, 40, { weight: 800 }); });
  slot('vestuarios', (w, h) => { fill(w, h, '#06142e'); g.fillStyle = '#fff'; fit(g, 'VESTUARIOS · QUIRÓFANO 2', w / 2, h / 2 + 2, 470, 44, { weight: 800 }); });
  const poster = (name, top, mid, bot, a, b, ink) => slot(name, (w, h) => { const l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(0, 0, w, h); g.fillStyle = ink; fit(g, top, w / 2, 36, 226, 34, { weight: 800 }); fit(g, mid, w / 2, 95, 232, 52, { weight: 900 }); fit(g, bot, w / 2, 154, 226, 24, { weight: 700 }); });
  poster('fisio', 'FISIO SAN MENISCO', 'TE LO CRUJO', 'sin cita y sin piedad', '#04543f', '#0a9a72', '#eafff6');
  poster('norma', 'NORMA Nº 1', 'EL BALÓN ES MÍO', 'si me enfado, me lo llevo', '#7d0b12', '#d81e2c', '#fff');
  poster('calienta', 'CLÍNICA LERELIO', 'CALIENTA, PRIMO', 'que luego vienen los tirones', '#0a3aa8', '#1f7ae0', '#fff');
  poster('foto', 'ANTES DE SALIR', 'SACA PECHO', 'mete barriga', '#20242c', '#4a5264', '#ffd24a');
  GATES.forEach((n, i) => slot('gate' + i, (w, h) => { fill(w, h, '#0a1630'); g.fillStyle = '#fff'; fit(g, String(n), w / 2, h / 2 + 3, 110, 56, { weight: 900 }); }));
  return c;
}

/** Imagen por defecto de los videomarcadores. */
export function scoreboard(teams = []) {
  const W = 1344, H = 756, c = canvas(W, H), g = c.getContext('2d'); const l = g.createLinearGradient(0, 0, W, H); l.addColorStop(0, '#061a4a'); l.addColorStop(1, '#02060f'); g.fillStyle = l; g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.12; g.fillStyle = '#fff'; for (let i = -4; i < 14; i++) { g.beginPath(); g.moveTo(i * 130, H); g.lineTo(i * 130 + 420, 0); g.lineTo(i * 130 + 470, 0); g.lineTo(i * 130 + 50, H); g.fill(); } g.globalAlpha = 1;
  cross(g, W / 2, 128, 60, '#ff2a3c'); g.fillStyle = '#fff'; fit(g, 'NOCHE DE SELECCIONES', W / 2, 268, 1240, 104, { weight: 900 }); g.fillStyle = '#ffd24a'; fit(g, 'LERELIO ARENA', W / 2, 362, 700, 54, { weight: 800 });
  g.fillStyle = '#ffffff14'; g.fillRect(60, 440, W - 120, 200); g.fillStyle = '#fff'; const n = teams.map(t => t.country?.name || t.country || t.name).filter(Boolean);
  fit(g, n.length ? n.slice(0, 4).join('  ·  ').toUpperCase() : 'HOY JUEGA TODO EL MUNDO', W / 2, 516, 1140, 82, { weight: 900 }); g.fillStyle = '#9fc4ff'; fit(g, 'si te duele algo, puerta 33', W / 2, 592, 1000, 42, { weight: 600 });
  return c;
}
