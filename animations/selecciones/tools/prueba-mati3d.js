// Banco de pruebas del Mati 3D. node animations/selecciones/tools/shot.mjs --mod tools/prueba-mati3d.js --fn mati --opts '{"pose":["planta"],"giro":[0,1.57]}' --cam "0,1.2,6>0,1,0@30" --t 0
//   una figura por cada «pose» (o «clip@t») · giro: yaw de cada una · paleta: [..] · dx: separación · fondo: [claro, oscuro] · stand: 1
import { creaMati } from '../sagrada/mati3d.js';
import { sphere, plane } from '../engine/shapes.js';
export async function mati(E, o = {}) {
  const root = E.group(), L = o.pose || ['planta'], F = [], n = L.length, dx = o.dx ?? 1.5, pack = await E.pack(new URL('../assets/players.pack', import.meta.url).href);
  root.add(E.obj({ geo: E.geo(sphere(60, 32, 20)), cull: false, mat: E.mat({ unlit: true, side: 'double', cast: false, uniforms: { uA: o.a || [.80, .62, .30], uB: o.b || [.62, .40, .20] }, surf: `void surf(inout Surface s){ vec3 d=normalize(vWP-vec3(0.,1.,0.)); float a=atan(d.x,-d.z)*14./6.2832; s.albedo=mix(uA,uB,step(.5,fract(a))); if(vWP.y<.0) s.albedo=uB*.6; }` }) }), E.obj({ geo: E.geo(plane(30, 30)), mat: E.mat({ unlit: true, uniforms: { uB: o.b || [.62, .40, .20] }, surf: 'void surf(inout Surface s){ s.albedo=uB*.7; }' }) }));
  for (let i = 0; i < n; i++) { const M = await creaMati(E, { pack, stand: !!o.stand }); if (o.paleta) M.paleta(o.paleta[i % o.paleta.length]); if (o.look) M.look(o.look); root.add(M.root); F.push(M); }
  E.lights = []; E.points = []; E.halos = []; E.fog.density = 0; Object.assign(E.post, { exposure: 1, bloom: .02, streak: 0, vignette: .1, grain: 0, ca: 0 });
  return { root, F, update(t) { F.forEach((M, i) => { const [p, s] = L[i].split('@'); if (o.libre) { M.P.clip('idle', 0); M.muleta(null); } if (s !== undefined) { M.P.clip(p, +s + t); M.muleta(null); } else M.pose(p, 1, t); M.set({ pos: [(i - (n - 1) / 2) * dx, 0, 0], yaw: o.giro ? o.giro[i % o.giro.length] : 0 }); M.flush(); }); } };
}
