// La chuleta abierta: Mati detrás (escena.js), el pulso para ganársela (pulso.js) y las cartas delante, en HTML. Tocar una palabra, o teclearla, lanza su animación y la teclea allí.
import './chuleta.css';
import { $, $$, esc, toast, webglOK } from '../util.js';
import { urlOf } from '../media.js';
import { state } from '../state.js';
import { makeTeams } from '../teams.js';
import { contextoComun, trackGain } from '../volume.js';
import { play, prefetch, animLabel } from '../versus/runtime.js';
import { quality } from '../versus/kit.js';
import { vs } from '../versus/state.js';
import { cartas, premio, fondo, SORPRESAS } from './datos.js';
import { empieza, ganados, regala, SONIDOS } from './pulso.js';
import { SONIDO, quieto } from './index.js';

const CARTAS = cartas(animLabel);
export const escena = () => import('./escena.js');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let visto = false, abierta = null;      // la entrada entera solo sale la primera vez; después, directo al pulso o a las cartas

const teclas = (l) => l.k.map((k) => (l.libre ? `<i>${esc(k)}</i>` : `<kbd>${esc(k)}</kbd>`)).join('<small>o</small>');
const linea = (l, c, i) => {
  if (l.sub) return `<li class="ch-sub">${esc(l.sub)}</li>`;
  if (l.varias) return `<li class="ch-varias">${l.varias.map((k, j) => `<button type="button" data-l="${c}.${i}.${j}"><kbd>${esc(k)}</kbd></button>`).join('')}</li>`;
  const d = `<span class="ch-k">${teclas(l)}</span><span class="ch-que">${esc(l.que)}</span>`;
  return `<li>${l.anim ? `<button type="button" data-l="${c}.${i}">${d}</button>` : `<div>${d}</div>`}</li>`;
};
const carta = (c, n) => `<section class="ch-carta" data-tono="${c.tono}"><header><b>${c.num}</b><h3>${esc(c.titulo)}</h3><p>${esc(c.donde)}</p></header><ul>${c.lista.map((l, i) => linea(l, n, i)).join('')}</ul></section>`;
// lo que falta por ganar: el reto del siguiente asalto o, con todo ganado, las sorpresas de fondo
const boton = (n, t) => `<button type="button" data-asalto="${n}">${t}</button>`;
const reto = (g) => (g >= 3 ? `<section class="ch-carta" data-tono="cian"><header><b>${SORPRESAS.fondo}</b><h3>Salen solas</h3><p>En los himnos y en la final</p></header><ul class="ch-fondo">${fondo().map((q) => `<li>${esc(q)}</li>`).join('')}</ul></section><section class="ch-carta ch-reto"><div><p>Se lo has ganado <strong>todo</strong>. Mati dice que estaba malo.</p>${boton(2, 'Otro pulso')}</div></section>`
  : `<section class="ch-carta ch-reto"><div><p>${g === 2 ? `Te faltan <strong>4 palabras secretas</strong> y <strong>${SORPRESAS.fondo} sorpresas</strong>. Las guarda Mati gigante.` : `Hay <strong>${SORPRESAS.palabras} palabras secretas</strong> y <strong>${SORPRESAS.fondo} sorpresas</strong> más. Se ganan a pulso, y ahora Mati hace trampas.`}</p>${boton(g, `Asalto ${g + 1}`)}</div></section>`);
let baraja = [];      // las cartas que hay ahora en la mesa: las de siempre más las ganadas
const mesa = (g) => { baraja = [...CARTAS, ...(g >= 2 ? [premio(2)] : []), ...(g >= 3 ? [premio(3)] : [])]; const L = baraja.map(carta); return [L[0], L[1], reto(g), ...L.slice(2)].join(''); };
const CARGA = ['Mati está calentando la muñeca', 'Buscando una mesa que aguante', 'Engrasando la muleta', 'Limpiando las gafas con la camisa', 'Poniéndose el oro'];
const HTML = `<canvas class="ch-lienzo" aria-hidden="true" hidden></canvas><div class="ch-espera"><div aria-hidden="true"><b>ゴ</b><b>ゴ</b><b>ゴ</b><b>ゴ</b></div><span class="ch-carga"><i></i></span><p role="status"></p></div>
<div class="ch-rollo"><div class="ch-titulo"><h2 id="chTit">La chuleta de Mati</h2><p>Con la animación en marcha, escribe la palabra. O tócala aquí y sale sola.</p></div>
<div class="ch-mesa"></div></div>
<button class="ch-cierra" type="button" aria-label="Cerrar la chuleta"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button><button class="ch-salta" type="button">Saltar</button>`;

// descarga lo que hace falta y va diciendo cuánto lleva (de 0 a 1). Se queda en la caché del navegador: la escena lo pide luego y ya está
async function descarga(urls, avance) {
  const va = urls.map(() => 0), son = urls.map(() => 0), di = () => { const t = son.reduce((a, b) => a + b, 0); if (t) avance(Math.min(1, va.reduce((a, b) => a + b, 0) / t)); };
  await Promise.all(urls.map(async (u, i) => { try { const r = await fetch(u), L = r.body.getReader(); son[i] = +r.headers.get('content-length') || 1e6; for (;;) { const { done, value } = await L.read(); if (done) break; va[i] += value.length; di(); } va[i] = son[i]; di(); } catch { /* lo volverá a intentar la escena */ } }));
}

// la palabra que toque → su línea. Si está en varias animaciones, manda la primera
const lineas = () => baraja.flatMap((c) => c.lista).flatMap((l) => (l.varias || (l.libre ? [] : l.k) || []).map((k) => ({ ...l, k })));
const porPalabra = () => { const m = new Map(); for (const l of lineas()) if (!m.has(l.k)) m.set(l.k, l); return m; };

// lanza la animación con los equipos de ahora mismo, sin guardar pachanga, y teclea la palabra en cuanto se pueda
function lanza(l) {
  if (vs.open) return; if (state.players.length < 2) return toast('Faltan pacientes en la sala de espera');
  play(makeTeams($('#num').value), () => {}, { anim: l.anim }); const run = vs.run, t0 = performance.now(); let desde = 0;
  const id = setInterval(() => {
    if (!vs.open || vs.run !== run || performance.now() - t0 > 60000) return clearInterval(id);
    if ($('#vsLayer').classList.contains('loading') || !vs.types.some((h) => h.seq === l.k)) return;
    desde ||= performance.now(); if (performance.now() - desde < (l.espera || .6) * 1000) return;
    clearInterval(id); for (const key of l.k) dispatchEvent(new KeyboardEvent('keydown', { key }));
  }, 120);
}

export function abre(boton) {
  if (abierta) return; const calma = quieto(), d = document.createElement('dialog'), r = boton.getBoundingClientRect(); abierta = d;
  d.className = 'chuleta'; d.setAttribute('aria-labelledby', 'chTit'); d.innerHTML = HTML; d.style.setProperty('--x', r.left + r.width / 2 + 'px'); d.style.setProperty('--y', r.top + r.height / 2 + 'px');
  document.body.append(d); document.documentElement.classList.add('con-chuleta'); d.showModal(); $('.ch-cierra', d).focus({ preventScroll: true });
  let viva = true, M = null, son = null, lista = false, buf = '', tecla = 0, suelta = null, sonidos = [];
  const pinta = () => { $('.ch-mesa', d).innerHTML = mesa(ganados()); $('.ch-rollo', d).scrollTop = 0; };

  // las cartas salen volando de la mano y caen, una detrás de otra, cada una en su sitio
  function reparte(x, y) {
    if (lista || !viva) return; lista = visto = true; pinta(); d.classList.add('dada'); if (calma) return;
    $$('.ch-carta', d).forEach((c, i) => {
      const q = c.getBoundingClientRect(), dx = x - q.left - q.width / 2, dy = y - q.top - q.height / 2, g = [-3, 2, -1.5, 2.5, -2][i % 5];
      c.animate([{ transform: `translate(${dx}px,${dy}px) rotate(${-40 + i * 16}deg) scale(.14)`, opacity: 1, easing: 'cubic-bezier(.2,.7,.3,1)' }, { offset: .62, transform: `translate(${dx * .12}px,${dy * .12 - 30}px) rotate(${g * 3}deg) scale(1.10)`, opacity: 1, easing: 'cubic-bezier(.5,0,.9,.6)' }, { offset: .82, transform: `rotate(${g}deg) scale(.985)`, opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: i * 110, fill: 'backwards' });
    });
  }
  const acaba = () => { if (viva) d.classList.add('quieta'); };
  const plana = () => { d.classList.add('plana'); reparte(innerWidth * .2, innerHeight * .5); acaba(); };      // sin 3D: su foto y las cartas

  // sonido de la entrada y de las cartas: una sola pista ya mezclada, que arranca con la escena y sigue de fondo mientras se lee
  const baja = async (clave) => { const x = contextoComun(); if (!x) return null; const r = await fetch(urlOf(clave)); return r.ok ? x.decodeAudioData(await r.arrayBuffer()) : null; };
  const calla = () => { if (!son) return; const { n, g, x } = son; son = null; g.gain.setTargetAtTime(0, x.currentTime, .09); n.stop(x.currentTime + .6); };
  function suena(en) { calla(); const b = sonidos[0], x = contextoComun(); if (!b || !viva) return; const n = x.createBufferSource(), g = x.createGain(); n.buffer = b; n.connect(g).connect(x.destination); trackGain(g, .9); n.start(0, en); son = { n, g, x }; }

  // el pulso: se juega el asalto y, al ganar, vuelan las cartas
  function reta(asalto) { if (!viva || !M) return; calla(); lista = false; d.classList.remove('dada', 'quieta'); suelta = empieza(d, M, asalto, sonidos.slice(1), () => { suelta = null; M.premia(); suena(2.4); $('.ch-cierra', d).focus({ preventScroll: true }); }); }

  (async () => {
    if (calma || !webglOK()) return sin3D();
    const p = $('.ch-espera p', d), barra = $('.ch-carga i', d); let i = Math.floor(Math.random() * CARGA.length); const di = () => { p.textContent = CARGA[i++ % CARGA.length] + '…'; }, reloj = setInterval(di, 1500); di();
    try {
      const mod = await escena(); await Promise.all([descarga([...mod.FICHEROS, urlOf(SONIDO), ...SONIDOS.map(urlOf)], (k) => { barra.style.transform = `scaleX(${k * .92})`; }), espera(420)]); if (!viva) return;
      sonidos = await Promise.all([SONIDO, ...SONIDOS].map((k) => baja(k).catch(() => null))); if (!viva) return;
      const lienzo = $('.ch-lienzo', d), S = await mod.crea(lienzo, { mob: quality().mob, alMesa: () => reta(0), alLanzar: reparte, alAcabar: acaba }); if (!S) return; if (!viva) return S.dispose();
      M = S; lienzo.hidden = false; d.classList.add('dentro'); const nuevo = !ganados(), desde = visto || !nuevo ? 2.4 : 0; visto = true; S.arranca(desde, nuevo); if (!S.enPulso) suena(desde); if (import.meta.env.DEV) window.__chuleta = S;
    } catch (e) { console.error('[chuleta]', e); if (viva) sin3D(); } finally { clearInterval(reloj); }
  })();
  // sin 3D no hay pulso: Mati la da por las buenas
  function sin3D() { if (!ganados()) regala(0); plana(); }

  const cierra = () => {
    if (!viva) return; viva = false; clearTimeout(tecla); suelta?.(); calla();
    const fin = () => { M?.dispose(); d.close(); d.remove(); document.documentElement.classList.remove('con-chuleta'); abierta = null; boton.focus({ preventScroll: true }); }; if (calma) fin(); else { d.classList.add('sale'); setTimeout(fin, 260); }
    return calma ? 0 : 280;
  };
  const elige = (l) => { prefetch(l.anim); contextoComun(); const ms = cierra(); setTimeout(() => lanza(l), ms); };
  const salta = () => { if (M && !lista && !M.enPulso) { M.salta(); if (son) suena(7); } };
  d.addEventListener('cancel', (e) => { e.preventDefault(); cierra(); });
  d.addEventListener('click', (e) => {
    if (e.target.closest('.ch-cierra')) return cierra(); if (!lista) return salta();
    const o = e.target.closest('[data-asalto]'); if (o) { if (M) return reta(+o.dataset.asalto); regala(+o.dataset.asalto); return pinta(); }
    const b = e.target.closest('[data-l]'); if (!b) return; const [c, i, j] = b.dataset.l.split('.').map(Number), l = baraja[c].lista[i]; elige({ ...l, k: l.varias ? l.varias[j] : l.k[0] });
  });
  const tono = (e) => { const c = e.target.closest?.('.ch-carta'); if (c && lista) M?.tono(c.dataset.tono); }; d.addEventListener('pointerover', tono); d.addEventListener('focusin', tono);
  // escribirla también vale. Se espera un poco, porque hay palabras que llevan otra dentro («alvaro» lleva «var»)
  d.addEventListener('keydown', (e) => {
    if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return; if (!lista) return; buf = (buf + e.key.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')).slice(-16); clearTimeout(tecla);
    const L = porPalabra(), k = [...L.keys()].filter((x) => buf.endsWith(x)).sort((a, b) => b.length - a.length)[0]; if (k) tecla = setTimeout(() => elige(L.get(k)), 420);
  });
}
