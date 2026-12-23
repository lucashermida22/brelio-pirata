// Prueba de los fondos lejanos.  /pruebas/lejos/   ?lugar=monumento  ?vista=vuelo  ?escala=0.6 (resolución interna)  ?mide (mide solo y escribe una tabla)  ?luz=1536 (mapa de luz)  ?luzfoto=0.6 (diafragma)  ?turbio=3 (aire cargado)  ?altura=45 (del sol, en grados)  ?quieto (no arranca solo)
import { crea } from '../../motor/webgpu/index.js';
import { compas } from '../../motor/webgpu/compas.js';
import { v } from '../../motor/webgpu/mates.js';
import { aire, cargaFondo, cargaCielo, creaFondo, creaCielo, solDe } from '../../motor/webgpu/lejos/index.js';
import { VISTAS, SITIOS } from './vistas.js';

const q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), canvas = document.createElement('canvas'); document.body.prepend(canvas);
const lugar = q.get('lugar') || 'monumento', sitio = { ...SITIOS[lugar] }, cual = q.get('cielo') || sitio.cielo, vistas = VISTAS[lugar]; let vista = q.get('vista') || Object.keys(vistas)[0], fondo;
const di = (s) => { $('#d').textContent = s; };
if (q.has('luzfoto')) sitio.exposicion = +q.get('luzfoto'); if (q.has('turbio')) sitio.aire = { ...sitio.aire, turbio: +q.get('turbio') };
const RUMBO = +(q.get('sol') ?? sitio.sol) * Math.PI / 180;      // grados desde el norte, como en un mapa
const zona = {
  id: `lejos ${lugar}`, base: '.',
  async carga(x) {
    const [sitioD, cielo] = await Promise.all([cargaFondo(x, lugar), cargaCielo(x, cual)]); if (q.has('altura')) { const a = +q.get('altura') * Math.PI / 180, h = Math.hypot(cielo.sol[0], cielo.sol[2]); cielo.sol = [cielo.sol[0] / h * Math.cos(a), Math.sin(a), cielo.sol[2] / h * Math.cos(a)]; }
    const L = v.norma(solDe(cielo, RUMBO - Math.PI / 2)), X = v.norma([L[2], 0, -L[0]]), Y = v.cruz(L, X);
    return { sitioD, cielo, L, solar: { X, Y, L, x: [-60, 60], y: [-60, 60], z: [-60, 60] }, esol: cielo.esol, comun: aire({ cota: sitio.cero, ...sitio.aire }), diafragma: [[0, sitio.exposicion], [1, sitio.exposicion]], plano: { fps: 1, camara: { pos: [[0, 0, 0], [0, 0, 0]], target: [[0, 0, -1], [0, 0, -1]], fov: [50, 50] } } };
  },
  async monta(k) { const { sitioD, cielo, L } = k.datos, c = await creaCielo(k, cielo, L); fondo = await creaFondo(k, sitioD, { sol: L, cero: sitio.cero, error: +(q.get('error') || 1.5), tope: +(q.get('tope') || 420) }); return [fondo, c]; },
};
const m = await crea({ canvas, zona, avisa: di, escala: +(q.get('escala') || 0), ajustes: { sombra: 64, lejos: +(q.get('luz') || 3072), cielo: +(q.get('cieloAncho') || 4096) } });
const mide = () => m.tam(innerWidth, innerHeight, Math.min(devicePixelRatio, 2)); mide(); addEventListener('resize', mide);
const camara = (t, n = vista) => ({ near: 0.5, far: 120000, ...vistas[n].cam(t, fondo) });
for (const n of Object.keys(vistas)) { const b = document.createElement('button'); b.textContent = vistas[n].nombre; b.onclick = () => { vista = n; t = 0; corte = true; pinta(); }; b.dataset.n = n; $('#f').before(b); }
const pinta = () => document.querySelectorAll('[data-n]').forEach((b) => b.classList.toggle('si', b.dataset.n === vista));
let t = 0, corte = true, antes = 0, fps = 60, quieto = 0; const toca = compas(); pinta(); di('');
window.lejos = { m, zona, foto: async (n, tt = 3, k = 12) => { for (let i = 0; i < k; i++) { m.cuadro(tt + i / 60, 1 / 60, { ...camara(tt, n), corte: i === 0 }); await m.espera(); } return `${fondo.trozos} trozos · ${m.datos()}`; }, get fondo() { return fondo; } };
$('#f').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()); addEventListener('pointermove', () => { quieto = performance.now(); });
function va(ahora) {
  requestAnimationFrame(va); if (!toca(ahora)) return; const real = Math.min(0.25, (ahora - (antes || ahora)) / 1000); antes = ahora; if (real) fps = fps * 0.95 + 0.05 / real; t += real || 1 / 60;
  if (m.cuadro(t, real || 1 / 60, { ...camara(t), corte })) corte = false; document.body.classList.toggle('solo', ahora - quieto > 3000); if (Math.floor(ahora / 500) !== Math.floor((ahora - real * 1000) / 500)) di(`${fps.toFixed(0)} fps · ${m.datos()}`);
}
// Cuánto cuesta cada cosa: la gráfica a pleno ritmo, 200 fotogramas por caso, y se queda con los del final
async function tabla() {
  const casos = { todo: {}, 'sin matas': { matas: true }, 'sin fondo': { matas: true, suelo: true } }, filas = []; m.escala(+(q.get('escala') || 0.5));
  for (const n of Object.keys(vistas)) for (const [c, quita] of Object.entries(casos)) {
    di(`midiendo ${n}, ${c}`); Object.assign(fondo.quita, { matas: false, suelo: false }, quita); for (let i = 0; i < +(q.get('mide') || 200); i++) { m.cuadro(3 + i / 60, 1 / 60, { ...camara(3 + i / 60, n), corte: i === 0 }); await m.espera(); await new Promise((r) => setTimeout(r)); }
    const g = m.detalle().gpu || {}; filas.push({ vista: n, caso: c, previo: g.previo || 0, escena: g.escena || 0, real: +(m.datos().match(/GPU ([\d.]+)/)?.[1] || 0),      // del primer pase al último. Sumar los pases no vale: en las gráficas de Apple se pisan y cada uno cuenta la espera del anterior
      trozos: fondo.trozos });
  }
  window.medidas = filas; $('#d').innerHTML = `<pre style="font-size:16px;text-align:left;background:#000c;padding:16px;display:inline-block">${m.datos()}\n${filas.map((f) => `${f.vista.padEnd(12)}${f.caso.padEnd(12)}${['previo', 'escena', 'real'].map((x) => `${x} ${f[x].toFixed(2)}  `).join('')}${f.trozos} trozos`).join('\n')}</pre>`;
}
if (q.has('mide')) tabla(); else if (!q.has('quieto')) requestAnimationFrame(va);
