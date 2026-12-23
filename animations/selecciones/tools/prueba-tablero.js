// Banco del tablero de TFT de Ana, en el reloj de la escena y con su cámara (sin los marcadores, que son DOM: para eso, tools/ver-tablero.html)
// node animations/selecciones/tools/shot.mjs --mod tools/prueba-tablero.js --fn tablero --t 34.2,36.5,40.8,44 --size 960x540 --n 4 --out /tmp/t.jpg [--quality low]
import { buildLocuras } from '../ana/locuras.js';
import { buildPrologo } from '../ana/prologo.js';
import { cargaScout } from '../galletas/scout.js';
import { buildTablero } from '../galletas/tablero.js';

const CIERVO = new URL('../assets/ciervo.pack', import.meta.url).href;
export async function monta(E, { capa = null, q = 1 } = {}) {
  const [{ buildPaisaje }, { buildAtrezo }, { buildCaballo }, { buildJinete }] = await Promise.all(['paisaje', 'atrezo', 'caballo', 'jinete'].map((k) => import(`../ana/${k}.js`)));
  const P = await buildPaisaje(E, { q }), A = await buildAtrezo(E, { q }), C = await buildCaballo(E), J = await buildJinete(E), L = await buildLocuras(E, { P, A, C, J }), Tb = await buildTablero(E, { P, C, J, L, capa }), root = E.group(); root.add(P.root, C.root, J.root); L.monte.visible = false;
  // dobles: Ana con su ropa y un ciervo liso; en la escena los pone ana.js
  const N = await buildPrologo(E, { url: (f) => '/media/' + f, scout: await cargaScout(E) }), pk = await E.pack(CIERVO), ci = E.crew(pk, { count: 1, meshes: [{ geo: 'macho', mat: E.mat({ name: 'doble-ciervo', surf: 'void surf(inout Surface s){ vec3 p=vOP; float c=smoothstep(.4,.6,vCol.r); s.albedo=mix(mix(vec3(.30,.22,.13),vec3(.17,.10,.055),smoothstep(.70,.95,p.y)),vec3(.30,.22,.14),c)*(.75+.5*noise(p*60.)); s.albedo=mix(s.albedo,vec3(.02),smoothstep(.35,.65,vCol.g)); s.rough=.85; }' }) }] }), gN = E.group(); gN.add(N.root); root.add(gN, ci);
  const K = P.look; E.lights = K.lights; E.points = K.points; E.halos = K.halos; E.ambient = K.ambient; E.envSpec = K.envSpec; E.envDiff = K.envDiff; Object.assign(E.fog, K.fog); E.clear = K.clear; Object.assign(E.post, K.post); E.shadowFocus = K.shadowFocus;
  let foto = false; const pon = (u) => {
    if (!foto) { foto = true; const v = [C.root, J.root, gN, ci].map((o) => [o, o.visible]); for (const [o] of v) o.visible = false; P.cams.cresta(0, 0); E.setEnv('studio'); E.captureEnv(K.capture, 'ana-monte'); E.setEnv('ana-monte'); for (const [o, x] of v) o.visible = x; }
    const c = Tb.paso(u), a = Tb.ana, d = Tb.ciervo; N.calma(u - 34 + 3); gN.visible = a.escala > 0; gN.pos = [...a.pos]; gN.rot = [0, a.yaw, 0]; gN.scale = a.escala * 1.12; gN.dirty = true; ci.visible = d.escala > 0; ci.set(0, { clip: 'mira', t: u, pos: d.pos, yaw: d.yaw, scale: d.escala * .98 }); ci.flush(); Object.assign(E.cam, c); return c;
  };
  return { root, pon, Tb, P, L, C, J, gN, ci };
}
export async function tablero(E, o = {}) {
  const M = await monta(E, o); window.TB = M; const still = E.still; E.still = (t, n) => { M.pon(t); if (o.pos) { const c = M.Tb.centro; Object.assign(E.cam, { pos: o.pos.map((v, i) => v + c[i]), target: o.mira.map((v, i) => v + c[i]), fov: o.fov || 34, focus: 0, aperture: 0 }); } still(t, n); };
  return { root: M.root, update() {} };
}
// las fotos de las cinco cartas de la tienda: --fn cartas --t 0,1,2,3,4 --size 640x400
const FOTO = [[1.6, 1.9, 5.2, -.35, 1.55, 0, 33], [1.0, 1.35, 4.2, -.30, 1.15, 0, 29], [1.7, 2.3, 4.6, -.35, 2.0, .3, 25], [.6, 1.3, 3.5, -.30, 1.25, 0, 32], [1.6, 1.5, 3.2, -.25, .92, 0, 33]];
export async function cartas(E) {
  const M = await monta(E), still = E.still; E.still = (i, n) => { const u = 42.4; M.pon(u); for (const n of M.Tb.nudos) n.o.visible = false; M.Tb.F.forEach((f, j) => { if (j !== i) f.g.visible = false; }); M.C.root.visible = M.J.root.visible = i === 2; M.gN.visible = M.ci.visible = false; if (i !== 4) M.Tb.sillas.visible = false; const o = M.Tb.st[i], c = M.Tb.centro, f = FOTO[i]; Object.assign(E.cam, { pos: [c[0] + o.x + f[0], c[1] + o.y + f[1], c[2] + o.z + f[2]], target: [c[0] + o.x + f[3], c[1] + o.y + f[4], c[2] + o.z + f[5]], fov: f[6], focus: Math.hypot(f[0], f[1] - f[4], f[2]), aperture: .02, roll: 0 }); E.post.vignette = 0; E.post.exposure *= 1.25; still(u, n); };
  return { root: M.root, update() {} };
}
