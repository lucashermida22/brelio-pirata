// Página para probar el cambio de estilo en vivo.  /animations/dragon/estilos.html?t=6.2&estilo=jojo&a=dragon    con plano=caida, el plano que ya lleva los cambios escritos
import { crea } from './motor/index.js';
import { compas } from '../../motor/webgpu/compas.js';
const toca = compas();
const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), base = import.meta.url.replace(/[^/]*$/, 'assets/');
// la demo: el mismo plano, con los cambios escritos en el segundo en que caen
const DEMO = [
  { t: 4.7, todo: 'jojo', paleta: 0, rayas: 0.9, letras: 1, frente: 'onda', radio: 60, dura: 1.3 },
  { t: 6.4, paleta: 1 }, { t: 6.8, paleta: 2 }, { t: 7.2, todo: 'manga', letras: 0 },
  { t: 7.8, todo: 'anime', rayas: 0, frente: 'cortina', angulo: 0.35, dura: 0.7 },
  { t: 9.2, mundo: 'grabado', dragon: 'foto', frente: 'cortina', angulo: 2.6, dura: 0.7 },
  { t: 10.8, todo: 'foto', frente: 'onda', radio: 60, dura: 0.9 },
];
let m = null, t = +(q.get('t') || 0), corre = !q.has('t'), antes = 0, salto = true, fps = 0, quieto = 0, estilo = q.get('estilo') || 'demo', a = q.get('a') || 'todo', paso = 'Cargando', x = 0.5, paleta = 0;
const caida = q.get('plano') === 'caida', dur = caida ? 7 : 12; if (caida) $('#c').textContent = 'Cascada';
const lienzo = document.createElement('canvas'), di = (s) => { $('#d').textContent = s; }, desde = performance.now(); document.body.prepend(lienzo);
const falla = (e) => { m = null; document.body.classList.remove('solo'); di(`No arranca: ${e?.message || e}`); };
addEventListener('error', (e) => falla(e.error || e.message)); addEventListener('unhandledrejection', (e) => falla(e.reason));

function aplica(primera) {
  document.querySelectorAll('[data-e]').forEach((b) => b.classList.toggle('si', b.dataset.e === estilo)); document.querySelectorAll('[data-a]').forEach((b) => { b.classList.toggle('si', estilo !== 'demo' && b.dataset.a === a); });
  if (!m) return; if (estilo === 'demo') { m.estilo(null); return; }
  const tinta = { paleta, rayas: estilo === 'jojo' || estilo === 'manga' ? 0.9 : 0, letras: estilo === 'jojo' ? 1 : 0 };
  if (a === 'cuatro') m.estilo({ franjas: ['foto', 'cubos', 'neon', 'grabado'], bordes: [0.27, 0.52, 0.76], inclina: 0.16 });
  else if (a === 'mitad') m.estilo({ de: { todo: 'foto' }, todo: estilo, ...tinta, frente: 'cortina', angulo: 0.12, avance: x });
  else m.estilo({ mundo: a === 'dragon' ? 'foto' : estilo, dragon: a === 'mundo' ? 'foto' : estilo, ...tinta, ...(primera ? {} : { frente: 'onda', radio: 60, dura: 1.1 }) });
}
function mide() { const w = Math.min(innerWidth, innerHeight * 2.39), h = w / 2.39; lienzo.style.width = `${w}px`; lienzo.style.height = `${h}px`; m?.tam(w, h, Math.min(devicePixelRatio, 2)); }
function va(ahora) {
  requestAnimationFrame(va); if (!toca(ahora)) return; const dt = Math.min(0.1, (ahora - (antes || ahora)) / 1000), otro = Math.floor(ahora / 500) !== Math.floor(antes / 500); antes = ahora; if (!m) { return; }
  if (dt) fps = fps ? fps * 0.95 + 0.05 / dt : 1 / dt;
  if (corre) { t += dt; if (t >= dur) { t = 0; salto = true; } }
  if (m.cuadro(t, dt || 1 / 60, { ...m.cam(t), corte: salto, velo: caida && t > 5.98 ? [0, 0, 0, 1] : null }) !== false) salto = false;
  if (otro) { const g = m.detalle().gpu; di(`${t.toFixed(1)} s · ${fps.toFixed(0)} fps · ${m.datos()}${g ? `\nestilo ${(g.estilo || 0).toFixed(1)} · revelado ${(g.revelado || 0).toFixed(1)} ms` : ''}`); }
  document.body.classList.toggle('solo', corre && ahora - quieto > 2500);
}
$('#e').addEventListener('click', (e) => { const b = e.target.closest('[data-e]'); if (!b) return; if (b.dataset.e === estilo && estilo === 'jojo') paleta = (paleta + 1) % 3; estilo = b.dataset.e; aplica(); });
$('#a').addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; a = b.dataset.a; if (estilo === 'demo' || estilo === 'foto') estilo = 'jojo'; aplica(); });
const pausa = () => { corre = !corre; $('#p').textContent = corre ? 'Pausa' : 'Seguir'; }; $('#p').addEventListener('click', pausa); if (!corre) $('#p').textContent = 'Seguir';
addEventListener('pointermove', (e) => { quieto = performance.now(); if (a !== 'mitad' || estilo === 'demo' || !m) return; const r = lienzo.getBoundingClientRect(); x = Math.min(0.98, Math.max(0.02, (e.clientX - r.left) / r.width)); m.frente(x); });
addEventListener('pointerdown', () => { quieto = performance.now(); }); addEventListener('resize', mide);
aplica(); requestAnimationFrame(va);
const espera = setInterval(() => di(`${paso} · ${Math.round((performance.now() - desde) / 1000)} s`), 500);
$('#c').addEventListener('click', () => { location.search = caida ? '' : '?plano=caida'; });
// al irse suelta la gráfica: si no, abrir la página varias veces seguidas la va llenando
const fin = new AbortController(); addEventListener('pagehide', () => { m = null; fin.abort(); }); addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
crea({ senal: fin.signal, canvas: lienzo, base, desde: caida ? 12.1 : 0, avisa: (s) => { paso = s; }, escala: +(q.get('escala') || 0) }).then((n) => { clearInterval(espera); m = n; if (!caida) m.linea(DEMO); mide(); aplica(true); }, (e) => { clearInterval(espera); if (!fin.signal.aborted) falla(e); });
