// Mueve la interfaz de partida, hecha con las piezas de ../arena/interfaz/: los ocho retratos, las barras de vida con su nombre, el mapa con sus pings y los avisos.
// Sale en arena, ocho y anillo; en contodo está apagada. Cuándo pasa cada cosa se lee de ../guion.json: de sus golpes, sus letras y su marcador.
import { ESCENAS } from '../guion.js';
import { PLANTA, PUESTOS } from '../arena/sitios.js';
import { retrato, barra, aviso as letrero } from '../arena/interfaz/interfaz.js';
import { ROTULOS, crea, pinza } from './util.js';

// [nombre, foto en media/ tal cual, recorte: x, y, lado, en tantos por uno, y nivel]. Van en el orden en que caen
const GENTE = [['Alex', 'jugadores/p1.jpg', [0.2, 0.08, 0.62], 16], ['Pol', 'jugadores/p4.jpg', [0.22, 0.1, 0.5], 17], ['Joan', 'jugadores/p8.jpg', [0.12, 0.05, 0.78], 18], ['Ana', 'convocados/figuras/ana-cara.webp', [0.08, 0.1, 0.84], 18], ['Álvaro', 'alvaro/alvaro.jpg', [0.36, 0.1, 0.62], 16], ['Mati', 'mati/hero.jpg', [0.37, 0.008, 0.3], 18], ['Lucas', 'jugadores/p2.jpg', [0.12, 0.02, 0.8], 17], ['Jordi', '', undefined, 18]];
const FALTA = 7;
const sua = (k) => { const x = pinza(k); return x * x * (3 - 2 * x); };
const de = (id) => ESCENAS.find((E) => E.id === id), golpe = (E, que) => E.golpes.find(([, q]) => q.includes(que))?.[0] ?? 1e3;

// ---------- qué se ve en cada momento: { hud, barras, mapa } de 0 a 1; entro(i): segundos que lleva dentro el jugador i, o negativo ----------
const A = de('arena'), O = de('ocho'), F = de('anillo');
const PINGS = A.golpes.filter(([, q]) => q === 'ping').map(([s]) => s), CAE = PINGS[1] + 0.25, SI = O.marca[1][0], PRENDE = golpe(O, 'prende'), COME = [O.planos[1].de, golpe(O, 'topan')], BAJA = F.planos[2].de, CALLA = golpe(F, 'silencio'), DING = golpe(F, 'ding');
const CAIDAS = GENTE.map(([n]) => golpe(A, n)), CORTA = A.planos.find((p, i) => i && p.corte).de, SOLO = A.planos.find((p) => /rueda/.test(p.pantalla)).de;      // cuando se deja la vista de arriba, y cuando se ve que falta uno
const MODO = {
  arena: (x) => { const k = 1 - sua((x - CAE) / 0.3); return { hud: sua(x / 0.4) * k, mapa: sua(x / 0.4) * k, barras: 1 - sua((x - CORTA) / 0.2), entro: (i) => x - CAIDAS[i], rueda: x > SOLO, vida: () => 1, pings: PINGS.map((s) => x - s) }; },
  ocho: (x) => { const k = sua((x - PRENDE) / 0.4); return { hud: k, mapa: k, barras: k * (1 - sua((x - O.carta.de) / 0.25)), entro: (i) => (i === FALTA ? x - SI : 9), rueda: x < SI, vida: () => 1, fuego: x - PRENDE, cerco: sua((x - COME[0]) / (COME[1] - COME[0])) }; },
  anillo: (x) => { const k = 1 - sua((x - F.planos[1].de) / 1), solas = x >= BAJA - 0.3 ? sua((x - BAJA + 0.3) / 0.3) : 0; return { hud: k, mapa: k, barras: Math.max(k, solas), entro: () => 9, vida: (i) => (x >= DING ? sua((x - DING) / 0.12) : x < BAJA ? 1 : 1 - (0.93 + 0.03 * Math.sin(i * 2.3)) * pinza((x - BAJA - 0.04 * i) / (CALLA - BAJA - 0.35)) ** 1.4), destello: x - DING, fuego: 9, cerco: 1 }; },
};
// Dónde van las barras mientras la escena no lo diga: los ocho en corro, por parejas, en fracciones de la imagen
const CORRO = [[0.25, 0.6], [0.31, 0.5], [0.42, 0.42], [0.54, 0.42], [0.65, 0.5], [0.71, 0.6], [0.41, 0.74], [0.55, 0.74]];

// ---------- el mapa: la planta de verdad (arena/sitios.js), con una cuña por equipo, el puesto de Jordi en el centro y el portal arriba ----------
const RADIO = 0.42, METRO = RADIO / PLANTA.muro, CENTRO = PLANTA.borde * METRO, PASO = (Math.PI * 2) / 9;      // en anchos de mapa; son ocho cuñas y el hueco del portal
const EQUIPO = [-120, 120, -40, 40].map((a) => (a * Math.PI) / 180);      // las cuatro parejas, contando desde abajo hacia la derecha
function mapa(g, l, M) {      // l: lo que mide el mapa, en puntos del lienzo
  const r = (k) => k * l, c = l / 2, en = (a, q) => [c + Math.sin(a) * r(q), c + Math.cos(a) * r(q)], disco = (q, x = c, y = c) => { g.beginPath(); g.arc(x, y, r(q), 0, 7); };
  g.fillStyle = '#1c1430'; g.fillRect(0, 0, l, l); disco(RADIO + 0.035); g.fillStyle = '#6d4b57'; g.fill(); disco(RADIO); g.fillStyle = '#d9b07c'; g.fill();
  const llega = RADIO + 0.02 + (CENTRO + 0.015 - RADIO - 0.02) * (M.cerco || 0), arde = M.fuego > 0;
  EQUIPO.forEach((a, i) => { const n = (M.entro(i * 2) >= 0) + (M.entro(i * 2 + 1) >= 0); if (!n) return; g.beginPath(); g.moveTo(c, c); g.arc(c, c, r(RADIO), Math.PI / 2 - a - PASO / 2, Math.PI / 2 - a + PASO / 2); g.closePath(); g.fillStyle = `rgba(63,143,216,${0.22 * n})`; g.fill(); });
  g.lineWidth = r(0.012); g.strokeStyle = '#2f6f9c'; for (let i = -4; i < 5; i++) { const a = i * PASO; g.beginPath(); g.moveTo(...en(a, CENTRO)); g.lineTo(...en(a, RADIO)); g.stroke(); }
  g.fillStyle = '#c8402f'; g.fillRect(c - r(0.05), c - r(RADIO + 0.035), r(0.1), r(0.035));      // el portal
  if (arde && M.cerco) { g.beginPath(); g.arc(c, c, r(RADIO + 0.035), 0, 2 * Math.PI); g.closePath(); g.moveTo(c + r(llega), c); g.arc(c, c, r(llega), 0, 2 * Math.PI, true); g.closePath(); g.fillStyle = '#3a1024c0'; g.fill(); }
  disco(CENTRO); g.fillStyle = '#e9cc95'; g.fill(); g.lineWidth = r(0.012); g.strokeStyle = '#ffd98a'; g.stroke();
  if (arde) { g.beginPath(); g.arc(c, c, r(llega), -1.57, -1.57 + 6.2832 * sua(M.fuego / 0.8)); g.lineWidth = r(0.026); g.strokeStyle = '#ff6a1f'; g.stroke(); g.lineWidth = r(0.009); g.strokeStyle = '#ffe08a'; g.stroke(); }
  for (let i = 0; i < 8; i++) { if (M.entro(i) < 0) continue; const [px, , pz] = PUESTOS[i].pos, q = METRO * (1 + (4.6 / Math.hypot(px, pz) - 1) * (M.cerco || 0)), [x, y] = i === FALTA ? [c, c] : [c + r(px * q), c + r(pz * q)]; disco(0.024, x, y); g.fillStyle = '#6ff08a'; g.fill(); g.lineWidth = r(0.008); g.strokeStyle = '#12351f'; g.stroke(); }
  for (const k of M.pings || []) {      // el ping: la señal cae sobre el puesto, rebota y suelta dos ondas
    if (k < 0) continue; g.strokeStyle = '#ffd95e';
    for (const [d, q] of [[0, 1], [0.12, 0.6]]) { const o = (k - d) / 0.75; if (o > 0 && o < 1) { g.globalAlpha = (1 - o) * q; disco(0.02 + 0.16 * Math.sqrt(o)); g.lineWidth = r(0.016); g.stroke(); } }
    g.globalAlpha = 1; const e = r(0.045), s = c - r(0.06) * Math.exp(-k * 6) * Math.abs(Math.cos(k * 11)); g.fillStyle = '#ffd95e'; g.beginPath(); g.moveTo(c, s); g.lineTo(c - e * 0.62, s - e * 1.25); g.lineTo(c, s - e * 2); g.lineTo(c + e * 0.62, s - e * 1.25); g.closePath(); g.fill(); g.lineWidth = r(0.008); g.strokeStyle = '#3a2600'; g.stroke();
  }
}

// ---------- la capa ----------
export function partida(caja, url) {
  const todo = crea('div', 'cv-partida pa', caja), fila = crea('div', 'pa-fila', todo), cuadro = crea('canvas', 'cv-mapa', todo), g = cuadro.getContext('2d');
  const R = GENTE.map(([nombre, foto, corte], i) => { const e = retrato({ nombre, foto: foto && url(foto), corte }); (i % 2 ? fila.lastChild : crea('div', `pa-pareja${i === 4 ? ' pa-mitad' : ''}`, fila)).append(e); return { e, rueda: e.querySelector('.pa-rueda') }; });
  const si = crea('b', 'cv-si', R[FALTA].e.firstChild); si.textContent = 'J';      // Jordi no tiene foto: al entrar, su inicial
  const V = GENTE.map(([nombre, , , nivel]) => { const e = barra({ nombre, nivel }), lleno = e.querySelector('.pa-vida i'), pierde = document.createElement('u'); lleno.before(pierde); todo.append(e); return { e, lleno, pierde }; });
  let puesta = false, aviso = null, dicho = '';
  /** cabezas: ocho [x, y] en fracciones de la imagen, en el orden de GENTE, si la escena los da; null, el que no se vea */
  return (E, x, cabezas) => {
    const M = MODO[E.id]?.(x); if (!M && !puesta) return; puesta = !!M; todo.style.display = M ? 'block' : 'none'; if (!M) return;
    const w = caja.clientWidth, h = caja.clientHeight, d = Math.min(devicePixelRatio || 1, 2); todo.style.setProperty('--u', `${h / 1080}px`);
    fila.style.opacity = M.hud; fila.style.transform = `translate(-50%,${(1 - M.hud) * -30}%)`;
    R.forEach(({ e, rueda }, i) => { const k = M.entro(i), dentro = k >= 0, luz = dentro ? Math.exp(-k * 4) : 0; e.enciende(dentro || i === FALTA); e.style.filter = luz > 0.02 ? `brightness(${1 + 1.4 * luz})` : ''; e.style.transform = dentro ? `scale(${1 + 0.22 * Math.exp(-k * 7) * Math.cos(k * 16)})` : ''; if (rueda) { rueda.style.visibility = !dentro && M.rueda ? 'visible' : 'hidden'; rueda.style.transform = `rotate(${x * 300}deg)`; e.classList.toggle('falta', !dentro); si.style.visibility = dentro ? 'visible' : 'hidden'; } });
    V.forEach(({ e, lleno, pierde }, i) => {
      const k = M.entro(i), p = cabezas ? cabezas[i] : CORRO[i], ve = p && k > 0.12 && M.barras > 0; e.style.visibility = ve ? 'visible' : 'hidden'; if (!ve) return;
      const v = M.vida(i), atras = E.id === 'anillo' && x < DING ? Math.max(v, MODO.anillo(x - 0.3).vida(i)) : v; e.style.opacity = M.barras * sua((k - 0.12) / 0.2); e.style.left = `${p[0] * 100}%`; e.style.top = `${p[1] * 100}%`; e.vida(v); pierde.style.width = `${atras * 100}%`; lleno.style.filter = M.destello > 0 && M.destello < 0.5 ? `brightness(${1 + 2 * (1 - M.destello / 0.5)})` : ''; e.classList.toggle('poca', v < 0.3);
    });
    cuadro.style.visibility = M.mapa > 0 ? 'visible' : 'hidden';
    if (M.mapa > 0) { const l = Math.round(h * 0.25 * d); if (cuadro.width !== l) cuadro.width = cuadro.height = l; cuadro.style.opacity = M.mapa; mapa(g, l, M); }
    // los avisos, en el centro de arriba
    const L = E.letras?.find(([q, a, b]) => !ROTULOS[q] && x >= a && x < b), q = L ? L[0] : '';
    if (q !== dicho) { dicho = q; aviso?.remove(); aviso = null; if (q) { const [, t, n] = q.match(/^(.*?)(?:\s+(\d\/\d))?$/); aviso = letrero(t, n); aviso.classList.toggle('dentro', q.endsWith('CONECTADO')); todo.append(aviso); } }
    if (L) { const k = x - L[1]; aviso.style.opacity = pinza(k / 0.12) * pinza((L[2] - x) / 0.3); aviso.style.transform = `translateX(-50%) scale(${1 + 0.35 * Math.exp(-k * 12)})`; }
  };
}
