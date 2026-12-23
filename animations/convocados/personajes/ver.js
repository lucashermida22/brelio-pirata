// Los personajes de «Convocados», cada uno con el movimiento de su escena. Se gira arrastrando.
// ?quien=alex-poza&t=2.5 deja la imagen quieta en ese segundo; &cam=x,y,z,mx,my,mz,mm pone la cámara a mano (para capturas).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const BASE = new URLSearchParams(location.search).get('base') || './glb/';
const DIA = { sol: ['#fff0d2', 3, [2.6, 4.2, 3.2]], amb: .38, cielo: '#8fc3ea', contra: ['#cfe0ff', 1.2, [-2, 2, -3]], suelo: true, hierba: true };
// cámara, a dónde mira, milímetros, luz del sol [color, fuerza, de dónde], ambiente, cielo, y lo que dice [desde, hasta, frase]
const ESCENAS = {
  'alex-poza': { titulo: 'Alex, en la poza', cam: [.62, .30, 2.0], mira: [.06, .27, .1], mm: 35, sol: ['#ffb066', 3.4, [-2.2, 1.6, 1.2]], amb: .32, cielo: '#141a2b', contra: ['#7f9cff', 3, [1.5, 2, -2.5]], agua: true, dice: [5.5, 6.7, 'Cinco minutos.'] },
  'alvaro-moto': { titulo: 'Álvaro, en moto', cam: [.55, 1.05, 2.5], mira: [0, 1.12, 0], mm: 38, sol: ['#ffd9b0', 3, [1.2, 2.4, 2.4]], amb: .30, cielo: '#0c0d14', contra: ['#9a5cff', 7, [-1.8, 1.8, -2]], moto: true },
  'lucas-orbita': { titulo: 'Lucas, en órbita', cam: [.1, .05, 3.6], mira: [.1, .05, 0], mm: 35, sol: ['#fff4e2', 5.5, [2.5, 1.6, 2]], amb: .16, cielo: '#010103', contra: ['#5b8dff', 3, [-1, -2.5, -1]], cohete: true, dice: [3.1, 3.9, 'Voy tarde.'] },
  'alex-pie': { titulo: 'Alex, de pie', cam: [.35, 1.25, 3.6], mira: [0, .92, 0], mm: 40, sol: ['#ffc58a', 4.2, [-2.5, 2, 2]], amb: .40, cielo: '#2a2622', contra: ['#8fb0ff', 2, [2, 2, -2]], suelo: true },
  'alvaro-pie': { titulo: 'Álvaro, de pie', cam: [-.35, 1.25, 3.7], mira: [0, .95, 0], mm: 40, sol: ['#ffc58a', 4.2, [-2.5, 2, 2]], amb: .40, cielo: '#2a2622', contra: ['#8fb0ff', 2, [2, 2, -2]], suelo: true },
  'jordi-kebab': { titulo: 'Kebab', cam: [.95, 1.5, 1.45], mira: [.3, 1.32, -.6], mm: 35, sol: ['#ffe3b8', 4.2, [2.6, 2.6, 1.6]], amb: .45, cielo: '#8fb9cc', contra: ['#cfe6ff', 2, [-2, 2, -2]], kebab: true, suelo: true },
  'jordi-mallorca': { titulo: 'Kebab, de frente', cam: [.25, 1.5, 2.6], mira: [-.12, 1.4, 0], mm: 38, sol: ['#ffc98a', 4.2, [-1.6, 2.4, 2.2]], amb: .4, cielo: '#1a120c', contra: ['#ffb066', 3, [2, 2, -2]], suelo: true },
  // Los de cubos: cada entrada junta varios GLB, [archivo, clip, x, z, giro en grados]
  'cubos-fila': { titulo: 'Cubos: en fila', cam: [.5, 1.5, 5.2], mira: [0, .98, 0], mm: 42, ...DIA, gente: [['pol-cubos', 'fila', -1.24, 0, 0], ['ana-cubos', 'fila', 0, .1, 0], ['joan-cubos', 'fila', 1.24, 0, 0]] },
  'cubos-pol': { titulo: 'Pol, el último bloque', cam: [3.6, 1.9, 2.6], mira: [0, .95, .55], mm: 36, ...DIA, gente: [['pol-cubos', 'pone', 0, 0, 0]] },
  'cubos-pasillo': { titulo: 'El pasillo', cam: [-4.3, 1.7, 1.5], mira: [0, 1, -.15], mm: 34, ...DIA, amb: .3, cielo: '#2a0d0c', sol: ['#ff9a5c', 4, [-2.6, 2.6, 1.2]], gente: [['joan-cubos', 'pica', 0, 0, 0], ['ana-cubos', 'señala', .3, -1.7, 0]], pared: true },
  'cubos-ciervo': { titulo: 'Ana y el ciervo', cam: [6.6, 2.5, 2.2], mira: [0, 1.65, -.6], mm: 30, ...DIA, gente: [['ciervo-cubos', 'engorda', 0, 0, 0], ['ana-cubos', 'galletas', 0, 1.75, 180]] },
};
const q = new URLSearchParams(location.search), quieto = q.has('t');
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: quieto });
R.toneMapping = THREE.AgXToneMapping; R.toneMappingExposure = 1.25; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(R.domElement);
const cuarto = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .03).texture;
const camara = new THREE.PerspectiveCamera(30, 1, .02, 60), mando = new OrbitControls(camara, R.domElement);
mando.enableDamping = true; mando.minDistance = .5; mando.maxDistance = 7;
const frase = document.getElementById('frase'), menu = document.getElementById('menu'), cargador = new GLTFLoader(), hechas = {};
let ahora = null, turno = 0, t = +(q.get('t') || 0);

function mide() {
  const w = innerWidth, h = innerHeight; R.setPixelRatio(quieto ? 1 : Math.min(devicePixelRatio, 2)); R.setSize(w, h, false);
  camara.aspect = w / h; if (ahora) camara.fov = 2 * Math.atan(12 / ahora.def.mm * Math.max(1, 1.2 / camara.aspect)) * 180 / Math.PI; camara.updateProjectionMatrix();
}
const mat = (color, roughness = .6, metalness = 0, mas) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...mas });
const pon = (g, geo, m, pos, rot = [0, 0, 0]) => { const o = new THREE.Mesh(geo, m); o.position.set(...pos); o.rotation.set(...rot); o.castShadow = o.receiveShadow = true; g.add(o); return o; };

// Lo justo para que se entienda dónde apoya: la moto, el cohete y la poza de verdad son de otros hilos.
function atrezo(d, g) {
  const oscuro = mat('#23262b', .35, .7), goma = mat('#08080a', .9), C = THREE.CylinderGeometry, P2 = Math.PI / 2;
  if (d.suelo || d.moto) pon(g, new THREE.CircleGeometry(9, 64), mat(d.moto ? '#15161a' : d.pared ? '#5a2320' : d.hierba ? '#6f9a45' : '#4a4036', d.moto ? .35 : .95), [0, 0, 0], [-P2, 0, 0]);
  if (d.moto) {
    for (const z of [-.73, .73]) pon(g, new THREE.TorusGeometry(.25, .07, 18, 48), goma, [0, .32, z], [0, P2, 0]);
    pon(g, new THREE.CapsuleGeometry(.13, .34, 8, 24), mat('#3a0d14', .25, .3), [0, .80, .19], [P2 - .15, 0, 0]);
    pon(g, new THREE.BoxGeometry(.26, .07, .46), goma, [0, .755, -.28]); pon(g, new THREE.BoxGeometry(.22, .30, .46), oscuro, [0, .48, .06]);
    for (const s of [-1, 1]) { pon(g, new C(.017, .017, .16, 16), goma, [s * .37, 1.03, .30], [0, s * .21, P2]); pon(g, new C(.012, .012, .3, 12), oscuro, [s * .16, 1.01, .345], [0, s * .21, P2]); pon(g, new C(.012, .012, .12, 12), oscuro, [s * .22, .348, -.16], [0, 0, P2]); pon(g, new C(.022, .022, .75, 16), oscuro, [s * .10, .66, .60], [-.38, 0, 0]); }
    pon(g, new THREE.SphereGeometry(.09, 24, 16), mat('#fff', .2, 0, { emissive: '#fff1d0', emissiveIntensity: 2 }), [0, .88, .52]);
  }
  if (d.cohete) {
    pon(g, new C(.8, .8, 6, 72), mat('#c9ccd0', .35, .6), [-1.55, 0, -.1]); pon(g, new C(.016, .016, .4, 16), mat('#d8a21c', .5), [-.68, -.93, .05], [P2, 0, 0]);
    pon(g, new THREE.BoxGeometry(.006, .14, .2), mat('#8f9296', .3, .4), [-.752, .12, .05]);
  }
  if (d.kebab) {
    pon(g, new C(.17, .13, .6, 40), mat('#6b3417', .55), [.42, 1.3, -.6]); pon(g, new C(.008, .008, 1, 12), oscuro, [.42, 1.4, -.6]);
    pon(g, new THREE.BoxGeometry(2.4, .92, .7), mat('#b9bcc0', .3, .6), [.3, .46, -.63]);
  }
  if (d.pared) for (let y = 0; y < 3; y++) for (let x = -2; x < 2; x++) pon(g, new THREE.BoxGeometry(.98, .98, .98), mat((x + y) % 2 ? '#6b2a28' : '#7a3330', .95), [x + 1.5, y + .5, 1.95]);
  if (d.agua) {
    const w = pon(g, new THREE.CircleGeometry(3, 64), new THREE.MeshPhysicalMaterial({ color: '#0d2a30', roughness: .06, transparent: true, opacity: .82 }), [0, 0, 0], [-P2, 0, 0]); w.castShadow = false;
  }
}

async function carga(n) {
  if (hechas[n]) return hechas[n];
  const d = ESCENAS[n], S = new THREE.Scene(), g = new THREE.Group(), todos = new THREE.Group(), mezclas = []; let dur = 0;
  for (const [f, clip, x, z, giro] of d.gente || [[n, 'escena', 0, 0, 0]]) {
    const G = await cargador.loadAsync(`${BASE}${f}.glb`), a = G.animations.find((c) => c.name === clip), m = new THREE.AnimationMixer(G.scene);
    G.scene.position.set(x, 0, z); G.scene.rotation.y = giro * Math.PI / 180; m.clipAction(a).play(); mezclas.push(m); dur = Math.max(dur, a.duration); todos.add(G.scene);
  }
  S.background = new THREE.Color(d.cielo); S.environment = cuarto; S.environmentIntensity = d.amb; S.add(todos, g); atrezo(d, g);
  todos.traverse((o) => { if (!o.isMesh) return; o.castShadow = !o.material.transparent; o.receiveShadow = true; o.frustumCulled = false; if (o.material.name === 'cristal') { o.renderOrder = 2; o.material.depthWrite = false; } if (o.material.emissiveMap) o.material.emissiveIntensity = 1.1; });
  for (const [c, f, p, sombra] of [[...d.sol, true], [...d.contra, false]]) { const l = new THREE.DirectionalLight(c, f); l.position.set(...p); l.target.position.set(0, d.kebab ? 1.1 : d.mira[1], 0); if (sombra) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { ...(d.gente ? { left: -4, right: 4, top: 4, bottom: -4 } : { left: -1.3, right: 1.3, top: 1.4, bottom: -1.4 }), near: .1, far: 12 }); l.shadow.bias = -.0004; l.shadow.normalBias = .012; } S.add(l, l.target); }
  return hechas[n] = { d, def: d, S, mezclas, dur };
}
async function abre(n) {
  const yo = ++turno; for (const b of menu.children) b.setAttribute('aria-pressed', b.dataset.n === n);
  if (!hechas[n]) frase.textContent = 'Cargando…';
  try { const e = await carga(n); if (yo !== turno) return; ahora = e; frase.textContent = ''; if (!quieto) t = 0; const c = (q.get('cam') || '').split(',').map(Number); camara.position.set(...(c.length > 5 ? c.slice(0, 3) : e.d.cam)); mando.target.set(...(c.length > 5 ? c.slice(3, 6) : e.d.mira)); if (c[6]) e.def = { ...e.d, mm: c[6] }; mide(); mando.update(); if (quieto) pinta(t); window.LISTO = true; } catch (x) { if (yo === turno) frase.textContent = 'No se ha podido cargar. Prueba a recargar la página.'; console.error(x); }
}
function pinta(s) { for (const m of ahora.mezclas) m.setTime(s); const d = ahora.d.dice; frase.textContent = d && s >= d[0] && s < d[1] ? `«${d[2]}»` : ''; R.render(ahora.S, camara); }
window.PINTA = (s, cam) => { if (cam) { camara.position.set(...cam.slice(0, 3)); mando.target.set(...cam.slice(3, 6)); ahora.def = { ...ahora.d, mm: cam[6] }; mide(); mando.update(); } pinta(s); };
window.ABRE = abre;

for (const [n, e] of Object.entries(ESCENAS)) { const b = document.createElement('button'); b.textContent = e.titulo; b.dataset.n = n; b.onclick = () => abre(n); menu.append(b); }
addEventListener('resize', () => { mide(); if (quieto && ahora) pinta(t); });
let antes = 0, ultimo = 0;
if (!quieto) R.setAnimationLoop((ms) => {        // como mucho 60 por segundo, que hay pantallas de 360
  if (ms - ultimo < 15.5) return; ultimo = ms; const dt = Math.min(.1, (ms - antes) / 1000); antes = ms; if (!ahora) return;
  t += dt; if (t > ahora.dur + .4) t = 0; mando.update(); pinta(Math.min(t, ahora.dur - .001));
});
mide(); abre(ESCENAS[q.get('quien')] ? q.get('quien') : 'alex-poza');
