// Pintor de los videomarcadores (1024×576) y de las vallas LED (2048×64) del estadio.
// Todo se pinta una vez por cambio de estado: la textura solo se vuelve a subir entonces.
import { flagCanvas } from '../people/countries.js';
import { crestCanvas, paintMark, font } from '../people/kits.js';

const W = 1024, H = 576, INK = '#070b1f';
const luma = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
const main = (c) => (luma(c.led[0]) > 0.93 ? c.led[1] : c.led[0]);
const on = (hex) => (luma(hex) > 0.6 ? '#0a1030' : '#ffffff');
function text(g, s, x, y, px, { w = 800, st = 'condensed', c = '#fff', a = 'center', max = 0 } = {}) {
  g.font = font(px, w, st); const m = g.measureText(s).width; if (max && m > max) { px = Math.max(px * 0.55, (px * max) / m); g.font = font(px, w, st); }
  g.fillStyle = c; g.textAlign = a; g.textBaseline = 'middle'; g.fillText(s, x, y, max || undefined);
}
// La foto entra tal cual, solo recortada al marco
function cover(g, im, x, y, w, h) { const iw = im.naturalWidth || im.videoWidth || im.width, ih = im.naturalHeight || im.videoHeight || im.height, k = Math.max(w / iw, h / ih); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.drawImage(im, x + (w - iw * k) / 2, y + (h - ih * k) / 2, iw * k, ih * k); g.restore(); }
const shade = (g, a, b, x0 = 0, y0 = 0, x1 = 0, y1 = H) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
function stage(g, w, h) { g.setTransform(w / W, 0, 0, h / H, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = INK; g.fillRect(0, 0, W, H); }

export const screenPainter = {
  // cabecera o espera
  title(g, _, w = W, h = H) {
    stage(g, w, h); g.fillStyle = shade(g, '#1b2f86', INK); g.fillRect(0, 0, W, H); g.globalAlpha = 0.12; paintMark(g, 512, 288, 330); g.globalAlpha = 1;
    paintMark(g, 512, 96, 58); text(g, 'Noche de', 512, 200, 54, { w: 500, st: 'normal' }); text(g, 'SELECCIONES', 512, 336, 172, { w: 900, max: 940 }); text(g, 'Mundial de Pachangas 2026', 512, 468, 48, { w: 600, c: '#f0cc74' });
  },
  // enfrentamiento: 1, 2 o n selecciones
  versus(g, { countries, score = null }, w = W, h = H) {
    stage(g, w, h); const n = countries.length;
    if (n <= 2) {
      countries.forEach((c, i) => { const x = (i * W) / n, q = W / n, col = main(c); g.fillStyle = shade(g, col, INK, 0, 80, 0, 760); g.fillRect(x, 0, q, H); g.drawImage(crestCanvas(c, 320), x + q / 2 - 160, 26, 320, 320); text(g, c.name, x + q / 2, 406, 92, { w: 900, max: q - 50 }); g.drawImage(flagCanvas(c, 192, 128), x + q / 2 - 60, 466, 120, 80); });
      if (n === 2) { g.fillStyle = '#fff'; if (score) { g.fillRect(412, 208, 200, 116); text(g, score.join('-'), 512, 270, 104, { w: 900, c: '#0a1030' }); } else { g.beginPath(); g.arc(512, 262, 74, 0, 7); g.fill(); text(g, 'VS', 512, 266, 84, { w: 900, c: '#0a1030' }); } }
      return;
    }
    const k = n <= 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : 5, r = Math.ceil(n / k), cw = W / k, ch = H / r;
    countries.forEach((c, i) => { const x = (i % k) * cw, y = Math.floor(i / k) * ch, s = Math.min(cw, ch) * 0.62; g.fillStyle = shade(g, main(c), INK, 0, y - ch * 0.1, 0, y + ch * 1.35); g.fillRect(x + 4, y + 4, cw - 8, ch - 8); g.drawImage(crestCanvas(c, 320), x + cw / 2 - s / 2, y + ch * 0.08, s, s); text(g, c.name, x + cw / 2, y + ch * 0.82, ch * 0.19, { w: 800, max: cw - 30 }); });
  },
  // ficha del jugador; photo = imagen ya cargada o null (entonces, su emoji)
  player(g, { person: p, photo = null }, w = W, h = H) {
    stage(g, w, h); const c = p.country, col = main(c); g.fillStyle = shade(g, col, INK, 0, 0, 900, 700); g.fillRect(0, 0, W, H); g.globalAlpha = 0.16; g.drawImage(crestCanvas(c, 320), 520, -60, 640, 640); g.globalAlpha = 1;
    g.fillStyle = '#e6ebfa'; g.fillRect(44, 44, 400, 488); if (photo) cover(g, photo, 44, 44, 400, 488); else { g.font = '270px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(p.emoji, 244, 304); }
    text(g, p.number, 492, 160, 230, { w: 900, a: 'left', max: 330 }); g.drawImage(flagCanvas(c, 192, 128), 838, 78, 138, 92);
    text(g, p.shirt, 492, 320, 96, { w: 800, a: 'left', max: 488 }); text(g, p.name, 494, 394, 50, { w: 700, a: 'left', c: '#f0cc74', max: 480 }); text(g, p.pos, 494, 452, 38, { w: 600, a: 'left', max: 480 }); if (p.numberJoke) text(g, p.numberJoke, 494, 508, 34, { w: 500, a: 'left', c: '#c9d2ee', max: 480 });
  },
  goal(g, { country: c }, w = W, h = H) { stage(g, w, h); const a = main(c), b = a === c.led[0] ? c.led[1] : c.led[0]; g.fillStyle = a; g.fillRect(0, 0, W, H); g.save(); g.transform(1, -0.1, 0, 1, 0, 50); g.fillStyle = '#fff'; g.fillRect(0, 134, W, 306); g.fillStyle = b; g.fillRect(0, 440, W, 40); text(g, '¡GOOOL!', 512, 300, 300, { w: 900, c: '#0a1030', max: 960 }); g.restore(); },
  // state: 'check' | 'screen' | 'ok' | 'no' | 'penalty' o { title, sub, kind }. Con frame (vídeo o imagen) lo enseña de fondo
  vareview(g, { state = 'check', frame = null } = {}, w = W, h = H) {
    stage(g, w, h); const [t, s, k] = typeof state === 'object' ? [state.title, state.sub, state.kind] : { check: ['Comprobando…', 'Posible pachanga antirreglamentaria'], screen: ['Revisión', 'El árbitro busca las gafas'], ok: ['Sí es pachanga', 'Todo legal. Más o menos', 'ok'], no: ['Gol anulado', 'Flequillo adelantado. Por dos pelos', 'no'], penalty: ['Penalti', 'Lo tira el que trajo el balón', 'ok'] }[state];
    if (frame) cover(g, frame, 0, 0, W, 430); else { g.fillStyle = shade(g, '#16225c', INK); g.fillRect(0, 0, W, H); text(g, 'VAR', 512, 218, 330, { w: 900, c: '#ffe14a' }); }
    g.fillStyle = k === 'ok' ? '#0b7a45' : k === 'no' ? '#b3122a' : '#0b1130'; g.fillRect(0, 412, W, 164); g.fillStyle = '#ffe14a'; g.fillRect(0, 412, frame ? 210 : 16, 164); if (frame) text(g, 'VAR', 105, 497, 112, { w: 900, c: '#0a1030' });
    const x = frame ? 240 : 48; text(g, t, x, 466, 76, { w: 800, a: 'left', max: W - x - 30 }); text(g, s, x, 534, 40, { w: 500, a: 'left', max: W - x - 30 });
  },
  champions(g, { country: c, people = [] }, w = W, h = H) {
    stage(g, w, h); g.fillStyle = shade(g, '#5a3c06', INK); g.fillRect(0, 0, W, H); text(g, 'CAMPEONES', 512, 116, 190, { w: 900, c: '#f4d27a', max: 960 }); g.drawImage(crestCanvas(c, 320), 60, 210, 300, 300); text(g, c.name, 400, 300, 126, { w: 900, a: 'left', max: 580 });
    text(g, people.map((p) => p.name).join(' · '), 402, 410, 42, { w: 600, a: 'left', c: '#f0cc74', max: 580 }); g.drawImage(flagCanvas(c, 192, 128), 402, 452, 114, 76);
  },
  dep(g, { country: c }, w = W, h = H) { stage(g, w, h); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.strokeStyle = '#d6d8e0'; g.lineWidth = 4; g.strokeRect(26, 26, W - 52, H - 52); g.fillStyle = '#fff'; g.fillRect(505, 46, 14, 80); g.fillRect(481, 68, 62, 14); text(g, 'D.E.P.', 512, 272, 200, { w: 300, st: 'expanded', max: 900 }); text(g, c.name, 512, 404, 84, { w: 700, max: 880 }); text(g, 'Tras una larga pachanga', 512, 486, 44, { w: 400, c: '#c9ccd6' }); },
  // himno: la bandera ondeando a pantalla llena y el nombre. t (segundos) mueve la tela si se quiere repintar; sin él, una foto fija
  himno(g, { country: c, t = 0 }, w = W, h = H) {
    stage(g, w, h); const f = tela(c), n = 256, q = W / n;
    for (let i = 0; i < n; i++) {
      const x = i * q, a = x / 150 - t * 3.4, y = Math.sin(a) * 26 + Math.sin(a * 0.46 + 1.3) * 20, s = Math.cos(a) * 0.7 + Math.cos(a * 0.46 + 1.3) * 0.35;
      g.drawImage(f, (i * f.width) / n, 0, f.width / n, f.height, x, y - 100, q + 1, 740); g.fillStyle = s > 0 ? `rgba(4,6,26,${(s * 0.44).toFixed(3)})` : `rgba(255,255,255,${(-s * 0.22).toFixed(3)})`; g.fillRect(x, 0, q, H);
    }
    g.fillStyle = shade(g, 'rgba(7,11,31,0)', 'rgba(7,11,31,.94)', 0, 240, 0, 385); g.fillRect(0, 240, W, H - 240); text(g, 'HIMNO NACIONAL', 512, 390, 42, { w: 600, st: 'normal', c: '#f0cc74' }); text(g, c.name.toUpperCase(), 512, 498, 124, { w: 900, max: 940 });
  },
  // broma de realización: cartel de videovigilancia para la grada
  gag(g, _, w = W, h = H) {
    stage(g, w, h); g.fillStyle = '#ffd91a'; g.fillRect(0, 0, W, H); g.strokeStyle = '#0a0f26'; g.lineWidth = 14; g.strokeRect(24, 24, W - 48, H - 48);
    g.save(); g.translate(512, 156); g.rotate(-0.09); g.fillStyle = '#0a0f26'; g.fillRect(-120, -52, 176, 104); g.beginPath(); g.moveTo(64, -22); g.lineTo(122, -50); g.lineTo(122, 50); g.lineTo(64, 22); g.fill(); g.beginPath(); g.arc(-74, -74, 34, 0, 7); g.arc(8, -80, 40, 0, 7); g.fill();
    g.fillStyle = '#ffd91a'; g.beginPath(); g.arc(-74, -74, 11, 0, 7); g.arc(8, -80, 13, 0, 7); g.fill(); g.beginPath(); g.arc(-62, -10, 7, 0, 7); g.arc(-4, -10, 7, 0, 7); g.fill(); g.strokeStyle = '#ffd91a'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.arc(-33, 4, 26, 0.25, Math.PI - 0.25); g.stroke(); g.restore();
    text(g, 'SONRÍE', 512, 330, 188, { w: 900, c: '#0a0f26', max: 900 }); text(g, 'TE ESTAMOS GRABANDO', 512, 466, 92, { w: 800, c: '#0a0f26', max: 900 });
  },
};
const telas = new Map(), tela = (c) => { if (!telas.has(c.id)) telas.set(c.id, flagCanvas(c, 768, 512)); return telas.get(c.id); };

// Entrada única para la dirección: pintar(g, 'equipo' | 'jugador' | 'todos' | 'versus' | 'gol' | 'campeones' | 'dep' | 'var' | 'himno' | 'gag' | 'titulo', dato, { teams, people })
export function pintar(g, tipo, dato, { teams = [], people = [], t = 0 } = {}) {
  const w = g.canvas.width, h = g.canvas.height, P = screenPainter, pais = (d) => (d?.led && d.flag ? d : d?.country || teams[d]?.country || teams[0]?.country);
  if (tipo === 'equipo') P.versus(g, { countries: [pais(dato)] }, w, h);
  else if (tipo === 'jugador') P.player(g, { person: dato, photo: dato.photo || null }, w, h);
  else if (tipo === 'todos' || tipo === 'versus') P.versus(g, { countries: teams.map((t) => t.country), score: dato?.score }, w, h);
  else if (tipo === 'gol') P.goal(g, { country: pais(dato) }, w, h);
  else if (tipo === 'campeones') P.champions(g, { country: pais(dato), people: people.filter((p) => p.team === dato) }, w, h);
  else if (tipo === 'dep') P.dep(g, { country: pais(dato) }, w, h);
  else if (tipo === 'var') P.vareview(g, dato || {}, w, h);
  else if (tipo === 'himno') P.himno(g, { country: pais(dato), t }, w, h);
  else if (tipo === 'gag') P.gag(g, null, w, h);
  else P.title(g, null, w, h);
}

// ---- vallas LED -----------------------------------------------------------------
// Patrocinadores de la casa: [texto, fondo, tinta, coletilla]
export const SPONSORS = [
  ['Bar El Tercer Tiempo', '#3a1d0a', '#ffd36b', 'Aquí sí corres'], ['Neveras Paco', '#ffcf1a', '#14182b', 'El verdadero capitán'], ['LERELIO', '#1a5ddc', '#ffffff', 'Haciendo equipos desde ayer'], ['Seguros La Caída', '#0b7a45', '#ffffff', 'Te vas a caer igual'],
  ['Pinturas VAR', '#0a1030', '#6fe3ff', 'Líneas a mano alzada'], ['Funeraria El Descuento', '#111111', '#e8c566', 'Del 90 no pasas'], ['CROQUETAS MARI', '#c98a2b', '#1f1302', 'De diez en diez'], ['Excusas 24 h', '#7a2be0', '#ffffff', 'El sol, el césped, tu primo'],
  ['Autoescuela Tacón', '#ff6a13', '#ffffff', 'Se frena con la suela'], ['Bizum Pendiente', '#ffffff', '#d3122e', 'Luego te lo hago'], ['Bodas Me Opongo', '#ff4fa0', '#ffffff', 'Hable ahora'], ['Coches de choque Toni', '#14b8a6', '#06201d', '¡MEEEC!'],
  ['Motos La Llama', '#e11d2e', '#ffffff', 'Para la pachanga'], ['Peluquería El Flequillo', '#f3b98a', '#3a1d0a', 'Siempre en línea'], ['Sofás Suplencia', '#eef1f8', '#1b2f86', 'Ni te levantas'], ['Taxi al Bar', '#ffffff', '#14182b', 'Tarifa plana'],
];
// Una tira de 2048×64 que casa consigo misma por los lados (para desplazarla con wrap:'repeat'). from = por qué anunciante empieza
export function ledStrip(g, { from = 0, w = 2048, h = 64, n = 4 } = {}) {
  g.setTransform(1, 0, 0, 1, 0, 0); const q = w / n;
  for (let i = 0; i < n; i++) {
    const [t, bg, ink, tag] = SPONSORS[(from + i) % SPONSORS.length], x = Math.round(i * q), x1 = Math.round((i + 1) * q); g.save(); g.beginPath(); g.rect(x, 0, x1 - x, h); g.clip(); g.fillStyle = bg; g.fillRect(x, 0, x1 - x, h);
    g.font = font(h * 0.72, 900, 'condensed'); const a = Math.min(q * 0.56, g.measureText(t).width); g.font = font(h * 0.36, 600, 'condensed'); const b = Math.min(q * 0.4, g.measureText(tag).width), s = x + (q - a - b - h * 0.3) / 2; text(g, t, s, h * 0.54, h * 0.72, { w: 900, c: ink, a: 'left', max: q * 0.56 }); text(g, tag, s + a + h * 0.3, h * 0.55, h * 0.36, { w: 600, c: ink, a: 'left', max: q * 0.4 }); g.restore();
  }
}
// Mensaje único repetido con los colores de una selección: «¡GOOOL!», «CAMPEONES», «VAR»…
export function ledMessage(g, msg, country, { w = 2048, h = 64, n = 4 } = {}) {
  g.setTransform(1, 0, 0, 1, 0, 0); const col = main(country), q = w / n; g.fillStyle = col; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { text(g, msg, (i + 0.5) * q, h * 0.54, h * 0.8, { w: 900, c: on(col), max: q - h * 2.4 }); g.drawImage(flagCanvas(country, 192, 128), i * q - h * 0.6, h * 0.12, h * 1.14, h * 0.76); if (!i) g.drawImage(flagCanvas(country, 192, 128), w - h * 0.6, h * 0.12, h * 1.14, h * 0.76); }
}
