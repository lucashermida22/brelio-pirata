// Escena de prueba del motor: suelo, bolas de varios materiales, humo y un cartel luminoso.
import { plane, sphere, box, card } from '../engine/shapes.js';
import { mulM } from '../engine/math.js';
export function escena(E) {
  const root = E.group();
  root.add(E.obj({ geo: plane(120, 120, 60, 60), mat: E.mat({ name: 'cesped', color: [.06, .16, .03], roughness: .8, surf: `void surf(inout Surface s){ float f=step(.5,fract(vWP.x/11.)); s.albedo*=mix(.8,1.15,f)*(.7+.6*noise(vWP.xz*40.)); s.sheen=.3; }` }) }));
  for (let i = 0; i < 7; i++) root.add(E.obj({ geo: sphere(.5, 48, 24), pos: [(i - 3) * 1.25, .5, 0], mat: E.mat({ name: 'bola', color: i < 4 ? [.8, .05, .04] : [.95, .75, .35], roughness: [.1, .3, .6, .9, .05, .2, .5][i], metalness: i < 4 ? 0 : 1 }) }));
  root.add(E.obj({ geo: box(3, 1, .1), pos: [0, 2.2, -2], mat: E.mat({ name: 'led', color: [.02, .02, .02], emissive: [4, .3, .2] }) }));
  root.add(E.obj({ geo: box(.4, 1.8, .4), pos: [2, .9, 2], mat: E.mat({ name: 'caja', color: [.7, .7, .7] }) }));
  const N = 24, M = new Float32Array(N * 16), D = new Float32Array(N * 4); for (let i = 0; i < N; i++) { M[i * 16] = M[i * 16 + 5] = M[i * 16 + 10] = 1.2; M[i * 16 + 15] = 1; M[i * 16 + 12] = -4 + i * .2; M[i * 16 + 13] = .6 + (i % 5) * .3; M[i * 16 + 14] = -1 + (i % 3) * .4; D[i * 4] = i; }
  root.add(E.obj({ geo: card(1, 1), instances: M, inst: D, mat: E.mat({ name: 'humo', blend: 'alpha', unlit: true, color: [.3, .32, .36], surf: `void surf(inout Surface s){ vec2 p=vUV*2.-1.; s.alpha=smoothstep(1.,.0,length(p))*.18*fbm(vUV*4.+vInst.x)*soft(.5)*2.; }` }) }));
  const mv = E.obj({ geo: sphere(.3, 24, 12), pos: [0, 1.6, 1], mat: E.mat({ name: 'pelota', color: [.9, .9, .9], roughness: .4 }) }); root.add(mv);
  return { root, update(t) { mv.pos = [Math.sin(t * 3) * 3, 1.6, 1]; mv.dirty = true; } };
}
// Personajes con esqueleto por instancias
export async function banda(E) {
  const P = await E.pack(new URL('./prueba.pack', import.meta.url).href), n = 9, root = E.group();
  const c = E.crew(P, { count: n, meshes: [{ geo: 'body', mat: E.mat({ name: 'cuerpo', color: [1, 1, 1], roughness: .6, surf: `void surf(inout Surface s){ s.albedo=vInst.rgb*(step(.5,fract(vUV.y*8.))*.5+.5); }` }) }] }); root.add(c);
  const hats = []; for (let i = 0; i < n; i++) { const h = E.obj({ geo: sphere(.22, 16, 8), mat: E.mat({ name: 'gorro', color: [.9, .7, .1] }) }); root.add(h); hats.push(h); }
  const m = new Float32Array(16), T = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, .95, 0, 1]);
  return { root, update(t) { for (let i = 0; i < n; i++) { c.set(i, { pos: [(i - 4) * 1.1, 0, i % 2], yaw: i * .7, clip: 'mece', t: t + i * .11, data: [i / n, 1 - i / n, .5, 0], visible: i !== 4 }); c.joint(i, 'b', m); hats[i].matrix = mulM(new Float32Array(16), m, T); hats[i].visible = i !== 4; } c.flush(); } };
}
