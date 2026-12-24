import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { creaCarne } from './carne.js';
import { creaMovil } from './movil.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

export const PLACA = { pos: [.10, 1.76, 2.50], mira: [.08, 1.56, 0], fov: 52 };      // la misma cámara que en tools/puesto.py: CAM
const INCLINA = .22;
const TOPE = 3.7e6;      // puntos que se pintan, como mucho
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
  const [calle, detras, delante, bandeja, hdr, jordi, cColor, cNormal, cOrm, cPoro, cJugo, calorHdr, relieve] = await Promise.all([imagen('calle.webp'), imagen('detras.webp'), imagen('delante.webp'), imagen('bandeja.webp'), new HDRLoader().loadAsync(base + 'ambiente.hdr'),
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

  const quien = jordi.scene, mezcla = new THREE.AnimationMixer(quien); E.add(quien);
  let puesto = null; const actua = (n, t) => { if (puesto !== n) { mezcla.stopAllAction(); mezcla.clipAction(jordi.animations.find((a) => a.name === n)).play(); puesto = n; } mezcla.setTime(t); };
  // la foto va tal cual es, sin luz encima
  quien.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }
    if (/camiseta|delantal/.test(o.material?.name)) o.material.color.multiplyScalar(o.material.name === 'delantal' ? .5 : .42);
    if (o.material?.metalness > .5 || /acero|hoja|cuchillo/i.test(o.material?.name)) { o.material.envMapIntensity = 3.5; o.material.roughness = Math.max(.38, o.material.roughness); o.material.emissive?.set('#2a211a'); }
    if (o.material?.name === 'careta') o.material = new THREE.MeshBasicMaterial({ map: o.material.map, toneMapped: false }); });
  const rollo = new THREE.Group(); rollo.position.set(...ASADOR); E.add(rollo);
  for (const t of [cColor, cNormal, cOrm, cPoro, cJugo]) { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; }
  cPoro.wrapT = cJugo.wrapT = THREE.RepeatWrapping;
  const carne = creaCarne({ relieve, mapas: { color: cColor, normal: cNormal, orm: cOrm, poro: cPoro, jugo: cJugo, calor }, rojo: new THREE.Vector3(-.72, 1.38, .42) }); carne.grupo.position.y = .026; carne.grupo.traverse((o) => o.layers.set(CARNE)); rollo.add(carne.grupo);

  // Tres detalles mallorquines sobre el mostrador. Son geometría sencilla con materiales
  // físicos para que recojan la luz cálida del puesto sin introducir imágenes privadas.
  const mallorca = new THREE.Group(); mallorca.name = 'detalles-mallorca'; mallorca.layers.set(DELANTE);
  const sobrasada = new THREE.Mesh(
    new THREE.CapsuleGeometry(.11, .30, 8, 18),
    new THREE.MeshPhysicalMaterial({ color: '#a63a22', roughness: .48, clearcoat: .22, clearcoatRoughness: .3 })
  );
  sobrasada.position.set(.68, 1.02, .72); sobrasada.rotation.z = Math.PI / 2.2;
  const cuerda = new THREE.Mesh(new THREE.TorusGeometry(.114, .009, 6, 18), new THREE.MeshStandardMaterial({ color: '#e5c27d', roughness: .75 }));
  cuerda.position.set(.68, 1.02, .72); cuerda.rotation.y = Math.PI / 2;
  const ensaimada = new THREE.Mesh(
    new THREE.TorusGeometry(.14, .04, 10, 36),
    new THREE.MeshPhysicalMaterial({ color: '#d99a54', roughness: .55, clearcoat: .18, clearcoatRoughness: .35 })
  );
  ensaimada.position.set(.96, 1.01, .70); ensaimada.rotation.x = Math.PI / 2;
  const azucar = new THREE.Mesh(new THREE.TorusGeometry(.145, .007, 5, 28), new THREE.MeshBasicMaterial({ color: '#fff2d6', transparent: true, opacity: .8 }));
  azucar.position.copy(ensaimada.position); azucar.rotation.copy(ensaimada.rotation);
  const siurell = new THREE.Group(); siurell.position.set(1.20, .96, .72); siurell.scale.setScalar(1.35);
  const barro = new THREE.MeshStandardMaterial({ color: '#eee5d3', roughness: .8 });
  const cuerpo = new THREE.Mesh(new THREE.CapsuleGeometry(.028, .11, 6, 10), barro);
  const cabeza = new THREE.Mesh(new THREE.SphereGeometry(.035, 10, 8), barro); cabeza.position.y = .09;
  const silbato = new THREE.Mesh(new THREE.CylinderGeometry(.008, .012, .055, 8), barro); silbato.rotation.z = -.35; silbato.position.set(.036, .01, .01);
  siurell.add(cuerpo, cabeza, silbato); mallorca.add(sobrasada, cuerda, ensaimada, azucar, siurell);
  // Los hijos no heredan las capas de THREE.Group: marcarlos explícitamente evita
  // que desaparezcan cuando se compone la placa DELANTE sobre la escena viva.
  mallorca.traverse((o) => {
    o.layers.set(DELANTE);
    if (o.isMesh) { o.renderOrder = 12; o.material.depthTest = false; o.material.depthWrite = false; }
  }); E.add(mallorca);

  const luz = (color, fuerza, p, a, sombra) => { const l = new THREE.SpotLight(color, fuerza, 0, 1, .8, 2); l.position.set(...p); l.target.position.set(...a); l.layers.enableAll(); l.castShadow = !!sombra; if (sombra) { l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0006; l.shadow.normalBias = .01; l.shadow.radius = 5; l.shadow.camera.near = .4; l.shadow.camera.far = 6; } E.add(l, l.target); return l; };
  luz('#ffc07a', 20, [-.9, 2.5, 1.9], [0, 1.4, .1], true); luz('#ffb878', 16, [1.7, 2.5, -1.1], [0, 1.5, 0]); luz('#ffc890', 6, [1.3, 2.1, 2.2], [0, 1.3, 0]);
  luz('#ff9a52', 26, [-1.25, 2.05, -.75], [.05, 1.35, 0]);      // el canto cálido que lo separa del fondo
  const brasa = new THREE.PointLight('#ff5a1a', .8, 2.2, 2); brasa.position.set(-.55, 1.35, .40); brasa.layers.enableAll(); E.add(brasa);

  // lonchas: una por pasada; se sueltan donde va el filo, caen y se quedan en la bandeja
  const loncha = new THREE.PlaneGeometry(.062, .030, 12, 5); { const P = loncha.attributes.position, U = loncha.attributes.uv; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setXYZ(i, x * (1 - 300 * y * y * (x > 0)), y + .004 * Math.sin(x * 90), .006 * Math.cos(x * 40) + .003 * Math.sin(y * 160 + x * 60)); U.setXY(i, .31 + x * .9, .42 + y * 1.35); } loncha.computeVertexNormals(); }
  const LONCHAS = 10, caidas = new THREE.InstancedMesh(loncha, new THREE.MeshPhysicalMaterial({ map: cColor, roughness: .42, clearcoat: .5, clearcoatRoughness: .25, side: THREE.DoubleSide }), LONCHAS); caidas.frustumCulled = false; caidas.layers.set(CARNE); E.add(caidas);
  const Mx = new THREE.Matrix4(), Qx = new THREE.Quaternion(), ex = new THREE.Euler(), px = new THREE.Vector3(), uno = new THREE.Vector3(); const rnd = (n) => { const x = Math.sin(n * 57.3 + 3.1) * 43758.5; return x - Math.floor(x); };
  function lonchas(s) {
    for (let i = 0; i < LONCHAS; i++) {
      const ult = Math.floor((s - 5.4) / .625), n = ult - i, t = s - 5.4 - n * .625; if (n < 0) { caidas.setMatrixAt(i, Mx.makeScale(0, 0, 0)); continue; }
      const y0 = n % 2 ? 1.20 : 1.33, suelo = .985 + .004 * (n % 4), cae = Math.sqrt((y0 - suelo) / 4.9), k = Math.min(t, cae), fin = t > cae ? 1 : k / cae;
      px.set(-.245 + (.13 * rnd(n) - .06) * fin, y0 - 4.9 * k * k, .72 + (.09 * rnd(n + 9)) * fin); ex.set(-1.5 * fin, .6 + rnd(n + 4) * 5 * fin, (rnd(n + 2) - .5) * 9 * k * (1 - fin), 'YXZ'); const g = Math.min(1, t * 9) * (i === LONCHAS - 1 ? 1 - Math.min(1, t % .625 * 3) : 1);
      caidas.setMatrixAt(i, Mx.compose(px, Qx.setFromEuler(ex), uno.set(g, g, g)));
    }
    caidas.instanceMatrix.needsUpdate = true;
  }

  // vapor: velos muy flojos que suben de la carne
  const velo = (() => { const l = new OffscreenCanvas(128, 128), c = l.getContext('2d'); for (let i = 0; i < 26; i++) { const x = 64 + (rnd(i) - .5) * 60, y = 64 + (rnd(i + 30) - .5) * 60, a = 12 + 22 * rnd(i + 60), f = c.createRadialGradient(x, y, 0, x, y, a); f.addColorStop(0, 'rgba(255,255,255,.13)'); f.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = f; c.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(l); })();
  const vapores = Array.from({ length: 12 }, () => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: velo, color: '#ffd9b0', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false })); o.layers.set(CARNE); E.add(o); return o; });
  function vapor(s, cuanto) { vapores.forEach((o, i) => { const f = s / (3.2 + rnd(i)) + rnd(i + 5), v = Math.floor(f), t = f - v, z = i * 3 + v * 7; o.position.set(ASADOR[0] + (rnd(z) - .5) * .26 + .04 * Math.sin(t * 4 + i), 1.25 + .45 * rnd(z + 1) + .42 * t, ASADOR[2] + .1); o.material.rotation = z + t; const e = .12 + .28 * t; o.scale.set(e, e * 1.5, 1); o.material.opacity = cuanto * Math.sin(Math.PI * t) ** 1.5; }); }

  // la estrella fugaz, que es el dragón
  const fugaz = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: 'varying vec2 u; uniform float k; void main() { float a = abs( u.y - .5 ) * 2., cola = pow( u.x, 2.5 ) * smoothstep( u.x * .5 + .02, 0., a ) * smoothstep( 1., .93, u.x ), bola = smoothstep( .10, 0., length( ( u - vec2( .94, .5 ) ) * vec2( 1., .14 ) ) ); gl_FragColor = vec4( ( vec3( 1., .55, .18 ) * cola + vec3( 1., .9, .7 ) * bola * 1.6 ) * k, 1. ); }' })); fugaz.layers.set(CALLE); fugaz.renderOrder = 5; ancla.add(fugaz);
  function estrella(s) { const t = (s - 17) / .8; fugaz.visible = t > 0 && t < 1; if (!fugaz.visible) return; const x = mz(2, 29, t), y = mz(15.5, 5.5, t); fugaz.position.set(x, y, -50); fugaz.rotation.z = Math.atan2(-10, 27); fugaz.scale.set(7 * Math.min(1, t * 4), 1, 1); fugaz.material.uniforms.k.value = Math.min(1, t * 6, (1 - t) * 6); }
  const mz = (a, b, k) => a + (b - a) * k;

  // el tajo: la hoja cruza de derecha a izquierda y por detrás no deja nada, para que se vea la escena siguiente
  const TAJO = 20.8, corte = { E: new THREE.Scene(), C: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), U: { x: { value: 0 }, as: { value: 1 } } };
  corte.E.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: corte.U, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4( position.xy, 0., 1. ); }', fragmentShader: `
    varying vec2 u; uniform float x, as; float az( float n ) { return fract( sin( n * 91.7 ) * 43758.5 ); } float ru( float n ) { float i = floor( n ), f = fract( n ); f = f * f * ( 3. - 2. * f ); return mix( az( i ), az( i + 1. ), f ); }
    void main() { vec2 p = ( u - .5 ) * vec2( as, 1. ); float d = p.x * cos( ${(INCLINA).toFixed(3)} ) + p.y * sin( ${(INCLINA).toFixed(3)} ) - x * as, l = - p.x * sin( ${(INCLINA).toFixed(3)} ) + p.y * cos( ${(INCLINA).toFixed(3)} );
      if ( d < 0. ) discard; if ( d > .42 ) { gl_FragColor = vec4( 0. ); return; }
      float bisel = smoothstep( .055, .05, d ), veta = .75 + .25 * ru( d * 260. ) * ru( d * 71. + 3. ); vec3 c = mix( vec3( .10, .085, .075 ), vec3( .78, .66, .52 ), pow( ru( d * 9. + l * 1.7 + 2. ), 2. ) ) * veta; c += vec3( 1., .42, .10 ) * .5 * pow( ru( l * 3. + d * 4. ), 5. );
      c = mix( c, vec3( .95, .90, .82 ) * ( .55 + .45 * ru( l * 5. ) ), bisel ); c += smoothstep( .006, 0., d ) * 1.2; c *= smoothstep( .42, .40, d ); gl_FragColor = vec4( c, 1. ); }` })));
  // dónde va el filo: x de 1 (derecha) a −1, en medios anchos; INCLINA, lo que se tumba, en radianes
  const tajo = (s) => { const t = (s - TAJO + .16) / .32; return { x: .75 - 1.95 * t, angulo: INCLINA, activo: t > 0 }; };

  // entra con el giro del cilindro de Lucas (1,25 rad/s), se frena para ver la carne y coge su paso de asador
  const gira = (s) => { const v = (x) => x < .3 ? 1.25 : x < 1.6 ? 1.25 - .95 * (x - .3) / 1.3 : x < 4 ? .30 : x < 6 ? .30 + .35 * (x - 4) / 2 : .65, P = [0, .3, 1.6, 4, 6, 1e9]; let a = 0; for (let i = 0; i < 5; i++) { const x = Math.min(s, P[i + 1]); if (x > P[i]) a += (v(P[i]) + v(x - 1e-6)) / 2 * (x - P[i]); } return a; };

  // A tres dedos de la carne solo queda a foco lo que mira a la cámara. Lo lejos que está cada punto sale de cortar su rayo con el cilindro: no hace falta guardar profundidades.
  const lente = { t: null, E: new THREE.Scene(), C: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), U: { a: { value: null }, pt: { value: new THREE.Vector2() }, abre: { value: 0 }, ojo: { value: new THREE.Vector3() }, rayo: { value: new THREE.Matrix4() }, eje: { value: new THREE.Vector3(ASADOR[0], ASADOR[2], .176) } } };
  lente.E.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: lente.U, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4( position.xy, 0., 1. ); }', fragmentShader: `
    varying vec2 u; uniform sampler2D a; uniform vec2 pt; uniform float abre; uniform vec3 ojo, eje; uniform mat4 rayo;
    float disco( vec2 p ) { vec4 q = rayo * vec4( p * 2. - 1., 1., 1. ); vec3 d = normalize( q.xyz / q.w - ojo ); vec2 o = ojo.xz - eje.xy; float A = dot( d.xz, d.xz ), b = dot( o, d.xz ), h = b * b - A * ( dot( o, o ) - eje.z * eje.z );
      if ( h < 0. ) return 1.; float t = ( - b - sqrt( h ) ) / A, foco = length( o ) - eje.z; return clamp( ( abs( t / foco - 1.015 ) - .012 ) * 14., 0., 1. ); }
    void main() { float r = disco( u ) * abre, giro = 6.283 * fract( 52.98 * fract( dot( gl_FragCoord.xy, vec2( .0671, .00584 ) ) ) ); vec3 s = pow( texture2D( a, u ).rgb, vec3( 2.2 ) ); float n = 1., nivel = max( 0., log2( r * pt.y * float( textureSize( a, 0 ).y ) * .22 ) );      // cuanto más se abre, de una copia más pequeña: así bastan 26 muestras
      if ( r > .02 ) for ( int i = 1; i < 26; i ++ ) { float k = sqrt( float( i ) / 26. ), g = float( i ) * 2.39996 + giro; vec3 c = pow( textureLod( a, u + vec2( cos( g ), sin( g ) ) * k * r * pt, nivel ).rgb, vec3( 2.2 ) ); float w = 1. + 2.5 * smoothstep( .35, .9, c.g ); s += c * w; n += w; }
      gl_FragColor = vec4( pow( s / n, vec3( 1. / 2.2 ) ), 1. ); }` })));
  function desenfoca(k) {
    if (k <= 0) return; const { width: w, height: h } = lienzo; if (!lente.t) { lente.t = new THREE.FramebufferTexture(w, h); lente.t.minFilter = THREE.LinearMipmapLinearFilter; lente.t.magFilter = THREE.LinearFilter; }
    R.copyFramebufferToTexture(lente.t); const gl = R.getContext(); R.state.bindTexture(gl.TEXTURE_2D, R.properties.get(lente.t).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D); R.state.unbindTexture();      // copiar no rehace las copias pequeñas
    const U = lente.U; U.a.value = lente.t; U.abre.value = k; U.pt.value.set(.012 * h / w, .012); U.ojo.value.copy(C.position); U.rayo.value.multiplyMatrices(C.matrixWorld, C.projectionMatrixInverse); R.render(lente.E, lente.C);
  }

  const movil = creaMovil({ fondo: bandeja, entorno: E.environment, desde: 18.2, hasta: 19.7 });
  let templado = false;
  function tam(w, h, dpr = 1) { dpr = Math.min(dpr, Math.sqrt(TOPE / (w * h))); R.setPixelRatio(dpr); R.setSize(w, h, false); C.aspect = w / h; lente.t?.dispose(); lente.t = null; if (!templado) { templado = true; pinta(1.2); pinta(3); pinta(9); pinta(13); pinta(19); pinta(20.8); } }      // la primera vez, todo compilado y subido antes de empezar
  const MEDIO = new THREE.Vector3(ASADOR[0], 1.375, ASADOR[2]), ojo = new THREE.Vector3(), mira = new THREE.Vector3(), DE = new THREE.Vector3(...PLACA.pos), A = new THREE.Vector3(...PLACA.mira);
  const tramo = (s, a, b) => { const k = Math.min(1, Math.max(0, (s - a) / (b - a))); return k * k * k * (k * (k * 6 - 15) + 10); };
  function camara(s) {
    const entra = tramo(s, .25, 1.7), abre = tramo(s, 4, 7);
    // al cilindro de Lucas (30 % del ancho), a tres dedos de la carne, y atrás hasta el plano de Jordi
    const cerca = entra * (1 - abre); let f = Math.exp(Math.log(24) * (1 - entra) * (1 - abre) + Math.log(13) * cerca + Math.log(43) * abre);
    ojo.copy(DE); mira.copy(MEDIO).lerp(A, abre); ojo.lerp(new THREE.Vector3(-.20, 1.50, 1.36), cerca); mira.lerp(new THREE.Vector3(-.40, 1.42 - .008 * s, .70), cerca);
    if (s > 15.5 && s < 18) { mira.set(.30, 1.70, 0); f = 23; }      // su cara, y a su lado el cielo
    C.position.copy(ojo); C.lookAt(mira); C.fov = f; C.updateProjectionMatrix();
  }
  function pinta(s) {
    if ((s >= 12 && s < 15.5) || (s >= 18 && s < 20)) { movil.pinta(R, s, C.aspect); return; }
    camara(s); const cara = Math.atan2(-.20 - ASADOR[0], 1.36 - ASADOR[2]); carne.mueve(s); carne.gotaGorda(s, gira, cara); carne.juntas(s, gira, cara); lonchas(s); vapor(s, .22 - .10 * tramo(s, 4, 7)); estrella(s);
    if (s >= 15.5 && s < 18) actua('movil', s - 15.5); else actua('escena', s % 2.5); rollo.rotation.y = gira(s); brasa.intensity = .8 + .12 * Math.sin(s * 7.3) * Math.sin(s * 3.1);
    // con la carne llenando el cuadro, lo de detrás no se pinta; las sombras solo las echa Jordi
    R.clear(); for (const n of s > 1.7 && s < 4.2 ? [CARNE] : CAPAS) { C.layers.set(n); if (n === VIVO) R.clearDepth(); R.shadowMap.autoUpdate = n === VIVO; R.render(E, C); }
    desenfoca(tramo(s, .5, 1.6) * (1 - tramo(s, 4.4, 6.2)));
    const t = tajo(s); if (t.activo) { corte.U.x.value = t.x; corte.U.as.value = C.aspect; R.render(corte.E, corte.C); }
  }
  return { tam, pinta, tajo, fuera() { R.dispose(); }, R, E, C, mezcla, clips: jordi.animations };
}
