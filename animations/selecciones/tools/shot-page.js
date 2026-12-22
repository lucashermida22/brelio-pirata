// Página de pruebas: monta un módulo (o varios) con luces y cámara y saca fotos fijas. La maneja shot.mjs.
import { createEngine } from '../engine/index.js';
import { nightRig } from '../rig.js';
import { hex } from '../engine/math.js';

const mods = import.meta.glob(['../world/*.js', '../people/*.js', '../dep/*.js', '../hud/*.js', '../*.js', './prueba*.js'], {});
const A = window.ARGS;
const run = async () => {
  const c = document.getElementById('c'), [w, h] = A.size; c.style.width = w + 'px'; c.style.height = h + 'px';
  const E = createEngine(c, { quality: A.quality || 'high', preserve: true, scale: A.scale || 1, maxPixels: 1e8 }); window.E = E; E.resize(w, h, 1);
  E.setEnv(A.env); if (A.lights) nightRig(E, { level: A.lights }); else E.ambient = [.02, .022, .03]; if (A.nofog) E.fog.density = 0;
  const S = { t: 0, cut: '', cam: E.cam, lights: A.lights || 0, hype: A.hype ?? .6, teams: [], led: [hex('#c8102e'), hex('#ffc400'), hex('#75aadb')], win: null, mods: {}, ...(A.S || {}) }, L = [];
  const t0 = performance.now();
  for (const x of A.mods) {
    const [f, fn] = x.split(':'), key = '../' + f.replace(/^\.?\//, ''), k = mods[key] ? key : './' + f.replace(/^tools\//, ''); if (!mods[k]) throw new Error('no existe ' + f + ' · hay: ' + Object.keys(mods).join(' '));
    const M = await mods[k](), g = M[fn || 'default']; if (!g) throw new Error(f + ' no exporta ' + fn); const t1 = performance.now(), r = await g(E, { ...(A.opts || {}), S }); S.mods[fn] = r; console.log(`[foto] ${fn}: ${Math.round(performance.now() - t1)} ms`);
    for (const q of Array.isArray(r) ? r : [r]) { if (!q) continue; if (q.root) E.scene.add(q.root); else if (q.world) E.scene.add(q); if (q.update) L.push(q); }
  }
  if (E.envSetup) E.envSetup();
  Object.assign(E.post, A.post || {}); const out = [];
  for (const cam of A.cams) for (const t of A.t) {
    const [p, r] = cam.split('>'), [q, f = '40'] = r.split('@'); E.cam.pos = p.split(',').map(Number); E.cam.target = q.split(',').map(Number); const [fv, fo, ap] = f.split('/').map(Number); E.cam.fov = fv; E.cam.focus = fo || 0; E.cam.aperture = ap || 0; E.cam.near = A.near || .1;
    const n = A.steps || 1; for (let i = n; i >= 0; i--) { const u = Math.max(0, t - i / 60); S.t = u; for (const m of L) m.update(u, i === n ? 0 : 1 / 60, S); }
    if (A.capture) E.captureEnv(A.capture); if (A.motion) { E.frame(t - 1 / 60); E.frame(t); E.frame(t + 1 / 60); } else E.still(t, A.n || 6);
    out.push(c.toDataURL('image/jpeg', .9));
  }
  const s = E.stats; console.log(`[foto] ${s.draws} dibujos · ${s.shadowDraws} en sombras · ${Math.round(s.tris / 1000)}k triángulos (con sombras) · ${s.programs} programas · ${Math.round(performance.now() - t0)} ms`);
  const e = E.gl.getError(); if (e) console.error('[foto] error de GL ' + e); return { out, errors: E.errors, ms: performance.now() - t0 };
};
// --film "0,2.5,8": fotogramas de la película completa con equipos inventados (--teams 2x5, --win 1)
const film = async () => {
  const { crearPelicula } = await import('../pelicula.js'), { COUNTRIES } = await import('../people/countries.js'), c = document.getElementById('c'), [w, h] = A.size; c.style.width = w + 'px'; c.style.height = h + 'px';
  const NN = ['Joan', 'Lucas', 'Mati', 'Álvaro', 'Pau', 'Marc', 'Jorge', 'Dani', 'Carlos', 'Sergio', 'Marta', 'Iker', 'Laia', 'Nico', 'Hugo', 'Ana', 'Raúl', 'Bruno', 'Víctor', 'Óscar'], [nt, np] = (A.teams || '2x5').split('x').map(Number); let k = 0;
  const all = Array.from({ length: nt }, (_, i) => ({ name: COUNTRIES[i % COUNTRIES.length].name, members: Array.from({ length: np }, () => ({ name: NN[k++ % NN.length] })) }));
  const t0 = performance.now(), M = await crearPelicula({ canvas: c, teams: A.win ? [all[0]] : all, all, win: A.win, larga: A.larga, quality: A.quality || 'high', preserve: true, size: [w, h, 1] }); window.M = M; await M.completa(); if (A.js) new Function('M', 'E', 'X', 'S', A.js)(M, M.E, M.X, M.S); console.log(`[film] montaje ${Math.round(performance.now() - t0)} ms · fin ${M.tEnd.toFixed(1)} s`); const out = [];
  for (const t of A.film) { const t1 = performance.now(); if (A.motion) { M.frame(t - .033, .016); M.frame(t - .016, .016); M.frame(t, .016); } else M.still(t, A.n || 6); const s = M.E.stats; console.log(`[film] t=${t} ${M.S.cut} · ${s.draws}+${s.shadowDraws} dibujos · ${Math.round(s.tris / 1000)}k tri · ${Math.round(performance.now() - t1)} ms`); out.push(c.toDataURL('image/jpeg', .9)); }
  const e = M.E.gl.getError(); if (e) console.error('[film] error de GL ' + e); return { out, errors: M.E.errors };
};
window.RESULT = (A.film ? film() : run()).catch((e) => ({ error: String(e && e.stack || e) }));
