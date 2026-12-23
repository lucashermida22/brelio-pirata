// Página para probar cada tipo de partícula con el dragón pasando.  /animations/dragon/particulas.html?ver=petalos
//   ?mide=1 pasa por todos y dice lo que cuesta cada uno frente a no tener ninguno
import { crea } from './motor/index.js';
import { mezcla, estelaBalon, vivasDe } from '../../motor/webgpu/particulas/index.js';
const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), base = import.meta.url.replace(/[^/]*$/, 'assets/');
const bandada = { tipo: 'pajaros', fuente: (t) => [-58 + 26 * Math.sin(t * 0.42), 92 + 5 * Math.sin(t * 0.7), -372 + 20 * Math.cos(t * 0.42)] };
// [nombre, emisores, exposición]
const VER = {
  estela: ['Estela del balón', (p) => estelaBalon(p)], petalos: ['Pétalos', () => [{ tipo: 'petalos' }]], hojas: ['Hojas', () => [{ tipo: 'hojas' }]], pajaros: ['Pájaros', () => [{ ...bandada, n: 260 }, { tipo: 'polvo' }]],
  farolillos: ['Farolillos', (p) => { const c = p.camara.target[222], u = [-0.75, 0, 0.66]; return [{ tipo: 'farolillos', desde: 5, puntos: Array.from({ length: 140 }, (_, i) => { const a = (i % 20) - 9.5, b = Math.floor(i / 20) - 3; return [c[0] + u[0] * b * 5 + u[2] * a * 1.5, c[1] - 1 + (b % 2) * 1.8 + (a * a) / 45, c[2] + u[2] * b * 5 - u[0] * a * 1.5]; }) }, { tipo: 'petalos' }]; }, 0.35],
  brasas: ['Brasas y ceniza', () => [{ tipo: 'brasas' }, { tipo: 'ceniza' }], 0.45], luciernagas: ['Luciérnagas', () => [{ tipo: 'luciernagas', n: 1600 }], 0.16], esporas: ['Esporas de luz', () => [{ tipo: 'esporas' }], 0.22], nada: ['Nada', () => []],
};
let m = null, t = 0, antes = 0, corre = true, salto = true, fps = 0, quieto = 0, cual = VER[q.get('ver')] ? q.get('ver') : 'estela';
const di = (s) => { $('#d').textContent = s; }, falla = (e) => { corre = false; m = null; document.body.classList.remove('solo'); di(`No arranca: ${e?.message || e}`); };
addEventListener('error', (e) => falla(e.error || e.message)); addEventListener('unhandledrejection', (e) => falla(e.reason));
let exp = null;
function elige(k) { cual = k; document.querySelectorAll('[data-k]').forEach((b) => b.classList.toggle('si', b.dataset.k === k)); mezcla(VER[k][1](m.plano)); const p = vivasDe()[0]; exp ??= p.ajustes.exposicion; p.ajustes.exposicion = exp * (VER[k][2] || 1); t = 5.2; salto = true; }
for (const k in VER) { const b = document.createElement('button'); b.textContent = VER[k][0]; b.dataset.k = k; b.onclick = () => m && elige(k); $('#tipos').append(b); }
const lienzo = document.createElement('canvas'); document.body.prepend(lienzo);
const tam = () => { const w = Math.min(innerWidth, innerHeight * 2.39), h = w / 2.39; lienzo.style.width = `${w}px`; lienzo.style.height = `${h}px`; m?.tam(w, h, Math.min(devicePixelRatio, 2)); };
$('#p').onclick = () => { corre = !corre; $('#p').textContent = corre ? 'Pausa' : 'Seguir'; };
addEventListener('pointermove', () => { quieto = performance.now(); }); addEventListener('resize', tam);

function va(ahora) {
  requestAnimationFrame(va); if (!m) return; const dt = Math.min(0.1, (ahora - (antes || ahora)) / 1000); antes = ahora; if (dt) fps = fps ? fps * 0.95 + 0.05 / dt : 1 / dt;
  if (corre) { t += dt; if (t >= 12) { t = 0; salto = true; } }
  m.cuadro(t, dt || 1 / 60, { ...m.cam(t), corte: salto }); salto = false;
  if (!q.has('mide') && Math.floor(ahora / 500) !== Math.floor((ahora - dt * 1000) / 500)) { const c = vivasDe()[0].datos(); di(`${t.toFixed(1)} s · ${fps.toFixed(0)} fps · ${c.cuantas.toLocaleString('es')} partículas, moverlas ${c.calculo.toFixed(2)} ms · ${m.datos()}`); }
  document.body.classList.toggle('solo', !q.has('mide') && corre && ahora - quieto > 2500);
}
try {
  m = await crea({ canvas: lienzo, base, avisa: di, escala: +(q.get('escala') || 0) }); tam(); elige(cual); requestAnimationFrame(va);
  if (q.has('mide')) {      // cada tipo, tres segundos de lo mismo, dos vueltas, con «nada» entre medias
    const pausa = (s) => new Promise((r) => setTimeout(r, s * 1000)), res = {};
    for (let v = 0; v < 2; v++) for (const k of Object.keys(VER)) for (const x of [k, 'nada']) { elige(x); t = 7; await pausa(1.2); let s = 0, c = 0, f = 0; for (let i = 0; i < 10; i++) { await pausa(0.2); const d = m.detalle(); s += Object.values(d.gpu || {}).length ? +(/GPU ([\d.]+)/.exec(m.datos())?.[1] || 0) : 0; c += vivasDe()[0].datos().calculo; f += fps; } (res[x === k ? k : `${k} (sin)`] ??= []).push([s / 10, c / 10, f / 10]); di(`Midiendo ${k}…`); }
    di(Object.entries(res).map(([k, l]) => `${k}: GPU ${l.map((x) => x[0].toFixed(1)).join(' y ')} ms, mover ${l.map((x) => x[1].toFixed(2)).join(' y ')} ms, ${l.map((x) => x[2].toFixed(0)).join(' y ')} fps`).join('\n')); window.medidas = res;
  }
} catch (e) { falla(e); }
