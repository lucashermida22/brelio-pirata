// El pulso visto desde tus ojos: la mesa, el brazo de Mati y el tuyo. Usa el motor y el Mati de escena.js.
import { creaMati, POSES } from '../../animations/selecciones/sagrada/mati3d.js';
import { cylinder, torus, merge, at } from '../../animations/selecciones/engine/shapes.js';
import { clamp, lerp, smooth, hex, norm } from '../../animations/selecciones/engine/math.js';

const X = [1, 0, 0], Y = [0, 1, 0], ALTO = 1.04, D = .60, LARGO = .37;      // alto de la mesa, distancia de cada cuerpo al centro y del codo al puño
// la postura es la misma para los dos: `est` dice de quién es el cuerpo que se está colocando
const est = { muneca: [0, 0, 0], arriba: Y, cara: X, t: 0, fuerza: 0, mira: 0, gesto: '' };
POSES.pulso = { f(P) {
  const { muneca: m, t, fuerza: f, mira } = est, tem = f * .006 * Math.sin(t * 53); P.clip('idle', 0);
  P.gira('Spine', X, est.tu ? -.06 : .12).gira('Spine1', X, est.tu ? -.06 : .16 + .05 * f).gira('Spine1', Y, .16 + tem * 2).gira('Head', X, -.16 + tem).gira('Head', Y, mira);
  P.alcanza('L', [.40, ALTO + .06, .34], [1, -.5, -.6]); P.palma('L', [-.5, -.1, 1], [0, -1, 0]); P.puño('L', 1, [.25, .3, .3, .35], .3);
  P.alcanza('R', [m[0] + tem, m[1], m[2]], [-.35, -1, -.05]); P.palma('R', est.arriba, est.cara); P.puño('R', 1, [.62, .66, .70, .74], .75);
} };

export async function creaMesa(E, G, { mob }) {
  const Tu = await creaMati(E); Tu.paleta('cian'); Tu.muleta(null); Tu.careta(0);
  const madera = E.mat({ name: 'pulso mesa', unlit: true, side: 'double', cast: false, uniforms: { uRota: 0, uLado: 0 }, surf: `void surf(inout Surface s){ vec3 N=normalize(vN); vec2 p=vWP.xz; float arriba=step(.7,N.y),tabla=abs(fract(p.x*5.2)-.5),veta=step(.80,fract(p.x*23.+.35*sin(p.y*9.+floor(p.x*5.2)*4.))); vec3 c=mix(vec3(.62,.24,.075),vec3(.40,.12,.035),veta*.7); c=mix(c,vec3(.02,.005,.03),smoothstep(.47,.485,tabla)*arriba); c=mix(mix(vec3(.30,.09,.06),vec3(.62,.25,.09),step(.35,dot(N,normalize(vec3(-.5,.4,.7))))),c,arriba);
 vec2 q=p-vec2(uLado*.36,0.); float a=atan(q.y,q.x),r=length(q),z=abs(fract(a*1.75+.18*sin(r*38.))-.5); c=mix(c,vec3(.01,0.,.02),arriba*step(r,uRota*.42)*step(z,.05+.03/(r*14.+.4))); s.albedo=c; }` });
  const tinta = E.mat({ name: 'pulso tinta', unlit: true, side: 'back', cast: false, vert: 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ P+=N*.007; }', surf: 'void surf(inout Surface s){ s.albedo=vec3(.008,.003,.012); }' });
  const geo = E.geo(merge([at(cylinder(.56, .56, .05, 48), 0, ALTO - .025, 0), at(cylinder(.34, .38, .9, 32), 0, ALTO - .50, 0), at(torus(.385, .018, 40, 8), 0, ALTO - .22, 0), at(torus(.385, .018, 40, 8), 0, ALTO - .75, 0)]));
  const mesa = E.group(); mesa.add(E.obj({ geo, mat: madera }), E.obj({ geo, mat: tinta })); E.scene.add(mesa, Tu.root); mesa.visible = false; Tu.set({ visible: false });
  let ang = 0, tiem = 0, gig = 0;

  // coloca un cuerpo con la muñeca en un punto del mundo; yaw 0 (Mati, al fondo) o π (tú)
  function cuerpo(M, tu, w, u, s, z, k, op) {
    const v = tu ? -1 : 1, pos = tu ? [.10, 0, z] : [-.10 * k, op.y, z]; est.muneca = [(w[0] - pos[0]) * v / k, (w[1] - pos[1]) / k, (w[2] - pos[2]) * v / k];
    est.arriba = [u[0] * v, u[1], .30]; est.cara = [s[0] * v * (tu ? -1 : 1), s[1] * (tu ? -1 : 1), .25]; Object.assign(est, op); M.set({ pos, yaw: tu ? Math.PI : 0, scale: k, visible: true }); M.pose('pulso', 1, est.t); M.muleta(null);
  }
  return {
    esconde() { mesa.visible = false; Tu.set({ visible: false }); },
    // j: { x, golpe, asalto, tipo, fin, tf, gigante }
    cuadro(t, dt, j) {
      mesa.visible = true; const meta = j.fin === 'gana' ? 1 : j.fin === 'pierde' ? -1 : j.x * .86; ang = lerp(ang, meta * 1.28, 1 - Math.exp(-dt * (j.fin ? 26 : 16))); tiem = lerp(tiem, j.vivo ? 1 : 0, 1 - Math.exp(-dt * 6)); gig = lerp(gig, j.gigante ? 1 : 0, 1 - Math.exp(-dt * 3));
      const k = 1 + 1.7 * gig, tb = j.tipo === 'tiempo' ? 0 : tiem, a = ang + tb * .012 * Math.sin(t * 47), u = [-Math.sin(a), Math.cos(a), 0], s = [Math.cos(a), Math.sin(a), 0], C = [u[0] * LARGO, ALTO + .03 + u[1] * LARGO, 0];
      const hm = .075 * k, wm = C.map((c, i) => c - u[i] * hm - s[i] * .030 * k + (i === 2 ? -.055 * k : 0)), wt = C.map((c, i) => c - u[i] * .075 + s[i] * .030 + (i === 2 ? .055 : 0));
      const zm = -D * k, ym = -(k - 1) * 1.30; cuerpo(G, false, wm, u, s, zm, k, { t, fuerza: tb, mira: j.mira || 0, y: ym, tu: false }); G.careta(0); G.poder(.35 + .5 * gig); G.look({ ojos: j.tipo === 'tiempo' || j.fin === 'pierde' ? 1 : gig * .6 });
      cuerpo(Tu, true, wt, u, s, D, 1, { t: t + 9, fuerza: tb, mira: 0, y: 0, tu: true });
      // cámara: tus ojos, con el peso cargado hacia donde va el brazo
      const c = E.cam, alto = innerWidth < innerHeight, g = j.golpe * .010; c.fov = alto ? 82 : 68; c.near = .04; c.pos = [.02 - .05 * a + g * Math.sin(t * 91), 1.76 + g * Math.sin(t * 77), D - .16]; c.target = [C[0] * .35, lerp(1.50, 1.72, gig) + g, -.35];
      const roto = j.fin ? smooth(.03, .14, j.tf) : 0; madera.u.uRota = roto; madera.u.uLado = j.fin === 'gana' ? -1 : 1;
      Tu.flush(c); return { roll: a * .05 };
    },
  };
}
