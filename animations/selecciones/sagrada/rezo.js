// Una mujer mayor que reza en la nave: el momento de calma de la Sagrada Família. Es una persona inventada; los chistes nunca van con ella.
//   const R = await buildRezo(E, { q });  scene.add(R.root)
//   R.set({ pos, yaw, t, visible })   pos: el suelo bajo sus caderas (el asiento va a 0,45 m) · yaw 0 mira a +Z, Math.PI a -Z · t: 0..23 s (aprieta los dedos hacia el 4 y el 15,5; levanta la cabeza del 18 al 22,5)
//   R.update()   después de set, una vez por fotograma
//   R.manos      [x, y, z] del mundo, centro de las manos, para apuntar la cámara (se actualiza solo)
// Modelo y movimiento: tools/sagrada_rezo.py
import { RUIDO } from '../ana/jinete.js';
import { m4 } from '../engine/math.js';
const U = { pack: new URL('../assets/sagrada-rezo.pack', import.meta.url).href };

const PIEL = `void surf(inout Surface s){ s.albedo=vec3(.60,.40,.31); s.rough=.5; s.sss=.6; }`, TELA = (c) => `void surf(inout Surface s){ s.albedo=vec3(${c}); s.rough=.9; s.sheen=.3; }`;

export async function buildRezo(E, { q = 1 } = {}) {
  const P = await E.pack(U.pack), X = P.extras, root = E.group(), M = {
    manos: E.mat({ name: 'rezo-manos', glsl: RUIDO, surf: PIEL }), cabeza: E.mat({ name: 'rezo-cabeza', glsl: RUIDO, surf: PIEL }), rebeca: E.mat({ name: 'rezo-rebeca', side: 'double', surf: TELA('.10,.13,.20') }), falda: E.mat({ name: 'rezo-falda', side: 'double', surf: TELA('.09,.085,.085') }), piernas: E.mat({ name: 'rezo-piernas', surf: TELA('.20,.14,.11') }),
  };
  const crew = E.crew(P, { count: 1, meshes: Object.keys(M).map((geo) => ({ geo, mat: M[geo] })) }); root.add(crew);
  const pos = [0, 0, 0], manos = [0, 0, 0], est = { pos, yaw: 0, t: 0, visible: true }, W = m4(), [mx, my, mz] = X.manos, sit = { pos, yaw: 0, clip: 'reza', t: 0, clip2: null, blend: 0 };
  const coloca = () => { const c = Math.cos(est.yaw), s = Math.sin(est.yaw); manos[0] = pos[0] + c * mx + s * mz; manos[1] = pos[1] + my; manos[2] = pos[2] - s * mx + c * mz; };
  const R = {
    root, manos, crew, dur: X.dur,
    set(s) { if (s.pos) { pos[0] = s.pos[0]; pos[1] = s.pos[1]; pos[2] = s.pos[2]; } if (s.yaw !== undefined) est.yaw = s.yaw; if (s.t !== undefined) est.t = s.t; if (s.visible !== undefined) root.visible = s.visible; coloca(); sit.yaw = est.yaw; sit.t = Math.min(Math.max(est.t, 0), X.dur - .001); crew.set(0, sit); },
    joint: (n, o = W) => crew.joint(0, n, o), update() { if (root.visible !== false) crew.flush(); },
  };
  R.set({}); return R;
}
