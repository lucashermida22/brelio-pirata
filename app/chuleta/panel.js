// La chuleta abierta: Mati detrás (escena.js) y las cartas delante, en HTML. Tocar una palabra, o teclearla, lanza su animación y la teclea allí.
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
import { cartas, SORPRESAS } from './datos.js';
import { SONIDO, quieto } from './index.js';

const CARTAS = cartas(animLabel);
export const escena = () => import('./escena.js');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let visto = false, abierta = null;      // la entrada entera solo sale la primera vez; después, directo a las cartas

const teclas = (l) => l.k.map((k) => (l.libre ? `<i>${esc(k)}</i>` : `<kbd>${esc(k)}</kbd>`)).join('<small>o</small>');
const linea = (l, c, i) => {
  if (l.sub) return `<li class="ch-sub">${esc(l.sub)}</li>`;
  if (l.varias) return `<li class="ch-varias">${l.varias.map((k, j) => `<button type="button" data-l="${c}.${i}.${j}"><kbd>${esc(k)}</kbd></button>`).join('')}</li>`;
  const d = `<span class="ch-k">${teclas(l)}</span><span class="ch-que">${esc(l.que)}</span>`;
  return `<li>${l.anim ? `<button type="button" data-l="${c}.${i}">${d}</button>` : `<div>${d}</div>`}</li>`;
};
const carta = (c, n) => `<section class="ch-carta" data-tono="${c.tono}"><header><b>${c.num}</b><h3>${esc(c.titulo)}</h3><p>${esc(c.donde)}</p></header><ul>${c.lista.map((l, i) => linea(l, n, i)).join('')}</ul></section>`;
// el marco común: Mati detrás y las cartas delante. Lo usan la chuleta y la precarga (app/precarga)
const marco = (v) => `<canvas class="ch-lienzo" aria-hidden="true" hidden></canvas><div class="ch-espera" aria-hidden="true"><b>ゴ</b><b>ゴ</b><b>ゴ</b><b>ゴ</b></div>
<div class="ch-rollo"><div class="ch-titulo"><h2 id="chTit">${v.titulo}</h2><p>${v.sub}</p></div>
<div class="ch-mesa">${v.mesa}</div></div>
<button class="ch-cierra" type="button" aria-label="${v.cerrar}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button><button class="ch-salta" type="button">Saltar</button>`;
const CHULETA = {
  titulo: 'La chuleta de Mati', sub: 'Con la animación en marcha, escribe la palabra. O tócala aquí y sale sola.', cerrar: 'Cerrar la chuleta',
  mesa: `${CARTAS.slice(0, 2).map(carta).join('')}<section class="ch-carta ch-sorpresa" data-tono="noche"><i aria-hidden="true"></i><div><b>?</b><p>Quedan <strong>${SORPRESAS.palabras} palabras</strong> y <strong>${SORPRESAS.fondo} sorpresas</strong> de fondo. Esas te las buscas tú.</p></div></section>${CARTAS.slice(2).map((c, i) => carta(c, i + 2)).join('')}`,
};

// la palabra que toque → su línea. Si está en varias animaciones, manda la primera
const lineas = CARTAS.flatMap((c) => c.lista).flatMap((l) => (l.varias || (l.libre ? [] : l.k) || []).map((k) => ({ ...l, k }))), porPalabra = new Map();
for (const l of lineas) if (!porPalabra.has(l.k)) porPalabra.set(l.k, l);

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
  if (abierta) return; const calma = quieto() || !!vista.quieta, d = document.createElement('dialog'), r = boton.getBoundingClientRect(); abierta = d;
  d.className = 'chuleta'; d.setAttribute('aria-labelledby', 'chTit'); d.innerHTML = marco(vista); d.style.setProperty('--x', r.left + r.width / 2 + 'px'); d.style.setProperty('--y', r.top + r.height / 2 + 'px');
  document.body.append(d); document.documentElement.classList.add('con-chuleta'); d.showModal(); $('.ch-cierra', d).focus({ preventScroll: true });
  const desde = visto ? 2.4 : 0; let viva = true, M = null, alCerrar = null, son = null, lista = false, buf = '', tecla = 0;

  // las cartas salen volando de la mano y caen, una detrás de otra, cada una en su sitio
  function reparte(x, y) {
    if (lista || !viva) return; lista = visto = true; d.classList.add('dada'); if (calma) return;
    $$('.ch-carta', d).forEach((c, i) => {
      const q = c.getBoundingClientRect(), dx = x - q.left - q.width / 2, dy = y - q.top - q.height / 2, g = [-3, 2, -1.5, 2.5, -2][i % 5];
      c.animate([{ transform: `translate(${dx}px,${dy}px) rotate(${-40 + i * 16}deg) scale(.14)`, opacity: 1, easing: 'cubic-bezier(.2,.7,.3,1)' }, { offset: .62, transform: `translate(${dx * .12}px,${dy * .12 - 30}px) rotate(${g * 3}deg) scale(1.10)`, opacity: 1, easing: 'cubic-bezier(.5,0,.9,.6)' }, { offset: .82, transform: `rotate(${g}deg) scale(.985)`, opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: i * 110, fill: 'backwards' });
    });
  }
  const acaba = () => { if (viva) d.classList.add('quieta'); };
  const plana = () => { d.classList.add('plana'); reparte(innerWidth * .2, innerHeight * .5); acaba(); };      // sin 3D: su foto y las cartas

  // sonido: una sola pista ya mezclada, que arranca con la escena y sigue de fondo mientras se lee
  const pista = calma ? null : (async () => { const x = contextoComun(); if (!x) return null; const r = await fetch(urlOf(SONIDO)); return r.ok ? { x, b: await x.decodeAudioData(await r.arrayBuffer()) } : null; })().catch(() => null);
  function suena(p, en) { if (!p || !viva) return; const n = p.x.createBufferSource(), g = p.x.createGain(); n.buffer = p.b; n.connect(g).connect(p.x.destination); trackGain(g, .9); n.start(0, en); son = { n, g, x: p.x, t0: p.x.currentTime - en }; }

  (async () => {
    if (calma || !webglOK()) return plana();
    try {
      const lienzo = $('.ch-lienzo', d), [mod] = await Promise.all([escena(), espera(420)]); if (!viva) return;
      const S = await mod.crea(lienzo, { mob: quality().mob, alLanzar: reparte, alAcabar: acaba }); if (!S) return; if (!viva) return S.dispose();
      const p = await Promise.race([pista, espera(1500)]); if (!viva) return S.dispose();
      M = S; lienzo.hidden = false; d.classList.add('dentro'); S.arranca(desde); suena(p, desde); if (import.meta.env.DEV) window.__chuleta = S;
    } catch (e) { console.error('[chuleta]', e); if (viva) plana(); }
  })();

  const cierra = () => {
    if (!viva) return; viva = false; alCerrar?.(); clearTimeout(tecla); if (son) { const { n, g, x } = son; g.gain.setTargetAtTime(0, x.currentTime, .09); n.stop(x.currentTime + .6); }
    const fin = () => { M?.dispose(); d.close(); d.remove(); document.documentElement.classList.remove('con-chuleta'); abierta = null; boton.focus({ preventScroll: true }); }; if (calma) fin(); else { d.classList.add('sale'); setTimeout(fin, 260); }
    return calma ? 0 : 280;
  };
  const elige = (l) => { prefetch(l.anim); contextoComun(); const ms = cierra(); setTimeout(() => lanza(l), ms); };
  const salta = () => { if (M && !lista) { M.salta(); if (son) { const { n, x, g } = son, b = n.buffer; n.stop(); const m = x.createBufferSource(); m.buffer = b; m.connect(g); m.start(0, 7); son = { ...son, n: m }; } } };
  d.addEventListener('cancel', (e) => { e.preventDefault(); cierra(); });
  d.addEventListener('click', (e) => {
    if (e.target.closest('.ch-cierra')) return cierra(); if (!lista) return salta();
    const b = e.target.closest('[data-l]'); if (!b) return; const [c, i, j] = b.dataset.l.split('.').map(Number), l = CARTAS[c].lista[i]; elige({ ...l, k: l.varias ? l.varias[j] : l.k[0] });
  });
  const tono = (e) => { const c = e.target.closest?.('.ch-carta'); if (c && lista) M?.tono(c.dataset.tono); }; d.addEventListener('pointerover', tono); d.addEventListener('focusin', tono);
  if (vista.monta) { alCerrar = vista.monta(d); return; }
  // escribirla también vale. Se espera un poco, porque hay palabras que llevan otra dentro («alvaro» lleva «var»)
  d.addEventListener('keydown', (e) => {
    if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return; buf = (buf + e.key.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')).slice(-16); clearTimeout(tecla);
    const k = [...porPalabra.keys()].filter((x) => buf.endsWith(x)).sort((a, b) => b.length - a.length)[0]; if (k) tecla = setTimeout(() => elige(porPalabra.get(k)), 420);
  });
}
