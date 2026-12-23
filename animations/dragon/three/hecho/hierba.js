// Prado de briznas de verdad alrededor de un punto: await no hace falta, son geometría y ya está.
//   hierba(E, W, { centro: [x, z], radio, n })
import * as T from 'three/webgpu';
import * as S from 'three/tsl';
import { azar, ruido } from './datos.js';
import { Luz } from './roca.js';
const { vec3, float, attribute, positionLocal, positionWorld, cameraPosition, normalize, mix, dot, sin } = S;
export function hierba(E, W, { centro: [cx, cz], radio = 26, n = 170000, alto = .15 } = {}) {
  const r = azar(77), A = [], B = [], P = [], I = []; for (let i = 0; i < 4; i++) { const h = i / 3; if (i < 3) P.push(-1, h, 0, 1, h, 0); else P.push(0, 1, 0); } I.push(0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6);
  // más briznas cerca del centro, que es donde está la cámara
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = radio * Math.pow(r(), .62), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, m = ruido(x / 3.1, 2, z / 3.1) * .5 + ruido(x / .8, 7, z / .8) * .35, y = W.D.alto(x, z); if (y < W.D.lago + .5 || r() > .72 + m) continue; A.push(x, y - .015, z, alto * (.55 + r() * .8) * (1 + m * .9)); B.push(r() * 6.283, .25 + r() * .75, r(), .5 + m); }
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); g.setAttribute('bA', new T.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('bB', new T.InstancedBufferAttribute(new Float32Array(B), 4)); g.instanceCount = A.length / 4;
  const m = new T.MeshStandardNodeMaterial({ side: T.DoubleSide }), a = attribute('bA', 'vec4'), b = attribute('bB', 'vec4'), h = positionLocal.y, dir = vec3(S.cos(b.x), 0, sin(b.x)), lado = vec3(dir.z.negate(), 0, dir.x), racha = sin(a.x.mul(.35).add(a.z.mul(.2)).sub(W.t.mul(1.6))).mul(.5).add(sin(W.t.mul(4.1).add(b.z.mul(30))).mul(.25)), dobla = b.y.mul(.75).add(racha.mul(.16));
  const lejos = a.xyz.sub(cameraPosition).length(), ancho = float(.0042).add(lejos.mul(.00035)).mul(h.mul(h).oneMinus().mul(.85).add(.15));   // de lejos, algo más ancha: así no parpadea
  m.positionNode = a.xyz.add(lado.mul(positionLocal.x.mul(ancho))).add(dir.mul(h.mul(h).mul(dobla).mul(a.w))).add(vec3(0, h.mul(a.w).mul(float(1).sub(dobla.mul(dobla).mul(.3).mul(h))), 0));
  const H = h.toVarying(), q = b.toVarying(), N = normalize(vec3(0, 1, 0).add(dir.mul(-.55)).add(lado.mul(positionLocal.x.mul(.5)))).toVarying(), V = normalize(cameraPosition.sub(positionWorld)), nl = dot(normalize(N), W.uSol);
  const verde = mix(mix(vec3(.050, .078, .016), vec3(.115, .130, .036), q.z), vec3(.21, .17, .075), S.smoothstep(.86, 1, q.z).mul(.8)).mul(mix(.8, 1.25, q.w)), c = verde.mul(H.mul(.75).add(.45)), tapa = H.mul(.75).add(.25);
  m.colorNode = S.vec4(1); m.normalNode = S.transformDirection(normalize(N), S.cameraViewMatrix); m.receivedShadowNode = W.sombra(W.da(positionWorld)); m.setupLightingModel = () => new Luz((sol) => sol.mul(c).mul(tapa).mul(nl.clamp(0, 1).mul(.9).add(dot(V.negate(), W.uSol).clamp(0, 1).pow(3).mul(vec3(1.5, 1.5, .5)))), () => c.mul(vec3(.62, .80, 1.15)).mul(1.7).mul(tapa));
  const M = new T.Mesh(g, m); M.frustumCulled = false; M.receiveShadow = true; M.layers.set(1); E.add(M); return g.instanceCount * 5;
}
