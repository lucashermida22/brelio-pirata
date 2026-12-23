// La escena de Alex de «La llamada de la Arenita», en directo y en bucle.
//   ?x=8.1  se queda en ese segundo de la escena (0 a 19,4; el vuelo del grano son los 4,5 primeros), en modo foto; varios, con comas (&muestras=24, &w=1280).  ?desde=11 empieza ahí
import { crea, MAXIMA } from '../../../../motor/webgpu/index.js';
import { pozaDeAlex, segundoDelGrano, segundoDeAlex } from './index.js';
const q = new URLSearchParams(location.search), canvas = document.querySelector('#c'), d = document.querySelector('#d');
const VUELO = 4.5, DURA = VUELO + 14.9, segundo = (x) => (x < VUELO ? segundoDelGrano(x) : segundoDeAlex(x - VUELO));
const di = (s) => { d.textContent = s; };
try {
  const quieto = q.get('x'), m = await crea({ canvas, zona: pozaDeAlex(), avisa: di, ...(quieto ? { escala: 1, ajustes: { ...MAXIMA, sombra: 1024, cerca: 70 } } : {}) });
  if (quieto) {
    const w = +(q.get('w') || 1280); m.tam(w, Math.round((w * 9) / 16), 1);
    for (const t of quieto.split(',')) { await m.retrato(segundo(+t), { muestras: +(q.get('muestras') || 24), alCada: (j, de) => { if (j === de) window.foto?.(t, canvas); } }); await window.guarda?.(t); }
    di('Listo');
  } else {
    di(''); const mide = () => m.tam(canvas.clientWidth, canvas.clientHeight, Math.min(devicePixelRatio, 2)); mide(); addEventListener('resize', mide);
    let ini = null, ant = 0, tAnt = -9;
    const cuadro = (ms) => {
      requestAnimationFrame(cuadro); if (ms - ant < 15) return; ini ??= ms - 1000 * +(q.get('desde') || 0); const dt = Math.min(0.1, (ms - ant) / 1000), t = segundo(((ms - ini) / 1000) % DURA); ant = ms;
      m.cuadro(t, dt, { ...m.cam(t), corte: Math.abs(t - tAnt) > 0.2 }); tAnt = t;
    };
    requestAnimationFrame(cuadro);
  }
} catch (e) { di(`No se puede ver: ${e.message}`); }
