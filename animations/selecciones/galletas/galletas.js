// «ana» / «nana» («jaca» es lo mismo, cortado cuando se la llevan): «No vendemos galletas», para Ana, scout de Jaca. La historia de la Corona de Aragón, su primera versión, está en ana/ana.js con la palabra «corona».
// Aquí solo está la dirección: qué mundo toca y quién manda en cada segundo. El reloj es tiempos.json (con él se mezcla también media/selecciones/galletas.mp3) y cada trozo está en su fichero:
//   foso.js (Jaca, principio y final) · persecucion.js · tablero.js · campamento.js · hilos.js · ronda.js     cada uno devuelve { root, escenas: { nombre(u, v, R) → cámara }, limpia() }
import { clamp } from '../engine/math.js';
import { loadFont } from '../people/kits.js';
import { buildJaca } from '../ana/jaca.js';
import { cargaScout } from './scout.js';
import { buildPoros } from './poro.js';
import { buildAna } from './ana.js';
import { buildFoso } from './foso.js';
import { crearRotulos } from './rotulos.js';
import { G, ES, FIN, FIN_JACA, comidas } from './reloj.js';

export async function crear({ E, S, X, ctx, au, url, solo = null }) {
  const son = url && !solo ? Promise.all(['galletas', 'galletas-jaca'].map((n) => fetch(url(`selecciones/${n}.mp3`)).then((r) => r.blob()).catch(() => null))) : null; loadFont?.();
  const [T, C, Jc] = await Promise.all([cargaScout(E), buildPoros(E), buildJaca(E, { q: 1 })]), N = await buildAna(E, { url, T });
  const F = buildFoso(E, { Jc, N, C, T }), root = E.group(); Jc.root.add(F.root); root.add(Jc.root, N.root); const R = crearRotulos(E, ctx.fx || ctx.stage);

  // ---- mundos: cada uno con su luz, su niebla, su revelado y sus reflejos ----
  const MUNDO = { jaca: { root: Jc.root, look: Jc.look, env: 'galletas-foso', toma() { Jc.update(0); return [Jc.sitio.pos[0], Jc.sitio.pos[1] + 2, Jc.sitio.pos[2]]; } } }, PIEZA = { pregunta: ['jaca', F], ana: ['jaca', F], regala: ['jaca', F], seLaLlevan: ['jaca', F], decima: ['jaca', F], coronita: ['jaca', F] };
  let base = null, mundo = '', reflejos = false;
  const copia = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? [...v] : v])), LUZ = ['lights', 'points', 'halos', 'ambient', 'envSpec', 'envDiff', 'clear', 'shadowFocus'];
  const NEUTRO = { exposure: 1, bloom: .05, streak: .1, vignette: .3, contrast: .16, sat: 1, tint: [1, 1, 1], lift: [0, 0, 0], grain: .015, black: 0, ao: 1, aoRadius: .5 };
  function guarda() { base = { ...Object.fromEntries([...LUZ, 'env'].map((k) => [k, E[k]])), fog: copia(E.fog), post: copia(E.post), near: E.cam.near, far: E.cam.far }; }
  function repon() { for (const k of [...LUZ, 'env']) E[k] = base[k]; Object.assign(E.fog, copia(base.fog)); Object.assign(E.post, copia(base.post)); E.cam.near = base.near; E.cam.far = base.far; }
  function ve(n) { if (n === mundo) return; mundo = n; for (const k in MUNDO) MUNDO[k].root.visible = k === n; const K = MUNDO[n].look; for (const k of LUZ) E[k] = K[k]; Object.assign(E.fog, copia(K.fog)); Object.assign(E.post, copia(base.post), NEUTRO, K.post); E.post.flash[3] = 0; E.setEnv(MUNDO[n].env); }
  const TOMAS = Object.keys(MUNDO).map((n) => () => { ve(n); E.setEnv('studio'); E.captureEnv(MUNDO[n].toma(), MUNDO[n].env); });
  function toma(f) { const v = [N.root, F.root].map((o) => [o, o.visible]); for (const [o] of v) o.visible = false; f(); for (const [o, x] of v) o.visible = x; mundo = ''; }
  function refleja() { if (reflejos) return; reflejos = true; TOMAS.forEach(toma); }
  // ensayo con el partido aún en pantalla: se estrena todo en la tarjeta y se toman los reflejos, uno por fotograma, para que al levantar la cortina no haya parón
  async function ensaya() {
    const sigue = () => !ctx.isOpen || ctx.isOpen(), foto = () => new Promise((r) => { const id = setTimeout(r, 50); requestAnimationFrame(() => { clearTimeout(id); r(); }); });
    root.visible = false; E.scene.add(root); const c = await E.calienta(root, { tope: 12000 }); if (c) console.debug('[selecciones] galletas: ensayo', JSON.stringify(c));
    for (const f of TOMAS) { await foto(); if (!sigue()) return; const v = [...new Set([...E.scene.children, ...Object.values(X), ...Object.values(X.fx || {})].map((o) => o?.root || o).filter((o) => o && 'visible' in o))].map((o) => [o, o.visible]); guarda(); for (const o of E.scene.children) o.visible = o === root; toma(f); repon(); for (const [o, x] of v) o.visible = x; }
    reflejos = true;
  }

  const ORDEN = Object.keys(ES); let trozo = -1, corto = false, pista = null, ojo = null; const p0 = [0, 0, 0], t0 = [0, 0, 0];
  if (!solo) { await Promise.all([Promise.race([son, new Promise((r) => setTimeout(r, 4000))]), ensaya()]); root.remove(); } root.visible = true;
  return {
    root, get dur() { return corto ? FIN_JACA : FIN; }, sinFondo: true, aparte: true, corte: ['ruido', 'tele'],
    entra(t, k) { corto = k === 'jaca'; guarda(); trozo = -1; pista = null; mundo = ''; ojo = null; refleja(); repon(); },
    paso(u, dt) {
      if (!pista && u < (corto ? FIN_JACA : FIN) - 2) pista = au?.music?.(corto ? 'galletas-jaca' : 'galletas', { at: u }) || null;      // la imagen manda: si el fichero llega tarde, entra ya por su segundo
      let i = ORDEN.length - 1; while (i > 0 && u < ES[ORDEN[i]][0]) i--; while (!PIEZA[ORDEN[i]]) i = (i + 1) % ORDEN.length; const id = ORDEN[i], [n, Z] = PIEZA[id]; ve(n); if (i !== trozo) { for (const k in PIEZA) PIEZA[k][1].limpia(); trozo = i; }
      if (n === 'jaca') Jc.update(u); Z.limpia(); R.empieza(); ojo = Z.escenas[id](u, u - ES[id][0], R);
      // un salto de cámara grande es un corte: se tira la historia del suavizado
      const s = Math.hypot(ojo.pos[0] - p0[0], ojo.pos[1] - p0[1], ojo.pos[2] - p0[2]), d = [0, 1, 2].map((k) => ojo.target[k] - ojo.pos[k]), l = Math.hypot(...d), g = (d[0] * t0[0] + d[1] * t0[1] + d[2] * t0[2]) / l; if (g < .97 || s > 3 + 60 * dt) E.cut(); for (let k = 0; k < 3; k++) { p0[k] = ojo.pos[k]; t0[k] = d[k] / l; }
      if (n === 'jaca') { Jc.revela(ojo); E.post.exposure *= F.expo; E.post.contrast *= F.duro; }
      const f = E.post.flash, pam = (t, k, r) => (u > t ? k * Math.exp(-(u - t) * r) : 0); f[0] = 1; f[1] = .95; f[2] = .85; f[3] = clamp(Math.max(pam(G.salta + .2, .25, 9), pam(G.pam, .6, 8), pam(G.pum, 1, 2.2), pam(G.base + 1.3, .9, 3), n === 'jaca' ? F.destello : 0)); E.post.shutter = dt > 0 ? clamp(.0095 / dt, .04, .6) : .5;
      const [cn, cv] = comidas(u), barra = (u >= G.muerde1 && u < 17.5) || (u >= ES.decima[0] && u < G.pum + .1) ? { n: cn, v: cv } : null; R.paso(corto ? Math.min(u, FIN_JACA) : u, { barra });
    },
    camara() { return ojo; },
    sal() { for (const k in PIEZA) PIEZA[k][1].limpia(); R.paso(0, { limpio: true }); mundo = ''; for (const k in MUNDO) MUNDO[k].root.visible = false; repon(); E.post.flash[3] = 0; },
    dispose() { R.fuera(); R.quita(); },
  };
}
