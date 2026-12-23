// Dirección en la página: reloj, rótulos, sonido, pantallas del estadio y teclas secretas. La imagen la pone pelicula.js.
import { photoFor, emojiFor, quality, toast } from '@kit';
import { recuerda } from './previa.js';
import { vs } from '../../app/versus/state.js';
import { crearPelicula, precarga } from './pelicula.js';
import { heliAt, BAR, CORO, T_FILA, GOL, PODIO, ALZA } from './camaras.js';
import { SECRETOS } from './secretos/index.js';
import { createCortina } from './hud/cortina.js';
import { createCalidad } from './calidad.js';
import { avanza, freno, vigilaPestana } from './reloj.js';
import { cadencia } from '../../app/versus/cadencia.js';
import { ls } from '../../app/util.js';
import { smooth, len, sub, norm, dot, cross, wobble, clamp } from './engine/math.js';

const OTROS = import.meta.glob(['./hud/hud.js', './hud/pantallas.js', './audio/audio.js']);
const otro = async (k) => { try { return OTROS[k] ? await OTROS[k]() : {}; } catch (e) { console.error('[selecciones] ' + k, e); return {}; } };
export const warm = () => Promise.all([precarga(), ...Object.keys(OTROS).map(otro)]);

const esLarga = (win) => !win && ls.get('selecciones-larga') === '1';      // se elige en la portada (modos, en index.js)
// Monta la película, los rótulos y el sonido, sin arrancar nada. Lo hace play() al lanzarla, o antes previa.js, con la portada en pantalla (previa: { turno, size, alMotor }).
// Devuelve null si ya no hace falta; si el navegador no puede, falla
export async function monta(ctx, previa = null) {
  const T0 = performance.now(), hito = (k) => console.debug(`[selecciones] ${previa ? 'por adelantado, ' : ''}${k}: ${Math.round(performance.now() - T0)} ms`); const { fx, teams, win, opts } = ctx, all = (win && opts.all?.length ? opts.all : teams), Q = quality();
  const canvas = document.createElement('canvas'); canvas.className = 'sel-cv'; fx.appendChild(canvas);
  const [{ createHud }, { createAudio }, PAN] = await Promise.all([otro('./hud/hud.js'), otro('./audio/audio.js'), otro('./hud/pantallas.js')]);
  if (!ctx.isOpen()) return null;
  const larga = esLarga(win), M = await crearPelicula({ canvas, teams, all, win, larga, photoFor, emojiFor, quality: Q.mob ? 'low' : 'high', turno: previa?.turno, size: previa?.size, alMotor: previa?.alMotor });
  if (!ctx.isOpen()) { M.dispose(); return null; } hito('película montada');
  const { E, S, gente } = M, F = M.F, equipos = S.teams; if (!previa) E.setScale(partida(E, Q));
  const seguro = (o, n) => new Proxy({}, { get: (_, k) => o && k in o && typeof o[k] !== 'function' ? o[k] : (...a) => { try { return typeof o?.[k] === 'function' ? o[k](...a) : undefined; } catch (e) { console.error(`[selecciones] ${n}.${String(k)}`, e); } } });
  const hud = seguro(createHud?.(ctx, { teams: equipos, people: gente, win: win ? M.wi : null }), 'rótulos'), au = seguro(createAudio?.(ctx, { F, paises: M.paises.map((p) => p.id), larga, win, gana: M.wi, adelantado: !!previa, respira: previa && E.respira }), 'sonido');
  await Promise.race([au.load() || 0, new Promise((r) => setTimeout(r, 6000))]); if (!ctx.isOpen()) { au.close(); hud.dispose(); M.dispose(); return null; } hito('sonido listo');
  const P = { M, hud, au, canvas, PAN, Q, all, win, hechas: new Map(), haciendo: new Map(), mandos: {} };      // hechas: escenas secretas ya montadas · haciendo: las que están en ello · mandos: lo que pone play() y necesitan las escenas
  P.tira = () => { au.stopAll(0); for (const e of P.hechas.values()) e.dispose?.(); au.close(); hud.dispose(); M.dispose(); }; return P;
}
// resolución de partida: el motor reconstruye la nitidez con los fotogramas anteriores
const partida = (E, Q) => Math.min(1, Math.sqrt((Q.mob ? 1280 * 720 : 1920 * 1080) / (E.canvas.width * E.canvas.height)));

// Monta una escena secreta una sola vez, la pida quien la pida: al teclearla (play) o antes (previa.js)
export function montaEscena(ctx, P, d, { k = d.teclas[0], t = 0, antes } = {}) {
  if (!d.vario) { if (P.hechas.has(d)) return Promise.resolve(P.hechas.get(d)); if (P.haciendo.has(d)) return P.haciendo.get(d); }
  const { M, hud, au, win } = P, { E, S, X, gente } = M, faena = (async () => {
    const m = await d.cargar(); if (!ctx.isOpen()) return null; antes?.(); await E.turno();
    const e = await m.crear({ k, t, E, M, S, X, ctx, hud, au, people: gente, equipos: S.teams, win, wi: M.wi, url: ctx.url, foto: photoFor, pantalla: (...a) => P.mandos.pantalla?.(...a), tele: (o) => P.mandos.tele(o), canvas: P.canvas }); if (!e) return null;
    if (!ctx.isOpen()) { e.dispose?.(); return null; } if (e.root) { E.scene.add(e.root); e.root.visible = false; await E.compile(e.root); } if (!d.vario) P.hechas.set(d, e); return e;
  })(); if (!d.vario) { P.haciendo.set(d, faena); const fin = () => P.haciendo.delete(d); faena.then(fin, fin); } return faena;
}

// P: lo que devuelve monta(). Si viene de previa.js, entre teclear y el primer fotograma no hay nada que esperar
export async function play(ctx, P = null) {
  const T0 = performance.now(), hito = (k) => console.debug(`[selecciones] ${k}: ${Math.round(performance.now() - T0)} ms`);
  if (P) P.M.E.setScale(partida(P.M.E, P.Q)); else { try { P = await monta(ctx); } catch (e) { console.error('[selecciones]', e); toast('Este navegador no puede con el estadio. Va otra.'); return ctx.fallback('kawaii'); } if (!P) return; }
  const { fx, win } = ctx, { M, hud, au, canvas, PAN, Q, all, hechas } = P, { E, S, X, gente } = M, F = M.F, equipos = S.teams, capitan = gente.find((p) => p.team === M.wi && p.captain) || gente[0];

  // ---- rótulos: un estado por tramo, solo se llama al cambiar ----
  let rot = null; const rotulo = (k, fn) => { if (rot === k) return; rot = k; fn(); };
  let enFila = false;
  function rotulosIntro(t) {
    if (t < T_FILA) enFila = false;
    if (t < .5) return; if (t < 3) return rotulo('intro', () => hud.intro(true));
    if (t < 4.6) return rotulo('nada0', () => hud.clear()); if (t < 8.2) return rotulo('titulo', () => hud.title(true));
    if (t < 9) return rotulo('nada1', () => hud.clear()); if (t < 11.9) return rotulo('lugar', () => hud.place(true));
    if (t < 19.1) return rotulo('nada2', () => hud.clear()); if (t < 21.1) return rotulo('versus', () => { hud.versus(true); hud.bug(true); });
    if (!enFila) { enFila = true; hud.clear(); hud.bug(true); }
    const hm = F.himnos.find((q) => t >= q.a && t < q.b); if (hm) { if (t > hm.b - 2.4 && X.gags?.titular) return rotulo('gag' + hm.team, () => { hud.anthem(null); hud.breaking(X.gags.titular(t) || 'Hay alguien en el campo que no es de ningún equipo'); pantalla('gag'); }); return rotulo('him' + hm.team, () => { hud.breaking(null); hud.versus(false); hud.anthem(hm.team, { dur: F.H }); pantalla('himno', hm.team); }); }
    if (t < F.tFinal) { if (F.himnos.length && t < F.bloques[0].a + .2) return rotulo('trasHimno', () => { hud.anthem(null); hud.breaking(null); }); const it = F.intros.find((q) => t >= q.a && t < q.b); if (it) return rotulo('eq' + it.team, () => { hud.player(null); hud.lineup(it.team); pantalla('equipo', it.team); }); const i = F.cards.findIndex((q) => t < q.b); return rotulo('j' + i, () => { const p = gente[F.cards[i].i]; hud.player(p); au.play('carta'); pantalla('jugador', p); }); }
    rotulo('final', () => { hud.player(null); hud.bug(false); hud.final(true); pantalla('todos'); });
  }
  function rotulosWin(t) {
    if (t < GOL) return rotulo('nada', () => { hud.clear(); X.est?.boards?.show?.('gol'); }); if (t < PODIO + .5) return rotulo('gol', () => { hud.goal(true, capitan); pantalla('gol', capitan); });
    if (t < ALZA + .25) return rotulo('podio', () => { hud.goal(false); X.est?.boards?.show?.('campeones'); pantalla('equipo', M.wi); }); if (t < ALZA + 1.9) return rotulo('alza', () => { hud.goal(false); pantalla('campeones', M.wi); }); rotulo('camp', () => { hud.champions(M.wi); });
  }
  // ---- videomarcadores ----
  const SC = X.est?.screens || [], pint = PAN.pintar, cvs = document.createElement('canvas'); cvs.width = 1024; cvs.height = 576; let scTex = null; const scBase = SC.map((s) => s.mat.u.uMap);
  function pantalla(tipo, dato) { if (!pint || !SC.length) return; try { pint(cvs.getContext('2d'), tipo, dato, { teams: equipos, people: gente }); scTex ? scTex.update(cvs) : (scTex = E.tex(cvs, { wrap: 'clamp' })); SC.forEach((s) => { s.mat.u.uMap = scTex; }); } catch (e) { console.error('[selecciones] pantalla', e); } }

  // ---- reloj ----
  let t = 0, last = 0, raf = 0, vivo = true, hecho = false, modo = null; const calidad = createCalidad(E, Q.mob ? E.scale : 1);
  function heliSonido() { if (win || t > 13.2 || !X.heli) return au.heli(null); const h = heliAt(t), c = E.cam, d = sub(h.pos, c.pos), l = len(d), z = norm(sub(c.target, c.pos)), x = cross(z, [0, 1, 0]); au.heli({ dist: l, pan: clamp(dot(d, x) / l, -1, 1), vel: -dot(h.vel, d) / l }); }
  const suenan = (L, a, b) => { for (const [s, name, o] of L) if (s > a && s <= b) au.play(name, o); };
  const sonidosGag = (a, b) => { const L = X.gags?.sfx; if (L) for (const s of L) if (s.t > a && s.t <= b) au.play(s.name, { pan: s.pan, gain: s.gain }); };
  let aMano = 0;      // paso fijo para grabar vídeo fotograma a fotograma (solo en desarrollo)
  // Los primeros fotogramas de una escena estrenan modelos y luces y van a trompicones: hasta que salen dos seguidos se dibuja su principio quieto, con la cortina echada, y no arranca nada
  let lentos = -1, buenos = 0, desde = 0; const frena = (real) => { if (lentos < 0) return false; if (aMano) { lentos = -1; freno.suelta(); return false; } buenos = lentos++ && real < 45 ? buenos + 1 : 0; if (buenos < 2 && lentos < 14 && performance.now() - desde < 2500) return true; lentos = -1; freno.suelta(); return false; };
  // Qué se está oyendo en una escena: lo dice ella (oye), o es la música que ha puesto con au.music
  function atiende(m, e) {
    let h = null, u0 = null; m.escucha = () => { const p = typeof au.pista === 'object' ? au.pista : null; if (p !== h) { h = p; u0 = null; } if (h && u0 === null && h.w !== Infinity) u0 = m.t - Math.max(0, au.ac.currentTime - h.w); };
    m.oido = () => { const x = e?.oye?.(); if (x != null) return x; const y = h && u0 !== null ? h.oye() : null; return y === null ? null : u0 + y; };
    m.vuelve = () => { if (e?.oye?.() != null) e.ve?.(m.t); else if (h && u0 !== null) h.ve(m.t - u0); }; return m;
  }
  const toca = cadencia();
  function cuadro(now) {
    if (!vivo) return; if (!aMano) { raf = requestAnimationFrame(cuadro); if (!toca(now)) return; } const real = last ? now - last : 16; last = now;
    const cargando = !modo && t > 12.3 && t < 13 && !M.listo(), tarde = (performance.now() - now) / 1000, oido = aMano || cargando ? null : modo ? modo.oido() : au.oye(), R = aMano ? { dt: aMano } : avanza(real / 1000, modo ? modo.t : t, oido == null ? null : oido - tarde), quieto = frena(real); let dt = quieto ? 0 : R.dt;
    if (R.vuelve && dt) { if (modo) modo.vuelve(); else au.recoloca(); } if (dt > .2) E.cut();
    calidad(real - toca.sobra, S.cut + E.cortes, ocupado || nitidez > 0);
    telon.paso(Math.min(dt, .1)); if (!lentos) dt = 0;
    if (modo) { const m = modo; m.t = m.reloj ? m.reloj(m.t, dt) : m.t + dt; m.paso(m.t, dt); m.escucha(); if (!telon.ocupa) { if (m.t >= m.dur) finModo(); else if (m.sale && m.sale !== 'corte' && m.t >= m.dur - telon.tarda(m.sale)) { if (m.sale === 'tele') au.play('grafico1'); telon.corta(m.sale, finModo); } } return; }
    if (!cargando) t += dt; M.frame(t, dt, encima.length ? () => pasoEncima(dt) : null); if (telon.tapa) return; sonidosGag(t - dt, t); if (win) { rotulosWin(t); au.win(t); } else { rotulosIntro(t); if (!cargando) au.at(t); heliSonido(); }
    if (luego && t > T_FILA + .6 && !ocupado) { const l = luego; luego = null; secreto(l.d, l.k); }
    if (!hecho && t >= M.tEnd - .5) { hecho = true; ctx.done(); }
  }
  // ---- escenas secretas ----
  // Entre el partido y una escena no hay corte seco: baja una cortina (hud/cortina.js), debajo se cambia todo, y se levanta. A la vuelta, igual.
  const telon = createCortina(fx, equipos.length > 1 ? [equipos[0].country.led[0], equipos[1].country.led[0]] : equipos[0].country.led), libre = () => !modo && !ocupado && !telon.ocupa;
  // clase: 'tele' (la de siempre), 'ruido', 'negro' o 'corte' (sin cortina: la escena ya empalma sola con el partido)
  const corta = (clase, al) => { hud.clear(); au.stopAll(clase === 'corte' ? .15 : .3); if (clase === 'corte') return al(); au.play({ ruido: 'var', negro: 'focos_off' }[clase] || 'grafico3'); telon.corta(clase, () => { if (ctx.isOpen()) al(); }); };
  // la primera vez hay que bajar y montar la escena: si se nota la espera, la cadena se disculpa (en las pesadas, desde el principio: el aviso tapa los tirones)
  const espera = async (f, ya) => { let puesto = false; const avisa = () => { if (ctx.isOpen()) { puesto = true; hud.breaking('Conectamos con la unidad móvil. Si nadie ha pisado el cable'); } }, id = setTimeout(avisa, ya ? 1e6 : 700); if (ya) { avisa(); await new Promise((r) => setTimeout(r, 450)); } try { return await f(); } finally { clearTimeout(id); if (puesto) hud.breaking(null); } };
  function finModo() { const m = modo; if (!m) return; modo = null; lentos = -1; freno.tira(); m.fin?.(); rot = null; enFila = false; E.cut(); last = 0; }
  // vídeo corto del partido para una tele dentro de otra escena: hoja de n fotogramas de los últimos segundos (cols por fila)
  const tele = ({ n = 16, w = 256, h = 144, cols = 4, paso = .1 } = {}) => { const c = document.createElement('canvas'); c.width = w * cols; c.height = h * Math.ceil(n / cols); const g = c.getContext('2d'); for (let i = 0; i < n; i++) { M.frame(Math.max(0, t - (n - i) * paso), paso); g.drawImage(canvas, (i % cols) * w, Math.floor(i / cols) * h, w, h); } return c; };
  // Montar una escena pesada con el partido a toda resolución en un monitor grande tarda mucho más: la tarjeta ya va llena y cada material espera su turno. Mientras se monta, detrás del aviso, el partido
  // baja a la resolución de partida, y la que tenía vuelve con la cortina echada
  let nitidez = 0; const aligera = () => { const b = partida(E, Q); if (!nitidez && b < E.scale * .95) { nitidez = E.scale; E.setScale(b); } }, repone = () => { if (nitidez) E.setScale(nitidez); nitidez = 0; };
  const encima = []; Object.assign(P.mandos, { pantalla, tele }); let ocupado = false, luego = null;      // luego: palabra tecleada antes de tiempo, a la espera de que haya jugadores
  async function secreto(d, k = d.teclas[0]) {
    if (!libre() || encima.some((x) => x.d === d)) return; ocupado = true; let e = hechas.get(d);
    try { await espera(async () => { P.corre?.(); await M.completa(); if (e) return; if (d.pesada && P.haciendo.has(d)) aligera(); e = await montaEscena(ctx, P, d, { k, t, antes: () => { if (d.pesada) aligera(); } }); }, d.pesada && !e); if (!e || !ctx.isOpen()) return; if (e.encima && !e.dur) { if (!win && t < T_FILA) { luego = { d, k }; hud.breaking('Hay alguien calentando en la banda'); ctx.later(() => hud.breaking(null), 2600); } return; } } catch (x) { console.error('[selecciones] ' + d.id, x); return; } finally { ocupado = false; if (ctx.isOpen() && (!e || e.encima || modo)) repone(); }
    if (modo) return; if (e.encima) { if (e.root) e.root.visible = true; e.entra?.(t, k); encima.push({ d, e, u: 0 }); return; }
    if (d.previa) recuerda(d.id); const [entrada = 'tele', salida = 'tele'] = e.corte || []; corta(entrada, () => { repone(); empieza(e, k, salida); });
  }
  function empieza(e, k, sale) {
    if (e.root) e.root.visible = true; if (!e.sinFondo) M.congela('campo'); const antes = e.aparte ? E.scene.children.filter((o) => o !== e.root && o.visible) : []; for (const o of antes) o.visible = false; freno.pon(); lentos = 0; desde = performance.now(); e.entra?.(t, k);
    // una escena puede llevar su propio reloj (pararse, saltar) y dibujar algo encima una vez hecho el fotograma
    modo = atiende({ t: 0, dur: e.dur, sale, reloj: e.reloj && ((u, dt) => e.reloj(u, dt)), paso(u, dt) { if (!e.sinFondo) M.fondo(t + u, dt); e.paso(u, dt, t); const c = e.camara?.(u, t); if (c) Object.assign(E.cam, { roll: 0, focus: 0, aperture: 0, up: undefined }, c); E.cam.up = E.cam.up || [0, 1, 0]; E.frame(t + u); e.encima2d?.(dt); }, fin() { e.sal?.(); if (e.root) e.root.visible = false; for (const o of antes) o.visible = true; hud.clear(); au.stopAll(.4); X.est?.boards?.show?.(win ? 'campeones' : null); M.descongela(); E.cam.up = [0, 1, 0]; } }, e);
  }
  // las que ocurren dentro de la película: se mueven después de colocar todo y antes de dibujar
  const pasoEncima = (dt) => { for (let i = encima.length - 1; i >= 0; i--) { const x = encima[i]; x.u += dt; x.e.paso(x.u, dt, t); const c = x.e.camara?.(x.u, t); if (c && !x.cam) E.cut(); if (c) Object.assign(E.cam, { roll: 0, focus: 0, aperture: 0 }, c); else if (x.cam) E.cut(); x.cam = !!c; if (x.u >= x.e.dur) { x.e.sal?.(); if (x.e.root) x.e.root.visible = false; if (x.cam) E.cut(); encima.splice(i, 1); } } };
  let D = null;
  // encima del tema: los zapatos en el césped, la caja que se cae y se levanta, y la despedida del narrador
  const SON_DEP = [[2.38, 'paso', {}], [2.86, 'paso', { pan: .2 }], [3.33, 'paso', { pan: -.2 }], [10.9, 'ataud', {}], [11.05, 'publico_ooh', { gain: .5 }], [14.7, 'publico_uh', { gain: .6 }], [15.4, 'voz_dep', {}], [17, 'palmas', { gain: .5 }]];
  async function dep() {
    if (!libre()) return; ocupado = true;
    try { await espera(async () => { P.corre?.(); await M.completa(); if (D) return; const m = await import('./dep/dep.js'); D = await m.createDep(E, { teams: equipos, people: gente, stadium: X.est, pitch: X.campo, loser: win && all.length > 1 ? equipos[(M.wi + 1) % all.length] : undefined }); E.scene.add(D.root); if (D.compile) await D.compile(); else await E.compile(D.root); }); } catch (e) { console.error('[selecciones] dep', e); ocupado = false; return; }
    ocupado = false; if (ctx.isOpen() && !modo) corta('negro', entierro);
  }
  function entierro() {
    M.congela('campo'); freno.pon(); lentos = 0; desde = performance.now(); D.enter(); if (X.jug) X.jug.root.visible = false; au.music('dep'); au.loop('publico_murmullo', .22, .6); const pais = D.loser?.country || equipos[0].country;
    modo = atiende({ t: 0, dur: D.dur, sale: 'negro', paso(u, dt) { suenan(SON_DEP, u - dt, u); if (u > 4.3 && !this.r) { this.r = 1; hud.dep(pais); } S.t = t; M.fondo(t + u, dt); D.update(u, dt, S); Object.assign(E.cam, { roll: 0, focus: 0, aperture: 0, up: undefined }, D.camera(u)); E.cam.up = E.cam.up || [0, 1, 0]; E.frame(t + u); }, fin() { D.leave(); hud.clear(); au.stopAll(.4); X.est?.boards?.show?.(win ? 'campeones' : null); M.descongela(); E.cam.up = [0, 1, 0]; } });
  }
  const CLIPS = [['aprobado', 5, 'GOL LEGAL', 'Aprobado por Knuckles'], ['ilegal', 2, 'ANULADO', 'Knuckles dice que es ilegal'], ['rechazado', 2, 'RECHAZADO', 'Y no se hable más'], ['dudoso', 1, 'MUY DUDOSO', 'Se decide a piedra, papel o tijera'], ['desterrado', 1, 'EXPULSADO', 'Desterrado de la pachanga'], ['sinconsecuencias', 1, 'SIGAN, SIGAN', 'Sin consecuencias']];
  async function varr() {
    if (!libre() || !SC.length) return; ocupado = true; const [k, n, tit, sub_] = CLIPS[Math.floor(Math.random() * CLIPS.length)], v = document.createElement('video'); v.src = ctx.url(`approved/${k}-${1 + Math.floor(Math.random() * n)}.mp4`); v.playsInline = true; v.crossOrigin = 'anonymous'; v.preload = 'auto';
    await new Promise((r) => { v.oncanplay = r; v.onerror = r; setTimeout(r, 2500); }); await M.completa(); ocupado = false; if (!ctx.isOpen() || modo) return; hud.clear(); au.stopAll(.3); au.loop('publico_murmullo', .45, .3); au.play('silbato'); telon.corta('tele', () => { if (ctx.isOpen()) revisa(v, k, tit, sub_); });
  }
  function revisa(v, k, tit, sub_) {
    const tx = E.tex(v, { mips: false, wrap: 'clamp', aniso: 1 }), dv = Math.min(9, v.duration || 5), s = SC[0], w = s.pos || (s.root || s).pos, P = s.center || w || [-40, 28, -50]; hud.vareview({ state: 'check' }); au.play('var', { delay: .35 }); au.play('voz_var', { delay: .5 }); X.est?.boards?.show?.('var'); M.congela('campo'); SC.forEach((x) => { x.mat.u.uMap = tx; }); let on = false, ver = false;
    const V0 = 2.7, fallo = V0 + .2 + dv, tension = au.play('var_tension', { loop: true, fade: .3, delay: .3 });      // V0: el vídeo entra cuando acaba de hablar el narrador
    modo = atiende({ t: 0, dur: fallo + 3.4, sale: 'tele', paso(u, dt) {
      if (u > V0 && !on) { on = true; tension?.gain(.4, .4); v.volume = .9; v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); } if (on && v.readyState >= 2 && !v.paused) tx.update(v); if (u > fallo && !ver) { ver = true; tension?.stop(.12); au.play(k === 'aprobado' ? 'var_bien' : 'var_mal'); hud.vareview({ state: 'done', verdict: tit, note: sub_ }); au.play(k === 'aprobado' ? 'publico_gol' : 'publico_uh', { delay: .25, gain: .8 }); }
      const z = smooth(.2, 2.2, u), d = norm(sub([0, 12, 14], P)), D0 = 62 - z * 30 - u * .7; M.fondo(t + u, dt); Object.assign(E.cam, { pos: [P[0] + d[0] * D0, P[1] + d[1] * D0 + 2, P[2] + d[2] * D0], target: [P[0], P[1] + wobble(u) * .2, P[2]], fov: 34, roll: wobble(u * .6, 4) * .01, focus: 0, aperture: 0, near: .3 }); E.frame(t + u);
    }, fin() { v.pause(); v.removeAttribute('src'); tx.dispose(); SC.forEach((x, i) => { x.mat.u.uMap = scTex || scBase[i]; }); enFila = false; hud.clear(); au.stopAll(.4); X.est?.boards?.show?.(win ? 'campeones' : null); M.descongela(); } });
  }
  // escribe el nombre de cualquiera y la realización le hace un primer plano
  function primerPlano(p) { if (!libre() || !X.jug || t < T_FILA) return; const i = M.elenco.indexOf(p); if (i < 0) return; hud.final(false); hud.player(p); au.play('grafico2'); au.play('estrella' + (1 + i % 2)); au.play('publico_uh', { gain: .5, delay: .75 }); au.play('flashes', { gain: .7, delay: .9 }); M.congela('campo'); const h = [0, 0, 0]; modo = atiende({ t: 0, dur: 3.2, paso(u, dt) { M.fondo(t + u, dt, { estrella: i }); X.jug.headPos?.(i, h); const a = -.5 + u * .28, r = 2.3 - u * .16; Object.assign(E.cam, { pos: [h[0] + Math.sin(a) * r, h[1] - .25, h[2] + Math.cos(a) * r], target: [h[0], h[1] - .12, h[2]], fov: 34, focus: r, aperture: .03, near: .08, roll: 0 }); E.frame(t + u); }, fin() { hud.player(null); M.descongela(); } }); }
  const teclas = new Set(['dep', 'var', 'ola']); for (const d of SECRETOS) for (const k of d.teclas) { teclas.add(k); ctx.onType(k, () => secreto(d, k)); }
  ctx.onType('dep', dep); ctx.onType('var', varr); ctx.onType('ola', () => { S.ola = S.t; au.play('ola'); });
  const limpio = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-zñ]/g, ''); for (const p of M.elenco) { const k = limpio(p.name.split(' ')[0]); if (k.length >= 3 && !teclas.has(k)) ctx.onType(k, () => primerPlano(p), { jugador: true }); }

  const noVigila = vigilaPestana(() => { last = 0; }); const tam = () => E.resize(); addEventListener('resize', tam); let ro = null; if (globalThis.ResizeObserver) { ro = new ResizeObserver(tam); ro.observe(canvas); }
  const alto = () => { if (!vivo) return; vivo = false; noVigila(); freno.tira(); cancelAnimationFrame(raf); removeEventListener('resize', tam); telon.dispose(); ro?.disconnect(); au.stopAll(0); P.tira(); }; ctx.onClosing(() => au.stopAll(.4)); ctx.setStop(alto); ctx.onClose(alto);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (vivo && ctx.isOpen()) { alto(); ctx.close(); } });
  // primer fotograma: fuera la pantalla de carga
  M.frame(0, 0); hito('primer fotograma'); requestAnimationFrame(() => { if (!vivo) return; ctx.stage.classList.remove('loading'); vs.onReady?.(); raf = requestAnimationFrame(cuadro); M.sigue(); });
  if (import.meta.env.DEV) window.__sel = { M, para() { aMano = 1 / 30; }, avanza(dt = 1 / 30) { aMano = dt; cuadro(performance.now()); return t; }, get t() { return t; }, get u() { return modo ? modo.t : null; }, set u(v) { if (modo) { modo.t = v; E.cut(); } }, au, set t(v) { M.completa().then(() => { t = v; E.cut(); }); }, dep, var: varr, secreto: (id) => secreto(SECRETOS.find((d) => d.id === id)), escena: () => telon.ocupa ? 'cortina' : modo ? modo.id || 'sí' : encima.map((e) => e.id || 'encima').join() };
}
