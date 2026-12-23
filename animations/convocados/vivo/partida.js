// La interfaz de partida: los ocho retratos, las barras de vida con su nombre, el mapa con sus pings y los avisos.
// Sale en las escenas con estilo 'partida' (arena, ocho y anillo). Cuándo pasa cada cosa se lee de ../guion.json: de sus golpes, sus letras y su marcador.
import { ESCENAS } from '../guion.js';
import { crea, pinza } from './util.js';

// [nombre, foto en media/ tal cual, recorte cuadrado: x, y, lado]. Sin foto, su inicial. Van en el orden en que caen
const GENTE = [['Alex', 'jugadores/p1.jpg'], ['Pol', 'jugadores/p4.jpg'], ['Joan'], ['Ana'], ['Álvaro', 'alvaro/alvaro.jpg', 118, 48, 202], ['Mati', 'mati/hero.jpg', 200, 8, 170], ['Lucas', 'jugadores/p2.jpg'], ['Jordi']];
const FALTA = 7;
const sua = (k) => { const x = pinza(k); return x * x * (3 - 2 * x); };
const de = (id) => ESCENAS.find((E) => E.id === id), golpe = (E, que) => E.golpes.find(([, q]) => q.includes(que))?.[0] ?? 1e3;

// ---------- qué se ve en cada momento: { hud, barras, mapa } de 0 a 1; entro(i): segundos que lleva dentro el jugador i, o negativo ----------
const A = de('arena'), O = de('ocho'), F = de('anillo');
const PINGS = A.golpes.filter(([, q]) => q === 'ping').map(([s]) => s), CAE = PINGS[1] + 0.25, LLENA = A.dura - 0.35;
const CAIDAS = GENTE.map(([n]) => golpe(A, n)), SI = O.marca[1][0], PUESTO = golpe(O, 'golpe'), PRENDE = golpe(F, 'prende'), BAJA = F.planos[2].de, CALLA = golpe(F, 'silencio'), DING = golpe(F, 'ding');
const MODO = {
  arena: (x) => ({ hud: sua(x / 0.4) * (1 - sua((x - CAE) / 0.3)), mapa: sua(x / 0.4), crece: sua((x - CAE) / (LLENA - CAE)), barras: 1 - sua((x - A.planos[4].de) / 0.2), entro: (i) => x - CAIDAS[i], rueda: x > A.planos[2].de, vida: () => 1, pings: PINGS.map((s) => x - s) }),
  ocho: (x) => { const k = x < PUESTO - 0.5 ? 0 : 1; return { hud: k, mapa: k, barras: k * (1 - sua((x - O.carta.de) / 0.25)), entro: (i) => (i === FALTA ? x - SI : 9), rueda: x < SI, vida: () => 1 }; },
  anillo: (x) => { const k = 1 - sua((x - F.planos[1].de) / 1), solas = x >= BAJA - 0.3 ? sua((x - BAJA + 0.3) / 0.3) : 0; return { hud: k, mapa: k, barras: Math.max(k, solas), entro: () => 9, vida: (i) => (x >= DING ? sua((x - DING) / 0.12) : x < BAJA ? 1 : 1 - (0.93 + 0.03 * Math.sin(i * 2.3)) * pinza((x - BAJA - 0.04 * i) / (CALLA - BAJA - 0.35)) ** 1.4), destello: x - DING, fuego: x - PRENDE }; },
};
// Dónde van las barras mientras la escena no lo diga: los ocho en corro, de dos en dos, en fracciones de la imagen
const CORRO = [[0.25, 0.6], [0.31, 0.5], [0.42, 0.42], [0.54, 0.42], [0.65, 0.5], [0.71, 0.6], [0.41, 0.74], [0.55, 0.74]];

// ---------- el mapa: la arena y, enfrente, Mallorca. Se dibuja en cada tamaño, así que al llenar la pantalla no se emborrona ----------
const MALLORCA = [[0.05, 0.52], [0.16, 0.42], [0.3, 0.3], [0.45, 0.2], [0.58, 0.1], [0.7, 0.02], [0.74, 0.1], [0.68, 0.17], [0.76, 0.22], [0.84, 0.2], [0.8, 0.31], [0.92, 0.3], [0.98, 0.42], [0.92, 0.6], [0.84, 0.74], [0.72, 0.86], [0.62, 0.94], [0.54, 0.84], [0.44, 0.72], [0.36, 0.62], [0.28, 0.6], [0.24, 0.68], [0.13, 0.65]];
const ISLA = [0.66, 0.1, 0.27], ALLI = [ISLA[0] + 0.27 * ISLA[2], ISLA[1] + 0.52 * ISLA[2]], ARENA = [0.34, 0.64, 0.23];      // la isla: esquina y ancho; Palma; la arena: centro y radio
function mapa(g, w, h, lado, ox, oy, M) {      // lado: lo que mide el mapa; ox, oy: su esquina en el lienzo
  const X = (x) => ox + x * lado, Y = (y) => oy + y * lado, r = (k) => k * lado;
  const mar = g.createRadialGradient(X(0.4), Y(0.6), 0, X(0.4), Y(0.6), r(0.9)); mar.addColorStop(0, '#1d5a66'); mar.addColorStop(1, '#0a2433'); g.fillStyle = mar; g.fillRect(0, 0, w, h);
  g.lineJoin = 'round';
  const tierra = (P, a, b) => { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.lineWidth = r(0.022); g.strokeStyle = '#2f7f83'; g.stroke(); g.lineWidth = r(0.006); g.strokeStyle = b; g.stroke(); g.fillStyle = a; g.fill(); };
  tierra(Array.from({ length: 26 }, (_, i) => { const a = i / 26 * 6.2832, q = ARENA[2] * (1.32 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7)); return [X(ARENA[0] + Math.cos(a) * q), Y(ARENA[1] + Math.sin(a) * q)]; }), '#b98d52', '#e7cd93');
  tierra(MALLORCA.map(([x, y]) => [X(ISLA[0] + x * ISLA[2]), Y(ISLA[1] + y * ISLA[2])]), '#5d7a45', '#d9c08a');
  g.beginPath(); g.arc(X(ARENA[0]), Y(ARENA[1]), r(ARENA[2]), 0, 7); g.fillStyle = '#d8b170'; g.fill(); g.lineWidth = r(0.01); g.strokeStyle = '#8a6330'; g.stroke();
  if (M.fuego > 0) { const k = M.fuego; g.beginPath(); g.arc(X(ARENA[0]), Y(ARENA[1]), r(ARENA[2] * (1.12 - 0.05 * pinza(k / 3))), -1.57, -1.57 + 6.2832 * sua(k / 0.8)); g.lineWidth = r(0.03); g.strokeStyle = '#ff6a1f'; g.stroke(); g.lineWidth = r(0.01); g.strokeStyle = '#ffe08a'; g.stroke(); }
  for (let i = 0; i < 8; i++) { if (M.entro(i) < 0) continue; const a = -2.36 + Math.floor(i / 2) * 1.5708 + (i % 2 ? 0.3 : -0.3), x = X(ARENA[0] + Math.cos(a) * ARENA[2] * 0.66), y = Y(ARENA[1] + Math.sin(a) * ARENA[2] * 0.66); g.beginPath(); g.arc(x, y, r(0.026), 0, 7); g.fillStyle = '#4fc3ff'; g.fill(); g.lineWidth = r(0.009); g.strokeStyle = '#06222f'; g.stroke(); }
  for (const k of M.pings || []) {      // el ping: la señal cae, rebota y suelta dos ondas
    if (k < 0) continue; const x = X(ALLI[0]), y = Y(ALLI[1]); g.strokeStyle = '#ffd95e';
    for (const [d, q] of [[0, 1], [0.12, 0.6]]) { const o = (k - d) / 0.75; if (o > 0 && o < 1) { g.globalAlpha = (1 - o) * q; g.beginPath(); g.arc(x, y, r(0.02 + 0.13 * Math.sqrt(o)), 0, 7); g.lineWidth = r(0.014); g.stroke(); } }
    g.globalAlpha = 1; const e = r(0.034), s = y - r(0.05) * Math.exp(-k * 6) * Math.abs(Math.cos(k * 11)); g.fillStyle = '#ffd95e'; g.beginPath(); g.moveTo(x, s); g.lineTo(x - e * 0.62, s - e * 1.25); g.lineTo(x, s - e * 2); g.lineTo(x + e * 0.62, s - e * 1.25); g.closePath(); g.fill(); g.lineWidth = r(0.007); g.strokeStyle = '#3a2600'; g.stroke();
  }
}

// ---------- la capa ----------
export function partida(caja, url) {
  const todo = crea('div', 'cv-partida', caja), fila = crea('div', 'cv-retratos', todo), cuadro = crea('canvas', 'cv-mapa', todo), g = cuadro.getContext('2d'), aviso = crea('p', 'cv-aviso', todo);
  const R = GENTE.map(([n, foto, x, y, l], i) => {
    const e = crea('div', i === FALTA ? 'falta' : '', fila), c = crea('canvas', '', e), rueda = crea('i', '', e), k = c.getContext('2d'); c.width = c.height = 192;
    k.fillStyle = `hsl(${200 + i * 34} 38% 34%)`; k.fillRect(0, 0, 192, 192); k.fillStyle = '#f4e8cf'; k.font = '700 118px "Cinzel Convocados", serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(n[0], 96, 104);
    if (foto) { const im = new Image(); im.onload = () => { const s = l || Math.min(im.width, im.height); k.imageSmoothingQuality = 'high'; k.drawImage(im, x || 0, y || 0, s, s, 0, 0, 192, 192); }; im.src = url(foto); }
    return { e, c, rueda };
  });
  const V = GENTE.map(([n]) => { const e = crea('div', 'cv-vida', todo); crea('b', '', e).textContent = n; const barra = crea('span', '', e); return { e, lleno: crea('i', '', barra), pierde: crea('u', '', barra) }; });
  let puesta = false;
  /** cabezas: ocho [x, y] en fracciones de la imagen, en el orden de GENTE, si la escena los da; null, el que no se vea */
  return (E, x, cabezas) => {
    const M = MODO[E.id]?.(x); if (!M && !puesta) return; puesta = !!M; todo.style.display = M ? 'block' : 'none'; if (!M) return;
    const w = caja.clientWidth, h = caja.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    fila.style.opacity = M.hud; fila.style.transform = `translate(-50%,${(1 - M.hud) * -30}%)`;
    R.forEach(({ e, c, rueda }, i) => { const k = M.entro(i), dentro = k >= 0, g1 = dentro ? Math.exp(-k * 4) : 0; e.classList.toggle('dentro', dentro); c.style.opacity = dentro ? 1 : 0; c.style.filter = g1 > 0.02 ? `brightness(${1 + 1.6 * g1})` : ''; e.style.transform = dentro ? `scale(${1 + 0.22 * Math.exp(-k * 7) * Math.cos(k * 16)})` : ''; rueda.style.visibility = i === FALTA && !dentro && M.rueda ? 'visible' : 'hidden'; rueda.style.transform = `rotate(${x * 300}deg)`; });
    V.forEach(({ e, lleno, pierde }, i) => {
      const k = M.entro(i), p = cabezas ? cabezas[i] : CORRO[i], ve = p && k > 0.12 && M.barras > 0; e.style.visibility = ve ? 'visible' : 'hidden'; if (!ve) return;
      const v = M.vida(i, x), atras = E.id === 'anillo' && x < DING ? Math.max(v, MODO.anillo(x - 0.3).vida(i)) : v; e.style.opacity = M.barras * sua((k - 0.12) / 0.2); e.style.transform = `translate(${p[0] * w}px,${p[1] * h}px) translate(-50%,-100%)`; lleno.style.transform = `scaleX(${v})`; pierde.style.transform = `scaleX(${atras})`; lleno.style.filter = M.destello > 0 && M.destello < 0.5 ? `brightness(${1 + 2 * (1 - M.destello / 0.5)})` : ''; e.classList.toggle('poca', v < 0.3);
    });
    // el mapa: en su esquina o, tras los pings, creciendo hasta llenar la pantalla con Mallorca en el centro
    cuadro.style.visibility = M.mapa > 0 ? 'visible' : 'hidden';
    if (M.mapa > 0) {
      const c = M.crece || 0, l = h * 0.27, m = h * 0.03, bw = l + (w - l) * c, bh = l + (h - l) * c, left = (w - l - m) * (1 - c), top = (h - l - m) * (1 - c), lado = l * (w * 3.4 / l) ** (c * c);
      const W = Math.round(bw * d), H = Math.round(bh * d); if (cuadro.width !== W || cuadro.height !== H) { cuadro.width = W; cuadro.height = H; } cuadro.style.cssText += `;left:${left}px;top:${top}px;width:${bw}px;height:${bh}px;opacity:${M.mapa};border-width:${(1 - c) * h * 0.005}px`;
      mapa(g, W, H, lado * d, (W - lado * d) * 0.5 + (0.5 - ALLI[0]) * lado * d * sua(c * 2), (H - lado * d) * 0.5 + (0.5 - ALLI[1]) * lado * d * sua(c * 2), M);
    }
    // los avisos, en el centro de arriba
    const L = E.letras?.find(([q, a, b]) => q !== 'LERELIO' && x >= a && x < b); aviso.style.visibility = L ? 'visible' : 'hidden';
    if (L) { const [q, a, b] = L, k = x - a; if (aviso.textContent !== q) aviso.textContent = q; aviso.classList.toggle('dentro', q.endsWith('CONECTADO')); aviso.style.opacity = pinza(k / 0.12) * pinza((b - x) / 0.3); aviso.style.transform = `translateX(-50%) scale(${1 + 0.35 * Math.exp(-k * 12)})`; }
  };
}
