import {movil} from './recortes.js';
import {clip} from '../ultima.js';
import {llamada} from './llamada.js';
// La película en vivo. Manda el sonido; la imagen le sigue. Los tiempos salen de ../guion.json.
//   ?t=24  empieza en ese segundo;  ?pinta=0  sin imagen;  ?delante=3  gigas de escenas preparadas a la vez, para equipos con poca memoria;  ?ligera  para gráficas flojas;  ?datos  enseña cómo va
import './style.css';
import { quality } from '@kit';
import { vs } from '../../../app/versus/state.js';
import { contextoComun, trackGain } from '../../../app/volume.js';
import { avanza, latencia, freno, sonando, vigilaPestana } from '../../selecciones/reloj.js';
import { compas } from '../../../motor/webgpu/compas.js';
import { creaSonidoConvocados } from '../sonido/index.js';
import { ESCENAS, segundo as enPelicula, enPantalla } from '../guion.js';
import { TRAMOS, DUR, cual, bandas } from './tramos.js';
import { director } from './director.js';
import { encima } from './encima.js';
import { paso } from './paso.js';
import { crea, pinza } from './util.js';

const ESPERA = 120;      // segundos que se espera, como mucho, a que esté todo preparado
const ANCHO = 2560;      // de aquí para arriba no se nota y cuesta el doble: lo que sobra de pantalla se amplía
const reloj = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const luego = (s) => new Promise((r) => setTimeout(r, s * 1000));

export async function play(ctx) {
  const q = new URLSearchParams(location.search), corta = new AbortController(), desde = ctx.win ? enPantalla('anillo', 4.5) : pinza(+q.get('t') || 0, 0, DUR - 1), hasta = ctx.win ? enPantalla('anillo', 10) : DUR;
  let t = desde, corre = false, acabada = false, salta = true, antes = 0, rueda = 0, son = null, D = null, m = null, Z = null, sonaba = false, ve = 0, parada = false, esperado = 0;

  // ---------- la sala ----------
  const sala = crea('div', 'cv', ctx.stage), caja = crea('div', 'cv-caja', sala), lienzo = crea('canvas', 'cv-vivo', caja), segundo = crea('canvas', 'cv-vivo', caja), pon = encima(caja, { url: ctx.url }), P = paso(crea('canvas', 'cv-paso', caja)), rotula = pon.comun();
  const cartel = crea('div', 'cv-cartel', sala), mandos = crea('div', 'cv-mandos', sala), datos = q.has('datos') ? crea('pre', 'cv-datos', sala) : null;
  mandos.innerHTML = `<button type="button" aria-label="Pausa"></button><input type="range" min="0" max="${DUR}" step="0.05" value="0" aria-label="Segundo de la película"><output>0:00</output>`;
  const [boton, barra, hora] = mandos.children; cartel.hidden = true;
  if (ctx.win) mandos.hidden = true;
  const carga = crea('div', 'cv-carga', sala); crea('p', '', carga).textContent = ctx.win ? 'Un momento' : 'Preparando la película'; const avance = crea('i', '', crea('span', '', carga));

  const espera = crea('div', 'cv-carga', sala); crea('p', '', espera).textContent = 'Preparando esta parte'; espera.hidden = true;

  const papel=crea('canvas','papel',caja);
  const rec=await movil(papel);
  const llamadaLocal=llamada(caja,contextoComun(),trackGain);
  let delante = null; const ensena = (c) => { if (c === delante) return; if (delante) delante.style.visibility = 'hidden'; if (c) c.style.visibility = 'visible'; delante = c; };
  let forma = 0, ancho = 0, alto = 0;
  function mide(cine) {      // en cine, a todo lo ancho en una pantalla panorámica
    const a = cine ? 2.388 : 16 / 9, w = Math.min(sala.clientWidth, sala.clientHeight * a), h = w / a; if (a === forma && w === ancho && h === alto) return;
    forma = a; ancho = w; alto = h; caja.style.cssText = `width:${w}px;height:${h}px;--alto:${cine ? h * 1080 / 804 : h}px`; caja.classList.toggle('cine', cine); const d = Math.min(devicePixelRatio || 1, 2, ANCHO / w); rec.tam(w,h,d); D?.tam(w, h, d); P?.tam(w, h, d);
  }

  // ---------- el sonido y la gráfica, a la vez ----------
  ctx.onClosing(() => { corre = false; llamadaLocal.pausa(); son?.sal(); });
  const cierra = () => { corta.abort(new Error('cerrada')); llamadaLocal.fuera();rec.fuera();cancelAnimationFrame(rueda); deja(); son?.dispose(); D ? D.fuera() : m?.fuera(); P?.fuera(); sala.remove(); };
  const deja = vigilaPestana(() => { antes = 0; }); ctx.onClose(cierra);
  const conSonido = creaSonidoConvocados({ ac: contextoComun() || undefined, volumen: trackGain, reloj: { latencia, freno, sonando }, cortes: TRAMOS.slice(1).map((T) => T.de), guion: { ESCENAS, DUR, segundo: enPelicula, enPantalla } })
    .then((s) => { if (corta.signal.aborted || !s.guion) s.dispose(); else son = s; }).catch((e) => console.error('[convocados] sin sonido', e));
  const enVivo = (async () => {
    if(!navigator.gpu)throw Error('Esta película necesita WebGPU en un ordenador. Abre Chrome con aceleración gráfica.');
    const [{ crea: motor }, { zonas }] = await Promise.all([import('../../../motor/webgpu/index.js'), import('./zonas.js')]); Z = zonas();
    const x = await motor({ canvas: lienzo, zona: (Z[TRAMOS[cual(desde)].zona]?.zona || Z.cascada.zona), escala: +(q.get('escala') || 0), ajustes: q.has('ligera') ? { balon: 'chispa', sombra: 1024, sombraCriatura: 512, cielo: 512, lejos: 512, textura: 512, bruma: [64, 36] } : { balon: 'chispa' }, senal: corta.signal, avisa: (s) => { if (/^Se ha perdido/.test(s)) { D = m = null; ensena(null); } } });
    if (corta.signal.aborted) return x.fuera();
    m = x; D = director(m, Z, { memoria: +(q.get('delante') || ((navigator.deviceMemory || 8) >= 8 ? 1.4 : 1)), comunes: [lienzo, segundo], lienzo: () => { const c = crea('canvas', 'cv-vivo'); lienzo.after(c); return c; }, avisa: (s) => { if (datos) console.info('[convocados]', s); } }); ancho = 0; mide(bandas(t).cine); await D.prepara(t, (n, de) => { avance.style.transform = `scaleX(${pinza(n / (de || 1))})`; });
  })().catch((e) => { if(!corta.signal.aborted) throw e; });

  // ---------- mandos ----------
  const marca = () => { boton.className = corre ? 'pausa' : ''; boton.setAttribute('aria-label', corre ? 'Pausa' : 'Seguir'); };
  const marcha = (si) => { if (si && acabada) { t = desde; salta = true; } if (si) acabada = false; corre = si;  cartel.hidden = !acabada; antes = 0; if (si) { son?.entra(); } else { llamadaLocal.pausa(); son?.sal(); } marca(); };
  const irA = (x) => { t = pinza(x, 0, DUR - 0.05);  salta = true; esperado = 0; acabada = false; cartel.hidden = true; clearTimeout(ve); ve = setTimeout(() => { if (corre && !parada) son?.ve(t); }, 90); };
  mandos.addEventListener('click', (e) => e.stopPropagation()); mandos.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
  boton.addEventListener('click', () => marcha(!corre)); barra.addEventListener('input', () => irA(+barra.value));
  let dormir = 0; const asoma = () => { sala.classList.add('mira'); clearTimeout(dormir); dormir = setTimeout(() => sala.classList.remove('mira'), 2200); }; sala.addEventListener('pointermove', asoma);

  // ---------- el final ----------
  function acaba() {
    marcha(false); acabada=true; cartel.hidden=true; asoma();ctx.done();
  }

  window.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat&&e.target.tagName!=='BUTTON'){e.preventDefault();marcha(!corre)}},{signal:corta.signal});
  const toca = compas(), tirones = []; let cuenta = 0, cuando = 0, fps = 0, peor = 0, peorAhora = 0;
  function va(ahora) {
    rueda = requestAnimationFrame(va); if (!toca(ahora)) return; const real = antes ? (ahora - antes) / 1000 : 1 / 60; antes = ahora;
    // si se salta a una escena que aún no está, la película la espera (como mucho ESPERA segundos) en vez de pasar en negro
    const nolista = corre && !!D?.falta(t), falta = nolista && esperado < ESPERA; if (!nolista) esperado = 0; if (falta) { esperado += real; if (!parada) { parada = true; son?.sal(); espera.hidden = false; } } else if (parada) { parada = false; espera.hidden = true; if (corre) { son?.entra(); sonaba = false; } }
    if (corre && !falta) {
      const suena = son && son.ac.state === 'running', oido = suena ? son.oye() : null, a = avanza(real, t, oido); t += a.dt; if (suena && (a.vuelve || !sonaba)) son.ve(t); sonaba = suena; if (suena) son.paso(t);
      if (t >= hasta) { t = hasta - 0.02; acaba(); }
    } else if (!salta && !falta) return;
    const B = bandas(t); mide(B.cine); const x = D ? D.cuadro(t, corre ? real : 1 / 60, salta, alto / ancho) : null; ensena(x); pon.escena(t, !!x); const T = TRAMOS[cual(t)]; rotula(t, Z?.[T.zona]?.cabezas?.(T.E.id, t - T.E.de, alto / ancho)); sala.dataset.vivo = x ? 'si' : ''; P?.cuadro(t, x, !!D?.fresco, salta, D?.otra);
    caja.style.clipPath = B.tapa ? `inset(${12.78 * B.tapa}% 0)` : ''; salta = !corre && salta && !!D && !!x && !D.fresco;
    papel.hidden=t>=clip.inicio;if(!papel.hidden)rec.pinta(t);
    llamadaLocal.pinta(t,T.E.id,corre && !falta);
    barra.value = t; hora.textContent = reloj(t); peorAhora = Math.max(peorAhora, real); cuenta++; if (datos && corre && real > 0.06) tirones.push({ t: +t.toFixed(2), ms: Math.round(real * 1000), escena: T.zona, hace: D?.hace || '' });
    if (ahora - cuando > 1000) { fps = cuenta * 1000 / (ahora - cuando); peor = peorAhora; cuenta = 0; peorAhora = 0; cuando = ahora; if (datos) datos.textContent = `${t.toFixed(1)} s · ${fps.toFixed(0)} fps · el peor, ${(peor * 1000).toFixed(0)} ms · ${sala.dataset.vivo ? 'en vivo' : 'en negro'}\n${m?.datos() || 'sin gráfica'}\nlistas: ${D?.listas.join(', ') || '-'}${D?.rotas.size ? `\nno salen: ${[...D.rotas].join(', ')}` : ''}`; }
  }

  P?.calienta(); ancho = 0; mide(bandas(desde).cine); vs.onReady?.(); await Promise.race([Promise.all([conSonido, enVivo]), luego(ESPERA)]); if (corta.signal.aborted) return;
  carga.remove(); marcha(true); asoma(); rueda = requestAnimationFrame(va);
  if (ctx.prueba || q.has('datos')) window.CONVOCADOS = { irA, marcha, tirones, get t() { return t; }, get m() { return m; }, get D() { return D; }, get son() { return son; }, get P() { return P; } };
}
