// Página para mirar la zona de cubos sola.  /animations/dragon/zonas/bloques/ver.html?t=1.2&escala=0.5
import { crea } from './banco.js';
const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), base = import.meta.url.replace(/zonas\/bloques\/[^/]*$/, 'assets/');
let m = null, t = +(q.get('t') || 0), corre = !q.has('t'), antes = 0, salto = true, fps = 0, quieto = 0, plano = -1, libre = null, tira = null;
const di = (s) => { $('#d').textContent = s; }, falla = (e) => { corre = false; document.body.classList.remove('solo'); di(`No arranca: ${e?.message || e}`); };
addEventListener('error', (e) => falla(e.error || e.message)); addEventListener('unhandledrejection', (e) => falla(e.reason));
const mide = () => { const w = Math.min(innerWidth, innerHeight * 2.39), h = w / 2.39; $('#c').style.width = `${w}px`; $('#c').style.height = `${h}px`; m?.tam(w, h, Math.min(devicePixelRatio, 2)); };
const pausa = () => { corre = !corre; $('#p').textContent = corre ? 'Pausa' : 'Seguir'; };
// mirar alrededor: arrastrar gira en torno al dragón, la rueda acerca
const suelta = () => { libre = libre ? null : { a: 0.7, b: 0.22, r: 26 }; $('#l').classList.toggle('si', !!libre); salto = true; };
const vista = () => { const { a, b, r } = libre; return { pos: [2 + Math.sin(a) * Math.cos(b) * r, 5 + Math.sin(b) * r, 7 + Math.cos(a) * Math.cos(b) * r], target: [2, 5, 7], fov: 42, near: 0.2, far: 3000 }; };
$('#c').addEventListener('pointerdown', (e) => { if (!libre) return; tira = [e.clientX, e.clientY]; $('#c').setPointerCapture(e.pointerId); });
$('#c').addEventListener('pointermove', (e) => { if (!libre || !tira) return; libre.a -= (e.clientX - tira[0]) * 0.005; libre.b = Math.min(1.4, Math.max(-0.12, libre.b + (e.clientY - tira[1]) * 0.004)); tira = [e.clientX, e.clientY]; });
addEventListener('pointerup', () => { tira = null; }); $('#c').addEventListener('wheel', (e) => { if (!libre) return; e.preventDefault(); libre.r = Math.min(90, Math.max(8, libre.r * Math.exp(e.deltaY * 0.001))); }, { passive: false });
function va(ahora) {
  requestAnimationFrame(va); if (!m) return; const dt = Math.min(0.1, (ahora - (antes || ahora)) / 1000); antes = ahora; if (dt) fps = fps ? fps * 0.95 + 0.05 / dt : 1 / dt;
  if (corre) { t += dt; if (t >= m.dur) { t = 0; salto = true; } $('#b').value = t; }
  const c = libre ? vista() : m.cam(t); if (!libre && c.i !== plano) { plano = c.i; salto = true; } m.cuadro(t, dt || 1 / 60, { ...c, corte: salto }); salto = false;
  if (Math.floor(ahora / 500) !== Math.floor((ahora - dt * 1000) / 500)) di(`${t.toFixed(1)} s · ${fps.toFixed(0)} fps · ${m.datos()}`); document.body.classList.toggle('solo', corre && ahora - quieto > 2500);
}
$('#p').addEventListener('click', pausa); $('#l').addEventListener('click', suelta); $('#b').addEventListener('input', (e) => { if (corre) pausa(); t = +e.target.value; salto = true; }); $('#f').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
addEventListener('pointermove', () => { quieto = performance.now(); }); addEventListener('resize', mide); if (!corre) $('#p').textContent = 'Seguir';
m = await crea({ canvas: $('#c'), base, avisa: di, escala: +(q.get('escala') || 0) }); mide(); requestAnimationFrame(va);
