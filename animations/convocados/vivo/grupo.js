// El grupo: un móvil de noche. Entra el mensaje, nadie contesta, y el dedo duda y llama a todos. Un dibujo en 2D, con la misma forma que las escenas de otros.js.
// Segundos: entra en 1; «Visto por 7» en 4,8; el botón en 7; pulsa en 8,8 y la cámara se mete en la pantalla.
import { pinza } from './util.js';

const MENSAJE = ['ARENITA', 'TONTOS DE LOS', 'COJONES'], GRUPO = 'Los de siempre', GENTE = 'Alex, Álvaro, Ana, Joan, Jordi, Lucas, Mati, Pol';
export const MARCA = { entra: 1, visto: 4.8, boton: 7, pulsa: 8.8 };
const LETRA = 'Inter, "SF Pro Display", system-ui, sans-serif', AN = 800, AL = 1560, X = -AN / 2, ARRIBA = -470;      // el móvil, en puntos de una pantalla de 1080 de alto, con el cero en el centro
const sua = (a, b, x) => { const k = pinza((x - a) / (b - a)); return k * k * (3 - 2 * k); }, bota = (k) => (k <= 0 ? 0 : 1 - Math.exp(-7 * k) * Math.cos(9 * k));
const luces = Array.from({ length: 26 }, (_, i) => { const r = (n) => { const v = Math.sin((i + 1) * n) * 43758.5453; return v - Math.floor(v); }; return [r(12.98) * 2 - 1, r(78.23) * 1.1 - 0.75, 18 + r(37.7) * 62, r(4.1), r(9.7)]; });

// la habitación, desenfocada: se pinta una vez
function cuarto(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#0b0f1a'); f.addColorStop(0.62, '#141322'); f.addColorStop(1, '#07070c'); g.fillStyle = f; g.fillRect(0, 0, w, h);
  const k = h / 1080; g.globalCompositeOperation = 'lighter';
  for (const [x, y, r, tono, a] of luces) { const cx = w / 2 + x * w * 0.55, cy = h / 2 + y * h * 0.5, R = r * k, q = g.createRadialGradient(cx, cy, R * 0.2, cx, cy, R), col = tono < 0.6 ? '255,176,92' : tono < 0.85 ? '255,214,160' : '110,150,255', v = 0.05 + a * 0.16; q.addColorStop(0, `rgba(${col},${v})`); q.addColorStop(0.86, `rgba(${col},${v * 1.25})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-over'; const v = g.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.72)'); g.fillStyle = v; g.fillRect(0, 0, w, h); return c;
}
// el dedo, tan cerca de la cámara que no se enfoca
function dedo() {
  const c = document.createElement('canvas'); c.width = 420; c.height = 1000; const g = c.getContext('2d'); g.filter = 'blur(13px)'; g.translate(210, 60);
  const f = g.createLinearGradient(-115, 0, 125, 0); f.addColorStop(0, '#6b4030'); f.addColorStop(0.24, '#b98062'); f.addColorStop(0.6, '#7d4b39'); f.addColorStop(1, '#24130f'); g.fillStyle = f;
  g.beginPath(); g.moveTo(-88, 110); g.bezierCurveTo(-88, -26, 88, -26, 90, 110); g.bezierCurveTo(98, 330, 112, 520, 150, 980); g.lineTo(-104, 980); g.bezierCurveTo(-108, 560, -92, 330, -88, 110); g.fill();
  const u = g.createLinearGradient(0, 0, 0, 170); u.addColorStop(0, 'rgba(255,226,200,.5)'); u.addColorStop(1, 'rgba(255,226,200,0)'); g.fillStyle = u; g.beginPath(); g.ellipse(-4, 74, 58, 74, 0, 0, 7); g.fill(); return c;
}

export function grupo(lienzo, { ancho, alto, dpr }) {
  const g = lienzo.getContext('2d', { alpha: false }), D = dedo(); let fondo = null;
  const tam = (w, h, d) => { const a = Math.round(w * d), b = Math.round(h * d); if (lienzo.width === a && lienzo.height === b && fondo) return; lienzo.width = a; lienzo.height = b; fondo = cuarto(a, b); };
  const caja = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); }, texto = (t, x, y, peso, px, color, donde = 'left') => { g.font = `${peso} ${px}px ${LETRA}`; g.fillStyle = color; g.textAlign = donde; g.textBaseline = 'alphabetic'; g.fillText(t, x, y); };

  function pantalla(s) {
    g.fillStyle = '#e9e0d2'; g.fillRect(X, ARRIBA, AN, AL);      // el papel de detrás, con un dibujo que casi no se ve
    g.strokeStyle = 'rgba(120,96,60,.075)'; g.lineWidth = 4; for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { const x = X + 60 + j * 118 + (i % 2) * 56, y = ARRIBA + 230 + i * 112; g.beginPath(); if ((i + j) % 3 === 0) g.arc(x, y, 20, 0, 7); else if ((i + j) % 3 === 1) { g.moveTo(x - 20, y + 16); g.lineTo(x, y - 20); g.lineTo(x + 20, y + 16); g.closePath(); } else { g.moveTo(x - 22, y); g.quadraticCurveTo(x - 11, y - 20, x, y); g.quadraticCurveTo(x + 11, y + 20, x + 22, y); } g.stroke(); }
    // la cabecera
    g.fillStyle = '#1d6b5a'; g.fillRect(X, ARRIBA, AN, 176); texto('21:07', X + 52, ARRIBA + 44, 700, 27, '#ffffffd0'); caja(X + AN - 102, ARRIBA + 23, 50, 24, 7); g.strokeStyle = '#ffffffb0'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#ffffffd0'; g.fillRect(X + AN - 97, ARRIBA + 28, 15, 14);
    g.fillStyle = '#ffc861'; g.beginPath(); g.arc(X + 88, ARRIBA + 112, 40, 0, 7); g.fill(); g.fillStyle = '#7a4a12'; g.beginPath(); g.moveTo(X + 60, ARRIBA + 130); g.quadraticCurveTo(X + 76, ARRIBA + 92, X + 92, ARRIBA + 116); g.quadraticCurveTo(X + 104, ARRIBA + 100, X + 117, ARRIBA + 130); g.fill();
    texto(GRUPO, X + 148, ARRIBA + 108, 700, 42, '#fff'); texto(GENTE, X + 148, ARRIBA + 146, 500, 22, '#ffffffa8');
    // el mensaje
    const e = bota((s - MARCA.entra) / 0.42);
    if (e > 0) {
      const w = 640, h = 330, x = X + AN - 36 - w, y = ARRIBA + 226; g.save(); g.translate(x + w, y + h); g.scale(0.6 + 0.4 * e, 0.6 + 0.4 * e); g.globalAlpha = pinza((s - MARCA.entra) / 0.08); g.translate(-x - w, -y - h);
      g.shadowColor = 'rgba(60,40,10,.28)'; g.shadowBlur = 10; g.shadowOffsetY = 4; g.fillStyle = '#d8f8c4'; caja(x, y, w, h, [28, 28, 6, 28]); g.fill(); g.shadowColor = 'transparent';
      MENSAJE.forEach((l, i) => texto(l, x + 34, y + 88 + i * 78, 800, 70, '#10201a')); texto('21:07', x + w - 84, y + h - 20, 500, 24, '#4e7a5e', 'right');
      g.strokeStyle = s < MARCA.entra + 1.1 ? '#7f9b88' : '#3aa0e8'; g.lineWidth = 4; g.lineCap = g.lineJoin = 'round'; for (const d of [0, 14]) { g.beginPath(); g.moveTo(x + w - 70 + d, y + h - 29); g.lineTo(x + w - 62 + d, y + h - 21); g.lineTo(x + w - 45 + d, y + h - 40); g.stroke(); } g.restore();
    }
    g.globalAlpha = pinza((s - MARCA.visto) / 0.25); if (s > MARCA.visto) texto('Visto por 7', X + AN - 44, ARRIBA + 606, 600, 34, '#6b6257', 'right'); g.globalAlpha = 1;
    // la llamada: la pantalla se apaga alrededor del botón y late
    const l = s - MARCA.pulsa; if (l > 0) { const y = ARRIBA + 742; g.fillStyle = `rgba(10,8,14,${0.62 * sua(0, 0.7, l)})`; g.fillRect(X, ARRIBA, AN, AL); for (let i = 0; i < 4; i++) { const k = l / 0.9 - i * 0.28; if (k <= 0 || k >= 1) continue; g.strokeStyle = `rgba(255,197,87,${0.9 * (1 - k)})`; g.lineWidth = 16 * (1 - k) + 2; const r = 60 + k * 620; caja(-270 - r, y - r, 540 + 2 * r, 2 * r, r); g.stroke(); } }
    // el botón
    const b = bota((s - MARCA.boton) / 0.5);
    if (b > 0) {
      const p = sua(MARCA.pulsa - 0.05, MARCA.pulsa, s) * (1 - sua(MARCA.pulsa + 0.1, MARCA.pulsa + 0.22, s)), y = ARRIBA + 742 + (1 - b) * 90; g.save(); g.globalAlpha = pinza((s - MARCA.boton) / 0.15); g.translate(0, y); const q = 1 - 0.05 * p; g.scale(q, q);
      g.shadowColor = 'rgba(214,134,20,.55)'; g.shadowBlur = 34 * (1 - p); g.shadowOffsetY = 12 * (1 - p); g.fillStyle = p > 0.4 ? '#f0ad35' : '#ffc557'; caja(-330, -66, 660, 132, 66); g.fill(); g.shadowColor = 'transparent';
      g.save(); g.translate(-272, 0); g.fillStyle = '#251604'; g.rotate(-0.6); caja(-32, -12, 64, 18, 9); g.fill(); caja(-34, -8, 22, 28, 7); g.fill(); caja(12, -8, 22, 28, 7); g.fill(); g.restore(); texto('LLAMAR A TODOS', 38, 19, 800, 54, '#251604', 'center'); g.restore();
    }
  }

  function pinta(s) {
    const w = lienzo.width, h = lienzo.height, k = h / 1080, m = sua(MARCA.pulsa + 0.15, 10.6, s), z = (1 + 0.012 * Math.min(s, 9)) * (1 + 5 * m * m), foco = (ARRIBA + 742) * pinza(m * 1.8);      // casi quieta, y al final adentro
    g.setTransform(1, 0, 0, 1, 0, 0); const q = 1 + (z - 1) * 0.25; g.drawImage(fondo, w / 2 - (w * q) / 2, h / 2 - (h * q) / 2, w * q, h * q);
    g.setTransform(k * z, 0, 0, k * z, w / 2, h / 2 - foco * k * z); g.save();
    const luz = g.createRadialGradient(0, 0, 200, 0, 0, 1150); luz.addColorStop(0, 'rgba(236,226,206,.2)'); luz.addColorStop(1, 'rgba(236,226,206,0)'); g.fillStyle = luz; g.fillRect(-1200, -900, 2400, 1800);
    const c = g.createLinearGradient(X - 22, 0, X + AN + 22, 0); c.addColorStop(0, '#8b8f98'); c.addColorStop(0.012, '#2a2c33'); c.addColorStop(0.5, '#0c0d10'); c.addColorStop(0.988, '#1b1d22'); c.addColorStop(1, '#5d616b'); g.fillStyle = c; caja(X - 22, ARRIBA - 22, AN + 44, AL + 44, 104); g.fill(); g.fillStyle = '#030304'; caja(X - 14, ARRIBA - 14, AN + 28, AL + 28, 96); g.fill();
    caja(X, ARRIBA, AN, AL, 84); g.clip(); pantalla(s);
    const r = g.createLinearGradient(X, ARRIBA, X + AN * 0.9, ARRIBA + 900); r.addColorStop(0, 'rgba(255,255,255,.1)'); r.addColorStop(0.42, 'rgba(255,255,255,.035)'); r.addColorStop(0.425, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(X, ARRIBA, AN, AL); g.restore();
    // el dedo llega, se queda un momento en el aire y pulsa
    const va = sua(7.35, 7.95, s), duda = Math.sin(pinza((s - 7.9) / 0.75) * Math.PI) * 46, toca = sua(8.6, MARCA.pulsa, s), fuera = sua(8.98, 9.4, s);
    if (va > 0 && fuera < 1) { const y = ARRIBA + 742 - 26 + (1 - va) * 760 + 74 * (1 - toca) + duda + fuera * 900, x = 96 + (1 - va) * 150 + fuera * 200, e = 1.02 + 0.09 * (1 - toca); g.save(); g.translate(x, y); g.rotate(-0.17); g.scale(e, e); { const X0 = -26 - 26 * (1 - toca), v = g.createRadialGradient(X0, 60, 10, X0, 60, 150); v.addColorStop(0, `rgba(20,10,0,${0.3 + 0.2 * toca})`); v.addColorStop(1, 'rgba(20,10,0,0)'); g.fillStyle = v; g.fillRect(X0 - 160, -100, 320, 320); } g.drawImage(D, -210, -50); g.restore(); }
  }
  tam(ancho, alto, dpr); return { tam, pinta, fuera() { fondo = null; lienzo.width = lienzo.height = 0; } };
}
