// Página de pruebas de los memes: monta la película una vez y fotografía los instantes que se le pidan de cada escena. La maneja memes.mjs.
import { crearPelicula } from '../pelicula.js';
import { COUNTRIES } from '../people/countries.js';
import '../hud/hud.css';
import { SECRETOS } from '../secretos/index.js';      // vale para cualquier escena secreta, no solo los memes
const A = window.ARGS;
const run = async () => {
  const c = document.getElementById('c'), [w, h] = A.size; c.style.width = w + 'px'; c.style.height = h + 'px'; const NN = ['Joan', 'Lucas', 'Pau', 'Marc', 'Jorge', 'Dani', 'Carlos', 'Sergio', 'Marta', 'Iker', 'Laia', 'Nico'], [nt, np] = (A.teams || '2x5').split('x').map(Number); let k = 0;
  const all = Array.from({ length: nt }, (_, i) => ({ name: COUNTRIES[i % COUNTRIES.length].name, members: Array.from({ length: np }, () => ({ name: NN[k++ % NN.length] })) }));
  const M = await crearPelicula({ canvas: c, teams: A.win ? [all[0]] : all, all, win: A.win, quality: A.quality || 'high', preserve: true, size: [w, h, 1] }), { E, S, X } = M, out = [], fx = document.createElement('div'); fx.style.cssText = 'position:absolute;inset:0;overflow:hidden'; document.body.append(fx); window.M = M;
  if (A.limpio) for (const k of ['gags', 'bromas']) if (X[k]?.root) { X[k].root.visible = false; Object.defineProperty(X[k].root, 'visible', { get: () => false, set() {} }); }      // sin las sorpresas de fondo
  const mudo = new Proxy({}, { get: () => () => ({ stop() {}, volume: 1, play: () => Promise.resolve(), pause() {} }) }), ctx = { fx, url: (k) => '/media/' + k, media: (k) => '/media/' + k, audio: () => null, isOpen: () => true, later: (f, ms) => setTimeout(f, ms) };
  const hechas = new Map(); let t0 = A.win ? 7 : 24;
  for (const q of A.fotos) {        // «clave#nº@segundo[/segundo de la película]»
    const [, clave, , nn, seg, , tp] = q.match(/^([a-zñ]+)(#(\w+))?@([\d.]+)(\/([\d.]+))?$/); const u = +seg, t = tp ? +tp : t0, t1 = performance.now(), id = clave + (nn || ''); let e = hechas.get(id);
    if (!e) { const { crear } = await SECRETOS.find((d) => d.teclas.includes(clave)).cargar(); e = await crear({ k: clave, forzar: nn, t, E, M, S, X, ctx, hud: mudo, au: mudo, people: M.gente, equipos: S.teams, win: A.win, wi: M.wi, url: ctx.url }); if (!e) throw new Error('sin escena para ' + q); if (e.root) { E.scene.add(e.root); e.root.visible = false; } hechas.set(id, e); }
    M.paso(t, 1 / 60); if (e.root) e.root.visible = true; if (!e.encima && !e.sinFondo) M.congela('campo'); e.entra?.(t, clave); const dt = 1 / 30, n = Math.max(1, Math.round(u / dt)); let ult;
    for (let i = 0; i <= n; i++) { const x = u * i / n, d = i ? u / n : 0; if (e.encima) M.paso(t + x, d); else if (!e.sinFondo) M.fondo(t + x, d); e.paso(x, d, t + (e.encima ? x : 0)); ult = e.camara?.(x, t + (e.encima ? x : 0)); if (i > n - A.antes) E.frame(t + x); }
    if (ult) Object.assign(E.cam, { roll: 0, focus: 0, aperture: 0 }, ult); E.cam.up = E.cam.up || [0, 1, 0]; E.still(t + u, A.n || 4); const s = E.stats;
    const im = new Image(); im.src = c.toDataURL('image/jpeg', .92); im.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; await im.decode(); c.style.display = 'none'; document.body.prepend(im); console.log(`[memes] ${q} · ${s.draws} dibujos · ${Math.round(s.tris / 1000)}k tri · ${Math.round(performance.now() - t1)} ms`); await new Promise((f) => setTimeout(f, 700)); await window.captura(q); im.remove(); c.style.display = 'block'; e.sal?.(); if (e.root) e.root.visible = false; fx.replaceChildren(); if (!e.encima) M.descongela(); E.cam.up = [0, 1, 0];
  }
  const er = E.gl.getError(); if (er) console.error('error de GL ' + er); return { errors: E.errors };
};
window.RESULT = run().catch((e) => ({ error: String(e && e.stack || e) }));
