// Página para ver las escenas de Ana en tiempo real, con un botón por escena. Clic en un botón: la pone desde el principio. Espacio: pausa. La barra mueve el momento. Suena la mezcla de verdad, media/selecciones/ana.mp3.
import { createEngine } from '../engine/index.js';
import { apertura, ESCENAS } from './prueba-ana-apertura.js';

const $ = (id) => document.getElementById(id), c = $('c'), aviso = $('aviso'), barra = $('barra'), botones = [];
const E = createEngine(c, { quality: 'high' }), mide = () => { const r = $('marco').getBoundingClientRect(); E.resize(Math.round(r.width), Math.round(r.height), Math.min(devicePixelRatio || 1, 1.5)); };
const son = new Audio('/media/selecciones/ana.mp3'); son.preload = 'auto';
// el reloj es el de la imagen: el sonido solo se recoloca si se separa más de una décima
const suena = () => { if (!anda) { son.pause(); return; } if (son.paused) { son.currentTime = u; son.play().catch(() => { $('fps').title = 'El navegador no deja sonar hasta que pulses un botón'; }); } else if (Math.abs(son.currentTime - u) > .1 && !son.seeking) son.currentTime = u; };
let escena = ESCENAS[0], u = 0, anda = false, antes = 0, n = 0, t0 = 0;
const marca = () => botones.forEach((b, i) => b.classList.toggle('ya', ESCENAS[i] === escena)), pinta = (quieta) => { if (quieta) E.still(u, 4); else E.frame(u); $('rot').style.opacity = u > 3.8 && u < 5.5 ? 1 : 0; barra.value = (u - escena[1]) / (escena[2] - escena[1]); };
const cuadro = (t) => {
  requestAnimationFrame(cuadro); const dt = Math.min(.1, (t - antes) / 1000); antes = t; if (!anda) { if (!son.paused) son.pause(); return; }
  u += dt; if (u >= escena[2]) { u = escena[2] - .001; anda = false; } pinta(); suena(); n++; if (t - t0 > 500) { $('fps').textContent = Math.round(n * 1000 / (t - t0)) + ' fps · ' + u.toFixed(1) + ' s'; n = 0; t0 = t; }
};
const pon = (s) => { escena = s; u = s[1]; marca(); anda = true; son.pause(); suena(); };
for (const s of ESCENAS) { const b = document.createElement('button'); b.textContent = s[0]; b.disabled = true; b.onclick = () => { pon(s); b.blur(); }; botones.push(b); $('nav').insertBefore(b, barra); }
barra.oninput = () => { if (botones[0].disabled) return; anda = false; u = Math.min(escena[2] - .001, escena[1] + barra.value * (escena[2] - escena[1])); pinta(true); };
addEventListener('keydown', (e) => { if (e.code !== 'Space' || botones[0].disabled) return; e.preventDefault(); if (!anda && u >= escena[2] - .01) u = escena[1]; anda = !anda; });
addEventListener('resize', () => { mide(); if (!botones[0].disabled && !anda) pinta(true); });
try {
  mide(); const { root } = await apertura(E); aviso.textContent = 'Calentando la tarjeta gráfica…'; await E.calienta(root, { tope: 20000 }); for (const t of [0, 9.3, 12, 14.2, 20, 45.1, 46.7, 62, 77.5, 81, 86, 88]) { E.frame(t); await new Promise(requestAnimationFrame); }
  window.VER = { E, pon, ESCENAS, ir: (t) => { anda = false; u = t; pinta(true); } }; botones.forEach((b) => { b.disabled = false; }); aviso.hidden = true; antes = t0 = performance.now(); requestAnimationFrame(cuadro); escena = ESCENAS[0]; marca(); E.still(0, 4);
} catch (e) { aviso.textContent = 'No ha podido arrancar: ' + e.message; console.error(e); }
