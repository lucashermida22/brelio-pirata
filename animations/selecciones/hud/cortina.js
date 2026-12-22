// Cortinas de la realización: tapan el corte entre el partido y una escena secreta, y la vuelta. Tres clases:
//   tele   barras con los colores de los equipos y la marca de la cadena, como en cualquier retransmisión
//   ruido  la señal se va a nieve: alguien se ha colado en la emisión
//   negro  apagón
// Las mueve el reloj de la película y no CSS: si el primer fotograma de la escena tarda, la cortina espera cerrada.
//   const c = createCortina(padre, [color1, color2]); c.corta('tele', () => cambiaDeEscena()); y en cada fotograma c.paso(dt)
import './cortina.css';
import { mark } from './marca.js';

const T = { tele: [.36, .1, .46], ruido: [.3, .12, .34], negro: [.14, .16, .75] };      // segundos: tapar, aguantar, destapar
const lim = (x) => Math.min(1, Math.max(0, x)), sale = (x) => 1 - (1 - x) ** 3, entra = (x) => x * x * x;
const TIEMBLA = [0, .45, .12, .75, .3, 1, .85, 1];      // la nieve entra a parpadeos

export function createCortina(padre, [c1 = '#c8102e', c2 = '#ffd23f'] = []) {
  const root = document.createElement('div'); root.className = 'nh-cort'; root.hidden = true; root.setAttribute('aria-hidden', 'true');
  root.style.setProperty('--c1', c1); root.style.setProperty('--c2', c2);
  const capa = (c) => { const e = document.createElement('i'); e.className = c; root.append(e); return e; };
  const barras = ['a', 'b', 'c', 'd'].map(capa), nieve = document.createElement('canvas'), negro = capa('n'); nieve.width = 192; nieve.height = 108; root.append(nieve);
  const sello = document.createElement('b'), marca = mark(); sello.append(marca, 'LERELIO SPORT'); barras[3].append(sello); padre.append(root);
  const g = nieve.getContext('2d'), px = g.createImageData(192, 108), P = new Uint32Array(px.data.buffer);
  let clase = '', fase = '', u = 0, n = 0, al = null, semilla = 1;

  function pinta(k) {      // k: 0 fuera · 1 tapado del todo · 2 fuera por el otro lado
    if (clase === 'negro') { negro.style.opacity = k <= 1 ? k : (2 - k) ** 1.6; return; }
    if (clase === 'ruido') {
      const o = k <= 1 ? TIEMBLA[Math.floor(k * 7.99)] : 1 - sale(k - 1), raya = (semilla * 7919) % 108; nieve.style.opacity = o; if (!o) return;
      for (let i = 0; i < P.length; i++) { semilla = (semilla * 1664525 + 1013904223) >>> 0; const v = (semilla >>> 24) * (Math.abs((i / 192 | 0) - raya) < 7 ? .95 : .62) | 0; P[i] = 0xff000000 | (Math.min(255, v + 16) << 16) | (v << 8) | v; }
      g.putImageData(px, 0, 0); return;
    }
    barras.forEach((e, i) => {      // la primera en llegar es la última en irse
      const j = k <= 1 ? i : 3 - i, q = lim((k <= 1 ? k : k - 1) * 1.45 - j * .15); e.style.transform = `translateX(${k <= 1 ? (sale(q) - 1) * 135 : entra(q) * 135}%) skewX(-16deg)`;
    });
    marca.style.transform = `rotate(${(k - 1) * 150}deg)`;
  }
  return {
    get ocupa() { return fase === 'tapa' || fase === 'quieta'; }, get tapa() { return fase === 'tapa'; }, tarda: (c) => T[c]?.[0] || 0,
    corta(c, f) { clase = T[c] ? c : 'tele'; fase = 'tapa'; u = n = 0; al = f; root.dataset.clase = clase; root.hidden = false; pinta(0); },
    paso(dt) {
      if (!fase) return; u += dt; const [a, b, c] = T[clase];
      if (fase === 'tapa') { pinta(Math.min(1, u / a)); if (u < a) return; fase = 'quieta'; u = 0; const f = al; al = null; try { f?.(); } catch (e) { console.error('[selecciones] cambio de escena', e); } } else if (fase === 'quieta') { pinta(1); if (++n > 2 && u >= b) { fase = 'destapa'; u = 0; } } else if (u >= c) { fase = ''; root.hidden = true; } else pinta(1 + u / c);
    },
    dispose() { fase = ''; al = null; root.remove(); },
  };
}
