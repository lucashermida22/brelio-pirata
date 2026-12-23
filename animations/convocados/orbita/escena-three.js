// Escena 8 con three.js (WebGPU). El fondo es orbita.wgsl.js y el guion, acto.js.
//   const M = await crea({ canvas }); M.tam(ancho, alto, densidad); await M.cuadro(s)
import * as T from 'three/webgpu';
import * as S from 'three/tsl';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import * as A from './acto.js';
import * as W from './orbita.wgsl.js';
import * as V from './movimiento.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
const { uniform, positionWorld, cameraPosition, texture, wgslFn, sampler, normalize, vec3, vec4, pass, screenUV, float } = S;
const DIA = new URL('./assets/tierra-dia.webp', import.meta.url).href, LUZ = new URL('./assets/tierra-luz.webp', import.meta.url).href;
const COHETE = new URL('./assets/cohete.glb', import.meta.url).href, LUCAS = new URL('../personajes/glb/lucas-orbita.glb', import.meta.url).href, CARTA = new URL('./assets/carta.glb', import.meta.url).href, MIA = [new URL('./assets/lucas-color.jpg', import.meta.url).href, new URL('./assets/lucas-normal.jpg', import.meta.url).href, new URL('./assets/lucas-orm.jpg', import.meta.url).href];
const foto = async (u) => { const t = new T.Texture(await createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })); t.flipY = false; t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.needsUpdate = true; return t; };

export async function crea({ canvas, avisa = () => {} }) {
  if (!navigator.gpu) throw new Error('este navegador no tiene WebGPU');
  const R = new T.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); await R.init(); R.toneMapping = T.AgXToneMapping; R.toneMappingExposure = 1;
  avisa('Bajando la Tierra…'); const car = new GLTFLoader(), [tD, tL, gC, gK, gL, ...tK] = await Promise.all([foto(DIA), foto(LUZ), car.loadAsync(COHETE), car.loadAsync(CARTA), car.loadAsync(LUCAS), ...MIA.map(foto)]);
  const E = new T.Scene(), cam = new T.PerspectiveCamera(32, 16 / 9, .05, 200), U = { s: uniform(0), px: uniform(.0004), luz: uniform(1) };
  cam.position.set(...A.CAMARA.pos); cam.lookAt(...A.CAMARA.mira);
  const fondo = wgslFn(W.FONDO, [S.wgsl(W.COMUN)]), mF = new T.MeshBasicNodeMaterial({ side: T.BackSide, depthWrite: false, fog: false, toneMapped: false });
  mF.colorNode = fondo(normalize(positionWorld.sub(cameraPosition)), U.s, U.px, texture(tD), texture(tL), sampler(texture(tD)));
  const cie = new T.Mesh(new T.SphereGeometry(90, 32, 16), mF); cie.renderOrder = -1; cie.frustumCulled = false; E.add(cie);
  // ambiente: la propia Tierra, para que el metal la refleje
  const Ea = new T.Scene(), cA = cie.clone(); Ea.add(cA); const gen = new T.PMREMGenerator(R), amb = gen.fromScene(Ea, .02, .1, 200); E.environment = amb.texture; E.environmentIntensity = 1.6;
  const L = {}; gC.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.name === 'foco') { o.castShadow = false; L.vidrio = o.material; } if (o.material.map) for (const t of [o.material.map, o.material.normalMap, o.material.roughnessMap]) t.anisotropy = 8; } }); E.add(gC.scene);
  const nodo = Object.fromEntries(Object.keys(V.nodos(0)).map((k) => [k, gC.scene.getObjectByName(k)]));
  tK[0].colorSpace = T.SRGBColorSpace; const kar = gK.scene; let mk; kar.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (o.material.name === 'frente') { Object.assign(o.material, { map: tK[0], normalMap: tK[1], roughnessMap: tK[2], metalnessMap: tK[2], aoMap: tK[2] }); } o.material.emissive = new T.Color(1, .62, .18); o.material.emissiveMap = o.material.map; o.material.emissiveIntensity = .35; (mk ??= []).push(o); } }); E.add(kar);
  // luces: el sol de atrás, el foco de obra y el brillo de la carta
  const sol = new T.DirectionalLight(new T.Color(1, .72, .42), 7); sol.position.set(...A.SOL).multiplyScalar(12); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 4, far: 20 }); sol.shadow.bias = -.0004; sol.shadow.normalBias = .006; E.add(sol, sol.target);
  const foco = new T.SpotLight(new T.Color(1, .95, .86), 22, 7, .95, .7, 2); foco.position.set(-.72, 1.0, .92); foco.target.position.set(.1, .05, .1); foco.castShadow = true; foco.shadow.mapSize.set(1024, 1024); foco.shadow.camera.near = .12; foco.shadow.bias = -.0006; foco.shadow.normalBias = .004; E.add(foco, foco.target);
  const relleno = new T.DirectionalLight(new T.Color(.62, .74, 1), 1.5); relleno.position.set(-2.2, 1.2, 4); E.add(relleno);
  const oro = new T.PointLight(new T.Color(1, .68, .25), 0, 3, 2); E.add(oro);
  const cinta = creaCinta(gC.scene); E.add(cinta.malla); 
  // Lucas: su clip empieza en el mismo segundo 0; el rollo de cinta cuelga de su mano izquierda
  const luc = gL.scene, mez = new T.AnimationMixer(luc); mez.clipAction(gL.animations[0]).play(); mez.setTime(0); E.add(luc); const palma = luc.getObjectByName('palma_L'), pp = new T.Vector3(), pq = new T.Quaternion();
  luc.traverse((o) => { if (!o.isMesh) return; o.frustumCulled = false; const m = o.material, cr = m.name === 'cristal'; o.castShadow = !cr; o.receiveShadow = !cr; if (cr) { m.depthWrite = false; m.color.set(.05, .04, .03); m.roughness = .04; m.metalness = 0; m.opacity = .1; o.renderOrder = 5; } if (m.name === 'careta') { m.emissive = new T.Color(1, 1, 1); m.emissiveMap = m.map; m.emissiveIntensity = .55; } });
  const P = new (T.RenderPipeline || T.PostProcessing)(R), pa = pass(E, cam, { samples: 4 }), im = pa.getTextureNode(); const suma = im.rgb.add(bloom(im, .24, .7, 1.4).rgb), gris = S.luminance(suma); P.outputNode = vec4(S.mix(vec3(gris), suma, 1.28).max(0).div(.18).pow(1.14).mul(.18).mul(U.luz), 1); // un punto más de color y de contraste 
  return {
    R, E, cam, T,
    tam(w, h, d = 1) { R.setPixelRatio(d); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = A.campo(w / h); cam.updateProjectionMatrix(); U.px.value = cam.fov * Math.PI / 180 / (h * d); },
    async cuadro(s) {
      U.s.value = s; U.luz.value = s < A.NEGRO ? 1 : 0; for (const [k, { p, q }] of Object.entries(V.nodos(s))) { nodo[k].position.set(...p); nodo[k].quaternion.set(...q); }
      mez.setTime(s); luc.updateMatrixWorld(true); palma.getWorldPosition(pp); palma.getWorldQuaternion(pq); nodo.Rollo.position.copy(pp); nodo.Rollo.quaternion.copy(pq);
      const c = V.carta(s); kar.visible = c.v > 0; kar.position.set(...c.p); kar.quaternion.set(...c.q); for (const o of mk) if (o.morphTargetInfluences) { o.morphTargetInfluences[0] = c.dobla; o.morphTargetInfluences[1] = c.tuerce; }
      oro.position.set(c.p[0], c.p[1], c.p[2] + .05); oro.intensity = c.v * c.luz * .5; const l = V.luces(s); foco.intensity = 22 * l.foco; L.vidrio.emissiveIntensity = 30 * l.foco; cinta.pon(V.cinta(s, pp.toArray()));
      P.render(); await R.backend.device.queue.onSubmittedWorkDone(); },
  };
}

// Tira de cinta suelta entre dos sitios: V.cinta(s) da el eje, los anchos y la opacidad
function creaCinta(g) {
  let mat; g.traverse((o) => { if (o.isMesh && o.material.name === 'cinta') mat = o.material; });
  const n = V.PASOS, G = new T.BufferGeometry(), P = new Float32Array(n * 6), u = new Float32Array(n * 4), I = []; for (let i = 0; i < n; i++) { u.set([i / n * 3, 0, i / n * 3, 1], i * 4); if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); }
  G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('uv', new T.BufferAttribute(u, 2)); G.setIndex(I); const m = mat.clone(); m.side = T.DoubleSide; const malla = new T.Mesh(G, m); malla.frustumCulled = false; malla.castShadow = malla.receiveShadow = true;
  return { malla, pon(c) { malla.visible = !!c; if (!c) return; P.set(c); G.attributes.position.needsUpdate = true; G.computeVertexNormals(); } };
}
