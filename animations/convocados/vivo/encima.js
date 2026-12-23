// Lo que va encima de las escenas en vivo: letras, los rótulos de Mati y, en el mundo de cubos, la foto del cielo, la carta que cae y el «pum».
// En el vídeo de base ya va todo puesto, así que esto solo se enseña cuando la escena corre en vivo.
import * as MATI from '../mati/acto.js';
import { TRAMOS, LETRAS, cual } from './tramos.js';
import { crea, pinza } from './util.js';

const CARTA = new URL('./assets/carta-ana.webp', import.meta.url).href;
const GO = [[7, 12, 1], [84, 9, 1.25], [90, 42, 0.8], [3, 50, 0.75], [80, 68, 0.65]];
// azar fijo: el humo sale igual todas las veces
const dado = (n) => { let s = n; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };

function cubos(lienzo, foto) {
  const g = lienzo.getContext('2d'), im = new Image(), fo = new Image(); im.src = CARTA; fo.src = foto;
  const R = dado(4), U = (a, b) => a + (b - a) * R(), N = () => Math.sqrt(-2 * Math.log(R() || 1e-9)) * Math.cos(6.2832 * R()), CX = 718, TECHO = 264, CY = 405;      // centro y techo del ciervo, en una imagen de 1280 x 720
  const humo = [...Array.from({ length: 150 }, () => [N(), N(), U(0.5, 1), U(196, 250)]), ...[-1.9, -1.15, -0.4, 0.4, 1.15, 1.9].flatMap((u) => [-2.3, -1.3, -0.4, 0.5, 1.4, 2.2].map((v) => [u + U(-0.2, 0.2), v + U(-0.2, 0.2), U(0.5, 1), U(196, 250)]))].sort(() => R() - 0.5);
  const trozos = Array.from({ length: 120 }, () => [U(-Math.PI, 0), U(260, 980), U(8, 26), [[178, 84, 36], [206, 108, 52], [232, 214, 200], [120, 62, 30], [214, 160, 84]][Math.floor(R() * 5)]]);
  const caja = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, ocho = (v) => Math.floor(v / 8) * 8;
  let limpio = true;
  return (s) => {
    const hay = (s >= 7.94 && s <= 8.39) || s >= 15.45; if (!hay && limpio) return; limpio = !hay;
    const w = lienzo.clientWidth * Math.min(2, devicePixelRatio || 1), h = w * 9 / 16; if (Math.abs(lienzo.width - w) > 1) { lienzo.width = w; lienzo.height = h; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, lienzo.width, lienzo.height); if (!hay) return; g.setTransform(lienzo.width / 1280, 0, 0, lienzo.height / 720, 0, 0);
    if (s < 9) { if (fo.complete && fo.naturalWidth) g.drawImage(fo, 640 - 160 - 60, 360 - 160 - 90, 320, 320); return; }
    const e = s - 16.5;
    if (e >= 0) {
      for (const [a, v, t, c] of trozos) { const x = CX + Math.cos(a) * v * e, y = CY + Math.sin(a) * v * e + 620 * e * e, q = t * (1 - 0.3 * Math.min(1, e)); if (y < 640) { caja(`rgb(${c})`, x, y, q, q); caja(`rgb(${c.map((k) => k * 0.72)})`, x, y + q * 0.7, q, q * 0.3); } }
      const k = 1 - Math.exp(-e * 9); for (const [a, b, t, c] of humo) { const L = (52 + 60 * t) * (0.75 + 0.25 * k), x = CX + a * (62 + 34 * e) * (0.85 + 0.15 * k), y = CY + 8 + b * 52 * (0.85 + 0.15 * k) - 26 * e * t; caja(`rgb(${c},${c - 6},${c - 18})`, ocho(x - L / 2), ocho(y - L / 2), ocho(L) + 8, ocho(L) + 8); }
    }
    let x, y, an, an2;      // la carta: cae girando, se planta en el lomo y, con el «pum», sale por los aires
    if (s < 16) { const q = (s - 15.45) / 0.55; y = -160 + (TECHO + 64) * q * q; an = 40 * Math.cos(q * 7) * (1 - q); an2 = Math.cos((1 - q) * 9); x = CX + 60 * (1 - q); }
    else if (e < 0) { const q = s - 16; y = TECHO - 96 - 16 * Math.abs(Math.sin(q * 11)) * Math.exp(-q * 7); an = 7 * Math.sin(q * 16) * Math.exp(-q * 5); an2 = 1; x = CX; }
    else { y = TECHO - 96 - 700 * e + 420 * e * e; an = 300 * e; an2 = Math.cos(e * 11); x = CX + 90 * e; }
    const br = g.createRadialGradient(x, y, 20, x, y, 210); br.addColorStop(0, 'rgba(255,196,80,.5)'); br.addColorStop(1, 'rgba(255,196,80,0)'); g.fillStyle = br; g.fillRect(x - 210, y - 210, 420, 420);
    if (im.complete && im.naturalWidth) { const w2 = Math.max(6, 128 * Math.abs(an2)); g.save(); g.translate(x, y); g.rotate((-an * Math.PI) / 180); g.beginPath(); g.roundRect(-w2 / 2, -96, w2, 192, [11 * Math.abs(an2) + 0.1]); g.clip(); g.filter = 'brightness(1.35)'; g.drawImage(im, -w2 / 2, -96, w2, 192); g.restore(); }
    if (e >= 0 && e < 0.1) caja(`rgba(255,244,214,${0.82 * (1 - e / 0.1)})`, 0, 0, 1280, 720);
    if (s > 17.6) caja(`rgba(0,0,0,${Math.min(1, (s - 17.6) / 0.36)})`, 0, 0, 1280, 720);
  };
}

export function encima(caja, { foto }) {
  const todo = crea('div', 'cv-encima', caja), lienzo = crea('canvas', '', todo), pinta = cubos(lienzo, foto);
  const letras = LETRAS.map(([t, alto, y]) => { const e = crea('p', 'cv-letra', todo); e.textContent = t; e.style.fontSize = `calc(var(--alto) * ${alto / 100})`; e.style.setProperty('--y', y); return e; });
  const go = GO.map(([x, y, k]) => { const e = crea('span', 'cv-go', todo); e.textContent = 'ゴ'; e.style.cssText = `left:${x}%;top:${y}%;font-size:calc(var(--alto) * ${0.11 * k})`; return e; }), frase = crea('p', 'cv-frase', todo); frase.textContent = MATI.FRASE;
  return (t, vivo) => {
    todo.style.visibility = vivo ? 'visible' : 'hidden'; if (!vivo) return; const T = TRAMOS[cual(t)], x = t - T.de;
    LETRAS.forEach(([, , , a, b], i) => { letras[i].style.opacity = pinza(Math.min((t - a) / 0.5, (b - t) / 0.4)); });
    pinta(T.encima === 'cubos' ? x + T.desde : 0);
    const es = T.encima === 'mati', k = es && x < MATI.PLANO.frase ? MATI.suave(MATI.MARCA.stand, MATI.MARCA.stand + 0.2, x) : 0; frase.hidden = !(es && x >= MATI.MARCA.frase && x <= MATI.MARCA.ofrece + 0.1);
    go.forEach((e, i) => { e.style.opacity = k; if (k) e.style.transform = `translate(${Math.sin(x * 9 + i * 2) * 5}%,${Math.cos(x * 11 + i) * 5}%) rotate(${-8 + i * 5}deg)`; });
  };
}
