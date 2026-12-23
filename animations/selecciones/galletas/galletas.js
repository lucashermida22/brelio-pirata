// «ana» / «nana» («jaca» es lo mismo, cortado cuando se la llevan): «No vendemos galletas», para Ana, scout de Jaca. La historia de la Corona de Aragón, su primera versión, está en ana/ana.js con la palabra «corona».
// Aquí solo está la dirección: qué mundo toca y quién manda en cada segundo. El reloj es tiempos.json (con él se mezcla también media/selecciones/galletas.mp3) y cada trozo está en su fichero:
//   foso.js (Jaca, el principio) · presentan.js · persecucion.js · tablero.js · campamento.js con acampada.js (la factura, las insignias, la mochila, los hilos, la ronda y la traca final)     cada uno devuelve { root, escenas: { nombre(u, v, R) → cámara }, limpia() }
import { clamp } from '../engine/math.js';
import { loadFont } from '../people/kits.js';
import { buildJaca } from '../ana/jaca.js';
import { cargaScout } from './scout.js';
import { buildPoros } from './poro.js';
import { buildAna } from './ana.js';
import { buildFoso } from './foso.js';
import { buildPaisaje } from '../ana/paisaje.js';
import { buildCaballo } from '../ana/caballo.js';
import { buildJinete } from '../ana/jinete.js';
import { buildLocuras } from '../ana/locuras.js';
import { buildTablero } from './tablero.js';
import { buildPresentan } from './presentan.js';
import { buildPersecucion } from './persecucion.js';
import { buildCampamento } from './campamento.js';
import { buildAcampada } from './acampada.js';
import { crearRotulos } from './rotulos.js';
import { G, ES, FIN, FIN_JACA, comidas } from './reloj.js';

export async function crear({ E, S, X, ctx, au, url, solo = null }) {
  const son = url && !solo ? Promise.all(['galletas', 'galletas-jaca'].map((n) => fetch(url(`selecciones/${n}.mp3`)).then((r) => r.blob()).catch(() => null))) : null; loadFont?.();
  const [T, C, Jc, P, Ca, Ji] = await Promise.all([cargaScout(E), buildPoros(E), buildJaca(E, { q: 1 }), buildPaisaje(E, { q: 1 }), buildCaballo(E), buildJinete(E)]), N = await buildAna(E, { url, T });
  // de las locuras de la historia solo hacen falta los modelos: el castillo, la cabeza, el gnomo y las sillas. La sala donde vivían algunas no se carga
  const L = await buildLocuras(E, { P, A: { root: E.group(), look: { points: [] } }, C: Ca, J: Ji }); L.monte.visible = false;
  const K = await buildCampamento(E, { Jc, scout: T }), A = await buildAcampada(E, { Jc, K, L, Ca, Ji, N, poros: C, url, T }); await E.turno();
  const capa = ctx.fx || ctx.stage, Tb = await buildTablero(E, { P, C: Ca, J: Ji, L, capa }); await E.turno(); const F = buildFoso(E, { Jc, N, C, T }), Pr = buildPresentan(E, { P, C: Ca, J: Ji, L }); await E.turno(); const Pe = buildPersecucion(E, { P, C: Ca, J: Ji, L, Tb, N, poros: C }), rey = E.group(), root = E.group(); rey.add(Ca.root, Ji.root); Jc.root.add(F.root); root.add(Jc.root, K.root, P.root, N.root, rey, A.root); const R = crearRotulos(E, capa);

  // ---- mundos: cada uno con su luz, su niebla, su revelado y sus reflejos ----
  const MUNDO = { jaca: { root: [Jc.root, F.root], look: Jc.look, env: 'galletas-foso', toma() { Jc.update(0); return [Jc.sitio.pos[0], Jc.sitio.pos[1] + 2, Jc.sitio.pos[2]]; } }, campamento: { root: [Jc.root, K.root], look: { ...K.look, points: [...Jc.look.points, ...K.luces, ...A.luces] }, env: 'galletas-campamento', toma() { Jc.update(0); K.camara(ES.mochila[0]); K.pon(ES.mochila[0]); K.root.visible = false; return K.mundo([0, 2.2, 5.5]); } }, monte: { root: [P.root], look: P.look, env: 'galletas-prado', toma() { P.cams.cresta(0, 0); return P.look.capture; } } }, PIEZA = { pregunta: ['jaca', F], ana: ['jaca', F], regala: ['jaca', F], seLaLlevan: ['jaca', F], presentan: ['monte', Pr], persecucion: ['monte', Pe], tablero: ['monte', tablero()], campamento: ['campamento', A], insignias: ['campamento', A], mochila: ['campamento', A], hilos: ['campamento', A], ronda: ['campamento', A], decima: ['campamento', A], traca: ['campamento', A], fin: ['campamento', A] };
  let base = null, mundo = ''; const tomadas = new Set();
  // el tablero ya trae sus cámaras y sus marcadores: aquí solo se colocan Ana y el ciervo en sus casillas
  function tablero() {
    const g = C.gloton(), pose = (a, u) => { if (u < G.sinergia) N.pose('juega', u, { x: Math.sin(u * 2.3), k: 1 }); else N.pose('saludo', u, { k: clamp((u - G.sinergia - .5) / .3) }); N.pon(a.pos, a.yaw, { escala: a.escala * .92, visible: a.escala > 0 }); }; P.root.add(g.root);
    return { limpia() { Pe.limpia(); g.root.visible = false; N.root.visible = false; }, escenas: { tablero(u) { const c = Tb.juego(u, { Pe, N, real }); if (para) return c; Tb.rotula(u); return c; } } };
    function real(u) { const c = Tb.paso(u), d = Tb.ciervo; pose(Tb.ana, u); g.root.visible = d.escala > 0; g.pon({ pos: d.pos, yaw: d.yaw, escala: Math.max(d.escala, .01) * .86, hincha: .13, t: u, panuelo: u > G.sinergia ? 1 : 0, saca: .5 + .5 * Math.sin(u * 2) }); return c; }
  }
  const copia = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? [...v] : v])), LUZ = ['lights', 'points', 'halos', 'ambient', 'envSpec', 'envDiff', 'clear', 'shadowFocus'];
  const NEUTRO = { exposure: 1, bloom: .05, streak: .1, vignette: .3, contrast: .16, sat: 1, tint: [1, 1, 1], lift: [0, 0, 0], grain: .015, black: 0, ao: 1, aoRadius: .5 };
  function guarda() { base = { ...Object.fromEntries([...LUZ, 'env'].map((k) => [k, E[k]])), fog: copia(E.fog), post: copia(E.post), near: E.cam.near, far: E.cam.far }; }
  function repon() { for (const k of [...LUZ, 'env']) E[k] = base[k]; Object.assign(E.fog, copia(base.fog)); Object.assign(E.post, copia(base.post)); E.cam.near = base.near; E.cam.far = base.far; }
  function ve(n) { if (n === mundo) return; mundo = n; for (const k in MUNDO) for (const o of MUNDO[k].root) o.visible = false; for (const o of MUNDO[n].root) o.visible = true; const l = MUNDO[n].look; for (const k of LUZ) E[k] = l[k]; Object.assign(E.fog, copia(l.fog)); Object.assign(E.post, copia(base.post), NEUTRO, l.post); E.post.flash[3] = 0; E.setEnv(MUNDO[n].env); }
  // reflejos de un mundo: se toman una vez, justo antes de entrar en él, con todo lo demás escondido. Cae en un corte, así que el fotograma largo no se ve
  function refleja(n) {
    if (tomadas.has(n)) return; tomadas.add(n); const b = base, dentro = E.scene.children.includes(root), v = [...new Set([...E.scene.children, ...Object.values(X), ...Object.values(X.fx || {}), root, N.root, F.root, rey, A.root].map((o) => o?.root || o).filter((o) => o && 'visible' in o))].map((o) => [o, o.visible]);
    if (!dentro) E.scene.add(root); guarda(); for (const o of E.scene.children) o.visible = o === root; for (const o of [N.root, F.root, rey, A.root]) o.visible = false; ve(n); E.setEnv('studio'); E.captureEnv(MUNDO[n].toma(), MUNDO[n].env); repon(); mundo = ''; base = b; if (!dentro) root.remove(); for (const [o, x] of v) o.visible = x;
  }
  // Ensayo por orden de aparición. Con el partido aún en pantalla se estrena en la tarjeta solo el foso, que llena los primeros 27 s; el monte y el campamento, con la escena ya en marcha y mucho antes de que salgan
  let resto = null;
  async function ensaya() {
    const visto = new Map(), dice = (n, c) => c && console.debug(`[selecciones] galletas: ${n}`, JSON.stringify(c)); root.visible = false;
    dice('ensayo', await E.calienta([Jc.root, N.root], { visto, tope: 12000 })); if (!ctx.isOpen || ctx.isOpen()) refleja('jaca');
    resto = E.calienta([P.root, rey, K.root, A.root], { visto, tope: 40000 }).then((c) => dice('resto', c)).catch((e) => console.warn('[selecciones] galletas: resto', e));
  }

  // ---- la partida jugable ---- se baja y se monta con la escena ya en marcha, muy lejos del tablero; si no llega o falla, la historia sigue igual y no hay botón
  let juego = null, pide = null, para = false, salta = null, cerrada = false;
  function montaJuego() {
    pide ||= (async () => {
      const [{ buildPartida }] = await Promise.all([import('./partida/partida.js'), resto]); if (cerrada) return; const Q = buildPartida(E, { capa, Tb, au, pausa });
      await Q.listo(); if (cerrada) return Q.quita(); if (Q.calienta) await Q.calienta(); if (cerrada) return Q.quita(); juego = Q; if (import.meta.env.DEV) window.__juego = Q;
    })().catch((e) => console.warn('[selecciones] galletas: la partida', e));
  }
  function pausa() { para = true; pista?.stop?.(.4); pista = null; juego.empieza({ sal(u) { para = false; salta = u; } }); }

  const ORDEN = Object.keys(ES); let trozo = -1, corto = false, pista = null, ojo = null; const p0 = [0, 0, 0], t0 = [0, 0, 0];
  if (!solo) { await Promise.all([Promise.race([son, new Promise((r) => setTimeout(r, 4000))]), ensaya()]); } root.visible = true;
  return {
    root, get dur() { return corto ? FIN_JACA : FIN; }, sinFondo: true, aparte: true, corte: ['ruido', 'tele'],
    entra(t, k) { corto = k === 'jaca'; guarda(); trozo = -1; pista = null; mundo = ''; ojo = null; para = false; salta = null; refleja('jaca'); if (!corto) montaJuego(); },
    /** El reloj de la escena: parado mientras se juega; al acabar, salta al segundo que toca. */
    reloj(u, dt) { if (salta !== null) { const s = salta; salta = null; return s; } return para ? u : u + dt; },
    paso(u, dt) {
      N.foto(); Pr.foto(); Pe.foto();
      if (!para && !pista && u < (corto ? FIN_JACA : FIN) - 2) pista = au?.music?.(corto ? 'galletas-jaca' : 'galletas', { at: u }) || null;      // la imagen manda: si el fichero llega tarde, entra ya por su segundo
      let i = ORDEN.length - 1; while (i > 0 && u < ES[ORDEN[i]][0]) i--; while (!PIEZA[ORDEN[i]]) i = (i + 1) % ORDEN.length; const id = ORDEN[i], [n, Z] = PIEZA[id]; if (mundo !== n) refleja(n); ve(n); if (i !== trozo) { for (const k in PIEZA) PIEZA[k][1].limpia(); trozo = i; }
      if (n !== 'monte') Jc.update(u); if (n === 'campamento') K.pon(u); Z.limpia(); R.empieza(); ojo = Z.escenas[id](u, u - ES[id][0], R); if (!corto) juego?.mira(u); if (para) ojo = juego.paso(Math.min(dt, .1));
      // un salto de cámara grande es un corte: se tira la historia del suavizado
      const s = Math.hypot(ojo.pos[0] - p0[0], ojo.pos[1] - p0[1], ojo.pos[2] - p0[2]), d = [0, 1, 2].map((k) => ojo.target[k] - ojo.pos[k]), l = Math.hypot(...d), g = (d[0] * t0[0] + d[1] * t0[1] + d[2] * t0[2]) / l; if (g < .97 || s > 3 + 60 * dt) E.cut(); for (let k = 0; k < 3; k++) { p0[k] = ojo.pos[k]; t0[k] = d[k] / l; }
      if (n === 'jaca') { Jc.revela(ojo); E.post.exposure *= F.expo; E.post.contrast *= F.duro; }
      const f = E.post.flash, pam = (t, k, r) => (u > t ? k * Math.exp(-(u - t) * r) : 0); f[0] = 1; f[1] = .95; f[2] = .85; f[3] = clamp(Math.max(pam(G.salta + .2, .25, 9), pam(G.pam, .6, 8), pam(G.pum, 1, 8), n === 'monte' ? Tb.destello : 0)); E.post.shutter = dt > 0 ? clamp(.004 / dt, .04, .25) : .25;
      const [cn, cv] = comidas(u), barra = (u >= G.muerde1 && u < 17.5) || (u >= G.comidas[0] - .5 && u < G.pum + .1) ? { n: cn, v: cv } : null; R.paso(corto ? Math.min(u, FIN_JACA) : u, { barra });
    },
    camara() { return ojo; },
    encima2d(dt) { if (para) juego.despues(Math.min(dt, .1)); },
    sal() { juego?.limpia(); para = false; for (const k in PIEZA) PIEZA[k][1].limpia(); R.paso(0, { limpio: true }); mundo = ''; for (const k in MUNDO) for (const o of MUNDO[k].root) o.visible = false; repon(); E.post.flash[3] = 0; },
    dispose() { cerrada = true; juego?.quita(); R.fuera(); R.quita(); },
  };
}
