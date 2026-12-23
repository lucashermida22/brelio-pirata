// El pulso visto desde tus ojos: la mesa, el brazo de Mati y el tuyo. Usa el motor y el Mati de escena.js.
import { creaMati, POSES } from '../../animations/selecciones/sagrada/mati3d.js';
import { cylinder, torus, merge, at } from '../../animations/selecciones/engine/shapes.js';
import { lerp, smooth, sub, cross, norm, len } from '../../animations/selecciones/engine/math.js';

const X = [1, 0, 0], Y = [0, 1, 0], ALTO = 1.13, D = .60, LARGO = .37;      // alto de la mesa, distancia de cada cuerpo al centro y del codo al puño
// la postura es la misma para los dos: `est` dice de quién es el cuerpo que se está colocando
const est = { palma: [0, 0, 0], arriba: Y, cara: X, codo: [-.35, -1, -.05], t: 0, tu: false, falta: 0 };
POSES.pulso = { f(P) {
  const { palma: m, t } = est, tem = .006 * Math.sin(t * 53); P.clip('idle', 0);
  P.gira('Spine', X, est.tu ? -.06 : .12).gira('Spine1', X, est.tu ? -.06 : .21).gira('Spine1', Y, .16 + tem * 2).gira('Head', X, -.16 + tem).gira('Head', Y, est.tu ? 0 : -.30);
  P.alcanza('L', [.40, ALTO + .06, .34], [1, -.5, -.6]); P.palma('L', [-.5, -.1, 1], [0, -1, 0]); P.puño('L', 1, [.25, .3, .3, .35], .3);
  // la muñeca se corrige hasta que el centro de la palma cae donde toca: así las dos manos se agarran en el mismo punto
  let w = m.map((v, i) => v - est.arriba[i] * .08);
  for (let i = 0; i < 3; i++) { P.alcanza('R', w, est.codo); P.palma('R', est.arriba, est.cara); const c = centro(P), e = sub(m, c); if (i < 2) w = w.map((v, j) => v + e[j]); else est.falta = len(e); }
  P.puño('R', 1, [.70, .74, .78, .82], .85);
} };

// centro de la palma derecha a mitad de postura (el mismo punto que M.palma)
const centro = (P) => { const w = P.pos('R Hand'), a = P.pos('R Finger2'), n = norm(cross(norm(sub(a, w)), sub(P.pos('R Finger1'), P.pos('R Finger4')))); return w.map((v, i) => v * .25 + a[i] * .75 - n[i] * .02); };

export async function creaMesa(E, G) {
  const Tu = await creaMati(E); Tu.paleta('cian'); Tu.muleta(null); Tu.careta(0);
  const madera = E.mat({ name: 'pulso mesa', unlit: true, side: 'double', cast: false, uniforms: { uRota: 0 }, surf: `void surf(inout Surface s){ vec3 N=normalize(vN); vec2 p=vWP.xz; float arriba=step(.7,N.y),tabla=abs(fract(p.x*5.2)-.5),veta=step(.80,fract(p.x*23.+.35*sin(p.y*9.+floor(p.x*5.2)*4.))); vec3 c=mix(vec3(.62,.24,.075),vec3(.40,.12,.035),veta*.7); c=mix(c,vec3(.02,.005,.03),smoothstep(.47,.485,tabla)*arriba); c=mix(mix(vec3(.30,.09,.06),vec3(.62,.25,.09),step(.35,dot(N,normalize(vec3(-.5,.4,.7))))),c,arriba);
 vec2 q=p+vec2(.36,0.); float a=atan(q.y,q.x),r=length(q),z=abs(fract(a*1.75+.18*sin(r*38.))-.5); c=mix(c,vec3(.01,0.,.02),arriba*step(r,uRota*.42)*step(z,.05+.03/(r*14.+.4))); s.albedo=c; }` });
  const tinta = E.mat({ name: 'pulso tinta', unlit: true, side: 'back', cast: false, vert: 'void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ P+=N*.007; }', surf: 'void surf(inout Surface s){ s.albedo=vec3(.008,.003,.012); }' });
  const geo = E.geo(merge([at(cylinder(.56, .56, .05, 48), 0, ALTO - .025, 0), at(cylinder(.34, .38, .9, 32), 0, ALTO - .50, 0), at(torus(.385, .018, 40, 8), 0, ALTO - .22, 0), at(torus(.385, .018, 40, 8), 0, ALTO - .75, 0)]));
  const mesa = E.group(); mesa.add(E.obj({ geo, mat: madera }), E.obj({ geo, mat: tinta })); E.scene.add(mesa, Tu.root); mesa.visible = false; Tu.set({ visible: false });
  let ang = 0; const falta = [0, 0];

  // coloca un cuerpo con la palma en un punto del mundo; yaw 0 (Mati, al fondo) o π (tú). El cuerpo se va detrás del brazo, como en un pulso de verdad
  function cuerpo(M, tu, p, u, s, t) {
    const v = tu ? -1 : 1, pos = tu ? [-.13 + p[0], 0, D] : [.09 + p[0] * .85, 0, -D]; est.palma = [(p[0] - pos[0]) * v, p[1], (p[2] - pos[2]) * v];
    est.arriba = norm([u[0] * v, u[1], .62]); est.cara = [s[0], tu ? -s[1] : s[1], .12]; est.t = t; est.tu = tu; M.set({ pos, yaw: tu ? Math.PI : 0, scale: 1, visible: true }); M.pose('pulso', 1, t); M.muleta(null); falta[tu ? 1 : 0] = est.falta;
  }
  return {
    falta,       // a cuánto se queda cada palma de su sitio (Mati, tú), para las pruebas
    esconde() { mesa.visible = false; Tu.set({ visible: false }); },
    // j: { x (de −1, perdido, a 1, ganado), golpe, gana, tf, bis (la revancha) }
    cuadro(t, dt, j) {
      mesa.visible = true; ang = lerp(ang, (j.gana ? 1 : j.x * .86) * 1.28, 1 - Math.exp(-dt * (j.gana ? 26 : 16)));
      const a = ang + .012 * Math.sin(t * 47), u = [-Math.sin(a), Math.cos(a), 0], s = [Math.cos(a), Math.sin(a), 0], C = [u[0] * LARGO, ALTO + .03 + u[1] * LARGO, 0], junto = (k) => C.map((c, i) => c + s[i] * .012 * k);
      cuerpo(G, false, junto(-1), u, s, t); G.careta(0); G.poder(j.bis ? .85 : .35); G.look({ ojos: 0 }); cuerpo(Tu, true, junto(1), u, s, t + 9);
      // cámara: tus ojos, con el peso cargado hacia donde va el brazo
      const c = E.cam, alto = innerWidth < innerHeight, g = j.golpe * .010; c.fov = alto ? 84 : 74; c.near = .04; c.pos = [.02 - .05 * a + g * Math.sin(t * 91), 1.76 + g * Math.sin(t * 77), D - .16]; c.target = [C[0] * (alto ? .8 : .35) + .04, 1.60 - .10 * Math.abs(s[1]) + g, -.35];
      madera.u.uRota = j.gana ? smooth(.03, .14, j.tf) : 0; Tu.flush(c); return { roll: a * .05 };
    },
  };
}
