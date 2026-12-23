// Graba un plano en modo foto, fotograma a fotograma, y se lo pasa a tools/graba.mjs, que es quien abre esta página.
//   ?plano=pueblo|alex  &muestras=32  &desde=0&hasta=211  &w=1920
import { crea, MAXIMA } from '../../../../motor/webgpu/index.js';
import { japon, pozaDeAlex } from './index.js';
const q = new URLSearchParams(location.search), PLANOS = { pueblo: [japon, 1920, 804], alex: [pozaDeAlex, 1920, 1080, 151] };
const [zona, W, H, TOPE = 1e9] = PLANOS[q.get('plano')] || PLANOS.pueblo, w = +(q.get('w') || W), h = Math.round((H * w) / W / 2) * 2, muestras = +(q.get('muestras') || 32);
const di = (s) => { document.querySelector('#d').textContent = s; }, manda = (ruta, body) => fetch(ruta, { method: 'POST', body }).then((r) => { if (!r.ok) throw new Error(`No se guarda: ${r.status}`); });
try {
  const canvas = document.querySelector('#c'), copia = new OffscreenCanvas(w, h), papel = copia.getContext('2d');
  const m = await crea({ canvas, zona: zona(), avisa: di, escala: 1, ajustes: { ...MAXIMA, sombra: 1024, cerca: 70 } }); m.tam(w, h, 1);
  const { fps, dur } = m.plano, fin = Math.min(+(q.get('hasta') || 1e9), TOPE, Math.round(fps * dur) + 1), hechos = new Set(await (await fetch('/hechos')).json());
  const T = performance.now(); let n = 0;
  for (let i = +(q.get('desde') || 0); i < fin; i++) {
    if (hechos.has(i)) continue;
    await m.retrato(i / fps, { muestras, alCada: (j, de) => { if (j === de) papel.drawImage(canvas, 0, 0, w, h); } });
    await manda(`/fotograma/${i}`, await copia.convertToBlob({ type: 'image/jpeg', quality: 0.98 }));
    n++; const s = (performance.now() - T) / 1000 / n; di(`Fotograma ${i + 1} de ${fin} · ${s.toFixed(1)} s cada uno · quedan ${Math.ceil(((fin - i - 1) * s) / 60)} min`);
  }
  await manda('/fin', ''); di('Listo. Ya se puede cerrar esta pestaña.');
} catch (e) { di(`No se graba: ${e.message}`); await manda('/falla', String(e.stack || e)).catch(() => {}); }
