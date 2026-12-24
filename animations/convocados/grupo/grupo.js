// El principio: el chat de los Macacos en un móvil, de noche. ARENITA; van contestando «va»; Álvaro manda una foto de ver una sola vez y «voy»; Jordi amaga; pasa el rato y el dedo pulsa LLAMAR A TODOS: el botón es ahora el dragón, llamando. Con pinta(FINAL + s), el mismo chat al acabar la película.
// Un dibujo en 2D con la forma de las escenas de vivo/otros.js: await grupo(lienzo, { ancho, alto, dpr, marcas }) → { tam, pinta(s), fuera }
import ICONO from '../llamada/icono.svg?raw';
import { FINAL, MARCAS, MARCAS_FINAL as F, escribe } from './marcas.js';


// [nombre, color del nombre, imagen, recorte x, y, lado]
const GENTE = {
  alex: ['Alex', '#7cc4ff', '/media/jugadores/p1.jpg'], pol: ['Pol', '#ff9ccf', '/media/jugadores/p4.jpg', 20, 20, 230], ana: ['Ana', '#ffb86b', '/media/selecciones/ana-foto.jpg', 60, 20, 500],
  mati: ['Mati', '#c7a6ff', '/media/mati/hero.jpg', 200, 8, 170], lucas: ['Lucas', '#7fe0b0', '/media/jugadores/p2.jpg'], jordi: ['Jordi', '#ffe07a', '/media/convocados/jordi/foto.png'],      // la de Jordi no va al repo: sin ella, su inicial
  alvaro: ['Álvaro', '#ff8f7a', '/media/alvaro/alvaro.jpg', 118, 48, 202], joan: ['Joan', '#9fd8e8', '/media/jugadores/p8.jpg'],
};
const LETRA = 'system-ui, "SF Pro Text", Inter, sans-serif', AN = 800, AL = 1640, X = -AN / 2, ARRIBA = -486, CABE = 168, SUELO = 486;      // el móvil, en puntos de una pantalla de 1080 de alto, con el cero en el centro
const pinza = (x) => Math.min(1, Math.max(0, x)), sua = (a, b, x) => { const k = pinza((x - a) / (b - a)); return k * k * (3 - 2 * k); }, bota = (k) => (k <= 0 ? 0 : 1 - Math.exp(-7 * k) * Math.cos(9 * k)), mez = (a, b, k) => a + (b - a) * k;
const [DRAGON, HUECOS] = [...ICONO.matchAll(/ d="([^"]+)"/g)].map((m) => new Path2D(m[1]));      // el dragón que llama, en una caja de 100
const HUECO = 14, ALTO = { fin: 58, arenita: 330, dice: 112, foto: 150, escribe: 78 };
const luces = Array.from({ length: 26 }, (_, i) => { const r = (n) => { const v = Math.sin((i + 1) * n) * 43758.5453; return v - Math.floor(v); }; return [r(12.98) * 2 - 1, r(78.23) * 1.1 - 0.75, 18 + r(37.7) * 62, r(4.1), r(9.7)]; });
const lienzoDe = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
import { rutaLocal } from '../vivo/privados.js';
const imagen = (src) => new Promise((r) => { const i = new Image(); i.onload = () => i.decode().then(() => r(i), () => r(i)); i.onerror = () => r(null); i.src = rutaLocal(src); });

// la habitación, desenfocada: se pinta una vez
function cuarto(w, h) {
  const [c, g] = lienzoDe(w, h), f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#0b0f1a'); f.addColorStop(0.62, '#141322'); f.addColorStop(1, '#07070c'); g.fillStyle = f; g.fillRect(0, 0, w, h);
  const k = h / 1080; g.globalCompositeOperation = 'lighter';
  for (const [x, y, r, tono, a] of luces) { const cx = w / 2 + x * w * 0.55, cy = h / 2 + y * h * 0.5, R = r * k, q = g.createRadialGradient(cx, cy, R * 0.2, cx, cy, R), col = tono < 0.6 ? '255,176,92' : tono < 0.85 ? '255,214,160' : '110,150,255', v = 0.05 + a * 0.16; q.addColorStop(0, `rgba(${col},${v})`); q.addColorStop(0.86, `rgba(${col},${v * 1.25})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-over'; const v = g.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.72)'); g.fillStyle = v; g.fillRect(0, 0, w, h); return c;
}
// el dedo, tan cerca de la cámara que no se enfoca
function dedo() {
  const [c, g] = lienzoDe(420, 1000); g.filter = 'blur(13px)'; g.translate(210, 60);
  const f = g.createLinearGradient(-115, 0, 125, 0); f.addColorStop(0, '#6b4030'); f.addColorStop(0.24, '#b98062'); f.addColorStop(0.6, '#7d4b39'); f.addColorStop(1, '#24130f'); g.fillStyle = f;
  g.beginPath(); g.moveTo(-88, 110); g.bezierCurveTo(-88, -26, 88, -26, 90, 110); g.bezierCurveTo(98, 330, 112, 520, 150, 980); g.lineTo(-104, 980); g.bezierCurveTo(-108, 560, -92, 330, -88, 110); g.fill();
  const u = g.createLinearGradient(0, 0, 0, 170); u.addColorStop(0, 'rgba(255,226,200,.5)'); u.addColorStop(1, 'rgba(255,226,200,0)'); g.fillStyle = u; g.beginPath(); g.ellipse(-4, 74, 58, 74, 0, 0, 7); g.fill(); return c;
}
// la cara en redondo; la del grupo es un mono dibujado
function cara([nombre, color], im, [x, y, l] = []) {
  const [c, g] = lienzoDe(192, 192); g.beginPath(); g.arc(96, 96, 96, 0, 7); g.clip(); g.imageSmoothingQuality = 'high';
  if (im) { const lado = l ?? Math.min(im.width, im.height); g.drawImage(im, x ?? (im.width - lado) / 2, y ?? (im.height - lado) / 2, lado, lado, 0, 0, 192, 192); } else { g.fillStyle = color; g.fillRect(0, 0, 192, 192); g.fillStyle = '#1a1420'; g.font = `800 100px ${LETRA}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nombre[0], 96, 102); }
  return c;
}
function mono() {
  const [c, g] = lienzoDe(192, 192), o = (x, y, a, b, k) => { g.fillStyle = k; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); }; o(96, 96, 96, 96, '#ffc557');
  for (const x of [36, 156]) { o(x, 92, 25, 27, '#5b3521'); o(x, 92, 14, 16, '#eab58d'); } o(96, 90, 57, 58, '#5b3521'); o(76, 82, 25, 29, '#f3c8a3'); o(116, 82, 25, 29, '#f3c8a3'); o(96, 124, 45, 33, '#f3c8a3');
  for (const x of [78, 114]) { o(x, 84, 8, 11, '#1c120c'); o(x + 3, 80, 3, 3.5, '#fff'); } o(89, 111, 3.5, 3, '#7b4b33'); o(103, 111, 3.5, 3, '#7b4b33'); g.fillStyle = '#7a2430'; g.beginPath(); g.moveTo(70, 124); g.quadraticCurveTo(96, 134, 122, 124); g.quadraticCurveTo(116, 152, 96, 152); g.quadraticCurveTo(76, 152, 70, 124); g.fill(); return c;
}

export async function grupo(lienzo, { ancho, alto, dpr, marcas }) {
  const M = { ...MARCAS, ...marcas }, g = lienzo.getContext('2d', { alpha: false }), D = dedo(), MONO = mono(); let fondo = null, papel = null, S = 0;
  const [original, ...caras] = await Promise.all([imagen(M.fotoUrl || new URL('./assets/foto.webp', import.meta.url).href), ...Object.values(GENTE).map((p) => imagen(p[2]))]), CARA = Object.fromEntries(Object.entries(GENTE).map(([q, p], i) => [q, cara(p, caras[i], p.slice(3))]));
  let foto = null; if (original) { const [c, q] = lienzoDe(original.width, original.height); q.drawImage(original, 0, 0); foto = c; }      // ya descomprimida: abrirla no da tirones
  // los mensajes, por orden: desde es cuándo se le ve escribir; quita, si deja de escribir sin mandar nada
  const LARGO = 'ya he salido, arenita?', CHARLA = [{ que: 'arenita', t: M.arenita }, ...M.va.map(([quien, t]) => ({ que: 'dice', quien, t, desde: escribe(t, M), dice: 'va' })), { que: 'foto', quien: 'alvaro', t: M.foto, desde: M.duda }, { que: 'dice', quien: 'alvaro', t: M.voy, desde: M.cierra - 0.4, dice: M.mensajes ? 'va' : 'voy' }];
  if (M.mensajes) {
    for (const [quien,t,dice] of M.mensajes) {
      CHARLA.push({que:'dice', quien, t, dice, desde: quien==='jordi' && t===M.jordi[1] ? M.jordi[0] : t});
    }
  } else CHARLA.push({ que: 'amaga', quien: 'jordi', desde: M.jordi[0], quita: M.jordi[1] });
  const DESPUES = [{ que: 'foto', quien: 'alvaro', t: -9 }, { que: 'dice', quien: 'alvaro', t: -9, dice: 'voy' }, { que: 'fin', t: -9 }, { que: 'dice', quien: 'jordi', t: F.sale, dice: LARGO }]; let final = false;
  const caja = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); }, texto = (t, x, y, peso, px, color, donde = 'left') => { g.font = `${peso} ${px}px ${LETRA}`; g.fillStyle = color; g.textAlign = donde; g.textBaseline = 'alphabetic'; g.fillText(t, x, y); };
  const redonda = (q, x, y, d) => g.drawImage(CARA[q] || MONO, x, y, d, d);

  // el papel de detrás: hojas y plátanos que casi no se ven
  function hazPapel(k) {
    const [c, q] = lienzoDe(Math.ceil(AN * k), Math.ceil(1100 * k)); q.scale(k, k); const f = q.createLinearGradient(0, 0, 0, 1100); f.addColorStop(0, '#12161f'); f.addColorStop(1, '#0d1017'); q.fillStyle = f; q.fillRect(0, 0, AN, 1100); q.strokeStyle = 'rgba(160,180,215,.05)'; q.lineWidth = 4; q.lineCap = 'round';
    for (let i = 0; i < 11; i++) for (let j = 0; j < 8; j++) { q.save(); q.translate(40 + j * 112 + (i % 2) * 54, 40 + i * 104); q.rotate(((i * 7 + j * 5) % 12) * 0.52); q.beginPath(); if ((i + j) % 2) { q.arc(0, -14, 26, 0.35, 2.8); q.quadraticCurveTo(0, 26, 24, -5); } else { q.moveTo(-24, 0); q.quadraticCurveTo(0, -24, 24, 0); q.quadraticCurveTo(0, 24, -24, 0); q.lineTo(16, 0); } q.stroke(); q.restore(); }
    return c;
  }
  const tam = (w, h, d) => { const a = Math.round(w * d), b = Math.round(h * d); if (lienzo.width === a && lienzo.height === b && fondo) return; lienzo.width = a; lienzo.height = b; fondo = cuarto(a, b); papel = hazPapel(b / 1080); };

  // el dragón es la llamada: dorado, suena; gris, terminada
  function icono(x, y, r, fondo_, dragon) {
    g.save(); g.translate(x, y); g.scale(r / 48, r / 48); g.fillStyle = fondo_; g.beginPath(); g.arc(0, 0, 48, 0, 7); g.fill(); g.translate(-50, -50); g.fillStyle = dragon; g.fill(DRAGON); g.fillStyle = fondo_; g.fill(HUECOS); g.beginPath(); g.arc(83, 41, 1.7, 0, 7); g.fill(); g.restore();
  }
  const FIN = -172, finalizada = (y) => icono(FIN, y + 29, 23, '#4a5362', '#1a2230');
  const burbuja = (x, y, w, h, color, mia) => { g.fillStyle = 'rgba(0,0,0,.28)'; caja(x, y + 4, w, h, 30); g.fill(); g.fillStyle = color; caja(x, y, w, h, mia ? [30, 30, 8, 30] : [30, 30, 30, 8]); g.fill(); };
  const IZQ = X + 104;
  function mensaje(m, y, s) {
    if (m.que === 'fin') { g.fillStyle = 'rgba(40,48,64,.85)'; caja(-212, y, 424, 58, 29); g.fill(); finalizada(y); texto('Llamada finalizada', FIN + 42, y + 39, 600, 30, '#aab5c8'); return; }
    if (m.que === 'amaga' && s >= m.quita) return; const k = s - (m.t ?? Infinity), llega = k >= 0, e = bota((llega ? k : s - m.desde) / 0.42), mia = m.que === 'arenita'; if (e <= 0) return; const px = mia ? X + AN - 30 : IZQ, h = llega ? ALTO[m.que] : ALTO.escribe;
    g.save(); g.globalAlpha = pinza((llega ? k : s - m.desde) / 0.08); g.translate(px, y + h); g.scale(0.6 + 0.4 * e, 0.6 + 0.4 * e); g.translate(-px, -y - h);
    if (mia) {
      const w = 654, x = px - w; burbuja(x, y, w, h, '#ffc557', true); ['ARENITA', 'TONTOS DE LOS', 'COJONES'].forEach((l, i) => texto(l, x + 34, y + 88 + i * 78, 800, 70, '#241603')); texto('21:07', x + w - 84, y + h - 20, 500, 24, '#7d5a1c', 'right');
      g.strokeStyle = s < M.arenita + 1 ? '#a57c30' : '#1769c2'; g.lineWidth = 4; g.lineCap = g.lineJoin = 'round'; for (const d of [0, 14]) { g.beginPath(); g.moveTo(x + w - 70 + d, y + h - 29); g.lineTo(x + w - 62 + d, y + h - 21); g.lineTo(x + w - 45 + d, y + h - 40); g.stroke(); }
    } else {
      redonda(m.quien, X + 24, y + h - 66, 66); const [nombre, color] = GENTE[m.quien];
      if (!llega) { burbuja(IZQ, y, 138, h, '#232a37'); for (let i = 0; i < 3; i++) { const l = Math.max(0, Math.sin((s - m.desde) * 7 - i * 0.9)); g.fillStyle = `rgba(214,224,242,${0.4 + 0.6 * l})`; g.beginPath(); g.arc(IZQ + 41 + i * 28, y + h / 2 - 9 * l, 9, 0, 7); g.fill(); } }
      else if (m.que === 'dice') { g.font = `600 50px ${LETRA}`; const w = Math.max(252, g.measureText(m.dice).width + 140); burbuja(IZQ, y, w, h, '#232a37'); texto(nombre, IZQ + 28, y + 40, 700, 27, color); texto(m.dice, IZQ + 28, y + 89, 600, 50, '#f2f5fb'); texto(m.t === F.sale ? '02:14' : '21:07', IZQ + w - 22, y + 92, 500, 22, '#8d98ab', 'right'); }
      else {
        const vista = final || s > M.cierra - 0.1, p = sua(M.abre - 0.05, M.abre, s) * (1 - sua(M.abre + 0.1, M.abre + 0.2, s)); burbuja(IZQ, y, 432, h, p > 0.3 ? '#343e50' : '#232a37'); texto(nombre, IZQ + 28, y + 40, 700, 27, color);
        g.save(); g.translate(IZQ + 62, y + 98); g.globalAlpha *= vista ? 0.45 : 1; g.strokeStyle = vista ? '#aab4c6' : '#ffc557'; g.lineWidth = 5; g.lineCap = 'round'; if (!vista) g.setLineDash([11, 9.2]); g.beginPath(); g.arc(0, 0, 32, 0, 6.2832); g.stroke(); g.setLineDash([]); if (!vista) texto('1', 0, 13, 800, 36, '#ffc557', 'center'); g.restore();
        texto(vista ? 'Abierta' : 'Foto', IZQ + 116, y + 94, 700, 42, vista ? '#8d98ab' : '#f2f5fb'); if (!vista) texto('Se ve una sola vez', IZQ + 116, y + 128, 500, 25, '#a9b4c7'); texto('21:07', IZQ + 410, y + 128, 500, 22, '#8d98ab', 'right');
      }
    }
    g.restore();
  }
  // dónde cae cada mensaje: al entrar empuja a los de arriba
  function sitios(s) {
    let y = 0; const L = (final ? DESPUES : CHARLA).map((m) => { const nace = m.desde ?? m.t, h = (ALTO.escribe + HUECO) * sua(nace - 0.02, nace + 0.22, s) + (m.t === undefined ? -(ALTO.escribe + HUECO) * sua(m.quita, m.quita + 0.25, s) : (ALTO[m.que] - ALTO.escribe) * sua(m.t - 0.02, m.t + 0.22, s)), a = y; y += h; return [m, a]; });
    const cabe = SUELO - (ARRIBA + CABE + 96) - (M.mensajes && !final ? 150 : 0), hoja = final ? 0 : 366 * sua(M.boton, M.boton + 0.35, s), sube = Math.max(0, y - (cabe - hoja)) * (final ? 0 : 1); S = ARRIBA + CABE + 96 - sube; return L.map(([m, a]) => [m, a + S]);
  }
  const botonY = M.mensajes ? 246 : 372;

  function pantalla(s) {
    if (foto && !final) g.drawImage(foto, X, ARRIBA, 4, 4); g.drawImage(papel, X, ARRIBA, AN, 1100); const L = sitios(s);
    if (!final) { const t = 'Mati ha cambiado el nombre a «Macacos»', y = S - 74; g.font = `500 25px ${LETRA}`; const w = g.measureText(t).width + 48; g.fillStyle = 'rgba(40,48,64,.85)'; caja(-w / 2, y, w, 46, 23); g.fill(); texto(t, 0, y + 32, 500, 25, '#aab5c8', 'center'); }
    for (const [m, y] of L) if (y > ARRIBA - 200) mensaje(m, y, s);
    if (final && s > F.visto) { g.globalAlpha = pinza((s - F.visto) / 0.25); texto('Visto por 7', IZQ + 8, L.at(-1)[1] + ALTO.dice + HUECO + 34, 600, 34, '#9aa6ba'); g.globalAlpha = 1; }
    // la cabecera
    g.fillStyle = '#1b212d'; g.fillRect(X, ARRIBA, AN, CABE); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(X, ARRIBA + CABE - 2, AN, 2);
    const b0 = final ? 0 : sua(M.salto - 0.12, M.salto + 0.1, s) * (1 - sua(M.salto + 0.75, M.salto + 1.1, s));      // el reloj crece para que se vea el salto
    g.save(); g.translate(X + 54, ARRIBA + 45); g.scale(1 + 0.8 * b0, 1 + 0.8 * b0); texto(final ? '02:14' : s < M.salto ? '21:07' : '21:52', 0, 11 * b0, 700, 27, b0 > 0.5 ? '#ffc557' : '#ffffffd0'); g.restore(); caja(-58, ARRIBA + 16, 116, 32, 16); g.fillStyle = '#000'; g.fill(); caja(X + AN - 104, ARRIBA + 24, 50, 24, 7); g.strokeStyle = '#ffffffb0'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#ffffffd0'; g.fillRect(X + AN - 99, ARRIBA + 29, 15, 14);
    g.strokeStyle = '#dfe6f3'; g.lineWidth = 6; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(X + 42, ARRIBA + 92); g.lineTo(X + 26, ARRIBA + 110); g.lineTo(X + 42, ARRIBA + 128); g.stroke(); g.drawImage(MONO, X + 66, ARRIBA + 68, 84, 84);
    texto('Macacos', X + 170, ARRIBA + 106, 800, 42, '#fff'); const quien = L.filter(([m]) => m.desde && s >= m.desde && s < (m.t ?? m.quita)).map(([m]) => GENTE[m.quien][0]);
    texto(quien.length > 1 ? `${quien.length} están escribiendo…` : quien.length ? `${quien[0]} está escribiendo…` : 'Alex, Álvaro, Ana, Jordi, Lucas, Mati, Pol, tú', X + 170, ARRIBA + 143, 500, 24, quien.length ? '#ffc557' : '#9aa6ba'); telefono(X + AN - 62, ARRIBA + 110, 0.62, '#dfe6f3');
    // la hoja de llamar
    if (final) { const n = sua(F.bloquea, F.bloquea + 0.12, s); if (n > 0) { g.fillStyle = `rgba(1,1,2,${n})`; g.fillRect(X, ARRIBA, AN, AL); g.globalAlpha = 1 - sua(F.bloquea + 0.2, F.fin - 0.05, s); finalizada(L.find(([m]) => m.que === 'fin')[1]); g.globalAlpha = 1; } return; }      // lo último que se apaga es el dragón
    const b = sua(M.boton, M.boton + 0.35, s);
    if (b > 0) {
      const l = s - M.pulsa, p = sua(M.pulsa - 0.05, M.pulsa, s) * (1 - sua(M.pulsa + 0.1, M.pulsa + 0.22, s)), y0 = botonY - 186 + (1 - b) * 400; g.fillStyle = `rgba(4,6,10,${0.3 * b + 0.45 * sua(0, 0.6, l)})`; g.fillRect(X, ARRIBA, AN, AL); g.fillStyle = '#1e2532'; caja(X, y0, AN, 1000, [48, 48, 0, 0]); g.fill();
      const c = sua(0.05, 0.28, l); g.globalAlpha = 1 - c;      // al pulsar, el botón se encoge y dentro está el dragón, llamando
      Object.keys(GENTE).forEach((q, i) => redonda(q, -268 + i * 67, y0 + 22, 66)); g.globalAlpha = 1;
      for (let i = 0; i < 4 && l > 0; i++) { const k = l / 0.9 - i * 0.28; if (k <= 0 || k >= 1) continue; g.strokeStyle = `rgba(255,199,95,${0.9 * (1 - k)})`; g.lineWidth = 16 * (1 - k) + 2; g.beginPath(); g.arc(0, botonY, 84 + k * 660, 0, 7); g.stroke(); }
      const late = 1 + 0.09 * c * Math.max(0, Math.sin(l * 13)), w = mez(300, 84, c), h = mez(66, 84, c); g.save(); g.translate(0, botonY + (1 - b) * 360); g.scale((1 - 0.05 * p) * late, (1 - 0.05 * p) * late); g.fillStyle = 'rgba(0,0,0,.3)'; caja(-w, -h + 10, 2 * w, 2 * h, h); g.fill(); g.fillStyle = p > 0.4 ? '#27a862' : '#33c777'; caja(-w, -h, 2 * w, 2 * h, h); g.fill();
      if (c < 1) { g.globalAlpha = 1 - pinza(c * 2.5); telefono(-226, 0, 0.95, '#fff'); texto(M.mensajes ? 'LLAMAR AL DRAGÓN' : 'LLAMAR A TODOS', 50, 18, 800, M.mensajes ? 44 : 50, '#fff', 'center'); }
      if (c > 0) { g.globalAlpha = c; g.shadowColor = 'rgba(255,190,80,.75)'; g.shadowBlur = 40 * late; icono(0, 0, 84, '#ffc75f', '#1b1410'); } g.restore();
      if (c > 0) { g.globalAlpha = c; texto('Llamando…', 0, botonY - 112, 800, 54, '#ffc75f', 'center'); g.globalAlpha = 1; }
    }
    // la foto: crece desde su mensaje hasta llenar la pantalla
    const a = sua(M.abre + 0.12, M.abre + 0.46, s) * (1 - sua(M.cierra - 0.3, M.cierra, s));
    if (a > 0 && foto) {
      const y = L.find(([m]) => m.que === 'foto')[1], x0 = mez(IZQ + 30, X, a), y0 = mez(y + 66, ARRIBA, a), w = mez(64, AN, a), h = mez(64, 1100, a); g.save(); g.globalAlpha = pinza(a * 5); caja(x0, y0, w, h, mez(32, 0, a)); g.clip(); g.fillStyle = '#000'; g.fillRect(x0, y0, w, h);
      const r = Math.max(w / foto.width, h / foto.height) * (1 + 0.05 * sua(M.abre, M.cierra, s)); g.drawImage(foto, x0 + w / 2 - foto.width * r / 2, y0 + h / 2 - foto.height * r / 2, foto.width * r, foto.height * r);
      g.globalAlpha = sua(0.7, 1, a); const v = g.createLinearGradient(0, ARRIBA, 0, ARRIBA + 230); v.addColorStop(0, 'rgba(0,0,0,.72)'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(X, ARRIBA, AN, 230);
      g.fillStyle = 'rgba(255,255,255,.3)'; caja(X + 44, ARRIBA + 58, AN - 88, 7, 4); g.fill(); g.fillStyle = '#fff'; caja(X + 44, ARRIBA + 58, Math.max(7, (AN - 88) * (1 - pinza((s - M.abre - 0.46) / (M.cierra - 0.3 - M.abre - 0.46)))), 7, 4); g.fill();
      redonda('alvaro', X + 44, ARRIBA + 84, 70); texto('Álvaro', X + 132, ARRIBA + 116, 700, 34, '#fff'); texto('Se ve una sola vez', X + 132, ARRIBA + 148, 500, 24, '#ffffffc0'); g.restore();
    }
  }
  function telefono(x, y, k, color) { g.save(); g.translate(x, y); g.rotate(-0.75); g.scale(k, k); g.fillStyle = color; caja(-36, -14, 72, 18, 9); g.fill(); caja(-38, -10, 24, 32, 8); g.fill(); caja(14, -10, 24, 32, 8); g.fill(); g.restore(); }

  // el dedo llega, se queda un momento en el aire y toca
  function toca(s, cuando, x, y, duda) {
    const va = sua(cuando - 0.75 - duda, cuando - 0.2 - duda, s), fuera = sua(cuando + 0.16, cuando + 0.55, s); if (va <= 0 || fuera >= 1) return; const t = sua(cuando - 0.17, cuando, s), aire = duda ? Math.sin(pinza((s - cuando + 0.2 + duda) / duda) * Math.PI) * 46 : 0;
    g.save(); g.translate(x + (1 - va) * 150 + fuera * 200, y - 26 + (1 - va) * 760 + 74 * (1 - t) + aire + fuera * 900); g.rotate(-0.17); const e = 1.02 + 0.09 * (1 - t), X0 = -26 - 26 * (1 - t); g.scale(e, e); const v = g.createRadialGradient(X0, 60, 10, X0, 60, 150); v.addColorStop(0, `rgba(0,0,0,${0.3 + 0.2 * t})`); v.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(X0 - 160, -100, 320, 320); g.drawImage(D, -210, -50); g.restore();
  }

  function pinta(s) {
    final = s >= FINAL; if (final) s -= FINAL;
    const w = lienzo.width, h = lienzo.height, k = h / 1080, m = final ? 0 : sua(M.pulsa + 0.12, M.fin + 0.25, s), z = (1 + 0.0006 * Math.min(s, M.pulsa) * 10) * (1 + 5 * m * m), foco = botonY * pinza(m * 1.8);      // casi quieta, y al final adentro
    g.setTransform(1, 0, 0, 1, 0, 0); const q = 1 + (z - 1) * 0.25; g.drawImage(fondo, w / 2 - (w * q) / 2, h / 2 - (h * q) / 2, w * q, h * q);
    g.setTransform(k * z, 0, 0, k * z, w / 2, h / 2 - foco * k * z); const flash = final ? 0 : sua(M.abre + 0.12, M.abre + 0.4, s) * (1 - sua(M.cierra - 0.3, M.cierra, s));
    const luz = g.createRadialGradient(0, 0, 200, 0, 0, 1150), n = 0.1 + 0.16 * flash; luz.addColorStop(0, `rgba(206,220,240,${final ? n * (1 - sua(F.bloquea, F.bloquea + 0.12, s)) : n})`); luz.addColorStop(1, 'rgba(206,220,240,0)'); g.fillStyle = luz; g.fillRect(-1200, -900, 2400, 1800); g.save();
    const c = g.createLinearGradient(X - 22, 0, X + AN + 22, 0); c.addColorStop(0, '#8b8f98'); c.addColorStop(0.012, '#2a2c33'); c.addColorStop(0.5, '#0c0d10'); c.addColorStop(0.988, '#1b1d22'); c.addColorStop(1, '#5d616b'); g.fillStyle = c; caja(X - 22, ARRIBA - 22, AN + 44, AL + 44, 104); g.fill(); g.fillStyle = '#030304'; caja(X - 14, ARRIBA - 14, AN + 28, AL + 28, 96); g.fill();
    caja(X, ARRIBA, AN, AL, 84); g.clip(); pantalla(s);
    const r = g.createLinearGradient(X, ARRIBA, X + AN * 0.9, ARRIBA + 900); r.addColorStop(0, 'rgba(255,255,255,.06)'); r.addColorStop(0.42, 'rgba(255,255,255,.02)'); r.addColorStop(0.425, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(X, ARRIBA, AN, AL); g.restore();
    if (final) return; const f = sitios(Math.min(s, M.abre)).find(([x]) => x.que === 'foto')[1]; toca(s, M.abre, IZQ + 250, f + 92, 0); toca(s, M.pulsa, 96, botonY, 0.75);
  }
  tam(ancho, alto, dpr); return { tam, pinta, caras: CARA, dur: M.fin, fuera() { fondo = papel = null; lienzo.width = lienzo.height = 0; } };
}
