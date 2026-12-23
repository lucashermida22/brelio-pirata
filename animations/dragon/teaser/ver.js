// Página del súper teaser.  ver.html?t=4 se para en ese segundo; ?solo=ojo,morro no carga los demás planos (sus zonas: cascada, ojo, mar, morro).
// Para grabarlo:  ver.html?fina=1&w=1920&h=1080  y, cuando window.listo,  await teaser.foto(i / 30, 64)  devuelve ese fotograma en PNG (data:); donde la cámara corre sube sola las muestras, hasta 240. Son 405; el título va aparte.
import { crea, MAXIMA } from '../../../motor/webgpu/index.js';
import { compas } from '../../../motor/webgpu/compas.js';
import { v } from '../../../motor/webgpu/mates.js';
import { planos } from './planos.js';

const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), di = (s) => { $('#d').textContent = s; };
const base = import.meta.url.replace(/teaser\/[^/]*$/, 'assets/'), solo = q.get('solo')?.split(',');
const lista = planos(base).map((p, i, l) => ({ ...p, t0: l.slice(0, i).reduce((s, x) => s + x.dur, 0) })), dur = lista.at(-1).t0 + lista.at(-1).dur;
const vale = lista.filter((p) => !solo || solo.includes(p.zona.id)), en = (t) => lista.findLast((p) => t >= p.t0 - 1e-6) ?? lista[0];
const fijo = q.has('w') ? [+q.get('w'), +q.get('h')] : null, canvas = document.createElement('canvas'); document.body.prepend(canvas);

let t = +(q.get('t') || vale[0].t0), corre = !q.has('t') && !fijo, antes = 0, salto = true, puesto = null;
try {
  const m = await crea({ canvas, avisa: di, zona: en(t).zona, escala: +(q.get('escala') || (fijo ? 1 : 0)), ajustes: { ...(q.has('fina') && MAXIMA), balon: false } });
  const mide = () => { if (fijo) return m.tam(...fijo, 1); const w = Math.min(innerWidth, (innerHeight * 16) / 9); canvas.style.width = `${w}px`; canvas.style.height = `${(w * 9) / 16}px`; m.tam(w, (w * 9) / 16, Math.min(devicePixelRatio, 2)); };
  const ve = async (p) => { if (p === puesto) return; if (m.zona !== p.zona) await m.cambia(p.zona); puesto = p; salto = true; };
  /** Pinta el segundo T del teaser en vivo. dt es lo que ha pasado desde el anterior; con guarda, devuelve la imagen. */
  // el objetivo: en el modo foto cada muestra mira desde otro punto del cristal hacia el mismo sitio, y lo que no está a esa distancia sale desenfocado
  const vuelta = (n, b) => { let x = 0, k = 1 / b; for (; n; n = Math.floor(n / b), k /= b) x += (n % b) * k; return x; };      // Hammersley: con el instante de cada muestra reparte por igual el tiempo y el cristal
  const camara = m.cam; let vez = 0;
  m.cam = (l) => { const c = camara(l), R = m.zona.lente; if (!R || !vez) return c; const n = Math.max(0, vez++ - 7), f = v.norma(v.menos(c.target, c.pos)), x = v.norma(v.cruz(f, [0, 1, 0])), y = v.cruz(x, f), r = R * Math.sqrt(vuelta(n, 2)), a = 2 * Math.PI * vuelta(n, 3); return { ...c, pos: v.mas(v.mas(c.pos, x, r * Math.cos(a)), y, r * Math.sin(a)) }; };
  const pinta = async (T, dt = 1 / 60, guarda = false) => { const p = en(T); await ve(p); const l = T - p.t0 + p.desde; const hecho = m.cuadro(l, dt, { ...m.cam(l), corte: salto }); if (hecho !== false) salto = false; const u = guarda ? canvas.toDataURL('image/jpeg', 0.96) : null; await m.espera(); return u; };
  const foto = async (T, muestras = 64) => { const p = en(T), l = T - p.t0 + p.desde; await ve(p); if (salto) await pinta(T); let u; vez = 0; const h = 1 / 120, px = m.zona.corre ? m.zona.corre(m.cam(Math.max(0, l - h)), m.cam(l + h)) * canvas.height : 0; muestras = Math.max(muestras, Math.min(240, Math.ceil(px / 0.45))); window.teaser.ultima = { px, muestras }; vez = 1; await m.retrato(l, { muestras, abierto: 2 * h, alCada: (i) => { if (i === muestras) u = canvas.toDataURL('image/png'); } }); vez = 0; return u; };
  window.teaser = { dur, m, pinta, foto, planos: lista }; mide(); addEventListener('resize', mide);
  if (!fijo) for (const p of vale) await m.prepara(p.zona);
  const toca = compas();
  const va = (ahora) => {
    requestAnimationFrame(va); if (!toca(ahora)) return; const dt = Math.min(0.1, (ahora - (antes || ahora)) / 1000); antes = ahora;
    if (corre) { t += dt; if (t >= vale.at(-1).t0 + vale.at(-1).dur) { t = vale[0].t0; salto = true; } $('#b').value = t; }
    const p = en(t), l = t - p.t0 + p.desde; if (!m.lista(p.zona)) return; if (p !== puesto) { m.entra(p.zona); puesto = p; salto = true; }
    if (m.cuadro(l, dt || 1 / 60, { ...m.cam(l), corte: salto }) !== false) salto = false; di(`${p.nombre} · ${t.toFixed(1)} s · ${m.datos()}`);
  };
  $('#p').addEventListener('click', () => { corre = !corre; $('#p').textContent = corre ? 'Pausa' : 'Seguir'; });
  $('#b').addEventListener('input', (e) => { corre = false; $('#p').textContent = 'Seguir'; t = +e.target.value; salto = true; });
  $('#f').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
  if (!corre) $('#p').textContent = 'Seguir';
  if (fijo) $('#m').style.display = 'none'; else requestAnimationFrame(va);
  window.listo = true;
} catch (e) { console.error(e); di(`No arranca: ${e.message}`); }
