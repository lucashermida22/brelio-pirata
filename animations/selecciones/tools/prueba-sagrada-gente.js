// Banco de pruebas de Gaudí y el pavo. node animations/selecciones/tools/shot.mjs --mod tools/prueba-sagrada-gente.js --fn gente --opts '{"quien":"gaudi","clips":["espera@.5","salta@.4"]}' --cam "0,1.4,5>0,1,0@40" --t 0
//   cada entrada de «clips» es una figura en fila: clip@segundo · dx: separación · yaw · carteles: [textos] al fondo (cz: su z)
import { buildGente } from '../sagrada/gente.js';
import { sphere, plane } from '../engine/shapes.js';
const TARDE = `void surf(inout Surface s){ vec3 d=normalize(vWP),L=normalize(vec3(-.62,.36,.70)); float h=max(d.y,0.),k=max(dot(d,L),0.); vec3 c=mix(vec3(1.05,.72,.46),vec3(.22,.34,.60),pow(h,.45)); c+=vec3(1.5,.8,.35)*pow(k,6.)*.7+vec3(6.,4.,2.2)*pow(k,220.); if(d.y<0.) c=vec3(.20,.17,.13); s.albedo=c; }`;
export async function gente(E, o = {}) {
  const root = E.group(), L = (o.clips || ['espera@0']).map((c) => c.split('@')), n = L.length, dx = o.dx ?? 1.3, F = [];
  root.add(E.obj({ geo: E.geo(sphere(900, 32, 20)), cull: false, mat: E.mat({ unlit: true, side: 'double', cast: false, surf: TARDE }) }), E.obj({ geo: E.geo(plane(80, 80)), mat: E.mat({ surf: `void surf(inout Surface s){ vec2 q=vWP.xz/vec2(1.2,.6); q.x+=.5*mod(floor(q.y),2.); vec2 f=abs(fract(q)-.5); float j=smoothstep(.488,.496,max(f.x,f.y)); s.albedo=vec3(.42,.35,.26)*(.75+.4*fbm(vWP.xz*3.))*(1.-.5*j); s.rough=.85; }` }) }));
  for (let i = 0; i < n; i++) { const G = await buildGente(E, { q: o.q ?? 1 }); root.add(G.root); F.push(G); }
  (o.carteles || []).forEach((t, i, A) => { const c = F[0].cartel(t); c.root.pos = [(i - (A.length - 1) / 2) * 3.6, 0, o.cz ?? -1.6]; root.add(c.root); });
  const D = [-.62, .50, .70], l = Math.hypot(...D); E.lights = [{ pos: D.map((v) => v / l * 1500), target: [0, 1, 0], color: [3.3, 2.5, 1.6].map((c) => c * 225), angle: 24, soft: .25, size: 12, shadow: true, focus: { c: [0, 1, 0], r: Math.max(2.4, n * dx * .62) }, on: 1 }]; E.points = []; E.halos = []; E.ambient = [.02, .022, .03]; E.envSpec = .9; E.envDiff = 1; E.fog.density = 0; Object.assign(E.post, { exposure: .52, bloom: .05, streak: 0, vignette: .2, contrast: .55, pelicula: 1, grain: .01, contacto: [.12, .8], ...(o.post || {}) });
  const still = E.still; let foto = false; E.still = (t, k) => { if (!foto) { foto = true; for (const G of F) G.root.visible = false; E.setEnv('studio'); E.captureEnv([0, 1.2, 0], 'gente'); E.setEnv('gente'); for (const G of F) G.root.visible = true; } still(t, k); };
  return { root, F, update(t, dt) { F.forEach((G, i) => { const [c, s] = L[i], A = { pos: [(i - (n - 1) / 2) * dx, o.y || 0, 0], yaw: o.yaw || 0, clip: c, t: +(s || 0) + t }; for (const k of ['gaudi', 'pavo']) if (G[k]) G[k].set({ ...A, clip: G[k].dur[c] ? c : Object.keys(G[k].dur)[0], visible: k === (o.quien || 'gaudi') }); G.update(t, dt); }); } };
}
