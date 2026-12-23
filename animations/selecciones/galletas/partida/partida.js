// La partida jugable de «No vendemos galletas»: junta reglas (juego.js), dibujo (vista.js), marcadores (marcador.js), sonido y mandos.
//   const Q = buildPartida(E, { capa, Tb, au, pausa })
//   Q.root: cuelga ya de los dibujos del tablero (Tb.dibujos.root); no hay que colgarlo de ningún otro sitio
//   Q.mira(u): en cada fotograma del tablero, para enseñar u ocultar el botón · Q.empieza({ sal }) · Q.paso(dt) → cámara · Q.despues(): los marcadores, tras E.frame · Q.limpia()
// Mientras se juega, esto se queda con el ratón y las teclas de la escena, para que ni la cierren ni escriban palabras secretas. Escape no se toca: siempre cierra.
import T from '../tiempos.json';
import { PIEZAS } from './datos.js';
import { Partida } from './juego.js';
import { creaVista, casillaEn, asientoEn } from './vista.js';
import { creaMarcador, GESTOS } from './marcador.js';
import { creaSonido } from './sonido.js';

/** Entre estos segundos se puede pulsar «¡Juégala tú!», y a estos se vuelve según cómo acabe. */
export const BOTON = [T.golpes.compra[0] - .6, T.golpes.listos - .2], VUELTA = { gana: T.partida.victoria, pierde: T.partida.mazazo - .25 };
const MOTIVO = { oro: 'No te llega el oro', banco: 'El banquillo está lleno', lleno: 'No caben más: sube de nivel', nivel: 'Nivel máximo', objeto: 'Ese objeto no le vale' };

export function buildPartida(E, { capa, Tb, au = null, pausa = () => {} }) {
  const J = Tb.dibujos, V = creaVista(E, J), M = creaMarcador(capa), S = creaSonido(au), g = M.lienzo.getContext('2d'); J.root.add(V.root); V.root.visible = false;
  const ui = { lleva: null, objeto: null, sobre: null, destino: null, mirando: false, resumen: false, rlado: 0, ficha: null, ayuda: false, rueda: false, B: null }, raton = { x: 0, y: 0, dentro: false };
  let G = null, juega = false, sal = null, visto = false, espera = 0, mueve = null, tic = 0, ensena = 0, ancho = 1, alto = 1, gesto = 6, ventaja = -3, pasea = 0, sucio = true;

  // ---- lo que cuenta la partida ----
  function aviso(k, d) {
    sucio = true; const yo = d?.lado === 0; if (k === 'fase') return fase(d); if (k === 'resultado') return resultado(d); if (k === 'coge') { S.toca('orbe'); if (d.oro) S.toca('moneda'); if (d.objeto) ensena = Math.max(ensena, 3); return; } if (!yo) return;
    if (k === 'no') { M.avisa(MOTIVO[d.motivo] || 'Eso no se puede'); S.toca('no'); if (d.motivo === 'oro') M.late('.tb-o'); } else if (k === 'compra') { S.toca('compra'); M.late('.tb-o'); requestAnimationFrame(() => V.cayo(d.uid)); } else if (k === 'tirada') S.toca('tira'); else if (k === 'exp') S.toca('exp'); else if (k === 'nivel') { S.toca('nivel'); if (juega) M.titulo(`Nivel ${d.nivel}`, `Caben ${G.yo.cabe} piezas en el tablero`); } else if (k === 'fija') S.toca('fija');
    else if (k === 'estrella') { S.toca('estrella' + d.est); V.estrella(d.uid, d.est, d.de); if (d.est === 3) M.titulo(`${PIEZAS[d.id].nombre} ★★★`, PIEZAS[d.id].sube[2]); } else if (k === 'venta') S.toca('vende'); else if (k === 'mueve') S.toca('suelta'); else if (k === 'equipa') S.toca('equipa'); else if (k === 'combina') S.toca('combina'); else if (k === 'cobra') { S.toca('moneda'); M.late('.tb-o'); }
    else if (k === 'lata') { S.toca('lata'); V.dice(0, d.van === 1 ? '¡No vendemos!' : '¡Que no!'); } else if (k === 'sorpresa') { S.toca(d.k === 'lata' ? 'combina' : 'orbe'); M.titulo({ lata: 'Venga, una', coronitas: '+5 de vida', tombola: '¡Ha tocado!', cierzo: 'Cierzo a favor' }[d.k], { lata: 'La lata era de hilos. Y de esto.', coronitas: 'Coronitas de Jaca', tombola: 'Un componente para tu banco', cierzo: 'El rival empezará frenado' }[d.k]); }
  }
  function fase({ fase: f, ronda }) {
    if (!juega) return; if (f === 'prepara') { S.musica('calma'); ui.resumen = false; if (G?.n) M.titulo(`Ronda ${ronda.id}`, ronda.monte ? 'Vienen galletas sueltas' : `Contra ${G.el.nombre}`); } else if (f === 'llega') { suelta(true); ui.mirando = false; S.toca('lanza'); if (ronda.monte) M.titulo('¡Galletas!', 'Llueven del cielo', 'malo'); else { M.titulo(G.el.nombre, `Nivel ${G.el.nivel} · ${G.el.vida} de vida`, 'malo'); } V.dice(0, Math.random() < .5 ? 'Siempre listos' : '¡Aúpa!'); } else if (f === 'combate') { S.musica('pelea'); ui.B = G.B; ui.resumen = true; ui.rlado = 0; } else if (f === 'fin') { ventaja = Math.max(-6, Math.min(6, ventaja + (G.ganador ? -2 : 2))); S.musica(null); S.toca(G.ganador ? 'derrota' : 'victoria'); if (!G.ganador) { V.X.confeti(160); V.dice(0, '¡No vendemos!'); } }
  }
  function resultado(r) { if (r.gana === 0) { S.toca('gana'); M.titulo('Ronda ganada', r.monte ? 'Coge los orbes: pasa por encima' : `${G.el.nombre} pierde ${r.dano[1]} de vida`); V.dice(1, ['¡Me las pagarás!', '¡A dos euros la caja!', 'Mmm…'][Math.random() * 3 | 0]); } else { S.toca('pierde'); M.titulo(r.gana < 0 ? 'Empate' : 'Ronda perdida', r.monte ? 'Las galletas se lo quedan' : `Pierdes ${r.dano[0]} de vida`, 'malo'); V.dice(1, ['¿Alguien quiere galletas?', '¡Recién hechas!', 'Jajaja'][Math.random() * 3 | 0]); if (r.dano[0]) V.sacude(.3); } }
  const HAB = { gnomo: 'fuego', silla: 'golpazo', galleta: 'mordisco', sarrio: 'critico', tambor: 'tambor', rey: 'galope', ciervo: 'mordisco', cabezon: 'rayo', galleton: 'golpazo', ana: 'grito' };
  V.oye = (e, u) => { if (e.k === 'golpe') S.toca(e.vuelo ? 'tiro' : 'golpe'); else if (e.k === 'dano' && e.crit) S.toca('critico'); else if (e.k === 'lanza') S.toca('lanza'); else if (e.k === 'hab') { S.toca(HAB[e.id]); if (e.id === 'castillo') setTimeout(() => juega && S.toca('golpazo'), e.d * 1000); if (e.id === 'ana') M.titulo('¡NO VENDEMOS GALLETAS!', '', 'grito' + (u.lado ? ' malo' : '')); } else if (e.k === 'muere') S.toca(u.id.startsWith('gallet') ? 'muere' : 'cae'); else if (e.k === 'traga') S.toca('mordisco'); else if (e.k === 'estalla') S.toca('fuego'); else if (['portal', 'llega', 'aterriza'].includes(e.k)) S.toca(e.k); };

  // ---- mandos ----
  const enPrepara = () => G.fase === 'prepara', mano = () => { const [x, z] = V.suelo(raton.x, raton.y, ancho, alto); return [x, z]; }, puede = (d) => d && d.key[0] === 'u' && !ui.mirando && G.yo.busca(d.uid) && (enPrepara() || G.yo.busca(d.uid).banco != null);
  const bajo = () => (raton.dentro ? V.quien(raton.x, raton.y, ancho, alto) : null), elegida = () => { const d = bajo(); return puede(d) ? d.uid : null; };
  function destino() { if (!ui.lleva) return null; const [x, z] = [ui.lleva.x, ui.lleva.z], b = asientoEn(x, z); if (b) return b; const h = casillaEn(x, z); if (!h) return null; const otra = G.yo.mesa.get(h.f + ',' + h.c), de = G.yo.busca(ui.lleva.uid); return { ...h, no: h.f < 4 || !enPrepara() || (!otra && de?.banco != null && G.yo.mesa.size >= G.yo.cabe) }; }
  const enTienda = (t) => !!t?.closest?.('.pj-t');
  function suelta(nada, t) {
    if (ui.lleva) { const { uid } = ui.lleva; if (!nada) { if (enTienda(t)) vende(uid); else { const a = destino(); if (a && (a.banco != null || a.f >= 4)) { if (a.banco == null && !enPrepara()) M.avisa('En pleno combate no se toca el tablero'); else G.yo.mueve(uid, a.banco != null ? { banco: a.banco } : { f: a.f, c: a.c }); } } } ui.lleva = null; ui.destino = null; }
    if (ui.objeto != null) { const i = ui.objeto; ui.objeto = null; M.mano(null); if (!nada) { const o = t?.closest?.('[data-k="objeto"]'); if (o && +o.dataset.i !== i) { if (!G.yo.mezcla(i, +o.dataset.i)) { const L = G.yo.objetos, j = +o.dataset.i; [L[i], L[j]] = [L[j], L[i]]; } } else { const d = bajo(); if (d && d.key[0] === 'u' && !ui.mirando) G.yo.equipa(i, d.uid); } } } mueve = null; sucio = true;
  }
  function vende(uid) { const s = G.yo.busca(uid); if (!s) return; if (s.banco == null && !enPrepara()) return void M.avisa('Está peleando: ahora no se vende'); if (ui.ficha?.uid === uid) ui.ficha = null; G.yo.vende(uid); }
  const HAZ = {
    tira: () => !ui.mirando && G.yo.actualiza(), exp: () => !ui.mirando && G.yo.compraExp(), fija: () => G.yo.fija(), carta: (i) => G.yo.compra(i), mira: (i) => mirar(!!i), ayuda: () => { ui.ayuda = !ui.ayuda; }, pestana: (_, e) => M.pestana(e.dataset.i), rlado: (i) => { ui.rlado = i; }, listo: () => { if (enPrepara() && V.t > 2) G.listo(); },
    gesto: (i) => { V.dice(0, GESTOS[i]); S.toca('coge'); ui.rueda = false; M.rueda(false); setTimeout(() => juega && V.dice(1, ['¿Una cajita?', 'Hmpf', '😋'][Math.random() * 3 | 0]), 900); }, otra: () => arranca(), salir: () => vuelve(),
  };
  function mirar(si) { if (si && !enPrepara()) return; suelta(true); ui.mirando = si; ui.ficha = null; S.toca('fija'); }
  const TECLA = {
    d: HAZ.tira, f: HAZ.exp, e: () => { const u = elegida() ?? (ui.ficha && G.yo.busca(ui.ficha.uid) ? ui.ficha.uid : null); if (u != null) { suelta(true); vende(u); } }, w: () => { const u = elegida() ?? ui.ficha?.uid; if (u == null || !G.yo.busca(u)) return; if (!enPrepara()) return void M.avisa('En pleno combate no se toca el tablero'); suelta(true); G.yo.alterna(u); }, q: () => mirar(!ui.mirando), r: () => mirar(!ui.mirando), 1: () => mirar(!ui.mirando), 3: () => mirar(!ui.mirando), ' ': () => mirar(false), 2: () => mirar(false), tab: () => { if (ui.resumen && ui.rlado === 0) ui.resumen = false; else { ui.resumen = !!(G.B || ui.B); ui.rlado = 0; } }, a: () => { if (ui.resumen && ui.rlado === 1) ui.resumen = false; else { ui.resumen = !!(G.B || ui.B); ui.rlado = 1; } },
    t: () => { ui.rueda = !ui.rueda; M.rueda(ui.rueda, Math.max(ancho * .16, Math.min(ancho * .84, raton.x)), Math.max(alto * .22, Math.min(alto * .7, raton.y))); }, enter: () => { if (G.fase === 'fin') vuelve(); else HAZ.listo(); }, h: HAZ.ayuda,
  };
  // ¿es cosa nuestra? los mandos de la página (volumen, cerrar) siguen siendo suyos
  const ajeno = (t) => !t?.closest || (!t.closest('.pj,.pj-jugar') && !!t.closest('button,a,input,select,textarea,label,[role=button],nav')), para = (e) => { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); };
  const situa = (e) => { const r = M.raiz.getBoundingClientRect(); raton.x = e.clientX - r.left; raton.y = e.clientY - r.top; raton.dentro = true; }, objetivo = (e) => document.elementFromPoint(e.clientX, e.clientY) || e.target;
  const OYE = {
    pointerdown(e) {
      if (ajeno(e.target)) return; if (!juega) { if (e.target.closest('.pj-jugar')) para(e); return; } para(e); S.despierta(); situa(e); const t = objetivo(e), k = t.closest('[data-k]'); if (e.button === 2) { boton2(t); return; } if (e.button) return; if (ui.rueda && !k) { ui.rueda = false; M.rueda(false); }
      if (k?.dataset.k === 'objeto' && !ui.mirando) { ui.objeto = +k.dataset.i; const x = G.yo.objetos[ui.objeto]; if (!x) ui.objeto = null; else { M.mano(x, raton.x, raton.y); S.toca('coge'); } M.globo(); sucio = true; return; } if (k || t.closest('.pj-ay,.pj-fin,.pj-fi,.pj-t')) return; const d = bajo(); if (puede(d)) { const [x, z] = mano(); ui.lleva = { uid: d.uid, x: d.x, z: d.z, dx: d.x - x, dz: d.z - z }; mueve = { x: raton.x, y: raton.y, ha: false }; S.toca('coge'); sucio = true; } else { ui.ficha = d ? { uid: d.uid } : null; sucio = true; if (!d && e.pointerType !== 'mouse') anda(); }
    },
    pointermove(e) { if (!juega) return; if (ajeno(e.target)) { raton.dentro = false; return; } situa(e); e.stopImmediatePropagation(); if (ui.lleva) { const [x, z] = mano(); ui.lleva.x = x + ui.lleva.dx * .6; ui.lleva.z = z + ui.lleva.dz * .6; if (Math.hypot(raton.x - mueve.x, raton.y - mueve.y) > 6) mueve.ha = true; M.tienda.querySelector('.pj-ve')?.classList.toggle('ya', enTienda(objetivo(e))); } if (ui.objeto != null) M.mano(G.yo.objetos[ui.objeto], raton.x, raton.y); const t = objetivo(e).closest?.('[data-t]'); if (ui.lleva || ui.objeto != null || !t) M.globo(); else M.globo(t.dataset.t, t.dataset.i, G, ui, raton.x, raton.y); },
    pointerup(e) { if (ajeno(e.target)) return; if (!juega) return; para(e); situa(e); if (e.button) return; const t = objetivo(e); if (ui.lleva && !mueve?.ha) { ui.ficha = ui.ficha?.uid === ui.lleva.uid ? null : { uid: ui.lleva.uid }; suelta(true); return; } if (ui.lleva || ui.objeto != null) { suelta(false, t); return; } const k = t.closest('[data-k]'); if (k && HAZ[k.dataset.k]) { sucio = true; HAZ[k.dataset.k](+k.dataset.i, k); } },
    // un botón de la página que se quedó con el foco se pulsaría solo con el espacio o Intro (detail 0): también se para
    click(e) { if (juega && !e.detail) return para(e); if (ajeno(e.target)) return; if (juega) return para(e); if (e.target.closest('.pj-jugar')) { para(e); pide(); } }, dblclick(e) { if (juega && !ajeno(e.target)) para(e); }, contextmenu(e) { if (juega && !ajeno(e.target)) para(e); }, pointercancel() { if (juega) suelta(true); },
    keydown(e) {
      if (e.key === 'Escape' || e.ctrlKey || e.metaKey || e.altKey) return; if (!juega) { if (visto && e.key === 'Enter') { para(e); pide(); } return; } if (/^(input|textarea|select)$/i.test(e.target?.tagName || '')) return; if (/^F\d+$/.test(e.key)) return; para(e); if (e.repeat) return; const k = e.key.toLowerCase(); if (ui.ayuda && k !== 'h') { ui.ayuda = false; sucio = true; return; } if (G.fase === 'fin' && k !== 'enter') return; sucio = true; TECLA[k]?.();
    }, keyup(e) { if (juega && e.key !== 'Escape' && !e.ctrlKey && !e.metaKey) para(e); },
  };
  function anda() { const [x, z] = mano(); V.vete(x, z); } function boton2(t) { if (t.closest('.pj-ay,.pj-fin,.pj-fi,.pj-t')) return; const d = bajo(); sucio = true; if (d) ui.ficha = ui.ficha?.uid === d.uid ? null : { uid: d.uid }; else { ui.ficha = null; if (!ui.mirando) anda(); } }
  let oyendo = false; const escucha = (si) => { if (si === oyendo) return; oyendo = si; for (const k in OYE) (si ? addEventListener : removeEventListener)(k, OYE[k], { capture: true, passive: false }); };

  // ---- entrar y salir ----
  const muestra = (si) => { if (si === visto) return; visto = si; M.boton.hidden = !si; escucha(si || juega); };
  function pide() { muestra(false); pausa(); }
  function arranca() { suelta(true); Object.assign(ui, { mirando: false, resumen: false, ficha: null, ayuda: false, rueda: false, B: null, sobre: null }); M.rueda(false); G = new Partida({ semilla: 1 + Math.floor(Math.random() * 1e9), aviso, ventaja }); espera = 2.6; pasea = 3; ensena = 0; tic = 0; V.mio.dice = V.suyo.dice = null; V.abre(); M.abre(); S.toca('lanza'); S.musica('calma'); sucio = true; }
  // se sale al soltar el ratón o al pulsar Intro: el clic y las repeticiones de esa misma pulsación llegarían a la página, que cerraría la animación
  function traga() {
    const TIPOS = ['pointerdown', 'click', 'keydown', 'keyup'], fuera = () => { for (const k of TIPOS) removeEventListener(k, oye, true); };
    function oye(e) { if (e.key === 'Escape' || e.type === 'pointerdown' || (e.type === 'keydown' && !e.repeat)) return fuera(); para(e); if (e.type !== 'keydown') fuera(); }
    for (const k of TIPOS) addEventListener(k, oye, true);
  }
  function vuelve() { const u = G.fase !== 'fin' ? null : G.ganador === 0 ? VUELTA.gana : VUELTA.pierde, f = sal; para_(); traga(); f?.(u ?? T.partida.combate); }
  function para_() { juega = false; suelta(true); S.calla(); M.fuera(); V.root.visible = false; J.vacia(); escucha(false); visto = false; G = null; }
  const PISTAS = [[() => !G.yo.todas.length, 'Compra piezas en la tienda: haz clic en una carta'], [() => !G.yo.mesa.size, 'Arrástralas del banquillo al tablero'], [() => G.yo.mesa.size < G.yo.cabe && G.yo.banco.some(Boolean), () => `Te caben ${G.yo.cabe}: coloca más, o pasa el ratón por encima y pulsa W`], [() => G.yo.objetos.length, 'Arrastra los objetos a una pieza: dos componentes se juntan'], [() => true, 'D tira la tienda · F sube de nivel · botón derecho mueve tu ciervo · H ayuda']];

  return {
    root: V.root, get jugando() { return juega; }, BOTON, VUELTA, prueba: { get G() { return G; }, ui, V, M, S },
    /** Enseña el botón cuando toca. Con el tablero ya pasado, lo quita. */
    mira(u) { if (!juega) muestra(u >= BOTON[0] && u < BOTON[1]); },
    listo: () => M.prepara(),
    /** Compila lo suyo poco a poco, para que entrar no dé un tirón. */
    async calienta() { const v = V.root.visible; await E.calienta(V.root, { tope: 20000 }); V.root.visible = v && juega; },
    empieza({ sal: s }) { sal = s; juega = true; muestra(false); escucha(true); document.activeElement?.blur?.(); V.root.visible = true; if (Tb.marca?.raiz) Tb.marca.raiz.hidden = true; S.despierta(); arranca(); },
    paso(dt) {
      if (Tb.marca?.raiz) Tb.marca.raiz.hidden = true; V.root.visible = J.root.visible = true; dt = Math.min(.1, dt || 0); if (espera > 0) espera -= dt; else if (!ui.ayuda) G.avanza(dt); S.paso(); if (!juega) return V.real;
      const d = ui.lleva ? null : bajo(); ui.sobre = d?.uid ?? null; ui.destino = destino(); if (!ui.lleva && raton.dentro) document.documentElement.style.cursor = puede(d) ? 'grab' : ''; if (enPrepara() && G.queda < 5 && Math.ceil(G.queda) !== tic) { tic = Math.ceil(G.queda); if (tic) S.toca('tic'); }
      if (pasea > 0 && (pasea -= dt) <= 0 && Math.hypot(V.mio.ax, V.mio.az - 2.2) < .1) V.vete(9.4, 3.2);
      if ((gesto -= dt) < 0) { gesto = 9 + Math.random() * 14; if (ui.mirando) V.dice(1, ['Dos cajas, tres euros', '¿Te gusta mi horno?'][Math.random() * 2 | 0]); }
      V.paso(dt, G, ui); const c = V.real; for (let j = 0; j < 3; j++) { c.pos[j] = V.cam.pos[j]; c.target[j] = V.cam.target[j]; } const y = (Tb.centro?.[1] ?? 0) + 60; c.pos[1] += y; c.target[1] += y; c.fov = V.cam.fov; J.corta(); J.planta(c, V.cam, 1); return c;
    },
    /** Lo de encima: barras, números y marcadores. */
    despues(dt = 1 / 60) { if (!juega || !G) return; const r = M.raiz.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * k), h = Math.round(r.height * k); ancho = r.width; alto = r.height; if (M.lienzo.width !== w || M.lienzo.height !== h) { M.lienzo.width = w; M.lienzo.height = h; } g.setTransform(1, 0, 0, 1, 0, 0); V.dibuja(g, w, h, G, ui); M.paso(G, ui, dt, sucio); sucio = false; if (G.n < 1 && enPrepara() && espera <= 0) { const p = PISTAS.find(([si]) => si()); M.pista(typeof p[1] === 'function' ? p[1]() : p[1]); } else M.pista(''); },
    limpia() { document.documentElement.style.cursor = ''; if (juega) para_(); else muestra(false); }, quita() { this.limpia(); M.quita(); S.quita(); },
  };
}
