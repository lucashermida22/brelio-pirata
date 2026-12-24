// Una chispa dorada que parece una brasa: el núcleo, su halo y las pavesas que va soltando. Todo sale del segundo del plano.
import * as T from 'three/webgpu';
import * as S from 'three/tsl';
import { azar } from './datos.js';
const { vec3, vec4, float, attribute, uv, cross, normalize, cameraPosition, positionLocal, smoothstep } = S;
export function chispa({ fps, dur, chispa: { pos, visible } }, n = 90) {
  const sitio = (t) => { const x = Math.min(pos.length - 1.001, Math.max(0, t * fps)), i = x | 0; return pos[i].map((v, e) => v + (pos[i + 1][e] - v) * (x - i)); }, seve = (t) => visible.some(([a, b]) => t >= a && t <= b), r = azar(77);
  const E = Array.from({ length: n }, () => [r(), r() - .5, r() - .3, r() - .5]), g = new T.InstancedBufferGeometry(), P = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), L = new T.InstancedBufferAttribute(new Float32Array(n), 1); P.setUsage(T.DynamicDrawUsage); L.setUsage(T.DynamicDrawUsage);
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iP', P); g.setAttribute('iL', L); g.instanceCount = n;
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }), a = attribute('iP', 'vec4'), V = normalize(cameraPosition.sub(a.xyz)), ri = normalize(cross(vec3(0, 1, 0), V)), up = cross(V, ri);
  const w = a.w.mul(cameraPosition.sub(a.xyz).length().div(20).clamp(1, 3));   // de lejos no se encoge del todo: un punto de luz siempre se ve
  m.positionNode = a.xyz.add(ri.mul(positionLocal.x.mul(w))).add(up.mul(positionLocal.y.mul(w))); const d = uv().mul(2).sub(1).length(), nuc = smoothstep(.16, .05, d), halo = smoothstep(1, 0, d).pow(3.2);
  m.colorNode = vec3(1, .80, .38).mul(nuc.mul(60)).add(vec3(1, .42, .09).mul(halo.mul(5))).mul(attribute('iL', 'float').toVarying()); m.opacityNode = float(1);
  const M = new T.Mesh(g, m); M.frustumCulled = false; M.renderOrder = 6; M.layers.set(1);
  return { malla: M, pon(t) {
    const CICLO = 1.1; for (let i = 0; i < n; i++) {
      let p, tam = 0, luz = 0; if (!i) { p = sitio(t); if (seve(t)) { tam = .62; luz = .85 + .15 * Math.sin(t * 31) * Math.sin(t * 17.3); } } else {
        const [f, x, y, z] = E[i], v = CICLO * (.5 + f * .5), ciclo = Math.floor(t / v + f * 9.7), nace = (ciclo - f * 9.7) * v, e = t - nace, u = e / v; p = sitio(Math.max(0, nace)).map((q, k) => q + [x, y, z][k] * (e * 2.4 + .1) + (k === 1 ? .5 * e - .9 * e * e : 0)); if (nace > 0 && seve(nace) && seve(t)) { tam = .12 * (1 - u * .6); luz = (1 - u) ** 1.5 * .8; } }
      P.array.set([...p, tam], i * 4); L.array[i] = luz;
    } P.needsUpdate = L.needsUpdate = true;
  } };
}
