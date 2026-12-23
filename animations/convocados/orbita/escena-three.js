// Lucas en órbita con three.js (WebGPU), en vivo. El fondo es orbita.wgsl.js, la palabra es palabra.js y el guion, acto.js.
//   const M = await crea({ canvas }); M.tam(ancho, alto, densidad); await M.calienta(); M.pinta(s); M.fuera()
//   await M.cuadro(s) hace lo mismo que pinta y espera a que esté en pantalla: para fotos
import * as T from 'three/webgpu';
import * as S from 'three/tsl';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import * as A from './acto.js';
import * as W from './orbita.wgsl.js';
import * as V from './movimiento.js';
import * as Pal from './palabra.js';
import { creaDragon } from './dragon.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
const { uniform, positionWorld, cameraPosition, texture, wgslFn, sampler, normalize, vec3, vec4, pass } = S;
const DIA = new URL('./assets/tierra-dia.webp', import.meta.url).href, LUZ = new URL('./assets/tierra-luz.webp', import.meta.url).href;
const COHETE = new URL('./assets/cohete.glb', import.meta.url).href, DRAGON = new URL('./assets/dragon.glb', import.meta.url).href, LUCAS = new URL('../personajes/glb/lucas-orbita.glb', import.meta.url).href;
const foto = async (u) => { const t = new T.Texture(await createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })); t.flipY = false; t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.needsUpdate = true; return t; };

export async function crea({ canvas, avisa = () => {} }) {
  if (!navigator.gpu) throw new Error('este navegador no tiene WebGPU');
  const R = new T.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); await R.init(); R.toneMapping = T.AgXToneMapping; R.toneMappingExposure = 1;
  avisa('Bajando la Tierra…'); const car = new GLTFLoader(), [tD, tL, gC, gL, gD] = await Promise.all([foto(DIA), foto(LUZ), car.loadAsync(COHETE), car.loadAsync(LUCAS), car.loadAsync(DRAGON)]);
  const E = new T.Scene(), cam = new T.PerspectiveCamera(32, 16 / 9, .05, 200), U = { s: uniform(0), px: uniform(.0004), pal: uniform(new T.Vector4()) }, { SITIO } = Pal, RT = 6371;
  const dp = Pal.dibuja(), tP = new T.DataTexture(dp.datos, dp.ancho, dp.alto); tP.minFilter = tP.magFilter = T.LinearFilter; tP.needsUpdate = true; const en = (e, m) => new T.Vector3(...e).multiplyScalar(RT / m);
  const fondo = wgslFn(W.FONDO, [S.wgsl(W.COMUN)]), mF = new T.MeshBasicNodeMaterial({ side: T.BackSide, depthWrite: false, fog: false, toneMapped: false });
  mF.colorNode = fondo(normalize(positionWorld.sub(cameraPosition)), U.s, U.px, texture(tD), texture(tL), sampler(texture(tD)), texture(tP), U.pal, uniform(new T.Vector3(...SITIO.c)), uniform(en(SITIO.x, SITIO.ancho)), uniform(en(SITIO.y, SITIO.alto)));
  const cie = new T.Mesh(new T.SphereGeometry(90, 32, 16), mF); cie.renderOrder = -1; cie.frustumCulled = false; E.add(cie);
  // ambiente: la propia Tierra, para que el metal la refleje
  const Ea = new T.Scene(), cA = cie.clone(); Ea.add(cA); const gen = new T.PMREMGenerator(R), amb = gen.fromScene(Ea, .02, .1, 200); E.environment = amb.texture; E.environmentIntensity = 1.6;
  const L = {}; gC.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.name === 'foco') { o.castShadow = false; L.vidrio = o.material; } if (o.material.map) for (const t of [o.material.map, o.material.normalMap, o.material.roughnessMap]) t.anisotropy = 8; } }); E.add(gC.scene);
  const nodo = Object.fromEntries([...Object.keys(V.nodos(0)), 'Rollo'].map((k) => [k, gC.scene.getObjectByName(k)]));
  // luces: el sol de atrás, el foco de obra y el brillo de la carta
  const sol = new T.DirectionalLight(new T.Color(1, .72, .42), 7); sol.position.set(...A.SOL).multiplyScalar(12); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 4, far: 20 }); sol.shadow.bias = -.0004; sol.shadow.normalBias = .006; E.add(sol, sol.target);
  const foco = new T.SpotLight(new T.Color(1, .95, .86), 22, 7, .95, .7, 2); foco.position.set(-.72, 1.0, .92); foco.target.position.set(.1, .05, .1); foco.castShadow = true; foco.shadow.mapSize.set(1024, 1024); foco.shadow.camera.near = .12; foco.shadow.bias = -.0006; foco.shadow.normalBias = .004; E.add(foco, foco.target);
  const relleno = new T.DirectionalLight(new T.Color(.62, .74, 1), 1.5); relleno.position.set(-2.2, 1.2, 4); E.add(relleno);
  const oro = new T.DirectionalLight(new T.Color(1, .56, .18), 0); oro.position.set(...Pal.HACIA).multiplyScalar(5); E.add(oro); // lo que brilla la palabra
  const cinta = creaCinta(gC.scene); E.add(cinta.malla); 
  const drag = creaDragon(T, S, gD), aire = creaAire(); E.add(drag.grupo, aire.malla);
  const frente = new T.DirectionalLight(new T.Color(1, .93, .84), 0); E.add(frente, frente.target); // cuando está el dragón, un poco más de luz desde la cámara
  // Lucas: su clip empieza en el mismo segundo 0; el rollo de cinta cuelga de su mano izquierda
  const luc = gL.scene, mez = new T.AnimationMixer(luc); mez.clipAction(gL.animations[0]).play(); mez.setTime(0); E.add(luc); const palma = luc.getObjectByName('palma_L'), pp = new T.Vector3(), pq = new T.Quaternion();
  luc.traverse((o) => { if (!o.isMesh) return; o.frustumCulled = false; const m = o.material, cr = m.name === 'cristal'; if (m.name === 'piel' || m.name === 'pelo') { o.visible = false; return; } /* la cara es la foto; la cabeza de debajo asomaba por la barbilla */ o.castShadow = !cr; o.receiveShadow = !cr; if (cr) { L.cristal = m; m.depthWrite = false; m.color.set(.05, .04, .03); m.roughness = .04; m.metalness = 0; m.opacity = .1; o.renderOrder = 5; } if (m.name === 'careta') { L.cara = m; m.emissive = new T.Color(1, 1, 1); m.emissiveMap = m.map; m.emissiveIntensity = .55; } });
  const hueso = {}; luc.traverse((o) => { if (o.isBone || o.name) hueso[o.name] ??= o; }); const v1 = new T.Vector3(), v2 = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), YO = new T.Quaternion(), ARR = new T.Vector3(0, 1, 0), LADO = new T.Vector3(1, 0, 0), FREN = new T.Vector3(0, 0, 1);
  // el reproductor no vuelve a escribir un hueso si su valor no cambia: se guarda cómo lo dejó y se deshace la postura antes de cada fotograma
  const limpio = ['Spine1', 'Spine2', 'Neck', 'Head', ...V.lucas(0).huesos.map((h) => h[0])].map((k) => [hueso[k], hueso[k].quaternion.clone()]);
  // gira un hueso con un giro dado en los ejes de Lucas (luc está sin mover mientras se le pone la postura)
  const gira = (h, q) => { h.parent.getWorldQuaternion(q2); q3.copy(q2).invert().multiply(q).multiply(q2); h.quaternion.premultiply(q3); h.updateMatrixWorld(true); };
  const apunta = (h, hijo, d, k) => { if (k <= 0) return; h.getWorldPosition(v1); hijo.getWorldPosition(v2); v2.sub(v1).normalize(); v1.set(...d).normalize(); q1.setFromUnitVectors(v2, v1); gira(h, q1.slerp(YO, 1 - k)); };
  const postura = (l) => {
    luc.position.set(0, 0, 0); luc.quaternion.identity(); for (const [h, q] of limpio) h.quaternion.copy(q); mez.setTime(l.clip); for (const [h, q] of limpio) q.copy(h.quaternion); luc.updateMatrixWorld(true);
    if (l.tronco) for (const k of ['Spine1', 'Spine2']) gira(hueso[k], q1.setFromAxisAngle(ARR, l.tronco / 2));
    if (l.cabeza) { gira(hueso.Neck, q1.setFromAxisAngle(ARR, l.cabeza * .4)); gira(hueso.Head, q1.setFromAxisAngle(ARR, l.cabeza * .6)); }
    if (l.ladea) gira(hueso.Head, q1.setFromAxisAngle(FREN, l.ladea));
    if (l.alza) { gira(hueso.Neck, q1.setFromAxisAngle(LADO, -l.alza * .5)); gira(hueso.Head, q1.setFromAxisAngle(LADO, -l.alza * .5)); }
    for (const [h, c, d, k] of l.huesos) apunta(hueso[h], hueso[c], d, k);
    luc.position.set(...l.cuerpo.p); luc.quaternion.set(...l.cuerpo.q); luc.updateMatrixWorld(true);
  };
  // el cuello: un fuelle de goma del aro del traje al casco, para que no se vea la piel. Sigue a los dos en cualquier postura
  mez.setTime(0); luc.updateMatrixWorld(true); const cuello = creaFuelle(hueso.Spine2, hueso.Head); E.add(cuello.malla);
  // dónde estaba la mano al soltar el rollo: se mira una vez por ritmo, así se puede saltar a cualquier segundo
  let SUELTA, cuando; const suelta = () => { if (cuando !== A.MARCA.suelta) { cuando = A.MARCA.suelta; postura(V.lucas(cuando)); SUELTA = palma.getWorldPosition(pp).toArray(); } };
  const P = new (T.RenderPipeline || T.PostProcessing)(R), pa = pass(E, cam, { samples: 4 }), im = pa.getTextureNode(); const suma = im.rgb.add(bloom(im, .24, .7, 1.4).rgb), gris = S.luminance(suma); P.outputNode = vec4(S.mix(vec3(gris), suma, 1.28).max(0).div(.18).pow(1.14).mul(.18), 1); // un punto más de color y de contraste
  let alto = 720, asp = 16 / 9;
  const M = {
    R, E, cam, T,
    tam(w, h, d = 1) { R.setPixelRatio(d); R.setSize(w, h, false); asp = cam.aspect = w / h; alto = h * d; },
    pinta(s) {
      const c = A.camara(s, asp); cam.position.set(...c.pos); cam.lookAt(...c.mira); cam.fov = c.fov; cam.updateProjectionMatrix(); U.px.value = cam.fov * Math.PI / 180 / alto; cie.position.copy(cam.position);
      U.s.value = s; U.pal.value.set(A.escrito(s), A.brillo(s), 0, 0); for (const [k, { p, q }] of Object.entries(V.nodos(s))) { nodo[k].position.set(...p); nodo[k].quaternion.set(...q); }
      suelta(); postura(V.lucas(s)); if (s < A.MARCA.suelta) { palma.getWorldPosition(pp); palma.getWorldQuaternion(pq); nodo.Rollo.position.copy(pp); nodo.Rollo.quaternion.copy(pq); } else { const r = V.rollo(s, SUELTA); pp.set(...r.p); nodo.Rollo.position.copy(pp); nodo.Rollo.quaternion.set(...r.q); }
      cuello.pon(); const l = V.luces(s); foco.intensity = 22 * l.foco * (1 + 1.3 * l.queda); foco.target.position.set(.1, .05, .1).lerp(nodo.Deposito.position, l.queda); foco.position.set(-.72, 1.0, .92 + 1.1 * l.queda); L.vidrio.emissiveIntensity = 30 * l.foco; oro.intensity = 2.6 * l.oro; L.cara.emissiveIntensity = .55 + .5 * l.cara; L.cristal.opacity = .1 - .07 * l.cara; cinta.pon(V.cinta(s, pp.toArray())); const d = V.dragon(s); drag.pon(d); aire.pon(V.chorro(s), cam); frente.intensity = d ? 1.5 : 0; frente.position.set(cam.position.x + 1.5, cam.position.y + 2, cam.position.z + 2); frente.target.position.set(cam.position.x, cam.position.y, cam.position.z - 3); P.render(); },
    async cuadro(s) { M.pinta(s); await R.backend.device.queue.onSubmittedWorkDone(); },
    // Pasa la escena entera antes de empezar, a saltos: prepara la gráfica y deja hecho también el trabajo de la primera vez en cada postura
    async calienta() { const m = A.MARCA, L = [m.asoma + 1, m.escrito - .05, m.escrito, m.cara + .3, m.carta, m.escapa - .02, m.escapa + .02, m.escapa + .4, m.salta + .1, A.DURA - .05]; for (let s = .2; s < A.DURA; s += .4) L.push(s); for (const s of [0, ...L.sort((a, b) => a - b), 0]) await M.cuadro(s); },
    fuera() { E.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); for (const m of [o.material].flat()) { for (const t of Object.values(m)) if (t?.isTexture) t.dispose(); m.dispose(); } }); for (const t of [tD, tL, tP]) t.dispose(); amb.dispose(); gen.dispose(); P.dispose(); R.dispose(); },
  };
  return M;
}

// Fuelle entre dos huesos: cada punta se mide con el muñeco quieto (centro y radio en metros) y luego va con su hueso
function creaFuelle(abajo, arriba) {
  const N = 21, K = 40, G = new T.BufferGeometry(), P = new Float32Array(N * K * 3), I = [], puntas = [[abajo, [.024, .158, .165], .120, .108], [arriba, [.002, .282, .196], .108, .100]].map(([h, [x, y, z], rx, rz]) => { const inv = h.matrixWorld.clone().invert(); return [h, Array.from({ length: K }, (_, i) => { const a = i / K * Math.PI * 2; return new T.Vector3(x + rx * Math.cos(a), y, z + rz * Math.sin(a)).applyMatrix4(inv); })]; });
  for (let j = 1; j < N; j++) for (let i = 0; i < K; i++) { const a = (j - 1) * K + i, b = (j - 1) * K + (i + 1) % K; I.push(a, a + K, b, b, a + K, b + K); }
  G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setIndex(I); const malla = new T.Mesh(G, new T.MeshStandardMaterial({ color: new T.Color(.075, .078, .085), roughness: .5, side: T.DoubleSide })); malla.frustumCulled = false; malla.castShadow = malla.receiveShadow = true;
  const A = Array.from({ length: K }, () => new T.Vector3()), B = Array.from({ length: K }, () => new T.Vector3()), ca = new T.Vector3(), cb = new T.Vector3(), c = new T.Vector3(), v = new T.Vector3();
  return { malla, pon() {
    [[A, ca, puntas[0]], [B, cb, puntas[1]]].forEach(([L, m, [h, pts]]) => { m.set(0, 0, 0); L.forEach((w, i) => m.add(w.copy(pts[i]).applyMatrix4(h.matrixWorld))); m.multiplyScalar(1 / K); });
    for (let j = 0; j < N; j++) { const k = j / (N - 1), r = 1 + .05 * Math.cos(k * Math.PI * 10) + .04 * Math.sin(k * Math.PI); c.lerpVectors(ca, cb, k); for (let i = 0; i < K; i++) { v.lerpVectors(A[i], B[i], k).sub(c).multiplyScalar(r).add(c); P.set([v.x, v.y, v.z], (j * K + i) * 3); } }
    G.attributes.position.needsUpdate = true; G.computeVertexNormals(); } };
}

// El aire que se le escapa al dragón: bocanadas suaves de cara a la cámara
function creaAire() {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }), n = V.BOCANADAS, malla = new T.InstancedMesh(new T.PlaneGeometry(2, 2), m, n), r = S.uv().sub(.5).length().mul(2), O = new T.Object3D(), c = new T.Color();
  m.colorNode = S.vec4(vec3(.75, .86, 1).mul(S.smoothstep(1, 0, r).pow(1.6)), 1); malla.frustumCulled = false; for (let i = 0; i < n; i++) malla.setColorAt(i, c.setScalar(0));
  return { malla, pon(b, cam) { malla.visible = !!b; if (!b) return; b.forEach(([x, y, z, k, l, f], i) => { O.position.set(x, y, z); O.quaternion.copy(cam.quaternion); O.scale.setScalar(k || 1e-4); O.updateMatrix(); malla.setMatrixAt(i, O.matrix); malla.setColorAt(i, c.setRGB(l * (1 + .5 * f), l * (1 - .25 * f), l * (1 - .7 * f))); }); malla.instanceMatrix.needsUpdate = malla.instanceColor.needsUpdate = true; } };
}

// Tira de cinta suelta entre dos sitios: V.cinta(s) da el eje, los anchos y la opacidad
function creaCinta(g) {
  let mat; g.traverse((o) => { if (o.isMesh && o.material.name === 'cinta') mat = o.material; });
  const n = V.PASOS, G = new T.BufferGeometry(), P = new Float32Array(n * 6), u = new Float32Array(n * 4), I = []; for (let i = 0; i < n; i++) { u.set([i / n * 3, 0, i / n * 3, 1], i * 4); if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); }
  G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('uv', new T.BufferAttribute(u, 2)); G.setIndex(I); const m = mat.clone(); m.side = T.DoubleSide; const malla = new T.Mesh(G, m); malla.frustumCulled = false; malla.castShadow = malla.receiveShadow = true;
  return { malla, pon(c) { malla.visible = !!c; if (!c) return; P.set(c); G.attributes.position.needsUpdate = true; G.computeVertexNormals(); } };
}
