// Grafismo de tele de «Noche de Selecciones»: DOM y CSS por encima del lienzo 3D, dentro de ctx.fx.
// Solo se animan transform y opacity; el texto entra siempre como nodo de texto (los nombres los escribe la gente).
import './hud.css';
import { flagCanvas, COUNTRIES } from '../people/countries.js';
import { crestCanvas, loadFont } from '../people/kits.js';
import { COACHES, hash, buildPeople } from '../people/names.js';
import { himnoDe, compas } from '../people/himnos.js';

const h = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids.flat()) if (k != null && k !== false) e.append(k); return e; };
const luma = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
const urls = new Map();
const urlOfCanvas = (key, make) => { if (!urls.has(key)) urls.set(key, make().toDataURL()); return urls.get(key); };
const img = (src, cls) => { const i = h('img', cls); i.alt = ''; i.decoding = 'async'; i.src = src; return i; };
const flag = (c, cls = '') => h('span', 'nh-flag ' + cls, img(urlOfCanvas('f' + c.id, () => flagCanvas(c, 192, 128))));
const crest = (c, cls = '') => img(urlOfCanvas('c' + c.id, () => crestCanvas(c, 320)), 'nh-crest ' + cls);
const MARK = '<svg viewBox="-50 -50 100 100" aria-hidden="true"><g fill="none" stroke="currentColor"><circle r="45" stroke-width="7"/><path stroke-width="6" d="M0 -25.0L0 -43.0M23.8 -7.7L40.9 -13.3M14.7 20.2L25.3 34.8M-14.7 20.2L-25.3 34.8M-23.8 -7.7L-40.9 -13.3"/></g><path fill="currentColor" d="M0 -25.0L6.5 -8.9L23.8 -7.7L10.5 3.4L14.7 20.2L0 11.0L-14.7 20.2L-10.5 3.4L-23.8 -7.7L-6.5 -8.9z"/></svg>';   // balón con una estrella: igual que paintMark
const mark = () => { const s = h('i', 'nh-mark'); s.innerHTML = MARK; return s; };
const BALL = '<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="47" fill="#fff" stroke="#0a1030" stroke-width="5"/><path fill="#0a1030" d="M0-19 18-6 11 15H-11L-18-6z"/><path stroke="#0a1030" stroke-width="5" d="M0-19V-33M18-6 32-11M11 15 20 27M-11 15-20 27M-18-6-32-11"/><path fill="#0a1030" d="M-13-44 0-33 13-44Q0-49-13-44zM46 1 32-11 38-27Q47-14 46 1zM15 44 20 27 36 27Q28 39 15 44zM-15 44-20 27-36 27Q-28 39-15 44zM-46 1-32-11-38-27Q-47-14-46 1z"/></svg>';
const letters = (text, cls) => h('span', 'nh-lt ' + (cls || ''), [...text].map((c, i) => { const s = h('span', '', h('b', '', c === ' ' ? '\u00a0' : c)); s.style.setProperty('--i', i); return s; }));
const paint = (el, c) => {   // colores del país como variables
  const [a, b, d] = c.led, main = luma(a) > 0.93 ? b : a;
  el.style.setProperty('--c1', main); el.style.setProperty('--c2', main === a ? b : a); el.style.setProperty('--c3', d); el.style.setProperty('--on1', luma(main) > 0.6 ? '#0a1030' : '#fff'); return el;
};
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);

// Encaja un texto en su hueco: primero letra más estrecha y luego se aprieta
function fit(el, min = 0.62) {
  const w = el.clientWidth; if (!w) return;
  for (const s of ['75%', '62.5%', '50%']) { if (el.scrollWidth <= w + 1) return; el.style.fontStretch = s; }
  if (el.scrollWidth > w + 1) { const k = Math.max(min, w / el.scrollWidth); el.style.fontSize = parseFloat(getComputedStyle(el).fontSize) * k + 'px'; }
}

export function createHud(ctx, { teams = ctx.teams, people = null, countries = null, win = null } = {}) {
  loadFont();
  const later = ctx.later || ((f, ms) => setTimeout(f, ms)), media = { photo: ctx.kit?.photoFor, emoji: ctx.kit?.emojiFor };
  const cs = teams.map((t, i) => t.country || countries?.[i] || people?.find((p) => p.team === i)?.country || COUNTRIES[i % COUNTRIES.length]);
  people ||= buildPeople(teams, cs, media);
  const squads = teams.map((_, i) => people.filter((p) => p.team === i));
  [...new Set(people.map((p) => p.photoUrl).filter(Boolean))].forEach((u) => { const i = new Image(); i.src = u; i.decode?.().catch(() => {}); });   // que ninguna foto llegue tarde a su rótulo

  const root = h('div', 'nh'), open = new Map(); (ctx.fx || document.body).append(root);
  // Al relevar un rótulo, el texto viejo se corta en seco; si es del mismo tipo, su fondo aguanta debajo hasta que el nuevo lo tapa
  function show(key, el) { open.get(key)?.classList.add('swap', open.get(key).classList[0] === el.classList[0] ? 'same' : 'other'); hide(key); root.append(el); open.set(key, el); el.querySelectorAll('[data-fit]').forEach((e) => fit(e)); return el; }
  function hide(key) { const el = open.get(key); if (!el) return; open.delete(key); el.classList.add('out'); later(() => el.remove(), 480); }
  const toggle = (key, on, make) => { if (on === false || on == null) hide(key); else if (!open.has(key) || on !== true) show(key, make(on)); };
  const apodo = (i) => (teams[i].name && teams[i].name.toLowerCase() !== cs[i].name.toLowerCase() ? teams[i].name : '');   // el equipo puede llamarse como su país
  const fitted = (el) => { el.dataset.fit = ''; return el; };
  const face = (p, cls = '') => { const f = h('span', 'nh-face ' + cls); f.append(p.photoUrl ? img(p.photoUrl) : h('span', 'emo', p.emoji)); return f; };
  const idx = (t) => (typeof t === 'number' ? t : Math.max(0, teams.indexOf(t)));

  // ---- piezas ----
  const intro = () => h('div', 'nh-intro', mark(), h('div', '', letters('LERELIO SPORT'), h('p', '', 'presenta, con sello de APROBADO')));

  const title = () => h('div', 'nh-title', h('div', 'k', h('i'), h('span', '', 'Noche de'), h('i')), h('h1', '', letters('SELECCIONES')), h('div', 'flare'),
    h('div', 'fl', cs.slice(0, 10).map((c) => flag(c))), h('p', '', 'Mundial de Pachangas 2026', h('em', '', cs.length > 2 ? 'Grupo de la muerte (súbita)' : 'La final. O lo que aguanten')));

  const place = (o) => h('div', 'nh-place', h('i', 'bar'), h('div', '', fitted(h('h2', '', h('span', '', o?.name || 'Lerelio Arena'))), h('p', '', h('span', '', o?.sub || '60.000 gargantas')), h('small', '', h('span', '', o?.extra || 'Césped: natural · Talento: artificial · Neveras: llenas'))));

  function lineup(ti) {
    const c = cs[ti], t = teams[ti], n = squads[ti].length;
    return paint(h('div', 'nh-line', h('div', 'fg', flag(c, 'big')), h('div', 'mn', h('div', 'glint'), h('small', '', h('span', '', c.fed || 'Selección nacional')), h('h2', '', h('span', '', c.name)), h('div', 'mt', apodo(ti) && h('b', '', apodo(ti)), h('span', '', 'Seleccionador: ' + COACHES[hash((t.name || '') + c.id) % COACHES.length]))), h('div', 'cr', crest(c), h('em', '', plural(n, 'convocado', 'convocados')))), c);
  }

  function player(p) {
    const c = p.country, el = paint(h('div', 'nh-pl' + (p.captain ? ' cap' : '')), c);
    el.append(
      h('div', 'ph', crest(c, 'wm'), face(p), p.captain && h('i', 'c', 'C')),
      h('div', 'bd',
        h('div', 'nm', h('div', 'glint'), h('b', 'no' + (p.number.length > 4 ? ' s xs' : p.number.length > 2 ? ' s' : ''), p.number), h('div', 'tx', fitted(h('h3', '', p.shirt)), h('p', '', flag(c), h('b', '', p.name), h('span', '', '«' + p.nick + '»')))),
        h('div', 'ps', h('span', '', p.pos), h('em', '', p.numberJoke ? [h('b', '', p.number), p.numberJoke] : p.minutes)),
        h('div', 'st', p.stats.map((s) => { const e = h('div', '', h('span', '', s.label), h('b', '', String(s.value)), h('i', '', h('i'))); e.style.setProperty('--v', s.value / 100); return e; })),
        h('div', 'tk', h('span', '', h('b', '', 'Excusa'), p.excusa), h('span', '', h('b', '', 'Valor'), p.value))));
    return el;
  }

  function versus() {
    const n = cs.length, el = h('div', 'nh-vs n' + (n === 2 ? 2 : 'x'));
    cs.forEach((c, i) => { const s = paint(h('div', 'sd', h('div', 'bg'), crest(c), fitted(h('h2', '', c.name)), h('p', '', apodo(i)), flag(c)), c); s.style.setProperty('--i', i); s.dataset.k = i % 2 ? 'r' : 'l'; el.append(s); });
    if (n !== 2) el.style.setProperty('--n', n < 4 ? n : Math.ceil(n / 2)); if (n > 1) el.append(h('div', 'x', h('b', '', n === 2 ? 'VS' : 'TODOS CONTRA TODOS'))); return el;
  }

  // Resumen final: la rejilla se calcula para que las filas salgan lo más grandes posible
  function layout(W, H, n, most) {
    let best = null; const gap = Math.max(8, Math.min(W, H) * 0.014);
    for (let tc = 1; tc <= n; tc++) for (let ic = 1; ic <= 4; ic++) {
      const rows = Math.ceil(n / tc), cw = (W - gap * (tc - 1)) / tc, ch = (H - gap * (rows - 1)) / rows, k = Math.ceil(most / ic), r = Math.min(ch / (k * 1.08 + 1.55), (cw / ic) / 5.1, cw / 6.4);
      const v = r * (0.7 + 0.3 * Math.min(1, (r * (k * 1.08 + 1.55) * rows + gap * (rows - 1)) / H));   // a igualdad de letra, la que llena la pantalla
      if (!best || v > best.v * 1.01) best = { r, v, tc, ic, gap };
    }
    return best;
  }
  function final() {
    const el = h('div', 'nh-fin'), grid = h('div', 'gr'), most = Math.max(1, ...squads.map((s) => s.length));
    el.append(h('div', 'hd', mark(), h('div', '', h('h2', '', 'Las selecciones'), h('p', '', 'Mundial de Pachangas 2026 · ' + plural(people.length, 'convocado', 'convocados')))), grid);
    squads.forEach((sq, i) => {
      const c = cs[i], tm = paint(h('section', 'tm', h('div', 'th', flag(c), h('div', '', fitted(h('h3', '', c.name)), fitted(h('p', '', apodo(i)))), crest(c)), h('div', 'ls', sq.map((p) => h('div', 'rw', face(p), h('div', '', fitted(h('b', '', p.name)), fitted(h('span', '', p.role ? p.role + ' · ' + p.shirt : p.shirt))), h('em', p.number.length > 2 ? 's' : '', p.number))))), c);
      tm.style.setProperty('--i', i); grid.append(tm);
    });
    root.append(el);
    const size = () => {
      const st = getComputedStyle(grid), W = grid.clientWidth - parseFloat(st.paddingLeft) * 2, H = grid.clientHeight, L = layout(W, H, squads.length, most), cap = Math.max(46, Math.min(W, H * 1.6) * 0.08), lo = 26, scroll = L.r < lo;
      if (scroll) { L.tc = Math.max(1, Math.min(squads.length, Math.floor(W / 300))); L.ic = Math.max(1, Math.floor((W / L.tc) / 175)); L.r = 34; }
      grid.classList.toggle('sc', scroll); grid.style.setProperty('--r', Math.min(L.r, cap) + 'px'); grid.style.setProperty('--tc', L.tc); grid.style.setProperty('--ic', L.ic); grid.style.setProperty('--g', L.gap + 'px');
      grid.querySelectorAll('[data-fit]').forEach((e) => { e.style.fontStretch = e.style.fontSize = ''; }); grid.querySelectorAll('[data-fit]').forEach((e) => fit(e, 0.7));
    };
    size();
    // si no cabe entero, la lista baja sola hasta que alguien la toque
    let t0 = 0, mine = true; const stop = () => { mine = false; }; ['wheel', 'touchstart', 'pointerdown'].forEach((e) => grid.addEventListener(e, stop, { passive: true }));
    const roll = (t) => { if (!mine || !grid.isConnected) return; t0 ||= t; grid.scrollTop = Math.max(0, t - t0 - 2200) * 0.045; if (grid.scrollTop + grid.clientHeight < grid.scrollHeight - 1) requestAnimationFrame(roll); };
    if (grid.classList.contains('sc')) requestAnimationFrame(roll);
    addEventListener('resize', size); ctx.onClose?.(() => removeEventListener('resize', size)); return el;
  }

  const goal = (on, p) => { const c = p?.country || cs[typeof on === 'number' ? on : win ?? 0], w = '¡GOOOOOL!'; return paint(h('div', 'nh-goal', h('i', 'a'), h('i', 'b'), h('i', 'c'), h('div', 'w', letters(w)), h('p', '', flag(c), 'Marca ' + (p?.shirt || c.name) + '. El portero aún la está buscando')), c); };

  function champions(t) {
    const ti = idx(t), c = cs[ti], sq = squads[ti], n = sq.length;
    const el = paint(h('div', 'nh-ch' + (n > 8 ? ' many' : ''), h('div', 'tp', h('small', '', 'Mundial de Pachangas 2026'), h('h1', '', letters('CAMPEONES')), h('div', 'flare')),
      h('div', 'bt', h('div', 'wh', flag(c, 'big'), h('div', '', h('h2', '', c.name), h('p', '', apodo(ti)))), h('div', 'ls', sq.map((p, i) => { const e = h('div', '', face(p), h('b', '', p.name), h('span', '', p.shirt)); e.style.setProperty('--i', i); return e; })))), c);
    return el;
  }

  const VAR = {
    check: ['Comprobando', 'Posible pachanga en posición antirreglamentaria', ''], screen: ['Revisión en el monitor', 'El árbitro busca las gafas', ''],
    ok: ['Sí es pachanga', 'Todo legal. Más o menos', 'ok'], no: ['Gol anulado', 'Flequillo adelantado. Por dos pelos', 'no'], penalty: ['Penalti', 'Lo tira el que trajo el balón', 'ok'],
  };
  const tono = (v) => (/anul|rechaz|expuls|ilegal/i.test(v) ? 'no' : /legal|aprob|sig[au]/i.test(v) ? 'ok' : 'duda');
  const vareview = (s) => {
    const v = s?.verdict || s?.title, [a, b, k] = v ? [v, s.note || s.sub || '', s.kind ?? tono(v)] : VAR[s?.state || s] || VAR.check;
    return h('div', 'nh-var ' + k, h('b', '', 'VAR'), h('div', '', h('h3', '', a, !k && h('i', 'dots', h('i', '', '.'), h('i', '', '.'), h('i', '', '.'))), h('p', '', b)));
  };

  const dep = (c) => { c = c?.led ? c : cs[idx(c)] || cs[cs.length - 1]; return h('div', 'nh-dep', h('div', 'in', h('i', 'cx', '✝'), h('small', '', 'La selección ' + (c.adj || 'nacional')), h('h2', '', 'D.E.P.'), h('h3', '', flag(c), c.name), h('p', '', 'Falleció deportivamente tras una larga pachanga, habiendo recibido los santos goles.'), h('em', '', 'La familia no recibe. Tampoco defendía.'))); };

  function bug(o) {
    const two = cs.length === 2, sc = o?.score || [0, 0];
    return h('div', 'nh-bug', h('div', 'l', mark(), two ? [h('span', 't', flag(cs[0]), cs[0].tv), h('b', '', sc[0] + '-' + sc[1]), h('span', 't', cs[1].tv, flag(cs[1]))] : cs.length === 1 ? h('span', 't', flag(cs[0]), cs[0].name) : h('span', 't', cs.length + ' selecciones'), h('em', '', o?.clock || 'Previa')), h('div', 'r', h('i'), 'En directo'));
  }

  // Himno: karaoke con balón. Se mide una vez al salir (con offset*, que no ven la animación de entrada); luego solo corren animaciones de transform y opacity
  function himno(c, dur) {
    const H = himnoDe(c), verso = (v) => v.flatMap((x, i) => [i && !x.pega ? ' ' : null, h('span', '', x.s)]);
    const lns = H.versos.map((v) => fitted(h('div', 'ln', h('span', 'w', h('span', 'b', verso(v)), h('span', 'o', h('span', '', verso(v)))))));
    const el = paint(h('div', 'nh-an', h('div', 'fg', flag(c, 'big')), h('div', 'mn', h('div', 'glint'), h('div', 'hd', flag(c), h('small', '', 'HIMNO NACIONAL'), h('i', '', '·'), fitted(h('h2', '', c.name.toUpperCase())), crest(c)), h('div', 'ka', lns, h('div', 'ln nt', h('span', 'w', H.nota)), h('div', 'bx', h('div', 'by', h('div', 'bl'))))), h('div', 'cr', crest(c))), c);
    const [bx, by, bl] = ['.bx', '.by', '.bl'].map((s) => el.querySelector(s)); bl.innerHTML = BALL;
    el.canta = () => {
      const T = compas(H, dur), ms = dur * 1000, f = (t) => Math.min(1, Math.max(0, t / dur)), ka = el.querySelector('.ka'), W = ka.offsetWidth || 1, go = (e, k, o) => e.animate?.(k, { duration: ms, fill: 'both', ...o });
      const vs = H.versos.map((_, i) => T.filter((x) => x.verso === i)), ini = vs.map((v) => v[0].t0), fin = vs.map((v) => v[v.length - 1].t1), pasos = [];
      lns.forEach((ln, i) => {   // el color entra sílaba a sílaba: ventana y texto se cruzan, sin recalcular nada
        const w = ln.querySelector('.w'), o = ln.querySelector('.o'), R = w.offsetWidth || 1, k = [];
        [...w.querySelectorAll('.b>span')].forEach((s, j) => { const a = s.offsetLeft, b = s.offsetWidth, { t0, t1 } = vs[i][j]; k.push([t0, a / R], [t0 + (t1 - t0) * 0.72, (a + b) / R]); pasos.push([t0, (w.offsetLeft + a + b / 2) / W]); });
        k[0][1] = 0; k[k.length - 1][1] = 1; const m = (q) => [[0, 0], ...k, [dur, 1]].map(([t, p]) => ({ offset: f(t), transform: `translateX(${q * (1 - p) * 101}%)` })); go(o, m(-1)); go(o.firstChild, m(1));
      });
      const E = 'cubic-bezier(.3,0,.2,1)', st = { cur: ['translateY(0) scale(1)', 1], next: ['translateY(118%) scale(.6)', 0.72], wait: ['translateY(150%) scale(.6)', 0], past: ['translateY(-34%) scale(.96)', 0] };
      [...lns, el.querySelector('.nt')].forEach((ln, i) => {   // el verso siguiente espera debajo y sube cuando le toca
        const k = [], put = (t, s, easing = 'linear') => k.push({ offset: f(t), transform: st[s][0], opacity: st[s][1], easing }), sube = (j) => [fin[j - 1], ini[j] - 0.04]; put(0, ['cur', 'next'][i] || 'wait');
        if (i > 1) { const [a, b] = sube(i - 1); put(a, 'wait', E); put(b, 'next'); } if (i > 0 && i < lns.length) { const [a, b] = sube(i); put(a, 'next', E); put(b, 'cur'); } if (i < lns.length - 1) { const [a, b] = sube(i + 1); put(a, 'cur', E); put(a + (b - a) * 0.6, 'past'); }
        k.push({ ...k[k.length - 1], offset: 1 }); go(ln, k);
      });
      // el balón bota en el centro de cada sílaba, justo cuando empieza; al acabar se queda quieto junto a la última
      const ult = vs[vs.length - 1].at(-1), lw = lns[lns.length - 1].querySelector('.w'), x = (p) => `translateX(${p * 100}%)`, y = (p, s = '') => `translateY(${p}%) ${s}`, B = [], X = [];
      pasos.push([ult.t1, Math.min(0.985, (lw.offsetLeft + lw.offsetWidth + ka.offsetHeight * 0.45) / W)]); X.push({ offset: 0, transform: x(pasos[0][1]) }); B.push({ offset: 0, transform: y(-260), opacity: 0 }, { offset: f(pasos[0][0] - 0.5), transform: y(-190), opacity: 0, easing: 'cubic-bezier(.5,0,.9,.6)' });
      pasos.forEach(([t, p], i) => { const n = pasos[i + 1]; X.push({ offset: f(t), transform: x(p) }); B.push({ offset: f(t), transform: y(0, 'scale(1.12,.86)'), opacity: 1, easing: 'cubic-bezier(.15,.55,.4,1)' }); if (n) B.push({ offset: f((t + n[0]) / 2), transform: y(-Math.min(66, 30 + (n[0] - t) * 80), 'scale(1)'), opacity: 1, easing: 'cubic-bezier(.6,0,.85,.45)' }); });
      X.push({ offset: 1, transform: X.at(-1).transform }); B.push({ offset: Math.min(1, f(ult.t1) + 0.01), transform: y(0, 'scale(1)'), opacity: 1 }, { offset: 1, transform: y(0, 'scale(1)'), opacity: 1 }); go(bx, X); go(by, B);
      go(bl, [{ transform: 'rotate(0)', offset: 0 }, { transform: `rotate(${T.length * 95}deg)`, offset: f(ult.t1), easing: 'ease-out' }, { transform: `rotate(${T.length * 95 + 20}deg)`, offset: 1 }]);
    };
    return el;
  }

  const ultima = (t) => h('div', 'nh-brk' + (String(t).length > 84 ? ' xl' : ''), h('b', '', 'ÚLTIMA HORA'), h('div', '', h('p', '', String(t))));

  // Conmutador «Corta | Larga». Va aparte de los demás rótulos: clear() no lo quita, solo version(null)
  let ver = null;
  function version(o) {
    if (ver) { const v = ver; ver = null; removeEventListener('keydown', v.tecla); v.el.classList.add('out'); v.el.inert = true; later(() => { v.el.remove(); if (!ver) root.classList.remove('ver'); }, 300); }
    if (!o) return;
    let larga = !!o.larga; const alto = (e) => e.stopPropagation();   // un clic en la capa cierra la animación: el del botón no debe llegar
    const pon = (v) => { bs.forEach((b, i) => b.setAttribute('aria-pressed', String(!!i === v))); el.classList.toggle('larga', v); if (v === larga) return; larga = v; o.onChange?.(v); };
    const bs = ['Corta', 'Larga'].map((t, i) => { const b = h('button', '', t); b.type = 'button'; b.addEventListener('click', () => pon(!!i)); return b; }), el = h('div', 'nh-ver', h('span', '', 'Versión'), h('div', '', h('i'), bs));
    el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Duración de la animación'); ['click', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown'].forEach((e) => el.addEventListener(e, alto, { passive: true }));
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); });   // Intro y espacio pulsan el botón en vez de cerrar; lo demás (Escape, huevos) sigue su camino
    const tecla = (e) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' || e.altKey || e.ctrlKey || e.metaKey) return; const v = e.key === 'ArrowRight'; e.preventDefault(); if (el.contains(document.activeElement)) bs[+v].focus(); pon(v); };
    addEventListener('keydown', tecla); pon(larga); root.classList.add('ver'); root.append(el); ver = { el, tecla };
  }

  const api = {
    root, people, countries: cs,
    intro: (on = true) => toggle('intro', on, intro),
    title: (on = true) => toggle('title', on, title),
    place: (on = true) => toggle('place', on, place),
    lineup: (ti) => toggle('low', ti, () => lineup(ti)),
    player: (p) => toggle('low', p, () => player(p)),
    versus: (on = true) => toggle('versus', on, versus),
    final: (on = true) => { if (!on) hide('final'); else if (!open.has('final')) { ['low', 'versus', 'title', 'place', 'brk'].forEach(hide); open.set('final', final()); } },
    goal: (on = true, person = null) => toggle('goal', on, () => goal(on, person)),
    champions: (t = true) => { const w = t === true ? win ?? 0 : t; toggle('champ', w, () => champions(w)); },
    vareview: (s) => toggle('var', s || null, () => vareview(s)),
    dep: (c) => toggle('dep', c == null || c === false ? null : c, () => dep(c)),
    bug: (on = true) => toggle('bug', on, bug),
    anthem: (t, { dur = 10 } = {}) => { if (t == null || t === false) { if (open.get('low')?.canta) hide('low'); return; } show('low', himno(t.led ? t : t.country?.led ? t.country : cs[idx(t)] || cs[0], dur)).canta(); },
    breaking: (t) => toggle('brk', t || null, ultima),
    version,
    clear: () => [...open.keys()].forEach(hide),
    dispose: () => { version(null); open.clear(); root.remove(); },
  };
  return api;
}
