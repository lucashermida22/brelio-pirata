// Lo que va encima de las escenas. Lo de cada una: la foto del cielo y el «pum» en el mundo de cubos, y los ゴ de Mati.
// Y lo común a toda la película, que sale de ../guion.json: el marcador «¿ARENITA? n/8», las cartas de aumento, los rótulos y la interfaz de partida (partida.js).
import * as MATI from '../mati/acto.js';
import { CALLA, LLAMADAS, TRAMOS, cual, escena } from './tramos.js';
import { ICONO, tiembla } from '../llamada/icono.js';
import { creaCarta, pose } from '../carta/carta.js';
import { empieza, enMano } from './manos.js';
import { partida } from './partida.js';
import { ROTULOS, crea, pinza } from './util.js';

const GOS = [MATI.cuando(MATI.MARCA.stand), MATI.cuando(MATI.MARCA.empuja)];      // de cuándo a cuándo salen los ゴ
const GO = [[6, 24, 1], [84, 9, 1.25], [90, 42, 0.8], [3, 50, 0.75], [80, 68, 0.65]];
// azar fijo: el humo sale igual todas las veces
const dado = (n) => { let s = n; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };

function cubos(lienzo, foto) {
  const g = lienzo.getContext('2d'), fo = new Image(); fo.src = foto;
  const R = dado(4), U = (a, b) => a + (b - a) * R(), N = () => Math.sqrt(-2 * Math.log(R() || 1e-9)) * Math.cos(6.2832 * R()), CX = 718, CY = 405;      // centro del ciervo, en una imagen de 1280 x 720
  const humo = [...Array.from({ length: 150 }, () => [N(), N(), U(0.5, 1), U(196, 250)]), ...[-1.9, -1.15, -0.4, 0.4, 1.15, 1.9].flatMap((u) => [-2.3, -1.3, -0.4, 0.5, 1.4, 2.2].map((v) => [u + U(-0.2, 0.2), v + U(-0.2, 0.2), U(0.5, 1), U(196, 250)]))].sort(() => R() - 0.5);
  const trozos = Array.from({ length: 120 }, () => [U(-Math.PI, 0), U(260, 980), U(8, 26), [[178, 84, 36], [206, 108, 52], [232, 214, 200], [120, 62, 30], [214, 160, 84]][Math.floor(R() * 5)]]);
  const caja = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, ocho = (v) => Math.floor(v / 8) * 8;
  let limpio = true;
  return (s) => {
    const hay = (s >= 7.94 && s <= 8.39) || s >= 16.5; if (!hay && limpio) return; limpio = !hay;
    const w = lienzo.clientWidth * Math.min(2, devicePixelRatio || 1), h = w * 9 / 16; if (Math.abs(lienzo.width - w) > 1) { lienzo.width = w; lienzo.height = h; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, lienzo.width, lienzo.height); if (!hay) return; g.setTransform(lienzo.width / 1280, 0, 0, lienzo.height / 720, 0, 0);
    if (s < 9) { if (fo.complete && fo.naturalWidth) g.drawImage(fo, 640 - 160 - 60, 360 - 160 - 90, 320, 320); return; }
    const e = s - 16.5;
    if (e >= 0) {
      const queda = pinza((1.4 - e) / 0.5); if (queda) for (const [a, v, t, c] of trozos) { const x = CX + Math.cos(a) * v * e, y = CY + Math.sin(a) * v * e + 620 * e * e, q = t * (1 - 0.3 * Math.min(1, e)) * queda; if (y < 640) { caja(`rgb(${c})`, x, y, q, q); caja(`rgb(${c.map((k) => k * 0.72)})`, x, y + q * 0.7, q, q * 0.3); } }
      const k = 1 - Math.exp(-e * 9), va = pinza((1.45 - e) / 0.8); for (const [a, b, t, c] of humo) { if (!va) break; const L = (52 + 60 * t) * (0.75 + 0.25 * k) * va, x = CX + a * (62 + 34 * e) * (0.85 + 0.15 * k), y = CY + 8 + b * 52 * (0.85 + 0.15 * k) - 26 * e * t; caja(`rgb(${c},${c - 6},${c - 18})`, ocho(x - L / 2), ocho(y - L / 2), ocho(L) + 8, ocho(L) + 8); }
    }
    if (e >= 0 && e < 0.1) caja(`rgba(255,244,214,${0.82 * (1 - e / 0.1)})`, 0, 0, 1280, 720);
  };
}

// ---------- lo común a todas las escenas: el marcador, las cartas de aumento y los rótulos ----------
const sua = (k) => { const x = pinza(k); return x * x * (3 - 2 * x); }, bota = (k) => (k <= 0 ? 0 : 1 - Math.exp(-7 * k) * Math.cos(9 * k));

/** La carta de cada amigo, de metal y en directo (../carta): le llega volando, la coge y de su mano crece hacia la cámara (manos.js); la de Jordi sale en el centro. Se carga unos segundos antes y al irse suelta el lienzo, que la memoria va justa. */
export function cartas(dentro, url) {
  const L = TRAMOS.map((T) => T.E).filter((E, i, a) => E.carta && a.indexOf(E) === i).map((E) => ({ ...E.carta, E, de: E.de + empieza(E), a: E.de + E.carta.a, id: E.id === 'ocho' ? 'jordi' : E.id, centro: E.estilo === 'partida' }));
  const lienzo = crea('canvas', 'cv-carta', dentro); let c, pide = '', lista = '', suelto = true; lienzo.width = lienzo.height = 1; creaCarta(lienzo, { fotos: url('convocados/cartas/') }).then((x) => { c = x; }, (e) => console.warn('carta', e));
  return (t) => {
    const A = L.find((q) => t >= q.de - 5 && t < q.a), va = A && lista === A.nombre && t >= A.de - 1; lienzo.style.visibility = va ? 'visible' : 'hidden'; if (!c) return;
    if (A && pide !== A.nombre) { pide = A.nombre; c.prepara(A.id, A.color).then((ya) => { if (ya) lista = A.nombre; else if (pide === A.nombre) pide = ''; }, () => {}); }
    if (!va) { if (!A && !suelto) { suelto = true; lienzo.width = lienzo.height = 1; c.limpia(); } return; }
    const h = Math.round(Math.min(1440, lienzo.clientHeight * Math.min(2, devicePixelRatio || 1))), w = Math.round(h * lienzo.clientWidth / Math.max(1, lienzo.clientHeight)); if (lienzo.height !== h || lienzo.width !== w) { lienzo.width = w; lienzo.height = h; }
    // un segundo antes ya se pinta, casi transparente: hacerlo por primera vez al entrar costaría un tirón
    suelto = false; lienzo.classList.toggle('centro', A.centro); const k = t - A.de, H = dentro.clientHeight, W = dentro.clientWidth, alto = lienzo.clientHeight, m = enMano(A.E, Math.max(t, A.de) - A.E.de, H / W);
    if (!m) { const p = pose(Math.max(0, k), A.a - t); lienzo.style.opacity = k < 0 ? 0.002 : p.ve; lienzo.style.transform = ''; c.pinta({ ...p, alto: 0.7 * p.tam, y: p.sube }); return; }
    // el lienzo va detrás de la carta, con ella en el centro: así basta uno pequeño
    lienzo.style.opacity = k < 0 ? 0.002 : m.ve; lienzo.style.transform = `translate(${m.x * W - lienzo.clientWidth / 2}px,${m.y * H - alto / 2}px)`; c.pinta({ ...m, x: 0, y: 0, alto: m.alto * H / alto, tapa: m.tapa.map((q) => q.map(([x, y]) => [(x - m.x) * W / alto, (m.y - y) * H / alto])) });
  };
}

function comunes(caja, url) {
  const juego = partida(caja, url), todo = crea('div', 'cv-comun', caja), marca = crea('div', 'cv-marca', todo), pide = crea('b', '', marca), dragon = crea('span', '', pide), frase = crea('span', '', pide), cuantos = crea('i', '', marca);
  const carta = cartas(todo, url), letra = crea('p', '', todo), dice = crea('span', '', letra), debajo = crea('small', '', letra); let iba = ''; dragon.innerHTML = ICONO; frase.textContent = '¿ARENITA?';
  const di = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  return (t, cabezas) => {
    const E = escena(t), x = t - E.de, R = E.letras?.find(([q, a, b]) => ROTULOS[q] && x >= a && x < b); juego(E, x, cabezas);
    // el marcador (en la partida cuentan los retratos): entra cuando empieza a sonar, y con cada sí el número salta
    const L = LLAMADAS.find((q) => q.quien === E.id), M = E.estilo === 'partida' || !E.marca ? null : L && L.de - E.de < E.marca[0][0] ? [[L.de - E.de, E.marca[0][1]], ...E.marca.slice(1)] : E.marca, i = M ? M.reduce((k, [s], n) => (x >= s ? n : k), -1) : -1; marca.style.visibility = i >= 0 ? 'visible' : 'hidden';
    if (i >= 0) { const [s, n] = M[i], k = x - s, golpe = i ? Math.exp(-k * 7) * Math.cos(k * 22) : 0; di(cuantos, `${n}/8`); marca.style.opacity = pinza((x - M[0][0]) / 0.18) * pinza((E.dura - x) / 0.25); marca.style.transform = `translateX(${(1 - sua((x - M[0][0]) / 0.3)) * -14}%) scale(${1 + 0.16 * golpe})`; cuantos.style.transform = `scale(${1 + 0.5 * Math.max(0, golpe)})`; cuantos.style.background = i && k < 0.35 ? '#fff4d8' : ''; cuantos.style.color = i && k < 0.35 ? '#251604' : ''; }
    // el dragón es la llamada: tiembla mientras suena y se pone verde cuando descuelgan
    dragon.hidden = !L;
    if (L && i >= 0) { const suena = t >= L.de && t < L.a && !(t >= CALLA[0] && t < CALLA[1]), v = suena ? tiembla(t - L.de) : 0; dragon.style.transform = `rotate(${v * 16}deg) scale(${1 + 0.1 * Math.abs(v)})`; dragon.classList.toggle('si', t >= L.a && L.fin === 'descuelga'); }
    carta(t);
    // los rótulos
    const forma = R ? ROTULOS[R[0]] : ''; if (forma !== iba) { iba = forma; letra.className = forma ? `cv-${forma}` : ''; letra.style.visibility = forma ? 'visible' : 'hidden'; }
    if (forma) { const [frase, a, b] = R, sub = E.letras.find(([, c, , que]) => que === 'sub' && c === a); di(dice, frase); di(debajo, sub ? sub[0] : ''); debajo.hidden = !sub; const k = x - a; letra.style.opacity = pinza(k / (forma === 'titulo' ? 0.5 : 0.08)) * pinza((b - x) / 0.35); letra.style.transform = forma === 'titulo' ? `scale(${1.05 - 0.05 * sua(k / 2.5)})` : `scale(${0.6 + 0.4 * bota(k / 0.4)})`; if (forma === 'titulo') letra.style.letterSpacing = `${0.05 + 0.012 * k}em`; }
  };
}

export function encima(caja, { url }) {
  const todo = crea('div', 'cv-encima', caja), lienzo = crea('canvas', '', todo), pinta = cubos(lienzo, url('jugadores/p2.jpg'));
  const go = GO.map(([x, y, k]) => { const e = crea('span', 'cv-go', todo); e.textContent = 'ゴ'; e.style.cssText = `left:${x}%;top:${y}%;font-size:calc(var(--alto) * ${0.11 * k})`; return e; });
  return {
    /** Lo de cada escena; vivo: si la que toca se está pintando */
    escena(t, vivo) {
      todo.style.visibility = vivo ? 'visible' : 'hidden'; if (!vivo) return; const T = TRAMOS[cual(t)], x = T.encima === 'mati' ? t - T.E.de : T.E.suyo(t - T.E.de);
      pinta(T.encima === 'cubos' ? x : 0); const k = T.encima === 'mati' ? MATI.suave(GOS[0], GOS[0] + 0.2, x) * (1 - MATI.suave(GOS[1] - 0.2, GOS[1], x)) : 0;
      go.forEach((e, i) => { e.style.opacity = k; if (k) e.style.transform = `translate(${Math.sin(t * 9 + i * 2) * 5}%,${Math.cos(t * 11 + i) * 5}%) rotate(${-8 + i * 5}deg)`; });
    },
    /** Se monta después, para que quede por encima de los cambios de escena */
    comun: () => comunes(caja, url),
  };
}
