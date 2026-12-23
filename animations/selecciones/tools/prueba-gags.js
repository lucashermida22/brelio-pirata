// Pruebas de los espontáneos con shot.mjs: --mod tools/prueba-gags.js --fn gags --t 2,8,9 --opts '{"id":"pato"}' (plano de la realización); {"poses":1} saca el catálogo de movimientos
import { buildGags } from '../world/gags.js';
import { plane } from '../engine/shapes.js';
export async function gags(E, o = {}) {
  const g = E.group(), extra = []; if (o.estadio) { const M = await import('../world/stadium.js'), P = await import('../world/pitch.js'), st = await M.buildStadium(E, { teams: [], q: 1 }), pi = await P.buildPitch(E, { q: 1 }); if (pi.flagCentre) pi.flagCentre.visible = false; g.add(st.root, pi.root); extra.push(st, pi); }
  else g.add(E.obj({ geo: plane(110, 74), mat: E.mat({ name: 'césped de prueba', roughness: .8, cast: false, surf: 'void surf(inout Surface s){ float st=step(.5,fract(vWP.x/11.)); float n=fbm(vWP.xz*3.)*.6+noise(vWP.xz*90.)*.5; s.albedo=mix(vec3(.022,.07,.012),vec3(.032,.095,.017),st)*(.5+n); }' }) }));
  const X = await buildGags(E, {}); g.add(X.root); if (!o.poses) X.trigger(o.id || X.ids[0], 0, { d: o.d || 1, dur: 12 });
  return { root: g, update(t, dt, S) { for (const m of extra) m.update?.(t, dt, S); E.shadowFocus.c = [0, .5, -4]; E.shadowFocus.r = 26; X.update(t, dt, S); const c = !o.libre && X.cam(t); if (c) Object.assign(E.cam, { near: .1, far: 900, roll: 0 }, c); } };
}
