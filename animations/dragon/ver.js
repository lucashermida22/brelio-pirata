// Foto a la máxima calidad, sin prisa:  ver.html?foto=1&t=6.5  (muestras=64 por defecto; el botón «Foto» hace lo mismo en el segundo que se ve)
// Un solo plano:  ver.html?solo=Cascada&balon=chispa   o   ver.html?solo=Valle%20al%20amanecer
// Página para mirar el plano del dragón y comparar los dos motores.  /animations/dragon/ver.html?t=4&motor=propio&escala=0.5
const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search);
import { compas } from '../../motor/webgpu/compas.js';
import { FICHEROS } from './ficheros.js';
import { avanza, latencia, freno, sonando, vigilaPestana } from '../selecciones/reloj.js';
const toca = compas();
const abre = {
  propio: async (o) => (await import('./motor/index.js')).crea({ ...o, desde: t, fina: q.has('foto'), ...(q.has('solo') && { solo: q.get('solo') }), escala: +(q.get('escala') || 0), ajustes: { ...(q.has('balon') && { balon: q.get('balon') }), ...(q.has('puntos') && { cortinaPuntos: q.get('puntos') !== '0' }), ...(q.has('agua') && { agua: +q.get('agua') }), ...Object.fromEntries((q.get('sin') || '').split(',').filter(Boolean).map((x) => [x, false])) } }),
  hecho: async (o) => { const n = await (await import('./three/hecho.js')).crea({ canvas: o.canvas, avisa: o.avisa, plano, dragon: FICHEROS['dragon.glb'] }); n.tam(960, 402, 1); await n.calienta?.(); return n; },
};
let son = null, suena = false, m = null, lienzo = null, plano = null, t = +(q.get('t') || 0), corre = !q.has('t'), antes = 0, turno = 0, salto = true, fps = 0, vistos = 0, hechos = 0, cuando = 0, quieto = 0;
if (q.has('solo')) document.querySelectorAll('[data-m], #o').forEach((b) => { b.hidden = true; });      // un plano suelto: solo pausa, sonido y pantalla completa
const di = (s) => { $('#d').textContent = s; };
// mientras carga, siempre se ve por dónde va; si algo falla, se ve qué
let paso = '', desde = 0, cargando = false, corta = null;
const avisa = (s) => { paso = s; if (cargando) di(s); };
setInterval(() => { if (!cargando) return; const x = Math.round((performance.now() - desde) / 1000); di(`${paso} · ${x} s${x > 25 ? '\nTarda más de lo normal. Recarga la página y, si sigue igual, prueba en Chrome.' : ''}`); }, 500);
const falla = (e) => { corta?.abort(e instanceof Error ? e : new Error(String(e))); cargando = false; corre = false; document.body.classList.remove('solo'); di(`No arranca: ${e?.message || e}`); };
addEventListener('error', (e) => falla(e.error || e.message)); addEventListener('unhandledrejection', (e) => falla(e.reason));

const detalle = (x) => (x ? `${x.gpu ? 'GPU: ' + Object.entries(x.gpu).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ') + ' ms' : 'esta gráfica no da tiempos por pasada'}\nCarga: ${Object.entries(x.carga).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)} s`).join(', ')}` : '');

function mide() {   // cine: 2,39 a 1, a todo lo ancho
  if (!lienzo || posando) return;
  const w = Math.min(innerWidth, innerHeight * 2.39), h = w / 2.39, d = Math.min(devicePixelRatio, 2);
  lienzo.style.width = `${w}px`; lienzo.style.height = `${h}px`; m?.tam(w, h, d);
}
async function pon(cual) {
  const yo = ++turno; corta?.abort(new Error('Cambio de motor')); corta = new AbortController(); m?.fuera(); m = null; lienzo?.remove();
  document.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('si', b.dataset.m === cual)); desde = performance.now(); cargando = true; avisa('Cargando');
  lienzo = document.createElement('canvas'); document.body.prepend(lienzo);
  try {
    plano ??= await (await fetch(FICHEROS['plano.json'])).json();
    const n = await abre[cual]({ canvas: lienzo, avisa, senal: corta.signal }); if (yo !== turno) return n.fuera();
    m = n; cargando = false; $('#b').max = m.dur || plano.dur; mide(); salto = true; antes = 0; if (corre) t = 0;
  } catch (e) { console.error(e); if (yo === turno) falla(e); }
}
const en = (l, x) => { const i = Math.min(l.length - 2, Math.floor(x)), k = x - i; return typeof l[i] === 'number' ? l[i] + (l[i + 1] - l[i]) * k : l[i].map((a, j) => a + (l[i + 1][j] - a) * k); };
function va(ahora) {
  requestAnimationFrame(va); if (!m || posando) { antes = ahora; return; } if (!toca(ahora)) return;
  const real = Math.min(0.1, (ahora - (antes || ahora)) / 1000), oye = suena && corre, marcha = oye ? avanza(real, t, son.oye()) : { dt: real }, dt = marcha.dt; antes = ahora; if (marcha.vuelve) son.ve(t); vistos++; if (ahora - cuando > 1000) { const k = m.pintados ?? vistos; fps = Math.max(0, k - hechos) * 1000 / (ahora - cuando); hechos = k; cuando = ahora; }
  if (corre) { t += dt; if (t >= (m.dur || plano.dur)) { t = 0; salto = true; if (oye) son.entra(); } if (oye) son.paso(t); $('#b').value = t; }
  const c = plano.camara, x = Math.min(t * plano.fps, c.pos.length - 1.001);
  if (m.pasa) t = m.pasa(t, dt || 1 / 60, salto); else m.cuadro(t, dt || 1 / 60, { pos: en(c.pos, x), target: en(c.target, x), fov: en(c.fov, x), near: 0.3, far: 3000, corte: salto }, false);
  salto = false;
  if (Math.floor(ahora / 500) !== Math.floor((ahora - dt * 1000) / 500)) di(`${t.toFixed(1)} s · ${fps.toFixed(0)} fps · ${m.datos()}\n${detalle(m.detalle?.())}`);
  if (q.has('foto') && !retratada && !salto && !corre) { retratada = true; foto(); }
  document.body.classList.toggle('solo', m && corre && ahora - quieto > 2500);
}
document.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => pon(b.dataset.m)));
const pausa = () => { corre = !corre; $('#p').textContent = corre ? 'Pausa' : 'Seguir'; if (suena) { if (corre) { son.ve(t); son.entra(); } else son.sal(); } };
$('#p').addEventListener('click', pausa);
let posando = false, retratada = false, hecha = null;
async function foto() {
  if (!m?.retrato || posando) return; if (corre) pausa();
  posando = true; $('#g').hidden = true; const n = +(q.get('muestras') || 64), c = lienzo, m0 = m, T = performance.now();
  try {
    await m.retrato(t, { muestras: n, alCada: (i) => { di(`Foto del segundo ${t.toFixed(2)} · muestra ${i} de ${n}`); if (i === n) { hecha = document.createElement('canvas'); hecha.width = c.width; hecha.height = c.height; hecha.getContext('2d').drawImage(c, 0, 0); } } });
    if (m !== m0) return; di(`Foto lista · segundo ${t.toFixed(2)} · ${hecha.width}×${hecha.height} · ${((performance.now() - T) / 1000).toFixed(0)} s`); $('#g').hidden = false;
    while (!corre && !salto && m === m0) await new Promise((r) => setTimeout(r, 100));      // se queda puesta hasta que se siga o se mueva la barra
  } finally { posando = false; $('#g').hidden = true; mide(); }
}
$('#o').addEventListener('click', foto);
$('#g').addEventListener('click', () => hecha.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `dragon-${t.toFixed(2)}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }));
$('#b').addEventListener('input', (e) => { if (corre) pausa(); t = +e.target.value; salto = true; });
// el navegador solo deja sonar después de pulsar
$('#s').addEventListener('click', async () => {
  if (!son) { $('#s').disabled = true; try { son = await (await import('./sonido/index.js')).creaSonidoDragon({ zonas: (await import('./sonido/mundos.js')).delViaje, volumen: (await import('../../app/volume.js')).trackGain, reloj: { latencia, freno, sonando } }); } finally { $('#s').disabled = false; } }
  suena = !suena; $('#s').textContent = suena ? 'Sin sonido' : 'Con sonido'; if (!suena) return son.sal();
  t = 0; salto = true; if (!corre) pausa(); else son.entra();
});
$('#f').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
vigilaPestana(() => { antes = 0; if (suena && corre) son.ve(t); }); addEventListener('pointermove', () => { quieto = performance.now(); }); addEventListener('resize', mide);
if (!corre) $('#p').textContent = 'Seguir';
pon(q.get('motor') || 'propio'); requestAnimationFrame(va);
