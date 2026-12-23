// Solo la partida jugable, sin el resto de la escena (npm run dev → /animations/selecciones/tools/ver-partida.html). ?quieto: sin reloj propio, para avanzarla a mano con VER.avanza(segundos)
import { createEngine } from '../engine/index.js';
import { loadFont } from '../people/kits.js';
import T from '../galletas/tiempos.json';
import { buildPartida as buildDibujos } from '../galletas/partida.js';
import { casa } from '../galletas/partida/vista.js';
import { PIEZAS } from '../galletas/tablero.js';
import { buildPartida } from '../galletas/partida/partida.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), quieto = Q.has('quieto'), E = createEngine($('c'), { quality: 'high', preserve: quieto }), mide = () => E.resize(innerWidth, innerHeight, quieto ? 1 : Math.min(devicePixelRatio || 1, 1.5));
let P = null, antes = 0, n = 0, t0 = 0, t = 0; const pinta = (dt, dibuja = true) => { t += dt; const c = P.paso(dt); Object.assign(E.cam, c); if (dibuja) E.frame(t); P.despues(dt); };
const cuadro = (a) => { requestAnimationFrame(cuadro); const d = Math.min(.1, (a - antes) / 1000); antes = a; if (!P.jugando) return; pinta(d); n++; if (a - t0 > 500) { $('fps').textContent = Math.round(n * 1000 / (a - t0)) + ' fps'; n = 0; t0 = a; } };
try {
  mide(); await loadFont?.(); const J = await buildDibujos(E, { G: T.golpes, P: T.partida, PIEZAS }); E.lights = []; E.points = []; E.halos = []; E.fog.density = 0; E.clear = [.02, .035, .045]; Object.assign(E.post, { pelicula: 0, exposure: .98, contrast: .10, sat: 1.10, vignette: .22, grain: 0, ca: 0, bloom: .05, ao: 0, streak: 0 });
  const sal = (u) => { console.log('vuelve a la historia en', u); empieza(); }, empieza = () => P.empieza({ sal }); P = buildPartida(E, { capa: $('capa'), Tb: { dibujos: J, centro: [0, 0, 0] }, pausa: empieza }); E.scene.add(J.root); await P.listo(); if (!quieto) await E.calienta(J.root, { tope: 20000 });
  await document.fonts.ready; const abre = () => { $('aviso').hidden = true; empieza(); }; addEventListener('resize', mide); window.VER = { E, P, casa, pinta, avanza(s, paso = 1 / 30) { const k = Math.max(1, Math.round(s / paso)); for (let i = 0; i < k; i++) pinta(paso, i === k - 1); } }; if (quieto) abre(); else { $('aviso').innerHTML = '<button>Jugar</button>'; $('aviso').firstChild.onclick = abre; $('aviso').firstChild.focus(); requestAnimationFrame(cuadro); }
} catch (e) { $('aviso').textContent = 'No ha podido arrancar: ' + e.message; console.error(e); }
