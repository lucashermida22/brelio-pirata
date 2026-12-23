// La chuleta abierta: Mati detrás (escena.js), el pulso para ganársela (pulso.js) y las cartas delante, en HTML. Tocar una palabra, o teclearla, lanza su animación y la teclea allí.
import './chuleta.css';
import { $, $$, esc, toast, webglOK } from '../util.js';
import { urlOf } from '../media.js';
import { state } from '../state.js';
import { makeTeams } from '../teams.js';
import { contextoComun, trackGain } from '../volume.js';
import * as previa from '../versus/previa.js';
import { play, prefetch, animLabel } from '../versus/runtime.js';
import { quality } from '../versus/kit.js';
import { vs } from '../versus/state.js';
import { cartas, SORPRESAS, SECRETAS } from './datos.js';
import { empieza, ganada, apunta, sabida, apuntaTodo, SONIDOS } from './pulso.js';
import { SONIDO, quieto } from './index.js';

const CARTAS = cartas(animLabel);
export const escena = () => import('./escena.js');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let visto = false, abierta = null;      // la entrada entera solo sale la primera vez; después, directo al pulso o a las cartas

const teclas = (l) => l.k.map((k) => (l.libre ? `<i>${esc(k)}</i>` : `<kbd>${esc(k)}</kbd>`)).join('<small>o</small>');
const linea = (l, c, i) => {
  if (l.sub) return `<li class="ch-sub">${esc(l.sub)}</li>`;
  if (l.nota) return `<li><div>${esc(l.nota)}</div></li>`;
  if (l.varias) return `<li class="ch-varias">${l.varias.map((k, j) => `<button type="button" data-l="${c}.${i}.${j}"><kbd>${esc(k)}</kbd></button>`).join('')}</li>`;
  const d = `<span class="ch-k">${teclas(l)}</span><span class="ch-que">${esc(l.que)}</span>`;
  return `<li>${l.anim ? `<button type="button" data-l="${c}.${i}">${d}</button>` : `<div>${d}</div>`}</li>`;
};
const carta = (c, n) => `<section class="ch-carta" data-tono="${c.tono}"><header><b>${c.num}</b><h3>${esc(c.titulo)}</h3><p>${esc(c.donde)}</p></header><ul>${c.lista.map((l, i) => linea(l, n, i)).join('')}</ul></section>`;
const CARGA = ['Mati está calentando la muñeca', 'Buscando una mesa que aguante', 'Engrasando la muleta', 'Limpiando las gafas con la camisa', 'Poniéndose el oro'];
// el marco común: Mati detrás y las cartas delante. Lo usan la chuleta y la precarga (app/precarga)
const marco = (v) => `<canvas class="ch-lienzo" aria-hidden="true" hidden></canvas><div class="ch-espera"><div aria-hidden="true"><b>ゴ</b><b>ゴ</b><b>ゴ</b><b>ゴ</b></div><span class="ch-carga"><i></i></span><p role="status"></p></div>
<div class="ch-rollo"><div class="ch-titulo"><h2 id="chTit">${v.titulo}</h2><p>${v.sub}</p></div>
<div class="ch-mesa">${v.mesa}</div></div>
<button class="ch-cierra" type="button" aria-label="${v.cerrar}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button><button class="ch-salta" type="button">Saltar</button>`;
// las cartas secretas: solo se cuentan hasta ganar la revancha; entonces salen las primeras (van detrás en MAZO para que se puedan tocar)
const MAZO = [...CARTAS, ...SECRETAS], secretas = () => SECRETAS.map((c, i) => carta(c, CARTAS.length + i)).join('');
const sorpresa = () => `<section class="ch-carta ch-sorpresa" data-tono="noche"><i aria-hidden="true"></i><div><b>?</b><p>Quedan <strong>${SORPRESAS.palabras} palabras</strong> y <strong>${SORPRESAS.fondo} sorpresas</strong> de fondo. <span>Gánale otra vez y te las cuenta.</span></p><button type="button" class="ch-bis">Revancha</button></div></section>`;
const CHULETA = {
  titulo: 'La chuleta de Mati', sub: 'Con la animación en marcha, escribe la palabra. O tócala aquí y sale sola.', cerrar: 'Cerrar la chuleta',
  get mesa() { return `${sabida() ? secretas() : ''}${CARTAS.slice(0, 2).map(carta).join('')}${sabida() ? '' : sorpresa()}${CARTAS.slice(2).map((c, i) => carta(c, i + 2)).join('')}`; },
};

// descarga lo que hace falta y va diciendo cuánto lleva (de 0 a 1). Se queda en la caché del navegador: la escena lo pide luego y ya está
async function descarga(urls, avance) {
  const va = urls.map(() => 0), son = urls.map(() => 0), di = () => { const t = son.reduce((a, b) => a + b, 0); if (t) avance(Math.min(1, va.reduce((a, b) => a + b, 0) / t)); };
  await Promise.all(urls.map(async (u, i) => { try { const r = await fetch(u), L = r.body.getReader(); son[i] = +r.headers.get('content-length') || 1e6; for (;;) { const { done, value } = await L.read(); if (done) break; va[i] += value.length; di(); } va[i] = son[i]; di(); } catch { /* lo volverá a intentar la escena */ } }));
}

// la palabra que toque → su línea. Si está en varias animaciones, manda la primera
const porPalabra = new Map(), aprende = (C) => { for (const l of C.flatMap((c) => c.lista).flatMap((l) => (l.varias || (l.libre ? [] : l.k) || []).map((k) => ({ ...l, k })))) if (!porPalabra.has(l.k)) porPalabra.set(l.k, l); };
aprende(CARTAS); if (sabida()) aprende(SECRETAS);

// lanza la animación con los equipos de ahora mismo, sin guardar pachanga, y teclea la palabra en cuanto se pueda
function lanza(l) {
  if (vs.open) return; if (state.players.length < 2) return toast('Faltan pacientes en la sala de espera');
  const hecha = previa.toma(l.anim); play(hecha ? hecha.teams : makeTeams($('#num').value), () => {}, { anim: l.anim, previa: hecha?.mano }); const run = vs.run, t0 = performance.now(); let desde = 0;
  const id = setInterval(() => {
    if (!vs.open || vs.run !== run || performance.now() - t0 > 60000) return clearInterval(id);
    if ($('#vsLayer').classList.contains('loading') || !vs.types.some((h) => h.seq === l.k)) return;
    desde ||= performance.now(); if (performance.now() - desde < (l.espera || .6) * 1000) return;
    clearInterval(id); for (const key of l.k) dispatchEvent(new KeyboardEvent('keydown', { key }));
  }, 120);
}

/** Abre el panel desde `boton`. Otra vista: { titulo, sub, cerrar, mesa (cartas en HTML), quieta (sin 3D ni música), monta(d) → función al cerrar } */
export function abre(boton, vista = CHULETA) {
  if (abierta) return; const calma = quieto() || !!vista.quieta, reto = vista === CHULETA && !ganada(), d = document.createElement('dialog'), r = boton.getBoundingClientRect(); abierta = d;
  d.className = 'chuleta'; d.setAttribute('aria-labelledby', 'chTit'); d.innerHTML = marco(vista); d.style.setProperty('--x', r.left + r.width / 2 + 'px'); d.style.setProperty('--y', r.top + r.height / 2 + 'px');
  document.body.append(d); document.documentElement.classList.add('con-chuleta'); d.tabIndex = -1; d.showModal(); d.focus({ preventScroll: true });      // el foco va al diálogo: con él en un botón, machacar el espacio la cerraría
  // `reto`: el pulso solo guarda la chuleta, y solo hasta que se gana; la precarga se abre sin pelear
  let viva = true, M = null, alCerrar = null, son = null, lista = false, buf = '', tecla = 0, suelta = null, sonidos = [], ultimo = 0, destapa = false;

  // las cartas salen volando de la mano y caen, una detrás de otra, cada una en su sitio
  function reparte(x, y) {
    if (lista || !viva) return; lista = visto = true; d.classList.add('dada'); if (destapa) { destapa = false; enseña(); } if (calma) return;
    $$('.ch-carta', d).forEach((c, i) => {
      const q = c.getBoundingClientRect(), dx = x - q.left - q.width / 2, dy = y - q.top - q.height / 2, g = [-3, 2, -1.5, 2.5, -2][i % 5];
      c.animate([{ transform: `translate(${dx}px,${dy}px) rotate(${-40 + i * 16}deg) scale(.14)`, opacity: 1, easing: 'cubic-bezier(.2,.7,.3,1)' }, { offset: .62, transform: `translate(${dx * .12}px,${dy * .12 - 30}px) rotate(${g * 3}deg) scale(1.10)`, opacity: 1, easing: 'cubic-bezier(.5,0,.9,.6)' }, { offset: .82, transform: `rotate(${g}deg) scale(.985)`, opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: i * 110, fill: 'backwards' });
    });
  }
  const acaba = () => { if (viva) d.classList.add('quieta'); };
  const plana = () => { d.classList.add('plana'); const b = $('.ch-bis', d); if (b) b.textContent = 'Enséñamelas'; reparte(innerWidth * .2, innerHeight * .5); acaba(); };      // sin 3D: su foto y las cartas

  // sonido de la entrada y de las cartas: una sola pista ya mezclada, que arranca con la escena y sigue de fondo mientras se lee
  const baja = async (clave) => { const x = contextoComun(); if (!x) return null; const r = await fetch(urlOf(clave)); return r.ok ? x.decodeAudioData(await r.arrayBuffer()) : null; };
  const calla = () => { if (!son) return; const { n, g, x } = son; son = null; g.gain.setTargetAtTime(0, x.currentTime, .09); n.stop(x.currentTime + .6); };
  function suena(en) { calla(); const b = sonidos[0], x = contextoComun(); if (!b || !viva) return; const n = x.createBufferSource(), g = x.createGain(); n.buffer = b; n.connect(g).connect(x.destination); trackGain(g, .9); n.start(0, en); son = { n, g, x }; }

  // el pulso; al ganarlo, vuelan las cartas
  function reta() { if (!viva) return; calla(); suelta = empieza(d, M, sonidos.slice(1), () => { suelta = null; ultimo = performance.now(); M.premia(); suena(2.4); }); }

  // la revancha: las cartas se recogen y, si gana, vuelven con las secretas. Sin 3D no hay pulso: se enseñan y ya está
  const enseña = () => { $('.ch-rollo', d).scrollTop = 0; };
  function revela() { apuntaTodo(); aprende(SECRETAS); $('.ch-sorpresa', d)?.remove(); $('.ch-mesa', d).insertAdjacentHTML('afterbegin', secretas()); }
  async function revancha(b) {
    d.focus({ preventScroll: true }); if (!M) { revela(); return enseña(); } b.disabled = true; b.textContent = 'Se remanga…';
    try {
      if (sonidos.length < 3) sonidos = [sonidos[0], ...await Promise.all(SONIDOS.map((k) => baja(k).catch(() => null)))]; if (!viva || !await M.mesa() || !viva) return;
      b.disabled = false; b.textContent = 'Revancha'; lista = false; d.classList.remove('dada', 'quieta'); calla();
      suelta = empieza(d, M, sonidos.slice(1), () => { suelta = null; ultimo = performance.now(); revela(); destapa = true; M.premia(); suena(2.4); }, true);
    } catch (e) { console.error('[chuleta]', e); if (viva) { revela(); enseña(); } }
  }

  (async () => {
    if (calma || !webglOK()) return plana();
    const p = $('.ch-espera p', d), barra = $('.ch-carga i', d); let i = Math.floor(Math.random() * CARGA.length); const di = () => { p.textContent = CARGA[i++ % CARGA.length] + '…'; }, reloj = setInterval(di, 1500), vale = () => viva && !lista; di();
    try {
      const pistas = reto ? [SONIDO, ...SONIDOS] : [SONIDO], mod = await escena(); await Promise.all([descarga([...mod.FICHEROS, ...pistas.map(urlOf)], (k) => { barra.style.transform = `scaleX(${k * .92})`; }), espera(420)]); if (!vale()) return;
      sonidos = await Promise.all(pistas.map((k) => baja(k).catch(() => null))); if (!vale()) return;
      const lienzo = $('.ch-lienzo', d), S = await mod.crea(lienzo, { mob: quality().mob, pulso: reto, alMesa: reta, alLanzar: reparte, alAcabar: acaba }); if (!S) return; if (!vale()) return S.dispose();
      const desde = visto || vista === CHULETA && !reto ? 2.4 : 0; visto = true; M = S; lienzo.hidden = false; d.classList.add('dentro'); suena(desde); S.arranca(desde); if (import.meta.env.DEV) window.__chuleta = S;
    } catch (e) { console.error('[chuleta]', e); if (vale()) plana(); } finally { clearInterval(reloj); }
  })();

  const cierra = () => {
    if (!viva) return; viva = false; alCerrar?.(); clearTimeout(tecla); suelta?.(); calla();
    const fin = () => { M?.dispose(); d.close(); d.remove(); document.documentElement.classList.remove('con-chuleta'); abierta = null; boton.focus({ preventScroll: true }); }; if (calma) fin(); else { d.classList.add('sale'); setTimeout(fin, 260); }
    return calma ? 0 : 280;
  };
  const elige = (l) => { prefetch(l.anim); contextoComun(); const ms = cierra(); setTimeout(() => lanza(l), ms); };
  // «Saltar» va a las cartas desde donde esté: descargando, en la entrada o a medio pulso
  const salta = () => { if (lista) return; if (reto) apunta(); suelta?.(); suelta = null; if (!M) return plana(); M.salta(); suena(7); };
  // quien venía machacando sigue un momento después de ganar: que no cierre ni lance nada sin querer
  const inercia = (e) => { if (!ultimo || e.key === 'Escape' || e.target.closest?.('.ch-cierra,.ch-salta') && e.type === 'click' && e.detail) return; if (performance.now() - ultimo > 600) { ultimo = 0; return; } ultimo = performance.now(); e.preventDefault(); e.stopPropagation(); };
  d.addEventListener('click', inercia, true); d.addEventListener('keydown', inercia, true);
  d.addEventListener('cancel', (e) => { e.preventDefault(); cierra(); });
  d.addEventListener('click', (e) => {
    if (e.target.closest('.ch-cierra')) return cierra(); if (e.target.closest('.ch-salta')) return salta(); if (!lista) return M && !M.enPulso && !M.adelanta() ? salta() : undefined;
    const otra = e.target.closest('.ch-bis'); if (otra) return revancha(otra);
    const b = e.target.closest('[data-l]'); if (!b) return; const [c, i, j] = b.dataset.l.split('.').map(Number), l = MAZO[c].lista[i]; elige({ ...l, k: l.varias ? l.varias[j] : l.k[0] });
  });
  const tono = (e) => { const c = e.target.closest?.('.ch-carta'); if (c && lista) M?.tono(c.dataset.tono); }; d.addEventListener('pointerover', tono); d.addEventListener('focusin', tono);
  if (vista.monta) { alCerrar = vista.monta(d); return; }
  // escribirla también vale. Se espera un poco, porque hay palabras que llevan otra dentro («alvaro» lleva «var»)
  d.addEventListener('keydown', (e) => {
    if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey || !lista) return; buf = (buf + e.key.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')).slice(-16); clearTimeout(tecla);
    const k = [...porPalabra.keys()].filter((x) => buf.endsWith(x)).sort((a, b) => b.length - a.length)[0]; if (k) tecla = setTimeout(() => elige(porPalabra.get(k)), 420);
  });
}
