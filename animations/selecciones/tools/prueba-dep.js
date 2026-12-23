// Pruebas del huevo «dep» con shot.mjs: --mod tools/prueba-dep.js --fn film --t 1,5,9 (usa las cámaras de la propia pieza; con --opts '{"free":1}' manda --cam)
import { createDep } from '../dep/dep.js';
import { plane } from '../engine/shapes.js';
import { hex } from '../engine/math.js';
export async function film(E, o = {}) {
  let ct = null; try { const M = await import('../people/countries.js'); ct = M.countryByName(o.country || 'España') || M.COUNTRIES[0]; } catch {}
  const g = E.group(); if (o.floor !== false && !o.full) g.add(E.obj({ geo: plane(110, 74, 1, 1), mat: E.mat({ name: 'césped de prueba', roughness: .8, cast: false, surf: 'void surf(inout Surface s){ float st=step(.5,fract(vWP.z/11.)); float n=fbm(vWP.xz*3.)*.6+noise(vWP.xz*90.)*.5; s.albedo=mix(vec3(.018,.055,.010),vec3(.026,.075,.014),st)*(.5+n); s.sheen=.25; s.normal=normalize(s.normal+.5*(vec3(noise(vWP.xz*160.),.5,noise(vWP.xz*160.+31.))-.5)); }' }) }));
  let st = null; if (o.stadium) { const M = await import('../world/stadium.js'); st = await M.buildStadium(E, { teams: [], q: 1 }); g.add(st.root); }
  const mas = []; if (o.full) { const P = await import('../world/pitch.js'), C = await import('../world/crowd.js'), T = [{ name: 'Rojos', country: ct, members: [], led: (ct?.led || ['#c8102e', '#ffc400']).map((c) => hex(c)) }]; for (const m of [await P.buildPitch(E, { q: 1, teams: T }), await C.buildCrowd(E, { seats: st.seats, teams: T, q: 1 })]) { mas.push(m); g.add(m.root); } }
  const D = await createDep(E, { teams: [{ name: 'Rojos', country: ct, members: ['Joan', 'Luca', 'Mati', 'Pau', 'Nil'].map((name) => ({ name })) }], loser: 0, short: !!o.short, stands: o.stands !== false, stadium: st, pitch: mas[0] });
  g.add(D.root); D.enter();
  return { root: g, update(t, dt, S) { D.update(t, dt, S); st?.update(t, dt, S); for (const m of mas) m.update?.(t, dt, S); if (!o.free) { const c = D.camera(t); Object.assign(E.cam, { pos: [...c.pos], target: [...c.target], fov: c.fov, roll: c.roll, focus: c.focus, aperture: c.aperture, near: c.near, up: c.up }); } } };
}
