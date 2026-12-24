// La corta, en vivo. Manda el sonido y la imagen le sigue. Se prepara todo antes de empezar, y ya no se carga nada más.
import './style.css';
import { contextoComun, trackGain } from '../../../app/volume.js';
import { avanza, latencia, vigilaPestana } from '../../selecciones/reloj.js';
import { compas } from '../../../motor/webgpu/compas.js';
import { crea as motor } from '../../../motor/webgpu/index.js';
import { zonas } from './zonas.js';
import { creaSonido } from './sonido.js';
import { monta, ROTULOS, FINAL } from './guion.js';

const ANCHO = 2560, pinza = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), hace = (que, clase, padre) => { const e = document.createElement(que); e.className = clase; padre.append(e); return e; };
// los recortes no están en el repo: si faltan, la película se monta sin ellos
async function recortes(k) {
  const r = await fetch(`/media/convocados/chorra/${k}.js`).catch(() => null); if (!r?.ok || /html/.test(r.headers.get('content-type') || '')) return null;
  const u = URL.createObjectURL(new Blob([await r.text()], { type: 'text/javascript' })); try { return await import(/* @vite-ignore */ u); } finally { URL.revokeObjectURL(u); }
}

export async function play(sitio, { alAcabar = () => {}, datos = false } = {}) {
  const ac = contextoComun(), corta = new AbortController(), salida = ac.createGain(), maestro = trackGain(ac.createGain(), 0.9); salida.connect(maestro).connect(ac.destination);
  const sala = hace('div', 'co', sitio), lienzo = hace('canvas', '', sala), papel = hace('canvas', '', sala), velo = hace('div', 'co-velo', sala), rotulo = hace('p', 'co-rotulo', sala), carga = hace('div', 'co-carga', sala);
  hace('b', '', carga).textContent = 'Un momento'; const barra = hace('i', '', hace('span', '', carga)), avance = (x) => { barra.style.transform = `scaleX(${pinza(x)})`; };

  const [intro, final] = await Promise.all(['intro', 'final'].map(recortes)), P = {}, suyo = { intro, final }, M = monta((k) => !!suyo[k], (k) => suyo[k]?.DUR);
  for (const k of ['intro', 'final']) if (suyo[k]) P[k] = await suyo[k].crea({ lienzo: papel, ac, salida });
  avance(0.05);
  const son = await creaSonido(ac, salida, M); avance(0.15);

  const Z = zonas(), nombres = [...new Set(M.tramos.map((g) => g.zona).filter(Boolean))]; let m = null, ancho = 0, alto = 0;
  const mide = () => { const w = sala.clientWidth, h = sala.clientHeight; if (w === ancho && h === alto) return; ancho = w; alto = h; const d = Math.min(devicePixelRatio || 1, 2, ANCHO / w); m?.tam(w, h, d); papel.width = Math.round(w * d); papel.height = Math.round(h * d); };
  // el encuadre está pensado para 16:9: en una pantalla más ancha se recorta un poco por arriba y por abajo
  const cam = (z, s) => { const c = Z[z].zona.cam?.(s, alto / ancho) ?? m.cam(s), k = pinza((alto / ancho) / (9 / 16), z === 'asoma' ? 1 : 0.76, 1.6); return { ...c, fov: 2 * Math.atan(Math.tan(c.fov * Math.PI / 360) * k) * 180 / Math.PI }; };
  const rotas = new Set();
  try {
    m = await motor({ canvas: lienzo, zona: Z[nombres[0]].zona, senal: corta.signal, avisa: (s) => console.info('[corta]', s) }); mide();
    for (const [i, n] of nombres.entries()) {
      try { await m.prepara(Z[n].zona); m.entra(Z[n].zona); for (const s of Z[n].calienta) { m.cuadro(s, 1 / 60, { ...cam(n, s), corte: true }); await m.espera(); } } catch (e) { rotas.add(n); console.warn(`[corta] «${n}» no sale: ${e.message}`); }
      avance(0.15 + 0.85 * (i + 1) / nombres.length);
    }
  } catch (e) { console.warn(`[corta] sin dragón: ${e.message}`); m = null; }

  let t = 0, corre = false, antes = 0, rueda = 0, base = 0, de = -1, sPapel = null, pintado = false, dormir = 0; const toca = compas(), tarda = latencia(ac);
  const papelEn = (x) => { const g = M.tramos[M.cual(x)]; return g?.papel && P[g.papel] ? g : null; };
  const suena = () => { const cero = ac.currentTime + 0.06; base = cero - t; son.suena(t, cero); sPapel?.calla(); const g = papelEn(t); sPapel = g ? P[g.papel] : null; sPapel?.suena(t - g.a); };
  const calla = () => { son.calla(); sPapel?.calla(); sPapel = null; };
  const marcha = (si) => { if (si && t >= M.dur - 0.05) t = 0; corre = si; antes = 0; if (si) { ac.resume(); suena(); } else calla(); };
  const irA = (x) => { t = pinza(x, 0, M.dur - 0.05); de = -1; if (corre) suena(); };
  const desde = performance.now() + 3000, asoma = () => { if (performance.now() < desde) return; sala.classList.add('mira'); clearTimeout(dormir); dormir = setTimeout(() => sala.classList.remove('mira'), 2200); }; sala.addEventListener('pointermove', asoma);

  function pinta(dt) {
    mide(); const i = M.cual(t), T = M.tramos[i], x = t - T.a, corte = i !== de; if (corte) { de = i; pintado = false; }
    if (corre && T.papel && P[T.papel] && sPapel !== P[T.papel]) { sPapel?.calla(); sPapel = P[T.papel]; sPapel.suena(x); } else if (sPapel && sPapel !== P[T.papel]) { sPapel.calla(); sPapel = null; }
    const zona = T.zona && m && !rotas.has(T.zona) && !(T.id === 'kebab' && P.final && x < FINAL.techo - 0.6) ? T.zona : null;      // con el techo puesto no hace falta pintar lo de detrás
    if (zona) { const s = T.de + x; if (m.zona !== Z[zona].zona) m.entra(Z[zona].zona); if (m.cuadro(s, Math.max(dt, 1e-3), { ...cam(zona, s), corte: !pintado })) pintado = true; }
    lienzo.style.visibility = zona && pintado ? 'visible' : 'hidden';
    if (T.papel && P[T.papel]) { P[T.papel].pinta(x); papel.style.visibility = 'visible'; } else papel.style.visibility = 'hidden';
    const r = T.id === 'ojo' && ROTULOS.find(([a, b]) => x >= a && x < b); rotulo.style.opacity = r ? pinza((x - r[0]) / 0.25) * pinza((r[1] - x) / 0.2) : 0; if (r) { rotulo.textContent = r[2]; rotulo.style.transform = `scale(${1 + 0.02 * (x - r[0])})`; }
    // de la cascada a las nubes se pasa por dentro de una nube
    velo.style.opacity = T.id === 'cascada' ? pinza((x - T.dura + 0.5) / 0.5) ** 2 : T.id === 'nubes' ? pinza(1 - x / 0.9) ** 1.5 : 0;
  }
  function va(ahora) {
    rueda = requestAnimationFrame(va); if (!toca(ahora)) return; const real = antes ? (ahora - antes) / 1000 : 1 / 60; antes = ahora;
    if (corre) { const a = avanza(real, t, ac.state === 'running' ? ac.currentTime - base - tarda() : null); t += a.dt; if (a.vuelve) suena(); if (t >= M.dur) { t = M.dur - 0.02; marcha(false); alAcabar(); } }
    pinta(corre ? real : 1 / 60);
  }
  const deja = vigilaPestana(() => { antes = 0; if (corre) suena(); }), tapa = () => { if (document.hidden) calla(); }; document.addEventListener('visibilitychange', tapa);
  carga.remove(); const mando = { M, irA, marcha, asoma, get t() { return t; }, get corre() { return corre; }, get m() { return m; }, pinta(x) { corre = false; t = x; de = -1; pinta(1 / 60); return m?.espera(); },
    fuera() { corre = false; cancelAnimationFrame(rueda); calla(); deja(); document.removeEventListener('visibilitychange', tapa); corta.abort(new Error('cerrada')); m?.fuera(); maestro.disconnect(); sala.remove(); } };
  if (!datos) { marcha(true); rueda = requestAnimationFrame(va); }
  return mando;
}
