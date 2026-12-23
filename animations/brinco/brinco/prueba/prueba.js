// Página para mirar a Brinco: un botón por movimiento; arrastrar gira y la rueda acerca. ?guion=corre&t=2&lado=0.6&alto=1.3&lejos=6 para en un segundo
import { crea } from '../../../../motor/webgpu/index.js';
import { compas } from '../../../../motor/webgpu/compas.js';
import { estudio } from './zona.js';
import { guiones } from './guion.js';
const q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), num = (k, d) => (q.has(k) ? +q.get(k) : d);
const juego = { ve: guiones.quieto(0) }, NOMBRES = { quieto: 'Quieto', anda: 'Andar', corre: 'Correr', curva: 'Curva', salto: 'Saltito', muelle: 'Muelle a tope', carrera: 'Carrera', turbo: 'Con turbo', bruces: 'De bruces', liado: 'Liado' };
let cual = q.get('guion') || 'quieto', t = 0, m = null, antes = 0, fps = 0, corte = true, lado = num('lado', 0.7), alto = num('alto', 0.9), lejos = num('lejos', 6.2), foco = null; const mira = num('mira', 1.25), miraz = num('miraz', 0), fov = num('fov', 34);
const li = document.createElement('canvas'); document.body.prepend(li);
for (const [k, n] of Object.entries(NOMBRES)) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { cual = k; t = 0; corte = true; foco = null; marca(); }; b.dataset.k = k; $('#m').append(b); } const di = document.createElement('div'); di.id = 'd'; $('#m').append(di);
const marca = () => document.querySelectorAll('button').forEach((b) => b.classList.toggle('si', b.dataset.k === cual)); marca();
const falla = (e) => { di.textContent = `No arranca: ${e?.message || e}`; window.fallo = String(e?.message || e); }; addEventListener('unhandledrejection', (e) => falla(e.reason));
const camara = (ve, dt) => { const p = [ve.pos[0], ve.pos[1] * 0.75 + mira, ve.pos[2] + miraz], a = lado + (cual === 'curva' ? ve.giro : 0); foco = foco && !corte ? foco.map((x, i) => x + (p[i] - x) * (i === 1 ? Math.min(1, dt * 7) : 1)) : p; return { pos: [foco[0] + Math.sin(a) * lejos, Math.max(0.15, foco[1] + alto), foco[2] + Math.cos(a) * lejos], target: foco, fov, near: 0.1, far: 3000, corte }; };
const cuadro = (dt) => { juego.ve = guiones[cual](t); const si = m.cuadro(t, dt, camara(juego.ve, dt)); if (si) corte = false; return si; };
li.onpointerdown = (e) => li.setPointerCapture(e.pointerId); li.onpointermove = (e) => { if (e.buttons) { lado -= e.movementX * 0.006; alto = Math.min(5, Math.max(-1.2, alto + e.movementY * 0.012)); } }; li.addEventListener('wheel', (e) => { e.preventDefault(); lejos = Math.min(14, Math.max(1.4, lejos * Math.exp(e.deltaY * 0.0012))); }, { passive: false });
const tam = () => m?.tam(innerWidth, innerHeight, Math.min(devicePixelRatio, 2)); addEventListener('resize', tam);
const toca = compas(); function va(ahora) { requestAnimationFrame(va); if (!toca(ahora)) return; const dt = Math.min(0.05, (ahora - (antes || ahora)) / 1000) || 1 / 60; antes = ahora; t += dt; fps = fps * 0.95 + 0.05 / dt; cuadro(dt); if (Math.random() < 0.04) di.textContent = `${fps.toFixed(0)} fps · ${m.datos()}`; }
crea({ canvas: li, zona: estudio(juego, { capas: num('capas', 0) }), escala: num('escala', 0), ajustes: q.has('t') ? { sombra: 512, sombraCriatura: 1024, ruido: 64, bruma: [64, 32] } : {}, avisa: (s) => { di.textContent = s; } }).then((x) => {
  m = x; tam(); window.motor = m;
  // para fotos: avanza de verdad desde el principio, a pasos de 1/60, y solo pinta los últimos
  window.salta = async (hasta, ultimos = 10) => { const N = Math.round(hasta * 60); for (let i = Math.max(0, N - 100); i <= N; i++) { t = i / 60; juego.ve = guiones[cual](t); if (i > N - ultimos || i === Math.max(0, N - 100)) { while (!cuadro(1 / 60)) await m.espera(); await m.espera(); } else m.pieza('brinco').mueve.paso(juego.ve, 1 / 60); } };
  window.pon = (o) => { ({ cual = cual, lado = lado, alto = alto, lejos = lejos } = o); corte = true; };
  if (!q.has('t')) { di.textContent = ''; requestAnimationFrame(va); } window.listo = true;
}, falla);
