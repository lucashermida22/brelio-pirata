// Pruebas del secreto «lucas» con shot.mjs: --mod tools/prueba-lucas.js --fn film --t 2,8,18 --lights 1  (--opts '{"free":1}' para mandar con --cam)
import { crear } from '../secretos/lucas.js';
export async function film(E, o = {}) {
  const g = E.group(), X = {}, S = o.S, pon = async (k, f, fn, a) => { const m = await import(`../world/${f}.js`); X[k] = await m[fn](E, { q: 1, teams: [], S, ...a }); g.add(X[k].root); };
  await pon('est', 'stadium', 'buildStadium'); X.est.ext.visible = false; if (!o.vacio) { await pon('campo', 'pitch', 'buildPitch'); await pon('publico', 'crowd', 'buildCrowd', { seats: X.est.seats }); }
  const key = [...E.lights], e = await crear({ E, S, X, people: o.people || [], foto: () => null }); g.add(e.root); e.entra(0);
  return { root: g, update(u, dt) { E.lights = key; E.post.flash[3] = 0; e.paso(u, dt, 0); for (const l of key) l.on = S.lights; for (const k in X) X[k].update?.(u, dt, S); if (!o.free) Object.assign(E.cam, { roll: 0, focus: 0, aperture: 0 }, e.camara(u, 0)); } };
}
