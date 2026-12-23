import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { creaCarne } from './carne.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

export const PLACA = { pos: [.10, 1.76, 2.50], mira: [.08, 1.56, 0], fov: 52 };      // la misma cámara que en tools/puesto.py: CAM
const ASADOR = [-.42, .972, .60], RAD = Math.PI / 180;

// AgX con más contraste y color, como en las placas: cine() en tools/placas.py
const CINE = `vec3 CustomToneMapping( vec3 color ) { vec3 c = pow( AgXToneMapping( color ), vec3( 1.3 ) ); float g = dot( c, vec3( .2126, .7152, .0722 ) ); return saturate( mix( vec3( g ), c, 1.3 ) ); }`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{[^}]*\}/, CINE);

// Lo que se pinta, de atrás adelante. Dentro de cada capa manda la distancia; entre capas, el orden.
const CALLE = 1, DETRAS = 3, VIVO = 0, DELANTE = 5, CARNE = 6, CAPAS = [CALLE, DETRAS, VIVO, DELANTE, CARNE];

export async function crea({ lienzo, base = '/media/convocados/jordi/' }) {
  const R = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.toneMapping = THREE.CustomToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.setClearColor(0, 1); R.autoClear = false; R.info.autoReset = false;
  const mapas = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none' });
  const imagen = async (n, cs = THREE.SRGBColorSpace) => { const t = new THREE.Texture(await mapas.loadAsync(base + n)); t.flipY = false; t.colorSpace = cs; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const [calle, detras, delante, hdr, jordi, cColor, cNormal, cOrm, cPoro, cJugo, calorHdr, relieve] = await Promise.all([imagen('calle.webp'), imagen('detras.webp'), imagen('delante.webp'), new HDRLoader().loadAsync(base + 'ambiente.hdr'),
    new GLTFLoader().loadAsync(base + 'jordi.glb'), imagen('carne-color.webp'), imagen('carne-normal.webp', THREE.NoColorSpace), imagen('carne-orm.webp', THREE.NoColorSpace), imagen('carne-poro.webp', THREE.NoColorSpace), imagen('carne-jugo.webp', THREE.NoColorSpace), new HDRLoader().loadAsync(base + 'calor.hdr'), new THREE.ImageBitmapLoader().setOptions({ colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).loadAsync(base + 'carne-alto.png')]);
  const E = new THREE.Scene(), C = new THREE.PerspectiveCamera(PLACA.fov, 1, .03, 400);
  const pm = new THREE.PMREMGenerator(R), entorno = (h) => { h.mapping = THREE.EquirectangularReflectionMapping; const t = pm.fromEquirectangular(h).texture; h.dispose(); return t; }; E.environment = entorno(hdr); const calor = entorno(calorHdr); pm.dispose();

  // Las placas van en planos delante de la cámara con la que se calcularon: girando o cerrando el plano siguen encajando.
  const ancla = new THREE.Object3D(); ancla.position.set(...PLACA.pos); ancla.lookAt(new THREE.Vector3(...PLACA.mira)); ancla.rotateY(Math.PI); E.add(ancla);
  const placa = (map, lejos, capa, transparent) => {
    const alto = 2 * lejos * Math.tan(PLACA.fov * RAD / 2), o = new THREE.Mesh(new THREE.PlaneGeometry(alto * 16 / 9, alto), new THREE.MeshBasicMaterial({ map, transparent, depthTest: false, depthWrite: false, toneMapped: false }));
    o.position.z = -lejos; o.layers.set(capa); ancla.add(o); return o;
  };
  placa(calle, 60, CALLE, false); placa(detras, 3, DETRAS, true); placa(delante, 1, DELANTE, true);

  const quien = jordi.scene, mezcla = new THREE.AnimationMixer(quien); mezcla.clipAction(jordi.animations[0]).play(); E.add(quien);
  // la foto va tal cual es, sin luz encima
  quien.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }
    if (/camiseta|delantal/.test(o.material?.name)) o.material.color.multiplyScalar(o.material.name === 'delantal' ? .3 : .22);
    if (o.material?.name === 'careta') o.material = new THREE.MeshBasicMaterial({ map: o.material.map, toneMapped: false }); });
  const rollo = new THREE.Group(); rollo.position.set(...ASADOR); E.add(rollo);
  for (const t of [cColor, cNormal, cOrm, cPoro, cJugo]) { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; }
  cPoro.wrapT = cJugo.wrapT = THREE.RepeatWrapping;
  const carne = creaCarne({ relieve, mapas: { color: cColor, normal: cNormal, orm: cOrm, poro: cPoro, jugo: cJugo, calor }, rojo: new THREE.Vector3(-.72, 1.38, .42) }); carne.grupo.position.y = .026; carne.grupo.traverse((o) => o.layers.set(CARNE)); rollo.add(carne.grupo);

  const luz = (color, fuerza, p, a, sombra) => { const l = new THREE.SpotLight(color, fuerza, 0, 1, .8, 2); l.position.set(...p); l.target.position.set(...a); l.layers.enableAll(); l.castShadow = !!sombra; if (sombra) { l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0006; l.shadow.normalBias = .01; l.shadow.radius = 5; l.shadow.camera.near = .4; l.shadow.camera.far = 6; } E.add(l, l.target); return l; };
  luz('#ffc07a', 20, [-.9, 2.5, 1.9], [0, 1.4, .1], true); luz('#ffb878', 16, [1.7, 2.5, -1.1], [0, 1.5, 0]); luz('#ffc890', 6, [1.3, 2.1, 2.2], [0, 1.3, 0]);
  const brasa = new THREE.PointLight('#ff5a1a', .8, 2.2, 2); brasa.position.set(-.55, 1.35, .40); brasa.layers.enableAll(); E.add(brasa);

  // entra con el giro del cilindro de Lucas (1,25 rad/s), se frena para ver la carne y coge su paso de asador
  const gira = (s) => { const v = (x) => x < .3 ? 1.25 : x < 1.6 ? 1.25 - .95 * (x - .3) / 1.3 : x < 4 ? .30 : x < 6 ? .30 + .35 * (x - 4) / 2 : .65, P = [0, .3, 1.6, 4, 6, 1e9]; let a = 0; for (let i = 0; i < 5; i++) { const x = Math.min(s, P[i + 1]); if (x > P[i]) a += (v(P[i]) + v(x - 1e-6)) / 2 * (x - P[i]); } return a; };

  // A tres dedos de la carne solo queda a foco lo que mira a la cámara. Lo lejos que está cada punto sale de cortar su rayo con el cilindro: no hace falta guardar profundidades.
  const lente = { t: null, E: new THREE.Scene(), C: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), U: { a: { value: null }, pt: { value: new THREE.Vector2() }, abre: { value: 0 }, ojo: { value: new THREE.Vector3() }, rayo: { value: new THREE.Matrix4() }, eje: { value: new THREE.Vector3(ASADOR[0], ASADOR[2], .176) } } };
  lente.E.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: lente.U, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4( position.xy, 0., 1. ); }', fragmentShader: `
    varying vec2 u; uniform sampler2D a; uniform vec2 pt; uniform float abre; uniform vec3 ojo, eje; uniform mat4 rayo;
    float disco( vec2 p ) { vec4 q = rayo * vec4( p * 2. - 1., 1., 1. ); vec3 d = normalize( q.xyz / q.w - ojo ); vec2 o = ojo.xz - eje.xy; float A = dot( d.xz, d.xz ), b = dot( o, d.xz ), h = b * b - A * ( dot( o, o ) - eje.z * eje.z );
      if ( h < 0. ) return 1.; float t = ( - b - sqrt( h ) ) / A, foco = length( o ) - eje.z; return clamp( ( abs( t / foco - 1.015 ) - .012 ) * 14., 0., 1. ); }
    void main() { float r = disco( u ) * abre, giro = 6.283 * fract( 52.98 * fract( dot( gl_FragCoord.xy, vec2( .0671, .00584 ) ) ) ); vec3 s = pow( texture2D( a, u ).rgb, vec3( 2.2 ) ); float n = 1.;
      if ( r > .02 ) for ( int i = 1; i < 64; i ++ ) { float k = sqrt( float( i ) / 64. ), g = float( i ) * 2.39996 + giro; vec3 c = pow( texture2D( a, u + vec2( cos( g ), sin( g ) ) * k * r * pt ).rgb, vec3( 2.2 ) ); float w = 1. + 2.5 * smoothstep( .35, .9, c.g ); s += c * w; n += w; }
      gl_FragColor = vec4( pow( s / n, vec3( 1. / 2.2 ) ), 1. ); }` })));
  function desenfoca(k) {
    if (k <= 0) return; const { width: w, height: h } = lienzo; if (!lente.t) { lente.t = new THREE.FramebufferTexture(w, h); lente.t.minFilter = lente.t.magFilter = THREE.LinearFilter; }
    R.copyFramebufferToTexture(lente.t); const U = lente.U; U.a.value = lente.t; U.abre.value = k; U.pt.value.set(.012 * h / w, .012); U.ojo.value.copy(C.position); U.rayo.value.multiplyMatrices(C.matrixWorld, C.projectionMatrixInverse); R.render(lente.E, lente.C);
  }

  function tam(w, h, dpr = 1) { R.setPixelRatio(dpr); R.setSize(w, h, false); C.aspect = w / h; lente.t?.dispose(); lente.t = null; }
  const MEDIO = new THREE.Vector3(ASADOR[0], 1.375, ASADOR[2]), ojo = new THREE.Vector3(), mira = new THREE.Vector3(), DE = new THREE.Vector3(...PLACA.pos), A = new THREE.Vector3(...PLACA.mira);
  const tramo = (s, a, b) => { const k = Math.min(1, Math.max(0, (s - a) / (b - a))); return k * k * k * (k * (k * 6 - 15) + 10); };
  function camara(s) {
    const entra = tramo(s, .25, 1.7), abre = tramo(s, 4, 7);
    // al cilindro de Lucas (30 % del ancho), a tres dedos de la carne, y atrás hasta el plano de Jordi
    const cerca = entra * (1 - abre), f = Math.exp(Math.log(24) * (1 - entra) * (1 - abre) + Math.log(13) * cerca + Math.log(43) * abre);
    ojo.copy(DE); mira.copy(MEDIO).lerp(A, abre); ojo.lerp(new THREE.Vector3(-.20, 1.50, 1.36), cerca); mira.lerp(new THREE.Vector3(-.40, 1.42 - .008 * s, .70), cerca);
    C.position.copy(ojo); C.lookAt(mira); C.fov = f; C.updateProjectionMatrix();
  }
  function pinta(s) {
    camara(s); carne.mueve(s); carne.gotaGorda(s, gira, Math.atan2(-.20 - ASADOR[0], 1.36 - ASADOR[2]));
    mezcla.setTime(s % 2.5); rollo.rotation.y = gira(s);
    R.clear(); for (const n of CAPAS) { C.layers.set(n); if (n === VIVO) R.clearDepth(); R.render(E, C); R.shadowMap.autoUpdate = false; }
    R.shadowMap.autoUpdate = true; desenfoca(tramo(s, .5, 1.6) * (1 - tramo(s, 4.4, 6.2)));
  }
  return { tam, pinta, R, E, C };
}
