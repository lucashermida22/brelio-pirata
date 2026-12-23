// Banco de pruebas de la mujer que reza, en su sitio de la nave (x=-2,4 z=13, mirando a -Z), con un banco sencillo. --t es el segundo de su movimiento (0 a 23)
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-sagrada-rezo.js --fn rezo --opts '{"plano":"manos"}' --t 15 --size 1920x1080 --n 6 --out /tmp/r.jpg
// plano: manos, manos2, perfil, frente, lejos; o a mano con "pos", "mira" (relativos a las manos con "rel":1) y "fov"
import { buildDentro } from '../sagrada/dentro.js';
import { buildRezo } from '../sagrada/rezo.js';
import { box, merge, at } from '../engine/shapes.js';
const PLANOS = { manos: [[-.26, .16, -.34], [0, .01, 0], 36], manos2: [[.36, .10, -.22], [0, .0, 0], 34], perfil: [[-2.2, .35, -.9], [0, .02, .2], 36], frente: [[-.6, .30, -2.3], [0, -.02, .15], 36], lejos: [[3, 1.2, -25], [0, .3, 0], 30], cara: [[-.45, .16, -.95], [0, .22, .03], 28] };
export async function rezo(E, o = {}) {
  const N = o.sola ? null : await buildDentro(E, { q: E.hi ? 1 : .45 }), R = await buildRezo(E, { q: E.hi ? 1 : .45 }), g = E.group(); g.add(R.root);
  g.add(E.obj({ geo: E.geo(merge([at(box(2.6, .04, .42), 0, .43, .03), at(box(2.6, .5, .035), 0, .72, .27), at(box(.05, .45, .42), -1.25, .2, .03), at(box(.05, .45, .42), 1.25, .2, .03), at(box(2.6, .05, .16), 0, .70, -.62), at(box(2.6, .5, .03), 0, .45, -.70)])), mat: E.mat({ name: 'banco de prueba', surf: 'void surf(inout Surface s){ float v=noise(vOP*vec3(3.,60.,60.)); s.albedo=mix(vec3(.16,.08,.035),vec3(.26,.14,.065),v); s.rough=.45; s.clear=.2; }' }), pos: [-2.4, 0, 13] }));
  if (N) { await N.listo; const L = N.look; g.add(N.root); Object.assign(E, { lights: L.lights, points: L.points, halos: L.halos, ambient: L.ambient, envSpec: L.envSpec, envDiff: L.envDiff, clear: L.clear, shadowFocus: L.shadowFocus }); E.fog = L.fog; Object.assign(E.post, L.post, o.post || {}); }
  E.scene.add(g); let foto = false; const still = E.still;
  E.still = (t, n) => { if (N) { N.feria(0); N.rompe(0); N.update(t); if (!foto) { foto = true; E.setEnv('studio'); E.captureEnv(N.captura, 'nave'); E.setEnv('nave'); } } R.set({ pos: [-2.4, 0, 13], yaw: Math.PI, t }); R.update(); const p = PLANOS[o.plano || 'manos'], m = R.manos, rel = (v) => [m[0] + v[0], m[1] + v[1], m[2] + v[2]], a = o.pos ? (o.rel ? [rel(o.pos), rel(o.mira), o.fov || 40] : [o.pos, o.mira, o.fov || 40]) : [rel(p[0]), rel(p[1]), p[2]]; Object.assign(E.cam, { pos: a[0], target: a[1], fov: a[2], near: .05, far: 400, roll: 0, up: [0, 1, 0], focus: o.foco ?? 0, aperture: o.aperture ?? 0 }); still(t, n); };
  return { root: g, update() {} };
}
