// Lo que hace especial al Mati 3D cuando se pone serio: se arranca la careta, le sube el poder y sale su Stand, de luz dorada, con torres por corona y una grúa por muleta.
// creaMati llama a anima(E, M, { stand }) al terminar; no hace falta usarlo a mano. Añade a M:
//   M.pose('reveal', 1, t)   con la careta puesta, plantado → se la arranca → poder. Tiempos en REVEAL (s). Mueve él la careta y la subida de poder
//   M.poder(k)               0…1: aura de llamas dibujadas detrás y ojos encendidos. En «reveal» lo pone la pose
//   M.nace(k)                solo el Stand: 0 no está, 1 entero; entre medias se dibuja de los pies a la cabeza con el borde ardiendo
import { m4, mulM, invert, trs, clamp, lerp, smooth, norm } from '../engine/math.js';
import { box, card, cylinder, sphere, torus, lathe, tube, transform, merge } from '../engine/shapes.js';
import { POSES } from './mati3d-poses.js';

const FIN = POSES._fin = { mul: [.04, 1, .05], suelo: true, f() {} };      // hueco por el que pasa la mezcla de «reveal»
export const REVEAL = { coge: [.12, .46], tira: [.62, .76], suelta: .77, poder: [.80, 1.12], sube: [.74, 1.35], fin: 1.6 };
const at = (g, p, r = [0, 0, 0], s = 1) => transform(g, trs(m4(), p, r, s)), TAU = Math.PI * 2;

// una pieza dibujada como él: dos tonos, brillo y contorno de tinta. z: zona de la paleta
function pieza(E, M, geo, z, bounds, grueso = .8) {
  const b = M.mats[0].u, u = { uClaro: b.uClaro, uOscuro: b.uOscuro, uSol: b.uSol, uBrillo: 1, uZ: z, uGrueso: .003 }, g = E.geo(geo), sin = { uClaro: b.uClaro, uOscuro: b.uOscuro, uBrillo: 1, uGrueso: .003 };
  const A = E.mat({ name: 'stand pieza', unlit: true, side: 'double', uniforms: u, surf: `void surf(inout Surface s){ gDir=1.; vec3 N=normalize(vN),V=normalize(uCam-vWP); if(!gl_FrontFacing) N=-N; int z=int(uZ+.5); float d=dot(N,uSol)*.5+.5; vec3 c=mix(uOscuro[z].rgb,uClaro[z].rgb,step(.48,d)); c=mix(c,vec3(1.,.98,.86),step(.80,dot(reflect(-V,N),uSol))); s.albedo=c*uBrillo; }` });
  const B = E.mat({ name: 'stand pieza (tinta)', unlit: true, side: 'back', cast: false, uniforms: sin, vert: `void vert(inout vec3 P,inout vec3 N,inout vec2 uv){ P+=N*uGrueso*${grueso.toFixed(2)}; }`, surf: 'void surf(inout Surface s){ gDir=1.; s.albedo=uClaro[10].rgb*uBrillo; }' });
  M.mats.push(A, B); return [E.obj({ geo: g, mat: A, bounds }), E.obj({ geo: g, mat: B, bounds })];
}
// las torres de la basílica en miniatura, alrededor de la cabeza: cuatro altas, ocho medianas, aro y bolas
function corona() {
  const L = [at(torus(.150, .013, 40, 8), [0, 0, 0], [0, 0, 0], [1, 1.5, 1.12]), at(torus(.153, .007, 40, 6), [0, .042, 0], [0, 0, 0], [1, 1, 1.12])];
  for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU, alta = i % 3 === 1, h = alta ? .30 : .19, r = alta ? .030 : .025, p = [Math.sin(a) * .150, .01, Math.cos(a) * .150 * 1.12], perfil = []; for (let j = 0; j <= 9; j++) { const v = j / 9; perfil.push([r * Math.sqrt(Math.max(0, 1 - v ** 1.7)) + .0035, v * h]); } const inc = [Math.cos(a) * .16, 0, -Math.sin(a) * .16];
    L.push(at(lathe(perfil, 12), p, inc)); const q = [p[0] + Math.sin(a) * h * .16, p[1] + h * .99, p[2] + Math.cos(a) * h * .16]; L.push(at(sphere(alta ? .016 : .012, 10, 8), q)); if (alta) L.push(at(box(.007, .06, .007), [q[0], q[1] + .035, q[2]]), at(box(.036, .007, .007), [q[0], q[1] + .044, q[2]])); }
  return merge(L);
}
// grúa torre que hace de muleta: mástil y brazo de celosía, cabina, contrapeso, cable y gancho. Origen en el puño, la base hacia -Y
function grua() {
  const L = [], C = [], v = (a, b, r = .0042) => L.push(tube([a, b], r, 5)), celosia = (a, b, w, n, eje) => { const e = eje === 'y' ? [[1, 0, 0], [0, 0, 1]] : [[0, 1, 0], [0, 0, 1]], q = (k, s, t) => [0, 1, 2].map((i) => lerp(a[i], b[i], k) + (e[0][i] * s + e[1][i] * t) * w); for (const [s, t] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) v(q(0, s, t), q(1, s, t), .0055); for (let i = 0; i < n; i++) { const k = i / n, l = (i + 1) / n, z = i % 2 ? 1 : -1; for (const s of [1, -1]) { v(q(k, z, s), q(l, -z, s), .0034); v(q(k, s, z), q(l, s, -z), .0034); } } };
  celosia([0, -1.0, 0], [0, .62, 0], .021, 20, 'y'); celosia([-.24, .66, 0], [.86, .66, 0], .019, 16, 'x'); L.push(at(box(.13, .035, .13), [0, -1.035, 0]), at(box(.008, .008, .05), [0, .86, 0]));
  v([0, .64, 0], [0, .87, 0], .007); v([0, .87, 0], [.78, .68, 0], .003); v([0, .87, 0], [-.22, .68, 0], .003); v([.60, .64, 0], [.60, .36, 0], .0028); L.push(at(torus(.024, .007, 18, 6), [.60, .335, 0], [Math.PI / 2, 0, 0]));
  C.push(at(box(.09, .11, .07), [-.20, .60, 0]), at(box(.066, .075, .066), [.045, .60, .035]), at(box(.05, .035, .05), [.60, .63, 0]), at(cylinder(.027, .027, .17, 12), [0, 0, 0])); return [merge(L), merge(C)];
}
const LLAMA = `float cresta(vec2 p){ float n=noise(p)*2.-1.; return 1.-sqrt(abs(n)); }
void surf(inout Surface s){ gDir=1.; float t=floor(uTime*15.)/15.; vec2 p=vec2(vUV.x*2.-1.,1.-vUV.y); float y=p.y,sx=p.x+.10*y*(noise(vec2(y*3.-t*2.6,1.))-.5),x=abs(sx);
 float w=.52*pow(max(0.,sin(3.14159*clamp(y*.72+.20,0.,1.))),.6)*(1.-.30*y);
 float a=cresta(vec2(sx*3.4+4.,y*1.5-t*2.4)),b=cresta(vec2(sx*7.5+9.,y*2.8-t*4.3)),n=a*.62+b*.38;      // lenguas en punta, estiradas hacia arriba
 float d=(w-x)*.85+(n-.40)*(.10+.52*y)-smoothstep(.50,1.02,y)*.62; d=min(d,(y-.012-.30*x*x+.05*(b-.5))*1.5); d-=(1.-uPoder)*.9; float e=fwidth(d)+.002;
 vec3 c=uTinta; c=mix(c,uC1,smoothstep(.016-e,.016+e,d)); c=mix(c,uC2,smoothstep(.085-e,.085+e,d)); c=mix(c,uC3,smoothstep(.19-e,.19+e,d)); s.albedo=c*uBrillo; s.alpha=smoothstep(-e,e,d)*mix(.97,.86,smoothstep(.1,.3,d)); }`;

export function anima(E, M, { stand = false } = {}) {
  const PK = M.PK, X = M.crew.pose(0), I = PK.skel.index, B = PK.skel.bind, root = M.root, base = M.pose, sube = M.flush, bind = (n) => B.slice(I[n] * 16, I[n] * 16 + 16), inv = {};
  // de la malla en reposo al hueso ya colocado, en el espacio de root
  M.piel = (n, out = m4()) => mulM(out, M.hueso(n), inv[n] ||= invert(m4(), bind(n)));
  const cuerpo = () => { const w = M.crew.state[0]; return w.matrix || trs(m4(), w.pos, [0, w.yaw, 0], w.scale); }, ojos = PK.geo.lentes.sphere;
  let poder = 0, auto = false; M.poder = (k) => { poder = clamp(k); auto = false; return M; };

  // aura: una tarjeta detrás de él que siempre mira a la cámara
  const u = { uPoder: 0, uBrillo: 1, uTinta: stand ? [.16, .01, .22] : [.05, .0, .10], uC1: stand ? [.72, .05, .42] : [.30, .03, .62], uC2: stand ? [1., .36, .04] : [.92, .10, .42], uC3: stand ? [1., .80, .22] : [1., .74, .12] };
  const aura = E.obj({ geo: E.geo(at(card(3.5, 3.9), [0, 1.80, 0])), order: -1, bounds: [0, 1.8, 0, 2.7], mat: E.mat({ name: 'aura de Mati', unlit: true, blend: 'alpha', side: 'double', cast: false, uniforms: u, surf: LLAMA }) }); aura.visible = false; root.add(aura); M.mats.push(aura.mat);

  let cor = null, nace = 1; const uNace = [0, 1, 1, 0]; M.nace = (k) => { nace = clamp(k); return M; };
  if (stand) {
    for (const o of [...M.mu.children]) { const i = M.mats.indexOf(o.mat); if (i >= 0) M.mats.splice(i, 1); o.remove(); }
    const [ce, ma] = grua(); M.mu.add(...pieza(E, M, ce, 0, [.2, -.1, 0, 1.3], .55), ...pieza(E, M, ma, 4, [.2, -.1, 0, 1.3])); cor = E.group(); cor.add(...pieza(E, M, corona(), 0, [0, .1, 0, .5])); root.add(cor);
    // nace de los pies a la cabeza, y por dentro le corren venas de luz
    for (const m of M.mats) { if (m === aura.mat) continue; m.u.uNace = uNace; m.src.f = m.src.f.replace('void surf(inout Surface s)', 'uniform vec4 uNace;\nvoid surfDe(inout Surface s)').replace('Surface makeSurface(){', `void surf(inout Surface s){ vec3 q=vWP/uNace.y; float h=q.y-uNace.x/uNace.y,k=uNace.z*2.75-.15+.16*(noise(q.xz*9.+uTime*2.)-.5); if(uNace.z<.999&&h>k) discard; surfDe(s);${/^mati3d$/.test(m.name) ? ' float v=noise(vOP*vec3(8.,3.6,8.)-vec3(0.,uTime*.9,0.)),l=smoothstep(.030,.012,abs(v-.5)); s.albedo=mix(s.albedo,vec3(1.,.96,.66)*uBrillo*1.35,l*.75);' : ''} if(uNace.z<.999) s.albedo=mix(s.albedo,vec3(1.,.93,.6)*uBrillo*1.7,smoothstep(.16,.03,k-h)); }\nSurface makeSurface(){`); }
  }

  // --- se arranca la careta ---
  let mano = null, vuela = null; const R = REVEAL, k01 = (r, t) => smooth(r[0], r[1], t);
  const cuerpoEn = (t) => { base('planta', 1, t); const a = k01(R.coge, t), b = clamp((t - R.tira[0]) / (R.tira[1] - R.tira[0])) ** 2, c = 1 - (1 - clamp((t - R.poder[0]) / (R.poder[1] - R.poder[0]))) ** 3; if (a) base('coge', a, t); if (b) base('arranca', b, t); if (c) base('poder', c, t); return c; };
  const local = (m) => mulM(m4(), invert(m4(), cuerpo()), m);
  const reveal = (t) => {
    if (!mano) { cuerpoEn(R.coge[1]); mano = mulM(m4(), invert(m4(), M.hueso('R Hand')), M.caretaPuesta()); cuerpoEn(R.suelta); vuela = local(mulM(m4(), M.hueso('R Hand'), mano)); }
    const c = cuerpoEn(t), a = Math.PI * c, s = Math.sin(a); M.muleta({ mano: 'L', dir: [.04 * (1 - c) + 1.1 * s - .35 * c, Math.cos(a), .05 - .17 * c], suelo: c < .02 });
    if (t < R.coge[1]) M.careta(1); else if (t < R.suelta) M.careta({ matrix: mulM(m4(), M.hueso('R Hand'), mano) }); else if (t < R.suelta + 1.8) { const d = t - R.suelta, G = trs(m4(), [vuela[12] - 2.1 * d, vuela[13] + 3.0 * d - 2.9 * d * d, vuela[14] + .9 * d], [d * 5.5, d * 3, -d * 8], 1), g = vuela.slice(); g[12] = g[13] = g[14] = 0; M.careta({ matrix: mulM(m4(), cuerpo(), mulM(m4(), G, g)) }); } else M.careta(0);
    poder = k01(R.sube, t); auto = true;
  };
  M.pose = (n, k = 1, t = 0) => {
    if (n !== 'reveal') { if (auto) { poder = 0; auto = false; } return base(n, k, t); }
    if (k >= 1) { reveal(t); return M; }
    const de = X.slice(); reveal(t); const a = X.slice(); X.set(de); FIN.f = () => X.set(a); return base('_fin', k, t);        // entra mezclada con lo que hubiera
  };
  M.flush = (cam = E.cam) => {
    sube(cam); const w = cuerpo(), e = Math.hypot(w[4], w[5], w[6]); aura.visible = poder > .01 && nace > .02;
    if (aura.visible) { const f = norm([cam.pos[0] - w[12], 0, cam.pos[2] - w[14]]), r = [f[2], 0, -f[0]], g = aura._m || m4(), q = e * lerp(.8, 1, poder); g.set([r[0] * q, r[1] * q, r[2] * q, 0, 0, q, 0, 0, f[0] * q, 0, f[2] * q, 0, w[12] - f[0] * e * .75, w[13] - .06 * e, w[14] - f[2] * e * .75, 1]); aura.matrix = g; u.uPoder = aura.mat.u.uPoder = poder * nace; }
    if (auto || stand) M.look({ ojos: stand ? 1 : smooth(.15, .7, poder) });
    if (stand) { uNace[0] = w[13]; uNace[1] = e; uNace[2] = nace; cor.matrix = mulM(m4(), M.piel('Head'), trs(m4(), [0, ojos[1] + .108, ojos[2] - .085], [-.10, 0, 0], 1)); }
  };
  return M;
}
