// La película en vivo. Manda el sonido; la imagen le sigue. Debajo corre siempre el vídeo de base, que se ve en los tramos sin escena propia o cuando una no está lista.
//   ?t=24  empieza en ese segundo;  ?pinta=0  todo en vídeo;  ?delante=3  gigas de escenas preparadas a la vez, para equipos con poca memoria;  ?ligera  para gráficas flojas;  ?datos  enseña cómo va
import './style.css';
import { quality } from '@kit';
import { vs } from '../../../app/versus/state.js';
import { contextoComun, trackGain } from '../../../app/volume.js';
import { avanza, latencia, freno, sonando, vigilaPestana } from '../../selecciones/reloj.js';
import { compas } from '../../../motor/webgpu/compas.js';
import { creaSonidoConvocados } from '../sonido/index.js';
import { TRAMOS, DUR, CINE, ABRE, cual } from './tramos.js';
import { director } from './director.js';
import { encima } from './encima.js';
import { paso } from './paso.js';
import { crea, pinza } from './util.js';

const BASE = '/media/convocados/base.mp4', ESPERA = 120;      // segundos que se espera, como mucho, a que esté todo preparado
const reloj = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const luego = (s) => new Promise((r) => setTimeout(r, s * 1000));

export async function play(ctx) {
  const q = new URLSearchParams(location.search), corta = new AbortController(), desde = ctx.win ? 84.3 : pinza(+q.get('t') || 0, 0, DUR - 1), hasta = ctx.win ? 87 : DUR;
  let t = desde, corre = false, acabada = false, salta = true, antes = 0, rueda = 0, son = null, D = null, m = null, sonaba = false, ve = 0;

  // ---------- la sala ----------
  const sala = crea('div', 'cv', ctx.stage), caja = crea('div', 'cv-caja', sala), video = crea('video', '', caja), lienzo = crea('canvas', 'cv-vivo', caja), segundo = crea('canvas', 'cv-vivo', caja), pon = encima(caja, { foto: ctx.url('jugadores/p2.jpg') }), P = paso(crea('canvas', 'cv-paso', caja));
  const cartel = crea('div', 'cv-cartel', sala), mandos = crea('div', 'cv-mandos', sala), datos = q.has('datos') ? crea('pre', 'cv-datos', sala) : null;
  Object.assign(video, { muted: true, playsInline: true, preload: 'auto', src: BASE });
  mandos.innerHTML = `<button type="button" aria-label="Pausa"></button><input type="range" min="0" max="${DUR}" step="0.05" value="0" aria-label="Segundo de la película"><output>0:00</output>`;
  const [boton, barra, hora] = mandos.children; cartel.hidden = true;
  if (ctx.win) mandos.hidden = true;
  const carga = crea('div', 'cv-carga', sala); crea('p', '', carga).textContent = ctx.win ? 'Un momento' : 'Preparando la película'; const avance = crea('i', '', crea('span', '', carga));

  let delante = null; const ensena = (c) => { if (c === delante) return; if (delante) delante.style.visibility = 'hidden'; if (c) c.style.visibility = 'visible'; delante = c; };
  let forma = 0, ancho = 0, alto = 0;
  function mide(cine) {      // cine hasta el segundo 36: a todo lo ancho en una pantalla panorámica
    const a = cine ? 2.388 : 16 / 9, w = Math.min(sala.clientWidth, sala.clientHeight * a), h = w / a; if (a === forma && w === ancho && h === alto) return;
    forma = a; ancho = w; alto = h; caja.style.cssText = `width:${w}px;height:${h}px;--alto:${cine ? h * 1080 / 804 : h}px`; caja.classList.toggle('cine', cine); const d = Math.min(devicePixelRatio || 1, 2); D?.tam(w, h, d); P?.tam(w, h, d);
  }

  // ---------- el sonido y la gráfica, a la vez ----------
  ctx.onClosing(() => { corre = false; son?.sal(); });
  const cierra = () => { corta.abort(new Error('cerrada')); cancelAnimationFrame(rueda); deja(); son?.dispose(); D ? D.fuera() : m?.fuera(); P?.fuera(); video.removeAttribute('src'); video.load(); sala.remove(); };
  const deja = vigilaPestana(() => { antes = 0; }); ctx.onClose(cierra);
  const conSonido = creaSonidoConvocados({ ac: contextoComun() || undefined, volumen: trackGain, reloj: { latencia, freno, sonando }, cortes: TRAMOS.slice(1).map((T) => T.de) })
    .then((s) => { if (corta.signal.aborted) s.dispose(); else son = s; }).catch((e) => console.error('[convocados] sin sonido', e));
  const enVivo = (async () => {
    if (q.get('pinta') === '0' || !navigator.gpu || quality().mob) return;
    const [{ crea: motor }, { zonas }] = await Promise.all([import('../../../motor/webgpu/index.js'), import('./zonas.js')]), Z = zonas();
    const x = await motor({ canvas: lienzo, zona: (Z[TRAMOS[cual(desde)].zona]?.zona || Z.cascada.zona), escala: +(q.get('escala') || 0), ajustes: q.has('ligera') ? { sombra: 1024, sombraCriatura: 512, cielo: 512, lejos: 512, textura: 512, bruma: [64, 36] } : {}, senal: corta.signal, avisa: (s) => { if (/^Se ha perdido/.test(s)) { D = m = null; ensena(null); } } });
    if (corta.signal.aborted) return x.fuera();
    m = x; D = director(m, Z, { memoria: +(q.get('delante') || ((navigator.deviceMemory || 8) >= 8 ? 3.2 : 1.5)), comunes: [lienzo, segundo], lienzo: () => { const c = crea('canvas', 'cv-vivo'); lienzo.after(c); return c; }, avisa: (s) => { if (datos) console.info('[convocados]', s); } }); ancho = 0; mide(t < CINE); await D.prepara(t, (n, de) => { avance.style.transform = `scaleX(${pinza(n / (de || 1))})`; });
  })().catch((e) => { if (!corta.signal.aborted) console.warn(`[convocados] sale en vídeo: ${e.message}`); });

  // ---------- mandos ----------
  const marca = () => { boton.className = corre ? 'pausa' : ''; boton.setAttribute('aria-label', corre ? 'Pausa' : 'Seguir'); };
  const marcha = (si) => { if (si && acabada) { t = desde; salta = true; } if (si) acabada = false; corre = si; cartel.hidden = !acabada; antes = 0; if (si) { son?.entra(); video.play().catch(() => {}); } else { son?.sal(); video.pause(); } marca(); };
  const irA = (x) => { t = pinza(x, 0, DUR - 0.05); salta = true; acabada = false; cartel.hidden = true; clearTimeout(ve); ve = setTimeout(() => { if (corre) son?.ve(t); }, 90); };
  mandos.addEventListener('click', (e) => e.stopPropagation()); mandos.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
  boton.addEventListener('click', () => marcha(!corre)); barra.addEventListener('input', () => irA(+barra.value));
  let dormir = 0; const asoma = () => { sala.classList.add('mira'); clearTimeout(dormir); dormir = setTimeout(() => sala.classList.remove('mira'), 2200); }; sala.addEventListener('pointermove', asoma);

  // ---------- el final ----------
  function acaba() {
    acabada = true; marcha(false); acabada = true; cartel.hidden = false; const L = ctx.win ? ctx.teams.slice(0, 1) : ctx.teams;
    cartel.replaceChildren(); crea('h2', '', cartel).textContent = ctx.win ? L[0].name : 'Estáis todos convocados'; const filas = crea('div', 'cv-equipos', cartel);
    for (const e of L) { const c = crea('section', '', filas); if (!ctx.win) crea('h3', '', c).textContent = e.name; for (const p of e.members) crea('p', '', c).textContent = p.name; }
    ctx.done();
  }

  // el vídeo va a remolque: se corrige con la velocidad y solo salta si se ha ido lejos
  function acompana() {
    if (video.readyState < 1) return; const d = t - video.currentTime; if (salta || Math.abs(d) > 0.4) { if (!video.seeking) video.currentTime = Math.min(t + (corre ? 0.05 : 0), DUR - 0.05); video.playbackRate = 1; } else if (corre) video.playbackRate = Math.abs(d) < 0.02 ? 1 : 1 + pinza(d * 1.5, -0.25, 0.25);
    if (corre && video.paused) video.play().catch(() => {});
  }

  const toca = compas(); let cuenta = 0, cuando = 0, fps = 0, peor = 0, peorAhora = 0;
  function va(ahora) {
    rueda = requestAnimationFrame(va); if (!toca(ahora)) return; const real = antes ? (ahora - antes) / 1000 : 1 / 60; antes = ahora;
    if (corre) {
      const suena = son && son.ac.state === 'running', oido = suena ? son.oye() : null, a = avanza(real, t, oido); t += a.dt; if (suena && (a.vuelve || !sonaba)) son.ve(t); sonaba = suena; if (suena) son.paso(t);
      if (t >= hasta) { t = hasta - 0.02; acaba(); }
    } else if (!salta) return;
    mide(t < CINE); if (D) { const x = D.cuadro(t, corre ? real : 1 / 60, salta, alto / ancho); ensena(x); pon(t, !!x); sala.dataset.vivo = x ? 'si' : ''; P?.cuadro(t, x || video, !x || D.fresco, salta, D.otra); } else { pon(t, false); P?.cuadro(t, video, true, salta); }
    caja.style.clipPath = t >= CINE && t < CINE + ABRE && sala.dataset.vivo ? `inset(${12.78 * (1 - (t - CINE) / ABRE)}% 0)` : ''; acompana(); salta = !corre && salta && video.seeking;
    barra.value = t; hora.textContent = reloj(t); peorAhora = Math.max(peorAhora, real); cuenta++;
    if (ahora - cuando > 1000) { fps = cuenta * 1000 / (ahora - cuando); peor = peorAhora; cuenta = 0; peorAhora = 0; cuando = ahora; if (datos) datos.textContent = `${t.toFixed(1)} s · ${fps.toFixed(0)} fps · el peor, ${(peor * 1000).toFixed(0)} ms · ${sala.dataset.vivo ? 'en vivo' : 'vídeo'}\n${m?.datos() || 'sin gráfica'}\nlistas: ${D?.listas.join(', ') || '-'}${D?.rotas.size ? `\nen vídeo: ${[...D.rotas].join(', ')}` : ''}`; }
  }

  P?.calienta(); ancho = 0; mide(desde < CINE); vs.onReady?.(); await Promise.race([Promise.all([conSonido, enVivo]), luego(ESPERA)]); if (corta.signal.aborted) return;
  carga.remove(); marcha(true); asoma(); rueda = requestAnimationFrame(va);
  if (q.has('datos')) window.CONVOCADOS = { irA, marcha, get t() { return t; }, get m() { return m; }, get D() { return D; }, get son() { return son; }, video };
}
