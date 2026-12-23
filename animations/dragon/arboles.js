// Página para mirar los árboles: la cámara empieza a siete metros de uno y se aleja.
// ?t=5 para en un segundo, ?especies=cerezo elige cuáles, ?alto=5.5,7.5 entre qué alturas, ?n=60 cuántos, ?escala=0.5 fija la resolución interna
import { crea } from '../../motor/webgpu/index.js';
import { compas } from '../../motor/webgpu/compas.js';
import { claro } from './zonas/arboles/index.js';
const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), base = import.meta.url.replace(/[^/]*$/, 'assets/');
let m = null, corre = !q.has('t'), t = +(q.get('t') || 0), antes = 0, fps = 0, quieto = 0, corte = true, listo = false, paso = 'Cargando';
const toca = compas(), lienzo = document.createElement('canvas'); document.body.prepend(lienzo);
const di = (s) => { $('#d').textContent = s; }, falla = (e) => { corre = false; document.body.classList.remove('solo'); di(`No arranca: ${e?.message || e}`); };
addEventListener('error', (e) => falla(e.error || e.message)); addEventListener('unhandledrejection', (e) => falla(e.reason));
const mide = () => { const w = Math.min(innerWidth, innerHeight * 2.39), h = w / 2.39; lienzo.style.width = `${w}px`; lienzo.style.height = `${h}px`; m?.tam(w, h, Math.min(devicePixelRatio, 2)); };
function va(ahora) {
  requestAnimationFrame(va); if (!listo || !toca(ahora)) return;
  const dt = Math.min(0.1, (ahora - (antes || ahora)) / 1000); antes = ahora; if (dt) fps = fps ? fps * 0.95 + 0.05 / dt : 1 / dt;
  if (corre) { t += dt; if (t >= m.plano.dur) { t = 0; corte = true; } }
  m.cuadro(t, dt || 1 / 60, { ...m.cam(t), corte }); corte = false;
  if (Math.floor(ahora / 500) !== Math.floor((ahora - dt * 1000) / 500)) { const g = m.detalle().gpu; di(`${fps.toFixed(0)} fps · ${m.datos()}${g ? `\n${Object.entries(g).map(([a, x]) => `${a} ${x.toFixed(1)}`).join(', ')} ms` : ''}`); };
  document.body.classList.toggle('solo', corre && ahora - quieto > 2500);
}
$('#p').addEventListener('click', () => { corre = !corre; $('#p').textContent = corre ? 'Pausa' : 'Seguir'; });
$('#f').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
addEventListener('pointermove', () => { quieto = performance.now(); }); addEventListener('resize', mide); requestAnimationFrame(va);
crea({ canvas: lienzo, zona: claro(base, (q.get('especies') || 'abeto,abeto-joven').split(','), +(q.get('n') || 240), { alto: (q.get('alto') || '7,21').split(',').map(Number) }), escala: +(q.get('escala') || 0), avisa: (s) => { paso = s; if (!listo) di(paso); } }).then((x) => { m = x; mide(); listo = true; window.motor = m; }, falla);
