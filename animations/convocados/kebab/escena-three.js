// Escena 9 con three.js (WebGPU). El guion es acto.js; Jordi, ../personajes/glb/jordi-kebab.glb.
//   const M = await crea({ canvas }); M.tam(ancho, alto, densidad); await M.cuadro(s)
import * as T from 'three/webgpu';
import * as S from 'three/tsl';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import * as A from './acto.js';
const { pass, vec3, vec4 } = S;
const PUESTO = new URL('./assets/kebab.glb', import.meta.url).href, CARTA = new URL('./assets/carta.glb', import.meta.url).href, JORDI = new URL('../personajes/glb/jordi-kebab.glb', import.meta.url).href, CIELO = new URL('./assets/playa.hdr', import.meta.url).href, TOSTADA = [new URL('./assets/carta-tostada-color.webp', import.meta.url).href, new URL('./assets/carta-tostada-orm.webp', import.meta.url).href];
const foto = async (u, srgb) => { const t = new T.Texture(await createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none' })); t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };

export async function crea({ canvas, avisa = () => {} }) {
  if (!navigator.gpu) throw new Error('este navegador no tiene WebGPU');
  const R = new T.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); await R.init(); R.toneMapping = T.AgXToneMapping; R.shadowMap.type = T.PCFSoftShadowMap;
  avisa('Encendiendo el asador…'); const car = new GLTFLoader(), [gP, gK, gJ, hdr, tC, tO] = await Promise.all([car.loadAsync(PUESTO), car.loadAsync(CARTA), car.loadAsync(JORDI), new HDRLoader().loadAsync(CIELO), foto(TOSTADA[0], true), foto(TOSTADA[1])]);
  const E = new T.Scene(), cam = new T.PerspectiveCamera(32, 16 / 9, .05, 300); hdr.mapping = T.EquirectangularReflectionMapping; E.environment = hdr; E.environmentIntensity = .34; E.environmentRotation.y = 2.2;
  const sombra = (g, fuera = () => 0) => g.traverse((o) => { if (o.isMesh) { const n = !fuera(o); o.castShadow = o.receiveShadow = n; for (const t of [o.material.map, o.material.normalMap]) if (t) t.anisotropy = 8; } });
  const nodo = {}, luzPropia = { brasa: 9, bombilla: 5 }; sombra(gP.scene, (o) => o.material.name === 'playa' || luzPropia[o.material.name]); gP.scene.traverse((o) => { nodo[o.name] = o; if (!o.isMesh) return; const m = o.material; if (luzPropia[m.name]) m.emissiveIntensity = luzPropia[m.name];
    if (m.name === 'playa') { const b = new T.MeshBasicNodeMaterial({ side: T.DoubleSide }); b.colorNode = S.texture(m.map).rgb.mul(2.1); o.material = b; } if (m.name === 'lona') { m.emissive = new T.Color(1, 1, 1); m.emissiveMap = m.map; m.emissiveIntensity = .5; } }); E.add(gP.scene);
  // la carne brilla de grasa
  gP.scene.traverse((o) => { if (o.isMesh && o.material.name === 'carne' && !o.material.isMeshPhysicalMaterial) { const m = o.material, f = new T.MeshPhysicalMaterial({ map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, metalness: 0, aoMap: m.aoMap, clearcoat: .35, clearcoatRoughness: .34 }); f.name = 'carne'; o.material = f; } });
  let delante, detras; const kar = gK.scene, mk = []; kar.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const m = o.material; if (m.name === 'frente') delante = m; else detras = m; Object.assign(m, { map: tC, roughnessMap: tO, metalnessMap: tO, aoMap: null }); m.emissive = new T.Color(1, .55, .15); m.emissiveMap = tC; m.emissiveIntensity = .25; mk.push(o); } }); delante.normalMap = detras.normalMap; E.add(kar); // sin el nombre en relieve: no se cuenta de quién es
  const J = gJ.scene, mez = new T.AnimationMixer(J); mez.clipAction(gJ.animations[0]).setLoop(T.LoopOnce).play().clampWhenFinished = true; sombra(J); J.traverse((o) => { o.frustumCulled = false; }); E.add(J);
  const sol = new T.DirectionalLight(new T.Color(1, .87, .68), 6.5); sol.position.set(4.2, 4.6, -6.4); sol.target.position.set(.4, 1, -.6); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 16 }); sol.shadow.bias = -.0004; sol.shadow.normalBias = .008; E.add(sol, sol.target);
  const dentro = new T.SpotLight(new T.Color(1, .9, .76), 34, 9, .75, .9, 2); dentro.position.set(1.9, 2.7, 1.6); dentro.target.position.set(.35, 1.25, -.6); dentro.castShadow = true; dentro.shadow.mapSize.set(1024, 1024); dentro.shadow.bias = -.0005; dentro.shadow.normalBias = .006; dentro.shadow.radius = 6; E.add(dentro, dentro.target);
  const brasa = [1.13, 1.365, 1.6].map((y) => { const l = new T.PointLight(new T.Color(1, .3, .07), .42, 2, 2); l.position.set(.42, y, -.86); E.add(l); return l; });
  const P = new (T.RenderPipeline || T.PostProcessing)(R), pa = pass(E, cam, { samples: 4 }), im = pa.getTextureNode(), suma = im.rgb.add(bloom(im, .16, .6, 1.6).rgb), gris = S.luminance(suma); P.outputNode = vec4(S.mix(vec3(gris), suma, 1.3).max(0).div(.18).pow(1.12).mul(.18), 1);
  return {
    R, E, cam, T,
    tam(w, h, d = 1) { R.setPixelRatio(d); R.setSize(w, h, false); cam.aspect = w / h; },
    async cuadro(s) {
      for (const [k, { p, q, v }] of Object.entries(A.nodos(s))) { nodo[k].visible = !!v; nodo[k].position.set(...p); nodo[k].quaternion.set(...q); }
      const c = A.carta(s); kar.position.set(...c.p); kar.quaternion.set(...c.q); for (const o of mk) if (o.morphTargetInfluences) { o.morphTargetInfluences[0] = c.dobla; o.morphTargetInfluences[1] = c.tuerce; }
      const k = A.camara(s); cam.position.set(...k.pos); cam.lookAt(...k.mira); cam.fov = cam.aspect >= 16 / 9 ? k.fov : 2 * Math.atan(Math.tan(k.fov * Math.PI / 360) * 16 / 9 / cam.aspect) * 180 / Math.PI; cam.updateProjectionMatrix();
      brasa.forEach((l, i) => { l.intensity = .42 * (1 + .12 * Math.sin(s * 21 + i * 2) + .07 * Math.sin(s * 37 + i)); }); mez.setTime(Math.min(s, A.DURA - .001));
      P.render(); await R.backend.device.queue.onSubmittedWorkDone();
    },
  };
}
