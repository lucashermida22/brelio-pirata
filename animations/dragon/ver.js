// Página para mirar el plano del dragón y comparar los dos motores.  /animations/dragon/ver.html?t=4&motor=propio&escala=0.5
const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), base = import.meta.url.replace(/[^/]*$/, 'assets/');
const abre = {
  propio: async (o) => (await import('./motor/index.js')).crea({ ...o, escala: +(q.get('escala') || 0), ajustes: { ...(q.has('puntos') && { cortinaPuntos: q.get('puntos') !== '0' }), ...(q.has('agua') && { agua: +q.get('agua') }) } }),
  hecho: async (o) => { const n = await (await import('../selecciones/tools/motores/hecho.js')).crea({ canvas: o.canvas, avisa: o.avisa, plano, dragon: `${base}dragon.glb` }); n.tam(960, 402, 1); await n.calienta?.(); return n; },
};
let m = null, lienzo = null, plano = null, t = +(q.get('t') || 0), corre = !q.has('t'), antes = 0, turno = 0, salto = true, fps = 0, quieto = 0;
const di = (s) => { $('#d').textContent = s; };

const detalle = (x) => (x ? `${x.gpu ? 'GPU: ' + Object.entries(x.gpu).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ') + ' ms' : 'esta gráfica no da tiempos por pasada'}\nCarga: ${Object.entries(x.carga).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)} s`).join(', ')}` : '');

function mide() {   // cine: 2,39 a 1, a todo lo ancho
  if (!lienzo) return;
  const w = Math.min(innerWidth, innerHeight * 2.39), h = w / 2.39, d = Math.min(devicePixelRatio, 2);
  lienzo.style.width = `${w}px`; lienzo.style.height = `${h}px`; m?.tam(w, h, d);
}
async function pon(cual) {
  const yo = ++turno; m?.fuera(); m = null; lienzo?.remove();
  document.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('si', b.dataset.m === cual)); di('Cargando');
  lienzo = document.createElement('canvas'); document.body.prepend(lienzo);
  try {
    plano ??= await (await fetch(`${base}plano.json`)).json();
    const n = await abre[cual]({ canvas: lienzo, base, avisa: di }); if (yo !== turno) return n.fuera();
    m = n; mide(); salto = true; antes = 0; if (corre) t = 0;
  } catch (e) { console.error(e); if (yo === turno) di(`No arranca: ${e.message}`); }
}
const en = (l, x) => { const i = Math.min(l.length - 2, Math.floor(x)), k = x - i; return typeof l[i] === 'number' ? l[i] + (l[i + 1] - l[i]) * k : l[i].map((a, j) => a + (l[i + 1][j] - a) * k); };
function va(ahora) {
  requestAnimationFrame(va); if (!m) { antes = ahora; return; }
  const dt = Math.min(0.1, (ahora - (antes || ahora)) / 1000); antes = ahora; if (dt) fps = fps ? fps * 0.95 + 0.05 / dt : 1 / dt;
  if (corre) { t += dt; if (t >= plano.dur) { t = 0; salto = true; } $('#b').value = t; }
  const c = plano.camara, x = Math.min(t * plano.fps, c.pos.length - 1.001);
  m.cuadro(t, dt || 1 / 60, { pos: en(c.pos, x), target: en(c.target, x), fov: en(c.fov, x), near: 0.3, far: 3000, corte: salto }, false); salto = false;
  if (Math.floor(ahora / 500) !== Math.floor((ahora - dt * 1000) / 500)) di(`${t.toFixed(1)} s · ${fps.toFixed(0)} fps · ${m.datos()}\n${detalle(m.detalle?.())}`);
  document.body.classList.toggle('solo', corre && ahora - quieto > 2500);
}
document.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => pon(b.dataset.m)));
const pausa = () => { corre = !corre; $('#p').textContent = corre ? 'Pausa' : 'Seguir'; };
$('#p').addEventListener('click', pausa);
$('#b').addEventListener('input', (e) => { if (corre) pausa(); t = +e.target.value; salto = true; });
$('#f').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
addEventListener('pointermove', () => { quieto = performance.now(); }); addEventListener('resize', mide);
if (!corre) $('#p').textContent = 'Seguir';
pon(q.get('motor') || 'propio'); requestAnimationFrame(va);
