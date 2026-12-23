// Los amigos dentro del valle: cada GLB con su clip, bajo la misma luz, sombra y niebla que la roca y el dragón.
//   plano.actores = [{ url, clip, pos: [x, y, z], giro, talla, quita: ['Stand'], mira: [[t, giro, inclina]],
//     huesos: { Brazo_L: [[t, x, y, z]] }, anda: [[t, x, y, z, giro]] (metros y radianes, desde su sitio), reloj: [[t, segundo del clip]], cosas: [{ en: 'mano_L', caja: [x, y, z], pos, giro, color }] }], en coordenadas del valle; `y` es la altura sobre el suelo
import * as T from 'three/webgpu';
import * as S from 'three/tsl';
import { gesto, postura, curva } from './gesto.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
const { uniform, vec4, vec3, float, texture, attribute, positionWorld, mrt, output } = S;
// relleno: la luz del suelo soleado que devuelve hacia las caras cuando el sol queda detrás
export async function actores(E, W, U, lista, { relleno = .3, nitidez = 0 } = {}) {
  const L = [], matriz = [], act = U.VP.mul(vec4(positionWorld, 1));
  await Promise.all(lista.map(async (a) => {
    const g = await new GLTFLoader().loadAsync(a.url), o = g.scene, clip = T.AnimationClip.findByName(g.animations, a.clip); if (!clip) throw new Error(`Falta el clip «${a.clip}» en ${a.url}`);
    for (const n of a.quita || []) { const q = o.getObjectByName(n); if (q) q.visible = false; }
    for (const c of a.cosas || []) { const h = o.getObjectByName(c.en), m = new T.Mesh(new T.BoxGeometry(...c.caja), new T.MeshStandardMaterial({ color: c.color, roughness: .35 })); m.position.set(...c.pos); m.rotation.set(...(c.giro || [0, 0, 0])); h.add(m); }
    o.position.set(a.pos[0], W.D.alto(a.pos[0], a.pos[2]) + a.pos[1], a.pos[2]); o.rotation.y = a.giro || 0; o.scale.setScalar(a.talla || 1);
    o.traverse((m) => {
      if (!m.isMesh) return; m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; m.layers.enable(2); const viejo = m.material, foto = viejo.name === 'careta', M = new T.MeshStandardNodeMaterial(), v = W.da(positionWorld); T.MeshStandardMaterial.prototype.copy.call(M, viejo);
      for (const t of [M.map, M.normalMap, M.roughnessMap]) if (t) t.anisotropy = 8;
      if (M.map && nitidez) M.colorNode = texture(M.map).bias(nitidez).mul(vec4(M.color.r, M.color.g, M.color.b, 1));
      let base = M.map ? texture(M.map).bias(nitidez).rgb.mul(vec3(M.color.r, M.color.g, M.color.b)) : vec3(M.color.r, M.color.g, M.color.b); if (m.geometry.attributes.color) base = base.mul(attribute('color', 'vec4').rgb);
      M.emissiveNode = base.mul(W.cSol).mul(float(relleno * (foto ? 1.5 : 1)).mul(1 - .6 * viejo.metalness)).mul(1 / Math.PI);
      M.receivedShadowNode = W.sombra(v); M.envMap = E.environment; M.envMapIntensity = 1;
      const MA = uniform(new T.Matrix4()), an = U.VPa.mul(MA).mul(vec4(S.positionPrevious, 1)); matriz.push([m, MA]); M.mrtNode = mrt({ output, velocity: act.xy.div(act.w).sub(an.xy.div(an.w)) }); m.material = M;
    });
    const mez = new T.AnimationMixer(o); mez.clipAction(clip).play(); E.add(o); L.push({ o, mez, cabeza: gesto(o, a.mira || []), pose: postura(o, a.huesos), a, y: a.pos[1] });
  }));
  return { matriz, pon(t) { for (const a of L) { a.cabeza.quita(); a.pose.quita(); a.mez.setTime(a.a.reloj ? curva(a.a.reloj, t, 1) : t);
      if (a.a.anda) { const [x, y, z, g] = [1, 2, 3, 4].map((e) => curva(a.a.anda, t, e)), G = a.a.ejes || 0, X = a.a.pos[0] + x * Math.cos(G) + z * Math.sin(G), Z = a.a.pos[2] - x * Math.sin(G) + z * Math.cos(G); a.o.position.set(X, W.D.alto(X, Z) + a.y + y, Z); a.o.rotation.y = (a.a.giro || 0) + g; }
      a.o.updateMatrixWorld(true); a.pose.pon(t); a.o.updateMatrixWorld(true); a.cabeza.pon(t); a.o.updateMatrixWorld(true); } } };
}
