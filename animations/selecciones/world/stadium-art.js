// Dibujos en lienzo del estadio: anuncios LED, rótulos y máscara de texto de la fachada.
const FONT = '"Plus Jakarta Sans","Arial Black","Helvetica Neue",Arial,sans-serif';
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function fit(g, txt, x, y, max, size, { weight = 800, align = 'center', font = FONT, italic = '' } = {}) {
  // el ancho va casi en proporción al cuerpo: con una medida se sabe por dónde anda y solo se afina, en vez de bajar de uno en uno desde arriba
  const mide = (s) => { g.font = `${italic} ${weight} ${s}px ${font}`; return g.measureText(txt).width; }; let s = size; const w = mide(s); if (w > max) { s = Math.min(size - 1, Math.floor(size * max / w) + 2); while (mide(s) > max && s > 8) s--; }
  g.textAlign = align; g.textBaseline = 'middle'; g.fillText(txt, x, y);
  return g.measureText(txt).width;
}
/** Balón clásico: círculo blanco, pentágono central y costuras. */
function ball(g, x, y, r) {
  const P = (a, d) => [x + Math.sin(a) * r * d, y - Math.cos(a) * r * d], T = Math.PI * 2 / 5;
  g.save(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.clip(); g.fillStyle = g.strokeStyle = '#10131c'; g.lineWidth = Math.max(1.5, r * 0.08);
  g.beginPath(); for (let i = 0; i < 5; i++) g.lineTo(...P(i * T, 0.38)); g.fill();
  for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(...P(i * T, 0.38)); g.lineTo(...P(i * T, 0.74)); g.stroke(); g.beginPath(); g.moveTo(...P(i * T, 0.74)); g.lineTo(...P(i * T - 0.36, 1.1)); g.lineTo(...P(i * T + 0.36, 1.1)); g.fill(); g.beginPath(); g.moveTo(...P(i * T, 0.74)); g.lineTo(...P((i + 0.5) * T, 0.8)); g.lineTo(...P((i + 1) * T, 0.74)); g.stroke(); }
  g.restore();
}

export const ROWS = 24, ROW_H = 96, LED_W = 1024;
/** Filas del atlas LED. 0–12, 22 y 23 anuncios, 13 gol, 14 campeones, 15 (cenefa, la pinta el shader), 16–19 cinta exterior, 20 dep, 21 var. */
export const LED_ROW = { gol: 13, campeones: 14, dep: 20, var: 21 };
const ADS = [
  g => { bg(g, '#0a0a0a', '#7d0b12'); g.fillStyle = '#ff2d2d'; round(g, 34, 14, 214, 68, 34); g.fillStyle = '#fff'; fit(g, 'APPROVED', 141, 49, 180, 34); fit(g, 'BY KNUCKLES', 470, 50, 400, 62, { weight: 900 }); g.fillStyle = '#39e36a'; tick(g, 740, 48, 30); g.fillStyle = '#ffb3b3'; fit(g, 'sin consecuencias', 890, 50, 210, 28, { weight: 600 }); },
  g => { bg(g, '#ff2d6f', '#ff7a3c'); g.fillStyle = '#fff'; flame(g, 60, 50, 30); fit(g, 'tinder pachanga', 330, 47, 460, 62); fit(g, '¡ES UN MATCH!', 790, 50, 380, 54, { weight: 900 }); },
  g => { bg(g, '#0d0f14', '#1c2330'); stripes(g, '#ff8a00', 0); g.fillStyle = '#fff'; fit(g, 'TORETTO TUNING', 330, 50, 470, 58, { italic: 'italic', weight: 900 }); g.fillStyle = '#ffa733'; fit(g, 'la familia es lo primero', 790, 52, 400, 38, { weight: 700, italic: 'italic' }); },
  g => { bg(g, '#3a0ca3', '#f72585'); bulbs(g); g.fillStyle = '#ffe34d'; fit(g, 'LA FERIA · COCHES DE CHOQUE', 385, 50, 700, 54, { weight: 900 }); g.fillStyle = '#fff'; fit(g, '¡MEEEC!', 880, 50, 240, 62, { weight: 900, italic: 'italic' }); },
  g => { bg(g, '#f5efe2', '#e7dcc4'); g.fillStyle = '#7a5a1e'; fit(g, 'Banquetes «Yo me opongo»', 400, 48, 700, 58, { font: 'Georgia,"Times New Roman",serif', italic: 'italic', weight: 700 }); g.fillStyle = '#a32020'; fit(g, 'devolvemos la señal', 880, 50, 250, 28, { weight: 700 }); },
  g => { bg(g, '#00e5a0', '#00a2ff'); g.fillStyle = '#04121c'; fit(g, 'GG EZ', 170, 50, 260, 76, { weight: 900 }); fit(g, 'SEGUROS', 470, 50, 300, 58, { weight: 800 }); fit(g, 'si pierdes, haber estudiado', 820, 50, 360, 30, { weight: 700 }); },
  g => { bg(g, '#b30012', '#e4001f'); wave(g); g.fillStyle = '#fff'; fit(g, 'Bruh Cola', 260, 46, 420, 74, { font: 'Georgia,serif', italic: 'italic', weight: 700 }); fit(g, 'destapa el silencio incómodo', 750, 50, 500, 40, { weight: 700 }); },
  g => { bg(g, '#05060a', '#1b1d26'); film(g); g.fillStyle = '#ffd98a'; fit(g, 'LERELIO PICTURES', 350, 50, 560, 56, { font: 'Georgia,serif', weight: 700 }); g.fillStyle = '#fff'; fit(g, 'basado en pachangas reales', 820, 50, 360, 36, { weight: 700 }); },
  g => { bg(g, '#1b0030', '#b3126b'); rays(g); g.fillStyle = '#ffe34d'; fit(g, 'MUDANZAS MUDA MUDA', 360, 50, 650, 60, { weight: 900, italic: 'italic' }); g.fillStyle = '#fff'; fit(g, 'el sofá lo sube tu Stand', 860, 50, 300, 34, { weight: 700 }); },
  g => { bg(g, '#0c0f14', '#26303c'); stripes(g, '#ffd21a', 0); g.fillStyle = '#ffd21a'; fit(g, 'MOTOS ÁLVARO', 330, 50, 440, 64, { weight: 900, italic: 'italic' }); g.fillStyle = '#fff'; fit(g, '¿qué podría salir mal?', 780, 50, 430, 42, { weight: 700 }); },
  g => { bg(g, '#1a0033', '#7b00c8'); bars(g); g.shadowColor = '#ff2bd6'; g.shadowBlur = 16; g.fillStyle = '#ffe3fb'; fit(g, '¡DEMBOW ASIGNADO!', 400, 50, 680, 64, { weight: 900 }); g.shadowBlur = 0; g.fillStyle = '#ff5cf4'; fit(g, 'Lerelio Records', 880, 50, 250, 36, { weight: 800 }); },
  g => { bg(g, '#2b1a10', '#6b3a1c'); bricks(g); g.fillStyle = '#ffd9a8'; fit(g, 'REFORMAS EL TITÁN', 350, 50, 560, 58, { weight: 900 }); g.fillStyle = '#fff'; fit(g, 'tiramos tabiques', 830, 50, 330, 40, { weight: 700 }); },
  g => { bg(g, '#032c33', '#ff7a1a'); const l = g.createLinearGradient(0, 14, 0, 84); l.addColorStop(0, '#fff3d6'); l.addColorStop(1, '#ffb15a'); g.fillStyle = l; fit(g, 'EL ÚLTIMO VIAJE', 380, 50, 640, 68, { weight: 900, italic: 'italic' }); g.fillStyle = '#fff'; fit(g, 'ya en cines', 860, 52, 260, 42, { weight: 800 }); },
  g => { bg(g, '#000', '#000'); g.fillStyle = '#fff'; fit(g, '¡GOOOOOOOOOOL!', 512, 50, 960, 84, { weight: 900 }); },
  g => { bg(g, '#120d00', '#3a2a00'); g.fillStyle = '#ffd24a'; fit(g, '★  CAMPEONES  ★  CAMPEONES  ★', 512, 50, 990, 66, { weight: 900 }); },
  g => { bg(g, '#000', '#000'); },
  g => { bg(g, '#02030a', '#02030a'); g.fillStyle = '#fff'; fit(g, 'HOY · NOCHE DE SELECCIONES', 500, 50, 900, 62, { weight: 900 }); ball(g, 988, 48, 24); },
  g => { bg(g, '#02030a', '#02030a'); g.fillStyle = '#ffd24a'; fit(g, 'BIENVENIDOS AL LERELIO ARENA', 500, 50, 930, 58, { weight: 900 }); },
  g => { bg(g, '#02030a', '#02030a'); g.fillStyle = '#7fd4ff'; fit(g, 'EL QUE LA TIRA VA A POR ELLA', 500, 50, 950, 58, { weight: 900 }); },
  g => { bg(g, '#02030a', '#02030a'); g.fillStyle = '#fff'; fit(g, 'FALTA UNO  ➜  PREGUNTAD EN LA BARRA', 490, 50, 910, 54, { weight: 900 }); ball(g, 988, 48, 24); },
  g => { bg(g, '#000', '#000'); g.fillStyle = '#e9e9e9'; fit(g, 'D. E. P.', 260, 50, 420, 66, { font: 'Georgia,serif', weight: 700 }); fit(g, 'se nos fue calentando la banda', 720, 50, 560, 38, { font: 'Georgia,serif', weight: 400, italic: 'italic' }); },
  g => { bg(g, '#001a4d', '#0033a0'); g.fillStyle = '#fff'; fit(g, 'VAR · REVISANDO JUGADA', 512, 50, 920, 66, { weight: 900 }); },
  g => { bg(g, '#e9f4ff', '#9cc9ff'); g.fillStyle = '#0a5bd8'; fit(g, 'LERELIO ONLINE', 330, 50, 520, 60, { weight: 800 }); g.fillStyle = '#0b2a5c'; round(g, 640, 16, 340, 64, 12); g.fillStyle = '#fff'; fit(g, 'LINK START', 810, 50, 290, 46, { weight: 900 }); },
  g => { bg(g, '#101010', '#8c1010'); g.fillStyle = '#ffffff2a'; for (const y of [18, 44, 70]) g.fillRect(0, y, LED_W, 7); g.fillStyle = '#fff'; fit(g, 'EL ÚLTIMO ASALTO', 330, 50, 560, 60, { weight: 900 }); g.fillStyle = '#ffd24a'; fit(g, 'boxeo hoy, fútbol mañana', 810, 50, 380, 36, { weight: 700 }); },
];
function bg(g, a, b) { const l = g.createLinearGradient(0, 0, LED_W, ROW_H); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(0, 0, LED_W, ROW_H); }
function round(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
function tick(g, x, y, r) { g.lineWidth = 13; g.strokeStyle = g.fillStyle; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x - r * 0.3, y + r * 0.7); g.lineTo(x + r, y - r * 0.8); g.stroke(); }
function flame(g, x, y, r) { g.beginPath(); g.moveTo(x, y - r * 1.2); g.bezierCurveTo(x + r * 1.5, y - r * 0.2, x + r, y + r * 1.1, x, y + r); g.bezierCurveTo(x - r * 1.2, y + r * 0.9, x - r * 1.1, y - r * 0.2, x - r * 0.4, y - r * 0.2); g.bezierCurveTo(x - r * 0.2, y - r * 0.6, x, y - r * 0.7, x, y - r * 1.2); g.fill(); }
function stripes(g, c) { g.fillStyle = c; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * 22, 96); g.lineTo(i * 22 + 40, 0); g.lineTo(i * 22 + 50, 0); g.lineTo(i * 22 + 10, 96); g.fill(); } }
function film(g) { g.fillStyle = '#ffffff30'; for (let i = 0; i < 32; i++) for (const y of [5, 81]) g.fillRect(8 + i * 32, y, 18, 10); }
function rays(g) { g.fillStyle = '#ffffff14'; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; g.beginPath(); g.moveTo(360, 48); g.lineTo(360 + Math.cos(a) * 1200, 48 + Math.sin(a) * 1200); g.lineTo(360 + Math.cos(a + 0.2) * 1200, 48 + Math.sin(a + 0.2) * 1200); g.fill(); } }
function bulbs(g) { for (let i = 0; i < 52; i++) for (const y of [7, 89]) { g.fillStyle = i % 2 ? '#fff6c0' : '#ffb000'; g.beginPath(); g.arc(10 + i * 20, y, 4, 0, 7); g.fill(); } }
function wave(g) { g.strokeStyle = '#ffffff55'; g.lineWidth = 9; g.beginPath(); for (let x = 0; x <= LED_W; x += 8) g.lineTo(x, 80 + Math.sin(x * 0.012) * 9); g.stroke(); }
function bars(g) { for (let i = 0; i < 128; i++) { g.fillStyle = `hsla(${280 + i},100%,65%,.35)`; const h = 12 + 34 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.37)); g.fillRect(i * 8, 96 - h, 5, h); } }
function bricks(g) { g.strokeStyle = '#00000055'; g.lineWidth = 2; for (let y = 0; y < 4; y++) for (let x = -1; x < 17; x++) g.strokeRect(x * 64 + (y % 2) * 32, y * 24, 64, 24); }

export async function ledAtlas(respira = () => {}) {
  const c = canvas(LED_W, ROWS * ROW_H), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  for (const [i, f] of ADS.entries()) { g.save(); g.translate(0, i * ROW_H); g.beginPath(); g.rect(0, 0, LED_W, ROW_H); g.clip(); f(g); g.restore(); await respira(); }
  return c;
}
/** Máscara del texto gigante: dos filas (nombre del estadio / evento). */
export function facadeText() {
  const c = canvas(2048, 512), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 512); g.fillStyle = '#fff';
  fit(g, 'LERELIO ARENA', 1024, 132, 1960, 236, { weight: 900 }); fit(g, 'NOCHE DE SELECCIONES', 1024, 388, 1960, 236, { weight: 900 });
  return c;
}

/** Atlas de rótulos (1024 px): nombre → [x, y, ancho, alto]. */
const SLOTS = { tunnel: [0, 0, 1024, 96], zawarudo: [0, 96, 512, 190], vestuarios: [512, 96, 512, 86], ataque: [0, 286, 252, 190], norma: [256, 286, 252, 190], opones: [512, 286, 252, 190], foto: [768, 286, 252, 190], placa: [0, 544, 540, 240] };
const GATES = [1, 7, 9, 10, 11, 14, 23, 90]; GATES.forEach((_, i) => { SLOTS['gate' + i] = [i * 128, 476, 124, 62]; });
export const signRect = name => { const [x, y, w, h] = SLOTS[name], S = 1024; return [(x + 1) / S, (y + 1) / S, (x + w - 1) / S, (y + h - 1) / S]; };
export function signAtlas() {
  const c = canvas(1024, 1024), g = c.getContext('2d');
  const slot = (name, f) => { const [x, y, w, h] = SLOTS[name]; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(w, h); g.restore(); };
  const fill = (w, h, col) => { g.fillStyle = col; g.fillRect(0, 0, w, h); };
  slot('tunnel', (w, h) => { fill(w, h, '#030818'); g.fillStyle = '#fff'; fit(g, 'LERELIO ARENA', w / 2, h / 2 + 3, 620, 74, { weight: 900 }); for (const x of [90, w - 90]) ball(g, x, h / 2, 34); });
  slot('zawarudo', (w, h) => { // señal de obra: prohibido parar el reloj
    fill(w, h, '#ffcf1a'); g.strokeStyle = '#14161c'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(84, 95, 54, 0, 7); g.fill(); g.strokeStyle = '#14161c'; g.lineWidth = 8; g.beginPath(); g.moveTo(84, 62); g.lineTo(84, 95); g.lineTo(106, 108); g.stroke();
    g.strokeStyle = '#d3121f'; g.lineWidth = 12; g.beginPath(); g.arc(84, 95, 50, 0, 7); g.moveTo(49, 60); g.lineTo(119, 130); g.stroke();
    g.fillStyle = '#14161c'; fit(g, 'PROHIBIDO PARAR EL TIEMPO', 324, 56, 336, 40, { weight: 900 }); g.fillStyle = '#d3121f'; fit(g, '¡ZA WARUDO!', 324, 118, 336, 70, { weight: 900, italic: 'italic' });
  });
  slot('placa', (w, h) => { const l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, '#c9962f'); l.addColorStop(0.5, '#f0cd74'); l.addColorStop(1, '#a87420'); g.fillStyle = l; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a2506'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#2a1a04'; const o = { font: 'Georgia,serif', weight: 700 }; fit(g, 'AL GOL DE ESPINILLA', w / 2, 92, 470, 60, o); fit(g, 'entró llorando, pero entró', w / 2, 160, 440, 40, { ...o, italic: 'italic' }); });
  slot('vestuarios', (w, h) => { fill(w, h, '#06142e'); g.fillStyle = '#fff'; fit(g, 'VESTUARIOS · SIN AGUA CALIENTE', w / 2, h / 2 + 2, 470, 44, { weight: 800 }); });
  const poster = (name, top, mid, bot, a, b, ink) => slot(name, (w, h) => { const l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(0, 0, w, h); g.fillStyle = ink; fit(g, top, w / 2, 36, 226, 34, { weight: 800 }); fit(g, mid, w / 2, 95, 232, 52, { weight: 900 }); fit(g, bot, w / 2, 154, 226, 24, { weight: 700 }); });
  poster('ataque', 'ATAQUE A LA', 'PACHANGA', 'se busca portero', '#3d4427', '#6b7440', '#f3efd8');
  poster('norma', 'NORMA Nº 1', 'EL BALÓN ES MÍO', 'si me enfado, me lo llevo', '#7d0b12', '#d81e2c', '#fff');
  poster('opones', 'ÚLTIMO AVISO', '¿TE OPONES?', 'habla ahora o ponte el peto', '#f3e9d6', '#d9c39a', '#5d3a12');
  poster('foto', 'ANTES DE SALIR', 'SACA PECHO', 'mete barriga', '#20242c', '#4a5264', '#ffd24a');
  GATES.forEach((n, i) => slot('gate' + i, (w, h) => { fill(w, h, '#0a1630'); g.fillStyle = '#fff'; fit(g, String(n), w / 2, h / 2 + 3, 110, 56, { weight: 900 }); }));
  return c;
}

/** Imagen por defecto de los videomarcadores. */
export function scoreboard(teams = []) {
  const W = 1344, H = 756, c = canvas(W, H), g = c.getContext('2d'); const l = g.createLinearGradient(0, 0, W, H); l.addColorStop(0, '#061a4a'); l.addColorStop(1, '#02060f'); g.fillStyle = l; g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.12; g.fillStyle = '#fff'; for (let i = -4; i < 14; i++) { g.beginPath(); g.moveTo(i * 130, H); g.lineTo(i * 130 + 420, 0); g.lineTo(i * 130 + 470, 0); g.lineTo(i * 130 + 50, H); g.fill(); } g.globalAlpha = 1;
  ball(g, W / 2, 124, 66); g.fillStyle = '#fff'; fit(g, 'NOCHE DE SELECCIONES', W / 2, 268, 1240, 104, { weight: 900 }); g.fillStyle = '#ffd24a'; fit(g, 'LERELIO ARENA', W / 2, 362, 700, 54, { weight: 800 });
  g.fillStyle = '#ffffff14'; g.fillRect(60, 440, W - 120, 200); g.fillStyle = '#fff'; const n = teams.map(t => t.country?.name || t.country || t.name).filter(Boolean);
  fit(g, n.length ? n.slice(0, 4).join('  ·  ').toUpperCase() : 'HOY JUEGA TODO EL MUNDO', W / 2, 516, 1140, 82, { weight: 900 }); g.fillStyle = '#9fc4ff'; fit(g, 'el que pierda paga la primera ronda', W / 2, 592, 1000, 42, { weight: 600 });
  return c;
}
