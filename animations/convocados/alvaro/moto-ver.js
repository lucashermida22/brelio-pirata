// Peana para ver la moto sola: arrastra para girarla, rueda para acercarte.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import glb from './assets/moto.glb?url';
import noche from './assets/noche.hdr?url';
const q = new URLSearchParams(location.search), cv = document.querySelector('canvas'), R = new THREE.WebGLRenderer({ canvas: cv, antialias: true }), S = new THREE.Scene(), C = new THREE.PerspectiveCamera(32, 1, .05, 60), O = new OrbitControls(C, cv);
R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; S.background = new THREE.Color(0x07070a); C.position.set(1.7, .85, 2.7); O.target.set(0, .52, 0); O.enableDamping = true; O.autoRotate = !q.has('quieta'); O.autoRotateSpeed = 1.2;
const [m, e] = await Promise.all([new GLTFLoader().loadAsync(glb), new HDRLoader().loadAsync(noche)]); e.mapping = THREE.EquirectangularReflectionMapping; S.environment = e; S.environmentIntensity = .32; S.add(m.scene);
m.scene.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; if (o.material.name === 'luz') o.material.emissiveIntensity = 3; if (q.has('reves')) o.material = new THREE.ShaderMaterial({ side: 2, vertexShader: 'varying vec3 n;void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 n;void main(){gl_FragColor=gl_FrontFacing?vec4(vec3(.2+.7*max(normalize(n).z,0.)),1.):vec4(1.,0.,1.,1.);}' }); });
const l = (c, i, p) => { const s = new THREE.SpotLight(c, i, 12, .5, .8); s.position.set(...p); s.target.position.set(0, .5, 0); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0004; s.shadow.normalBias = .004; S.add(s, s.target); }; l(0xffd9b0, 34, [2.2, 3.6, 2.2]); l(0x7a48ff, 60, [-2.8, 2.2, -2.4]); l(0x9ec8ff, 12, [-2.2, 1.6, 3]);
const suelo = new THREE.Mesh(new THREE.CircleGeometry(6, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: .5 })); suelo.receiveShadow = true; S.add(suelo);
const tam = () => { R.setPixelRatio(Math.min(2, devicePixelRatio)); R.setSize(innerWidth, innerHeight, false); C.aspect = innerWidth / innerHeight; C.updateProjectionMatrix(); }; tam(); addEventListener('resize', tam);
window.pinta = (p, t) => { O.autoRotate = false; O.enableDamping = false; C.position.set(...p); O.target.set(...t); O.update(); R.render(S, C); }; window.listo = true;
if (!q.has('quieta')) { let u = 0; R.setAnimationLoop((t) => { if (t - u < 15) return; u = t; O.update(); R.render(S, C); }); }
